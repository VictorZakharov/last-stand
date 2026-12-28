// Follow the studs and their own fabric edges through a stride and a flight of stairs.
import { COURT, FRONT, FRONT_FOOT, groundAt, KEEP_FLOOR, STEP } from '../../src/data/castlePlan';
import { Vec3, type SkinnedMesh } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { outfit, type Role } from '../../src/world/castle/outfit';
import { Treads } from '../../src/world/castle/treads';

interface Stitch { stud: number; cloth: number }

// Each stud begins at an existing panel vertex, with its peak 4 mm above
// it. Find the supporting edges among the actual rendered triangles. This
// also catches trim sewn into a hidden or discarded part of the garment.
function stitches(mesh: SkinnedMesh): Stitch[] {
  const { position } = mesh.geometry.attributes;
  const faces = mesh.geometry.index!.array;
  const rest = (at: number) => new Vec3().fromBufferAttribute(position, at);
  const matches: Stitch[] = [];
  for (let i = 0; i + 5 < position.count; i++) {
    if (position.getY(i) > 0.9 || position.getZ(i) < 0.1) continue;
    const centre = rest(i);
    if (Math.abs(centre.distanceTo(rest(i + 1)) - 0.004) > 1e-6) continue;
    let cloth = i - 1;
    while (cloth >= 0 && centre.distanceToSquared(rest(cloth)) > 1e-12) cloth--;
    if (cloth < 0) continue;
    const edges = new Set<number>();
    for (let k = 0; k < faces.length; k += 3) {
      if (faces[k] >= i || faces[k + 1] >= i || faces[k + 2] >= i) continue;
      if (faces[k] !== cloth && faces[k + 1] !== cloth && faces[k + 2] !== cloth) continue;
      edges.add(faces[k]).add(faces[k + 1]).add(faces[k + 2]);
    }
    edges.delete(cloth);
    matches.push({ stud: i, cloth });
    for (let stud = i + 2; stud <= i + 5; stud++) {
      const corner = rest(stud);
      for (const end of edges) {
        if (corner.distanceTo(rest(end)) > 1e-6) continue;
        matches.push({ stud, cloth: end });
        break;
      }
    }
    i += 5;
  }
  return matches;
}

// The cloak starts with a row 30 cm above the floor. Its hem must always
// hang below the next row, including the corner next to the trailing leg.
function capeCheck(mesh: SkinnedMesh, hz: number) {
  const { position } = mesh.geometry.attributes;
  let start = 0, width = 0;
  const low = (i: number) => Math.abs(position.getY(i) - 0.3) < 1e-5 && position.getZ(i) < -0.02;
  while (start < position.count && !low(start)) start++;
  while (start + width < position.count && low(start + width)) width++;
  if (width < 30 || Math.abs(position.getY(start + width) - 0.45) > 1e-5) throw Error('Missing cape');
  const hem = new Vec3(), fold = new Vec3();
  const previous = Array.from({ length: width }, () => new Vec3());
  let drop = Infinity, speed = 0;
  return {
    sample(pose: ReturnType<SkinnedMesh['poser']>, t: number) {
      for (let k = 0; k < width; k++) {
        pose(start + k, hem);
        pose(start + width + k, fold);
        drop = Math.min(drop, fold.y - hem.y);
        if (t > 0) speed = Math.max(speed, previous[k].distanceTo(hem) * hz);
        previous[k].copy(hem);
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Cape ${width} folds drop ${drop.toFixed(3)}m, peak ${speed.toFixed(2)}m/s`);
      if (!(drop > 0.015)) faults.push('Cape hem turned up');
      if (!(speed < 2)) faults.push('Cape snapped at the landing');
    },
  };
}

function steps(body: Body, hz: number, sample: () => void, measured: string[], faults: string[], gown: boolean) {
  const dt = 1 / hz, speed = gown ? 0.95 : 0.74;
  const mesh = body.root.getObjectByName('castle cloth') as SkinnedMesh;
  const cape = gown ? capeCheck(mesh, hz) : undefined;
  const { position } = mesh.geometry.attributes;
  const hem: number[] = [];
  const point = new Vec3();
  // Below the knee the long hem, braid, cape and its binding stand well
  // outside the boots. A level paving check misses the uphill tread entirely.
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    if (point.y < 0.55 && Math.hypot(point.x, point.z) > 0.26) hem.push(i);
  }
  if (gown && hem.length < 500) throw Error('Missing the floor-length gown');
  for (const sign of [-1, 1]) {
    let gap = Infinity, caught = '';
    const goal = { x: 0, z: sign * speed };
    const stair = new Treads(body.gait.legs.measureFeet());
    const start = sign > 0 ? FRONT.edge - 0.9 : FRONT_FOOT + 0.9;
    body.gait.place();
    body.root.rotation.y = sign > 0 ? 0 : Math.PI;
    for (let time = 0; time * speed < FRONT_FOOT - FRONT.edge + 1.8; time += dt) {
      const z = start + goal.z * time;
      const onStairs = z > FRONT.edge - 0.9 && z < FRONT_FOOT + 0.86;
      const y = KEEP_FLOOR - STEP.rise * ((z - FRONT.edge) / FRONT.going + 0.5);
      body.root.position.set(0, Math.max(COURT, Math.min(KEEP_FLOOR, y)), z);
      body.pose(dt, time, { goal, speed, stair: onStairs ? stair : undefined,
        left: null, right: null, look: null, lean: 0, turn: 0 });
      body.root.updateMatrixWorld(true);
      sample();
      const pose = mesh.poser();
      cape?.sample(pose, time);
      for (const i of hem) {
        pose(i, point).applyMatrix4(mesh.matrixWorld);
        const d = point.y - groundAt(point.x, point.z);
        if (d >= gap) continue;
        gap = d;
        const rest = new Vec3().fromBufferAttribute(position, i);
        caught = [z, rest.x, rest.y, rest.z].map(n => n.toFixed(3)).join(',');
      }
    }
    if (hem.length) {
      const where = sign > 0 ? 'descending' : 'ascending';
      measured.push(`Skirt ${where}, ${hem.length} vertices, ${gap.toFixed(4)}m at root Z and rest XYZ ${caught}`);
      if (!(gap > 0)) faults.push('Skirt through stone ' + where);
    }
  }
  cape?.report(measured, faults);
}

/** Measure the five anchors and all twenty corners, including on Isolde's
 * route from the keep. An unsewn row of boxed studs fails the count. */
export function panelTrim(body: Body, id: Role) {
  const look = outfit(id);
  if (look.over || look.porter || id === 'carrier') return;
  const mesh = body.root.getObjectByName('castle cloth') as SkinnedMesh;
  const points = stitches(mesh);
  const a = new Vec3(), pin = new Vec3();
  let gap = 0, frames = 0;
  function sample() {
    const pose = mesh.poser();
    for (const { stud, cloth } of points) {
      gap = Math.max(gap, pose(cloth, a).distanceTo(pose(stud, pin)));
    }
    frames++;
  }
  return {
    sample,
    report(hz: number, measured: string[], faults: string[]) {
      const level = frames;
      if (id === 'castellan' || id === 'guard') steps(body, hz, sample, measured, faults, id === 'castellan');
      const stamp = `${points.length} stitches, ${frames - level} stair frames`;
      measured.push(`${id} trim ${stamp}, ${gap.toFixed(5)}m`);
      if (points.length !== 25 || !(gap < 0.0001)) faults.push(id + ' loose hem trim');
    },
  };
}
