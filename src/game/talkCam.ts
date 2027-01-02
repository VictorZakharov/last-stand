// The camera while one of the village's folk is talked to: flown from the hero's view to a shot of him at his work, as
// the war table's is to its map (ui/warTableMotion.ts), and back as the talk ends. The hero stands where he stood, out
// of the picture while the camera is by him, and the one talked to looks into it (`G.talkEye`).
import { smoother } from '../core/flight';
import { cameraStaged, stageCamera, stagedOn, takeZoom, viewSettled, type Shot } from '../core/renderer';
import { CAMERA } from '../data/balance';
import { TALK_SHOTS, type Place, type TalkShot } from '../data/talkShots';
import type { VillageObject } from '../data/village';
import { PerspectiveCamera, Ray, Vec3, type Node } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import { G } from '../state';
import { reducedMotion } from '../ui/kit/motion';
import { damp } from '../util';
import { castleBodies } from '../world/castle/talking';
import { firstBetween, gatherNear, type Near } from '../world/drawnNear';
import { headOf, walkerOf } from './folkPlaces';
import { broughtNearer, nearest, settledIn } from './talkZoom';

/** the flights in and out (s), and the glide that takes up what the view moved by meanwhile */
const FLIGHT = { in: 1.1, out: 0.9, settle: 0.25 } as const;
/** a shot flown frame by frame by itself: the staged camera is where it says at once */
const AT_ONCE = 1e6;
/** with the hero this far from where he was talked to, the view is his at once (m): another room, another place */
const GONE = 3;
/** the shape of screen the shots are framed for, and the widest a narrower one may open them (degrees) */
const FRAMED = 16 / 9;
const WIDEST = 58;
/** upright: how far off his face the camera stands (m), or as far as his head needs to be `beside` it from both edges (m:
 *  Odo leans as he talks, and his hat's brim came 1% from a phone's), how high up the screen his face is (of half its height), or
 *  lower for his hat's top to be no higher than `crown`, and the field of view (degrees) */
const UPRIGHT = { far: 1.55, beside: 0.055, high: 0.5, crown: 0.9, fov: 52 };
/** the hero is left out of the picture with the camera this near him (m), across the floor */
const BESIDE = 1.15;
/** a partner this near the way from the camera to the one talked to is in it, his staff held out with him (m) */
const IN_THE_WAY = 0.9;
/** the share of the flight past which he's left out of it wherever he stands: the shot may be across him */
const PAST_HIM = 0.55;
/** one who walks about his work (Odo, Bertram) is followed once he's this far from where his shot has him (m), as he
 *  comes to a stand, the camera turned after him this fast (`damp`'s rate); `close`, on an upright screen, which his face fills */
const FOLLOW = { slack: 0.25, close: 0.04, rate: 5 };
/** one talked to away from his place (Hollis at his shelves, Bertram sweeping): seen from this far before him, this far to
 *  his side, the eye as high as his face and what it looks at this far under it, his face this far over the joint his
 *  head turns on, or this high over his floor where he has none yet, and how far one with no shot of his own is taken to reach (m) */
const AWAY = { far: 1.75, side: 0.35, under: 0.22, face: 0.09, high: 1.62, reach: { up: 0.26, side: 0.2 } };
/** the ways round him tried for that, off the way to the hero (rad), and how near it may stand, for one with nothing
 *  between; and how far in from the room's walls it's kept (m) */
const ROUND = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35];
const NEARER = 1.35;
const OFF_WALL = 0.3;

/** how fast the lens comes in on him as the wheel turns (`damp`'s rate), and how near its mark it's there */
const NEARING = { rate: 9, there: 0.002 };

const RAD = Math.PI / 180;

let framed: { hero: typeof G.player; idle: boolean; him: VillageObject; shot: TalkShot; w: number; h: number } | null = null;

/** A place the camera stands at, what it looks at and its field of view. */
interface View { pos: Vec3; look: Vec3; fov: number }
/** where the flight in began, and the hero then: the flight out goes back there */
let left: { view: View; hero: Vec3 } | null = null;
/** the flight under way: how far through (0 to 1), and where it goes and comes from */
let flight: { t: number; time: number; from: View; to: View } | null = null;
/** when the camera came to him (the game's clock, s), or null still on its way */
let landedAt: number | null = null;
let returning: { hero: typeof G.player } | null = null;
/** the shot the camera has from here */
let shown: Shot | null = null;

const roomOf = (o: VillageObject) => (o.room && G.arena.room === o.room ? G.arena.rooms?.[o.room]?.group : undefined);

/** what of the room could come between a talk's camera and the face: this far about it (m), at its height alone, as the
 *  camera is at the face's own */
const ABOUT_FACE = { aside: 2.1, under: 0.01, over: 0.01 };
/** how far to either side of his face nothing may stand either (m): a horse beside the groom swings its head that far */
const ROOM_BESIDE = [0, 0.26, -0.26];
/** Whether nothing `near` stands between his face at `from` and an eye at `to` (the world's), nor close by the way. */
function clearTo(near: Near, from: Vec3, to: Vec3, sides = ROOM_BESIDE): boolean {
  const across = new Vec3(to.z - from.z, 0, from.x - to.x).normalize();
  return sides.every((beside) => !firstBetween(near, from.clone().addScaledVector(across, beside), to.clone().addScaledVector(across, beside), 0));
}

/** Tobin keeps the brush against the horse while he talks. Allow the sleeve
 * and its swing room between his mouth and the eye, even on a low stroke. */
function pastSleeve(root: Node, head: Node): ((eye: Vec3) => boolean) | undefined {
  const wrist = root.getObjectByName('right wrist');
  if (!wrist?.parent) return;
  const elbow = wrist.parent.getWorldPosition(new Vec3()), hand = wrist.getWorldPosition(new Vec3());
  const mouth = head.getWorldPosition(new Vec3()).add(new Vec3(0, 0.045, 0));
  if (Math.max(hand.y, elbow.y) < mouth.y - 0.18) return;
  const ray = new Ray(mouth);
  const sleeve = [0, 0.25, 0.5, 0.75, 1].map(u => elbow.clone().lerp(hand, u));
  return eye => {
    ray.lookAt(eye);
    return sleeve.every(point => ray.distanceToPoint(point) > 0.13);
  };
}

/** His shot: his own at his place, or away from it (and for one with no place of his own, as Highwarden's folk) one from before him, from the hero's side as far as his room lets it. */
function shotOf(him: VillageObject, group: Node): TalkShot {
  const own = TALK_SHOTS[him.id] as TalkShot | undefined, root = walkerOf(him);
  const [x, z] = root ? [root.position.x, root.position.z] : him.at;
  if (own && Math.hypot(x - own.met[0], z - own.met[2]) < own.within) return own;
  const hero = group.worldToLocal(G.player.pos.clone());
  const toHero = Math.atan2(hero.x - x, hero.z - z);
  // A worker at the desk, forge or stable can't turn their hips to a
  // visitor behind them without dragging their hands through the job.
  // Stay on the visitor's side where possible, within an easy head turn.
  const worker = root && castleBodies.get(him.id) === root;
  const yaw = worker ? root.rotation.y : toHero;
  const delta = Math.atan2(Math.sin(toHero - yaw), Math.cos(toHero - yaw));
  const bearing = yaw + Math.max(-0.62, Math.min(0.37, delta));
  const { half: [hx, hz], bounds: { x0, x1, z0, z1 } = { x0: -hx, x1: hx, z0: -hz, z1: hz } } = HOUSES[him.room!];
  // (Highwarden's courts, walls and upper floor lie over its rooms' own level: read from that, a talk showed their legs)
  const floor = root?.position.y ?? him.floor ?? 0;
  const joint = headOf(him);
  const high = joint ? group.worldToLocal(joint.getWorldPosition(new Vec3())).y + AWAY.face : floor + AWAY.high;
  const face: Place = [x, high, z];
  const kept = (v: number, from: number, to: number): number => Math.max(from + OFF_WALL, Math.min(to - OFF_WALL, v));
  const sleeve = worker && him.id === 'stablehand' && joint ? pastSleeve(root, joint) : undefined;
  const angles = sleeve ? [...ROUND, 0.22, -0.22, 0.68, -0.68, 1.12, -1.12] : ROUND;
  const shots = [AWAY.far, NEARER].flatMap((far) => angles.map((round): TalkShot => {
    const fx = Math.sin(bearing + round), fz = Math.cos(bearing + round);
    const beside = (d: number, y: number): Place => [x + fx * d + fz * AWAY.side, y, z + fz * d - fx * AWAY.side];
    const [ex, ey, ez] = beside(far, high);
    return { reach: AWAY.reach, met: [x, floor, z], within: 0, ...own, eye: [kept(ex, x0, x1), ey, kept(ez, z0, z1)], at: beside(0, high - AWAY.under), fov: 42, face,
      pins: {} };
  }));
  const off = ({ eye }: TalkShot): number => Math.hypot(eye[0] - x, eye[2] - z);
  const far = shots.filter((shot) => off(shot) > NEARER - 0.05), from = group.localToWorld(new Vec3(...face));
  const [near] = gatherNear(group, [from], ABOUT_FACE, root);
  // Try both distances within the worker’s field of view before moving
  // to a more oblique angle to see past a post or another character.
  if (worker) {
    const oblique = ({ eye }: TalkShot) =>
      Math.cos(Math.atan2(eye[0] - x, eye[2] - z) - yaw) < 0.65 ? 1 : 0;
    far.sort((a, b) => oblique(a) - oblique(b));
  }
  const clear = (sides?: number[], free?: (to: Vec3) => boolean) => far.find(({ eye }) => {
    const to = group.localToWorld(new Vec3(...eye));
    return (!free || free(to)) && clearTo(near, from, to, sides);
  });
  if (sleeve) {
    // He cannot pivot his body away from the horse. Prefer a clear
    // sightline near his forward axis to a wide shot around the stall.
    const front = ({ eye }: TalkShot) => Math.cos(Math.atan2(eye[0] - x, eye[2] - z) - yaw);
    far.sort((a, b) => front(b) - front(a));
    const open = far.find(shot => {
      if (front(shot) < 0.78) return false;
      const to = group.localToWorld(new Vec3(...shot.eye));
      return sleeve(to) && clearTo(near, from, to, [0, 0.14, -0.14]);
    }) ?? clear(undefined, sleeve) ?? clear([0], sleeve);
    if (open) return open;
  }
  return clear() ?? clear([0]) ?? shots[0];
}

/** The shot for the screen as it is: opened up on a narrower one, so what's framed across it stays, and on an upright
 *  one his face over the words. */
function fitted({ eye, at, fov, face, reach }: TalkShot, aspect: number): { eye: Vec3; at: Vec3; fov: number } {
  if (aspect >= 1) {
    const open = 2 * Math.atan((Math.tan((fov / 2) * RAD) * FRAMED) / aspect) / RAD;
    return { eye: new Vec3(...eye), at: new Vec3(...at), fov: Math.min(WIDEST, Math.max(fov, open)) };
  }
  const his = new Vec3(...face), from = new Vec3(...eye);
  const open = Math.tan((UPRIGHT.fov / 2) * RAD), far = Math.max(UPRIGHT.far, (reach.side + UPRIGHT.beside) / (open * aspect));
  const pos = from.sub(his).normalize().multiplyScalar(far).add(his);
  const half = open * far;
  const down = Math.min(half * UPRIGHT.high, half * UPRIGHT.crown - reach.up);
  return { eye: pos, at: his.setY(his.y - down), fov: UPRIGHT.fov };
}

function hold({ pos, look, fov }: View): void {
  shown = { pos, look, fov, worldArms: true, glide: AT_ONCE, leave: left ? FLIGHT.settle : FLIGHT.out };
  stageCamera(shown);
}

/** The camera's view now, looking at the point of its way nearest `at`: it turns to him by the way it already looks. */
function viewNow(at: Vec3): View {
  const { position, quaternion, fov } = G.camera;
  const ahead = new Vec3(0, 0, -1).applyQuaternion(quaternion);
  const far = Math.max(1, at.clone().sub(position).dot(ahead));
  return { pos: position.clone(), look: ahead.multiplyScalar(far).add(position), fov };
}

/** how far off his shot's place he's followed to now (m, his room's floor) */
const strayed = { x: 0, z: 0 };

/** `strayed` brought on toward where he is (`dt` null: there at once); whether it moved. */
function follow(dt: number | null): boolean {
  const root = framed && walkerOf(framed.him);
  const [x, , z] = framed?.shot.face ?? [0, 0, 0];
  const dx = root ? root.position.x - x : 0, dz = root ? root.position.z - z : 0;
  // (less of it the nearer he's brought: up close it put his hat under the questions)
  const off = Math.hypot(dx, dz), slack = (innerWidth < innerHeight ? FOLLOW.close : FOLLOW.slack) * (1 - talkNearer());
  const share = off > slack ? 1 - slack / off : 0;
  const by = dt === null ? 1 : 1 - Math.exp(-FOLLOW.rate * dt);
  const mx = (dx * share - strayed.x) * by, mz = (dz * share - strayed.z) * by;
  strayed.x += mx;
  strayed.z += mz;
  return Math.abs(mx) + Math.abs(mz) > 1e-5;
}

/** `place` as far off as he has strayed. */
const after = ([x, y, z]: Place): Place => [x + strayed.x, y, z + strayed.z];

/** how many times nearer than his shot he's brought by the wheel or a pinch, now and as asked, and the most he may be */
const closer = { now: 1, to: 1, most: 1 };

/** The wheel's or a pinch's `notches` (in: less than 0), wherever the pointer is: nothing else on the screen takes them. */
function zoomOnHim(notches: number): void {
  closer.to = Math.min(closer.most, Math.max(1, closer.to / CAMERA.zoomStep ** notches));
}
function onWheel(e: WheelEvent): void {
  e.preventDefault();
  e.stopPropagation();
  zoomOnHim(Math.sign(e.deltaY));
}
function zooms(on: boolean): void {
  takeZoom(on ? zoomOnHim : null);
  if (on) window.addEventListener('wheel', onWheel, { capture: true, passive: false });
  else window.removeEventListener('wheel', onWheel, { capture: true });
}

/** The lens brought on toward where the wheel has it; whether it moved. */
function comeNearer(dt: number): boolean {
  if (closer.now === closer.to) return false;
  closer.now = reducedMotion() ? closer.to : damp(closer.now, closer.to, NEARING.rate, dt);
  if (Math.abs(closer.now - closer.to) < NEARING.there) closer.now = closer.to;
  return true;
}

/** His shot in the world, for the screen as it is and where he is: the camera turned after him, or on an upright screen
 *  moved with him, his face filling it. */
function landing(): View | null {
  const group = framed && roomOf(framed.him);
  if (!framed || !group) return null;
  framed.w = innerWidth;
  framed.h = innerHeight;
  const { shot } = framed, upright = innerWidth < innerHeight;
  const seen = { ...shot, at: after(shot.at), face: after(shot.face), eye: upright ? after(shot.eye) : shot.eye };
  const aspect = innerWidth / innerHeight, whole = fitted(seen, aspect), face = new Vec3(...seen.face);
  closer.most = nearest(whole, face, seen.reach, aspect);
  closer.to = Math.min(closer.to, closer.most);
  const { eye, at, fov } = broughtNearer(whole, face, seen.reach, closer.now, aspect);
  const view = { pos: group.localToWorld(eye), look: group.localToWorld(at), fov };
  G.talkEye = view.pos.clone();
  lens.fov = fov;
  lens.aspect = innerWidth / innerHeight;
  lens.position.copy(view.pos);
  lens.lookAt(view.look);
  lens.updateProjectionMatrix();
  lens.updateMatrixWorld();
  lens.matrixWorldInverse.copy(lens.matrixWorld).invert();
  return view;
}
/** the camera as it stands once there: what's pinned to the room is up at its place from the talk's first frame */
const lens = new PerspectiveCamera(40, 1, 0.3, 100);

/** The view as it is now kept to come back to: a film of `him` is to have the camera before his talk does. */
export function leaveView(him: VillageObject): void {
  const group = roomOf(him);
  const high = (walkerOf(him)?.position.y ?? him.floor ?? 0) + AWAY.high - AWAY.under;
  if (group) left = { view: viewNow(group.localToWorld(new Vec3(him.at[0], high, him.at[1]))), hero: G.player.pos.clone() };
}

/** A talk with `him` begun, the camera flown to him (`cut`: there at once, from a film's last shot), or none (null). */
export function frameTalk(him: VillageObject | null, cut = false): void {
  if (!him) {
    G.talkEye = null;
    if (!framed) return;
    const { hero, idle } = framed;
    framed = null;
    zooms(false);
    hero.idle = idle;
    hero.show(true);
    if (reducedMotion() || !stagedOn(shown)) {
      if (stagedOn(shown)) stageCamera(null, true);
      flight = left = null;
      return;
    }
    returning = { hero };
    if (left) flight = { t: 0, time: FLIGHT.out, from: viewNow(left.hero), to: left.view };
    else stageCamera(null);
    return;
  }
  if (framed || !roomOf(him)) return;
  const hero = G.player;
  framed = { hero, idle: hero.idle, him, shot: shotOf(him, roomOf(him)!), w: 0, h: 0 };
  closer.now = closer.to = 1;
  zooms(true);
  hero.walkTo = null;
  hero.vel.set(0, 0, 0);
  hero.idle = true;
  follow(null);
  const to = landing()!, from = viewNow(to.look);
  // (talked to again on the way back: the view to return to is still the one left first)
  // (after a film it's the one left as that began, `leaveView`)
  if (!cut && (!returning || !left)) left = { view: from, hero: hero.pos.clone() };
  returning = null;
  flight = cut || reducedMotion() ? null : { t: 0, time: FLIGHT.in, from, to };
  landedAt = flight ? null : G.time;
  hold(flight ? from : to);
}

/** The flight's next frame: he's looked at all the way, never turned away from. */
function fly(dt: number): void {
  if (!flight) return;
  flight.t = Math.min(1, flight.t + dt / flight.time);
  const { from, to, t } = flight, share = smoother(t);
  hold({ pos: from.pos.clone().lerp(to.pos, share), look: from.look.clone().lerp(to.look, share), fov: from.fov + (to.fov - from.fov) * share });
  if (t < 1) return;
  flight = null;
  landedAt ??= G.time;
}

/** The way back: to the view as it was left, moved with the hero, then the view's own. */
function flyBack(dt: number): void {
  if (!returning || !left || !flight) return;
  const { hero } = returning;
  const moved = hero.pos.clone().sub(left.hero);
  const gone = hero !== G.player || G.mode !== 'menu' || moved.length() > GONE;
  if (gone || !stagedOn(shown)) {
    if (stagedOn(shown)) stageCamera(null, true);
    flight = left = null;
    return;
  }
  flight.to = { ...left.view, pos: left.view.pos.clone().add(moved), look: left.view.look.clone().add(moved) };
  fly(dt);
  if (flight) return;
  stageCamera(null);
  left = null;
}

const _at = new Vec3();
/** Where what stands for `offer` is on the screen once the camera is there (css px), or none. */
export function pinnedAt(offer: string): { x: number; y: number } | null {
  const place = framed?.shot.pins[offer];
  const group = framed && roomOf(framed.him);
  if (!place || !group) return null;
  group.localToWorld(_at.set(...place)).applyMatrix4(lens.matrixWorldInverse);
  _at.z = Math.min(-0.01, _at.z);
  _at.applyMatrix4(lens.projectionMatrix);
  return { x: ((_at.x + 1) * innerWidth) / 2, y: ((1 - _at.y) * innerHeight) / 2 };
}

/** How far he's been brought nearer than his shot by the wheel (0 to 1): what's pinned to his room leaves the picture. */
export const talkNearer = (): number => settledIn(closer.now, closer.most);
/** Whether the one talked to may walk or be brought nearer, and the camera and what's pinned to his room with him. */
export const talkFollows = (): boolean => !!framed;
/** Whether a hero at `pos` stands between the talk's camera and the one talked to, or his staff may: a partner there is
 *  left out of the picture as this game's own hero is, what he holds and its light with him. */
export function inTalkShot(pos: Vec3): boolean {
  const group = framed && roomOf(framed.him);
  if (!framed || !group || (flight && flight.t < PAST_HIM)) return false;
  const eye = lens.position, him = group.localToWorld(new Vec3(...after(framed.shot.face)));
  const wayX = him.x - eye.x, wayZ = him.z - eye.z, long = wayX * wayX + wayZ * wayZ;
  const along = Math.min(1, Math.max(0, ((pos.x - eye.x) * wayX + (pos.z - eye.z) * wayZ) / long));
  return Math.hypot(pos.x - eye.x - wayX * along, pos.z - eye.z - wayZ * along) < IN_THE_WAY;
}
/** How long the camera has been on him (s): what he offers and what can be asked wait for it. */
export const sinceLanding = (): number => (landedAt === null ? 0 : G.time - landedAt);
/** Whether a talk has the camera, or is still giving it back. */
export const talkFilmed = (): boolean => !!framed || (!!returning && !!flight);
/** Whether the hero has been taken out of the room a talk is framed in (a run begun by the party's host). */
export const talkLeft = (): boolean => !!framed && (G.mode !== 'menu' || !roomOf(framed.him));

/** A frame of the talk's camera: refitted as the window changes, the hero left out of the picture while it's by him. */
export function talkCamera(dt: number): void {
  if (framed && (framed.w !== innerWidth || framed.h !== innerHeight)) {
    const to = landing();
    if (to && stagedOn(shown)) {
      flight = null;
      landedAt ??= G.time;
      hold(to);
    }
  }
  if (framed && stagedOn(shown)) {
    const strays = follow(dt), nearing = comeNearer(dt);
    const to = strays || nearing ? landing() : null;
    if (to && flight) flight.to = to;
    else if (to) hold(to);
    fly(dt);
  }
  if (returning && flight) flyBack(dt);
  if (returning && !flight && (returning.hero !== G.player || cameraStaged() || viewSettled())) {
    if (!cameraStaged()) returning.hero.show(true);
    returning = null;
  }
  const hero = framed?.hero ?? returning?.hero;
  if (!hero) return;
  const { x, z } = G.camera.position;
  const there = framed ? flight?.t ?? 1 : flight ? 1 - flight.t : 0;
  hero.show(there < PAST_HIM && Math.hypot(x - hero.pos.x, z - hero.pos.z) > BESIDE);
}
