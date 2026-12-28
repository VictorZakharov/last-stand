// Root height alone misses a floating pallet, a runner cutting a suspension
// ear, or a pair of legs that stop short of the serving cupboard's plinth.
import { type Node, Raycaster, Vec3 } from '../../src/engine/api/index.ts';
import type { Goods } from '../../src/world/castle/dayBook';

const up = new Vec3(0, 1, 0), down = new Vec3(0, -1, 0);
const ray = new Raycaster(), at = new Vec3();
function surface(part: Node, direction: Vec3, skip?: Set<Node>) {
  ray.set(at, direction);
  return ray.intersectObject(part).find(hit => !skip?.has(hit.object))?.point.y ?? Infinity;
}

function descendants(parts: Node[]) {
  const skip = new Set<Node>();
  for (const part of parts) part.traverse(child => skip.add(child));
  return skip;
}

/** Read the bottom faces against each support. Include the points
 * directly beneath the axle, where both rolling hoops bear on wood. */
export function parcelSeat() {
  const lands: Record<Goods, [number, number]> = {
    chest: [0.245, 0.056], sack: [0.021, 0.055], barrel: [0.061, 0], basket: [0.07, 0.042],
  };
  const seen = new Set<string>();
  let count = 0, worst = 0, where = '', canary = false;
  function gap(load: Goods, item: Node, support: Node) {
    item.updateWorldMatrix(true, true);
    support.updateWorldMatrix(true, true);
    const [x, z] = lands[load];
    let miss = 0;
    for (const side of [-1, 1]) {
      item.localToWorld(at.set(x * side, -0.04, z * side));
      ray.set(at, up);
      // A hidden emitter has a unit sphere as its instance template.
      const underside = ray.intersectObject(item).find(hit => hit.object.visible)?.point.y ?? Infinity;
      at.y += 0.08;
      const top = surface(support, down);
      if (!Number.isFinite(underside) || !Number.isFinite(top)) return Infinity;
      miss = Math.max(miss, Math.abs(underside - top));
    }
    return miss;
  }
  return {
    sample(label: string, load: Goods, item: Node, support: Node) {
      const error = gap(load, item, support);
      count += 2;
      if (error > worst) {
        worst = error;
        where = label + ' ' + load;
      }
      seen.add(label + ' ' + load);
      if (!canary) {
        item.position.y += 0.02;
        canary = gap(load, item, support) > 0.019;
        item.position.y -= 0.02;
        item.updateWorldMatrix(true, true);
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push('Parcel bearings ' + seen.size + '/16, ' + count + ' contacts, max '
        + (1000 * worst).toFixed(2) + ' mm on ' + where);
      if (!canary || seen.size !== 16 || !(worst < 0.001)) faults.push('Unsupported ' + where);
    },
  };
}

/** Follow both ends of both shoes. At the bend the iron bed must carry
 * the whole pallet until all four contacts are on the outgoing tracks. */
export function palletBearings(station: Node, pallet: Node) {
  const moving = descendants([pallet]);
  const position = new Vec3();
  let error = 0, count = 0, canary = false;
  function miss() {
    pallet.updateWorldMatrix(true, true);
    pallet.getWorldPosition(position);
    let worst = 0;
    for (const x of [-0.397, 0.397]) for (const z of [-0.116, 0.116]) {
      at.set(position.x + x, position.y - 0.09, position.z + z);
      const skid = surface(pallet, up);
      at.y = position.y - 0.025;
      const rail = surface(station, down, moving);
      worst = Math.max(worst, Math.abs(skid - rail));
    }
    return worst;
  }
  return {
    sample() {
      error = Math.max(error, miss());
      count += 4;
      if (!canary) {
        pallet.position.y += 0.014;
        canary = Math.abs(miss() - 0.014) < 0.001;
        pallet.position.y -= 0.014;
        pallet.updateWorldMatrix(true, true);
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push('Larder skid contacts ' + count + ', largest miss ' + (1000 * error).toFixed(2) + ' mm');
      if (!canary || count < 96 || !(error < 0.0011)) faults.push('Pallet missed the track');
    },
  };
}

/** Check the base in the serving cupboard and measure the space for the
 * inner rails at the lift. Cast along the actual height of both slides. */
export function pantryBearings(lift: Node[], pantry: Node[], measured: string[], faults: string[]) {
  const frame = pantry[0].parent!;
  frame.updateWorldMatrix(true, true);
  const moving = descendants([pantry[0]]);
  let feet = 0;
  for (const z of [-0.45, 0.45]) {
    frame.localToWorld(at.set(0, 0.05, z));
    const leg = surface(pantry[0], up);
    frame.localToWorld(at.set(0, 0.14, z));
    feet = Math.max(feet, Math.abs(leg - surface(frame, down, moving)));
  }
  const cradle = lift[0];
  cradle.updateWorldMatrix(true, true);
  const slides = descendants(lift.slice(1));
  let gap = Infinity;
  for (const side of [-1, 1]) for (const x of [-0.23, 0.23]) for (const i of [1, 2]) {
    const outward = new Vec3(0, 0, side).transformDirection(cradle.matrixWorld);
    const y = -0.102 + i * 0.016;
    ray.set(cradle.localToWorld(at.set(x, y, side * 0.38)), outward);
    const ear = ray.intersectObject(cradle).find(hit => !slides.has(hit.object));
    ray.set(cradle.localToWorld(at.set(x, y, side * 0.52)), outward.negate());
    const bar = ray.intersectObject(lift[i])[0];
    gap = Math.min(gap, ear && bar ? ear.distance + bar.distance - 0.14 : -Infinity);
  }
  measured.push('Pantry legs ' + (feet * 1000).toFixed(2) + ' mm, runner clearance ' + (gap * 1000).toFixed(2) + ' mm');
  if (!(feet < 0.0005 && gap > 0 && Number.isFinite(gap))) faults.push('Suspended lift or pantry support');
}

/** Follow the cylinder ends through the shutter and on the vertical lift.
 * The inner end rests on the spindle and the outer end enters its cleat. */
export function drawerCords(runners: Node[]) {
  const cradle = runners[0], tray = runners[3];
  const cords = cradle.children.filter(child => child.name === 'shelf draw cord');
  const skip = descendants([...cords, ...runners.slice(1)]);
  let error = 0, missing = 0, stowed = 0, extended = 0;
  function attached(line: Node) {
    // Near face of the cleat along the draw direction. A short line cannot
    // reach it, a long one would come through the front face.
    const forward = new Vec3(1, 0, 0).transformDirection(line.matrixWorld);
    line.localToWorld(at.set(0.5, 0, 0)).addScaledVector(forward, -0.06);
    ray.set(at, forward);
    const hit = ray.intersectObject(tray)[0];
    return !!hit && hit.distance >= 0.032 && hit.distance <= 0.055;
  }
  let canary = false;
  return {
    sample() {
      cradle.updateWorldMatrix(true, true);
      for (const line of cords) {
        line.localToWorld(at.set(-0.5, 0, 0));
        error = Math.max(error, Math.abs(at.y - surface(cradle, down, skip) - 0.006));
        if (!line.visible || !attached(line)) missing++;
        if (tray.position.x < 0.3) stowed++;
        if (tray.position.x > 1) extended++;
        if (!canary) {
          line.scale.x -= 0.08;
          canary = !attached(line);
          line.scale.x += 0.08;
          line.updateWorldMatrix(true, false);
        }
      }
    },
    report(label: string, measured: string[], faults: string[]) {
      measured.push(label + ' cord ends ' + stowed + ' in, ' + extended + ' out, missing ' + missing
        + ', spindle gap ' + (error * 1000).toFixed(2) + ' mm');
      if (!canary || cords.length !== 2 || !stowed || !extended || missing || !(error < 0.0005))
        faults.push(label + ' draw cord');
    },
  };
}
