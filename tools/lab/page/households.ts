// Walk through the actual doors. Read the group the engine draws, not just the plan for a house.
import { G } from '../../../src/state';
import { heldHour, holdHour } from '../../../src/game/clock';
import { readyEveryRoom } from '../../../src/game/rooms';
import { mouthOf, takeUrl } from '../../../src/audio/neighbourSpeech';
import { audioContext } from '../../../src/core/audio';
import { REMARKS, SAYINGS } from '../../../src/data/neighbourTalk';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import { tileOf } from './hallGlow';
import { builtRoom } from './roomFrame';
import { Vec3 } from './sceneApi.ts';
import { HOMES, STREETS, type Home } from '../../../src/data/neighbours';
import { FARM, FARM_HOME, WORKERS } from '../../../src/data/farmLife';
import { HOUSES } from '../../../src/data/houses';
import { farmGuestBody } from '../../../src/game/farmRounds';
import { animalsNow, holdAnimalsHome } from '../../../src/game/villageAnimals';
import { choose } from '../../../src/game/petVisits';
import { dogHead } from '../../../src/world/dogGreeting';
import { CAKE_HALF, FIRST_BITE, LAST_BITE } from '../../../src/world/honeyCake';
import { isMoving } from '../../../src/world/behindWalls';
import { deckAt, FOOTBRIDGE, landHeight, RIVER } from '../../../src/world/villageLand';
import { WOOD_CLEARING } from '../../../src/data/littleWood';
import { bedtime, day, householdStudy, offsets, RISE_AT, SETTLE_AT,
  type Errand } from '../../../src/world/neighbourDay';
import { bedAt, bedPlace, RISE } from '../../../src/world/cottageBed';
import { WELL } from '../../../src/data/village';
import { TAP } from '../../../src/world/fountainTap';
import { WAX_START, waxTravel } from '../../../src/world/candleBench';
import { wheelAngle } from '../../../src/world/potterWheel';
import { PRESS_AT, STAMP_LIFT, linenEdge, stampCount, stampPeriod } from '../../../src/world/dyeBlock';
import { pressStroke } from '../../../src/world/applePress';
import { HANDLE } from '../../../src/world/stew';
import type { Lab, Pictured, Report } from './lab';
import { countedFrame } from './villageHallCull';
import { goInto, placeAt } from './roomsEntered';
import { toVillage } from './village';
import { placeLife } from '../../../src/net/placeLife';
import type { Neighbour } from '../../../src/world/neighbourModel';
import type { Node } from '../../../src/engine/api/index.ts';

function checkWorkshop(group: Node, e: Errand) {
  if (e.task === 'press') {
    const bar = group.getObjectByName('press handle');
    const stream = group.getObjectByName('pressed juice');
    const screw = group.getObjectByName('press screw');
    const stamp = pressStroke(e.at, e.duration);
    if (!bar?.visible || !bar.parent?.visible || !screw?.visible || !stream ||
      Math.abs(bar.parent.rotation.x - stamp.angle) > 0.002 || stream.visible !== (stamp.flow > 0.001) ||
      e.at < e.duration - 1 && Math.abs(screw.position.y + 0.048 * stamp.turns) > 0.001)
      throw new Error(e.id + ' lost the cider press at ' + e.at);
  }
  if (e.task === 'layCloth' && e.at > 1.2 && e.at < 2.55) {
    const fold = group.getObjectByName('linen fold');
    if (!fold?.visible || Math.abs(fold.position.z - linenEdge(e.at)) > 0.002) throw new Error(e.id + ' lost the fold');
  }
  if (e.task === 'printCloth') {
    const block = group.getObjectByName('madder stamp');
    const cycle = Math.max(0, e.at - STAMP_LIFT) / stampPeriod(e.duration);
    const made = 4 - stampCount(e.duration) + Math.floor(cycle + (1 - PRESS_AT));
    if (!block?.visible || !block.parent?.visible) throw new Error(e.id + ' lost the printing block');
    for (let i = 0; i < 4; i++) {
      const flower = block.parent.getObjectByName('printed flower ' + i);
      if (flower?.visible !== (i < made)) throw new Error(e.id + ' wrong impression ' + i + ' at ' + e.at);
    }
    return;
  }
  if (e.task === 'turnClay') {
    const wheel = group.getObjectByName('throwing wheel');
    if (!wheel?.visible || !wheel.parent?.visible || Math.abs(wheel.rotation.y - wheelAngle(e.at, e.duration)) > 0.002)
      throw new Error(e.id + ' lost the wheel at ' + e.at);
    return;
  }
  if (e.task !== 'rollWax') return;
  const candle = group.getObjectByName('rolled beeswax');
  const z = WAX_START - waxTravel(e.at, e.duration);
  if (!candle?.visible || !candle.parent?.visible || Math.abs(candle.position.z - z) > 0.002)
    throw new Error(e.id + ' lost the wax at ' + e.at);
}

/** Jump the first visitor's clock only, before the second arrives with an unrelated local time. */
export async function coopHousehold(lab: Lab,
  opts: {
    enter?: Scene | typeof FARM_HOME;
    seek?: number;
    hide?: boolean;
    hour?: number;
    dog?: boolean;
    pet?: 'approach' | 'fetch' | 'charge' | 'release' | 'meet' | 'treat' | 'see' | 'leave';
  } = {}) {
  householdStudy.hour = opts.hour ?? 12;
  holdHour(householdStudy.hour);
  if (opts.enter) {
    await goInto(lab, opts.enter === FARM_HOME ? FARM_HOME : part(opts.enter) ?? undefined);
    placeAt(opts.enter === 'square' ? [WELL.x + 3, TAP.z + 2] : [-0.4, 0.97], Math.PI);
    await lab.step(2);
  }
  if (opts.seek !== undefined) {
    if (!placeLife.leads) throw new Error('only the lead may set the round');
    if (opts.dog) {
      holdAnimalsHome(true);
      holdAnimalsHome(false);
    }
    householdStudy.seek!(opts.seek);
  }
  if (opts.pet === 'approach') {
    holdAnimalsHome(true);
    holdAnimalsHome(false);
    const dog = animalsNow().find(a => a.animal.kind === 'dog')!;
    if (placeLife.leads) {
      Object.assign(dog, { until: G.time + 14, met: false, does: 'look' });
      placeAt([dog.x, dog.z + 1.55], Math.PI);
    }
  } else if (opts.pet === 'charge') {
    lab.aim.copy(G.player.pos).add(new Vec3(-4, 0, -2.2));
    lab.keysHeld.add(' ');
  } else if (opts.pet === 'release') lab.keysHeld.delete(' ');
  else if (opts.pet && opts.pet !== 'see') choose(opts.pet);
  const hidden = opts.hide && present()[0];
  const room = G.arena.room;
  if (room === 'apiary' || room === 'pottery' || room === 'dyehouse' || room === 'orchard') {
    for (const member of [0, 1]) {
      const e = day(room, member, householdStudy.time, room, householdStudy.hour);
      if (e) checkWorkshop(G.arena.shownGroup(), e);
    }
  }
  if (hidden) hidden.visible = false;
  const shown = present().map(n => ({
    id: n.name, action: n.userData.waitingBehind ? 'waiting behind ' + n.userData.waitingBehind : n.userData.chore,
    prop: n.userData.carried, x: n.position.x, y: n.position.y, z: n.position.z,
  })).sort((a, b) => a.id.localeCompare(b.id));
  if (hidden) hidden.visible = true;
  if (opts.pet === 'see') {
    const dog = animalsNow().find(a => a.animal.kind === 'dog');
    const ball = G.scene.getObjectByName('Fetch ball');
    if (dog && ball?.visible) {
      const { x, y, z } = ball.position;
      const jaw = dog.beast.root.getObjectByName('head')!.localToWorld(new Vec3(0, -0.059, 0.15));
      const held = jaw.distanceTo(ball.position) < 0.04 && dog.speed > 0.5;
      shown.push({ id: 'fetch', action: held ? 'carried' : 'free', prop: 'ball', x, y, z });
    }
    const morsel = G.scene.getObjectByName('Pet treat');
    if (dog?.pose.bite && morsel?.visible && G.players.some(p => p.scenePose?.stroke?.feeding)) {
      const { x, y, z } = morsel.getWorldPosition(new Vec3());
      shown.push({ id: 'pet treat', action: 'offer', prop: 'biscuit', x, y, z });
    }
  }
  if (opts.dog && !room) {
    const dog = animalsNow().find(a => a.animal.kind === 'dog');
    if (dog?.beast.root.visible) {
      const { x, y, z } = dog.beast.root.position;
      const contact = dogHead() && (dog.pose.stroke?.touch ?? 0) > 0.96;
      const state = dog.does + ' sit ' + dog.pose.sit.toFixed(2) + ' facing ' + dog.facing.toFixed(2);
      shown.push({ id: 'sheepdog', action: contact ? 'stroke' : dog.bout, prop: state, x, y, z });
    }
  }
  if (G.arena.room === FARM_HOME) {
    const sleeper = opts.hide && farmGuestBody('marketGardener')?.root;
    const visible = sleeper && sleeper.visible;
    if (sleeper) sleeper.visible = false;
    try { shown.push(...farmBeds()); } finally { if (sleeper) sleeper.visible = !!visible; }
  }
  if (!G.arena.room || G.arena.room === 'tavern') for (const id of WORKERS) {
    const body = farmGuestBody(id);
    if (!body?.root.visible) continue;
    const { x, y, z } = body.root.position;
    shown.push({ id: 'worker ' + id, action: body.root.userData.chore, prop: body.cup.mug.visible ? 'cup'
      : body.root.getObjectByName('river bucket')?.visible ? 'pail' : '', x, y, z });
  }
  return { shown, time: householdStudy.time, lead: placeLife.lead, place: placeLife.place, known: placeLife.known };
}

// The farmers use the host's hour and their own rigs. Read the actual heads against
// opposite pillows so a swapped bed, two people in one bed or a standing rig fails.
function farmBeds() {
  const [hx, hz] = HOUSES[FARM_HOME].half;
  return WORKERS.flatMap(id => {
    const worker = farmGuestBody(id);
    if (!worker?.root.visible || worker.root.parent !== G.arena.shownGroup()) return [];
    const head = worker.joints.head.getWorldPosition(new Vec3());
    const { x, y, z } = G.arena.shownGroup().worldToLocal(head);
    const side = id === 'marketGardener' ? -1 : 1;
    const onPillow = Math.hypot(x - side * (hx - 0.7), z - (hz - 0.83)) < 0.23 && y > 0.55 && y < 1.03;
    const task = worker.root.userData.chore as string;
    const action = task === 'sleep' && !onPillow ? 'off pillow' : task;
    return [{ id: 'resident ' + id, action, prop: '', x, y, z }];
  });
}

type Scene = Home | 'square' | 'queue' | 'tavern';
/** Select the residents, rooms and time intervals to follow. */
export interface Visits {
  sheepdog?: ('nessa' | 'bram')[];
  rounds?: boolean; plants?: boolean; portraits?: boolean;
  scenes?: Scene[]; film: boolean; canary: boolean; voices: boolean;
  take?: [number, number][]; closeup?: boolean; bedside?: boolean; farmhouse?: boolean;
}
const present = () => G.arena.shownGroup().children.filter(n => n.visible && n.name.startsWith('resident '));
const find = (name: string) => present().find(n => n.name === 'resident ' + name);
const part = (scene: Scene) => scene === 'square' || scene === 'queue' ? null : scene;
const homeOf = (scene: Scene) => scene === 'square' || scene === 'queue' || scene === 'tavern' ? 'apiary' : scene;

function checkQueue() {
  const crossed = new Set<string>(), forest = new Set<string>();
  let fastest = 0, runner = '';
  const fast = new Map<string, number>();
  const taps: string[] = [];
  G.arena.shownGroup().traverse(n => { if (n.name === 'well spout') taps.push(n.name); });
  if (taps.length !== 1) throw new Error('expected one well spout, saw ' + taps.length);
  const served = new Set<string>(), queued = new Set<string>();
  let gap = Infinity, closest = '';
  for (let frame = 0; frame < 1360 * 10; frame++) {
    const t = frame / 10;
    const near: Errand[] = [];
    for (const home of STREETS) for (const i of [0, 1]) {
      const e = day(home, i, t, null);
      if (!e) continue;
      if (e.speed > 2.12) {
        const key = e.id + '/' + e.task + '/' + Math.round(t - e.at);
        fast.set(key, Math.max(e.speed, fast.get(key) ?? 0));
      }
      if (e.speed > fastest) {
        fastest = e.speed;
        runner = e.id + ' at ' + t;
      }
      if (e.x < -18 && landHeight(e.x, e.z) < RIVER.water && deckAt(e.x, e.z) === null)
        throw new Error(e.id + ' waded at ' + t + ' ' + [e.x, e.z]);
      if (Math.hypot(e.x - FOOTBRIDGE.x, e.z - FOOTBRIDGE.z) < 0.6) crossed.add(e.id);
      if (Math.hypot(e.x - WOOD_CLEARING.x, e.z - WOOD_CLEARING.z) < WOOD_CLEARING.r) forest.add(e.id);
      if (Math.hypot(e.x - WELL.x, e.z - TAP.z - 1.08) > 2.35) continue;
      near.push(e);
      if (e.task === 'fill') served.add(e.id);
    }
    if (near.filter(e => e.task === 'fill' || e.task === 'check').length > 1) throw new Error('double booking at ' + t);
    for (const a of near) {
      if (a.waitingBehind) {
        const b = near.find(n => n.id === a.waitingBehind);
        if (!b || !a.empty || a.speed || a.z < TAP.z + 2 || Math.abs(a.x - WELL.x) > 0.01)
          throw new Error('bad line at ' + t);
        queued.add(a.id);
      }
      for (const b of near) if (a !== b && a.task === 'carry' && (b.task === 'carry' || b.task === 'fill'
        || b.task === 'check')) {
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < gap) {
          gap = d;
          closest = a.id + '/' + b.id + ' at ' + t;
        }
      }
    }
  }
  if (served.size !== 8 || queued.size !== 4 || gap < 0.94 || !Number.isFinite(gap)) throw new Error(
    'served ' + served.size + ', waited ' + queued.size + ', closest ' + closest + ' ' + gap);
  // Pip has gone to bed. Ena must use the empty tap straight away.
  if (day('apiary', 1, 896, null, 21)?.task !== 'fill') throw new Error('waiting behind a sleeping child');
  if (!crossed.has('fenn') || !crossed.has('ena') || !forest.has('nessa') || !forest.has('bram'))
    throw new Error('Footbridge ' + [...crossed] + ', woodland ' + [...forest]);
  return 'Brisk walks ' + [...fast].map(([name, speed]) => name + '=' + speed.toFixed(2)).join(' ')
    + '. Footbridge ' + [...crossed] + ', woodland ' + [...forest] + ', fastest ' + fastest.toFixed(2) + ' ' + runner
    + '. One tap, served ' + [...served] + ', waited ' + [...queued] + ', minimum separation ' + gap.toFixed(3)
    + ' m ' + closest;
}

async function voices() {
  const ctx = audioContext();
  if (!ctx) throw new Error('households: no audio context');
  const unique = new Set<string>();
  let seconds = 0;
  for (const home of STREETS) for (const id of HOMES[home]) {
    let count = 0;
    for (const topic of REMARKS) for (const i of SAYINGS[id][topic].keys()) {
      const url = takeUrl(id, topic, i);
      if (!url || unique.has(url)) throw new Error('Missing or duplicate ' + id + ' ' + topic + i);
      unique.add(url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not load ' + url);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      const pose = mouthOf(buffer);
      let peak = 0;
      for (let at = 0; at < buffer.duration; at += 0.02) peak = Math.max(peak, pose(at).open);
      if (!(peak > 0.1)) throw new Error('Silent or still ' + url);
      seconds += buffer.duration;
      count++;
    }
    if (count < 51) throw new Error('Only ' + count + ' lines for ' + id);
  }
  return unique.size + ' clips decoded with mouth movement, ' + Math.round(seconds) + ' seconds';
}

// The farm clock counts back from departure and forward from the end of
// the walk home from supper. Inspect the rig in the room at the real hour.
async function farmBedroom(lab: Lab, options: Visits): Promise<Report> {
  const saved = heldHour(), moments: Pictured[] = [], problems: string[] = [];
  const hero = lab.model.root, shown = hero.visible;
  const times = options.film ? filmTimes('gardener', options.take) :
    [0, 10, 20, 30].flatMap(n => [0, 1.82, 3.4, 4.18, 5.94, 7].map(t => t + n));
  let caught = false;
  const tasks = new Set<string>();
  try {
    await toVillage(lab);
    await readyEveryRoom([FARM_HOME]);
    holdHour(2);
    await goInto(lab, FARM_HOME);
    placeAt([-0.4, 0.97], Math.PI);
    const clock = window.__labClock, start = clock.realNow();
    while (farmBeds().length !== 2) {
      if (clock.realNow() - start > 16000) throw new Error('missing farmer');
      await clock.realFrame();
      await lab.step(1);
    }
    if (farmBeds().some(p => p.action !== 'sleep')) problems.push('wrong pillow');
    if (options.canary) {
      const head = farmGuestBody(WORKERS[0])!.joints.head;
      head.position.y += 1;
      try { caught = farmBeds().some(p => p.action === 'off pillow'); }
      finally { head.position.y -= 1; }
      if (!caught) problems.push('missed a displaced head');
    }
    for (const [i, t] of times.entries()) {
      const member = t >= 20 ? 1 : 0, id = WORKERS[member], down = Math.floor(t / 10) % 2 === 1;
      const sec = t % 10 - 0.5;
      const hour = down ? FARM[id].bed + (76 + 7 - (member ? 0 : 5.5) + sec) / 3600 :
        FARM[id].rise + (sec - 7 - RISE) / 3600;
      for (let f = 2; f >= 0; f--) {
        holdHour(hour - f / 216000);
        await lab.step(1);
      }
      const rig = farmGuestBody(id)!, who = farmBeds().find(p => p.id === 'resident ' + id);
      const expected = sec < 0 ? down ? 'walk' : 'sleep' : sec < RISE ? down ? 'settle' : 'wake' : down ? 'sleep'
        : 'walk';
      if (!who || Math.abs(sec) > 0.001 && Math.abs(sec - RISE) > 0.001 && who.action !== expected)
        throw new Error(id + ' expected ' + expected + ' at ' + sec + ', saw ' + who?.action);
      if (Math.abs(sec - 3.25) < 0.21 && (who.y < 1.07 || who.y > 1.68)) problems.push(id + ' failed to sit');
      tasks.add(id + ' ' + who.action);
      const label = 'gardener-' + (options.film ? String(i).padStart(4, '0') : id + '-' + who.action + '-' + i);
      const aisle = bedPlace(FARM_HOME, member, rig.root.scale.x, RISE);
      const camera = G.camera, pos = camera.position.clone(), q = camera.quaternion.clone(), fov = camera.fov;
      try {
        hero.visible = false;
        showOverlays(false);
        showPanels(false);
        const at = rig.root.parent!.localToWorld(new Vec3(aisle.x, 0.89, aisle.z + 0.44));
        camera.position.copy(at).add(new Vec3(member ? -1 : 1, 0.94, -2.89));
        camera.fov = 40;
        camera.updateProjectionMatrix();
        camera.lookAt(at);
        camera.updateMatrixWorld(true);
        builtRoom(FARM_HOME).cutAway(camera.position, true);
        const { canvas } = countedFrame(lab);
        moments.push({ label, tiles: [tileOf(label, canvas, options.film ? 0.85 : undefined)], notes: [] });
      } finally {
        camera.position.copy(pos);
        camera.quaternion.copy(q);
        camera.fov = fov;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        builtRoom(FARM_HOME).cutAway(pos);
        hero.visible = shown;
        showPanels(true);
        showOverlays(true);
      }
    }
    return { text: 'Farmhouse ' + times.length + ' samples, ' + [...tasks].join(', ') +
      (caught ? ', displaced head caught' : ''), problems, moments };
  } finally {
    holdHour(saved);
  }
}

/** Follow the visible residents through their rooms and outdoor errands. */
export async function visit(lab: Lab, options: Visits): Promise<Report> {
  if (options.sheepdog) return (await import('./sheepdog')).visitDog(lab, options);
  if (options.farmhouse) return farmBedroom(lab, options);
  if (options.plants) return (await import('./workshopFlowers')).flowers(lab, options);
  if (options.portraits) return (await import('./villageCast')).portraits(lab);
  const initialHour = heldHour();
  householdStudy.hour = 12;
  await toVillage(lab);
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const census = (name: string) => {
    const { draws, triangles } = countedFrame(lab);
    lines.push(name + ' scene ' + draws + ' draws, ' + triangles + ' triangles');
    if (!draws || !triangles) problems.push('empty room ' + name);
  };
  const chores = new Map<string, Set<string>>();
  const pictured = new Set<string>();
  let caught = false;
  try {
    if (options.voices) lines.push(await voices());
    for (const scene of options.scenes ?? (options.bedside ? STREETS : ['square', 'tavern', ...STREETS] as Scene[])) {
      const room = part(scene), home = homeOf(scene);
      // On a cold square the residents are built serially. A jump from the first water round to
      // the last can ask for an entire street at once. Use each family's real door readiness first.
      // goInto waits for the room itself while keeping the browser's workers moving.
      if (!room || room === 'tavern') {
        for (const street of STREETS) {
          const ready = G.arena.readyHousehold(street);
          if (!ready) continue;
          let done = false;
          const clock = window.__labClock, until = clock.realNow() + 30000;
          void ready.then(() => { done = true; }, () => { done = true; });
          while (!done) {
            if (clock.realNow() > until) throw new Error('Household never built in ' + street);
            await lab.step(2);
            await clock.realFrame();
          }
          await ready;
        }
      }
      await goInto(lab, room ?? undefined);
      // enterRoom can finish synchronously. Let arena.update switch placeLife and the navigation
      // grid before reading the first route, or a cottage walk is measured on the square's grid.
      await lab.step(1);
      const house = scene === home;
      if (!room) lines.push(checkQueue());
      const samples = new Map<string, { t: number; home: Home; member: number }>();
      for (const h of house ? [home] : STREETS) {
        const speeds = new Set<string>();
        for (let t = 0; t < 1360; t++) {
          let n = 0;
          for (let i = 0; i < 2; i++) {
            const e = day(h, i, t, room);
            if (!e) continue;
            n++;
            if (!chores.has(e.id)) chores.set(e.id, new Set());
            chores.get(e.id)!.add(e.task);
            // Seek each actual participant, not just the first resident on this route.
            // For a gesture, see the stroke rather than the lead-in or long rest.
            const key = e.id + ' ' + e.task;
            if (options.rounds && !samples.has(key) && !pictured.has(key) && !e.door &&
              (e.task !== 'walk' && e.task !== 'carry' || e.speed > 0.5)) {
              const sample: Partial<Record<typeof e.task, number>> = {
                check: 1.5, drink: 1.5, fill: 4, nod: 0.62, point: 0.95, stretch: 1.7, toast: 1.9,
                snack: FIRST_BITE - 0.06, trim: 2.7, unload: 1.88, wave: 0.87, water: 4,
              };
              const at = sample[e.task] ?? Math.min(2.4, e.duration / 2);
              samples.set(key, { t: (t - e.at + at + 1360) % 1360, home: h, member: i });
            }
            if (e.speed && e.at >= 1 && e.duration - e.at >= 1) speeds.add(e.speed.toFixed(2));
            if (!Number.isFinite(e.x + e.z + e.facing)) throw new Error(e.id + ' invalid position');
          }
          if (house && !n) throw new Error(h + ' empty at ' + t);
        }
        lines.push(scene + ' ' + h + ' m/s ' + [...speeds].join(' '));
      }
      const offset = offsets[STREETS.indexOf(home)];
      const times = scene === 'queue' ? [40, 43, 44, 46, 48.8, 50, 55, 60]
        : scene === 'square' ? [0.65, 1.3, 9, 19, 38, 43, 45, 47, 50, 52, 55, 60, 67, 147, 356, 393, 402, 430, 442,
          776 + FIRST_BITE - 0.06, 776 + LAST_BITE - 0.06]
        : scene === 'tavern' ? [80, 85.8, 87.7, 88.7, 89.8, 90.9, 91.6, 92.4, 93, 94.4, 96]
        : [178, 149, 152.95, 155.68, 163, 168, 171, 173.5, 193, 205, 209.4, 219, 241, 254, 282, 323, 326.1, 339, 348,
          363, 411, 496, 700];
      if (options.rounds && house) {
        for (const member of [0, 1]) samples.set(HOMES[home][member] + ' sleep', { t: -1, home, member });
      }
      const bedside = options.bedside;
      const samplesAtBed = [0, 10, 20, 30].flatMap(n => [1.4, 2.68, 4.24, 5.7].map(t => n + t)).concat(40);
      const sequence = options.rounds ? [...samples.values()] : (options.film ? filmTimes(scene, options.take)
        : bedside ? samplesAtBed : times).map(t => ({
        t, home, member: bedside ? Number(t >= 20 && t < 40) : house && t >= 340 && t < 700 ? 1 : 0,
      }));
      // Sample every reach and vessel, including both shorter rigs, at the actual tap or bar.
      if (!options.film && !options.rounds && !house) for (const h of STREETS) for (const member of [0, 1]) {
        if (h === home && !member) continue;
        const task = room ? 'drink' : 'fill';
        let t = 0;
        for (; t < 1360; t++) {
          const e = day(h, member, t, room);
          if (e?.task !== task) continue;
          // Advancing one place in the line need not end on a whole second.
          t += (room ? 1 : 4) - e.at;
          break;
        }
        if (t >= 1360) throw new Error('no ' + task + ' for ' + HOMES[h][member]);
        sequence.push({ t: t + 0.5, home: h, member });
      }
      let index = 0;
      let gap = -Infinity, clearance = Infinity, through = 0, spoonMiss = 0;
      const actions = new Set<string>();
      let last: Vec3[] | undefined, biggest = 0, when = '';
      for (const { t, home, member } of sequence) {
        const name = HOMES[home][member];
        const down = Math.floor(t / 10) % 2 === 1, edge = bedside && t < 40;
        const at = edge ? (down ? SETTLE_AT : RISE_AT) + t % 10 - 0.5 - offset + member * 170
          : options.rounds ? Math.max(0, t) : house ? (t + 340 - offset) % 340 : t;
        householdStudy.hour = bedside ? edge ? (down ? bedtime[name] : 6) + 0.042 : 2
          : (options.rounds ? t < 0 : house && t >= 700) ? 2 : 12;
        holdHour(householdStudy.hour);
        const e = day(home, member, at, room, householdStudy.hour);
        if (!e) throw new Error(name + ' missing from ' + scene + ' at ' + t);
        if (!index || !options.film || Math.abs(t - sequence[index - 1].t) > 0.1) {
          last = undefined;
          householdStudy.at = at;
          placeAt(scene === 'square' ? [WELL.x + 3, TAP.z + 2] : [-0.4, 0.97], Math.PI);
          await lab.step(2);
          const clock = window.__labClock, start = clock.realNow();
          while (!find(name) || (e.partner && !find(e.partner)) || (!edge && e.task === 'sleep' && present().length < 2)
            || (e.waitingBehind && !find(e.waitingBehind))) {
            if (clock.realNow() - start > 16000) throw new Error('no visible ' + name + ' in ' + scene);
            await clock.realFrame();
            await lab.step(1);
          }
          if (e.speed && at > 0.48 && e.at > 0.48) {
            for (let d = 27; d >= 0; d--) {
              householdStudy.at = at - d / 60;
              await lab.step(1);
            }
          } else await lab.step(28);
          await clock.realFrame();
        } else {
          for (let frame = 2; frame >= 0; frame--) {
            householdStudy.at = at - frame / 60;
            await lab.step(1);
          }
        }
        const root = find(name);
        if (!root) throw new Error(name + ' vanished');
        const body = root.userData.resident as Neighbour;
        if (!room) {
          for (const item of [root, body.pail, body.note, body.pencil, body.sketch.ink, body.water]) {
            if (!isMoving(item)) throw new Error(name + ' still uses cached scenery bounds');
          }
          if (e.task === 'draw' && e.at > 1 && e.at < e.duration - 1
              && (!body.note.visible || !body.pencil.visible || body.note.parent !== root))
            throw new Error(name + ' wrote without a page at ' + t);
          if (['carry', 'fill', 'check'].includes(e.task) && (!body.pail.visible || body.pail.parent !== root))
            throw new Error(name + ' missing pail at ' + t);
        }
        if (e.waitingBehind) {
          const first = find(e.waitingBehind);
          if (!first || !body.pail.visible || body.water.visible || body.stream.visible || root.position.z < TAP.z + 2)
            throw new Error(name + ' failed to wait with an empty pail at ' + t + ' behind ' + e.waitingBehind
              + ' (present ' + !!first + ', pail ' + body.pail.visible + ', water ' + body.water.visible
              + ', stream ' + body.stream.visible + ', z ' + root.position.z + ', task ' + root.userData.chore + ')');
        }
        actions.add(e.task);
        checkWorkshop(root.parent!, e);
        if (options.rounds) pictured.add(name + ' ' + root.userData.chore);
        if (e.task === 'snack' && [FIRST_BITE, LAST_BITE].some(at => Math.abs(e.at - at + 0.06) < 0.025)) {
          const { root: cake, outer } = body.biscuit;
          const lip = body.mouth.getWorldPosition(new Vec3());
          const edge = cake.localToWorld(new Vec3(CAKE_HALF * (outer.visible ? 3 : 1), 0, 0));
          if (!cake.visible || outer.visible !== (e.at < FIRST_BITE) || edge.distanceTo(lip) > 0.003)
            throw new Error(name + ' missed biscuit at ' + t);
        }
        if (e.task === 'drink' && e.at > 1.14 && e.at < 2.08) {
          const lip = body.mouth.getWorldPosition(new Vec3());
          const rim = body.cup.localToWorld(new Vec3(0.108, 0.07, -0.059));
          if (!body.cup.visible) throw new Error(name + ' missing cup');
          gap = Math.max(gap, lip.distanceTo(rim));
        }
        if (e.task === 'stir' && e.at > 1 && e.duration - e.at > 1) {
          if (!body.spoon.visible) throw new Error(name + ' missing spoon');
          const tip = root.worldToLocal(body.spoon.localToWorld(new Vec3(0, -HANDLE, 0))).multiplyScalar(root.scale.x);
          const radius = Math.hypot(tip.x + 0.07, tip.z - (root.scale.x < 0.8 ? 0.512 : 0.612));
          spoonMiss = Math.max(spoonMiss, radius);
          if (!(radius < 0.114 && tip.y >= 0.86 && tip.y < 0.98)) problems.push(name + ' missed bowl at '
            + t.toFixed(2));
        }
        if (e.task === 'fill' || e.task === 'check') {
          // Conservative outer bound of the vessel against the octagon's nearest face and trim.
          const centre = root.position.clone();
          const pot = body.pail.localToWorld(new Vec3(0, -0.342, 0));
          G.arena.shownGroup().worldToLocal(pot);
          const outward = (centre.x * pot.x + centre.z * pot.z) / Math.hypot(centre.x, centre.z);
          clearance = Math.min(clearance, outward - 0.184 * root.scale.x - 2.85 * Math.cos(Math.PI / 8));
        }
        if (body.stream.visible) {
          const top = root.parent!.worldToLocal(body.stream.localToWorld(new Vec3(0, 0.5, 0)));
          if (top.distanceTo(new Vec3(TAP.x, TAP.y, TAP.z)) > 0.01) throw new Error(name + ' stream missed tap '
            + top.toArray());
          const delta = body.pail.position.distanceTo(new Vec3(body.stream.position.x, body.pail.position.y,
            body.stream.position.z));
          if (delta > 0.101) through++;
        }
        if (house && present().some(n => !HOMES[home].some(id => n.name === 'resident ' + id))) {
          throw new Error('unexpected guest ' + scene);
        }
        if (house && !edge && e.task === 'sleep') {
          if (present().length !== 2 || present().some(n => n.userData.chore !== 'sleep')) problems.push('awake in '
            + home);
          const [hx, hz] = HOUSES[home].half;
          for (const [i, id] of HOMES[home].entries()) {
            const sleeper = find(id)?.userData.resident as Neighbour | undefined;
            if (!sleeper) {
              problems.push(id + ' missing bed');
              continue;
            }
            const p = G.arena.shownGroup().worldToLocal(sleeper.j.head.getWorldPosition(new Vec3()));
            const side = i ? 1 : -1;
            const short = id === 'pip' || id === 'lark';
            const x = side * (hx - (home === 'apiary' ? 1.86 : short ? 0.92 : 0.7));
            const z = (home === 'orchard' ? -1 : 1) * (hz - (home === 'apiary' ? 0.55 : 0.83));
            const y = 0.715;
            lines.push(id + ' pillow ' + [p.x, p.y, p.z].map(n => n.toFixed(2)).join(','));
            if (!sleeper.cover.visible || Math.hypot(p.x - x, p.z - z) > 0.22 || Math.abs(p.y - y) > 0.28)
              problems.push(id + ' off pillow in ' + home);
          }
        }
        if (options.canary && !caught) {
          root.visible = false;
          caught = !find(name);
          root.visible = true;
        }
        const miss = Math.hypot(root.position.x - e.x, root.position.z - e.z);
        if (miss > 0.01) problems.push(name + ' missed ' + e.task + ' at ' + t + ' by ' + miss.toFixed(4) + 'm');
        if (root.userData.chore !== e.task) problems.push(name + ' expected ' + e.task + ', saw '
          + root.userData.chore);
        if (e.door) {
          const leaf = G.arena.shownGroup().getObjectByName('cottage hinge ' + e.door.house);
          if (!leaf || Math.abs(leaf.rotation.y + 1.46 * e.door.open) > 0.01) problems.push(name + ' missed door ' + t);
        }
        // A cut or the camera following a turn must never count as a jump of the arm.
        const hands = [body.j.handL, body.j.handR].map(hand => root.worldToLocal(hand.getWorldPosition(new Vec3())));
        if (last) for (const [i, p] of hands.entries()) {
          const jump = p.distanceTo(last[i]);
          if (!Number.isFinite(jump)) throw new Error(name + ' invalid wrist at ' + t);
          if (jump > biggest) {
            biggest = jump;
            when = name + ' ' + e.task + ' ' + t.toFixed(2);
          }
        }
        last = hands;
        const label = options.rounds ? name + '-' + e.task : scene + '-' + (options.film ? String(index).padStart(4,
          '0') :
          name + '-' + e.task + (e.task === 'sit' && (t === 348 || t === 178) ? '' : '-' + t));
        const centre = root.position.clone();
        centre.y += (e.seat ? 0.74 : 0.94) * root.scale.x;
        const hero = lab.model.root, shown = hero.visible;
        // The close-up can otherwise put the player's back between the camera and the resident.
        try {
          hero.visible = false;
          showOverlays(false);
          showPanels(false);
          const camera = G.camera, pos = camera.position.clone(), q = camera.quaternion.clone(), fov = camera.fov;
          try {
            // Look along the bar from the handle side. The far side hides a child's entire head.
            const seated = options.rounds ? e.seat : house && t >= 172 && t < 211;
            const social = options.rounds ? !!e.partner : house && (t >= 152 && t < 158 || t >= 321 && t < 329);
            const speaker = options.rounds ? e.task === 'listen' || e.task === 'point' : t >= 321;
            const angle = scene === 'queue' ? -1.19 : scene === 'tavern' ? -0.14 : scene === 'square' ?
              (options.rounds ? e.facing + (e.task === 'fill' || e.task === 'check' ? 1.78 : -1.08)
                : t < 4 || t > 144 && t < 149 ? 1.24 : t > 370 && t < 400 ? 1.92 : t > 429 ? e.facing - 1.4 : -1.25)
              : e.task === 'sleep' ? Math.atan2(-e.x, -e.z)
              : social ? -Math.sign(e.x) * (speaker ? 1.09 : 1.84) : seated ? -Math.sign(e.x) * 0.57
              : (options.rounds ? e.task === 'warm' : t >= 211 && t < 233) ? -1.17 : Math.abs(e.x) > 2
                ? -Math.sign(e.x) * 0.39 : Math.PI;
            const bar = scene === 'tavern' && (options.film || e.task !== 'walk');
            const distance = scene === 'queue' ? 4.24 : root.scale.x * (bar ? 1.98 : social ? 3.11 : 3.15);
            if (scene === 'queue') centre.set(WELL.x, 0.92, TAP.z + 1.23);
            if (bar) centre.y += 0.423 * root.scale.x;
            if (social) centre.z += speaker ? 0.51 : -0.51;
            if (e.task === 'sleep') centre.addScaledVector(new Vec3(Math.sin(e.facing), 0.75, Math.cos(e.facing)),
              -root.scale.x);
            const at = root.parent!.localToWorld(centre);
            camera.position.copy(at).add(new Vec3(distance * Math.sin(angle), bar ? 0.36 : e.task === 'sleep' ? 2.7
              : 0.86, distance * Math.cos(angle)));
            if (bedside) {
              const aisle = bedAt(home, member, RISE);
              const dx = Math.sin(aisle.facing), dz = Math.cos(aisle.facing);
              const bias = (member ? -1 : 1) * (home === 'orchard' ? 1 : -1);
              root.parent!.localToWorld(at.set(aisle.x - dx * 0.44, 0.89, aisle.z - dz * 0.44));
              camera.position.copy(at).add(new Vec3(2.89 * dx + bias * dz, 0.94, 2.89 * dz - bias * dx));
            }
            if (options.closeup) {
              if (e.task === 'draw') {
                root.localToWorld(at.set(0, 1.15, 0.363));
                root.localToWorld(camera.position.set(0.206, 1.61, 0.171));
                if (e.at > 1.3 && e.at < e.duration - 1.1) {
                  const tip = body.note.worldToLocal(body.pencil.localToWorld(new Vec3(0, -0.0845, 0)));
                  if (!body.sketch.ink.visible || !body.pencil.visible || tip.distanceTo(body.sketch.nib) > 0.003) {
                    throw new Error(name + ' missed the drawing at ' + t);
                  }
                }
              } else if (e.task === 'turnClay') {
                root.localToWorld(at.set(0, 1.127 / root.scale.x, 0.465));
                root.localToWorld(camera.position.set(-1.05, 1.75 / root.scale.x, 1.068));
              } else if (e.task === 'press') {
                const k = 1 / root.scale.x;
                const young = root.scale.x < 0.8;
                root.localToWorld(at.set(0.012 * k, (young ? 1.096 : 1.266) * k, 0.384 * k));
                root.localToWorld(camera.position.set((young ? 1.09 : 1.431) * k, (young ? 1.674 : 1.95) * k,
                  0.914 * k));
              } else if (e.task === 'printCloth' || e.task === 'layCloth') {
                root.localToWorld(at.set(-0.043, 0.98 / root.scale.x, 0.417));
                root.localToWorld(camera.position.set(-0.76, 1.85 / root.scale.x, 0.934));
              } else if (e.task === 'rollWax') {
                root.localToWorld(at.set(0, 1.04 / root.scale.x, 0.456));
                root.localToWorld(camera.position.set(-1.33, 1.73 / root.scale.x, 0.98));
              } else if (e.task === 'sew' && body.sewing.work.visible) {
                root.localToWorld(at.set(0, 0.49 / root.scale.x + 0.37, 0.34));
                root.localToWorld(camera.position.set(-0.74, 0.49 / root.scale.x + 0.85, 0.94));
              } else throw new Error('Expected a workshop close-up at ' + t);
            }
            camera.fov = 40;
            camera.updateProjectionMatrix();
            camera.lookAt(at);
            camera.updateMatrixWorld(true);
            if (bedside) builtRoom(home).cutAway(camera.position, true);
            const { canvas } = countedFrame(lab);
            moments.push({ label, tiles: [tileOf(label, canvas, options.film ? 0.85 : undefined)], notes: [] });
          } finally {
            camera.position.copy(pos);
            camera.quaternion.copy(q);
            camera.fov = fov;
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld(true);
            if (bedside) builtRoom(home).cutAway(camera.position);
          }
        } finally {
          hero.visible = shown;
          showPanels(true);
          showOverlays(true);
        }
        if (house && (index === 0 || !edge && e.task === 'sleep') && !options.film) {
          G.player.facing = Math.PI;
          moments.push(await lab.screen(scene + (index ? '-night' : '-room')));
          census(scene + (index ? '-night' : '-room'));
          showOverlays(false);
          if (!index) moments.push(lab.picture(scene + '-floor', ['plan'], [], { at: new Vec3(), distance: 18.5 }));
          showOverlays(true);
        }
        index++;
      }
      if (house && !options.film) {
        for (const hour of [5.95, 6.15, 19.5, 20.5, 23.8]) {
          householdStudy.hour = hour;
          holdHour(hour);
          householdStudy.at = (323 + 340 - offset) % 340;
          await lab.step(5);
          const visible = present();
          const expected = HOMES[home].filter((_, i) => day(home, i, householdStudy.at!, home, hour));
          if (visible.length !== expected.length || expected.some(id => !find(id))) problems.push(home
            + ' occupancy at ' + hour);
          for (const [i, id] of HOMES[home].entries()) {
            const n = find(id), next = day(home, i, householdStudy.at, home, hour);
            if (!n || !next) continue;
            const sleeping = hour < 6 || hour === 23.8 || hour === 20.5 && (id === 'pip' || id === 'lark');
            if ((n.userData.chore === 'sleep') !== sleeping || Math.hypot(n.position.x - next.x,
              n.position.z - next.z) > 0.02)
              problems.push(id + ' wrong pose or position at ' + hour);
          }
          lines.push(home + ' ' + hour + 'h ' + visible.map(n => n.name + ' ' + n.userData.chore).join(', '));
        }
      }
      if (spoonMiss) lines.push(scene + ' widest stir radius ' + spoonMiss.toFixed(3) + ' m');
      if (options.film) lines.push(scene + ' largest wrist travel in 50 ms ' + biggest.toFixed(3) + ' m at ' + when);
      lines.push(scene + ' ' + index + ' moments ' + [...actions].join(' ')
        + (Number.isFinite(clearance) ? ' rim clearance ' + clearance.toFixed(3) + ' m' : '')
        + (Number.isFinite(gap) ? ' lip gap ' + gap.toFixed(3) + ' m' : ''));
      if (clearance < 0 || through) problems.push(scene + ' clipped the rim or missed the water ' + through);
      if (!(gap < 0.022)) problems.push(scene + ' missed the mouth');
    }
    if (!options.film && (!options.scenes || options.scenes.includes('apiary'))) {
      holdHour(2);
      await goInto(lab, FARM_HOME);
      placeAt([-0.4, 0.97], Math.PI);
      await lab.step(30);
      moments.push(await lab.screen('gardener-night'));
      census('gardener-night');
      for (const [hour, expected] of [[2, WORKERS], [5.25, ['marketGardener']], [6, []]] as const) {
        holdHour(hour);
        await lab.step(4);
        const beds = farmBeds();
        lines.push('gardener ' + hour + 'h ' + JSON.stringify(beds));
        if (present().length || beds.length !== expected.length ||
          expected.some(id => !beds.some(b => b.id === 'resident ' + id && b.action === 'sleep'))) {
          problems.push('wrong farmhouse occupants at ' + hour + 'h');
        }
      }
    }
    if (!options.scenes && !options.bedside) {
      if (options.rounds) {
        for (const [id, tasks] of chores) for (const task of [...tasks, 'sleep']) {
          if (!pictured.has(id + ' ' + task)) problems.push(id + ' unseen ' + task);
        }
        lines.push(pictured.size + ' resident and action pairs on screen');
      }
      if (chores.size !== 8) problems.push('expected eight different residents');
      const shared = ['walk', 'fill', 'carry', 'check', 'wipe', 'scrub', 'stir', 'sew', 'sit', 'stretch', 'warm',
        'wave',
        'point', 'listen', 'nod', 'order', 'toast', 'drink', 'rest', 'read', 'deliver', 'unload', 'arrange', 'draw',
        'water', 'trim', 'snack'];
      const local = { dyehouse: ['layCloth', 'printCloth'], apiary: ['rollWax'], orchard: ['press'],
        pottery: ['turnClay'] };
      for (const home of STREETS) for (const id of HOMES[home]) for (const task of [...shared, ...local[home]]) {
        if (!chores.get(id)?.has(task)) problems.push(id + ' missed ' + task);
      }
    }
    if (options.canary && !caught) problems.push('missing resident went unnoticed');
    return { text: lines.join('\n'), problems, moments };
  } finally {
    holdHour(initialHour);
    householdStudy.at = undefined;
    householdStudy.hour = undefined;
    showOverlays(true);
  }
}

function filmTimes(scene: Scene | typeof FARM_HOME, take?: [number, number][]) {
  const takes = take ?? {
    gardener: [[0, 6], [10, 16], [20, 26], [30, 36]],
    apiary: [[172, 176], [185, 190], [202, 211], [213, 219], [700, 703]],
    dyehouse: [[148, 159], [321, 329], [337, 340]],
    pottery: [[161, 167], [277, 282], [305, 308]],
    queue: [[37, 62]],
    orchard: [[239, 244], [250, 256]],
    square: [[0, 3], [45, 62], [145, 148], [355, 357], [390, 396], [400, 403], [430, 432], [436, 440]],
    tavern: [[84, 96]],
  }[scene];
  return takes.flatMap(([from, to]) => Array.from({ length: Math.round((to - from) * 20) }, (_, i) => from + i / 20));
}
