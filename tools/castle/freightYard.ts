// Build the actual bench, pail and bowyer's bench. Paving alone misses
// furniture added outside the road, and a seeded raven can start underneath it.
import { fromFrame, groundAt, WALLS } from '../../src/data/castlePlan';
import { boundsOf, Node, Vec3, type Box3 } from '../../src/engine/api/index.ts';
import type { Obstacle } from '../../src/types';
import { buildBirds } from '../../src/world/castle/birds';
import type { Body } from '../../src/world/castle/folk';
import { clearOfTeam, SHED } from '../../src/world/castle/freightRoute';
import type { CastleMats } from '../../src/world/castle/mats';
import { training } from '../../src/world/castle/sand';
import { bowyer } from '../../src/world/castle/stalls';

function toBox({ min, max }: Box3, x: number, z: number): number {
  return Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z));
}

/** The lower ward obstacles and ravens met by the departing train. */
export function shedYard(mats: CastleMats, obstacles: Obstacle[], driver: Body, hz: number) {
  const group = new Node();
  const yard = { group, mats, updaters: [], floorAt: groundAt, obstacles };
  training(yard);
  bowyer(yard);
  group.updateMatrixWorld(true);
  const bench = boundsOf(group.getObjectByName('recruits bench')!, undefined, true);
  const bows = boundsOf(group.getObjectByName('bowyer')!, undefined, true);
  const spots = [-8, -6, -4, -2].map(x => new Vec3(x, WALLS.walk + 1.13, 22 + 0.23 * x));
  const build = buildBirds(group, spots);
  let frame = build.next();
  while (!frame.done) frame = build.next();
  const birds = frame.value;
  const ravens = group.children.filter(child => child.name === 'raven');
  const visitor = new Vec3(0, 0, 13), toe = new Vec3();
  let people = Infinity, clearance = Infinity, foot = Infinity, shed = Infinity, animals = Infinity;
  let inside = 0, flew = 0, returned = 0;
  for (const item of obstacles) {
    if (!item.moves && Math.hypot(item.x - SHED.x, item.z - SHED.z) < 6) {
      const [x, z] = fromFrame(SHED, item.x, item.z);
      if (Math.abs(x) < SHED.half && z < 0 && z > -SHED.depth) {
        const d = Math.min(toBox(bench, item.x, item.z), toBox(bows, item.x, item.z));
        shed = Math.min(shed, d - item.r);
      }
    }
  }
  const old = !clearOfTeam(-3.6, 10.4) && !clearOfTeam(-6.3, 9.55);
  return {
    step(t: number) {
      if (t === 11) visitor.copy(ravens[2].position);
      if (t === 13) visitor.set(0, 0, 13);
      birds.update(1 / hz, t, visitor);
      const moving = obstacles.filter(item => item.moves);
      for (const bird of ravens) {
        const { x, y, z } = bird.position;
        const [u, v] = fromFrame(SHED, x, z);
        if (Math.abs(u) < SHED.half + 0.36 && v > -SHED.depth - 0.36 && v < 0.36 && y < 3.2) inside++;
        if (y > groundAt(x, z) + 2.1) {
          if (bird === ravens[2]) flew++;
          continue;
        }
        if (flew && bird === ravens[2] && y < groundAt(x, z) + 0.03) returned++;
        for (const item of moving) {
          animals = Math.min(animals, Math.hypot(x - item.x, z - item.z) - item.r - 0.23);
        }
      }
      if (t > 13 && t < 389) return;
      for (const { x, z, r } of moving) {
        people = Math.min(people, toBox(bench, x, z) - r);
        clearance = Math.min(clearance, toBox(bows, x, z) - r);
      }
      for (const ankle of [driver.j.ankleL, driver.j.ankleR]) {
        ankle.localToWorld(toe.set(0, 0, 0.174));
        foot = Math.min(foot, toBox(bench, toe.x, toe.z) - 0.054);
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Recruits' seat ${people.toFixed(3)} m from team, ${foot.toFixed(3)} m from boots, `
        + `bowyer ${clearance.toFixed(3)} m, furniture to shed ${shed.toFixed(3)} m`);
      measured.push(`Ravens ${ravens.length}, ${inside} inside, ${flew} aloft, ${returned} landed, `
        + `team clearance ${animals.toFixed(3)} m`);
      if (!old || !(people > 0.15 && foot > 0.15 && clearance > 0.2 && shed > 0.05)) faults.push('Furniture');
      if (ravens.length !== 4 || inside || !flew || !returned || animals < 0.1) faults.push('Raven in wagon lane');
    },
  };
}
