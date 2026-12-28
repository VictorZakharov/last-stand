// The lift follows the half-hour clock while the cook walks his own round.
// The cook can be at any point along his route as the men return to the lift.
import { Node, Vec3 } from '../../src/engine/api/index.ts';
import { serviceAt } from '../../src/world/castle/cellarDeliveryService';
import { GOODS, ISSUE, type Goods } from '../../src/world/castle/dayBook';
import type { Body } from '../../src/world/castle/folk';
import type { CastleMats } from '../../src/world/castle/mats';
import { porters } from '../../src/world/castle/porter';
import { bodyProbes } from './porterObstacles';

function occupied(node: Node) {
  const probes = bodyProbes(node);
  for (const probe of probes) if (probe.name === 'shoulder') probe.radius = 0.093;
  const { j, hands } = node.userData.motionRig as Body;
  const add = (joint: Node, name: string, radius: number, local: Vec3) =>
    probes.push({ joint, name, radius, local, pos: new Vec3() });
  for (const hand of [hands.L, hands.R]) {
    add(hand.s > 0 ? j.shoulderL : j.shoulderR, 'upper arm', 0.074, new Vec3(0, -0.15, 0));
    add(hand.s > 0 ? j.elbowL : j.elbowR, 'sleeve', 0.06, new Vec3(0, -0.14, 0));
    add(hand.s > 0 ? j.thighL : j.thighR, 'thigh', 0.09, new Vec3(0, -0.22, 0));
    add(hand.vis.parent!, 'wrist', 0.054, new Vec3());
    for (const f of hand.f) add(f.j[2], 'finger', f.r, new Vec3(0, -f.len[2], 0));
  }
  return probes;
}

// Project onto the vertical plane between the two paths. In each 3 cm cell
// keep the furthest reach toward the other path, including the cell edges.
const pitch = 0.03;
function project(probes: ReturnType<typeof occupied>, side: number,
  visit: (cell: number, z: number, part: string) => void) {
  for (const { joint, pos, local, radius, name } of probes) {
    const { x, y, z } = joint.localToWorld(pos.copy(local));
    if (side > 0 ? z + radius < 4 : z - radius > 5.65) continue;
    for (let i = Math.floor((x - radius) / pitch); i * pitch <= x + radius; i++) {
      const dx = Math.max(0, i * pitch - x, x - (i + 1) * pitch);
      for (let k = Math.floor((y - radius) / pitch); k * pitch <= y + radius; k++) {
        const dy = Math.max(0, k * pitch - y, y - (k + 1) * pitch);
        const depth = radius * radius - dx * dx - dy * dy;
        if (depth >= 0) visit(i * 256 + k, z + side * Math.sqrt(depth), name);
      }
    }
  }
}

/** Save the space the crew use, then compare every cook pose against it. */
export async function kitchenPassage(baker: Node, mats: CastleMats, hz: number) {
  const build = porters(new Node(), mats, 'kitchen');
  let work = build.next();
  while (!work.done) {
    await work.value;
    work = build.next();
  }
  const edge = new Map<number, { z: number; at: number; part: string }>();
  const crew = work.value.crew.map(occupied);
  const lifted = new Set<Goods>(), returned = new Set<Goods>();
  for (let i = 15 * hz; i <= 96 * hz; i++) {
    const t = ISSUE + i / hz;
    const service = serviceAt(t);
    const { job } = service;
    work.value.pose(1 / hz, t, job);
    if (job.grip === 1 && job.lift === 1) lifted.add(job.load);
    if (service.active && service.t > 14 && !job.grip) returned.add(job.load);
    for (const body of crew) project(body, 1, (key, z, part) => {
      const last = edge.get(key);
      if (!last || z > last.z) edge.set(key, { z, at: t, part });
    });
  }
  // The last porter at his post must intersect his own recorded space.
  let overlap = false;
  project(crew[0], -1, (key, z) => {
    const near = edge.get(key);
    if (near && near.z > z) overlap = true;
  });
  if (!overlap) throw Error('Cook clearance missed an overlapping body');
  for (const load of GOODS) {
    if (!lifted.has(load) || !returned.has(load)) throw Error('Missing trip past cook for ' + load);
  }
  const cook = occupied(baker);
  let gap = Infinity, when = '';
  return {
    sample(t: number) {
      project(cook, -1, (key, z, part) => {
        const near = edge.get(key);
        if (!near || z - near.z >= gap) return;
        gap = z - near.z;
        when = part + '@' + t.toFixed(2) + ' past ' + near.part + '@' + near.at.toFixed(2);
      });
    },
    report(measured: string[], faults: string[]) {
      measured.push('Cook to crew ' + gap.toFixed(3) + ' m, ' + when);
      if (!(gap > 0.02 && Number.isFinite(gap))) faults.push('Cook and porters within 2 cm');
    },
  };
}
