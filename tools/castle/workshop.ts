// The ward workers who carry their tools between tasks. Run just one complete
// round with their actual walk and grips, before checking contact in the ward.
import { CASTLE_FOLK, CASTLE_HANDS } from '../../src/data/castle';
import { BEDS, GARDEN, GARDEN_FOLK } from '../../src/data/castleGarden';
import { COURT, groundAt } from '../../src/data/castlePlan';
import { Node, Vec3, World } from '../../src/engine/api/index.ts';
import { fistAxisLocal, preloadHands } from '../../src/entities/models/hands';
import { particles } from '../../src/fx/particles';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import type { Body } from '../../src/world/castle/folk';
import { EDGING } from '../../src/world/castle/gardenTerrace';
import { castleMats } from '../../src/world/castle/mats';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { transitions } from './transitions';

const workers = ['carrier', 'cook', 'gardener', 'gateSergeant', 'smith'];

function shears(node: Node) {
  const blades: Node[] = [];
  node.traverse(n => { if (n.name === 'shears blade') blades.push(n); });
  if (blades.length !== 2) throw Error('Missing shear blades');
  const { hands } = node.userData.motionRig as Body;
  const fists = [hands.L, hands.R];
  const at = new Vec3();
  const edge = blades[1].getObjectByName('shears cutting edge')!;
  const sides = BEDS.flatMap(loop => loop.map(([x, z], i) => {
    const [nextX, nextZ] = loop[(i + 1) % loop.length];
    const dx = nextX - x, dz = nextZ - z;
    return { x: x + GARDEN.x, z: z + GARDEN.z, dx, dz, d2: dx * dx + dz * dz };
  }));
  const cuts = new Map<string, { min: number; max: number; offset: number; n: number }>();
  let previous = 0;
  const apertures = new Map<string, { min: number; max: number }>();
  let off = 0, low = Infinity, high = 0, closed = Infinity, open = 0, peak = '';
  return {
    sample() {
      for (const [i, blade] of blades.entries()) {
        const hand = fists[i];
        blade.worldToLocal(hand.vis.localToWorld(fistAxisLocal(hand, 0.014, at)));
        const gap = Math.hypot(at.x, at.y);
        if (gap > off) { off = gap; peak = G.time.toFixed(2); }
        low = Math.min(low, -at.z);
        high = Math.max(high, -at.z);
      }
      closed = Math.min(closed, blades[1].rotation.y);
      open = Math.max(open, blades[1].rotation.y);
      const action = node.userData.action || 'walk';
      const opening = blades[1].rotation.y + edge.rotation.y;
      if ((action === 'prune' || action === 'snip') && previous > 0 && opening <= 0) {
        const task = node.userData.task;
        if (!cuts.has(task)) cuts.set(task, { min: Infinity, max: -Infinity, offset: 0, n: 0 });
        const cut = cuts.get(task)!;
        edge.localToWorld(at.set(0, 0, 0.21));
        const height = at.y - COURT - EDGING.high;
        cut.min = Math.min(cut.min, height);
        cut.max = Math.max(cut.max, height);
        cut.n++;
        let nearest = Infinity;
        for (const side of sides) {
          const x = at.x - side.x, z = at.z - side.z;
          const u = Math.max(0, Math.min(1, (x * side.dx + z * side.dz) / side.d2));
          nearest = Math.min(nearest, Math.hypot(x - u * side.dx, z - u * side.dz));
        }
        cut.offset = Math.max(cut.offset, nearest);
      }
      previous = opening;
      if (!apertures.has(action)) apertures.set(action, { min: Infinity, max: 0 });
      const aperture = apertures.get(action)!;
      aperture.min = Math.min(aperture.min, blades[1].rotation.y);
      aperture.max = Math.max(aperture.max, blades[1].rotation.y);
    },
    report(measured: string[], faults: string[]) {
      if (cuts.size !== 6) faults.push('Missing a hedge cut');
      for (const [task, c] of cuts) {
        measured.push(`Shears ${task} ×${c.n}, above ${c.min.toFixed(3)} to ${c.max.toFixed(3)}, offset ${c.offset.toFixed(3)}`);
        // The tips run a further 55 mm beyond this station. Allow for the
        // shoots standing above and out from the trimmed core (garden.ts).
        if (c.min < 0.036 || c.max > 0.098 || c.offset > EDGING.thick / 2 + 0.025) faults.push('Shears missed ' + task);
      }
      for (const [action, { min, max }] of apertures) measured.push(`Shears ${action} ${min.toFixed(3)}–${max.toFixed(3)}`);
      measured.push(`Shears off ${off.toFixed(4)} at ${peak}, along ${low.toFixed(3)}–${high.toFixed(3)}, angle ${closed.toFixed(3)}–${open.toFixed(3)}`);
      if (!(off < 0.004 && low >= 0.17 && high <= 0.19 && closed >= 0.3 && open <= 1.1 && open - closed > 0.25))
        faults.push('Shears slipped or never cut');
    },
  };
}

export async function workshop(names: string[]) {
  const roles = names.length ? names : workers;
  for (const id of roles) if (!workers.includes(id)) throw Error('Unknown ward worker ' + id);
  G.scene = new World();
  if (roles.includes('smith')) particles.init(G.scene);
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  holdHour(10);
  const floor = wardRelief();
  let step = floor.next();
  while (!step.done) step = floor.next();
  setRelief(step.value);
  await preloadHands();
  const group = new Node();
  const company = new Company({ group, mats: castleMats(), obstacles: [], floorAt: groundAt });
  const hands = CASTLE_HANDS.filter(person => roles.includes(person.livery));
  const folk = [...CASTLE_FOLK, ...GARDEN_FOLK].filter(person => roles.includes(person.id));
  for (const wait of company.seating(hands, folk)) await wait;
  const measured: string[] = [], faults: string[] = [];
  const cutting = roles.includes('gardener') ? shears(group.getObjectByName('castle gardener')!) : null;
  const actors = roles.map(id => {
    const node = group.getObjectByName('castle ' + id)!;
    node.userData.rehearse = true;
    return { id, node, movement: transitions(node), tasks: new Set<string>() };
  });
  for (let frame = 1; frame <= 150 * 30; frame++) {
    G.time = frame / 30;
    company.update(1 / 30, G.time);
    cutting?.sample();
    if (roles.includes('smith')) particles.glow.update(1 / 30);
    for (const actor of actors) {
      const task = actor.node.userData.task;
      if (task && !actor.tasks.has(task)) {
        measured.push(`${G.time.toFixed(2)} s  ${actor.id}  ${task}`);
        actor.tasks.add(task);
      }
      actor.movement.sample(G.time);
    }
  }
  cutting?.report(measured, faults);
  for (const actor of actors) {
    if (actor.tasks.size < 10) faults.push('Incomplete work for ' + actor.id + ': ' + actor.tasks.size);
    actor.movement.report(measured, faults);
  }
  return { measured, faults };
}
