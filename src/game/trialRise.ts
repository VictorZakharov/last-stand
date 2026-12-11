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
// down in the Guardian's Deep (data/houses/trialsDeep.ts) and it lights again, the panels back. The way back (won,
// fallen, left) goes dark, the trial's foes cleared under it (`onDark`), and lights again on the stone's black hole,
// which throws him out to land before it, the stone spinning hard as it shuts (`THROWN`, `wakeStone`). No flashing:
// the veil comes and goes once, over most of a second. With reduced motion asked for, he isn't lifted, drawn or thrown:
// the screen goes dark and lights again. Each step is a frame's (`updateRise`, from the fight's update), on the game's
// clock. Round 18 (Kenneth: "Its too zommed in, cant quite see the full pictue, its like a cutseen right of sorts"):
// both ways are shots of a short cutscene, wide on him and the stone together and turning slowly round them
// (`RISE_SHOT`, `THROWN_SHOT`), the way back's eased into his own view at its end, never cut; Space, Enter or a click
// skips either (E held, `sceneSkip.ts`). The camera is this game's own: in co-op each player's is his. Round 19 (the return as a
// cinematic): lit on the stone whole, its cracks spread glowing over it as it shudders and the light at it swells
// (`EMERGE`, `crackStone`), then it bursts, shards and dust thrown out of it, and he's thrown out to land on a knee
// and a fist (`Player.land`, entities/landPose.ts), dust round him, and rises; one swell of light, never a flash.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import type { RoomId } from '../data/houses';
import { STONE } from '../data/houses/trials';
import { CHAMBER } from '../data/trials';
import {
  darkenFrame, faceCamera, frameDarkened, settleCamera, showOverlays, showPanels, stageCamera, type Shot,
} from '../core/renderer';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { showSkip } from '../ui/sceneSkipPanel';
import { stoneSounds } from '../core/sounds/stone';
import { cutWaySounds, playWaySound } from '../core/sounds/trialWay';
import { particles, col } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import { groundHeight } from '../world/ground';
import { crackStone, openMaw, pullShards, wakeStone } from '../world/trials/stone';
import { rand, TAU } from '../util';
import { intoRoomNow } from './rooms';
import { walkLength } from '../world/walkPath';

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
/** The way back's burst (round 19): how long the stone cracks before it bursts (s), how much more its light swells
 *  at the burst (times its strength) and how long that dies away (s), its shards and dust (how many), when in his throw
 *  he gathers for the landing (a share of it), how long he holds the landing (s) and how long he takes to rise (s), and how far the burst
 *  opens its black hole (a share: the stone stays seen round the rent). */
export const EMERGE = { cracks: 1.4, swell: 1.4, fades: 0.9, shards: 34, dust: 46, gathers: 0.72, hold: 0.55, rise: 0.6, maw: 0.45 };
/** The burst left out, a harness's canary (`lab trialshots --canary`): lit on the black hole, thrown out at once and
 *  standing as he lands, as before round 19. What the burst did, for the harness: how many bursts, and the light's
 *  strength held on him now (its swell). */
export const EMERGE_HOLD = { plain: false, bursts: 0 };
/** The light held on him now (its strength, 0 with none held): `lab trialshots` reads its swell. */
export const heldLight = (): number => (riseLight && riseLight.life > 0 ? riseLight.light.intensity : 0);
/** The veil: how long it takes to go dark and to light again (s), and how long it holds dark between (s). */
export const VEIL = { dark: 0.8, light: 1.0, hold: 0.4 };
/** The rise's shot, whatever the view: a wide one on him and the stone side by side, from square to the line between
 *  them, on the side away from the tunnel's mouth (rad round), turning slowly round them as he rises and is drawn in
 *  (rad over the whole way). How far from between them it stands (m: at the start, wide, and as he reaches the stone),
 *  how high over the floor (m, at the start and at the end), what it looks at (a share of the way from his chest to
 *  the stone), its lens and how fast it glides on. Within 13 m of the island's middle at its farthest, out over the
 *  drop and clear of the island's rocks by its height: the cavern's walls stand 47 m out. */
export const RISE_SHOT = {
  round: Math.PI / 2, turn: 0.45, far: [11, 8.5] as readonly [number, number], high: [3.6, 5] as const, toStone: 0.3, fov: 50,
  glide: 1.4, reach: 13,
};
/** The way back's shot: the stone revealed wide as the screen lights (rad round from the line from the stone to where
 *  he lands, from that side, m from the stone and over the floor), drawn in onto him as he lands (m from between them,
 *  over the floor), turning as it goes (rad), and the views given back with a glide at the end (s: `back`). */
export const THROWN_SHOT = { back: 1.8, round: 0.75, far: [11, 8.2] as readonly [number, number], high: [4.2, 2.4] as const, turn: 0.35, fov: 50, glide: 1.6 };
/** the shots as they were before round 18, a harness's canary (`holdOldShots`): close beside him, and the views cut
 *  back to at the end */
let oldShots = false;
/** the shots' reaches as they are, put back after the canary */
const SHOT_REACH = { rise: RISE_SHOT.far, back: THROWN_SHOT.far };

/** The shots as they were before round 18 (`on`), or as they are: for `lab trialshots --canary`. */
export function holdOldShots(on: boolean): void {
  oldShots = on;
  RISE_SHOT.far = on ? [OLD_SHOT_FAR, OLD_SHOT_FAR] : SHOT_REACH.rise;
  THROWN_SHOT.far = on ? [OLD_SHOT_FAR, OLD_SHOT_FAR] : SHOT_REACH.back;
}
/** how far off him the old shot stood (m) */
const OLD_SHOT_FAR = 5;
/** what skips the way's shots: straight to the dark, or (coming back) to his own view */
/** The light held on him as he rises (a pooled one, its slot held till he's let down): its strength and reach (m),
 *  and how far before his chest it stands, toward the camera (m): up in the cavern's dark he was a black shape. */
const RISE_LIGHT = { strength: 16, reach: 6, before: 1.4 };
/** the swirl of light round him as he rises: motes a second, its reach from his middle (m), how fast round (m/s) */
const SWIRL = { motes: 40, reach: [0.7, 1.3] as const, round: 1.8 };
/** where he's put down before the stone coming back (m in front of it, toward the way in) */
const BEFORE_STONE = 4.2;

/** where the way is: rising, drawn into the stone, going dark, held dark, lighting again, thrown out of the stone
 *  (each its start on the game's clock) */
interface Step { kind: 'rising' | 'drawn' | 'dark' | 'held' | 'light' | 'cracking' | 'thrown' | 'landed'; at: number }
interface Way {
  step: Step; to: RoomId; stand: { x: number; z: number; facing: number } | null; done: () => void;
  /** the rise's staged shot (its pos and look moved each frame) and the way he faced as it began */
  shot: Shot | null; facing: number;
  /** the camera following `shot` (`sceneCamera.ts`): glided onto from his own view, put on at once under the dark */
  cam?: SceneCamera | null;
  /** the rise's shot's way round its two (rad, set as it begins) */
  side: number;
  /** thrown out of the stone at the end (the way back, with motion), and what's done once it's dark */
  thrown: boolean; onDark: (() => void) | null;
  /** what's done as he's put down at its end, under the dark (the fight's canary alone) */
  onDown?: (() => void) | null;
  /** where he was as he began to be drawn in (his lift, m) */
  from: { lift: number };
  /** what's readied under the dark before he's put down (the Deep built and its foes warmed), begun as the dark holds,
   *  and whether it's done */
  ready?: (() => Promise<void>) | null; readying?: Promise<void> | null; readied?: boolean;
  /** ended still dark, the screen left black for what follows to light (the Deep's intro, on its own first shot) */
  keepDark?: boolean;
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

/** The veil: the frame drawn `share` of the way to black (0 to 1) by the engine's grade (`darkenFrame`). */
const veil = (share: number): void => {
  veiled = share;
  darkenFrame(share);
};
/** how dark the way itself has the frame (its veil), which its camera keeps under any dip of its own */
let veiled = 0;

/** the page's panels hidden as the way began, and how each stood (to put back) */
const hidden = new Map<HTMLElement, string>();
/** The page's panels, the world's labels and the engine's panels gone (`on` false) or back (every cutscene's:
 *  game/ruinsWake.ts's too). */
export function showUi(on: boolean): void {
  if (on) skipShown(false);
  showOverlays(on);
  showPanels(on);
  if (!on) {
    for (const el of Array.from(document.body.children) as HTMLElement[]) {
      if (el.id === 'game' || el.tagName === 'SCRIPT' || hidden.has(el)) continue;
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
function letDown(glide = false): void {
  const p = G.player;
  p.lift = 0;
  p.tilt = 0;
  p.float = 0;
  p.land = 0;
  p.shrink = 0;
  p.drift.x = p.drift.z = 0;
  p.seizedUntil = -1;
  p.inScene = false;
  pullShards(null, 0);
  openMaw(0);
  crackStone(0);
  stageCamera(null, !glide, THROWN_SHOT.back, true);
  release(riseLight);
  riseLight = null;
}

/** A way begun: the panels gone, `way` set. */
function begin(w: Omit<Way, 'from' | 'facing' | 'side'>): void {
  showUi(false);
  way = { ...w, facing: G.player.facing, from: { lift: 0 }, side: riseSide() };
}

/** The rise's shot's way round (rad, as `atan2(x, z)` reads it from between him and the stone): square to the line
 *  between them, on the side whose camera stands furthest from the tunnel's mouth (+z). */
function riseSide(): number {
  const p = G.player, line = Math.atan2(STONE.x - p.pos.x, STONE.z - p.pos.z);
  const a = line + RISE_SHOT.round, b = line - RISE_SHOT.round;
  return Math.cos(a) < Math.cos(b) ? a : b;
}

/** Begin's way to the Trial: risen from the chamber, drawn into the stone and put down in the Guardian's Deep. Resolves
 *  once he's there and the screen is lit again (or the way was cut short: `cutShort`); `onDown`, if given, as he's
 *  put down there under the dark (the fight's canary alone: `TRIAL_HOLD`); `ready`, if given, begun as the dark holds
 *  and waited for there, the screen held dark, before he's put down: the Deep is never shown before it's built. With
 *  `keepDark` it resolves once the dark has held, the screen still black, for the intro to light on its first shot
 *  (round 24, Kenneth: "it should not show the character view at all, it should go right to the cutscene"): lit by
 *  the way, his own view showed through the veil's second before the intro took the camera. */
export function riseToDeep(
  onDown: (() => void) | null = null, ready: (() => Promise<void>) | null = null, keepDark = false,
): Promise<void> {
  return new Promise((done) => {
    const lifted = !still();
    if (lifted) {
      G.player.seize(RISE.for + DRAWN.for + VEIL.dark + 1);
      G.player.inScene = true;
      stoneSounds.wake();
    }
    const shot = lifted ? { pos: new Vec3(), look: new Vec3(), fov: RISE_SHOT.fov, glide: RISE_SHOT.glide } : null;
    // (the first frame of the shot cut to: the rise's begins wide on the two of them)
    begin({ step: { kind: lifted ? 'rising' : 'dark', at: G.time }, to: 'trialsDeep', stand: null, done, shot,
      thrown: false, onDark: null, onDown, ready, keepDark });
    // (with less motion the suck's climax on the frame gone dark; with motion as he's swallowed: `updateRise`)
    if (!lifted) playWaySound('suckIn', VEIL.dark);
    if (shot && way) {
      aimShot(way, 0);
      way.cam = new SceneCamera();
      way.cam.begin(true);
      holdLight();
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
  cutWaySounds();
  onDark?.();
  letDown();
  veil(0);
  showUi(true);
  done();
}

/** The light held on him while a shot has him (let go as he's let down). */
function holdLight(): void {
  release(riseLight);
  riseLight = flash({
    color: CHAMBER.core, intensity: RISE_LIGHT.strength, distance: RISE_LIGHT.reach, life: 0.6, hold: Infinity,
    follow: () => lightAt,
  });
}

/** His light set before his chest, toward the camera. */
function lightBefore(w: Way): void {
  const chest = chestNow();
  const toCamera = w.shot ? w.shot.pos.clone().sub(chest).setY(0).normalize() : new Vec3();
  lightAt.copy(chest).addScaledVector(toCamera, RISE_LIGHT.before);
}

/** The stone's middle as it floats (m, in the world). */
export const stoneMiddle = (): Vec3 => new Vec3(STONE.x, STONE.float, STONE.z);

/** The rise's shot at `u` of the whole way (0 to 1, rising then drawn in): wide on him and the stone, turning round
 *  them and drawing in as he nears it, looking between his chest and the stone. */
function aimShot(w: Way, u: number): void {
  if (!w.shot) return;
  const k = smooth(u), at = stoneMiddle(), chest = chestNow();
  const mid = chest.clone().lerp(at, 0.5), floor = groundHeight(mid.x, mid.z);
  const a = w.side + RISE_SHOT.turn * (u - 0.5), far = RISE_SHOT.far[0] + (RISE_SHOT.far[1] - RISE_SHOT.far[0]) * k;
  w.shot.pos.set(mid.x + Math.sin(a) * far, floor + RISE_SHOT.high[0] + (RISE_SHOT.high[1] - RISE_SHOT.high[0]) * k,
    mid.z + Math.cos(a) * far);
  keepOverIsland(w.shot.pos, RISE_SHOT.reach);
  w.shot.look.copy(chest).lerp(at, RISE_SHOT.toStone);
}

/** `pos` drawn in toward the island's middle till it's within `reach` m of it (over the floor or the drop by it). */
function keepOverIsland(pos: Vec3, reach: number): void {
  const out = Math.hypot(pos.x, pos.z);
  if (out > reach) { pos.x *= reach / out; pos.z *= reach / out; }
}

/** The way back's shot at `u` of his throw (0 to 1): the stone wide as the screen lights, drawn in onto him as he
 *  lands, turning a little. */
function aimBack(w: Way, u: number): void {
  if (!w.shot || !w.stand) return;
  const k = smooth(u), at = stoneMiddle(), line = Math.atan2(w.stand.x - STONE.x, w.stand.z - STONE.z);
  const a = line + THROWN_SHOT.round + THROWN_SHOT.turn * k;
  const centre = at.clone().lerp(new Vec3(w.stand.x, at.y, w.stand.z), 0.25 + 0.5 * k);
  const far = THROWN_SHOT.far[0] + (THROWN_SHOT.far[1] - THROWN_SHOT.far[0]) * k;
  const floor = groundHeight(centre.x, centre.z);
  w.shot.pos.set(centre.x + Math.sin(a) * far, floor + THROWN_SHOT.high[0] + (THROWN_SHOT.high[1] - THROWN_SHOT.high[0]) * k,
    centre.z + Math.cos(a) * far);
  keepOverIsland(w.shot.pos, RISE_SHOT.reach);
  w.shot.look.copy(at).lerp(chestNow(), k);
}

/** How high he's lifted for his chest to stand at `y` (m in the world), shrunk by `shrink`. */
function liftFor(y: number, shrink: number): number {
  const p = G.player;
  return y - groundHeight(p.pos.x, p.pos.z) - RISE.chest * (1 - shrink);
}

/** His chest now (m, in the world). */
export function chestNow(): Vec3 {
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
  aimShot(w, (u * RISE.for) / (RISE.for + DRAWN.for));
  const chest = chestNow();
  lightBefore(w);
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
  aimShot(w, (RISE.for + u * DRAWN.for) / (RISE.for + DRAWN.for));
  const chest = chestNow();
  lightAt.copy(chest);
  pullShards(chest, 1 - e);
  motesRound(chest, dt, 1 - e);
  spiralIn(dt, smooth(u / DRAWN.opens));
}

/** Thrown out of the stone coming back: from its middle, growing, on an arc down to where he stands, the black hole
 *  shutting behind him. */
function thrownOut(w: Way, u: number): void {
  const p = G.player, e = smooth(u), at = stoneMiddle(), k = 1 - e;
  p.shrink = DRAWN.shrink * k * k;
  p.drift.x = (at.x - p.pos.x) * k;
  p.drift.z = (at.z - p.pos.z) * k;
  p.lift = Math.max(0, liftFor(at.y, DRAWN.shrink) * k + THROWN.arc * Math.sin(Math.PI * e));
  p.tilt = RISE.tilt * 0.6 * k;
  p.float = k;
  // (gathered for the landing as he comes down: his knee and fist ready before his feet touch)
  p.land = EMERGE_HOLD.plain ? 0 : smooth((u - EMERGE.gathers) / (1 - EMERGE.gathers));
  // (the burst tears it open at once, a rent in the stone and not the black hole whole, and it shuts behind him)
  openMaw((EMERGE_HOLD.plain ? 1 : EMERGE.maw * smooth(u / 0.1)) * (1 - smooth((u - (1 - THROWN.shuts)) / THROWN.shuts)));
  aimBack(w, u);
  lightBefore(w);
  swellLight(1 - smooth((u * THROWN.for) / EMERGE.fades));
}

/** The light held on him at `share` of the burst's swell over its own strength (0 to 1, eased by its callers: one
 *  swell up and down, never faster than the flash rule's). */
function swellLight(share: number): void {
  if (riseLight) riseLight.peak = RISE_LIGHT.strength * (1 + EMERGE.swell * share);
}

/** The stone cracking at `u` of it (0 to 1): its cracks spreading, the light at it swelling, the shot on it. */
function cracking(w: Way, u: number): void {
  crackStone(u);
  aimBack(w, 0);
  const at = stoneMiddle(), toCamera = w.shot ? w.shot.pos.clone().sub(at).setY(0).normalize() : new Vec3();
  lightAt.copy(at).addScaledVector(toCamera, RISE_LIGHT.before + 1);
  swellLight(smooth(u));
}

/** The stone bursting: shards of it and dust thrown out of it, bright chips among them, and its cracks gone with it. */
function burst(): void {
  const at = stoneMiddle();
  crackStone(0);
  EMERGE_HOLD.bursts++;
  for (let k = 0; k < EMERGE.shards; k++) {
    const a = rand(0, TAU), up = rand(-0.3, 0.9), speed = rand(4, 9);
    // (from its skin out: from its middle they'd show only past the rent's black)
    particles.smoke.spawn({
      x: at.x + Math.sin(a) * 1.3, y: at.y + up, z: at.z + Math.cos(a) * 1.3,
      vx: Math.sin(a) * speed, vy: up * speed * 0.6 + rand(1, 3), vz: Math.cos(a) * speed, life: rand(1.1, 1.7),
      size: rand(0.14, 0.28), sizeEnd: 0.1, color: col(0x4a5462, 1), colorEnd: col(0x3a414c, 0), gravity: 9, drag: 0.6,
    });
    particles.glow.spawn({
      x: at.x + Math.sin(a) * 1.3, y: at.y + up * 0.5, z: at.z + Math.cos(a) * 1.3, vx: Math.sin(a) * speed * 0.8, vy: up * speed * 0.5 + rand(0.5, 2),
      vz: Math.cos(a) * speed * 0.8, life: rand(0.6, 1.1), size: rand(0.06, 0.12), sizeEnd: 0.01,
      color: col(CHAMBER.core, 0.9), colorEnd: col(CHAMBER.vein, 0), gravity: 4, drag: 0.8,
    });
  }
  dustRing(at.x, at.y - 0.6, at.z, EMERGE.dust, 3.5);
}

/** Dust thrown out round `x, y, z` along the floor (`count` puffs, `speed` m/s at most). */
function dustRing(x: number, y: number, z: number, count: number, speed: number): void {
  for (let k = 0; k < count; k++) {
    const a = rand(0, TAU), v = rand(0.4, 1) * speed;
    particles.smoke.spawn({
      x: x + Math.sin(a) * 0.3, y: y + rand(0, 0.3), z: z + Math.cos(a) * 0.3,
      vx: Math.sin(a) * v, vy: rand(0.2, 0.9), vz: Math.cos(a) * v, life: rand(1.2, 2.2), size: rand(0.35, 0.7),
      sizeEnd: 1.2, color: col(0x9aa6b2, 0.18), colorEnd: col(0x7c8792, 0), gravity: 0, drag: 1.6,
    });
  }
}

/** Put down in room `to` (where a hero coming in stands, or `stand`), the camera there at once, and the ground he can
 *  walk on there made now, under the dark: made behind a frame a slice of 1.5 ms (`prepareWalks`), the Deep's was
 *  half made as he stood there lit, and the village's first ask of it (what's near him, `walkLength`) made the rest
 *  in one task of some 210 ms on the 4070 Ti (`lab trialbegin`, since main's #1323-era `walkPath.ts`). */
function putDown(to: RoomId, stand: Way['stand']): void {
  letDown();
  intoRoomNow(to);
  const p = G.player;
  if (stand) placeAt(p, stand);
  walkLength(p.pos.x, p.pos.z, p.pos.x, p.pos.z, p.radius);
}

/** He's put at `stand`, the camera behind him at once. */
function placeAt(p: typeof G.player, stand: NonNullable<Way['stand']>): void {
  p.walkTo = null;
  p.place(new Vec3(stand.x, groundHeight(stand.x, stand.z), stand.z), stand.facing);
  faceCamera(stand.facing);
  settleCamera(p.pos);
}

/** He's put in the stone's black hole, about to be thrown out of it (the way back, the screen still dark). */
function inTheStone(w: Way): void {
  const p = G.player;
  p.seize(VEIL.light + EMERGE.cracks + THROWN.for + EMERGE.hold + EMERGE.rise + 1);
  p.inScene = true;
  // (the stone whole as the screen lights, he unseen in it: it cracks and bursts before it throws him)
  openMaw(0);
  crackStone(0);
  // (the reveal: the shot cut to under the dark, wide on the stone, and eased onto him as he's thrown, his light held
  // on him: in the chamber's dark he landed a black shape)
  w.shot = { pos: new Vec3(), look: new Vec3(), fov: THROWN_SHOT.fov, glide: THROWN_SHOT.glide };
  thrownOut(w, 0);
  openMaw(0);
  w.cam = new SceneCamera();
  w.cam.put(0, w.shot.pos, w.shot.look, w.shot.fov, veiled);
  holdLight();
}

/** The way done: the veil gone, the panels back. */
function finish(w: Way): void {
  veil(0);
  G.player.land = 0;
  crackStone(0);
  // (coming back, the views take the camera back from the shot by a glide: from his own view he'd jump)
  letDown(w.thrown && !oldShots);
  showUi(true);
  way = null;
  w.done();
}

/** The way ended still dark (`Way.keepDark`): let down as `finish` does, the camera cut to his own view under the
 *  black, the screen and the panels left as they are for what follows to light and show. */
function finishDark(w: Way): void {
  G.player.land = 0;
  crackStone(0);
  letDown(false);
  way = null;
  w.done();
}

/** Whether a skip was pressed on a shot (Space, Enter, a click), the way taken past it: the rise straight on to the
 *  dark, the throw back to his own view. The press is spent, so it casts or uses nothing. */
function skipped(w: Way): boolean {
  const back = w.step.kind === 'cracking' || w.step.kind === 'thrown' || w.step.kind === 'landed';
  if (w.step.kind !== 'rising' && w.step.kind !== 'drawn' && !back) {
    showSkip(null);
    return false;
  }
  if (!skipHeld()) return false;
  // (its sound cut cleanly with it: the suck's climax or the burst would land on nothing)
  cutWaySounds();
  if (back) {
    thrownOut(w, 1);
    finish(w);
    return true;
  }
  w.step = { kind: 'dark', at: G.time };
  return true;
}

/** Each frame while the way is under way (from the fight's update): its step taken on the game's clock. */
export function updateRise(dt: number): void {
  const w = way;
  if (!w) return;
  if (skipped(w)) return;
  const since = G.time - w.step.at;
  switch (w.step.kind) {
    case 'rising':
      rising(w, Math.min(1, since / RISE.for), dt);
      if (since >= RISE.for) {
        w.from.lift = G.player.lift;
        w.step = { kind: 'drawn', at: G.time };
        // (the suck's climax as he's gone into it, the frame half dark)
        playWaySound('suckIn', DRAWN.for);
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
      if (w.ready && !w.readied) {
        // (readied under the dark, held dark till it's done; his hold kept on him meanwhile, and the hold's time from
        // its end)
        w.readying ??= w.ready().finally(() => { w.readied = true; });
        G.player.seize(1);
        w.step.at = G.time;
        break;
      }
      if (G.arena.room !== w.to) {
        w.onDark?.();
        w.onDark = null;
        putDown(w.to, w.stand);
        w.onDown?.();
        if (w.thrown) inTheStone(w);
      }
      if (since >= VEIL.hold && w.keepDark) {
        finishDark(w);
        break;
      }
      if (since >= VEIL.hold) {
        w.step = { kind: 'light', at: G.time };
        // (back with less motion: the come-out's burst as the frame is lit on him before the stone)
        if (w.to === 'trials' && !w.thrown) playWaySound('comeOut', VEIL.light);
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
      // (lit on the stone whole: it cracks, then bursts and throws him out)
      if (EMERGE_HOLD.plain) {
        w.step = { kind: 'thrown', at: G.time };
        playWaySound('comeOut', THROWN.for);
        wakeStone();
        break;
      }
      w.step = { kind: 'cracking', at: G.time };
      stoneSounds.wake();
      // (the come-out's burst on the stone's)
      playWaySound('comeOut', EMERGE.cracks);
      break;
    case 'cracking':
      cracking(w, Math.min(1, since / EMERGE.cracks));
      if (since < EMERGE.cracks) break;
      burst();
      wakeStone();
      w.step = { kind: 'thrown', at: G.time };
      thrownOut(w, 0);
      break;
    case 'thrown':
      thrownOut(w, Math.min(1, since / THROWN.for));
      if (since < THROWN.for) break;
      if (EMERGE_HOLD.plain) {
        finish(w);
        break;
      }
      // (down hard on a knee and a fist: the dust thrown out round him)
      dustRing(G.player.pos.x, groundHeight(G.player.pos.x, G.player.pos.z), G.player.pos.z, EMERGE.dust * 0.6, 2.4);
      w.step = { kind: 'landed', at: G.time };
      break;
    case 'landed':
      // (held, then risen out of it, the shot easing on to his own view)
      G.player.land = 1 - smooth((since - EMERGE.hold) / EMERGE.rise);
      aimBack(w, 1);
      lightBefore(w);
      if (since >= EMERGE.hold + EMERGE.rise) finish(w);
      break;
  }
  follow(w, dt);
}

/** The camera on the way's shot this frame (round 28): followed on its springs, put on at once while it's black. */
function follow(w: Way, dt: number): void {
  if (way !== w || !w.shot || !w.cam) return;
  // (the way's own veil, never the frame's: read off the frame, a dip of the camera's read as the way's black and
  // held it there, the way there black throughout)
  if (veiled >= 0.99) w.cam.put(0, w.shot.pos, w.shot.look, w.shot.fov, veiled);
  else w.cam.follow(0, w.shot.pos, w.shot.look, w.shot.fov, dt, veiled);
}
