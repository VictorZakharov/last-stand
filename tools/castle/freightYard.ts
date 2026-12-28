// Build the actual bench, pail and bowyer's bench. Paving alone misses
// furniture added outside the road, and a seeded raven can start underneath it.
import { groundAt, WALLS } from '../../src/data/castlePlan';
import { boundsOf, Node, Vec3, type Box3 } from '../../src/engine/api/index.ts';
import type { Obstacle } from '../../src/types';
import { buildBirds } from '../../src/world/castle/birds';
import type { Body } from '../../src/world/castle/folk';
import { clearOfTeam } from '../../src/world/castle/freightRoute';
import type { CastleMats } from '../../src/world/castle/mats';
import { training } from '../../src/world/castle/sand';
import { bowyer } from '../../src/world/castle/stalls';

function toBox({ min, max }: Box3, x: number, z: number): number {
  return Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z));
}

/** The lower ward obstacles and ravens met by the departing train. */
export function gateYard(mats: CastleMats, obstacles: Obstacle[], driver: Body, hz: number) {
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
  let people = Infinity, clearance = Infinity, foot = Infinity, animals = Infinity;
  let inside = 0, flew = 0, returned = 0;
  const old = !clearOfTeam(7, 18) && !clearOfTeam(-3.4, 7.3);
  return {
    step(t: number) {
      if (t === 11) visitor.copy(ravens[2].position);
      if (t === 13) visitor.set(0, 0, 13);
      birds.update(1 / hz, t, visitor);
      const moving = obstacles.filter(item => item.moves);
      for (const bird of ravens) {
        const { x, y, z } = bird.position;
        if (y < groundAt(x, z) + 0.23 && !clearOfTeam(x, z)) inside++;
        if (y > groundAt(x, z) + 2.1) {
          if (bird === ravens[2]) flew++;
          continue;
        }
        if (flew && bird === ravens[2] && y < groundAt(x, z) + 0.03) returned++;
        for (const item of moving) {
          animals = Math.min(animals, Math.hypot(x - item.x, z - item.z) - item.r - 0.23);
        }
      }
      if (t > 23 && t < 360) return;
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
        + `bowyer ${clearance.toFixed(3)} m`);
      measured.push(`Ravens ${ravens.length}, ${inside} inside, ${flew} aloft, ${returned} landed, `
        + `team clearance ${animals.toFixed(3)} m`);
      if (!old || !(people > 0.15 && foot > 0.15 && clearance > 0.2)) faults.push('Furniture');
      if (ravens.length !== 4 || inside || !flew || !returned || animals < 0.1) faults.push('Raven in wagon lane');
    },
  };
}
