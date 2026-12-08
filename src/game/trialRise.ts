// The way to the Trial and back (Kenneth's round 15: "Once you begin trial, UI dissapears, and you go into this
// floating thing where your chest goes up first, the rocks kinda go around... you and lift you up, you are floating in
// 0 gravity, chest up going up up, then after a couple seconds of that... screen goes dark and you are teleported to
// the battleplace"; round 16: "float a bit, not much higher then the large floating rock (you float with chest out).
// Then when you are a bit higher or level with rock, you get sucked into it, should be like a cool black hole effect.
// When you complete trial, or die, you get teleported back, you get sucked out of the rock, and the rock moves quick").
// Begin, once the fight is readied (game/trialFight.ts): the page's panels and the world's labels go, the hero is held
// (`Player.seize`) and lain back as he's lifted, his chest leading (`Player.tilt`, `Player.lift`), a pooled light held
// on him, the Waking Stone's shards drawn off it to circle him (`pullShards`), motes rising off him and a swirl of
// light round him, the camera on a shot of its own from low beside him looking up after him (`RISE_SHOT`, whatever the
// view), up till his chest is a little over the stone's middle; then the stone opens into a black hole (`openMaw`) and
// draws him in, shrinking and spinning, light spiralling into it (`DRAWN`); the screen goes dark (`VEIL`), he's put
// down in the Warden's Deep (data/houses/trialsDeep.ts) and it lights again, the panels back. The way back (won,
// fallen, left) goes dark, the trial's foes cleared under it (`onDark`), and lights again on the stone's black hole,
// which throws him out to land before it, the stone spinning hard as it shuts (`THROWN`, `wakeStone`). No flashing:
// the veil comes and goes once, over most of a second. With reduced motion asked for, he isn't lifted, drawn or thrown:
// the screen goes dark and lights again. Each step is a frame's (`updateRise`, from the fight's update), on the game's
// clock.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import type { RoomId } from '../data/houses';
import { STONE } from '../data/houses/trials';
import { CHAMBER } from '../data/trials';
import { faceCamera, settleCamera, showOverlays, showPanels, stageCamera, type Shot } from '../core/renderer';
import { stoneSounds } from '../core/sounds/stone';
import { particles, col } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import { groundHeight } from '../world/ground';
import { openMaw, pullShards, wakeStone } from '../world/trials/stone';
import { rand, TAU } from '../util';
import { intoRoomNow } from './rooms';

/** The rise: how long he's lifted (s), how far over the stone's middle his chest comes (m), how far he's lain back
 *  (rad) and how soon that's done (a share of the rise: his chest leads), how far round he turns as he goes (rad), and
 *  his chest over his feet (m: what the shards circle). */
export const RISE = { for: 2.8, over: 0.7, tilt: 1.15, tiltBy: 0.45, turn: 0.9, chest: 1.25, floats: 0.5 };
/** Drawn into the stone: how long (s), how soon its black hole is open (a share of it), how fast he spins at the end
 *  (rad/s), how small he's gone by then (a share of his size), and the light spiralling in (motes a second). */
export const DRAWN = { for: 1.6, opens: 0.4, spin: 9, shrink: 0.985, motes: 70 };
/** Thrown out of it coming back: how long (s), how high over his line he arcs (m), and how soon its black hole shuts
 *  (a share of it, from its end back). */
export const THROWN = { for: 1.5, arc: 0.9, shuts: 0.55 };
/** The veil: how long it takes to go dark and to light again (s), and how long it holds dark between (s). */
export const VEIL = { dark: 0.8, light: 1.0, hold: 0.4 };
/** The rise's shot, whatever the view: the camera beside him and a little ahead (rad round from his facing as he
 *  rose), this far off (m), this high over the floor at the start and how much of his lift it follows, and how much
 *  higher than his chest it looks as he rises (a share of the lift: looking up after him); how fast it glides on. */
const RISE_SHOT = { round: 2.1, far: 6.5, high: 1.1, follows: 0.6, ahead: 0.25, fov: 50, glide: 1.8 };
/** The light held on him as he rises (a pooled one, its slot held till he's let down): its strength and reach (m),
 *  and how far before his chest it stands, toward the camera (m): up in the cavern's dark he was a black shape. */
const RISE_LIGHT = { strength: 16, reach: 6, before: 1.4 };
/** the swirl of light round him as he rises: motes a second, its reach from his middle (m), how fast round (m/s) */
const SWIRL = { motes: 40, reach: [0.7, 1.3] as const, round: 1.8 };
/** where he's put down before the stone coming back (m in front of it, toward the way in) */
const BEFORE_STONE = 4.2;

/** where the way is: rising, drawn into the stone, going dark, held dark, lighting again, thrown out of the stone
 *  (each its start on the game's clock) */
interface Step { kind: 'rising' | 'drawn' | 'dark' | 'held' | 'light' | 'thrown'; at: number }
interface Way {
  step: Step; to: RoomId; stand: { x: number; z: number; facing: number } | null; done: () => void;
  /** the rise's staged shot (its pos and look moved each frame) and the way he faced as it began */
  shot: Shot | null; facing: number;
  /** thrown out of the stone at the end (the way back, with motion), and what's done once it's dark */
  thrown: boolean; onDark: (() => void) | null;
  /** where he was as he began to be drawn in (his lift, m) */
  from: { lift: number };
}
let way: Way | null = null;
/** the light held on him while he rises, and where it stands */
let riseLight: LightSlot | null = null;
const lightAt = new Vec3();
/** the motes due this frame (a fraction carried), rising off him and swirling round him */
let motesDue = 0, swirlDue = 0;

/** Whether the way to the Trial or back is under way (the fight waits on it). */
export const onTheWay = (): boolean => way !== null;
/** The way's step and how long it's been on it (s), or null (for a harness: `lab trialfight` pictures the rise). */
export const wayStep = (): { kind: Step['kind']; since: number } | null =>
  way && { kind: way.step.kind, since: G.time - way.step.at };

/** Whether the player asked for less motion: he's not lifted, the screen only goes dark and lights again. */
const still = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The page's black veil over the game (made once), as dark as `share` (0 to 1). */
function veil(share: number): void {
  let el = document.getElementById('trial-veil');
  if (!el) {
    el = document.createElement('div');
    el.id = 'trial-veil';
    el.setAttribute('aria-hidden', 'true');
    // (over everything, taking no pointer; only its opacity changes, which the compositor draws alone)
    Object.assign(el.style, {
      position: 'fixed', inset: '0', background: '#000', pointerEvents: 'none', zIndex: '2147483000', opacity: '0',
      willChange: 'opacity',
    });
    document.body.appendChild(el);
  }
  el.style.opacity = String(Math.min(1, Math.max(0, share)));
}

/** the page's panels hidden as the way began, and how each stood (to put back) */
const hidden = new Map<HTMLElement, string>();
/** The page's panels, the world's labels and the engine's panels gone (`on` false) or back. */
function showUi(on: boolean): void {
  showOverlays(on);
  showPanels(on);
  if (!on) {
    for (const el of Array.from(document.body.children) as HTMLElement[]) {
      if (el.id === 'game' || el.id === 'trial-veil' || el.tagName === 'SCRIPT' || hidden.has(el)) continue;
      hidden.set(el, el.style.visibility);
      el.style.visibility = 'hidden';
    }
    return;
  }
  for (const [el, was] of hidden) el.style.visibility = was;
  hidden.clear();
}

/** smooth from 0 to 1 */
const smooth = (u: number): number => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** The hero let down where he is (nothing lifting, laying back, shrinking or holding him), the stone's shards and its
 *  black hole its own again. */
function letDown(): void {
  const p = G.player;
  p.lift = 0;
  p.tilt = 0;
  p.float = 0;
  p.shrink = 0;
  p.drift.x = p.drift.z = 0;
  p.seizedUntil = -1;
  pullShards(null, 0);
  openMaw(0);
  stageCamera(null, true);
  release(riseLight);
  riseLight = null;
}

/** A way begun: the panels gone, `way` set. */
function begin(w: Omit<Way, 'from' | 'facing'>): void {
  showUi(false);
  way = { ...w, facing: G.player.facing, from: { lift: 0 } };
}

/** Begin's way to the Trial: risen from the chamber, drawn into the stone and put down in the Warden's Deep. Resolves
 *  once he's there and the screen is lit again (or the way was cut short: `cutShort`). */
export function riseToDeep(): Promise<void> {
  return new Promise((done) => {
    const lifted = !still();
    if (lifted) {
      G.player.seize(RISE.for + DRAWN.for + VEIL.dark + 1);
      stoneSounds.wake();
    }
    const shot = lifted ? { pos: new Vec3(), look: new Vec3(), fov: RISE_SHOT.fov, glide: RISE_SHOT.glide } : null;
    begin({ step: { kind: lifted ? 'rising' : 'dark', at: G.time }, to: 'trialsDeep', stand: null, done, shot,
      thrown: false, onDark: null });
    if (shot && way) {
      aimShot(way, 0, null);
      stageCamera(shot);
      riseLight = flash({
        color: CHAMBER.core, intensity: RISE_LIGHT.strength, distance: RISE_LIGHT.reach, life: 0.6, hold: Infinity,
        follow: () => lightAt,
      });
    }
  });
}

/** The way back from the Deep: dark (`onDark` then: the trial's foes cleared, unseen), then lit again on the Waking
 *  Stone's black hole, which throws him out before it. */
export function backToChamber(onDark: (() => void) | null = null): Promise<void> {
  return new Promise((done) => {
    const stand = { x: STONE.x, z: STONE.z + BEFORE_STONE, facing: Math.PI };
    begin({ step: { kind: 'dark', at: G.time }, to: 'trials', stand, done, shot: null, thrown: !still(), onDark });
  });
}

/** The way cut short (the hero changed, a run begun): he's let down, the veil gone and the panels back at once. */
export function cutShort(): void {
  if (!way) return;
  const { done, onDark } = way;
  way = null;
  onDark?.();
  letDown();
  veil(0);
  showUi(true);
  done();
}

/** The stone's middle as it floats (m, in the world). */
const stoneMiddle = (): Vec3 => new Vec3(STONE.x, STONE.float, STONE.z);

/** The rise's shot aimed at him as he is, lifted `lift` m: from low beside him, looking up after his chest, or at
 *  `at` (the stone, as he's drawn into it). */
function aimShot(w: Way, lift: number, at: Vec3 | null): void {
  if (!w.shot) return;
  const p = G.player, floor = groundHeight(p.pos.x, p.pos.z), a = w.facing + RISE_SHOT.round;
  w.shot.pos.set(p.pos.x + Math.sin(a) * RISE_SHOT.far, floor + RISE_SHOT.high + lift * RISE_SHOT.follows,
    p.pos.z + Math.cos(a) * RISE_SHOT.far);
  w.shot.look.set(p.pos.x, floor + RISE.chest + lift * (1 + RISE_SHOT.ahead), p.pos.z);
  if (at) w.shot.look.copy(at);
}

/** How high he's lifted for his chest to stand at `y` (m in the world), shrunk by `shrink`. */
function liftFor(y: number, shrink: number): number {
  const p = G.player;
  return y - groundHeight(p.pos.x, p.pos.z) - RISE.chest * (1 - shrink);
}

/** His chest now (m, in the world). */
function chestNow(): Vec3 {
  const p = G.player;
  return new Vec3(p.pos.x + p.drift.x, groundHeight(p.pos.x, p.pos.z) + p.lift + RISE.chest * (1 - p.shrink),
    p.pos.z + p.drift.z);
}

/** Motes rising off him and swirling round him as he rises, `more` times as many. */
function motesRound(chest: Vec3, dt: number, more: number): void {
  motesDue += dt * 26 * more;
  for (; motesDue >= 1; motesDue--) {
    const a = rand(0, TAU), r = rand(0.3, 1.4);
    particles.glow.spawn({
      x: chest.x + Math.sin(a) * r, y: chest.y + rand(-1.4, 0.6), z: chest.z + Math.cos(a) * r,
      vx: rand(-0.05, 0.05), vy: rand(0.6, 1.4), vz: rand(-0.05, 0.05), life: rand(1.2, 2), size: rand(0.025, 0.05),
      sizeEnd: 0.008, color: col(CHAMBER.core, 0.75), colorEnd: col(CHAMBER.vein, 0), gravity: 0, drag: 0.2,
    });
  }
  // (a swirl round his middle: each mote set off along the way round, short-lived, so they streak round him)
  swirlDue += dt * SWIRL.motes * more;
  for (; swirlDue >= 1; swirlDue--) {
    const a = rand(0, TAU), r = rand(SWIRL.reach[0], SWIRL.reach[1]), y = chest.y + rand(-0.9, 0.5);
    particles.glow.spawn({
      x: chest.x + Math.sin(a) * r, y, z: chest.z + Math.cos(a) * r,
      vx: Math.cos(a) * SWIRL.round, vy: rand(0.1, 0.4), vz: -Math.sin(a) * SWIRL.round, life: rand(0.5, 0.9),
      size: rand(0.03, 0.06), sizeEnd: 0.01, color: col(CHAMBER.vein, 0.9), colorEnd: col(CHAMBER.core, 0),
      gravity: 0, drag: 0.4,
    });
  }
}

/** Light spiralling into the stone's black hole, `share` of its fill (0 to 1). */
function spiralIn(dt: number, share: number): void {
  const at = stoneMiddle();
  motesDue += dt * DRAWN.motes * share;
  for (; motesDue >= 1; motesDue--) {
    const a = rand(0, TAU), r = rand(2.2, 4.2), life = rand(0.6, 1);
    // (set off round it and in: gone by the time it reaches it)
    const inward = r / life, round = r * 1.4;
    particles.glow.spawn({
      x: at.x + Math.sin(a) * r, y: at.y + rand(-0.8, 0.8), z: at.z + Math.cos(a) * r,
      vx: -Math.sin(a) * inward * 0.8 + Math.cos(a) * round, vy: 0, vz: -Math.cos(a) * inward * 0.8 - Math.sin(a) * round,
      life, size: rand(0.04, 0.08), sizeEnd: 0.005, color: col(CHAMBER.core, 0.9), colorEnd: col(CHAMBER.vein, 0),
      gravity: 0, drag: 0.6,
    });
  }
}

/** The rise's frame: lifted, laid back and turned, the shards round him, motes and a swirl, the camera after him. */
function rising(w: Way, u: number, dt: number): void {
  const p = G.player, lift = liftFor(STONE.float + RISE.over, 0) * smooth(u) ** 1.4;
  p.lift = lift;
  p.tilt = RISE.tilt * smooth(u / RISE.tiltBy);
  // (weightless: his limbs let go loose and what he holds drifts off, over the first half)
  p.float = smooth(u / RISE.floats);
  p.facing += dt * RISE.turn / RISE.for * (0.4 + 0.6 * smooth(u));
  aimShot(w, lift, null);
  const chest = chestNow();
  // (his light before his chest, toward the camera)
  const toCamera = w.shot ? w.shot.pos.clone().sub(chest).setY(0).normalize() : new Vec3();
  lightAt.copy(chest).addScaledVector(toCamera, RISE_LIGHT.before);
  // (the shards come to him over the first half, and stay)
  pullShards(chest, smooth(u * 2));
  motesRound(chest, dt, 1);
}

/** Drawn into the stone: carried to its middle, shrinking and spinning faster, its black hole open, light spiralling
 *  into it, the shards going with him, the camera turned onto it. */
function drawn(w: Way, u: number, dt: number): void {
  const p = G.player, e = smooth(u) ** 1.6, at = stoneMiddle();
  openMaw(smooth(u / DRAWN.opens));
  p.shrink = DRAWN.shrink * e;
  p.drift.x = (at.x - p.pos.x) * e;
  p.drift.z = (at.z - p.pos.z) * e;
  p.lift = w.from.lift + (liftFor(at.y, p.shrink) - w.from.lift) * e;
  p.facing += dt * DRAWN.spin * e;
  aimShot(w, w.from.lift, new Vec3().copy(chestNow()).lerp(at, smooth(u * 1.5)));
  const chest = chestNow();
  lightAt.copy(chest);
  pullShards(chest, 1 - e);
  motesRound(chest, dt, 1 - e);
  spiralIn(dt, smooth(u / DRAWN.opens));
}

/** Thrown out of the stone coming back: from its middle, growing, on an arc down to where he stands, the black hole
 *  shutting behind him. */
function thrownOut(u: number): void {
  const p = G.player, e = smooth(u), at = stoneMiddle(), k = 1 - e;
  p.shrink = DRAWN.shrink * k * k;
  p.drift.x = (at.x - p.pos.x) * k;
  p.drift.z = (at.z - p.pos.z) * k;
  p.lift = Math.max(0, liftFor(at.y, DRAWN.shrink) * k + THROWN.arc * Math.sin(Math.PI * e));
  p.tilt = RISE.tilt * 0.6 * k;
  p.float = k;
  openMaw(1 - smooth((u - (1 - THROWN.shuts)) / THROWN.shuts));
}

/** Put down in room `to` (where a hero coming in stands, or `stand`), the camera there at once. */
function putDown(to: RoomId, stand: Way['stand']): void {
  letDown();
  intoRoomNow(to);
  if (!stand) return;
  const p = G.player;
  p.walkTo = null;
  p.place(new Vec3(stand.x, groundHeight(stand.x, stand.z), stand.z), stand.facing);
  faceCamera(stand.facing);
  settleCamera(p.pos);
}

/** He's put in the stone's black hole, about to be thrown out of it (the way back, the screen still dark). */
function inTheStone(): void {
  const p = G.player;
  p.seize(VEIL.light + THROWN.for + 1);
  openMaw(1);
  thrownOut(0);
}

/** The way done: the veil gone, the panels back. */
function finish(w: Way): void {
  veil(0);
  letDown();
  showUi(true);
  way = null;
  w.done();
}

/** Each frame while the way is under way (from the fight's update): its step taken on the game's clock. */
export function updateRise(dt: number): void {
  const w = way;
  if (!w) return;
  const since = G.time - w.step.at;
  switch (w.step.kind) {
    case 'rising':
      rising(w, Math.min(1, since / RISE.for), dt);
      if (since >= RISE.for) {
        w.from.lift = G.player.lift;
        w.step = { kind: 'drawn', at: G.time };
      }
      break;
    case 'drawn': {
      drawn(w, Math.min(1, since / DRAWN.for), dt);
      // (the screen goes dark as he's swallowed: the black hole still turning as it does)
      const darkFrom = DRAWN.for - VEIL.dark * 0.5;
      if (since >= darkFrom) veil((since - darkFrom) / VEIL.dark);
      if (since >= darkFrom + VEIL.dark) w.step = { kind: 'held', at: G.time };
      break;
    }
    case 'dark':
      veil(since / VEIL.dark);
      if (since >= VEIL.dark) w.step = { kind: 'held', at: G.time };
      break;
    case 'held':
      veil(1);
      if (G.arena.room !== w.to) {
        w.onDark?.();
        w.onDark = null;
        putDown(w.to, w.stand);
        if (w.thrown) inTheStone();
      }
      if (since >= VEIL.hold) {
        w.step = { kind: 'light', at: G.time };
        if (!w.thrown) showUi(true);
      }
      break;
    case 'light':
      veil(1 - since / VEIL.light);
      if (since < VEIL.light) break;
      veil(0);
      if (!w.thrown) {
        finish(w);
        break;
      }
      // (lit on the black hole: it throws him out, the stone spinning hard as it shuts)
      w.step = { kind: 'thrown', at: G.time };
      wakeStone();
      break;
    case 'thrown':
      thrownOut(Math.min(1, since / THROWN.for));
      if (since >= THROWN.for) finish(w);
      break;
  }
}
