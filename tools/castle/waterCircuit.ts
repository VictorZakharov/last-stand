import { fromFrame } from '../../src/data/castlePlan';
import { type Mesh, type Node, Vec3 } from '../../src/engine/api/index.ts';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import type { Company } from '../../src/world/castle/company';
import { RACK } from '../../src/world/castle/toolStations';
import { waterFor } from '../../src/world/castle/waterRun';

/** One short round, both lower-ward deliveries and a break with the
 * empty beam on its forks. Sample the actual jets after the pail solve. */
export function waterCircuit(company: Company, actor: Node, hz: number) {
  const water = waterFor(actor)!;
  const streams: Mesh[] = [];
  actor.traverse(n => {
    if (n.name === 'bucket stream') streams.push(n as Mesh);
  });
  const measured: string[] = [], faults: string[] = [];
  const seen = new Set<string>();
  const mark = new Vec3();
  let rest = 0, error = 0, gap = Infinity, landed = 0, leaks = 0, first = '';
  let tail: Mesh | undefined;
  const levels = water.troughs.map(t => t.water.position.y);
  for (let frame = 1; frame <= 500 * hz; frame++) {
    holdHour(10.2 + frame / (3600 * hz));
    G.time = frame / hz;
    company.update(1 / hz, G.time);
    const { site, water: surface } = water.target;
    const wet = streams.find(n => n.visible);
    if (wet && actor.userData.phase >= 0.334) {
      if (!seen.has(surface.name)) {
        measured.push(surface.name + ' first pour at ' + G.time.toFixed(2));
        seen.add(surface.name);
      }
      const { position } = wet.geometry.attributes;
      mark.set(0, 0, 0);
      for (let i = 96; i < 103; i++) {
        mark.x += position.getX(i) / 7;
        mark.y += position.getY(i) / 7;
        mark.z += position.getZ(i) / 7;
      }
      wet.localToWorld(mark);
      const [u, v] = fromFrame(site, mark.x, mark.z);
      gap = Math.min(gap, site.half - Math.abs(u), site.depth - Math.abs(v));
      error = Math.max(error, Math.abs(surface.position.y - mark.y));
      landed++;
    }
    water.troughs.forEach(({ water: w }, i) => {
      if (w.position.y > levels[i] && (!(wet || tail) || w !== surface)) leaks++;
      levels[i] = w.position.y;
    });
    // The last fraction lands in the interval ending with the first dry frame.
    tail = wet;
    const { x, z } = actor.position;
    if (Math.hypot(x - RACK.at[0], z - RACK.at[1]) < 0.01) {
      if (!first) first = G.time.toFixed(1);
      rest++;
    }
    if (seen.size === 3 && rest > 12 * hz && water.trips >= 4) break;
  }
  measured.push('Water impacts ' + landed + ', rim ' + gap.toFixed(3)
    + ', level error ' + error.toFixed(4) + ', leaks ' + leaks);
  measured.push('Rest at ' + first + ' for ' + (rest / hz).toFixed(1) + ' s, ' + water.trips + ' trips');
  if (leaks || gap < 0.12 || error > 0.002 || landed < 3 * hz || seen.size !== 3) faults.push('Water delivery');
  if (rest < 12 * hz || water.trips < 4) faults.push('Missing rest or return to work');
  return { measured, faults };
}
