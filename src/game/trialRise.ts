// The way to the Trial and back (Kenneth's round 15: "Once you begin trial, UI dissapears, and you go into this
// floating thing where your chest goes up first, the rocks kinda go around... you and lift you up, you are floating in
// 0 gravity, chest up going up up, then after a couple seconds of that... screen goes dark and you are teleported to
// the battleplace"). Begin, once the fight is readied (game/trialFight.ts): the page's panels and the world's labels
// go, the hero is held (`Player.seize`) and lain back as he's lifted, his chest leading (`Player.tilt`, `Player.lift`),
// a pooled light held on him, the Waking Stone's shards drawn off it to circle him (`pullShards`), motes rising with
// him, the camera on a shot of its own from low beside him looking up after him (`RISE_SHOT`, whatever the view);
// then the screen goes dark (`VEIL`), he's put down in the Warden's Deep (data/houses/trialsDeep.ts) and it lights
// again, the panels back. The way back (won, fallen, left) goes dark and lights again before the stone. No flashing:
// the veil comes and goes once, over most of a second. With reduced motion asked for, he isn't lifted: the screen goes
// dark and lights again. Each step is a frame's (`updateRise`, from the fight's update), on the game's clock.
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
import { pullShards } from '../world/trials/stone';
import { rand, TAU } from '../util';
import { intoRoomNow } from './rooms';

/** The rise: how long he's lifted (s), how high (m), how far he's lain back (rad) and how soon that's done (a share of
 *  the rise: his chest leads), how far round he turns as he goes (rad), and his chest over his feet (m: what the
 *  shards circle). */
export const RISE = { for: 3.6, high: 5.2, tilt: 1.2, tiltBy: 0.45, turn: 0.9, chest: 1.25 };
/** The veil: how long it takes to go dark and to light again (s), and how long it holds dark between (s). */
export const VEIL = { dark: 0.8, light: 1.0, hold: 0.4 };
/** The rise's shot, whatever the view: the camera beside him and a little ahead (rad round from his facing as he
 *  rose), this far off (m), this high over the floor at the start and how much of his lift it follows, and how much
 *  higher than his chest it looks as he rises (a share of the lift: looking up after him); how fast it glides on. */
const RISE_SHOT = { round: 2.1, far: 6, high: 1.1, follows: 0.6, ahead: 0.25, fov: 50, glide: 1.8 };
/** The light held on him as he rises (a pooled one, its slot held till he's let down): its strength and reach (m),
 *  and how far before his chest it stands, toward the camera (m): up in the cavern's dark he was a black shape. */
const RISE_LIGHT = { strength: 16, reach: 6, before: 1.4 };
/** where he's put down before the stone coming back (m in front of it, toward the way in) */
const BEFORE_STONE = 4.2;

/** where the way is: rising, going dark, held dark, lighting again (each its start on the game's clock) */
interface Step { kind: 'rising' | 'dark' | 'held' | 'light'; at: number }
interface Way {
  step: Step; to: RoomId; stand: { x: number; z: number; facing: number } | null; done: () => void;
  /** the rise's staged shot (its pos and look moved each frame) and the way he faced as it began */
  shot: Shot | null; facing: number;
}
let way: Way | null = null;
/** the light held on him while he rises, and where it stands */
let riseLight: LightSlot | null = null;
const lightAt = new Vec3();
/** the motes due to rise with him this frame (a fraction carried) */
let motesDue = 0;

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

/** The hero let down where he is (nothing lifting, laying back or holding him), the stone's shards its own again. */
function letDown(): void {
  const p = G.player;
  p.lift = 0;
  p.tilt = 0;
  p.seizedUntil = -1;
  pullShards(null, 0);
  stageCamera(null, true);
  release(riseLight);
  riseLight = null;
}

/** Begin's way to the Trial: risen from the chamber and put down in the Warden's Deep. Resolves once he's there and the
 *  screen is lit again (or the way was cut short: `cutShort`). */
export function riseToDeep(): Promise<void> {
  return new Promise((done) => {
    showUi(false);
    const lifted = !still();
    if (lifted) {
      G.player.seize(RISE.for + VEIL.dark + 1);
      stoneSounds.wake();
    }
    const shot = lifted ? { pos: new Vec3(), look: new Vec3(), fov: RISE_SHOT.fov, glide: RISE_SHOT.glide } : null;
    way = { step: { kind: lifted ? 'rising' : 'dark', at: G.time }, to: 'trialsDeep', stand: null, done, shot,
      facing: G.player.facing };
    if (shot) {
      aimShot(way, 0);
      stageCamera(shot);
      riseLight = flash({
        color: CHAMBER.core, intensity: RISE_LIGHT.strength, distance: RISE_LIGHT.reach, life: 0.6, hold: Infinity,
        follow: () => lightAt,
      });
    }
  });
}

/** The way back from the Deep: dark, then lit again before the Waking Stone in the chamber. */
export function backToChamber(): Promise<void> {
  return new Promise((done) => {
    showUi(false);
    const stand = { x: STONE.x, z: STONE.z + BEFORE_STONE, facing: Math.PI };
    way = { step: { kind: 'dark', at: G.time }, to: 'trials', stand, done, shot: null, facing: G.player.facing };
  });
}

/** The way cut short (the hero changed, a run begun): he's let down, the veil gone and the panels back at once. */
export function cutShort(): void {
  if (!way) return;
  const done = way.done;
  way = null;
  letDown();
  veil(0);
  showUi(true);
  done();
}

/** The rise's shot aimed at him as he is, lifted `lift` m: from low beside him, looking up after his chest. */
function aimShot(w: Way, lift: number): void {
  if (!w.shot) return;
  const p = G.player, floor = groundHeight(p.pos.x, p.pos.z), a = w.facing + RISE_SHOT.round;
  w.shot.pos.set(p.pos.x + Math.sin(a) * RISE_SHOT.far, floor + RISE_SHOT.high + lift * RISE_SHOT.follows,
    p.pos.z + Math.cos(a) * RISE_SHOT.far);
  w.shot.look.set(p.pos.x, floor + RISE.chest + lift * (1 + RISE_SHOT.ahead), p.pos.z);
}

/** The rise's frame: lifted, laid back and turned, the shards round him, motes rising off him, the camera after him. */
function rising(w: Way, u: number, dt: number): void {
  const p = G.player, lift = RISE.high * smooth(u) ** 1.4;
  p.lift = lift;
  p.tilt = RISE.tilt * smooth(u / RISE.tiltBy);
  p.facing += dt * RISE.turn / RISE.for * (0.4 + 0.6 * smooth(u));
  aimShot(w, lift);
  const chest = new Vec3(p.pos.x, groundHeight(p.pos.x, p.pos.z) + lift + RISE.chest, p.pos.z);
  // (his light before his chest, toward the camera)
  const toCamera = w.shot ? w.shot.pos.clone().sub(chest).setY(0).normalize() : new Vec3();
  lightAt.copy(chest).addScaledVector(toCamera, RISE_LIGHT.before);
  // (the shards come to him over the first half, and stay)
  pullShards(chest, smooth(u * 2));
  motesDue += dt * 26;
  for (; motesDue >= 1; motesDue--) {
    const a = rand(0, TAU), r = rand(0.3, 1.4);
    particles.glow.spawn({
      x: chest.x + Math.sin(a) * r, y: chest.y + rand(-1.4, 0.6), z: chest.z + Math.cos(a) * r,
      vx: rand(-0.05, 0.05), vy: rand(0.6, 1.4), vz: rand(-0.05, 0.05), life: rand(1.2, 2), size: rand(0.025, 0.05),
      sizeEnd: 0.008, color: col(CHAMBER.core, 0.75), colorEnd: col(CHAMBER.vein, 0), gravity: 0, drag: 0.2,
    });
  }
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

/** Each frame while the way is under way (from the fight's update): its step taken on the game's clock. */
export function updateRise(dt: number): void {
  const w = way;
  if (!w) return;
  const since = G.time - w.step.at;
  switch (w.step.kind) {
    case 'rising': {
      rising(w, Math.min(1, since / RISE.for), dt);
      // (the screen goes dark through his rise's last moments: he's still going up as it does)
      const darkFrom = RISE.for - VEIL.dark * 0.6;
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
      if (G.arena.room !== w.to) putDown(w.to, w.stand);
      if (since >= VEIL.hold) {
        w.step = { kind: 'light', at: G.time };
        showUi(true);
      }
      break;
    case 'light':
      veil(1 - since / VEIL.light);
      if (since >= VEIL.light) {
        veil(0);
        way = null;
        w.done();
      }
      break;
  }
}
