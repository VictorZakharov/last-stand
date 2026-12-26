// A quiet invitation, a little menu, then either an arm's length visit or a throw on clear ground.
// The outdoor leader steers the actual animal, including when a visitor is playing with it.
import { G } from '../state';
import { LitMaterial, Mesh, Vec3 } from '../engine/api';
import { sphere } from '../engine/api/shapes/index';
import { input, spendPress, wasPressed } from '../core/input';
import { cameraStaged, stagedOn } from '../core/renderer';
import { reducedMotion } from '../core/reducedMotion';
import { SceneCamera } from './sceneCamera';
import { offerUseWhen, takeKeyWhen } from './keyTakers';
import { footing } from '../world/footing';
import { petPrompt, type PetChoice } from '../ui/petPrompt';
import { befriend, petId, shareTrust, wary } from './petTrust';
import { onMessages } from '../net/messages';
import { heroesOutdoors, leadsVillage, tellOutdoors } from '../net/villageLink';
import type { Player } from '../entities/player';
import type { Roaming } from './villageAnimals';

type Point = [number, number];
type Activity = 'menu' | 'walk' | 'pet' | 'throw' | 'chase' | 'return';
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
}
interface Paths {
  open(x: number, z: number, tx: number, tz: number, r: number): boolean;
  walk(a: Roaming, goal: Point, run: boolean): void;
  wait(a: Roaming, hero: Player): void;
  release(a: Roaming): void;
}
let paths: Paths;
let invitation: Roaming | null = null;
let visit: Visit | null = null;
let after = 0;
let ball: Mesh | undefined;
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

interface Request { id: string; goal: Point | null; run: boolean; until: number }
const visiting = new WeakMap<Player, Request>();
let again = 0;
onMessages(['petVisit'], ({ pet, x, z, run }, _, by) => {
  if (!by || !heroesOutdoors().includes(by)) return;
  if (!pet) { visiting.delete(by); return; }
  if (typeof pet !== 'string' || !['dog', 'cat-0', 'cat-1'].includes(pet)) return;
  let goal: Point | null = null;
  if (x !== null) {
    if (typeof x !== 'number' || typeof z !== 'number' || !(Math.hypot(x - by.pos.x, z - by.pos.z) <= 5.6)) return;
    goal = [x, z];
  }
  visiting.set(by, { id: pet, goal, run: run === true, until: G.time + 1.5 });
});

function ask(v: Visit): void {
  const goal = v.stage === 'chase' ? v.landing : v.stage === 'return' || v.stage === 'walk' ? v.contact : null;
  const run = v.stage === 'chase' || v.stage === 'return';
  const id = petId(v.a.animal);
  visiting.set(v.hero, { id, goal, run, until: G.time + 1.5 });
  tellOutdoors({ t: 'petVisit', pet: id, x: goal?.[0] ?? null, z: goal?.[1] ?? null, run });
  again = G.time + 0.55;
}

/** Only one nearby hero may call an animal at a time. Never take a partner's word for a clear route. */
export function visitingHero(a: Roaming): boolean {
  if (!petId(a.animal)) return false;
  for (const hero of heroesOutdoors()) {
    const request = visiting.get(hero);
    if (!request || request.until < G.time || request.id !== petId(a.animal) || wary(hero, a.animal)) continue;
    if (dist(a, hero) > (request.run ? 6.2 : 2.65)) continue;
    if (request.goal && Math.hypot(a.x - request.goal[0], a.z - request.goal[1]) > (request.run ? 0.12 : 0.035)) {
      const [x, z] = request.goal;
      if (Math.hypot(x - hero.pos.x, z - hero.pos.z) < 0.7 || !paths.open(a.x, a.z, x, z, a.habits.body)) continue;
      paths.walk(a, request.goal, request.run);
    } else paths.wait(a, hero);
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
  visit = null;
  invitation = null;
  after = G.time + 1.4;
  visiting.delete(v.hero);
  tellOutdoors({ t: 'petVisit', pet: '' });
  if (leadsVillage()) paths.release(v.a);
  if (v.stage !== 'menu' && v.hero.inScene) {
    v.hero.scenePose = null;
    v.hero.inScene = false;
    v.hero.seizedUntil = -1;
  }
  if (stagedOn(v.camera.staged)) v.camera.end(0.38);
  ball?.removeFromParent();
  petPrompt(null, choose);
}

/** The same actions are used by the engine buttons, touch Use, and keyboard. */
export function choose(action: PetChoice): void {
  if (action === 'leave') { leave(); return; }
  const hero = G.player;
  if (action === 'meet' && invitation && !visit) {
    const a = invitation, yaw = angle(a, hero);
    const contact = beside(hero, a);
    visit = { a, hero, stage: 'menu', start: G.time, yaw, contact, landing: throwTo(a, hero),
      camera: new SceneCamera(), back: hero.facing, saved: false };
    hero.walkTo = null;
    ask(visit);
    return;
  }
  const v = visit;
  if (!v || v.stage !== 'menu' || (action !== 'pet' && action !== 'fetch')) return;
  if (action === 'fetch' && !v.landing) return;
  if (!hero.seize(12)) { leave(); return; }
  hero.inScene = true;
  hero.walkTo = null;
  if (action === 'pet') {
    v.yaw += v.a.animal.kind === 'dog' ? 0.23 : 0.3;
    advance(v, 'walk');
  } else if (v.landing) {
    v.yaw = Math.atan2(v.landing[0] - hero.pos.x, v.landing[1] - hero.pos.z);
    advance(v, 'throw');
  }
}

/** Keep global shortcuts and other uses out of the menu and cutscene. */
export function petKeys(): boolean {
  if (!visit) return false;
  if (wasPressed('escape') || wasPressed('e')) choose('leave');
  else if (wasPressed('1') || wasPressed('enter')) choose('pet');
  else if (wasPressed('2')) choose('fetch');
  spendPress('e');
  return true;
}

export const petBusy = (): boolean => !!visit;
takeKeyWhen(() => !!invitation || !!visit);
offerUseWhen(() => invitation && !visit ? { verb: 'Meet', use: () => choose('meet') } : null);

function closeView(v: Visit, dt: number): void {
  const { hero, a, camera } = v, pos = hero.pos, yaw = angle(a, hero);
  const look = new Vec3((a.x + pos.x) / 2, pos.y + (a.animal.kind === 'dog' ? 0.74 : 0.66), (a.z + pos.z) / 2);
  const radius = Math.max(2.21, 1.46 / Math.max(0.3, G.camera.aspect));
  if (camera.showing < 0) {
    for (const side of [-1.32, 1.32, -0.86, 0.86]) {
      v.back = yaw + side;
      if (paths.open(look.x, look.z, look.x + radius * Math.sin(v.back), look.z + radius * Math.cos(v.back), 0.1)) break;
    }
    camera.begin(!reducedMotion());
  }
  const eye = look.clone().add(new Vec3(Math.sin(v.back) * radius, 0.51, Math.cos(v.back) * radius));
  camera.follow(0, eye, look, 45, dt);
}

/** Two long passes and a short rub behind the ears. Lift on the way back, then let go before standing. */
function patDog(v: Visit, t: number, yaw: number) {
  const touch = smooth((t - 0.5) / 0.38) * smooth((3.78 - t) / 0.38);
  const pass = (start: number, end: number) => smooth((t - start) / (end - start));
  const mix = pass(0.87, 1.59) - pass(1.62, 2.01) + 0.9 * pass(2.05, 2.74)
    - 0.44 * pass(2.77, 3.04) + 0.32 * pass(3.04, 3.39) - 0.78 * pass(3.41, 3.84);
  const lift = 0.046 * Math.sin(Math.PI * pass(1.62, 2.01)) ** 2 + 0.078 * (1 - touch);
  v.a.pose.stroke = { touch, along: mix };
  // The head joint carries the slope and the dog's own nod. Aim the middle of the palm at its crown.
  const head = v.a.beast.root.getObjectByName('head')!;
  const palm = head.localToWorld(new Vec3(0, 0.074 - 0.018 * mix ** 2, 0.04 - 0.092 * mix));
  const pitch = -1.51 + 0.4 * mix;
  const offset = 0.09 * Math.sin(pitch);
  const wrist = palm.add(new Vec3(offset * Math.sin(yaw), 0.016 + 0.09 * Math.cos(pitch) + lift, offset * Math.cos(yaw)));
  return { mix, wrist, pitch };
}

function stroke(v: Visit, t: number, dt: number): void {
  const cat = v.a.animal.kind === 'cat';
  const weight = smooth(t / 0.78) * smooth((4.3 - t) / 0.75);
  const yaw = angle(v.a, v.hero);
  const catMix = 0.5 - 0.5 * Math.cos(Math.max(0, t - 0.78) * 6.4);
  const reach = 0.266 - 0.078 * catMix;
  const { wrist, mix, pitch } = cat ? {
    mix: catMix, pitch: -1.47,
    wrist: new Vec3(v.a.x - reach * Math.sin(yaw), footing(v.a.x, v.a.z) + 0.372 - 0.018 * catMix,
      v.a.z - reach * Math.cos(yaw)),
  } : patDog(v, t, yaw);
  v.hero.scenePose = { from: cat ? 'catCrown' : 'dogCrown', to: cat ? 'catBack' : 'dogBack',
    weight, mix, dt, stroke: { wrist, yaw, pitch },
    look: new Vec3(v.a.x, v.hero.pos.y + (cat ? 0.33 : 0.68), v.a.z) };
  closeView(v, dt);
  if (!v.saved && t > 1.45) { befriend(v.a.animal); v.saved = true; }
  if (t > 4.3) leave();
}

function fetchBall(v: Visit, t: number, dt: number): void {
  const { hero, a, stage, landing } = v;
  if (!landing) return leave();
  const [x, z] = landing, floor = footing(x, z) + 0.085;
  const center = hero.pos.clone().lerp(new Vec3(x, floor, z), 0.48);
  center.y += 0.69;
  if (v.camera.showing < 0) {
    for (const side of [-2.37, 2.37, -2.85, 2.85, Math.PI]) {
      v.back = v.yaw + side;
      if (paths.open(center.x, center.z, center.x + 4 * Math.sin(v.back), center.z + 4 * Math.cos(v.back), 0.1)) break;
    }
    v.camera.begin(!reducedMotion());
  }
  const radius = Math.max(4.4, 4.1 / Math.max(0.55, G.camera.aspect));
  const eye = center.clone().add(new Vec3(Math.sin(v.back) * radius, 2.1, Math.cos(v.back) * radius));
  v.camera.follow(0, eye, center, 52, dt);
  if (!ball) {
    ball = new Mesh(sphere(0.085, 16, 10), new LitMaterial({ color: 0xef7631, roughness: 0.84 }));
    ball.name = 'Fetch ball';
  }
  if (!ball.parent) G.scene.add(ball);
  if (stage === 'throw') {
    hero.scenePose = { from: 'windUp', to: 'toss', mix: smooth((t - 0.44) / 0.31), weight: smooth(t / 0.42), dt };
    const hand = hero.model.joints?.handR;
    if (hand) hand.localToWorld(ball.position.set(0, -0.08, 0));
    if (t > 0.7) { launch.copy(ball.position); advance(v, 'chase'); }
  } else if (stage === 'chase') {
    hero.scenePose = { from: 'toss', to: 'stand', mix: smooth(t / 0.55), weight: 1, dt };
    const u = Math.min(1, t / 0.81);
    ball.position.copy(launch).lerp(new Vec3(x, floor, z), u);
    ball.position.y += 3.9 * u * (1 - u) + (t > 0.81 ? 0.21 * Math.max(0, Math.sin(Math.min(Math.PI, (t - 0.81) * 10))) : 0);
    if (t > 1 && Math.hypot(a.x - x, a.z - z) < 0.32) advance(v, 'return');
    else if (t > 5) leave();
  } else {
    ball.position.set(a.x + Math.sin(a.facing) * 0.54, footing(a.x, a.z) + 0.53, a.z + Math.cos(a.facing) * 0.54);
    if (dist(a, hero) < 1.26 && t > 0.4) { befriend(a.animal); leave(); }
    else if (t > 5) leave();
  }
}
const launch = new Vec3();

/** Runs on every frame, including the frame a door or a new run takes the player away. */
export function petFrame(dt: number, active: boolean, pets: Roaming[], still: number, routes: Paths): void {
  paths = routes;
  if (G.mode === 'menu' && !G.arena.room) shareTrust();
  const hero = G.player, v = visit;
  const allowed = active && !G.arena.room && hero.active && !hero.ladder && !hero.sitting.placed
    && (!hero.inScene && !hero.seized || v && v.hero === hero && v.stage !== 'menu')
    && (!cameraStaged() || v && stagedOn(v.camera.staged));
  invitation = null;
  if (v) {
    const t = G.time - v.start;
    if (!allowed || hero !== v.hero || !pets.includes(v.a) || wary(hero, v.a.animal)
        || (v.stage === 'menu' && (dist(v.a, hero) > 2.5 || still < 0.1 || t > 15))) return leave();
    if (G.time >= again) ask(v);
    const keys = !input.touchMode;
    if (v.stage === 'menu') {
      petPrompt({ pet: keys ? '1  Pet' : 'Pet', ...(v.landing ? { fetch: keys ? '2  Fetch' : 'Fetch' } : {}),
        leave: 'Leave' }, choose);
      return;
    }
    petPrompt({ leave: keys ? 'Esc  Leave' : 'Leave' }, choose);
    hero.facing += turn(v.yaw - hero.facing) * (1 - Math.exp(-dt * 10));
    if (v.stage === 'walk') {
      if (Math.hypot(v.a.x - v.contact[0], v.a.z - v.contact[1]) < 0.052 &&
          Math.abs(turn(angle(v.a, hero) + Math.PI - v.a.facing)) < 0.38) advance(v, 'pet');
      else if (t > 5) leave();
    } else if (v.stage === 'pet') stroke(v, t, dt);
    else fetchBall(v, t, dt);
    return;
  }
  if (allowed && still >= 1.25 && G.time > after && !hero.walkTo) {
    let best = 2.35;
    for (const a of pets) {
      const d = dist(a, hero);
      if (!petId(a.animal) || d > best || wary(hero, a.animal) || !['come', 'day'].includes(a.bout)
          || a.way.length || a.speed > 0.18 || !paths.open(hero.pos.x, hero.pos.z, a.x, a.z, 0.08)) continue;
      const contact = beside(hero, a);
      if (!paths.open(a.x, a.z, ...contact, a.habits.body)) continue;
      invitation = a;
      best = d;
    }
  }
  const a = invitation;
  if (!a) return petPrompt(null, choose);
  const dog = a.animal.kind === 'dog';
  petPrompt({ meet: (input.touchMode ? '' : 'E   ') + (dog ? 'Dog' : 'Cat') }, choose,
    { x: a.x, z: a.z, y: footing(a.x, a.z) + (dog ? 0.96 : 0.64) });
  if (wasPressed('e')) { spendPress('e'); choose('meet'); }
}
