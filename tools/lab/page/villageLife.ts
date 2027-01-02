// `lab villagelife`: the village's watchtowers climbed as a player climbs them (E at the ladder's foot, up onto the
// platform, a word with the archer, back down), its animals watched as they go about, and all of it pictured. Said:
// where the hero's feet end up, the jump of his body from one frame to the next as he climbs, whether the talk opened,
// how far each animal walked and how far its planted ground slid from under it into anything standing.
import { boundsOf, type Mesh, type Node, Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { realWait } from './lab';
import { readyForVisit } from './roomsEntered';
import { holdThroughDoor } from './housesDoor';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { farCopies } from '../../../src/world/farCopies';
import { aboard, ARRIVES, fromTower, ladderId, POST, TOWER, TOWERS, type Tower } from '../../../src/data/watchtowers';
import { climbing, watchmanNow, WATCHMEN } from '../../../src/game/watchtowers';
import { animalsNow } from '../../../src/game/villageAnimals';
import { ANIMALS } from '../../../src/data/villageAnimals';
import { FARM, WORKERS, onFarm } from '../../../src/data/farmLife';
import { houseDoor } from '../../../src/data/houses';
import { farmActor, farmGuestBody, farmStudy, whereabouts } from '../../../src/game/farmRounds';
import { tableTalk } from '../../../src/game/farmInn';
import { updateFloaters } from '../../../src/ui/floaters';
import { shownOnPage } from '../../../src/ui/kit/shownOnPage';
import { conversations, STORY_SECONDS, SUPPER_SECONDS, TO_BENCH } from '../../../src/data/farmConversation';
import { HAT_Z, pegX, supperAt } from '../../../src/data/farmSupper';
import { TABLES } from '../../../src/data/tavern';
import { fistOn, fistReach } from '../../../src/entities/models/hands';
import { MUG } from '../../../src/entities/models/mugDetail';
import { waterDeep } from '../../../src/world/river/water';
import { BAIL, DRAW_STEP } from '../../../src/data/farmWater';
import { deckAt, FOOTBRIDGE, landHeight, RIVER } from '../../../src/world/villageLand';
import { hostAsleep } from '../../../src/game/hostHours';
import { intoRoomNow, leaveRoom, readyEveryRoom, everyRoomReady } from '../../../src/game/rooms';
import { farmCamera, frameOf, homeFilms } from './villageFilm';
import { wildlife } from './villageWildlife';
import { finishNow, queued, queuedBehind } from '../../../src/game/behind';
import { goUse, villageObject } from '../../../src/game/village';
import { talkOpen, closeTalk } from '../../../src/ui/screens/talk/talk';
import { choicesIn } from '../../../src/ui/screens/talk/talkLayout';
import { holdHour } from '../../../src/game/clock';
import { resolveWorld } from '../../../src/world/collision';
import { GARDEN, GATE } from '../../../src/data/garden';
import { toLobby } from './hallMoves';
import { closeHeroSelect, heroSelectOpen } from '../../../src/ui/heroSelect';
import { tileOf } from './hallGlow';
import { cottageFilms, villageFilmed } from './villageFilm';
import { viewsFrom } from './villageViews';
import { propSheet } from './villageSheet';
import { petVisit } from './petVisit';
import { beastsSeen } from './villageBeasts';
import { scuffleSeen } from './villageScuffle';
import { shadowsSteady } from './villageShadows';
import { ladderWatched } from './villageClimb';
import { archersFar } from './villageFar';
import { ladderHeld, ladderViews } from './villageHold';
import { gardenViews, gardenWalked } from './villageGarden';
import { countedFrame, viewBy } from './villageHallCull';

/** Select the village routines to check and the views to record. */
export interface VillageLifeOptions {
  /** the hero who climbs (`--class`, his gear) */
  fixture: Fixture;
  /** only these towers (their ids); all of them when empty */
  towers: string[];
  /** only these parts: climb, ladder, hold, far, cat, dog, goat, hen, rooster, scuffle,
   * animals, shadows, garden, props, weights, and `ground` when asked for; all of them when empty */
  only: string[];
  hour: number;
  /** each check given something it must catch: the hero dropped off the ladder half way up, an animal's shadow drawn
   *  where it isn't, a foot that slides */
  canary: boolean;
  /** the views the ladder's watched in; all three when empty */
  views: string[];
  /** with `sheet`, only the things with one of these in their names */
  things: string[];
  /** the climb, the animals and the garden filmed, and nothing measured */
  film: boolean;
}

/** the animals, each a part of its own to ask for */
const KINDS = ['cat', 'cow', 'dog', 'goat', 'hen', 'rooster', 'sheep'] as const;
/** the frames the archers and animals are given to be built behind the lobby, and a climb to end */
const BUILT_WITHIN = 6000, CLIMB_WITHIN = 560;
/** the furthest his body may move in a frame of a climb (m: at 60 a second, 2.4 m/s up is 0.04) */
const JUMP = 0.16;
/** how long the animals are watched (frames), how far they must walk between them (m), and how far into a thing one
 *  may come (m) */
const WATCHED = 1500, WALKED = 6, INTO = 0.12;

const hero = (): Vec3 => new Vec3(G.player.pos.x, G.player.obj.position.y, G.player.pos.z);

/** What `eye` sees of `at`, as a picture. */
function seen(lab: Lab, label: string, eye: Vec3, at: Vec3): { moment: Pictured; line: string } {
  const draw = () => {
    G.camera.position.copy(eye);
    G.camera.lookAt(at);
    G.camera.updateMatrixWorld(true);
    if (G.arena.room === 'tavern') updateFloaters(0);
    return countedFrame(lab);
  };
  draw();
  const shown = draw();
  return { moment: { label, tiles: [tileOf(label, shown.canvas)], notes: [] },
    line: `${label}: ${shown.draws} draws, ${shown.triangles} triangles` };
}

/** Pose the actual river worker through both descents, including the release.
 *  Check in pail coordinates so a tilted hoop is measured on its trailing edge. */
function checkDip(lines: string[], problems: string[], canary: boolean) {
  const body = farmGuestBody('marketGardener')!;
  const skirt = body.root.getObjectByName('garden dress') as Mesh;
  const pail = body.root.getObjectByName('river bucket')!;
  const grip = body.root.getObjectByName('pail grips')!;
  let hem = Infinity, edge = Infinity, bed = Infinity, lip = Infinity;
  const pos = skirt.geometry.attributes.position, point = new Vec3(), axis = new Vec3(), up = new Vec3(),
    wrist = new Vec3();
  const matrix = pail.matrixWorld.clone(), irons = matrix.clone();
  for (const chore of ['fill', 'pour', 'empty'] as const) {
    let least = Infinity, worst = 0, where = 0, gripAt = 0;
    for (let k = 0; k <= 96; k++) {
      const t = chore === 'fill' ? 3.5 * k / 96 : chore === 'pour' ? 5.65 + 2.76 * k / 96 : -1 + k / 48;
      // Start from this motion, not the previous picture's held crouch.
      if (!k) for (let n = 0; n < 24; n++) body.pose(1 / 36, 0, 0, chore, t, n === 0);
      body.pose(1 / 36, k / 36, 0, chore, t, false);
      body.root.updateMatrixWorld(true);
      if (canary && chore === 'fill' && k === 67) {
        pail.position.z -= 0.14;
        pail.updateMatrixWorld(true);
      }
      if (chore === 'fill') {
        for (const top of [-0.144, 0.144]) for (const side of [-0.166, 0.166]) {
          pail.localToWorld(point.set(0, top, side));
          if (top > 0) lip = Math.min(lip, point.y - RIVER.water);
          if (point.y <= RIVER.water + DRAW_STEP.freeboard) {
            edge = Math.min(edge, point.x - DRAW_STEP.edge);
            bed = Math.min(bed, point.y - RIVER.water + waterDeep(point.x, point.z));
          }
        }
      }
      matrix.copy(pail.matrixWorld).invert().multiply(skirt.matrixWorld);
      irons.copy(grip.matrixWorld).invert().multiply(skirt.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        if (chore === 'fill') {
          point.fromBufferAttribute(pos, i).applyMatrix4(skirt.matrixWorld);
          hem = Math.min(hem, point.y - RIVER.water);
        }
        point.fromBufferAttribute(pos, i).applyMatrix4(matrix);
        const r = Math.hypot(point.x, point.z);
        const barrel = Math.max(r - 0.166, Math.abs(point.y) - 0.144);
        point.fromBufferAttribute(pos, i).applyMatrix4(irons);
        const pin = Math.max(Math.abs(point.x) - 0.292, Math.hypot(point.y - BAIL, point.z) - 0.033);
        const strap = Math.max(Math.abs(Math.abs(point.x) - 0.175) - 0.01, Math.abs(point.z) - 0.017, -point.y,
          point.y - BAIL);
        const gap = Math.min(barrel, pin, strap);
        if (gap < least) {
          least = gap;
          where = t;
        }
      }
      if ((chore === 'pour' && t > 7.08) || (chore === 'empty' && t < 0)) continue;
      const down = -body.joints.thighL.rotation.x / 1.38;
      for (const side of [-1, 1]) {
        axis.set(-side, 0, 0).transformDirection(body.root.matrixWorld);
        up.set(0, 0.31 + down * 0.93, -1 + 0.57 * down).transformDirection(body.root.matrixWorld);
        (side > 0 ? body.joints.handL : body.joints.handR).getWorldPosition(wrist);
        wrist.add(fistReach(side > 0 ? body.left : body.right, axis, up, 0.016, point));
        const off = wrist.distanceTo(grip.localToWorld(point.set(0.225 * side, BAIL, 0)));
        if (off > worst) {
          worst = off;
          gripAt = t;
        }
      }
    }
    if (chore === 'fill') {
      const line = 'dry hem ' + hem.toFixed(3) + 'm, board clearance ' + edge.toFixed(3)
        + 'm, bed clearance ' + bed.toFixed(3) + 'm, lip below water ' + (-lip).toFixed(3) + 'm';
      lines.push(line);
      if (!(hem > 0.025 && edge > 0.02 && bed > 0.015 && lip < -0.025)) problems.push(line);
    }
    const line = chore + ' skirt clearance ' + least.toFixed(3) + 'm at ' + where.toFixed(2)
      + 's, grip error ' + worst.toFixed(3) + 'm at ' + gripAt.toFixed(2) + 's';
    lines.push(line);
    if (!(least > 0.008 && worst < 0.018)) problems.push(line);
  }
}

const off = (tower: Tower, x: number, y: number, z: number): Vec3 => {
  const [wx, wz] = fromTower(tower, [x, z]);
  return new Vec3(wx, y, wz);
};

/** The live archer of `tower` and the still copies: where each stands, how much of it is drawn. */
function archerStands(tower: Tower, say: (what: string) => void): string {
  const figures: Node[] = [];
  G.scene.traverse((node) => {
    if (node.name.startsWith('archer ')) figures.push(node);
  });
  const live = watchmanNow();
  if (live) figures.push(live.obj);
  const said = figures.map((node) => {
    let meshes = 0;
    node.traverseVisible((part) => {
      if ((part as Mesh).isMesh) meshes++;
    });
    const box = boundsOf(node);
    return `${node.name || 'the live one'} ${node.visible ? 'shown' : 'hidden'}, ${meshes} meshes, `
      + `${box.min.toArray().map((v) => v.toFixed(1))} to ${box.max.toArray().map((v) => v.toFixed(1))}`;
  });
  const [x, z] = fromTower(tower, POST);
  if (!live || Math.hypot(live.pos.x - x, live.pos.z - z) > 0.1) say('no archer stands at his post');
  return said.join('\n');
}

async function climbed(lab: Lab, tower: Tower, canary: boolean, problems: string[], lines: string[],
  moments: Pictured[]): Promise<void> {
  const say = (what: string): void => { problems.push(`villagelife: ${tower.id}: ${what}`); };
  const take = (label: string, eye: Vec3, at: Vec3): void => {
    const { moment, line } = seen(lab, `${tower.id} ${label}`, eye, at);
    moments.push(moment);
    lines.push(line);
  };
  G.player.place(off(tower, 0.6, 0, TOWER.half + 3.2), tower.turn + Math.PI);
  await lab.step(30);
  take('from the ground', off(tower, 5.2, 2.2, 9.5), off(tower, 0, 4, 0));
  take('from the green', off(tower, 3, 1.8, 17), off(tower, 0, 4.4, 0));
  const up = villageObject(ladderId(tower.id))!, down = villageObject(ladderId(tower.id, true))!;
  goUse(up);
  await lab.until(climbing, CLIMB_WITHIN, `${tower.id}: the climb begun`);
  let was = hero(), jump = 0, half = false;
  const climb = async (label: string): Promise<void> => {
    was = hero();
    for (let f = 0; f < CLIMB_WITHIN && climbing(); f++) {
      const middle = canary ? 0 : 1;
      await lab.step(1);
      const now = canary && f > 80 && !half ? hero().setY(0) : hero();
      jump = Math.max(jump, now.distanceTo(was));
      was = now;
      if (middle && !half && f > 95) {
        half = true;
        take(label, off(tower, 2.6, 3.4, 4.6), off(tower, 0, 3.2, TOWER.half));
      }
      if (canary && f > 80) half = true;
    }
  };
  await climb('climbing');
  await lab.step(30);
  const stands = G.player.obj.position.y;
  if (aboard.tower !== tower.id || Math.abs(stands - TOWER.top) > 0.05)
    say(`he stands ${stands.toFixed(2)} m up after the climb, not ${TOWER.top}`);
  // (walked at the rail from inside: he stays on the platform)
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, body = off(tower, ARRIVES[0], 0, ARRIVES[1]);
    for (let s = 0; s < 30; s++) {
      body.x += Math.sin(a) * 0.1;
      body.z += Math.cos(a) * 0.1;
      resolveWorld(body, G.player.radius);
    }
    if (Math.hypot(body.x - tower.x, body.z - tower.z) > TOWER.half * 1.45) {
      say('a body walks off its platform');
      break;
    }
  }
  lines.push(archerStands(tower, say));
  take('on the platform', off(tower, 2.5, TOWER.top + 2.05, 2.7), off(tower, -0.35, TOWER.top + 1.05, 0.3));
  take('archer', off(tower, 0.95, TOWER.top + 1.6, -0.7), off(tower, POST[0], TOWER.top + 1.3, POST[1]));
  take('the view', off(tower, 0.6, TOWER.top + 1.7, -0.9), new Vec3(0, 1, 0));
  goUse(villageObject(tower.id)!);
  await lab.step(60);
  if (!talkOpen()) say('the archer has nothing to say');
  else if (choicesIn() < 0.99) say(`what the archer can be asked is ${Math.round(choicesIn() * 100)}% shown`);
  const map = document.querySelector('#minimap-wrap')!;
  if (shownOnPage(map)) say('minimap over the conversation');
  const guard = watchmanNow();
  if (!guard?.obj.visible) say('watchman hidden during the conversation');
  const head = guard?.model.joints?.head.getWorldPosition(new Vec3());
  if (!head || G.camera.position.y >= TOWER.eaves) say('watchman obscured by the roof');
  else {
    head.applyMatrix4(G.camera.matrixWorldInverse).applyMatrix4(G.camera.projectionMatrix);
    if (Math.abs(head.x) > 0.69 || Math.abs(head.y) > 0.76 || Math.abs(head.z) > 1) {
      say('watchman outside the conversation');
    }
  }
  if (talkOpen()) moments.push({ label: `${tower.id} talk`, tiles: [tileOf('talk', countedFrame(lab).canvas)],
    notes: [] });
  closeTalk();
  await lab.step(20);
  if (!shownOnPage(map)) say('minimap missing after the conversation');
  goUse(down);
  await lab.until(climbing, CLIMB_WITHIN, `${tower.id}: the climb down begun`);
  await climb('climbing down');
  await lab.step(30);
  if (aboard.tower || G.player.obj.position.y > 0.05)
    say(`he stands ${G.player.obj.position.y.toFixed(2)} m up after climbing down`);
  if (jump > JUMP) say(`his body jumps ${jump.toFixed(2)} m in a frame of the climb`);
  lines.push(`${tower.id}: up to ${stands.toFixed(2)} m and back, ${jump.toFixed(3)} m a frame at most`);
}

/** Where the prop `name` planned at (x, z) stands: the nearest of that name. */
function standsAt(name: string, x: number, z: number): { x: number; z: number } {
  let best = { x, z };
  let near = Infinity;
  G.scene.traverse((node) => {
    const far = node.name === name ? Math.hypot(node.position.x - x, node.position.z - z) : Infinity;
    if (far < near) {
      near = far;
      best = { x: node.position.x, z: node.position.z };
    }
  });
  return best;
}

async function animals(lab: Lab, problems: string[], lines: string[], moments: Pictured[]): Promise<void> {
  const list = animalsNow(), far = list.map(() => 0), was = list.map((a) => [a.x, a.z]), deep = list.map(() => 0);
  G.player.place(new Vec3(17, 0, 24), 0.6);
  for (let f = 0; f < WATCHED; f++) {
    await lab.step(1);
    list.forEach((a, k) => {
      far[k] += Math.hypot(a.x - was[k][0], a.z - was[k][1]);
      was[k] = [a.x, a.z];
      if (f % 10) return;
      const at = { x: a.x, z: a.z };
      resolveWorld(at, a.habits.body * 0.8);
      deep[k] = Math.max(deep[k], Math.hypot(at.x - a.x, at.z - a.z));
    });
  }
  list.forEach((a, k) => {
    lines.push(`${a.animal.kind} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}: `
      + `walked ${far[k].toFixed(1)} m, ${deep[k].toFixed(2)} m into anything`);
    if (deep[k] > INTO) problems.push(`villagelife: a ${a.animal.kind} walks ${deep[k].toFixed(2)} m into something`);
  });
  if (far.reduce((sum, d) => sum + d, 0) < WALKED) problems.push('villagelife: the animals hardly walk');
  const done = new Set<string>();
  for (const a of list) {
    const label = `${a.animal.kind} ${a.animal.coat}`;
    if (done.has(label)) continue;
    done.add(label);
    G.player.place(new Vec3(a.x + 6, 0, a.z + 3), 0);
    await lab.step(12);
    const size = a.animal.kind === 'cow' ? 4.4 :
      a.animal.kind === 'goat' || a.animal.kind === 'sheep' ? 2.3 : a.animal.kind === 'dog' ? 2 : 1;
    // The lab cuts to a portrait without a game tick. Select the mesh
    // for this eye too, or the herd's distance fade erases the body.
    a.beast.seenFrom(size);
    const side = a.facing + 1.05;
    const { moment, line } = seen(lab, label, new Vec3(a.x + Math.sin(side) * size, 0.42 * size,
      a.z + Math.cos(side) * size), new Vec3(a.x, 0.18 * size, a.z));
    moments.push(moment);
    lines.push(line);
  }
}

/** What each archer, animal, tower and prop weighs, by its name: its triangles, and the meshes they're in. */
function weights(): string[] {
  const found = new Map<string, { count: number; meshes: number; triangles: number }>();
  const own = /^(archer|animal|watchtower) |^(hen|kennel|hay|trough|veg|wood|wash|bee|arch|barrow|crates|flower)/;
  G.scene.traverse((node) => {
    if (!own.test(node.name)) return;
    const read = found.get(node.name) ?? { count: 0, meshes: 0, triangles: 0 };
    read.count++;
    node.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const { index, attributes } = mesh.geometry;
      read.meshes++;
      read.triangles += (index ?? attributes.position).count / 3;
    });
    found.set(node.name, read);
  });
  return [...found].sort((a, b) => b[1].triangles - a[1].triangles)
    .map(([name, { count, meshes,
      triangles }]) => `weighs: ${count} ${name}: ${Math.round(triangles)} triangles in ${meshes} meshes`);
}

/** The open ground of the village a thing `wide` by `deep` (m) stands on,
 * turned any way, clear of what stands, its ways
 *  and its houses: the middle and turn of each found, none nearer another than its own depth (a place's planning). */
async function openGround(sizes: readonly (readonly [number, number])[]): Promise<string[]> {
  const { builtAt, insidePalisade } = await import('../../../src/world/villagePlan');
  // (each half metre of the ground asked about once, and kept)
  const kept = new Map<number, boolean>();
  const free = (px: number, pz: number): boolean => {
    const x = Math.round(px * 2) / 2, z = Math.round(pz * 2) / 2, key = (x + 100) * 1000 + z + 100;
    let clear = kept.get(key);
    if (clear === undefined) {
      const pushed = { x, z };
      resolveWorld(pushed, 0.4);
      clear = pushed.x === x && pushed.z === z && insidePalisade(x, z, 0.8) && !builtAt(x, z, 0.5)
        && G.arena.village.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.3);
      kept.set(key, clear);
    }
    return clear;
  };
  const fits = (x: number, z: number, turn: number, wide: number, deep: number): boolean => {
    const c = Math.cos(turn), n = Math.sin(turn);
    for (let a = -wide / 2; a <= wide / 2; a += 0.5) {
      for (let b = -deep / 2; b <= deep / 2; b += 0.5) {
        if (!free(x + a * c + b * n, z - a * n + b * c)) return false;
      }
    }
    return true;
  };
  const lines: string[] = [];
  for (const [wide, deep] of sizes) {
    const found: { x: number; z: number }[] = [];
    for (let x = -36; x <= 36; x++) {
      for (let z = -36; z <= 42; z++) {
        if (found.some((one) => Math.hypot(one.x - x, one.z - z) < deep / 2)) continue;
        for (let turn = 0; turn < Math.PI; turn += Math.PI / 12) {
          if (!fits(x, z, turn, wide, deep)) continue;
          found.push({ x, z });
          lines.push(`open ground, ${wide} by ${deep} m: ${x}, ${z}, turned ${turn.toFixed(2)}`);
          break;
        }
      }
    }
  }
  // (and the whole of it as a map, a letter a metre: `.` open)
  for (let z = -40; z <= 44; z++) {
    const row = Array.from({ length: 81 }, (_, k) => (free(k - 40, z) ? '.' : '#')).join('');
    lines.push(`ground ${String(z).padStart(3)} ${row}`);
  }
  return lines;
}

/** the frames the hero selection screen is given to close */
const HALL_CLOSES = 600;

/** Follow animals, farm workers and watchmen in the playable village. */
export async function villageLives(lab: Lab, options: VillageLifeOptions): Promise<Report> {
  await lab.setup(options.fixture);
  if (G.mode !== 'menu') await toLobby(lab);
  // (a first visit opens on the hero selection screen, over the village: V turned no view under it)
  if (heroSelectOpen()) {
    closeHeroSelect();
    await lab.until(() => !heroSelectOpen(), HALL_CLOSES, 'villagelife: the hero selection screen to close');
  }
  // (a film measures nothing: its poses pictured too, the run's answer passed the most a browser can hand back)
  const wants = (part: string): boolean => !options.film && (!options.only.length || options.only.includes(part));
  const problems: string[] = [], lines: string[] = [], moments: Pictured[] = [];
  document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
  holdHour(options.hour);
  await viewBy(lab, 'third');
  const posts = () => G.scene.getObjectByName('watch posts')?.children ?? [];
  const stood = () => posts().filter((node) => node.name.startsWith('archer')).length;
  try {
    if (options.only.includes('faces')) {
      const { goInto, placeAt } = await import('./roomsEntered');
      const { householdStudy } = await import('../../../src/world/neighbourDay');
      const { STREETS } = await import('../../../src/data/households');
      holdHour(11);
      householdStudy.hour = 11;
      try {
        for (const [id, who] of [['pottery', 'nessa'], ['dyehouse', 'mara'], ['apiary', 'ena']] as const) {
          householdStudy.at = 152 - [0, 11, 81, 92][STREETS.indexOf(id)];
          await goInto(lab, id);
          placeAt([0, 0.4], Math.PI);
          await lab.step(20);
          const group = G.arena.shownGroup(), actor = () => group.getObjectByName('resident ' + who);
          const start = window.__labClock.realNow();
          while (!actor()?.visible) {
            if (window.__labClock.realNow() - start > 25000) throw Error(who + ' missing in ' + id);
            await window.__labClock.realFrame();
            await lab.step(4);
          }
          const face = actor()!.getObjectByName('face')!;
          const aim = face.getWorldPosition(new Vec3()).add(new Vec3(0, 0.055, 0));
          const eye = actor()!.localToWorld(new Vec3(0.22, 0, 1.12));
          eye.y = aim.y + 0.13;
          if (face.castShadow) problems.push(who + ' face projects onto itself');
          lines.push(who + ' in ' + id + ', ' + actor()!.userData.chore);
          moments.push(seen(lab, who + ' indoors', eye, aim).moment);
          await goInto(lab, undefined);
        }
      } finally {
        householdStudy.hour = householdStudy.at = undefined;
      }
    }
    if (options.only.includes('well')) {
      const { WELL } = await import('../../../src/data/village');
      const { LIP } = await import('../../../src/world/wellDraw');
      const { day, householdStudy } = await import('../../../src/world/neighbourDay');
      const { HOMES, STREETS } = await import('../../../src/data/households');
      const { fistAxisLocal } = await import('../../../src/entities/models/hands');
      const scene = G.arena.shownGroup();
      const bucket = scene.getObjectByName('well draw bucket'), pull = scene.getObjectByName('well pull');
      if (!bucket || !pull || scene.getObjectByName('well spout')) throw Error('Expected the windlass alone');
      G.player.place(new Vec3(WELL.x + 3, 0, WELL.z + 3.3), Math.PI);
      await lab.step(90);
      const aim = new Vec3(WELL.x, 1.13, WELL.z + 0.8);
      const eye = aim.clone().add(new Vec3(-2.36, 0.77, 1.57));
      householdStudy.hour = 12;
      try {
        for (const h of STREETS) for (const member of [0, 1]) {
          const name = HOMES[h][member];
          let at = 0;
          while (at < 1360 && day(h, member, at, null, 12)?.task !== 'fill') at++;
          if (at >= 1360) throw Error('No water round for ' + name);
          at -= day(h, member, at, null, 12)!.at;
          householdStudy.at = at + 0.05;
          const actor = () => scene.getObjectByName('resident ' + name);
          const clock = window.__labClock, start = clock.realNow();
          await lab.step(3);
          while (!actor()?.visible || actor()?.userData.chore !== 'fill') {
            if (clock.realNow() - start > 30000) throw Error(name + ' missing at well, got ' + actor()?.userData.chore);
            await clock.realFrame();
            await lab.step(3);
          }
          const body = actor()!.userData.resident as import('../../../src/world/neighbourModel').Neighbour;
          let worst = 0;
          for (const t of [0.05, 0.65, 1.17, 1.65, 2.4, 4.3, 5.75, 6.78, 7.38, 7.97]) {
            householdStudy.at = at + t;
            await lab.step(4);
            if (t > 0.61 && t < 7.43) {
              const hand = body.right;
              const centre = hand.vis.localToWorld(fistAxisLocal(hand, 0.014 / actor()!.scale.x, new Vec3()));
              const miss = centre.distanceTo(pull.getWorldPosition(new Vec3()));
              if (miss > 0.033) lines.push(name + ' miss at ' + t + ' by ' + miss.toFixed(3));
              worst = Math.max(worst, miss);
            }
            const pouring = t > 1.94 && t < 6.1;
            if (pouring !== body.stream.visible || !body.pail.visible) problems.push(name + ' flow at ' + t);
            if (pouring) {
              const lip = scene.worldToLocal(body.stream.localToWorld(new Vec3(0, 0.5, 0)));
              if (lip.distanceTo(new Vec3(LIP.x, LIP.y, LIP.z)) > 0.01 || bucket.rotation.x < 0.25)
                problems.push(name + ' disconnected stream');
            } else if ((t < 0.1 || t > 7.9) && bucket.position.y > 0.27) problems.push('Bucket not returned');
            if (options.film || (name !== 'lark' && name !== 'nessa')) continue;
            if ([0.65, 4.3].includes(t)) moments.push(seen(lab, 'Grip ' + name + ' ' + t,
              aim.clone().add(new Vec3(1.48, 0.29, 0.81)), aim.clone().add(new Vec3(0.18, -0.06, 0.68))).moment);
            if ([0.05, 1.17, 4.3, 5.75, 7.97].includes(t))
              moments.push(seen(lab, 'Well ' + name + ' ' + t, eye, aim).moment);
          }
          if (options.film && name === 'nessa') {
            const tiles: Pictured['tiles'] = [];
            for (let f = 0; f <= 264; f++) {
              householdStudy.at = at + f / 30;
              await lab.step(2);
              G.camera.position.copy(eye);
              G.camera.lookAt(aim);
              G.camera.updateMatrixWorld(true);
              tiles.push(tileOf('screen', countedFrame(lab).canvas, 0.93));
            }
            moments.push({ label: 'well-0', notes: [], tiles });
          }
          lines.push(name + ' raised, tipped and returned bucket, worst grip ' + (worst * 1000).toFixed(1) + ' mm');
          if (worst > 0.033) problems.push(name + ' missed the line');
        }
      } finally {
        householdStudy.hour = householdStudy.at = undefined;
      }
    }
    if (options.film && options.only.includes('ladderViews')) {
      const tower = TOWERS.find(t => options.towers.includes(t.id)) ?? TOWERS[0];
      const watched = await ladderViews(lab, tower, true);
      return { text: [...lines, ...watched.lines].join('\n'), moments: [...moments, ...watched.moments],
        problems: [...problems, ...watched.problems] };
    }
    if (options.film && options.only.includes('well')) return { text: lines.join('\n'), moments, problems };
    if (options.only.includes('orders')) {
      const { forgeDelivery, watchLead } = await import('./villageForge');
      const { pickupNow } = await import('../../../src/game/swordPickup');
      const { stepForge } = await import('../../../src/game/smith');
      const runs = ['forge-departure', 'forge-homecoming'] as const;
      const picture = (label: string, x: number, z: number, dx: number, dz: number) => {
        if (options.things.length && !options.things.includes(label)) return;
        const eye = new Vec3(x + dx, label === 'two-man-carry' ? 2.25 : 3.45, z + dz);
        const at = new Vec3(x, 1, z);
        if (label === runs[0] || label === runs[1]) {
          const arch = Math.max(0, Math.min(1, (z + 4) / 4));
          // Hold the lens on the village side of the arch as the cart rounds the corner.
          // Rise above the contributors' awning on the outbound bend, while keeping the full cart in view.
          const lift = Math.exp(-(((z + 7.2) / 3.3) ** 2));
          // For a study of the wheel tracks, keep the sight line inside the lane.
          if (options.things.includes('turns')) eye.set(x - 1.45, 5.55, z + 1.15);
          else eye.set(x - 3.55 - arch + lift, 2.85 + 1.25 * arch + lift * 2.65, z + 2.55 - 3 * arch);
        }
        if (label === 'lead-grip' || label === 'armoury-return' || label === 'armoury-out') {
          const man = driver()!, close = label === 'lead-grip';
          at.copy(man.position).add(new Vec3(-0.42, 1.07, close ? 0.25 : -0.65).applyQuaternion(man.quaternion));
          eye.copy(at).add(new Vec3(close ? -0.69 : -1.95, close ? 0.24 : 0.82, close ? 0.87 : 3.05)
            .applyQuaternion(man.quaternion));
        }
        if (options.film) {
          const width = 832, height = 468;
          const png = frameOf(lab, { eye, at }, { width, height, quality: 0.9 });
          const name = label.replaceAll('-', '') + '-' + moments.length;
          moments.push({ label: name, tiles: [{ view: 'screen', png, width, height }], notes: [] });
          return;
        }
        const shot = seen(lab, label, eye, at);
        moments.push(shot.moment);
        lines.push(shot.line);
      };
      holdHour(11);
      const order = await forgeDelivery(lab, options.canary, picture, options.film);
      problems.push(...order.problems);
      lines.push(...order.lines);
      const team = pickupNow.pickup!.team;
      const frame = (seconds: number) => {
        holdHour(13.5 + seconds / 3600);
        stepForge(1 / 60);
      };
      frame(-129);
      const driver = () => G.scene.getObjectByName('castle carrier Athol');
      for (let i = 0; i < 160 && !driver(); i++) {
        if (queued('armoury carrier')) finishNow('armoury carrier');
        await lab.step(5);
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      const carrier = driver();
      if (!carrier) throw new Error('Armoury carrier failed to arrive');
      const lead = watchLead(), line = G.scene.getObjectByName('village halter line')!;
      const shipment = team.cart.body.getObjectByName('armoury swords');
      for (const piece of ['Ironbridge Swords', 'provision chest', 'provision sack', 'provision barrel',
        'provision basket', 'wax seal']) {
        if (!shipment?.getObjectByName(piece)?.visible) problems.push('Missing on the forge cart: ' + piece);
      }
      // The closed tailboard projects half its thickness past its hinge. The latch
      // reaches 225 mm from the centre of the chest, beyond the skids.
      const { CART } = await import('../../../src/world/donkeyCart');
      const chest = shipment?.getObjectByName('provision chest');
      if (chest && chest.position.z - 0.225 <= team.cart.gate.position.z + CART.thick / 2) {
        problems.push('Sword chest latch inside the tailboard');
      }
      if (options.film && runs.some(name => options.things.includes(name))) {
        // The complete trip matches the castle studio's threefold playback.
        // For wheel contact show both bends in real time at 30 fps.
        const turns = options.things.includes('turns');
        for (const [from, until, name] of [[-90, -54, runs[0]], [425, 464, runs[1]]] as const) {
          const outbound = name === runs[0];
          for (let step = outbound ? -60 : 0; step < (until - from) * 60; step++) {
            const t = from + step / 60;
            frame(t);
            if (step < 0) continue;
            const teamShown = carrier.visible && team.cart.node.visible && team.donkey.root.visible;
            if (!teamShown || shipment?.visible !== outbound) {
              throw Error('Missing team or wrong load on ' + name + ' at ' + t);
            }
            if (t >= -76 && t < 460) lead.read(carrier, line);
            const show = !turns || (outbound ? t >= -71 && t < -55 : t >= 434 && t < 453);
            if (show && step % (turns ? 2 : 6) === 0) {
              picture(name, team.x - 0.42 * Math.sin(team.yaw), team.z - 0.42 * Math.cos(team.yaw), 0, 0);
            }
          }
        }
        lead.report(lines, problems);
        return { text: lines.join('\n'), problems, moments };
      }
      for (const [t, label] of [[-83, 'check-swords'], [-72, 'armoury-out'], [10, 'gate'],
        [439, 'armoury-return'], [486, 'unhitched']] as const) {
        for (let i = 60; i >= 0; i--) frame(t - i / 60);
        const inWard = t === 10, atHome = t === 486;
        if (team.donkey.root.visible === inWard || team.cart.node.visible === inWard
          || driver()!.visible === (inWard || atHome) || shipment?.visible !== (t < 0)) {
          problems.push('Wrong team or load at ' + t);
        }
        if (inWard || (atHome && options.film)) continue;
        const leading = t === -72 || t === 439;
        for (let k = 0; k < (options.film || leading ? 105 : 1); k++) {
          if (k) {
            frame(t + (k - 0.5) / 30);
            frame(t + k / 30);
          }
          if (leading) lead.read(driver()!, line);
          if (k && !options.film) continue;
          picture(label, team.x, team.z, t === -83 ? 3.4 : 4.1, -2.3);
          if (t === 439) picture('lead-grip', team.x, team.z, 0, 0);
        }
      }
      lead.report(lines, problems);
      holdHour(11);
      return { text: lines.join('\n'), problems, moments };
    }
    if (options.film && options.only.includes('homes')) {
      return { text: 'Occupied homes', problems, moments: await homeFilms(lab, options.things) };
    }
    if (options.only.includes('wildlife')) {
      for (let f = 0; f < BUILT_WITHIN && !animalsNow().some(a => a.animal.kind === 'rabbit'); f += 20) {
        await lab.step(20);
        if (queued('village animals')) finishNow('village animals');
        await new Promise(done => setTimeout(done, 50));
      }
      // Keep the requested hour until the last picture. The finally below releases it.
      return await wildlife(lab, options.film, options.canary, options.things);
    }
    const cottageFilm = options.film && options.only.includes('farmRoutes');
    const farm = wants('farm') || options.only.some(id => ['farm', 'farmTalk', 'supper', 'benches',
      'eveningWalk', 'waterStep'].includes(id)) || (options.film && options.things.includes('farm'));
    if (farm || options.only.includes('pets') || (options.film && !cottageFilm) || options.only.includes('views')
      || wants('ladder') || wants('hold') || wants('far') || KINDS.some(wants) || wants('climb') || wants('animals')
        || wants('scuffle') || wants('shadows') || wants('weights')) {
      // setDown yields after each animal. The hens arrive before the dog and both cats on a cold boot.
      for (let f = 0; f < BUILT_WITHIN && (animalsNow().length < ANIMALS.length || stood() < TOWERS.length || (farm
        && WORKERS.some(id => !farmActor(id)))); f += 20) {
        await lab.step(20);
        // (built behind the lobby on the browser's own time: their faces come from workers)
        await new Promise((done) => setTimeout(done, 60));
        // (an archer whose head has come is finished at once: a piece a frame, the lab's paced clock took minutes)
        for (const key of [...WATCHMEN.map((_, i) => 'watchman ' + i), ...WORKERS]) {
          if (queued(key)) finishNow(key);
        }
      }
      if (animalsNow().length !== ANIMALS.length) {
        problems.push(`villagelife: built ${animalsNow().length} of ${ANIMALS.length} animals`);
      }
      if (stood() < TOWERS.length) {
        problems.push(`villagelife: the archers were never built (queued: ${queuedBehind().join('; ') || 'nothing'}; `
          + `stood: ${posts().map((node) => node.name).join(', ')})`);
      }
    }
    if (options.only.includes('farmTalk')) {
      holdHour(11);
      for (const id of WORKERS) {
        let time = 0;
        while (time < 150 && whereabouts(id, 11, time, false).chore !== 'fill') time += 0.05;
        farmStudy.seconds = time + 1.62;
        await lab.step(40);
        const o = villageObject(id)!, body = farmGuestBody(id)!;
        G.player.place(new Vec3(o.at[0] + 0.95, 0, o.at[1]), -Math.PI / 2);
        await lab.step(8);
        const face = () => body.joints.head.getWorldPosition(new Vec3()).add(new Vec3(0, 0.09, 0));
        const low = face().y;
        goUse(o);
        try {
          await lab.step(55);
          const at = face(), up = at.y - low;
          const toEye = G.camera.position.clone().sub(at);
          const forward = new Vec3(0, 0, 1).transformDirection(body.joints.head.matrixWorld);
          const facing = forward.setY(0).normalize().dot(toEye.setY(0).normalize());
          lines.push(id + ' looking toward the camera ' + facing.toFixed(2));
          if (facing < 0.65) problems.push(id + ' in profile after rising from the river');
          const ndc = at.project(G.camera);
          lines.push(id + ' rose ' + up.toFixed(2) + ' m, face at ' + [ndc.x, ndc.y].map(n => n.toFixed(2)));
          if (!talkOpen() || up < 0.12 || Math.abs(ndc.x) > 0.8 || ndc.y < -0.5 || ndc.y > 0.74) {
            problems.push(id + ' lost the face after filling a bucket');
          }
          moments.push(await lab.screen(id + ' from the water', []));
        } finally {
          closeTalk();
          await lab.step(8);
        }
      }
    }
    if (wants('farm') || wants('farmRoutes') || cottageFilm) {
      const door = houseDoor('gardener');
      for (const id of WORKERS) {
        let worst = 0, where = '', carried = 0;
        const { rise, supper, bed } = FARM[id];
        let departure = Infinity, crossing = Infinity, arrival = Infinity;
        // Read the live schedule. Holding the hour makes t a preview offset
        // into the chores, which would skip 110 seconds at the work gate.
        holdHour(null);
        for (const start of [rise, 11, 11.5, supper, bed]) {
          let previous: [number, number] | undefined;
          for (let k = 0; k < 1200; k++) {
            const visit = whereabouts(id, start + k / 14400, k / 4, false);
            if (visit.place !== 'outside') {
              previous = undefined;
              continue;
            }
            if (previous && Math.hypot(visit.at[0] - previous[0], visit.at[1] - previous[1]) > 0.66)
              problems.push(id + ' jumped on route ' + start + ' at ' + k / 4);
            previous = visit.at;
            if (landHeight(...visit.at) < RIVER.water && deckAt(...visit.at) === null)
              throw new Error(id + ' waded at ' + visit.at);
            // The first and last visible steps must reach the same door. Both workers cross the bridge at dawn.
            if (start === rise && k === 0) departure = Math.hypot(visit.at[0] - door.x, visit.at[1] - door.z);
            if (start === rise) crossing = Math.min(crossing, Math.hypot(visit.at[0] - FOOTBRIDGE.x,
              visit.at[1] - FOOTBRIDGE.z));
            if (start === bed) arrival = Math.hypot(visit.at[0] - door.x, visit.at[1] - door.z);
            if (visit.chore === 'carry') carried++;
            const [a, b] = options.canary && k === 0 ? [GARDEN.x - 3.7, GARDEN.z - 1.55] : visit.at;
            // The closed player collider covers the sill even with the leaf swung open.
            if (visit.door?.open && !(options.canary && k === 0)) continue;
            const pushed = new Vec3(a, 0, b);
            resolveWorld(pushed, 0.25);
            const d = Math.hypot(pushed.x - a, pushed.z - b);
            if (d > worst) {
              worst = d;
              where = [start, k / 4, a, b].map(n => n.toFixed(2)).join(' ');
            }
          }
        }
        lines.push(id + ' carrying ' + carried / 4 + 's, worst push ' + worst.toFixed(3) + 'm at ' + where);
        lines.push(id + ' doorstep at dawn ' + departure.toFixed(2) + 'm, after supper ' + arrival.toFixed(2) + 'm');
        if (departure > 1 || arrival > 1.1) problems.push(id + ' missed home');
        if (crossing > 0.25) problems.push(id + ' missed the footbridge');
        if (worst > 0.06) problems.push(id + ' into an obstacle at ' + where);
        if (id === 'marketGardener' && carried < 100) problems.push('no delivery');
        holdHour(options.hour);
        if (whereabouts(id, 20, 0, true).place !== 'tavern') problems.push(id + ' missed supper');
      }
    }
    if (options.only.includes('farmRoutes')) {
      // A cold page needs real time for the room worker, even if hundreds of simulated frames fit in a second.
      const rooms = ['gardener'] as const;
      const ready = readyEveryRoom(rooms);
      const door = villageObject('gardenerDoor')!;
      G.player.walkTo = null;
      G.player.place(new Vec3(door.stand[0], 0, door.stand[1]), houseDoor('gardener').facing + Math.PI);
      faceCamera(houseDoor('gardener').facing + Math.PI);
      settleCamera(G.player.pos);
      await lab.step(24);
      for (let i = 0; i < 600 && !everyRoomReady(rooms); i++) {
        await realWait(16);
        await lab.step(2);
      }
      if (!everyRoomReady(rooms)) throw new Error('farmRoutes: cottage worker did not finish');
      await ready;
      if (cottageFilm) return { text: lines.join('\n'), problems, moments: await cottageFilms(lab,
        options.things.includes('approach')) };
      problems.push(...await holdThroughDoor(lab, door, moments, 'gardener-door'));
      if (G.arena.room !== 'gardener') throw new Error('farmRoutes: wrong room');
      await lab.step(24);
      moments.push(await lab.screen('gardener-inside'));
      for (const id of WORKERS) {
        for (const [index, when] of [FARM[id].rise - 0.8 / 3600,
          FARM[id].bed + (76.8 - (id === 'marketGardener' ? 5.5 : 0)) / 3600].entries()) {
          // Catch a rig still assigned to the outdoor group between bed and door.
          for (const dt of [5.7, 4.4, 3.1, 1.8, 0.5]) {
            holdHour(when + (index ? dt : -dt) / 3600);
            await lab.step(3);
            const body = farmActor(id);
            if (!body?.visible || body.parent !== G.arena.shownGroup() || body.userData.chore !== 'walk')
              problems.push(id + ' missing on the way between door and bed at ' + dt);
          }
          holdHour(when);
          await lab.step(12);
          const actor = farmActor(id), door = G.arena.shownGroup().getObjectByName('cottage hinge gardener');
          if (!actor?.visible || actor.parent !== G.arena.shownGroup() || actor.userData.chore !== 'walk'
            || !door || Math.abs(door.rotation.y) < 0.4 || Math.abs(actor.position.x) > 0.4 || actor.position.z < 2.1)
            problems.push(id + ' missed the inside of the farmhouse door ' + index);
          if (!index) moments.push(seen(lab, id + '-leaving', new Vec3(-1.76, 1.92, -0.6),
            new Vec3(0, 1.06, 2.72)).moment);
        }
      }
      holdHour(11);
      await lab.step(4);
      await viewBy(lab, 'top');
      moments.push(await lab.screen('gardener-above'));
      const exit = villageObject('gardenerOut')!;
      G.player.place(new Vec3(exit.stand[0], 0, exit.stand[1]), 0);
      await lab.step(12);
      problems.push(...await holdThroughDoor(lab, exit, moments, null));
      if (G.arena.room !== null || Math.hypot(G.player.pos.x - door.stand[0], G.player.pos.z - door.stand[1]) > 0.3) {
        problems.push('farmRoutes: did not return to the farmhouse door');
      }
      await viewBy(lab, 'third');
    }
    if (wants('farm')) {
      G.player.place(new Vec3(-44, 0, -25), 0);
      holdHour(11);
      farmStudy.seconds = 1.5;
      await lab.step(24);
      for (const id of WORKERS) {
        farmStudy.seconds = 1.5;
        await lab.step(32);
        const root = farmActor(id);
        if (!root?.visible || !onFarm.has(id)) {
          problems.push(id + ' missing by day');
          continue;
        }
        const { eye, at } = farmCamera(id);
        const { moment, line } = seen(lab, id, eye, at);
        moments.push(moment);
        lines.push(line);
        for (const chore of ['fill', 'pour'] as const) {
          let time = 0;
          while (time < 150 && whereabouts(id, 11, time, false).chore !== chore) time += 0.05;
          if (time >= 150) {
            problems.push(id + ' missed ' + chore);
            continue;
          }
          farmStudy.seconds = time + 1.62;
          await lab.step(32);
          const cam = farmCamera(id);
          moments.push(seen(lab, id + '-' + chore, cam.eye, cam.at).moment);
          if (!root.getObjectByName('river bucket')?.visible) problems.push(id + ' lost the bucket');
          if (chore === 'fill') {
            if (id === 'marketGardener') {
              moments.push(seen(lab, 'garden-dip-side', root.localToWorld(new Vec3(2.35, 0.79, 0.54)),
                root.localToWorld(new Vec3(0, 0.51, 0.27))).moment);
              checkDip(lines, problems, !!options.canary);
            }
            const { x, z } = root.position, a = root.rotation.y;
            const deep = waterDeep(x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6);
            lines.push(id + ' scoop depth ' + deep.toFixed(2) + 'm, feet at ' + root.position.y.toFixed(2));
            {
              if (deep < 0.25 || waterDeep(x, z) || root.position.y < RIVER.water
                + 0.05) problems.push('wet water step');
              for (let k = -45; k <= 45; k++) {
                const visit = whereabouts(id, 11, time + 1.8 + k / 10, false);
                if (waterDeep(...visit.at)) {
                  problems.push('wet approach ' + visit.at);
                  break;
                }
              }
            }
          } else if (!root.getObjectByName('water falling')?.visible) problems.push(id + ' never poured');
          farmStudy.seconds = time + 3.25;
          await lab.step(3);
          if (!!root.getObjectByName('water level')?.visible !== (chore === 'fill')) problems.push(id
            + ' wrong water level after ' + chore);
        }
      }
      farmStudy.seconds = 1;
      if (options.only.includes('farm')) for (const id of WORKERS) {
        await lab.step(5);
        const o = villageObject(id)!;
        G.player.place(new Vec3(o.at[0] + 0.85, 0, o.at[1]), -Math.PI / 2);
        await lab.step(3);
        goUse(o);
        await lab.step(40);
        lines.push(id + ' talk ' + talkOpen());
        if (!talkOpen()) problems.push(id + ' missing conversation');
        closeTalk();
        await lab.step(12);
      }
      farmStudy.seconds = null;
      holdHour(FARM.stockman.rise + 0.6 / 3600);
      await lab.step(8);
      const farmDoor = houseDoor('gardener');
      moments.push(seen(lab, 'hob-at-home', new Vec3(farmDoor.x - 1, 2.1, farmDoor.z + 5),
        new Vec3(farmDoor.x + 0.5, 1.25, farmDoor.z)).moment);
      holdHour(11.5 + 16 / 3600);
      await lab.step(8);
      const box = farmCamera('marketGardener');
      moments.push(seen(lab, 'delivery', box.eye, box.at).moment);
      const houses = ['library', 'merchant', 'tavern'] as const;
      for (const hour of [0, 4, 11]) {
        holdHour(hour);
        await lab.step(3);
        const guards = TOWERS.filter(t => posts().some(post => post.name === 'archer ' + t.id
          && post.visible && post.children.some(mesh => mesh.visible))).map(t => t.id);
        lines.push(hour + 'h on duty ' + guards.join(', ') + ', workers outside ' + onFarm.size);
        if (onFarm.size !== (hour === 11 ? 2 : 0) || guards.length !== 4) problems.push('wrong shift at ' + hour);
        if (hour && houses.some(id => hostAsleep(id) !== (hour === 4))) problems.push('wrong door at ' + hour);
      }
      if (options.only.includes('farm')) {
        // A cold room builds on a worker. Yield browser time as well as advancing the game clock.
        for (const id of houses) await readyForVisit(lab, id);
        holdHour(4);
        for (const id of houses) {
          intoRoomNow(id);
          await lab.step(3);
          if (G.arena.room !== id || hostAsleep(id)) problems.push(id + ' did not wake');
          leaveRoom(true);
          if (hostAsleep(id)) problems.push(id + ' went straight back to sleep');
        }
        holdHour(11.5 + 106 / 3600);
        intoRoomNow('tavern');
        await lab.step(12);
        const courier = farmActor('marketGardener');
        if (!courier?.visible || courier.parent !== G.arena.shownGroup() || courier.userData.chore !== 'carry'
          || farmActor('stockman')?.visible) problems.push('wrong produce delivery inside the tavern');
        moments.push(seen(lab, 'delivery-inside', new Vec3(-0.74, 2.08, 2.2), new Vec3(2.34, 1.02, 0.58)).moment);
        holdHour(20);
        const { x, z } = TABLES.longTable;
        const spoken = new Set<string>();
        if (conversations.length !== 10
          || STORY_SECONDS !== 300) problems.push('supper needs ten five-minute conversations');
        for (const [i, story] of conversations.entries()) {
          const start = TO_BENCH + i * STORY_SECONDS;
          if (story.turns.length < 45 || story.turns.at(-1)?.end !== 300) problems.push('short story ' + story.title);
          for (const turn of story.turns) {
            if (spoken.has(turn.line)) problems.push('repeated line ' + turn.line);
            spoken.add(turn.line);
            const at = start + turn.start + turn.duration / 2;
            for (const id of WORKERS) {
              const v = supperAt(id, at, SUPPER_SECONDS);
              if (!v || v.line !== (turn.worker === id ? turn.line : '') || v.say * v.reach > 0)
                problems.push('wrong turn ' + story.title + ' at ' + at);
            }
          }
          for (const id of WORKERS) for (const at of story[id]) {
            const before = supperAt(id, start + at, SUPPER_SECONDS)!;
            const sip = supperAt(id, start + at + 2.8, SUPPER_SECONDS)!;
            const after = supperAt(id, start + at + 4.9, SUPPER_SECONDS)!;
            if (sip.say || sip.tip < 0.99 || after.fill >= before.fill || after.reach)
              problems.push(id + ' missed drink in ' + story.title);
          }
        }
        lines.push(conversations.length + ' five-minute stories, ' + spoken.size + ' distinct lines');
        const speech = new Set<string>();
        const first = conversations[0];
        for (const [when, name, eye, at] of [
          [10.97, 'hats', [0.41, 1.69, 2.94], [1.51, 1.43, HAT_Z]],
          [12.1, 'order', [1.26, 1.82, -2.55], [3.64, 1.29, -0.62]],
          [TO_BENCH + first.turns[2].start + 1.55, 'supper', [x, 1.66, 3.79], [x, 1, z]],
          [TO_BENCH + first.turns[3].start + 1.68, 'reply', [x, 1.49, -0.98], [x, 1, z]],
          [TO_BENCH + first.marketGardener[0] + 2.78, 'cider', [x + 0.73, 1.5, 2.33], [x - 0.65, 1.08, z]],
          [TO_BENCH + first.stockman[0] + 2.78, 'ale', [x - 0.7, 1.5, 0.31], [x + 0.66, 1.05, z]],
          [TO_BENCH + STORY_SECONDS + 1.25, 'second-story', [x, 1.59, 3.64], [x, 1.03, z]],
          [SUPPER_SECONDS - 2.9, 'coats', [1.6, 1.73, 1.36], [1.4, 1.24, 3.47]],
        ] as const) {
          farmStudy.seconds = when;
          await lab.step(22);
          moments.push(seen(lab, name, new Vec3(...eye), new Vec3(...at)).moment);
          for (const id of WORKERS) {
            const { root, hat, cup, joints } = farmGuestBody(id)!;
            const v = supperAt(id, when, SUPPER_SECONDS);
            if (root.visible !== !!v) problems.push(id + ' wrong room at ' + when);
            if (!v) continue;
            if (v.line) {
              if (tableTalk.line !== v.line || tableTalk.speaker !== joints.head) problems.push('silent guest ' + id);
              speech.add(v.line);
              lines.push(name + ' ' + id + ' says ' + tableTalk.line);
            }
            if (v.seat === 1) {
              const p = hat.getWorldPosition(new Vec3());
              if (Math.abs(p.x - pegX(id === 'marketGardener')) > 0.02
                || Math.abs(p.z - HAT_Z) > 0.02) problems.push(id + ' lost hat');
              const hips = joints.hips.getWorldPosition(new Vec3());
              if (Math.abs(hips.y - 0.56) > 0.042 || Math.abs(Math.abs(hips.x - x) - 0.74) > 0.02) problems.push(id
                + ' off bench');
              if (!cup.mug.visible) problems.push(id + ' no drink');
              if (v.lift > 0.99) {
                const grip = fistOn(cup.right, cup.grip, MUG.gripR);
                const rim = cup.mug.localToWorld(new Vec3(0, MUG.up, -MUG.rimR));
                const gap = rim.distanceTo(cup.mouth.getWorldPosition(new Vec3()));
                lines.push(id + ' drinking, rim ' + (gap * 1000).toFixed(1) + ' mm');
                if (grip.off > 0.002 || grip.curl < 0.34 || gap > 0.012) problems.push(id + ' lost grip');
              }
            }
          }
        }
        if (speech.size < 5) problems.push('missing conversation');
        farmStudy.seconds = SUPPER_SECONDS + 1;
        await lab.step(4);
        if (WORKERS.some(id => farmActor(id)?.visible) || tableTalk.line) problems.push('guests left behind');
        leaveRoom(true);
        await lab.step(5);
        if (WORKERS.some(id => !farmActor(id)?.visible
          || farmGuestBody(id)!.cup.mug.visible)) problems.push('missing walk home');
        farmStudy.seconds = SUPPER_SECONDS + 112;
        await lab.step(3);
        if (onFarm.size) problems.push('did not go home');
        farmStudy.seconds = null;
      }
      holdHour(options.hour);
    }
    if (wants('climb')) {
      for (const tower of TOWERS) {
        if (options.towers.length ? options.towers.includes(tower.id) : true) await climbed(lab, tower,
          options.canary, problems, lines, moments);
      }
    }
    if (wants('ladder')) {
      const views = (['third', 'first', 'top'] as const).filter((view) => !options.views.length
        || options.views.includes(view));
      for (const tower of TOWERS) {
        if (options.towers.length && !options.towers.includes(tower.id)) continue;
        const watched = await ladderWatched(lab, tower, views, options.canary);
        problems.push(...watched.problems);
        lines.push(...watched.lines);
        moments.push(...watched.moments);
      }
      await viewBy(lab, 'third');
    }
    if (wants('ladderViews')) {
      const watched = await ladderViews(lab, TOWERS.find(t => options.towers.includes(t.id)) ?? TOWERS[0]);
      problems.push(...watched.problems);
      lines.push(...watched.lines);
      moments.push(...watched.moments);
    }
    if (wants('hold')) {
      const views = (['third', 'first', 'top'] as const).filter((view) => !options.views.length
        || options.views.includes(view));
      const tower = TOWERS.find(({ id }) => options.towers.includes(id)) ?? TOWERS[0];
      const seenHeld = await ladderHeld(lab, tower, views, options.canary);
      problems.push(...seenHeld.problems);
      lines.push(...seenHeld.lines);
      moments.push(...seenHeld.moments);
      await viewBy(lab, 'third');
    }
    if (wants('far')) moments.push(...await archersFar(lab, options.canary, problems, lines));
    if (options.film && (options.only.includes('supper') || options.only.includes('benches'))) {
      await readyForVisit(lab, 'tavern');
      holdHour(20);
      intoRoomNow('tavern');
      moments.push(...await villageFilmed(lab, options.only.includes('benches') ? ['benches'] : ['supper']));
      leaveRoom(true);
      farmStudy.seconds = null;
      holdHour(options.hour);
    } else if (options.film && !options.only.includes('pets')) {
      moments.push(...await villageFilmed(lab, options.only.length ? options.only : options.things));
    }
    if (options.only.includes('banks')) {
      const { inRiver, riverLine } = await import('../../../src/world/villageLand');
      const { groundHeight } = await import('../../../src/world/arena');
      const { stairPace, QUICK } = await import('../../../src/entities/movement');
      const { streetStep } = await import('../../../src/entities/player');
      let slopes = 0, braked = 0;
      // Probe both slopes at each crossing where the true terrain by
      // itself would pass the stair detector's two successive rises.
      for (const [x, z] of riverLine) for (const dir of [-1, 1]) {
        const start = { x: x - 3.2 * dir, z }, test = { x: 4 * dir, z: 0 };
        stairPace(test, start, QUICK, groundHeight);
        if (Math.abs(test.x) >= 3.99) continue;
        slopes++;
        const goal = { x: 4 * dir, z: 0 };
        stairPace(goal, start, QUICK, streetStep);
        if (Math.abs(goal.x) < 3.99 && inRiver(x, z)) {
          if (++braked <= 4) lines.push('braked at ' + [x, z, dir]);
        }
      }
      lines.push(slopes + ' bank approaches formerly read as stairs, ' + braked + ' still braking');
      if (!slopes || braked) problems.push('Riverbank braking');
    }
    if (options.only.includes('ground')) {
      lines.push(...await openGround([[11, 8], [10, 7], [9, 6]]));
    }
    if (options.only.includes('views')) moments.push(...await viewsFrom(lab, options.towers));
    holdHour(options.hour);
    if (options.only.includes('sheet')) moments.push(...await propSheet(lab, options.things, problems));
    if (wants('weights')) lines.push(...weights(),
      ...farCopies().map((one) => `from afar: ${one.name}: ${one.whole} triangles whole, ${one.far} from afar`));
    for (const kind of KINDS) {
      if (wants(kind)) moments.push(...await beastsSeen(lab, kind, problems, lines, options.canary));
    }
    if (wants('shadows')) await shadowsSteady(lab, options.canary, problems, lines);
    if (wants('scuffle')) moments.push(...await scuffleSeen(lab, problems, lines, options.canary));
    if (options.only.includes('pets')) {
      const fetchOnly = options.things.includes('fetch');
      moments.push(...await petVisit(lab, options.canary, problems, lines, options.film, fetchOnly));
    }
    if (wants('animals')) await animals(lab, problems, lines, moments);
    if (wants('garden')) {
      problems.push(...gardenWalked());
      G.player.place(new Vec3(GARDEN.x + GATE.x, 0, GARDEN.z - GARDEN.halfZ - 1.6), 0);
      await lab.step(25);
      for (const { label, eye, at } of gardenViews()) {
        const { moment, line } = seen(lab, label, eye, at);
        moments.push(moment);
        lines.push(line);
      }
    }
    if (wants('props')) {
      const { ODDMENTS } = await import('../../../src/world/places/oddments');
      for (const [k, { name, x, z, turn }] of ODDMENTS.entries()) {
        G.player.place(new Vec3(x + Math.sin(turn) * 7, 0, z + Math.cos(turn) * 7), turn + Math.PI);
        await lab.step(25);
        if (!G.scene.getObjectByName(name)) problems.push(`villagelife: no room was found for the ${name}`);
        // (where it was stood: a tree in its way moves it aside)
        const { x: sx, z: sz } = standsAt(name, x, z);
        const shown = seen(lab, `${name} ${k}`, new Vec3(sx + Math.sin(turn + 0.55) * 4.6, 2.3, sz + Math.cos(turn
          + 0.55) * 4.6), new Vec3(sx, 0.7, sz));
        moments.push(shown.moment);
        lines.push(shown.line);
      }
    }
  } finally {
    farmStudy.seconds = null;
    holdHour(null);
  }
  if (options.canary) {
    // (the climb's own reading, or the ladder's: his body and his view turned right round off it, each hand off its
    // rung)
    const ladder = ['his body turns', 'the view through his eyes turns', 'cm off its rung'];
    const caught = options.only.includes('pets')
      ? problems.includes('Fear missing dog') && problems.includes('Fear missing cat')
        && problems.includes('Dog or hand stayed still') && problems.length === 3
      : options.only.includes('farm') || options.only.includes('farmRoutes')
      ? problems.some(line => line.includes('into an obstacle'))
        && (!options.only.includes('farm') || problems.some(line => line.startsWith('fill skirt clearance -')))
      : options.only.includes('shadows')
      ? KINDS.every((kind) => problems.some((line) => line.includes(`the ${kind}'s shadow comes and goes`)))
      : options.only.includes('scuffle')
      ? problems.some((line) => line.includes('into something'))
      : KINDS.some((kind) => options.only.includes(kind))
      ? !problems.some((line) => line.includes('went unseen'))
      : options.only.includes('far')
      ? problems.some((line) => line.includes('isn\'t drawn from'))
      : options.only.includes('hold')
      ? problems.some((line) => line.includes('nothing held'))
      : options.only.includes('ladder')
      ? ladder.every((fault) => problems.some((line) => line.includes(fault)))
      : problems.some((line) => line.includes('jumps'));
    return { text: [...lines, `canary: ${caught ? 'caught' : 'missed'}`].join('\n'), problems: caught ? []
      : ['villagelife: the canary was missed', ...problems], moments };
  }
  return { text: lines.join('\n'), problems, moments };
}
