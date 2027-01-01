// A quiet invitation, a little menu, then either an arm's length visit or a throw on clear ground.
// The outdoor leader steers the actual animal, including when a visitor is playing with it.
import { G } from '../state';
import { LitMaterial, Mesh, Vec3 } from '../engine/api';
import { sphere } from '../engine/api/shapes/index';
import { ThrowControl, makeBall, mark, RADIUS } from './fetchToy';
import { input, isDown, spendPress, wasPressed } from '../core/input';
import { cameraStaged, faceCamera, stagedOn, viewMode } from '../core/renderer';
import { reducedMotion } from '../core/reducedMotion';
import { SceneCamera } from './sceneCamera';
import { offerUseWhen, takeKeyWhen } from './keyTakers';
import { footing } from '../world/footing';
import { petPrompt, type PetChoice } from '../ui/petPrompt';
import { befriend, familiar, petId, shareTrust, wary } from './petTrust';
import { onMessages } from '../net/messages';
import { heroesOutdoors, leadsVillage, tellOutdoors, villageClock } from '../net/villageLink';
import type { Player } from '../entities/player';
import type { Roaming } from './villageAnimals';

type Point = [number, number];
type Activity = 'menu' | 'walk' | 'pet' | 'treat' | FetchStage;
interface Visit {
  a: Roaming;
  hero: Player;
  stage: Activity;
  start: number;
  yaw: number;
  contact: Point;
  landing: Point | null;
  camera: SceneCamera;
  back: number;
  saved: boolean;
  feeding?: boolean;
  control?: ThrowControl;
  heel?: Point;
  goal?: Point;
  face?: number;
  launch?: number[];
}
interface Paths {
  open(x: number, z: number, tx: number, tz: number, r: number): boolean;
  walk(a: Roaming, goal: Point, run: boolean): void;
  wait(a: Roaming, hero: Player, face?: number): void;
  release(a: Roaming): void;
}
let paths: Paths;
let invitation: Roaming | null = null;
let visit: Visit | null = null;
let after = 0;
const treats = new WeakMap<Player, Mesh>();
const remote = new Map<Player, { a: Roaming; pose: Player['scenePose'] }>();

const dist = (a: Roaming, p: Player): number => Math.hypot(a.x - p.pos.x, a.z - p.pos.z);
const angle = (a: Roaming, p: Player): number => Math.atan2(a.x - p.pos.x, a.z - p.pos.z);
const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
const turn = (to: number): number => Math.atan2(Math.sin(to), Math.cos(to));

function spot(p: Player, yaw: number, r: number): Point {
  return [p.pos.x + Math.sin(yaw) * r, p.pos.z + Math.cos(yaw) * r];
}

function beside(p: Player, a: Roaming): Point {
  return spot(p, angle(a, p), a.animal.kind === 'dog' ? 1.02 : 0.715);
}

function throwTo(a: Roaming, p: Player): Point | null {
  if (a.animal.kind !== 'dog') return null;
  const yaw = angle(a, p);
  for (const length of [5.4, 4, 3.2]) for (const bend of [0.28, -0.28, 0.65, -0.65, 1, -1]) {
    const end = spot(p, yaw + bend, length);
    if (paths.open(p.pos.x, p.pos.z, ...end, 0.15) && paths.open(a.x, a.z, ...end, a.habits.body)
        && Math.abs(footing(...end) - p.pos.y) < 0.4) return end;
  }
  return null;
}

type Contact = 'pet' | 'treat';
interface Request { id: string; goal: Point | null; run: boolean; until: number; fetch?: Fetch; action?: Contact; began?: number }
const visiting = new WeakMap<Player, Request>();
let again = 0;
onMessages(['petVisit'], ({ pet, x, z, run, action, began, fetch }, _, by) => {
  if (!by || !heroesOutdoors().includes(by)) return;
  if (!pet) { visiting.delete(by); return; }
  if (typeof pet !== 'string' || !['dog', 'cat-0', 'cat-1'].includes(pet)) return;
  let goal: Point | null = null;
  if (x !== null) {
    if (typeof x !== 'number' || typeof z !== 'number' || !(Math.hypot(x - by.pos.x, z - by.pos.z) <= 5.6)) return;
    goal = [x, z];
  }
  const request: Request = { id: pet, goal, run: run === true, until: G.time + 1.5 };
  if ((action === 'pet' || action === 'treat') && typeof began === 'number' && Number.isFinite(began)) {
    request.action = action;
    request.began = began;
  }
  if (pet === 'dog') request.fetch = readFetch(fetch, by);
  visiting.set(by, request);
});

function ask(v: Visit): void {
  const fetch = snapshot(v);
  const goal = v.stage === 'aim' ? v.heel ?? null
    : v.stage === 'chase' ? v.goal! : v.stage === 'return' || v.stage === 'walk' ? v.contact : null;
  const run = v.stage === 'chase' || v.stage === 'pickup' || v.stage === 'return';
  const id = petId(v.a.animal);
  visiting.set(v.hero, { id, goal, run, fetch, until: G.time + 1.5 });
  const touch = v.stage === 'pet' || v.stage === 'treat';
  tellOutdoors({ t: 'petVisit', pet: id, x: goal?.[0] ?? null, z: goal?.[1] ?? null, run, fetch,
    ...(touch ? { action: v.stage, began: villageClock() - (G.time - v.start) } : {}) });
  again = G.time + (v.stage === 'aim' ? 0.1 : 0.55);
}

/** Only one nearby hero may call an animal at a time. Never take a partner's word for a clear route. */
export function visitingHero(a: Roaming): boolean {
  if (!petId(a.animal)) return false;
  for (const hero of heroesOutdoors()) {
    const request = visiting.get(hero);
    if (!request || request.until < G.time || request.id !== petId(a.animal) || wary(hero, a.animal)) continue;
    if (dist(a, hero) > (request.run ? 6.2 : 3.8)) continue;
    if (request.goal && Math.hypot(a.x - request.goal[0], a.z - request.goal[1]) > (request.run ? 0.12 : 0.035)) {
      const [x, z] = request.goal;
      if (Math.hypot(x - hero.pos.x, z - hero.pos.z) < 0.7 || !paths.open(a.x, a.z, x, z, a.habits.body)) continue;
      paths.walk(a, request.goal, request.run);
    } else {
      const f = request.fetch;
      paths.wait(a, hero, f && (f.stage === 'pickup' || f.stage === 'chase') ? f.face : undefined);
    }
    return true;
  }
  return false;
}

function advance(v: Visit, stage: Activity): void {
  v.start = G.time;
  v.stage = stage;
  ask(v);
}

function leave(): void {
  const v = visit;
  if (!v) return;
  v.a.pose.stroke = undefined;
  v.a.pose.bite = undefined;
  treats.get(v.hero)?.removeFromParent();
  visit = null;
  invitation = null;
  after = G.time + 0.55;
  visiting.delete(v.hero);
  tellOutdoors({ t: 'petVisit', pet: '' });
  if (leadsVillage()) paths.release(v.a);
  if (v.hero.inScene) {
    // Hand first-person control back facing the animal. Reapplying the yaw from
    // before the throw made both feet scramble to catch a stationary turn.
    if (v.hero === G.player && viewMode() === 'first' && stagedOn(v.camera.staged)) faceCamera(v.hero.facing);
    // Aiming on the ground must not leave an auto-walk queued for the first free frame.
    v.hero.walkTo = null;
    v.hero.scenePose = null;
    v.hero.inScene = false;
    v.hero.seizedUntil = -1;
  }
  if (stagedOn(v.camera.staged)) v.camera.end(0.38);
  if (v.control) {
    v.control.close();
    v.hero.sceneStep = null;
    clearGame(v.hero);
  }
  petPrompt(null, choose);
}

/** The same actions are used by the engine buttons, touch Use, and keyboard. */
export function choose(action: PetChoice): void {
  if (action === 'leave') { leave(); return; }
  const hero = G.player;
  if (action === 'meet' && invitation && !visit) {
    if (!hero.seize(16)) return;
    hero.inScene = true;
    const a = invitation, yaw = angle(a, hero);
    const contact = beside(hero, a);
    visit = { a, hero, stage: 'menu', start: G.time, yaw, contact, landing: throwTo(a, hero),
      camera: new SceneCamera(true), back: hero.facing, saved: false };
    hero.walkTo = null;
    closeView(visit, 0);
    ask(visit);
    return;
  }
  const v = visit;
  if (!v || v.stage !== 'menu' || (action !== 'pet' && action !== 'treat' && action !== 'fetch')) return;
  if (action === 'fetch' && !v.landing) return;
  hero.seizedUntil = G.time + 12;
  hero.walkTo = null;
  if (action === 'pet' || action === 'treat') {
    v.feeding = action === 'treat';
    // Leave room for the forearm behind the palm. At stroking distance
    // the dog's nose is almost underneath the visitor's elbow.
    if (v.feeding) {
      const next = spot(hero, v.yaw, v.a.animal.kind === 'dog' ? 1.095 : 0.775);
      if (paths.open(v.a.x, v.a.z, ...next, v.a.habits.body)) v.contact = next;
    }
    v.yaw += v.a.animal.kind === 'dog' ? 0.23 : 0.3;
    advance(v, 'walk');
  } else if (v.landing) {
    v.yaw = Math.atan2(v.landing[0] - hero.pos.x, v.landing[1] - hero.pos.z);
    v.heel = atHand(hero, v.a, v.yaw);
    v.control = new ThrowControl(v.yaw);
    advance(v, 'aim');
  }
}

/** Keep global shortcuts and other uses out of the menu and cutscene. */
export function petKeys(): boolean {
  if (!visit) return false;
  if (wasPressed('escape') || wasPressed('e')) choose('leave');
  else if (wasPressed('1') || wasPressed('enter')) choose('pet');
  else if (wasPressed('2')) choose(visit.landing ? 'fetch' : 'treat');
  else if (wasPressed('3') && visit.landing) choose('treat');
  spendPress('e');
  return true;
}

export const petBusy = (): boolean => !!visit;
/** Distance and quiet pause shared with the outdoor leader when a resident calls the dog. */
export const PET_RANGE = 3.25, PET_PAUSE = 0.28;
takeKeyWhen(() => !!invitation || !!visit);
offerUseWhen(() => invitation && !visit ? { verb: 'Meet', use: () => choose('meet') } : null);

function closeView(v: Visit, dt: number): void {
  const { hero, a, camera } = v, pos = hero.pos, yaw = angle(a, hero);
  const look = new Vec3((a.x + pos.x) / 2, pos.y + (a.animal.kind === 'dog' ? 0.74 : 0.66), (a.z + pos.z) / 2);
  const meeting = v.stage === 'menu' || v.stage === 'walk';
  const width = G.camera.aspect;
  const radius = Math.max(meeting ? 3.05 : 2.21,
    (meeting ? dist(a, hero) + 1.2 : 1.46) / Math.max(0.36, width * 0.78));
  if (camera.showing < 0) {
    for (const side of [-1.32, 1.32, -0.86, 0.86]) {
      v.back = yaw + side;
      if (paths.open(look.x, look.z, look.x + radius * Math.sin(v.back), look.z + radius * Math.cos(v.back), 0.1)) break;
    }
    camera.begin(!reducedMotion());
  }
  const eye = look.clone().add(new Vec3(Math.sin(v.back) * radius, 0.51, Math.cos(v.back) * radius));
  if (meeting && width > 1.12) {
    const side = Math.min(0.51, 0.105 * radius * width);
    look.x += side * Math.cos(v.back);
    look.z -= side * Math.sin(v.back);
  }
  camera.follow(0, eye, look, meeting ? 49 : 45, dt);
}

/** Follow the animated skull, including a cat's much smaller brow. Lift off on the
 * return, so the fur is stroked with the grain and the ears have room to recover. */
function pat(v: Pick<Visit, 'a' | 'hero'>, t: number, yaw: number, cat: boolean) {
  const pass = (start: number, end: number) => smooth((t - start) / (end - start));
  const back = pass(1.62, 2.04);
  const arc = Math.sin(Math.PI * back) ** 2;
  const touch = pass(0.54, 0.9) * (1 - pass(3.49, 3.88)) * (1 - 0.78 * arc);
  const mix = pass(0.88, 1.59) - back + 0.91 * pass(2.06, 2.83)
    - 0.38 * pass(2.87, 3.18) + 0.25 * pass(3.18, 3.49) - 0.78 * pass(3.54, 4.02);
  const lift = 0.072 * (1 - touch);
  v.a.pose.stroke = { touch, along: mix, flatPalm: cat };
  const head = v.a.beast.root.getObjectByName('head')!;
  const target = cat ? new Vec3(0, 0.048 - 0.013 * mix ** 2, 0.032 - 0.052 * mix)
    : new Vec3(0, 0.074 - 0.018 * mix ** 2, 0.04 - 0.092 * mix);
  const palm = head.localToWorld(target);
  const pitch = -1.51 + (cat ? 0.28 : 0.4) * mix;
  const offset = 0.09 * Math.sin(pitch);
  const wrist = palm.add(new Vec3(offset * Math.sin(yaw), 0.016 + 0.09 * Math.cos(pitch) + lift, offset * Math.cos(yaw)));
  return { mix, wrist, pitch };
}

function offer(v: Pick<Visit, 'a' | 'hero'>, t: number, yaw: number, cat: boolean) {
  const head = v.a.beast.root.getObjectByName('head')!;
  const reach = smooth((t - 0.87) / 0.84) * smooth((3.36 - t) / 0.94);
  const bite = smooth((t - 1.76) / 0.34);
  v.a.pose.bite = reach;
  // For the low offer, tip the fingers down instead of stretching a flat
  // hand below the muzzle. Solve backwards from the bite in the palm.
  const palm = head.localToWorld(cat ? new Vec3(0, -0.018, 0.085) : new Vec3(0, -0.025, 0.142));
  const pitch = (cat ? -1.14 : -1.36) + 0.17 * (1 - reach);
  const along = 0.091, above = cat ? 0.028 : 0.033;
  const offset = along * Math.sin(pitch) - above * Math.cos(pitch) - 0.095 * (1 - reach);
  const rise = along * Math.cos(pitch) + above * Math.sin(pitch);
  const wrist = palm.add(new Vec3(offset * Math.sin(yaw), rise + 0.028 * (1 - reach), offset * Math.cos(yaw)));
  const hand = v.hero.model.joints?.handR;
  let treat = treats.get(v.hero);
  if (hand && t >= 0.29 && bite < 1) {
    if (!treat) {
      treat = new Mesh(sphere(1, 12, 8), new LitMaterial({ color: 0xc08441, roughness: 0.92 }));
      treat.name = 'Pet treat';
      treats.set(v.hero, treat);
    }
    if (treat.parent !== hand) hand.add(treat);
    treat.position.set(0, -along, -above);
    treat.scale.set(0.023, 0.032, 0.015).multiplyScalar((1 - bite) * (cat ? 0.68 : 1));
  } else treat?.removeFromParent();
  return { mix: reach, wrist, pitch };
}

function contact(v: Pick<Visit, 'a' | 'hero' | 'stage'>, t: number, dt: number): void {
  const cat = v.a.animal.kind === 'cat', feeding = v.stage === 'treat';
  const weight = smooth(t / 0.88) * smooth((4.36 - t) / 0.88);
  const yaw = angle(v.a, v.hero) + (feeding ? 0.24 : 0);
  const { wrist, mix, pitch } = feeding ? offer(v, t, yaw, cat) : pat(v, t, yaw, cat);
  v.hero.scenePose = { arms: smooth((4.36 - t) / 0.65), from: cat ? 'catCrown' : 'dogCrown', to: cat ? 'catBack' : 'dogBack',
    weight, mix, dt, stroke: { wrist, yaw, pitch, feeding },
    look: v.a.beast.root.getObjectByName('head')!.getWorldPosition(new Vec3()) };
}

// Reconstruct only the pose from the common clock. The camera and friendship
// belong to the visitor, and aiming always uses the animal drawn on this page.
function otherVisits(pets: Roaming[], dt: number, active: boolean) {
  const here = active ? heroesOutdoors() : [];
  for (const [hero, last] of game) {
    if (hero === visit?.hero) continue;
    const request = visiting.get(hero);
    if (here.includes(hero) && request?.fetch && request.until >= G.time && visit?.a !== last.a) continue;
    clearGame(hero);
    if (!remote.has(hero)) hero.scenePose = null;
  }
  for (const [hero, last] of remote) {
    const request = visiting.get(hero);
    if (here.includes(hero) && request?.action && request.until >= G.time && request.id === petId(last.a.animal)
        && dist(last.a, hero) <= 1.4 && villageClock() - request.began! < 4.36 && hero.scenePose === last.pose) continue;
    if (hero.scenePose === last.pose) hero.scenePose = null;
    treats.get(hero)?.removeFromParent();
    last.a.pose.stroke = undefined;
    last.a.pose.bite = undefined;
    remote.delete(hero);
  }
  for (const hero of here) {
    if (hero === G.player || hero.scenePose && !remote.has(hero) && !game.has(hero)) continue;
    const request = visiting.get(hero);
    if (request?.fetch && request.until >= G.time) {
      const dog = pets.find(p => p.animal.kind === 'dog');
      if (dog && visit?.a !== dog && dist(dog, hero) < 6.3) {
        play(hero, dog, request.fetch);
        arm(hero, request.fetch, Math.max(0, villageClock() - request.fetch.began), dt);
      }
      continue;
    }
    if (!request?.action || request.until < G.time) continue;
    const t = villageClock() - request.began!;
    if (t < 0 || t >= 4.36) continue;
    const a = pets.find(p => petId(p.animal) === request.id);
    if (!a || dist(a, hero) > 1.4 || visit?.a === a) continue;
    contact({ a, hero, stage: request.action }, t, dt);
    remote.set(hero, { a, pose: hero.scenePose });
  }
}

function stroke(v: Visit, t: number, dt: number): void {
  const feeding = v.stage === 'treat';
  contact(v, t, dt);
  closeView(v, dt);
  if (!v.saved && t > (feeding ? 2.08 : 1.45)) { befriend(v.a.animal); v.saved = true; }
  if (t > 4.36) leave();
}

type FetchStage = 'aim' | 'throw' | 'chase' | 'pickup' | 'return' | 'drop';
interface Fetch {
  stage: FetchStage;
  began: number;
  power: number;
  end: Point;
  face: number;
  launch?: number[];
}
const game = new Map<Player, { a: Roaming; state: Fetch; ball: Mesh }>();
const balls = new WeakMap<Player, Mesh>();
function play(hero: Player, a: Roaming, state: Fetch): Mesh {
  let ball = balls.get(hero);
  if (!ball) { ball = makeBall(); balls.set(hero, ball); }
  if (!ball.parent) G.scene.add(ball);
  game.set(hero, { a, state, ball });
  return ball;
}

function clearGame(hero: Player) {
  game.get(hero)?.ball.removeFromParent();
  game.delete(hero);
}

function readFetch(value: unknown, hero: Player): Fetch | undefined {
  const f = value as Fetch;
  if (!f || !['aim', 'throw', 'chase', 'pickup', 'return', 'drop'].includes(f.stage)
      || !Array.isArray(f.end) || f.end.length !== 2 || !f.end.every(Number.isFinite)
      || Math.hypot(hero.pos.x - f.end[0], hero.pos.z - f.end[1]) > 5.7
      || !Number.isFinite(f.began) || !Number.isFinite(f.face) || !(f.power >= 0 && f.power <= 1)
      || typeof f.power !== 'number') return;
  if (f.launch !== undefined && (!Array.isArray(f.launch) || f.launch.length !== 3 || !f.launch.every(Number.isFinite)
      || Math.hypot(f.launch[0] - hero.pos.x, f.launch[1] - hero.pos.y, f.launch[2] - hero.pos.z) > 3)) return;
  return f;
}

function snapshot(v: Visit): Fetch | undefined {
  if (!v.control || !v.landing) return;
  return { stage: v.stage as FetchStage, power: v.control.power, end: v.landing, face: v.face ?? 0,
    began: villageClock() - (G.time - v.start), launch: v.launch };
}

function arm(hero: Player, f: Fetch, t: number, dt: number) {
  const { stage, power } = f;
  if (stage === 'aim') {
    hero.scenePose = { from: 'cradle', to: 'windUp', mix: smooth(power) * 0.6, weight: smooth(t / 0.36), dt };
  } else if (stage === 'throw') {
    const draw = 0.24 - power * 0.1;
    hero.scenePose = t < draw
      ? { from: 'cradle', to: 'windUp', mix: 1 - (1 - smooth(power) * 0.6) * smooth(1 - t / draw), weight: 1, dt }
      : { from: 'windUp', to: 'releaseBall', mix: Math.min(1, ((t - draw) / 0.24) ** 2), weight: 1, dt };
  } else if (stage === 'chase' && t < 0.89) {
    hero.scenePose = t < 0.21
      ? { from: 'releaseBall', to: 'toss', mix: 1 - (1 - t / 0.21) ** 3, weight: 1, dt }
      : { from: 'toss', to: 'watchFetch', mix: smooth((t - 0.21) / 0.68), weight: 1, dt };
  } else {
    const dog = game.get(hero)!.a;
    const welcome = stage === 'return' ? smooth(t / 0.44) * smooth((3.6 - dist(dog, hero)) / 2.55)
      : stage === 'drop' ? smooth((1.02 - t) / 0.51) : 0;
    const breath = 0.035 * (1 + Math.sin(3.3 * villageClock()));
    const rest = stage === 'drop' ? smooth((t - 0.78) / 0.38) : 0;
    hero.scenePose = { from: 'watchFetch', to: 'welcomeDog', mix: welcome + (1 - welcome) * breath,
      weight: 1 - rest, dt, look: dog.beast.root.getObjectByName('head')!.getWorldPosition(new Vec3()) };
  }
}

/** Apply the dog's fetch pose before sampling its moving jaw, including on a guest's page. */
export function fetchPose(a: Roaming, pose: Roaming['pose']): boolean {
  if (a.animal.kind !== 'dog') return false;
  for (const [hero, { a: dog, state, ball }] of game) {
    if (dog !== a) continue;
    const { stage, end: [x, z], power, launch } = state;
    const t = Math.max(0, villageClock() - state.began);
    const pick = stage === 'pickup', drop = stage === 'drop', carry = stage === 'return';
    const dip = pick ? smooth(t / 0.4) * smooth((0.97 - t) / 0.43)
      : drop ? smooth(t / 0.48) * smooth((1.1 - t) / 0.45) : 0;
    const eager = stage === 'aim' && !reducedMotion() && !a.way.length
      ? smooth(t / 0.5) * Math.max(0, Math.sin((t % 2.2) * 6.5)) ** 2 * smooth((1.2 - t % 2.2) / 0.3) : 0;
    const root = a.beast.root;
    root.position.y += eager * 0.084;
    root.rotation.x -= eager * 0.21;
    const at = ball.position;
    if (stage === 'aim' || stage === 'throw') {
      hero.model.joints?.handR.localToWorld(at.set(0, -0.093, -0.044));
      ball.rotation.set(0, hero.facing, 0);
    }
    const watch = stage === 'aim' || stage === 'throw' ? turn(Math.atan2(at.x - a.x, at.z - a.z) - a.facing) : 0;
    a.beast.pose({ ...pose, look: Math.max(-0.92, Math.min(0.92, watch)), feed: 0.96 * dip, wag: stage === 'aim' ? 18 : 13,
      fetch: carry ? 1 : pick ? smooth(t / 0.32) : drop ? smooth((0.73 - t) / 0.22) : 0, eager });
    if (stage === 'aim' || stage === 'throw') return true;
    if (stage === 'chase' && launch) {
      const flight = 0.56 + power * 0.36, u = Math.min(1, t / flight);
      const bounce = Math.min(1, Math.max(0, (t - flight) / 0.32));
      const along = u * 0.93 + bounce * 0.07;
      at.set(launch[0] + (x - launch[0]) * along, launch[1] * (1 - u), launch[2] + (z - launch[2]) * along);
      at.y += (footing(at.x, at.z) + RADIUS) * u + (2.2 + power * 2.1) * u * (1 - u) + 0.56 * bounce * (1 - bounce);
      ball.rotation.x = along * (8 + 12 * power);
    } else {
      const head = root.getObjectByName('head')!;
      head.localToWorld(at.set(0, -0.059, 0.15));
      if (pick) at.lerp(new Vec3(x, footing(x, z) + RADIUS, z), 1 - smooth((t - 0.31) / 0.2));
      if (drop) {
        const d = smooth((t - 0.48) / 0.21);
        at.lerp(new Vec3(a.x + 0.55 * Math.sin(a.facing), 0, a.z + 0.55 * Math.cos(a.facing)), d);
        at.y += d * (footing(at.x, at.z) + RADIUS);
      }
      at.y = Math.max(footing(at.x, at.z) + RADIUS, at.y);
    }
    return true;
  }
  return false;
}

/** Circle towards the ball hand one clear chord at a time, never across the boots. */
function atHand(hero: Player, dog: Roaming, yaw: number): Point | undefined {
  const start = angle(dog, hero), r = dog.habits.body;
  for (const side of [-1.04, -0.68, -1.37, 1.04]) {
    const short = turn(yaw + side - start);
    // Test the entire arc. The short way can run into a bench or signpost,
    // leaving the animal trying the same blocked step on every update.
    for (const delta of [short, short - Math.sign(short) * Math.PI * 2]) {
      const steps = Math.max(1, Math.ceil(Math.abs(delta) / 1.08));
      for (const radius of [1.45, 1.12]) {
        let x = dog.x, z = dog.z, first: Point | undefined;
        for (let i = 1; i <= steps; i++) {
          const at = spot(hero, start + delta * i / steps, radius);
          if (!paths.open(x, z, ...at, r)) break;
          first ??= at;
          if (i === steps) return first;
          [x, z] = at;
        }
      }
    }
  }
}

function aim(v: Visit) {
  const { hero, a, control } = v;
  if (!control || control.cancelled) return leave();
  const release = control.update(hero.pos);
  v.yaw = control.yaw;
  if (G.time >= again) {
    const next = atHand(hero, a, v.yaw);
    if (!next || !v.heel || Math.hypot(next[0] - v.heel[0], next[1] - v.heel[1]) > 0.2) v.heel = next;
    ask(v);
  }
  const x = Number(isDown('d') || isDown('arrowright')) - Number(isDown('a') || isDown('arrowleft')) || input.stick.x;
  const z = Number(isDown('s') || isDown('arrowdown')) - Number(isDown('w') || isDown('arrowup')) || input.stick.y;
  const walk = hero.sceneStep ??= new Vec3();
  walk.set(x, 0, z).multiplyScalar(0.79 / Math.max(1, Math.hypot(x, z)));
  const px = hero.pos.x + walk.x * 0.28, pz = hero.pos.z + walk.z * 0.28;
  const d = Math.hypot(px - a.x, pz - a.z);
  if (d < 1 || d > 3.6 || !paths.open(hero.pos.x, hero.pos.z, px, pz, 0.3)
      || !paths.open(a.x, a.z, px, pz, a.habits.body)) walk.set(0, 0, 0);

  // Shorten the cast on a blocked lane. Both the outward and return runs must be dry.
  const power = control.power, desired = 2.3 + 3.08 * power;
  let clear = false;
  for (let length = desired; length > 1.95; length -= 0.22) {
    const end = spot(hero, v.yaw, length);
    const dx = end[0] - a.x, dz = end[1] - a.z, gap = Math.hypot(dx, dz);
    if (gap < 0.86 || Math.abs(footing(...end) - hero.pos.y) > 0.38
        || !paths.open(hero.pos.x, hero.pos.z, ...end, a.habits.body)
        || !paths.open(a.x, a.z, ...end, a.habits.body)) continue;
    const goal: Point = [end[0] - dx * 0.49 / gap, end[1] - dz * 0.49 / gap];
    const contact = spot(hero, v.yaw, 1.14);
    if (!paths.open(...goal, ...contact, a.habits.body)) continue;
    v.contact = contact;
    v.landing = end;
    v.goal = goal;
    v.face = Math.atan2(dx, dz);
    clear = true;
    break;
  }
  mark(clear ? v.landing! : undefined, power);
  const hint = !clear ? 'Aim at open ground' : power > 0 ? 'Release to throw  ' + Math.round(power * 100) + '%'
    : input.touchMode ? 'Hold and drag to aim' : 'Walk · Hold click to aim';
  petPrompt({ leave: 'Leave' }, choose, undefined, hint);
  hero.seizedUntil = G.time + 12;
  if (clear && release) {
    hero.sceneStep = null;
    control.close();
    advance(v, 'throw');
  }
}

function fetchBall(v: Visit, t: number, dt: number): void {
  const { hero, a, stage, camera } = v;
  if (camera.showing < 0) camera.begin(!reducedMotion());
  if (stage === 'aim') aim(v);
  const f = snapshot(v);
  if (!visit || !f) return;
  const [x, z] = f.end;
  const center = hero.pos.clone();
  if (stage !== 'aim') center.lerp(new Vec3(x, footing(x, z), z), 0.5);
  center.y += 0.45;
  const scale = Math.max(1, 0.95 / Math.max(0.45, G.camera.aspect));
  const close = stage === 'pickup' || stage === 'return' || stage === 'drop';
  if (close) {
    center.set(a.x, footing(a.x, a.z) + 0.58, a.z);
    // Both camera springs trail the dog. Lead along the return lane while it
    // turns and runs, stopping the lead at the visitor's feet.
    if (stage === 'return') {
      const distance = Math.hypot(a.x - v.contact[0], a.z - v.contact[1]);
      const ahead = Math.min(1, (0.48 + 0.53 * a.speed) / Math.max(0.01, distance));
      center.x += (v.contact[0] - a.x) * ahead;
      center.z += (v.contact[1] - a.z) * ahead;
    }
  }
  const offset = stage === 'aim' ? new Vec3(0, 7.5, 4.6)
    : close ? new Vec3(0, 1.26, 3.25) : new Vec3(0, 2.7, 4.6);
  if (stage === 'drop') {
    const widen = smooth(t / 0.85);
    center.lerp(hero.pos, 0.42 * widen);
    center.y += 0.44 * widen;
    offset.y += 0.72 * widen;
  }
  const eye = center.clone().add(offset.multiplyScalar(scale));
  camera.follow(0, eye, center, 54, dt);
  const toy = play(hero, a, f);
  arm(hero, f, Math.max(0, villageClock() - f.began), dt);
  if (stage === 'aim') return;
  if (stage === 'throw' && t >= 0.48 - 0.1 * f.power) {
    const hand = hero.model.joints?.handR;
    if (!hand) return leave();
    hand.localToWorld(toy.position.set(0, -0.093, -0.044));
    v.launch = [toy.position.x, toy.position.y, toy.position.z];
    advance(v, 'chase');
  } else if (stage === 'chase' && t > 0.91 + 0.36 * f.power && v.goal
      && Math.hypot(a.x - v.goal[0], a.z - v.goal[1]) < 0.14 && Math.abs(turn(a.facing - f.face)) < 0.28) {
    advance(v, 'pickup');
  } else if (stage === 'pickup' && t >= 0.98) advance(v, 'return');
  else if (stage === 'return' && Math.hypot(a.x - v.contact[0], a.z - v.contact[1]) < 0.15
      && Math.abs(turn(angle(a, hero) + Math.PI - a.facing)) < 0.35) advance(v, 'drop');
  else if (stage === 'drop' && t >= 1.16) { befriend(a.animal); leave(); }
  else if (t > 6.5) leave();
}

/** Runs on every frame, including the frame a door or a new run takes the player away. */
export function petFrame(dt: number, active: boolean, pets: Roaming[], still: number, routes: Paths): void {
  paths = routes;
  otherVisits(pets, dt, active && G.mode === 'menu' && !G.arena.room);
  if (G.mode === 'menu' && !G.arena.room) shareTrust();
  const hero = G.player, v = visit;
  const allowed = active && !G.arena.room && hero.active && !hero.ladder && !hero.sitting.placed
    && (!hero.inScene && !hero.seized || v && v.hero === hero && hero.inScene)
    && (!cameraStaged() || v && stagedOn(v.camera.staged));
  invitation = null;
  if (v) {
    const t = G.time - v.start;
    if (!allowed || hero !== v.hero || !pets.includes(v.a) || wary(hero, v.a.animal)
        || (v.stage === 'menu' && (dist(v.a, hero) > 3.65 || still < 0.1 || t > 15))) return leave();
    if (G.time >= again && v.stage !== 'aim') ask(v);
    if (v.stage === 'menu') {
      hero.facing += turn(v.yaw - hero.facing) * Math.min(dt * 4.2, 1);
      hero.scenePose = { from: 'watchFetch', to: 'watchFetch', weight: smooth(t / 0.32), mix: 0, dt,
        look: v.a.beast.root.getObjectByName('head')!.getWorldPosition(new Vec3()) };
      closeView(v, dt);
      const who = v.a.animal.kind === 'dog' ? 'Sheepdog' : v.a.animal.coat ? 'Ginger cat' : 'Grey cat';
      petPrompt({ pet: 'Pet', treat: 'Give treat', ...(v.landing ? { fetch: 'Fetch' } : {}), leave: 'Leave' },
        choose, undefined, who + (familiar(hero, v.a.animal) ? '  ·  Friend' : ''));
      return;
    }
    if (v.stage !== 'aim') petPrompt({ leave: 'Leave' }, choose);
    hero.facing += turn(v.yaw - hero.facing) * (1 - Math.exp(-dt * 10));
    if (v.stage === 'walk') {
      closeView(v, dt);
      hero.scenePose = { from: 'watchFetch', to: 'watchFetch', weight: 0, arms: smooth(t / 0.28),
        mix: 0, dt, gazeWeight: smooth(t / 0.32), look: v.a.beast.root.getObjectByName('head')!.getWorldPosition(new Vec3()) };
      if (Math.hypot(v.a.x - v.contact[0], v.a.z - v.contact[1]) < 0.052 &&
          Math.abs(turn(angle(v.a, hero) + Math.PI - v.a.facing)) < 0.38) advance(v, v.feeding ? 'treat' : 'pet');
      else if (t > 5) leave();
    } else if (v.stage === 'pet' || v.stage === 'treat') stroke(v, t, dt);
    else fetchBall(v, t, dt);
    return;
  }
  if (allowed && still >= PET_PAUSE && G.time > after && !hero.walkTo) {
    let best = PET_RANGE;
    for (const a of pets) {
      const d = dist(a, hero);
      if (!petId(a.animal) || d > best || Array.from(game.values()).some(peer => peer.a === a) || Array.from(remote.values()).some(peer => peer.a === a) || wary(hero, a.animal) || !['come', 'day', 'follow', 'rub', 'play'].includes(a.bout)
          || a.speed > 1.65 || !paths.open(hero.pos.x, hero.pos.z, a.x, a.z, 0.08)) continue;
      const contact = beside(hero, a);
      if (!paths.open(a.x, a.z, ...contact, a.habits.body)) continue;
      invitation = a;
      best = d;
    }
  }
  const a = invitation;
  if (!a) return petPrompt(null, choose);
  const dog = a.animal.kind === 'dog';
  petPrompt({ meet: dog ? 'Meet dog' : 'Meet cat' }, choose,
    { x: a.x, z: a.z, y: footing(a.x, a.z) + (dog ? 0.96 : 0.64) });
  if (wasPressed('e')) { spendPress('e'); choose('meet'); }
}
