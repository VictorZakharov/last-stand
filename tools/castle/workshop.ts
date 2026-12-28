// The ward workers who carry their tools between tasks. Run just one complete
// round with their actual walk and grips, before checking contact in the ward.
import { ANVIL_AT, CASTLE_FOLK, CASTLE_HANDS, INNER_WATCH, PLACES } from '../../src/data/castle';
import { ARCHES, ARCH_WORK, BEDS, GARDEN, GARDEN_FOLK } from '../../src/data/castleGarden';
import { COURT, FRONT, FRONT_FOOT, groundAt, within } from '../../src/data/castlePlan';
import { type Mesh, Node, Raycaster, Vec3, World } from '../../src/engine/api/index.ts';
import { fistAxisLocal, preloadHands } from '../../src/entities/models/hands';
import { particles } from '../../src/fx/particles';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import type { Body } from '../../src/world/castle/folk';
import { EDGING } from '../../src/world/castle/gardenTerrace';
import { CASTLE_BOOT } from '../../src/world/castle/limbwear';
import { castleMats } from '../../src/world/castle/mats';
import { WASH } from '../../src/world/castle/pailWater';
import { FORGE } from '../../src/world/castle/smithy';
import { castleTalk } from '../../src/world/castle/talking';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { closing } from './closing';
import { drill } from './drill';
import { kitchen, ladleJoint } from './kitchen';
import { manuscript } from './manuscript';
import { waterCircuit } from './waterCircuit';
import { waterRound } from './pails';
import { sampleRate } from './sampling';
import { shiftGear } from './shiftGear';
import { stairHands } from './stairHands';
import { transitions } from './transitions';

const workers = ['carrier', 'cook', 'gardener', 'gateSergeant', 'smith'];

function forge(node: Node) {
  const hammer = node.getObjectByName('hammer head')!, tongs = node.getObjectByName('smith tongs')!;
  const shoe = node.getObjectByName('hot shoe')!;
  const jaws = tongs.children.filter(child => child.name === 'smith jaw') as Mesh[];
  if (jaws.length !== 2) throw Error('Missing tong jaw');
  const { hands } = node.userData.motionRig as Body;
  const at = new Vec3(), centre = new Vec3(), last = new Vec3(), tip = new Vec3();
  let hidden = 0, loose = 0, gap = 0, jump = 0, when = '', rising = false, impacts = 0;
  let miss = 0, high = -Infinity, low = Infinity, bottom = Infinity, skipped = 0;
  let down = 1, off = 0, near = Infinity, far = -Infinity, worst = '';
  const face = new Vec3(), toe = new Vec3();
  const fire = within(within(PLACES.smithy, FORGE.left, FORGE.out, FORGE.turn), 0.2, 0);
  let heated = 0, coal = Infinity, bite = 0;
  return {
    sample() {
      if (!hammer.parent!.visible || !tongs.visible || !shoe.visible) hidden++;
      for (const [hand, tool, r] of [[hands.L, tongs, 0.014], [hands.R, hammer.parent!, 0.015]] as const) {
        hand.vis.localToWorld(fistAxisLocal(hand, r, at));
        loose = Math.max(loose, at.distanceTo(tool.getWorldPosition(centre)));
      }
      tongs.localToWorld(tip.set(0, 0.43, 0));
      shoe.getWorldPosition(centre);
      gap = Math.max(gap, tip.distanceTo(centre));
      // Follow both actual tube ends, not just the parent of the horseshoe.
      // One jaw used to float free of its rein, even with zero error at the grip.
      for (const [index, jaw] of jaws.entries()) {
        const points = jaw.geometry.attributes.position;
        const end = points.count - 7;
        tip.set(points.getX(end), points.getY(end), points.getZ(end));
        tip.add(at.set(points.getX(end + 3), points.getY(end + 3), points.getZ(end + 3)));
        shoe.worldToLocal(jaw.localToWorld(tip.multiplyScalar(0.5)));
        bite = Math.max(bite, tip.distanceTo(at.set(0.008, index ? -0.0126 : 0.0126, 0.017)));
        if (!jaw.visible) hidden++;
      }
      const step = last.lengthSq() ? last.distanceTo(centre) : 0;
      if (step > jump) {
        jump = step;
        when = G.time.toFixed(2);
      }
      last.copy(centre);
      if (node.userData.action === 'temper') {
        shoe.localToWorld(toe.set(-0.05, 0, 0.102));
        const radius = Math.hypot(toe.x - fire.x, toe.z - fire.z);
        if (radius < 0.53 && toe.y < 1.25) {
          heated++;
          coal = Math.min(coal, toe.y);
        }
      }
      if (node.userData.action !== 'hammer') {
        if (rising) skipped++;
        rising = false;
        return;
      }
      hammer.getWorldPosition(at);
      if (at.y > 1.4) rising = true;
      if (!rising || at.y > 1.03) return;
      node.worldToLocal(hands.R.vis.parent!.getWorldPosition(face));
      if (face.y > 1.004) return;
      rising = false;
      impacts++;
      miss = Math.max(miss, Math.hypot(at.x - ANVIL_AT.x, at.z - ANVIL_AT.z));
      low = Math.min(low, centre.y);
      high = Math.max(high, centre.y);
      bottom = Math.min(bottom, at.y);
      hammer.localToWorld(face.set(0, 0, 0.075));
      down = Math.min(down, (at.y - face.y) / 0.0735);
      const contact = face.y - centre.y - 0.0084;
      near = Math.min(near, contact);
      far = Math.max(far, contact);
      // The work is a U, open near the jaws. Strike the iron across the toe.
      shoe.localToWorld(toe.set(-0.05, 0, 0.102));
      const distance = Math.hypot(face.x - toe.x, face.z - toe.z);
      if (distance > off) {
        off = distance;
        node.worldToLocal(toe);
        node.worldToLocal(face);
        worst = `at ${G.time.toFixed(2)}, xz ${face.x.toFixed(3)},${face.z.toFixed(3)} vs ${toe.x.toFixed(3)},${
          toe.z.toFixed(3)}`;
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Forge hidden ${hidden}, grips ${loose.toFixed(4)}, jaws ${gap.toFixed(4)}, step ${
        jump.toFixed(3)} at ${when}`);
      measured.push(`Forge blows ${impacts}, anvil offset ${miss.toFixed(3)}, head ${bottom.toFixed(3)}, shoe ${
        low.toFixed(3)}–${high.toFixed(3)}`);
      measured.push(`Forge face down ${down.toFixed(3)}, iron gap ${near.toFixed(4)} to ${far.toFixed(
        4)}, toe offset ${off.toFixed(3)} ${worst}`);
      measured.push(`Forge heated ${heated} frames, height ${coal.toFixed(3)}, heel offset ${bite.toFixed(4)}`);
      if (!(bite < 0.002)) faults.push('Open tong jaw at the heel');
      if (heated < 36 || coal < 1) faults.push('Missed the coals or struck the hearth');
      if (hidden || loose > 0.002 || gap > 0.006 || jump > 0.1) faults.push('Hidden or loose forge tools');
      if (skipped || impacts < 48 || miss > 0.12 || low < 0.847 || high > 0.855 || down < 0.996 || off > 0.026
        || near < -0.006 || far > 0.006) faults.push('Hammer missed the work or cut short ' + skipped + ' swings');
    },
  };
}

function shears(node: Node) {
  const blades: Node[] = [];
  node.traverse(n => { if (n.name === 'shears blade') blades.push(n); });
  if (blades.length !== 2) throw Error('Missing shear blades');
  const { hands, j } = node.userData.motionRig as Body;
  const fists = [hands.L, hands.R];
  const targets = [j.head, j.chest, j.handL, j.handR];
  const arch = new Vec3(GARDEN.x + ARCHES.out, COURT, GARDEN.z + ARCHES.half);
  const clear = targets.map(() => Infinity);
  const toLattice = (v: Vec3) => Math.hypot(Math.max(0, Math.abs(v.x) - ARCHES.deep), v.z);
  let gap = Infinity;
  const at = new Vec3();
  const edge = blades[1].getObjectByName('shears cutting edge')!;
  const sides = BEDS.flatMap(loop => loop.map(([x, z], i) => {
    const [nextX, nextZ] = loop[(i + 1) % loop.length];
    const dx = nextX - x, dz = nextZ - z;
    return { x: x + GARDEN.x, z: z + GARDEN.z, dx, dz, d2: dx * dx + dz * dz };
  }));
  const cuts = new Map<string, { min: number; max: number; offset: number; n: number; rose: boolean }>();
  let previous = 0;
  const apertures = new Map<string, { min: number; max: number }>();
  let off = 0, low = Infinity, high = 0, closed = Infinity, open = 0, peak = '';
  return {
    sample() {
      for (const [i, blade] of blades.entries()) {
        const hand = fists[i];
        blade.worldToLocal(hand.vis.localToWorld(fistAxisLocal(hand, 0.014, at)));
        const gap = Math.hypot(at.x, at.y);
        if (gap > off) {
          off = gap;
          peak = G.time.toFixed(2);
        }
        low = Math.min(low, -at.z);
        high = Math.max(high, -at.z);
      }
      closed = Math.min(closed, blades[1].rotation.y);
      open = Math.max(open, blades[1].rotation.y);
      const action = node.userData.action || 'walk';
      const opening = blades[1].rotation.y + edge.rotation.y;
      targets.forEach((target, i) => {
        target.getWorldPosition(at).sub(arch);
        clear[i] = Math.min(clear[i], toLattice(at));
      });
      for (const blade of blades) {
        blade.getObjectByName('shears cutting edge')!.localToWorld(at.set(0, 0, 0.265)).sub(arch);
        gap = Math.min(gap, toLattice(at));
      }
      if ((action === 'prune' || action === 'snip') && previous > 0 && opening <= 0) {
        const task = node.userData.task;
        const rose = Math.hypot(node.position.x - ARCH_WORK[0], node.position.z - ARCH_WORK[1]) < 0.05;
        if (!cuts.has(task)) cuts.set(task, { min: Infinity, max: -Infinity, offset: 0, n: 0, rose });
        const cut = cuts.get(task)!;
        edge.localToWorld(at.set(0, 0, 0.21));
        const height = at.y - COURT - (rose ? 0 : EDGING.high);
        cut.min = Math.min(cut.min, height);
        cut.max = Math.max(cut.max, height);
        cut.n++;
        let nearest = Infinity;
        for (const side of sides) {
          const x = at.x - side.x, z = at.z - side.z;
          const u = Math.max(0, Math.min(1, (x * side.dx + z * side.dz) / side.d2));
          nearest = Math.min(nearest, Math.hypot(x - u * side.dx, z - u * side.dz));
        }
        cut.offset = Math.max(cut.offset, rose ? Math.hypot(at.x - arch.x + ARCHES.deep, at.z - arch.z) : nearest);
      }
      previous = opening;
      if (!apertures.has(action)) apertures.set(action, { min: Infinity, max: 0 });
      const aperture = apertures.get(action)!;
      aperture.min = Math.min(aperture.min, blades[1].rotation.y);
      aperture.max = Math.max(aperture.max, blades[1].rotation.y);
    },
    report(measured: string[], faults: string[]) {
      if (cuts.size !== 6
        || [...cuts.values()].filter(c => c.rose).length !== 3) faults.push('Missing a hedge or arch cut');
      measured.push('Lattice head, chest, wrists ' + clear.map(v => v.toFixed(3)) + ' edge ' + gap.toFixed(3));
      if (clear[0] < 0.42 || clear[1] < 0.4 || Math.min(clear[2], clear[3]) < 0.26 || gap < 0.04)
        faults.push('Gardener or shears inside the lattice');
      for (const [task, c] of cuts) {
        measured.push(`Shears ${task} ×${c.n}, above ${c.min.toFixed(3)} to ${c.max.toFixed(3)}, offset ${
          c.offset.toFixed(3)}`);
        // The tips run a further 55 mm beyond this station. Allow for the
        // shoots standing above and out from the trimmed core (garden.ts).
        const missed = c.rose ? c.min < 0.85 || c.max > 1.32 || c.offset > 0.215
          : c.min < 0.036 || c.max > 0.098 || c.offset > EDGING.thick / 2 + 0.025;
        if (missed) faults.push('Shears missed ' + task);
      }
      for (const [action, { min,
        max }] of apertures) measured.push(`Shears ${action} ${min.toFixed(3)}–${max.toFixed(3)}`);
      measured.push(`Shears off ${off.toFixed(4)} at ${peak}, along ${low.toFixed(3)}–${high.toFixed(
        3)}, angle ${closed.toFixed(3)}–${open.toFixed(3)}`);
      if (!(off < 0.004 && low >= 0.17 && high <= 0.19 && closed >= 0.3 && open <= 1.1 && open - closed > 0.25))
        faults.push('Shears slipped or never cut');
    },
  };
}

// A gesture should lead the carrier to the trough and stop when he is
// elsewhere. Read the rendered finger and the other man's head, not cues.
function reception(cook: Node, carrier?: Node) {
  const { j, hands } = cook.userData.motionRig as Body;
  const index = hands.R.f[0];
  const head = (carrier?.userData.motionRig as Body | undefined)?.j.head;
  const water: Node[] = [];
  carrier?.traverse(n => { if (n.name === 'bucket water') water.push(n); });
  const at = new Vec3(), aim = new Vec3(), to = new Vec3();
  let wave = 0, survey = 0, directed = 0, absent = 0, alone = 0, glance = 0;
  let miss = 0, eye = 180;
  let where = '';
  return {
    sample() {
      const { phase, action } = cook.userData;
      if (action !== 'point' && action !== 'wave' && action !== 'scan' && action !== 'survey') return;
      const distance = carrier ? carrier.position.distanceTo(cook.position) : Infinity;
      const forward = cook.worldToLocal(j.handR.getWorldPosition(at)).z;
      const height = j.handL.getWorldPosition(aim).y - cook.position.y;
      if (distance > 5.2 || !water.some(w => w.visible)) {
        absent++;
        if (height > 1.15 || forward > 0.34) alone++;
      }
      if (action === 'scan' && head && distance < 4.5) {
        head.getWorldPosition(at);
        aim.set(0, 0, 1).transformDirection(head.matrixWorld);
        j.head.getWorldPosition(to).sub(at);
        eye = Math.min(eye, aim.angleTo(to) * 180 / Math.PI);
        glance++;
      }
      if (action === 'wave' || height > 1.15) wave++;
      if (action === 'survey') survey++;
      if (action === 'point' && phase > 0.42 && phase < 0.58 && forward > 0.41) {
        index.j[0].getWorldPosition(at);
        index.j[2].localToWorld(aim.set(0, -index.len[2], 0)).sub(at);
        to.set(WASH.x, COURT + WASH.top, WASH.z).sub(at);
        const error = aim.angleTo(to) * 180 / Math.PI;
        if (error > miss) {
          miss = error;
          where = `${G.time.toFixed(2)} s, range ${distance.toFixed(2)}, wrist ${forward.toFixed(2)}`;
        }
        directed++;
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Wash signals point ${directed}, error ${miss.toFixed(1)}°, palm ${wave}, survey ${survey}`
        + `, alone ${alone}/${absent}`
        + (carrier ? `, glance ${glance} nearest ${eye.toFixed(1)}° at ${where}` : ''));
      if (alone || !absent) faults.push('Cook signalling an empty lane');
      if (wave || !survey) faults.push('Cook waving at the trough');
      if (carrier && (!directed || !(miss < 15) || !glance || !(eye < 27)))
        faults.push('Missed water delivery signal');
    },
  };
}

/** Follow one scoop even between visits. A hidden ladle or one moving
 * without a hand counts as a fault just like stirring outside the pot. */
function campPot(cook: Node, ladle: Node) {
  const joint = ladleJoint(ladle);
  const { hands } = cook.userData.motionRig as Body;
  const { x, z } = PLACES.cauldron;
  const soup = groundAt(x, z) + 0.77;
  const at = new Vec3(), grip = new Vec3(), rest = new Vec3(), last = new Vec3();
  const down = new Vec3(0, -1, 0);
  let bend = 0;
  let held = 0, parked = 0, broken = 0, gap = 0, step = 0, travel = 0, rise = 0;
  return {
    sample() {
      const { action, phase } = cook.userData;
      joint.sample();
      ladle.localToWorld(at.set(0, 0.61, 0));
      ladle.getWorldPosition(grip);
      if (!held && !parked) rest.copy(grip);
      else step = Math.max(step, grip.distanceTo(last));
      last.copy(grip);
      if (!ladle.visible || Math.hypot(at.x - x, at.z - z) > 0.27 || at.y < soup - 0.09) broken++;
      if (action === 'stir' || action === 'sample') {
        if (phase < 0.14 || phase > 0.86) return;
        if (action === 'sample') rise = Math.max(rise, at.y - soup);
        else if (at.y > soup) broken++;
        travel = Math.max(travel, grip.distanceTo(rest));
        const hand = hands.R;
        const axis = at.copy(down).applyQuaternion(hand.vis.quaternion).applyQuaternion(hand.vis.parent!.quaternion);
        bend = Math.max(bend, axis.angleTo(down) * 180 / Math.PI);
        hand.vis.localToWorld(fistAxisLocal(hand, 0.013 / cook.scale.x, at));
        gap = Math.max(gap, at.distanceTo(grip));
        held++;
      } else {
        if (grip.distanceTo(rest) > 0.001) broken++;
        parked++;
      }
    },
    report(measured: string[], faults: string[]) {
      joint.report(measured, faults);
      measured.push(`Camp ladle held ${held}, parked ${parked}, gap ${gap.toFixed(4)}, travel ${travel.toFixed(
        3)}, rise ${rise.toFixed(3)}, step ${step.toFixed(3)}, wrist ${bend.toFixed(1)}°, faults ${broken}`);
      if (broken || held < 60 || parked < 100 || gap > 0.008 || travel < 0.09 || rise < 0.032 || bend > 60
        || step > 0.065) faults.push('Camp ladle');
    },
  };
}

/** Interrupt every named garden and forge job, including the held cut and lifted hammer.
 * Keep sampling the regular grip, contact and motion checks throughout the stop and restart. */
function visitors(actors: { id: string; node: Node }[], hz: number) {
  const work = actors.filter(({ id }) => id === 'smith' || id === 'gardener').map(({ id, node }) => {
    const ends: Node[] = [];
    node.traverse(part => {
      if (['hammer head', 'hot shoe', 'shears cutting edge'].includes(part.name)) ends.push(part);
    });
    if (ends.length !== 2) throw Error('Missing working ends of tools for ' + id);
    return { id, node, ends, tasks: new Set<string>() };
  });
  const start = [new Vec3(), new Vec3()], held = [new Vec3(), new Vec3()], point = new Vec3();
  const eye = new Vec3();
  let actor: typeof work[number] | undefined;
  let task = '', phase = 0, tick = 0, faults = 0, shift = 0, worst = '', follow = 0;
  function tip(part: Node, at: Vec3) {
    return part.localToWorld(at.set(0, 0, part.name === 'shears cutting edge' ? 0.265 : 0));
  }
  return {
    update(company: Company) {
      if (!actor) {
        actor = work.find(({ node: { userData }, tasks }) =>
          userData.task && userData.phase >= 0.43 && userData.phase < 0.92 && !tasks.has(userData.task));
        if (!actor) return company.update(1 / hz, G.time);
        ({ task, phase } = actor.node.userData);
        actor.tasks.add(task);
        actor.node.localToWorld(eye.set(1.5, 1.65, 1.1));
        actor.ends.forEach((part, index) => tip(part, start[index]));
        tick = 0;
      }
      const previous = castleTalk.with, camera = G.talkEye;
      try {
        castleTalk.with = actor.id;
        G.talkEye = eye;
        company.update(1 / hz, G.time);
      } finally {
        castleTalk.with = previous;
        G.talkEye = camera;
      }
      if (actor.node.userData.task !== task || actor.node.userData.phase !== phase) faults++;
      tick++;
      actor.ends.forEach((part, index) => {
        // Separate settling on the first few frames from sustained drift.
        tip(part, point);
        follow = Math.max(follow, point.distanceTo(start[index]));
        if (tick <= Math.ceil(0.1 * hz)) {
          held[index].copy(point);
          return;
        }
        const distance = point.distanceTo(held[index]);
        if (distance <= shift) return;
        shift = distance;
        worst = task + ' ' + part.name;
      });
      if (tick >= Math.round(0.6 * hz)) actor = undefined;
    },
    report(measured: string[], errors: string[]) {
      if (!work.length) return;
      const names = work.map(person => person.id + ' ' + person.tasks.size).join(', ');
      measured.push(`Talks ${names}, lost poses ${faults}, follow-through ${follow.toFixed(4)}, drift ${shift.toFixed(
        4)} m ${worst}`);
      // Allow a centimetre of idle sway at the hands to reach two at the blade tips.
      if (faults || follow > 0.04 || shift > 0.02 || work.some(person => person.tasks.size !== 10))
        errors.push('Visitor interrupted grip or missed a task');
    },
  };
}

// Catch Joss closing his fingers on the metal, studying it, and opening them at the hook.
function gateVisits(node: Node, hz: number) {
  const visits = new Map<string, number>();
  const eye = new Vec3(), times = [0.14, 0.46, 0.86];
  const keeper = node.getObjectByName('token keeper')!, token = node.getObjectByName('gate token')!;
  const home = token.position.clone(), ray = new Raycaster(), direction = new Vec3(), point = new Vec3();
  let seated = 0, gap = 0;
  function seat() {
    if (token.position.distanceTo(home) > 0.001) gap = Infinity;
    keeper.updateWorldMatrix(true, true);
    for (const back of [true, false]) {
      token.localToWorld(point.set(0, back ? -0.015 : 0, 0));
      direction.set(0, back ? 0 : -1, back ? -1 : 0).transformDirection(token.matrixWorld);
      ray.set(point, direction);
      const contact = (ray.intersectObject(keeper)[0]?.distance ?? Infinity) / node.scale.x;
      gap = Math.max(gap, Math.abs(contact - (back ? 0.003 : 0.025)));
    }
    seated++;
  }
  let lost = 0, ticks = 0;
  return {
    update(company: Company) {
      const { task, phase } = node.userData;
      if (task === 'Inspect the brass token' && (phase < 0.18 || phase > 0.82)) seat();
      const next = visits.get(task) ?? 0;
      if (!ticks && task && phase >= times[next]) {
        visits.set(task, next + 1);
        ticks = Math.round(0.6 * hz);
        node.localToWorld(eye.set(-1.1, 1.64, 1.3));
      }
      if (!ticks) return company.update(1 / hz, G.time);
      const previous = castleTalk.with, camera = G.talkEye;
      try {
        castleTalk.with = 'gateSergeant';
        G.talkEye = eye;
        company.update(1 / hz, G.time);
        if (node.userData.task !== task || node.userData.phase !== phase) lost++;
        ticks--;
      } finally {
        castleTalk.with = previous;
        G.talkEye = camera;
      }
    },
    report(measured: string[], errors: string[]) {
      measured.push(`Gate interruptions ${[...visits.values()]}, lost ${lost} frames`);
      measured.push(`Leather seat ${seated} frames, back and bottom gap ${gap.toFixed(4)} m`);
      if (seated < hz || !(gap < 0.001)) errors.push('Token off its leather seat');
      if (lost || visits.size !== 2 || [...visits.values()].some(n => n !== times.length))
        errors.push('Interrupted belt inspection');
    },
  };
}

// A second camera sees the same moment. Even a tiny time step here would mask
// a reset of the planted foot, so replay each recorded instant at exactly zero.
function redraws(company: Company, group: Node, hz: number) {
  const measured: string[] = [], faults: string[] = [];
  const subjects = group.children.filter(n => n.userData.motionRig).map(n => {
    const { j } = n.userData.motionRig as Body;
    const parts = [j.ankleL, j.ankleR, j.handL, j.handR, j.head];
    return { n, parts, before: parts.map(() => new Vec3()), peaks: parts.map(() => 0),
      at: n.position.clone(), travel: 0, changes: 0, poses: 0 };
  });
  const now = new Vec3();
  for (let frame = 1; frame <= 85 * hz; frame++) {
    G.time = frame / hz;
    company.update(1 / hz, G.time);
    for (const actor of subjects) {
      actor.travel += actor.at.distanceTo(actor.n.position);
      actor.at.copy(actor.n.position);
      actor.parts.forEach((p, i) => p.getWorldPosition(actor.before[i]));
    }
    company.update(0, G.time);
    for (const actor of subjects) {
      if (!actor.n.visible) continue;
      actor.poses++;
      actor.parts.forEach((p, i) => {
        const delta = p.getWorldPosition(now).distanceTo(actor.before[i]);
        actor.peaks[i] = Math.max(actor.peaks[i], delta);
        if (!(delta < 0.0001)) actor.changes++;
      });
    }
  }
  for (const a of subjects) {
    measured.push(`${a.n.name} ${a.poses} redraws over ${a.travel.toFixed(1)}m, ${a.changes} changes, `
      + `boots, hands, head (mm) ${a.peaks.map(m => (m * 1000).toFixed(2)).join(' ')}`);
    if (a.changes || a.poses < hz) faults.push(a.n.name + ' changed pose without a step of time');
  }
  if (subjects.filter(a => a.travel > 5).length < 3) faults.push('Missing the two sentries or water run');
  return { measured, faults };
}

/** Run selected workers at the requested frame rate without scenery. */
export async function workshop(names: string[]) {
  const hz = sampleRate(names);
  names = names.filter(name => name !== hz + 'hz');
  if (names.length === 1 && names[0] === 'break') return shiftGear(hz);
  if (names.length === 1 && names[0] === 'drill') {
    G.scene = new World();
    holdHour(10);
    await preloadHands();
    return drill(hz);
  }
  const halt = names.length === 1 && /^halt[1-7]?$/.test(names[0]);
  const stoppedAt = halt ? Number(names[0].slice(4)) || 4 : 0;
  const stopZ = FRONT.edge + (stoppedAt - 1) * FRONT.going + 0.25;
  const duty = names.length === 1 && names[0] === 'gate';
  const baking = names.length === 1 && names[0] === 'kitchen';
  const writing = names.length === 1 && names[0] === 'ledger';
  const leaving = names.length === 1 && names[0] === 'closing';
  const repeat = names.length === 1 && names[0] === 'redraw';
  const supply = names.length === 1 && names[0] === 'water';
  const roles = supply ? ['carrier'] : repeat ? ['watch', 'carrier'] : baking || writing ? []
    : leaving ? ['gardener', 'smith'] : halt ? ['watch'] : duty ? ['gateSergeant']
    : names.length ? names : workers;
  const watch = roles.includes('watch');
  for (const id of roles) if (!workers.includes(id) && id !== 'watch') throw Error('Unknown ward worker ' + id);
  G.scene = new World();
  if (roles.includes('smith')) particles.init(G.scene);
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  holdHour(10);
  if (baking || writing) {
    setRelief(null);
    await preloadHands();
    return baking ? kitchen(hz) : manuscript(hz);
  }
  const floor = wardRelief();
  let step = floor.next();
  while (!step.done) step = floor.next();
  setRelief(step.value);
  await preloadHands();
  const group = new Node();
  const company = new Company({ group, mats: castleMats(), obstacles: [], floorAt: groundAt });
  const hands = CASTLE_HANDS.filter(person => roles.includes(person.livery) || watch && person.livery === 'guard' &&
    (person === INNER_WATCH || person.round[0].at[1] === FRONT.edge - 0.75));
  const folk = [...CASTLE_FOLK, ...GARDEN_FOLK].filter(person => roles.includes(person.id));
  for (const wait of company.seating(hands, folk)) await wait;
  if (supply) return waterCircuit(company, group.getObjectByName('castle carrier')!, hz);
  if (repeat) return redraws(company, group, hz);
  if (leaving) return closing(group, company, hz);
  const measured: string[] = [], faults: string[] = [];
  const water = roles.includes('carrier') ? waterRound(group.getObjectByName('castle carrier')!) : null;
  const cutting = roles.includes('gardener') ? shears(group.getObjectByName('castle gardener')!) : null;
  const striking = roles.includes('smith') ? forge(group.getObjectByName('castle smith')!) : null;
  const pot = roles.includes('cook') ? campPot(group.getObjectByName('castle cook')!,
    group.getObjectByName('cook ladle')!) : null;
  const receiving = pot && reception(group.getObjectByName('castle cook')!, group.getObjectByName('castle carrier'));
  const guards = group.children.filter(n => n.name === 'castle guard');
  if (watch && guards.length !== 3) throw Error('Expected the yard sentries');
  const routes = guards.map(n => ({ node: n, movement: transitions(n), start: n.position.clone(),
    free: stairHands(n), climbed: false,
    spear: n.getObjectByName('spear shaft')!, planted: [false, false] }));
  const stone = new Vec3();
  let contacts = 0, clearance = Infinity, buttAt = '', welt = Infinity, lowAt = '', above = 0;
  let stop = 0, waits = 0, raised = 0, samples = 0;
  const atBoot = new Vec3(), waiting = new Vec3();
  const seen = new Set<Node>();
  const actors = roles.filter(id => id !== 'watch').map(id => {
    const node = group.getObjectByName('castle ' + id)!;
    node.userData.rehearse = !duty;
    return { id, node, movement: transitions(node), tasks: new Set<string>() };
  });
  let leftHigh = 0, rightHigh = 0;
  const wrist = new Vec3();
  const talks = duty ? gateVisits(actors[0].node, hz) : visitors(actors, hz);
  for (let frame = 1; frame <= (actors.length ? 150 : 110) * hz; frame++) {
    G.time = frame / hz;
    talks.update(company);
    cutting?.sample();
    striking?.sample();
    pot?.sample();
    receiving?.sample();
    water?.sample();
    if (roles.includes('smith')) particles.glow.update(1 / hz);
    for (const guard of routes) {
      guard.movement.sample(G.time);
      const { j, gait } = guard.node.userData.motionRig as Body;
      const { position } = guard.node;
      if (guard.node.visible && position.z > FRONT.edge && position.z < FRONT_FOOT &&
          Math.abs(position.x) < FRONT.half) {
        guard.free.sample();
        guard.climbed = true;
      }
      if (Math.abs(position.x) < FRONT.half && position.z > FRONT.edge - 0.55 && position.z < FRONT_FOOT + 0.62) {
        // A boot at an angle can have one corner in the next riser even when its centre clears.
        contacts++;
        for (const side of [-1, 1]) {
          guard.spear.localToWorld(stone.set(0, 0, side * 0.019));
          const gap = stone.y - groundAt(stone.x, stone.z);
          if (gap < clearance) {
            clearance = gap;
            buttAt = G.time.toFixed(3) + ' at z ' + stone.z.toFixed(4);
          }
        }
        let foot = Infinity;
        for (const ankle of [j.ankleL, j.ankleR]) {
          ankle.updateWorldMatrix(true, false);
          for (const [z, w] of CASTLE_BOOT.profile) for (const side of [-1, 1]) {
            stone.set(side * (w + 0.004) * 0.97, -CASTLE_BOOT.sole, 0.055 + (z - 0.055) * 0.97);
            stone.applyMatrix4(ankle.matrixWorld);
            const gap = stone.y - groundAt(stone.x, stone.z);
            if (gap < welt) {
              welt = gap;
              lowAt = G.time.toFixed(3) + ' at z ' + stone.z.toFixed(4) + ' boot ' + z;
            }
            foot = Math.min(foot, gap);
          }
        }
        above = Math.max(above, foot);
      }
      if (halt && !seen.has(guard.node) && !stop &&
        Math.abs(position.z - stopZ) < 0.016 && Math.abs(position.x) < FRONT.half) {
        seen.add(guard.node);
        waiting.copy(position);
        stop = Math.round(1.4 * hz);
        G.player.pos.x = position.x;
        G.player.pos.z = position.z + (guard.start.z > position.z ? -0.6 : 0.6);
      }
      if (stop && seen.has(guard.node) && waiting.distanceTo(position) < 0.1) {
        if (stop < hz * 0.6) {
          samples++;
          for (const ankle of [j.ankleL, j.ankleR]) {
            ankle.localToWorld(atBoot.set(0, -0.034, 0));
            raised = Math.max(raised, Math.abs(atBoot.y - groundAt(atBoot.x, atBoot.z)));
          }
        }
        if (!--stop) {
          waits++;
          G.player.pos.x = 0;
          G.player.pos.z = 13;
        }
      }
      for (const i of [0, 1]) {
        const f = gait.legs.feet[i], planted = f.state === 'plant';
        if (planted && !guard.planted[i] && f.P.z >= FRONT.edge && f.P.z <= FRONT_FOOT) {
          const at = (i ? j.ankleR : j.ankleL).getWorldPosition(new Vec3());
          measured.push(`Tread ${guard.node.userData.post} ${i} at ${G.time.toFixed(2)}, planned z ${
            f.P.z.toFixed(2)}, ankle z ${at.z.toFixed(2)}, y ${at.y.toFixed(2)}`);
        }
        guard.planted[i] = planted;
      }
    }
    for (const actor of actors) {
      const task = actor.node.userData.task;
      if (duty) {
        const { j } = actor.node.userData.motionRig as Body;
        leftHigh = Math.max(leftHigh, actor.node.worldToLocal(j.handL.getWorldPosition(wrist)).y);
        rightHigh = Math.max(rightHigh, actor.node.worldToLocal(j.handR.getWorldPosition(wrist)).y);
      }
      if (task && !actor.tasks.has(task)) {
        measured.push(`${G.time.toFixed(2)} s  ${actor.id}  ${task}`);
        actor.tasks.add(task);
      }
      actor.movement.sample(G.time);
    }
  }
  talks.report(measured, faults);
  cutting?.report(measured, faults);
  striking?.report(measured, faults);
  pot?.report(measured, faults);
  receiving?.report(measured, faults);
  water?.report(measured, faults);
  if (watch) {
    const crossing = routes.filter(g => g.climbed);
    if (crossing.length !== 2) faults.push('Missed one of the two stair crossings');
    for (const g of crossing) g.free.report('Guard ' + g.node.userData.post, measured, faults, true);
    measured.push('Tread contact ' + contacts + ', spear ' + clearance.toFixed(4) + ' at ' + buttAt
      + ', welt ' + welt.toFixed(4) + ' at ' + lowAt + ', air ' + above.toFixed(4));
    if (!contacts || clearance < -0.002 || welt < -0.006 || above > 0.015) faults.push('Missed stair surface');
    for (const guard of routes) guard.movement.report(measured, faults, hz);
    if (routes.filter(g => g.start.distanceTo(g.node.position) > 12).length !== 2) faults.push(
      'Missed change of watch');
    if (halt) {
      measured.push(`Stair waits ${waits} on step ${stoppedAt}, settled frames ${samples}, clearance ${
        raised.toFixed(4)} m`);
      if (waits !== 2 || samples < hz || raised > 0.012) faults.push('Suspended foot on blocked stair');
    }
  }
  for (const actor of actors) {
    if (duty) {
      measured.push(`Gate wrist heights L ${leftHigh.toFixed(3)} R ${rightHigh.toFixed(3)} m`);
      if (actor.tasks.size !== 2 || !actor.tasks.has('Check the gate ring')
        || !actor.tasks.has('Inspect the brass token'))
        faults.push('Unexpected gate duties ' + [...actor.tasks].join(', '));
      if (!(leftHigh < 1.1 && rightHigh < 1.46 && rightHigh > 1.2)) faults.push('Unnatural arm lift at gate');
    } else if (actor.tasks.size < 10) faults.push('Incomplete work for ' + actor.id + ': ' + actor.tasks.size);
    actor.movement.report(measured, faults, hz);
  }
  return { measured, faults };
}
