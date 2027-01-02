// The same two-handled shears work at the castle trellis and on the Hall terrace.
// Village tubs use simple wood and steel, without loading the keep's painted surfaces.
import { Mat4, Mesh, Node, Outline, Quat, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistAxisLocal, fistTurn, hold, seatHeld } from '../../entities/models/hands';
import { damp } from '../../util';
import type { Body, Doing } from './folk';
import type { Routine } from './routine';

/** Hang the points out over the hem, clear of the knees. */
export const APRON_PITCH = 1.31;
/** Distance to either palm (m) and the handle spread with blades shut (rad). */
export const HANDLE = 0.18, SHEARS_CRANK = 0.715;

// On an upright cut from the side. Keep both wrists level and follow a stem.
export function raisedCut(doing: Doing, left: Vec3, right: Vec3, gaze: Vec3, elapsed: number, u: number, down: boolean) {
  const beat = Math.sin(elapsed * 4.8);
  const gap = 0.116 + 0.034 * beat;
  const drift = 0.064 * Math.sin(elapsed * 1.1);
  const y = 1.1 + 0.115 * Math.sin(u * Math.PI) * (down ? -1 : 1);
  doing.right = right.set(drift - gap, y, 0.388);
  doing.left = left.set(drift + gap, y, 0.388);
  doing.lean = 0.11;
  doing.turn = 0.09 * drift;
  gaze.set(drift, y, 0.86);
}

function put(parent: Node, geometry: Geometry, material: Material, x = 0, y = 0, z = 0) {
  const part = new Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
}

export function gardenShears(body: Body, mats: Record<'planks' | 'gold' | 'iron' | 'steel', Material>) {
  const { j, hands } = body, aim = new Vec3();
  // Both blades pivot about one pin. Rest the handles together while carrying them.
  const shears = new Node();
  body.root.add(shears);
  const blades = [-1, 1].map((side) => {
    const blade = new Node();
    blade.name = 'shears blade';
    shears.add(blade);
    put(blade, shapes.cylinder(0.014, 0.018, 0.2, 8).rotateX(Math.PI / 2), mats.planks, 0, 0, -0.15);
    put(blade, shapes.cylinder(0.018, 0.018, 0.035, 8).rotateX(Math.PI / 2), mats.gold, 0, 0, -0.056);
    // (cranked at the pin, so the blades have closed before the hands meet)
    const steel = new Node();
    steel.name = 'shears cutting edge';
    steel.rotation.y = -side * SHEARS_CRANK;
    steel.position.y = side * 0.0035;
    blade.add(steel);
    put(blade, shapes.cylinder(0.008, 0.01, 0.06, 7).rotateX(Math.PI / 2), mats.iron, 0, 0, -0.02);
    const edge = new Outline();
    edge.moveTo(-0.012 * side, -0.02);
    edge.lineTo(0.026 * side, 0.02);
    edge.quadraticCurveTo(0.03 * side, 0.14, 0, 0.265);
    edge.quadraticCurveTo(-0.008 * side, 0.12, -0.012 * side, -0.02);
    put(steel, shapes.extrude(edge, { depth: 0.005, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2), mats.steel);
    return blade;
  });
  put(shears, shapes.cylinder(0.018, 0.018, 0.024, 10), mats.gold);
  // (where each palm closes, read off the hand as it was last turned: placed by the wrists, a handle ran past its fist)
  const palms = [j.handL, j.handR].map((joint) => {
    const palm = new Node();
    palm.name = 'shears palm';
    joint.add(palm);
    return palm;
  });
  const grips = [hands.L, hands.R].map((hand, i) => ({
    hand, blade: blades[i], palm: palms[i], wrist: new Vec3(), centre: new Vec3(),
    thumb: new Vec3(), up: new Vec3(-0.68 * hand.s, -0.92, -0.7), slant: -hand.s * 0.56,
    offset: fistAxisLocal(hand, 0.014, new Vec3()).multiplyScalar(hand.vis.scale.x),
  }));
  const across = new Vec3(), over = new Vec3(), ahead = new Vec3(), lie = new Mat4();
  const rotation = new Quat(), at = new Vec3();
  let tilt = 0.33, raised = 0;
  return (dt: number, { action, onArch, putAway }: Pick<Routine, 'action' | 'onArch' | 'putAway'>) => {
    const cutting = action === 'prune' || action === 'snip';
    tilt = damp(tilt, onArch ? 0.06 : cutting ? 0.94 : action ? 0 : 0.33, 8, dt);
    const pitch = tilt + (APRON_PITCH - tilt) * putAway;
    raised = damp(raised, onArch ? 1 : 0, 8, dt);
    for (const g of grips) {
      body.root.worldToLocal(g.hand.vis.parent!.getWorldPosition(g.wrist));
      body.root.worldToLocal(g.palm.getWorldPosition(g.centre));
      // On the upright the elbows sit wider than the wrists. Ease the
      // grip around each handle as the shears come up from the hip.
      g.up.set(-0.68 * g.hand.s, -0.92, -0.7).normalize();
      if (raised > 0.001) {
        const elbow = g.hand.s > 0 ? j.elbowL : j.elbowR;
        body.root.worldToLocal(elbow.getWorldPosition(at)).sub(g.wrist).normalize();
        g.up.lerp(at, raised * 0.54);
      }
    }
    // The fingers move the handles, whose angle in turn moves the grip.
    // Solve just the two centres in the body frame, then wrap the fingers once.
    const [left, right] = grips;
    for (let pass = 0; pass < 10; pass++) {
      across.subVectors(left.centre, right.centre);
      const half = Math.min(HANDLE * 0.9, across.length() / 2), reach = Math.sqrt(HANDLE ** 2 - half ** 2);
      across.normalize();
      over.crossVectors(ahead.set(0, -Math.sin(pitch), Math.cos(pitch)), across).normalize();
      ahead.crossVectors(across, over);
      shears.quaternion.setFromRotationMatrix(lie.makeBasis(across, over, ahead));
      shears.position.lerpVectors(left.centre, right.centre, 0.5).addScaledVector(ahead, reach);
      let error = 0;
      for (const g of grips) {
        const angle = -g.hand.s * Math.atan2(half, reach);
        g.blade.rotation.y = angle;
        g.thumb.set(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(shears.quaternion);
        fistTurn(g.hand, g.thumb, g.up, rotation, g.slant);
        at.copy(g.offset).applyQuaternion(rotation).add(g.wrist);
        error = Math.max(error, at.distanceToSquared(g.centre));
        g.centre.lerp(at, 0.76);
      }
      if (error < 0.0003 ** 2) break;
    }
    for (const g of grips) {
      hold(g.hand, g.thumb.transformDirection(body.root.matrixWorld), 0.014,
        aim.copy(g.up).transformDirection(body.root.matrixWorld), g.slant);
      seatHeld(g.hand, g.palm, 0.014);
    }
  };
}
