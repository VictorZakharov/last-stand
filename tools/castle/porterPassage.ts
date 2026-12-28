import { type Node, Vec3 } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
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
function project(probes: ReturnType<typeof occupied>, side: number, limit: number,
  visit: (cell: number, z: number, part: string) => void) {
  for (const { joint, pos, local, radius, name } of probes) {
    const { x, y, z } = joint.localToWorld(pos.copy(local));
    if (side > 0 ? z + radius < limit : z - radius > limit) continue;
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

type Trace = { z: number; at: number; part: string };

/** Compare every pose along two adjacent paths, even when interrupted
 * routines put walkers in the same place at different times of day. */
export function passage(label: string, north: Node[], south: Node, from: number, to: number) {
  const forward = north.map(occupied), back = occupied(south);
  const a = new Map<number, Trace>(), b = new Map<number, Trace>();
  function record(probes: ReturnType<typeof occupied>, side: number, edge: Map<number, Trace>, t: number) {
    project(probes, side, side > 0 ? from : to, (key, z, part) => {
      const last = edge.get(key);
      if (!last || side * z > side * last.z) edge.set(key, { z, at: t, part });
    });
  }

  let overlap = false;
  return {
    northern: forward,
    southern: back,
    north(t: number) {
      for (const body of forward) record(body, 1, a, t);
      if (overlap || !a.size) return;
      // A walker must overlap their own recorded space when tested from the other side.
      project(forward[0], -1, to, (key, z) => {
        const near = a.get(key);
        if (near && near.z > z) overlap = true;
      });
    },
    sample(t: number) {
      record(back, -1, b, t);
    },
    report(measured: string[], faults: string[]) {
      let gap = Infinity, when = '';
      for (const [key, south] of b) {
        const north = a.get(key);
        if (!north || south.z - north.z >= gap) continue;
        gap = south.z - north.z;
        when = south.part + '@' + south.at.toFixed(2) + ' past ' + north.part + '@' + north.at.toFixed(2);
      }
      measured.push(label + ' ' + gap.toFixed(3) + ' m, ' + when);
      if (!overlap) faults.push(label + ' missed an overlapping body');
      if (!(gap > 0.02 && Number.isFinite(gap))) faults.push(label + ' did not clear 2 cm');
    },
  };
}
