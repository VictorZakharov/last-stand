// The Last Wagon. The outlaw carries his next shaft under an open leather frog.
// The bow, both arm solves and the path from the frog to the string are all in the chest's frame.
import { type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import type { AnimState } from '../../types';
import { ARROW, Bow, GRIP, GRIP_R, arrowGeometry, type BowMaterials } from './bow';
import { fistAxisLocal, fistTurn, hold, type Hand } from './hands';
import { type Joints, joint, part, ramp, reachArm } from './rig';

const X = new Vec3(1, 0, 0), Y = new Vec3(0, 1, 0), Z = new Vec3(0, 0, 1);
const outside = new Vec3(0.68, -0.62, -0.2);
const frog = new Vec3(-0.373, -0.025, 0.14);
const tucked = new Quat().setFromAxisAngle(X, 1.89);
const ease = (t: number, a: number, b: number) => { const k = ramp(t, a, b); return k * k * (3 - 2 * k); };

/** Place the wrist a palm's length behind the grip, then lay the fingers across it.
 * A second solve accounts for the change in the forearm's approach after taking the hand off the target. */
function arm(j: Joints, hand: Hand, left: boolean, radius: number) {
  const sh = left ? j.shoulderL : j.shoulderR, el = left ? j.elbowL : j.elbowR;
  const wrist = new Vec3(), toward = new Vec3(), turn = new Quat(), fore = new Quat();
  const offset = fistAxisLocal(hand, radius, new Vec3());
  hold(hand, Z, radius);
  return (at: Vec3, axis: Vec3, pole: Vec3) => {
    wrist.copy(at);
    for (let i = 0; i < 12; i++) {
      reachArm(sh, el, j.P.upperL, j.P.foreL, wrist, pole);
      fore.multiplyQuaternions(sh.quaternion, el.quaternion);
      toward.copy(Y).applyQuaternion(fore);
      fistTurn(hand, axis, toward, turn);
      toward.copy(offset).applyQuaternion(turn).negate().add(at);
      if (toward.distanceToSquared(wrist) < 1e-10) break;
      wrist.copy(toward);
    }
    hand.vis.quaternion.copy(fore.invert()).multiply(turn);
  };
}

/** Both the sheaf and its leather backing follow the draw shoulder. */
export function quiverSeat(j: Joints) {
  const supply = joint(j.chest);
  supply.name = 'open quiver';
  supply.position.copy(frog);
  supply.quaternion.copy(tucked);
  return supply;
}

/** A road archer draws one arrow. His fingers and shot use this same nock on the server. */
export function roadBow(materials: BowMaterials): Pick<Bow, 'group' | 'arrows' | 'set' | 'nock' | 'nockArrows' | 'brace'> {
  return new Bow(materials);
}

export function highwayBow(j: Joints, hands: { L: Hand; R: Hand }, supply: Node, materials: BowMaterials) {
  // An enemy's dispose walks its meshes. Keep the Ranger's live arrows and the next outlaw's intact.
  arrowGeometry().userData.shared = true;
  const bow = roadBow(materials), grip = arm(j, hands.L, true, GRIP_R);
  const hook = arm(j, hands.R, false, 0.004);
  j.chest.add(bow.group);
  const tip = bow.arrows[0];
  const shaft = () => part(arrowGeometry(), materials.arrow, supply);
  const spare = shaft(), inner = shaft();
  part(arrowGeometry(), materials.arrow, supply, 0.056, 0, ARROW / 2 + 0.064);
  const fingers = hands.R.f.flatMap((finger) => finger.j.map((node) => ({ node, bent: node.rotation.x })));
  const at = new Vec3(), axis = new Vec3(), rest = new Vec3(), next = new Vec3(), hand = new Vec3();
  const tilt = new Quat(), across = new Quat(), fetch = new Quat(), cant = new Quat();
  // The draw elbow stays outside the chest. A pole directly behind the nock becomes parallel
  // to the arm just after release and flips the wrist as it passes the shoulder.
  const back = new Vec3(-1, -0.01, -0.12);
  const draw = (shoot: number, weight: number, hit: number) => {
    const wind = weight * ease(shoot, 0, hit - 0.06);
    const after = shoot - hit, left = wind * (1 - ease(after, 0.03, 0.34));
    const on = wind * (1 - ease(after, 0, 0.035));
    const yaw = 0.29 + 0.59 * left;
    j.chest.rotation.y -= yaw;
    j.neck.rotation.y += yaw * 0.55;
    j.head.rotation.y += yaw * 0.45;
    across.setFromAxisAngle(Y, yaw);
    // Carry the lower limb outside his leading knee. Stand the bow upright on the draw.
    tilt.setFromAxisAngle(X, 0.26 * (1 - left) - 0.08 * left);
    cant.setFromAxisAngle(Z, 0.43 * (1 - left));
    bow.group.quaternion.copy(across).multiply(tilt).multiply(cant);
    at.set(0.09 - 0.222 * left, -0.114 + 0.337 * left, 0.486 + 0.221 * left).applyQuaternion(across);
    bow.group.position.copy(GRIP).applyQuaternion(bow.group.quaternion).negate().add(at);
    grip(at, axis.copy(Y).applyQuaternion(bow.group.quaternion), outside);
    bow.set((0.55 - bow.brace) * on);
    rest.copy(bow.nock).applyQuaternion(bow.group.quaternion).add(bow.group.position);
    const spent = after >= 0;
    bow.nockArrows(spent ? 0 : 1);
    // Keep his fingers at the anchor as the string leaves, then reach separately for the next shaft.
    const reach = ease(after, 0.036, 0.252);
    const reload = ease(after, 0.26, 1 - hit - 0.026);
    const backAt = ease(after, 0, 0.036);
    hand.copy(rest);
    if (spent) {
      hand.addScaledVector(axis.copy(Z).applyQuaternion(bow.group.quaternion),
        -(0.55 - bow.brace) * (1 - on) * weight - backAt * 0.025);
      hand.lerp(frog, reach);
      hand.x -= 0.175 * 4 * reach * (1 - reach);
      hand.z += 0.115 * 4 * reach * (1 - reach);
    }
    // The next shafts roll outwards against the open lip while the hand moves back up.
    const rolled = ease(reload, 0.19, 0.92);
    spare.position.set(0, 0, ARROW / 2 - 0.008);
    spare.visible = after < 0.26 || rolled === 1;
    const shift = spare.visible ? 1 : 1 - rolled;
    inner.position.set(0.028 * shift, 0, ARROW / 2 - 0.008 + 0.036 * shift);
    if (after >= 0.26) {
      // Swing the point clear of the leg before seating the nock. Only refill the frog from inside
      // the existing sheaf after the moving shaft has cleared it.
      fetch.copy(tucked).slerp(bow.group.quaternion, reload);
      next.copy(frog).lerp(rest, reload);
      next.x -= 0.23 * 4 * reload * (1 - reload);
      next.z += 0.16 * 4 * reload * (1 - reload);
      hand.copy(next);
      tip.visible = true;
      tip.quaternion.copy(bow.group.quaternion).invert().multiply(fetch);
      tip.position.copy(next).sub(bow.group.position).applyQuaternion(tilt.copy(bow.group.quaternion).invert());
      tip.position.addScaledVector(axis.copy(Z).applyQuaternion(tip.quaternion), ARROW / 2 - 0.008);
    }
    // Raise the elbow first as the fletching comes round so the wrist can lead the nock to the string.
    const raise = ease(reload, 0.19, 0.85);
    back.y = -0.28 - 0.57 * reach * (1 - reload) + 0.14 * (1 - wind + raise);
    axis.copy(Y).applyQuaternion(bow.group.quaternion);
    hook(hand, axis, back);
    const open = 0.52 * weight * ease(after, 0, 0.038) * (1 - ease(after, 0.19, 0.257));
    for (const finger of fingers) finger.node.rotation.x = finger.bent * (1 - open);
  };
  draw(0, 1, 0.45);
  function pose(st: AnimState) {
    const a = st.action?.name === 'attack' ? st.action : null;
    draw(a?.t ?? 0, st.attackWeight ?? 1, a?.hit ?? 0.45);
  }
  return { tip, pose };
}
