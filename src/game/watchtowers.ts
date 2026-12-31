// The watchtowers in use (their plan data/watchtowers.ts, built in world/places/watchtowers.ts): the hero climbs a
// ladder hand over hand as the player holds the way (game/ladderWay.ts), onto its platform and back down it; and the archers on watch.
// Each post has its own archer. From the square each is a still copy (a few meshes, `stillCopySteps`), and on the
// tower the hero is up he himself stands in his copy's place, breathing, and turns to the hero. A posed hero is over a
// millisecond of a frame, for a figure 6 m overhead.
import { coarsened } from '../entities/models/coarse';
import { wearLivery } from '../entities/models/watchLivery';
import { WATCH_FACES } from '../data/watchTalk';
import { atPost } from '../data/farmLife';
import { hourNow } from './clock';
import { Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { CLASSES } from '../data/classes';
import { aboard, inTower, ladderAt, manned, fromTower, POST, taken, TOWER, TOWERS, WATCH_LAMP, type Tower, type TowerId } from '../data/watchtowers';
import type { HeroColourId } from '../data/heroColours';
import type { HeroLook } from '../data/heroLooks';
import { flash, release, type LightSlot } from '../fx/lights';
import { makeItem } from '../loot/items';
import { Player } from '../entities/player';
import { bodyAt, CLIMB, CLIMB_LONG, climbOver, OnBack, type Climbing } from '../entities/ladderClimb';
import { cameraYaw, holdEyesBy, viewMode, viewPitch, type FreeLook } from '../core/renderer';
import { sameStill, stillCopySteps } from '../entities/models/stillAsOne';
import { groundHeight } from '../world/ground';
import { watchPosts } from '../world/places/watchtowers';
import { input, wasPressed } from '../core/input';
import { dialogOpen } from '../ui/dialogs';
import { clickTaken } from './keyTakers';
import { APART, goOn, roomFor, type Way } from './ladderWay';
import { goTo } from './village';
import { buildLater, queued, wantedSoon, type BuildStep } from './behind';
import { lookHead } from './looks';
import { heroesAhead } from '../entities/models/person/puttingOn';
import { villageUse } from './villageUses';

// --- the ladder -----------------------------------------------------------------------------------------------------

/** how fast his body and his view turn onto the ladder (rad/s at the least; a half turn in `TURN.most` s) */
const TURN = { most: 0.8 };
/** how far round he may look on the ladder through his own eyes (rad: to each side, up, down), eased into each: his
 *  body stays square to it (from Kenneth: "should not be able to turn body fully and go down on nothing, should be
 *  more locked in terms of camera control when in first person") */
const LADDER_LOOK: FreeLook = { side: 1.05, up: 0.9, down: 1.15, past: 1.5, rest: Infinity, back: 2 };
/** the look's own pitch on the way up and down (rad, down positive), and how far ahead of his neck his eyes are (m) */
const LOOKS_TO = { up: -0.12, down: 0.3 }, EYES = { high: 0.9, ahead: 0.02 };
/** how quickly his look turns up or down the ladder as he does (1/s) */
const GAZES = 5;
const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const wrapped = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** A climb under way: `way` where he is on the ladder and how fast he goes, `age` seconds since he took hold, `from` where
 *  and how he and his view stood then, `turning` how long he takes to face the ladder, `lead` how long he walks to its
 *  head before he starts down, `gaze` how far he looks down it (0 up). `order`: the way he goes by himself, sent by a
 *  click or from the map, till a key or the stick takes over; `then` once an order has him at the foot. */
interface Climb {
  tower: Tower; way: Way; age: number; from: Vec3; facing: number; view: { yaw: number; pitch: number };
  turning: number; lead: number; gaze: number; order: 0 | 1 | -1; then: (() => void) | null;
}
let climb: Climb | null = null;
interface Waiting { tower: Tower; down: boolean; then: Climb['then']; from: Vec3 }
let waiting: Waiting | null = null;
export function cancelLadderWait(): void { waiting = null; }

/** Whether the hero is on a ladder (a harness reads it too). */
export const climbing = (): boolean => !!climb;
/** Where the hero is on whose ladder, and how fast he goes, or null (a harness). */
export const climbNow = (): Climbing & { v: number } | null =>
  (climb ? { tower: climb.tower, t: climb.way.t, v: climb.way.v } : null);
/** For a harness's canaries: his body turned by the view as he climbs; the partners' ladders unheard; the climb going on
 *  by itself whatever is held, as before. */
export const ladderPlant = { viewTurnsBody: false, partnersUnheard: false, goesByItself: false };

/** `tower`'s ladder taken hold of, at its foot or (`down`) its head; `order`: climbed by himself to its other end. */
function begin(tower: Tower, down: boolean, order: boolean, then: (() => void) | null = null): void {
  const p = G.player;
  if (climb || !p.active) return;
  if (p.dash || (down ? taken.head : taken.foot).has(tower.id)) {
    if (order) {
      p.walkTo = null;
      waiting = { tower, down, then, from: p.pos.clone() };
    }
    return;
  }
  waiting = null;
  const view = { yaw: cameraYaw() + Math.PI, pitch: viewPitch() }, faces = tower.turn + Math.PI;
  const round = Math.max(Math.abs(wrapped(faces - p.facing)), viewMode() === 'first' ? Math.abs(wrapped(faces - view.yaw)) : 0);
  const turning = Math.max(0.3, TURN.most * (round / Math.PI)), dir = down ? -1 : 1;
  // Give a long approach across the deck time of its own, even when already facing the rails.
  const head = bodyAt(CLIMB_LONG), [hx, hz] = fromTower(tower, [head.x, head.z]);
  const lead = down ? Math.max(turning, 0.42, Math.hypot(hx - p.pos.x, hz - p.pos.z) / 1.65) : 0;
  climb = {
    tower, way: { t: down ? CLIMB_LONG : 0, v: dir, dir }, age: 0, from: p.pos.clone(), facing: p.facing, view, turning,
    lead, gaze: down ? 1 : 0, order: order ? dir : 0, then,
  };
  p.walkTo = null;
  p.inScene = true;
  (p.onBack ??= new OnBack()).sling(p.model);
  // (his archer up there is wanted as he arrives)
  const keeper = WATCHMEN.findIndex((who) => who.keeps.includes(tower.id));
  if (!down && queued(`watchman ${keeper}`)) wantedSoon(`watchman ${keeper}`);
}

/** The hero let go where he is: at the climb's end, or as something else takes him (a run begun, a room gone into). */
function letGo(): void {
  const p = G.player;
  climb = null;
  p.ladder = null;
  p.inScene = false;
  p.onBack?.drop();
}

/** the least of the touch stick's travel up or down that climbs */
const STICK = 0.25;
/** The way the player asks for on the ladder now: the walking keys' or the stick's up and down, else the order he's on. */
function askedFor(c: Climb): number {
  if (ladderPlant.goesByItself) return c.way.dir;
  if (G.menuOpen || dialogOpen()) return 0;
  const { keys } = G.player, held = (...ks: string[]): number => (ks.some((k) => keys.down(k)) ? 1 : 0);
  let asked = held('w', 'arrowup') - held('s', 'arrowdown');
  if (!asked && Math.abs(keys.stick.y) > STICK) asked = -Math.sign(keys.stick.y) * Math.min(1, 0.4 + Math.abs(keys.stick.y) * 0.6);
  if (asked) { c.order = 0; c.then = null; return asked; }
  clickedTo(c);
  return c.order;
}

/** From above, a left click sends him on: on the tower up it, anywhere else down it and on to there. */
function clickedTo(c: Climb): void {
  if (viewMode() !== 'top' || input.touchMode || !wasPressed('mouse0') || input.mouse.overUI || clickTaken()) return;
  const { x, z } = input.ground, floor = input.groundFloor, [ox, oz] = inTower(c.tower, x, z);
  const onIt = Math.max(Math.abs(ox), Math.abs(oz)) < TOWER.half + 0.3;
  c.order = onIt ? 1 : -1;
  c.then = onIt ? null : () => goTo(x, z, floor);
}

function climbOn(dt: number): void {
  const p = G.player;
  if (!climb) return;
  if (G.mode !== 'menu' || G.arena.room || !p.alive || (climb.age > 0 && p.pos.distanceTo(climb.from) > 6)) { letGo(); return; }
  const c = climb, { tower, way, from, lead } = c;
  // Two players may grab the same end before either report arrives. The lower party slot goes first.
  const down = lead > 0, progress = (t: number): number => down ? CLIMB_LONG - t : t;
  if (progress(way.t) < CLIMB.over && G.players.some((other) => {
    const on = partners.get(other);
    return other.active && other.slot < p.slot && other.ladder && on?.tower === tower && progress(on.t) < CLIMB.over;
  })) {
    letGo();
    p.place(from, c.facing);
    p.seizedUntil = -1;
    if (c.order) waiting = { tower, down, then: c.then, from };
    return;
  }
  c.age += dt;
  const on = partnersOn(tower), asked = askedFor(c);
  const ended = c.age > lead ? goOn(way, asked, Math.min(dt, c.age - lead), (dir) => roomFor(way.t, dir, on)) : null;
  c.gaze += ((way.dir < 0 ? 1 : 0) - c.gaze) * (1 - Math.exp(-GAZES * dt));
  const at = bodyAt(way.t), [x, z] = fromTower(tower, [at.x, at.z]);
  // (from wherever he stood onto the ladder's way, over its first part: the climb down starts by walking to its head)
  const join = smooth(c.age / (lead || CLIMB.on)), faces = tower.turn + Math.PI;
  // Shift weight onto the planted foot as he turns to back over the lip.
  const shift = lead ? 0.055 * Math.sin(join * Math.PI * 2) : 0;
  p.pos.set(from.x + (x - from.x) * join + Math.cos(faces) * shift, 0, from.z + (z - from.z) * join - Math.sin(faces) * shift);
  p.vel.set(0, 0, 0);
  p.facing = c.facing + wrapped(faces - c.facing) * smooth(c.age / c.turning);
  if (ladderPlant.viewTurnsBody && viewMode() === 'first') p.facing = cameraYaw() + Math.PI;
  p.ladder = { y: at.y, over: climbOver(p.model, { tower, t: way.t }, c.gaze) };
  p.seizedUntil = G.time + 0.25;
  if (!ended) return;
  letGo();
  p.seizedUntil = -1;
  p.place(p.pos, faces);
  aboard.tower = ended === 'head' ? tower.id : null;
  if (ended === 'foot') c.then?.();
}

/** Where the ladder's prompt stands: before him on its rungs while he holds still on it, the player's own; else null. */
export function heldStill(): { x: number; y: number; z: number } | null {
  if (!climb || climb.way.v || climb.age < climb.lead + CLIMB.on) return null;
  const y = bodyAt(climb.way.t).y + 1.15, [x, z] = fromTower(climb.tower, [0, ladderAt(y)]);
  return { x, y, z };
}

/** Through his own eyes the view is his head's on the ladder, turned onto it as his body is. */
holdEyesBy((at, look) => {
  const p = G.player;
  if (!climb || ladderPlant.viewTurnsBody) return false;
  const { view, tower, gaze } = climb, k = smooth(climb.age / climb.turning), way = tower.turn + Math.PI;
  const looks = LOOKS_TO.up + (LOOKS_TO.down - LOOKS_TO.up) * smooth(gaze);
  const yaw = view.yaw + wrapped(way - view.yaw) * k, pitch = view.pitch + (looks - view.pitch) * k;
  at.set(p.pos.x + Math.sin(p.facing) * EYES.ahead, p.obj.position.y + p.model.height * EYES.high, p.pos.z + Math.cos(p.facing) * EYES.ahead);
  look.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return true;
}, LADDER_LOOK);

// --- a partner's climb, from what his own game says of it ------------------------------------------------------------

/** how quickly a partner's copy is brought onto what his game last said (1/s), and what's too far off to be eased (s) */
const FOLLOWS = 6, JUMPS = 1.2;
const partners = new WeakMap<Player, { tower: Tower; t: number; gaze: number }>();
/** What the hero's game says of his climb: the tower's place in the list from 1, how far up its way he is (s) and how
 *  fast he goes (`Way`); none: he's on no ladder. */
export function climbSaid(): { ld: [number, number, number] } | Record<string, never> {
  if (!climb) return {};
  const { t, v } = climb.way, r2 = (n: number): number => Math.round(n * 100) / 100;
  return { ld: [TOWERS.indexOf(climb.tower) + 1, r2(t), climb.age < climb.lead ? 0 : r2(v)] };
}
/** Partner `p` put on the ladder his game says (`said`, `climbSaid`'s), `dt` s on, or off it. */
export function partnerClimbs(p: Player, said: unknown, dt: number): void {
  const told = Array.isArray(said) && !ladderPlant.partnersUnheard ? said as unknown[] : [];
  const [which, t, v] = told.map((one) => (typeof one === 'number' && Number.isFinite(one) ? one : NaN));
  const tower = TOWERS[which - 1];
  if (!tower || Number.isNaN(t) || !p.model.joints) {
    if (p.ladder) { p.ladder = null; p.onBack?.drop(); }
    partners.delete(p);
    return;
  }
  const speed = Math.min(1, Math.max(-1, v || 0)), held = Math.min(CLIMB_LONG, Math.max(0, t));
  let now = partners.get(p);
  if (!now || now.tower !== tower || Math.abs(now.t - held) > JUMPS) {
    partners.set(p, now = { tower, t: held, gaze: speed < 0 ? 1 : 0 });
    if (!p.ladder) (p.onBack ??= new OnBack()).sling(p.model);
  }
  // (on at the speed he goes between two reports, and onto what the last said: stopped, he stops where his own does)
  const between = held > 0 && held < CLIMB_LONG ? dt * speed : 0;
  now.t += between + (held - now.t - between) * (1 - Math.exp(-FOLLOWS * dt));
  if (speed) now.gaze += ((speed < 0 ? 1 : 0) - now.gaze) * (1 - Math.exp(-GAZES * dt));
  p.ladder = { y: bodyAt(now.t).y, over: climbOver(p.model, { tower, t: now.t }, now.gaze) };
}

/** How far up `tower`'s ladder each partner on it is (s). */
function partnersOn(tower: Tower): number[] {
  return G.players.flatMap((p) => {
    const on = !p.local && p.active && p.ladder ? partners.get(p) : undefined;
    return on?.tower === tower ? [on.t] : [];
  });
}

/** The ladders a partner is at the foot or the head of, told to what's used there. */
function tellTaken(): void {
  const at = (near: (y: number) => boolean): Set<TowerId> =>
    new Set(TOWERS.filter((tower) => partnersOn(tower).some((t) => near(bodyAt(t).y))).map(({ id }) => id));
  taken.foot = at((y) => y < APART);
  taken.head = at((y) => y > TOWER.top - APART);
}

/** Walk on to the destination only after reaching the ground. */
export function downFirst(then: Climb['then']): void {
  const tower = TOWERS.find((one) => one.id === aboard.tower);
  if (tower) begin(tower, true, true, then);
}

function retryLadder(): void {
  if (!waiting) return;
  const { tower, down, then, from } = waiting, p = G.player, { keys } = p;
  const moved = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some((k) => keys.down(k))
    || Math.hypot(keys.stick.x, keys.stick.y) > STICK;
  if (moved || !p.active || p.inScene || p.walkTo || G.mode !== 'menu' || G.arena.room || dialogOpen()
    || aboard.tower !== (down ? tower.id : null) || p.pos.distanceTo(from) > 0.5) {
    waiting = null;
    return;
  }
  if (!G.menuOpen && !p.seized && !p.dash && !(down ? taken.head : taken.foot).has(tower.id)) begin(tower, down, true, then);
}

villageUse('ladder', {
  use(o) {
    const tower = TOWERS.find((one) => o.id.startsWith(one.id));
    // (E and the touch Use button take hold, and he climbs as the way is held; a click sends him all the way)
    if (tower) begin(tower, aboard.tower === tower.id, !input.touchMode && !wasPressed('e'));
  },
  shows: () => false,
});

// --- the archers ----------------------------------------------------------------------------------------------------

/** An archer built: his look, his coat, and the towers he keeps. */
interface Watchman { look: HeroLook; colour: HeroColourId; keeps: readonly TowerId[] }
export const WATCHMEN: readonly Watchman[] = TOWERS.map(({ id }) => ({
  look: WATCH_FACES[id], colour: 'white', keeps: [id],
}));
/** him built, and his still copy at each tower he keeps */
interface Posted { player: Player; copies: Map<TowerId, Node>; look: number; pitch: number }
const posted: Posted[] = [];
/** the archers who stand live now, and where: the hero's own first */
const live: { by: Posted; tower: Tower }[] = [];
/** how far from the camera an archer turns to a partner on his tower (m): further, he's his copy */
const WATCHED = 45;

/** how far a figure is drawn at the least of his detail (m), and the poses he settles in before he's copied */
const FAR = 40, SETTLE = 12;
/** what an archer's copies are gathered to (m, `coarsened`), the least of his parts drawn in each (m across: a buckle is a
 *  draw as much as his coat is), and how far from the camera each gives way to the next (m). The last is drawn from
 *  anywhere: none drawn past 32 m, he was gone from towers in full view (Victor's review of #1693: "archers on towers
 *  disappear when far"). Whole, each was 130 thousand triangles. */
const LEVELS = [{ cell: 0.018, part: 0, to: 13 }, { cell: 0.05, part: 0.24, to: 32 }, { cell: 0.11, part: 0.3, to: Infinity }];
/** For a harness's canary: the archers gone past so many metres, as before. */
export const archerPlant = { gonePast: Infinity };

/** the way he looks as he keeps watch (rad from the tower's own way): along the palisade, a little out over it. By the rail
 *  on the village's side, where he's seen from the ground: at the far one the near rail hid him to his hat */
const LOOKS = -Math.PI / 2 - 0.35;

/** `p` stood at `tower`'s post, looking out over the palisade. */
function post(p: Player, tower: Tower): void {
  const [x, z] = fromTower(tower, POST);
  p.spawn.set(x, 0, z);
  p.place(p.spawn, tower.turn + LOOKS);
  // (one who isn't the player's own goes to where the network has him: here, to his post, or he walks off to the square)
  Object.assign(p.remote, { x, z, f: p.facing });
}

function* watchmanSteps(who: Watchman): Generator<BuildStep, Posted, undefined> {
  const cls = CLASSES.ranger, item = (slot: 'weapon' | 'chest' | 'head', base: string) =>
    // A rolled prefix would choose a different trailcoat texture on each client.
    ({ ...makeItem({ slot, base, cls }), name: base });
  const player = yield* Player.inSteps('ranger', {
    weapon: item('weapon', 'Longbow'), chest: item('chest', 'Trailcoat'), head: item('head', 'Scout Cap'),
  }, false, who.look);
  G.scene.remove(player.obj);
  player.setColour(who.colour);
  // (the watch's own uniform over it, on him and so on his copies)
  wearLivery(player.model, who.keeps[0]);
  // The distant copy freezes the meshes on this frame. Never freeze a headless archer.
  const ready = player.headReady();
  while (!player.hasHead) yield ready;
  yield;
  const towers = who.keeps.map((id) => TOWERS.find((one) => one.id === id)!);
  player.reset();
  post(player, towers[0]);
  for (let step = 0; step < SETTLE; step++) {
    yield;
    player.update(step ? 0.1 : 1);
  }
  player.farDetail.update(FAR);
  player.heroAsOne.pause();
  yield;
  const still = yield* stillCopySteps(player.obj);
  player.heroAsOne.resume();
  const levels: Mesh[][] = [];
  // Each more distant figure can start from the preceding one. A part too
  // small to keep there is also too small for every coarser level.
  for (const { cell, part } of LEVELS) {
    const level: Mesh[] = [];
    for (const mesh of levels.at(-1) ?? still) {
      yield;
      const coarse = coarsened(mesh.geometry, cell);
      if (!coarse || coarse.boundingSphere!.radius * 2 < part) continue;
      const one = sameStill(mesh);
      one.geometry = coarse;
      level.push(one);
    }
    levels.push(level);
  }
  for (const mesh of still) mesh.geometry.dispose();
  const copies = new Map<TowerId, Node>();
  for (const [k, tower] of towers.entries()) {
    const node = new Node();
    node.name = `archer ${tower.id}`;
    const [x, z] = fromTower(tower, POST);
    node.position.set(x, TOWER.top, z);
    // (laid in his own frame, turned as the first tower's archer stands)
    node.rotation.y = tower.turn - towers[0].turn;
    for (const level of levels) {
      const figure = new Node();
      for (const mesh of level) figure.add(k ? sameStill(mesh) : mesh);
      node.add(figure);
    }
    copies.set(tower.id, node);
  }
  return { player, copies, look: 0, pitch: 0 };
}

let asked = false;
/** The archers queued to be built behind the lobby, once: their faces made by the workers first. */
export function queueWatchmen(): void {
  if (asked) return;
  asked = true;
  for (const [k, who] of WATCHMEN.entries()) {
    heroesAhead([lookHead('ranger', who.look)]);
    buildLater(`watchman ${k}`, watchmanSteps(who), (built) => {
      posted.push(built);
      for (const copy of built.copies.values()) watchPosts.node?.add(copy);
    });
  }
}

/** How many of the archers stand at their posts. */
export const watchmenPosted = (): number => posted.length;

/** The archers let go, to be queued afresh (a harness's: `lab village --only folkInTime`). */
export function forgetWatchmen(): void {
  for (const { copies } of posted) for (const copy of copies.values()) copy.removeFromParent();
  posted.length = 0;
  asked = false;
}

/** The towers whose archers stand live: the hero's own, and a partner's in view of it. */
function wantedLive(): { tower: Tower; heroes: Player[] }[] {
  const own = aboard.tower ?? climb?.tower.id ?? null, out: { tower: Tower; heroes: Player[] }[] = [];
  for (const tower of TOWERS) {
    const heroes = G.players.filter((p) => p.alive && !p.away && (p.local ? aboard.tower === tower.id : !p.ladder && groundHeight(p.pos.x, p.pos.z) > TOWER.top - 0.5 && Math.hypot(p.pos.x - tower.x, p.pos.z - tower.z) < TOWER.half * 1.5));
    if (tower.id === own) out.unshift({ tower, heroes });
    else if (heroes.length && Math.hypot(tower.x - G.camera.position.x, tower.z - G.camera.position.z) < WATCHED) out.push({ tower, heroes });
  }
  return out;
}

/** The archer on a hero's tower himself while he's up it, turned to him; his copy back as he leaves. The hero's own is first. */
function liveArcher(dt: number): void {
  const hour = hourNow();
  const own = aboard.tower ?? climb?.tower.id ?? null, wanted = G.mode === 'menu' && !G.arena.room ? wantedLive() : [];
  const kept = wanted.flatMap(({ tower, heroes }) => {
    // Finish a visit before handing over the watch.
    if (!atPost(tower.id, hour) && !live.some((one) => one.tower === tower)) return [];
    const by = posted.find((one) => one.copies.has(tower.id));
    // (not built yet: nobody is there to talk to, `manned`)
    return by ? [{ by, tower, heroes }] : [];
  }).filter((one, k, all) => all.findIndex((other) => other.by === one.by) === k);
  for (let k = live.length - 1; k >= 0; k--) {
    const { by, tower } = live[k];
    if (kept.some((one) => one.tower === tower)) continue;
    G.scene.remove(by.player.obj);
    by.copies.get(tower.id)!.visible = atPost(tower.id, hour);
    live.splice(k, 1);
  }
  manned.tower = null;
  for (const { by, tower, heroes } of kept) {
    if (!live.some((one) => one.tower === tower)) {
      live.push({ by, tower });
      post(by.player, tower);
      by.look = by.pitch = 0;
      G.scene.add(by.player.obj);
      by.copies.get(tower.id)!.visible = false;
    }
    if (tower.id === own) manned.tower = tower.id;
    // (to the nearest hero up there, the same one on every screen, by the nearer way round and no quicker than a man
    // shifts his feet)
    const { player } = by, away = (p: Player): number => Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z);
    const hero = heroes.length ? heroes.reduce((a, b) => (away(b) < away(a) ? b : a)) : null;
    const toward = hero ? Math.atan2(hero.pos.x - player.pos.x, hero.pos.z - player.pos.z) : tower.turn + LOOKS;
    player.remote.f = player.facing + Math.max(-dt * 2, Math.min(dt * 2, wrapped(toward - player.facing)));
    player.facing = player.remote.f;
    player.farDetail.update(G.camera.position.distanceTo(player.obj.position));
    player.update(dt);
    // Pick up the visitor with the head while the feet finish turning.
    // Keep distant copies batched and leave the bow grip to the ranger.
    const j = player.model.joints;
    if (j) {
      const lead = Math.max(-0.65, Math.min(0.65, wrapped(toward - player.facing)));
      by.look += (lead - by.look) * (1 - Math.exp(-dt * 11));
      by.pitch += ((hero ? 0.025 : 0.152) - by.pitch) * (1 - Math.exp(-dt * 6));
      j.neck.rotation.y = by.look * 0.38;
      j.head.rotation.y = by.look * 0.62;
      j.head.rotation.x = by.pitch;
    }
  }
}

/** The lantern's light on the platform the hero is up, a pooled one held while he's there by night (fx/lights.ts). */
let lamp: LightSlot | null = null;
function lightPlatform(night: number): void {
  const id = aboard.tower ?? climb?.tower.id, tower = TOWERS.find((one) => one.id === id);
  if (!tower || night < 0.05) {
    if (lamp) { lamp.hold = 0; release(lamp); }
    lamp = null;
    return;
  }
  const [x, z] = fromTower(tower, [WATCH_LAMP.x, WATCH_LAMP.z]);
  lamp ??= flash({ color: WATCH_LAMP.color, intensity: 0, distance: WATCH_LAMP.reach, life: 1, hold: Infinity });
  lamp.light.position.set(x, WATCH_LAMP.y - 0.15, z);
  lamp.peak = WATCH_LAMP.strength * night;
}

/** Each archer's copies shown as the camera is now: one of them wherever it stands, none where he's there himself. */
export function showArchers(): void {
  const hour = hourNow();
  for (const { copies } of posted) {
    for (const [id, copy] of copies) {
      const far = copy.position.distanceTo(G.camera.position);
      copy.visible = atPost(id, hour) && !live.some(({ tower }) => tower.id === id) && far < archerPlant.gonePast;
      const shown = LEVELS.findIndex(({ to }) => far < to);
      copy.children.forEach((figure, k) => { figure.visible = k === shown; });
    }
  }
}

/** The towers' frame: the climb on, the archer beside him, the lantern over him. */
export function updateWatchtowers(dt: number): void {
  tellTaken();
  retryLadder();
  climbOn(dt);
  lightPlatform(G.mode === 'menu' && !G.arena.room ? G.arena.village.night : 0);
  showArchers();
  // (off the platform any other way: a run, a room, the hall of heroes)
  if (aboard.tower && !climb && (G.mode !== 'menu' || G.arena.room || groundHeight(G.player.pos.x, G.player.pos.z) < TOWER.top - 0.5)) aboard.tower = null;
  liveArcher(dt);
}

/** The archer standing live beside the hero, if one is (a harness's: `lab villagelife`). */
export const watchmanNow = (): Player | null => live[0]?.by.player ?? null;
