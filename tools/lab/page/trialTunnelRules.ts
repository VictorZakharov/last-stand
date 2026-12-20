// `lab trialtunnel`'s readings and rules, apart from how its frames are drawn (`trialTunnel.ts`, which says what it
// measures): the stands along the tunnel and the ways the camera is tried, where an eye stands outside the passage,
// the frames read at such an eye and the rules every eye is held to. Its frames are drawn by whoever runs it: the
// page's lab (`trialTunnel.ts`), or the lab's headless host (`tools/lab/headless/trialTunnelAbove.mjs`), which
// stages the room in Node and has Bulwark draw each frame natively. Imports nothing of the page.
import { Node, Vec3 } from './sceneApi.ts';
import { pixelLight, type Canvas } from './canvasLight';
import { holdAdaptation, showOverlays, showPanels, type ViewMode } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { insideOf } from '../../../src/data/houses';
import { TUNNEL, TUNNEL_BOUNDS } from '../../../src/world/trials/shape';
import * as islandLive from '../../../src/world/trials/islandLive';
import { chamberSeenFrom } from '../../../src/world/houses/trials';
import type { Room } from '../../../src/world/rooms';
import type { PointLight } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';

/** A canary `lab trialtunnel` plants: the room shown round the tunnel, the chamber kept hidden where it's seen, the
 *  caps hidden, the chamber's lights left lit, the room's fog taken away, the fog eased with a switch of views,
 *  the fog held over his shoulder, the chamber's lights lit through the fog, the fog's old lines through the walls. */
export type TunnelCanary =
  'room' | 'chamber' | 'caps' | 'lights' | 'fog' | 'glide' | 'third' | 'glow' | 'shroud' | 'walls';

/** A stand along the tunnel: its name, where he stands (x, z), the way along it he faces, and how much of the
 *  chamber it opens onto (0 to 1: the room's `chamberSeenFrom`). */
export interface Stand { name: string; at: readonly [number, number]; facing: number; opens: number }

/** A way the camera is tried: its view, the pitch asked of it (`lookBy`'s y, past either end), and its name. */
export interface Try { view: ViewMode; pitch: number; name: string }

/** An eye outside the passage: where it stood, why it's outside, and what its frames read. */
export interface Eye {
  stand: string;
  tried: string;
  yaw: number;
  at: Vec3;
  outside: string;
  /** the share of the frame lit round him past the frame with the tunnel alone shown */
  lit: number;
  /** the share of the frame his showing changes (null: no hero drawn, the headless host's) */
  hero: number | null;
  /** his body drawn: the share of the frame he changes at all, and how much a pixel of his changes on average (light,
   *  0 to 1), null where no hero is drawn (one host's line beside another's says where their pictures of him part) */
  drawn: HeroDrawn | null;
  /** the share of the frame his showing changes with nothing else of the room drawn: what nothing hides (null: no
   *  hero drawn) */
  heroAlone: number | null;
  /** the room's meshes shown round the tunnel, by name */
  shown: string[];
  /** how much of the chamber its stand opens onto */
  opens: number;
  /** whether the caps over the cut walls were shown (from above) */
  capped: boolean;
  /** the chamber's lights' strength summed, the tunnel's lantern left out */
  lights: number;
}

/** What an eye's frames read: see `Eye`. */
export interface Framed {
  lit: number;
  hero: number | null;
  drawn: HeroDrawn | null;
  heroAlone: number | null;
  shown: string[];
  capped: boolean;
  lights: number;
}

/** His body as drawn at an eye: the share of the frame it changes at all, and its pixels' mean change of light. */
export interface HeroDrawn { share: number; change: number }

/** the least change of light that counts as his drawing a pixel at all (a level of an 8-bit frame's darkest) */
const ANY_CHANGE = 1e-5;

/** What every stand tried every way found: the eyes outside the passage, and how many were read. */
export interface Along { outside: Eye[]; read: number }

/** A settled frame drawn as things stand now (the frame after one drawn and left unread: the engine shows a mesh's
 *  `visible` a frame late). */
export type DrawSettled = () => Promise<Canvas>;

/** the frames a turn is drawn for once the camera is settled where it's sent, its zoom and pitch set first: the
 *  room's cut, held at once, follows the eye in a frame. Settled before its zoom and pitch were set, the boom sprang
 *  out over 40 frames an eye, and the check's 384 eyes were 15 thousand of its frames */
export const TURN_FRAMES = 4;
/** the ways round the camera is turned at each stand */
export const YAWS = 16;
/** the wheel's notches out, far past the zoom's and the boom's longest */
export const ZOOM_OUT = 30;
/** the look's pitch asked, far past either end of a view's range */
export const PITCH = 4000;
/** the frames the chamber's showing eases over at the most (it comes in at `REVEAL.rate`, 1.6 a second) */
export const REVEAL_FRAMES = 60;
/** the roof's top over the floor at its highest (m: tunnel.ts' `top`, the arch's 3.5 m and its mouth's flare) */
const ROOF_TOP = TUNNEL.rise + TUNNEL.high + 1.6;
/** how far under the floor an eye may stand and still be over it (m: the floor's height read at a step's nose) */
const UNDER_SLACK = 0.05;
/** where the tunnel's mouth opens into the chamber (z): an eye short of it is out in the chamber, which shows */
const MOUTH_OUT = TUNNEL.mouth - 0.6;
/** how far past the body's bounds the walls stand as drawn (m: tunnel.ts' `ARCH.half` 1.6 against `TUNNEL.half`
 *  1.4) */
const WALL_PAST = 0.2;
/** the mouth's flare into the chamber: how far in from the mouth it reaches and its half width there at the most
 *  (m: tunnel.ts' `archAt`, its arch eased from `MOUTH.half` + 0.35 to its own over 1.8 m) */
const MOUTH_FLARE = { long: 1.8, half: 2.65 };
/** past the passage's end in the mist over the stair up (x) */
const PASSAGE_END = -12.5;
/** a pixel's light (linear) past which it's lit: the room's background, 0x050a10, is some 0.003 */
const LIT = 0.02;
/** the share of the frame (sampled) that may be lit with him and the tunnel hidden: a mote or two of the room's
 *  dust */
export const LIT_SHARE = 0.004;
/** every how many pixels across and down the frame is sampled */
const SAMPLE = 3;
/** the least share of what his showing changes with nothing else drawn that it must change as played, where his body
 *  is drawn (not through the eyes): held to a share of the frame (0.04%), the ranger in his dark green, lit by the
 *  west leg's lantern alone and seen from above zoomed out, changed 0.02 to 0.03% of it, plainly shown in its
 *  picture */
const HERO_SEEN = 0.5;
/** the least share of the frame his showing with nothing else drawn must change for him to be read at all */
const HERO_READ = 0.00005;
/** how much a pixel's light must change for him to count as shown there: lit by the tunnel's lantern alone (the
 *  chamber's lights out), his robe is some 0.01 to 0.05 against the dark's 0.003, and counted from 0.01 the west leg
 *  read him 0.01% of the frame from above, plainly shown */
const HERO_CHANGE = 0.003;
/** how much brighter than the tunnel alone a pixel must be to count as lit round him */
const LIT_CHANGE = 0.01;
/** the least share of the frame lit past the tunnel alone, from above, at a stand that opens onto the chamber: what
 *  of its floor the mouth shows him (the fog of what he can't see hides the rest: round the bend 2.8%, where before it
 *  his whole chamber showed and a third of the frame was lit) */
export const SEEN_SHARE = 0.02;
/** the share of the chamber a stand opens onto past which it must be seen (the steps' middle eases it in) */
const OPENS_SEEN = 0.5;
/** the chamber's lights' summed strength that counts as lit (they're scaled by its share seen, out at 0) */
const LIGHTS_OUT = 0.001;

/** The stands, from where he arrives at the old stair, along the west leg, round the bend, down the steps, to the
 *  mouth: each faced both ways along the tunnel by the turns. */
export function stands(): Stand[] {
  const enter = insideOf('trials');
  const placed: Omit<Stand, 'opens'>[] = [
    { name: 'where he arrives', at: [enter.x, enter.z], facing: enter.facing },
    { name: 'the west leg', at: [-3.4, TUNNEL.stairs[1] + 2], facing: Math.PI / 2 },
    { name: 'round the bend', at: [-1.2, 21.4], facing: Math.PI * 0.75 },
    { name: 'the steps\' head', at: [0, TUNNEL.stairs[1] + 0.3], facing: Math.PI },
    { name: 'down the steps', at: [0.4, TUNNEL.stairs[0] + 0.6], facing: Math.PI },
    { name: 'at the mouth', at: [0, TUNNEL.mouth + 0.5], facing: Math.PI },
  ];
  return placed.map((at) => ({ ...at, opens: chamberSeenFrom(at.at[0], at.at[1]) }));
}

/** The ways tried: from above, zoomed out; over the shoulder pitched to its lowest and its highest; through the
 *  eyes. */
export const TRIES: readonly Try[] = [
  { view: 'top', pitch: 0, name: 'from above, zoomed out' },
  { view: 'third', pitch: -PITCH, name: 'over the shoulder, boom out, pitched lowest' },
  { view: 'third', pitch: PITCH, name: 'over the shoulder, boom out, pitched highest' },
  { view: 'first', pitch: -PITCH, name: 'through the eyes, pitched lowest' },
];

/** Whether (x, z) is in a box turned `turn` about its middle (x0, z0, x1, z1), `inset` in from its sides. */
function inBox(x: number, z: number, [x0, z0, x1, z1]: readonly number[], turn = 0, inset = 0): boolean {
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, c = Math.cos(turn), s = Math.sin(turn);
  const dx = x - mx, dz = z - mz;
  const u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.abs(u) < (x1 - x0) / 2 - inset && Math.abs(v) < (z1 - z0) / 2 - inset;
}

/** Where an eye at `p` stands outside the passage (in its rock, under its floor, over its roof), or null: inside it,
 *  or out of its mouth in the chamber, which shows. */
export function outsideOf(p: Vec3): string | null {
  if (p.z < MOUTH_OUT) return null;
  if (p.x < PASSAGE_END) return "past the passage's end";
  // (the last box is the rubble a body stops at, at the stair up's foot, not rock: the passage goes on up the stair)
  if (p.z < TUNNEL.mouth + MOUTH_FLARE.long && Math.abs(p.x) < MOUTH_FLARE.half) return null;
  const rock = TUNNEL_BOUNDS.boxes.slice(0, -1).some((box) => inBox(p.x, p.z, box, 0, WALL_PAST));
  const c = TUNNEL_BOUNDS.corner, inner = TUNNEL_BOUNDS.inner;
  const corner = inBox(p.x, p.z, [c.x - c.half, c.z - c.half, c.x + c.half, c.z + c.half], Math.PI / 4, WALL_PAST);
  const post = Math.hypot(p.x - inner.x, p.z - inner.z) < inner.r - WALL_PAST;
  if (rock || corner || post) return 'in the rock beside the passage';
  if (p.y < groundHeight(p.x, p.z) - UNDER_SLACK) return 'under the floor';
  if (p.y > ROOF_TOP) return 'over the roof';
  return null;
}

/** Whether the pixel at `at` of `canvas` counts as lit: past `LIT`, and brighter than `alone` there. */
function litAt(canvas: Canvas, alone: Canvas, at: number): boolean {
  const light = pixelLight(canvas, at);
  return light > LIT && light - pixelLight(alone, at) > LIT_CHANGE;
}

/** The share of `canvas` (sampled) lit past `LIT` and brighter than `alone` there (the frame with the tunnel alone
 *  shown: what it and the HUD draw, on the engine's canvas too). */
export function litShare(canvas: Canvas, alone: Canvas): number {
  let lit = 0, read = 0;
  for (let y = 0; y < canvas.height; y += SAMPLE) {
    for (let x = 0; x < canvas.width; x += SAMPLE) {
      read++;
      if (litAt(canvas, alone, (y * canvas.width + x) * 4)) lit++;
    }
  }
  return lit / read;
}

/** Whether `part` and everything over it up to `top` is shown. */
function shownUnder(part: Node, top: Node): boolean {
  for (let node: Node | null = part; node && node !== top; node = node.parent) if (!node.visible) return false;
  return true;
}

/** The room's meshes shown round the tunnel, by name (the first few). */
function shownAround(room: Room, tunnel: Node[]): string[] {
  const names = new Set<string>();
  for (const part of room.group.children) {
    if (tunnel.includes(part)) continue;
    part.traverse((node) => {
      const mesh = (node as { isMesh?: boolean }).isMesh;
      if (mesh && shownUnder(node, room.group)) names.add(node.name || part.name || '?');
    });
  }
  return [...names].slice(0, 6);
}

/** The share of two frames of one size (sampled) that differ in light by more than `HERO_CHANGE`. */
function changedShare(one: Canvas, other: Canvas): number {
  let changed = 0, read = 0;
  for (let y = 0; y < one.height; y += SAMPLE) {
    for (let x = 0; x < one.width; x += SAMPLE) {
      read++;
      const at = (y * one.width + x) * 4;
      if (Math.abs(pixelLight(one, at) - pixelLight(other, at)) > HERO_CHANGE) changed++;
    }
  }
  return changed / read;
}

/** His body as drawn between two frames, the one with him and the one without (`HeroDrawn`). */
function heroDrawn(withHim: Canvas, without: Canvas): HeroDrawn {
  let changed = 0, read = 0, summed = 0;
  for (let y = 0; y < withHim.height; y += SAMPLE) {
    for (let x = 0; x < withHim.width; x += SAMPLE) {
      read++;
      const at = (y * withHim.width + x) * 4;
      const change = Math.abs(pixelLight(withHim, at) - pixelLight(without, at));
      if (change <= ANY_CHANGE) continue;
      changed++;
      summed += change;
    }
  }
  return { share: changed / read, change: changed ? summed / changed : 0 };
}

/** The tunnel's own parts in the room, by name (tunnel.ts' and the room's): its passage, its walls'
 *  upper part, its roof, its walls' caps and the veil over the chamber. */
const TUNNEL_PARTS = ['tunnel', 'tunnel walls high', 'tunnel roof', 'tunnel caps', 'chamber veil'];

/** The tunnel's own parts in the room. */
function tunnelParts(room: Room): Node[] {
  const parts = room.group.children.filter((part) => TUNNEL_PARTS.includes(part.name));
  if (parts.length !== TUNNEL_PARTS.length) {
    throw new Error(`lab: trialtunnel: found ${parts.length} of the tunnel's ${TUNNEL_PARTS.length} parts`);
  }
  return parts;
}

/** The walls' caps (from above, over the cut walls). */
function capsOf(room: Room): Node {
  const caps = room.group.children.find((part) => part.name === 'tunnel caps');
  if (!caps) throw new Error('lab: trialtunnel: the tunnel has no caps');
  return caps;
}

/** Whether `part` is a light (the room's lights light the tunnel too, and stay). */
const isLight = (part: Node): boolean => Boolean((part as { isLight?: boolean }).isLight);

/** The chamber's lights: the room's, all but the tunnel's lantern's (the room names it). */
function chamberLights(room: Room): PointLight[] {
  const lights = room.group.children.filter(isLight) as PointLight[];
  return lights.filter((light) => light.name !== 'tunnel lantern light');
}

/** The chamber's lights' summed strength. */
const lightsSum = (room: Room): number => chamberLights(room).reduce((sum, light) => sum + light.intensity, 0);

/** The room's parts round the tunnel shown, as the room stood before the dark (the canary), or as they were. */
function showAround(room: Room, tunnel: Node[]): () => void {
  const was = room.group.children.map((part) => [part, part.visible] as const);
  for (const part of room.group.children) if (!tunnel.includes(part)) part.visible = true;
  return () => {
    for (const [part, shown] of was) part.visible = shown;
  };
}

/** The room's parts round the tunnel hidden, the chamber kept from a stand that opens onto it (a canary), or as they
 *  were. */
function hideAround(room: Room, tunnel: Node[]): () => void {
  const was = room.group.children.map((part) => [part, part.visible] as const);
  for (const part of room.group.children) if (!tunnel.includes(part) && !isLight(part)) part.visible = false;
  return () => {
    for (const [part, shown] of was) part.visible = shown;
  };
}

/** How much his showing changes, as played and with nothing else of the room drawn, read with `played` (him hidden)
 *  drawn: the tunnel too hidden and him drawn alone. Leaves the room's parts hidden. */
async function heroRead(room: Room, tunnel: Node[], hero: Node, withHim: Canvas, played: Canvas, draw: DrawSettled,
): Promise<{ hero: number; heroAlone: number }> {
  for (const part of room.group.children) if (!tunnel.includes(part) && !isLight(part)) part.visible = false;
  for (const part of tunnel) part.visible = false;
  const nothing = await draw();
  hero.visible = true;
  const himAlone = await draw();
  return { hero: changedShare(withHim, played), heroAlone: changedShare(himAlone, nothing) };
}

/**
 * The frames at an eye outside the passage: how much more the frame as played, him hidden, shows than the frame with
 * the tunnel alone shown (its lights kept), and how much his showing changes, as played and against nothing else of
 * the room drawn. `hero` is his body (null where none is drawn: the headless host's, which reads no `hero`), `draw`
 * draws a settled frame as things stand.
 */
export async function framesAt(room: Room, canary: TunnelCanary | null, opens: number, draw: DrawSettled,
  hero: Node | null): Promise<Framed & { frames: EyeFrames }> {
  const tunnel = tunnelParts(room);
  const putBack = canary === 'room' ? showAround(room, tunnel)
    : canary === 'chamber' && opens > 0 ? hideAround(room, tunnel)
      : null;
  const caps = capsOf(room);
  const capsShown = caps.visible;
  // (the caps' canary turns them the wrong way: hidden where they're wanted, shown under the rock's rule)
  if (canary === 'caps') caps.visible = !caps.visible;
  const capped = caps.visible;
  const lightsWere = chamberLights(room).map((light) => [light, light.intensity] as const);
  if (canary === 'lights') for (const [light] of lightsWere) light.intensity = Math.max(light.intensity, 1);
  const lights = lightsSum(room);
  const kept = room.group.children.map((part) => [part, part.visible] as const);
  // (the eye's adaptation held, so the frames differ by what's shown alone; and the world drawn alone, the UI's
  // panels and the labels left out: the host in Node draws no UI, and Chrome's frames had the quest's card over the
  // chamber's far corner, a few hundredths of a point of its share seen)
  holdAdaptation(true);
  showPanels(false);
  showOverlays(false);
  try {
    const withHim = hero ? await draw() : null;
    if (hero) hero.visible = false;
    const played = await draw();
    const shown = shownAround(room, tunnel);
    for (const part of room.group.children) if (!tunnel.includes(part) && !isLight(part)) part.visible = false;
    const alone = await draw();
    const lit = litShare(played, alone);
    const drawn = withHim ? heroDrawn(withHim, played) : null;
    const frames = { played, alone };
    if (!hero || !withHim) return { lit, hero: null, heroAlone: null, drawn, shown, capped, lights, frames };
    const seen = await heroRead(room, tunnel, hero, withHim, played, draw);
    return { lit, ...seen, drawn, shown, capped, lights, frames };
  } finally {
    holdAdaptation(false);
    showPanels(true);
    showOverlays(true);
    for (const [part, shown] of kept) part.visible = shown;
    putBack?.();
    caps.visible = capsShown;
    for (const [light, was] of lightsWere) light.intensity = was;
    if (hero) hero.visible = true;
  }
}

/** Whether an eye's view shows his body (through the eyes it's hidden by the game). */
const bodyShown = (eye: Eye): boolean => !eye.tried.startsWith('through the eyes');
/** An eye from above (the roof cut away over it). */
const fromAbove = (eye: Eye): boolean => eye.tried.startsWith('from above');
/** An eye outside the passage at a stand that opens onto none of the chamber. */
const shut = (eye: Eye): boolean => eye.opens <= 0;
/** An eye outside the passage at a stand shut off from the chamber that sees more than the dark round the tunnel. */
const notDark = (eye: Eye): boolean => shut(eye) && eye.lit > LIT_SHARE;
/** An eye from above at a stand that opens onto the chamber that doesn't see it. */
const chamberUnseen = (eye: Eye): boolean => fromAbove(eye) && eye.opens > OPENS_SEEN && eye.lit < SEEN_SHARE;
/** Whether the cavern's rock is cut by the houses' rule from above (main's has no rule: off there). */
const rockByRule = (): boolean => (islandLive as { ROCK_COVER?: { on: boolean } }).ROCK_COVER?.on ?? false;
/** An eye from above with the walls' caps the wrong way: none without the rock's rule, or shown under it (from
 *  play, "this christmas tree is an odd way to thin": they fade to the room's black, stepped slabs over its ghost). */
const capsWrong = (eye: Eye): boolean => fromAbove(eye) && eye.capped === rockByRule();
/** An eye at a stand shut off from the chamber with its lights lit. */
const lightsOn = (eye: Eye): boolean => shut(eye) && eye.lights > LIGHTS_OUT;
/** An eye outside the passage from which he's hidden (none read where no hero is drawn). */
function heroHidden(eye: Eye): boolean {
  if (!bodyShown(eye) || eye.hero === null || eye.heroAlone === null) return false;
  return eye.heroAlone < HERO_READ || eye.hero < HERO_SEEN * eye.heroAlone;
}

/** The two frames an eye's light round him is read from: as played (him hidden) and with the tunnel alone shown. */
export interface EyeFrames { played: Canvas; alone: Canvas }

/** A picture as RGBA bytes, its rows from the top. */
export interface PictureBytes { name: string; bytes: Uint8ClampedArray<ArrayBuffer>; width: number; height: number }

/** `canvas`'s pixels as RGBA bytes from the top row down (a `Canvas` is read from its bottom row up). */
function bytesOf(canvas: Canvas): Uint8ClampedArray<ArrayBuffer> {
  const { width, height, pixels } = canvas;
  const bytes = new Uint8ClampedArray(width * height * 4);
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    const from = (height - 1 - y) * row;
    for (let at = 0; at < row; at++) bytes[y * row + at] = Math.round(pixels[from + at] * 255);
  }
  return bytes;
}

/** The pixels of `played` counted lit against `alone`, white over the frame dimmed to a quarter: RGBA from the top. */
function litBytesOf(played: Canvas, alone: Canvas): Uint8ClampedArray<ArrayBuffer> {
  const bytes = bytesOf(played);
  const { width, height } = played;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const to = ((height - 1 - y) * width + x) * 4;
      const lit = litAt(played, alone, (y * width + x) * 4);
      for (let channel = 0; channel < 3; channel++) bytes[to + channel] = lit ? 255 : bytes[to + channel] >> 2;
    }
  }
  return bytes;
}

/** An eye from above over a stand that opens onto the chamber: one the least of the chamber seen is read from. */
const seenFromAbove = (eye: Eye): boolean => fromAbove(eye) && eye.opens > OPENS_SEEN;

/** cells a side of the grid `gridLine` reads a frame by */
const GRID = 4;

/** `canvas`'s mean light in each of a `GRID` by `GRID` grid, from the top row, as thousandths of white. */
function gridLine(canvas: Canvas): string {
  const { width, height } = canvas;
  const rows: string[] = [];
  for (let row = GRID - 1; row >= 0; row--) {
    const cells: number[] = [];
    for (let column = 0; column < GRID; column++) {
      let sum = 0;
      let count = 0;
      for (let y = Math.floor((row * height) / GRID); y < Math.floor(((row + 1) * height) / GRID); y += SAMPLE) {
        for (let x = Math.floor((column * width) / GRID); x < Math.floor(((column + 1) * width) / GRID); x += SAMPLE) {
          sum += pixelLight(canvas, (y * width + x) * 4);
          count++;
        }
      }
      cells.push(Math.round((sum / count) * 1000));
    }
    rows.push(cells.join(' '));
  }
  return rows.join(' | ');
}

/** the game's time (s) the eyes are walked from on every host: the chamber's crystals and lights pulse by it
 *  (`world/trials/islandLive.ts`), and Chrome's page came to its first eye some minutes into its game, the host in
 *  Node at a few seconds, the crystals' two corners of the frame a third brighter on one than the other */
export const WALK_TIME = 10_000;

/** The game's time set to `WALK_TIME`, before the first eye: forward alone, so nothing timed by it runs twice. */
export function walkFromOneTime(): void {
  if (G.time > WALK_TIME) throw new Error(`lab: trialtunnel: the game's time ${G.time} s is past ${WALK_TIME}`);
  G.time = WALK_TIME;
}

/** The point lights the engine was handed for the last frame drawn (`Bridge.pointLightsNow`), each where it
 *  stands, its reach and its light (its colour's channels times its intensity, summed): what lit the eye's frames. */
function litPointLights(): string {
  const written = RUST.bridge?.pointLightsNow() ?? new Float32Array(0);
  const said: string[] = [];
  for (let at = 0; at < written.length; at += 8) {
    const where = `(${written[at].toFixed(2)}, ${written[at + 1].toFixed(2)}, ${written[at + 2].toFixed(2)})`;
    const light = written[at + 4] + written[at + 5] + written[at + 6];
    // (its decay, and a hundred for each place up to its own among the lamps' shadow maps: `Lights.add`)
    said.push(`${light.toFixed(2)} at ${where} to ${written[at + 3].toFixed(1)} m, ${written[at + 7].toFixed(1)}`);
  }
  return `${said.length}: ${said.join('; ')}`;
}

/** An eye kept with its frames (and the first, the point lights lit as it was read). */
interface EyeKept { eye: Eye; frames: EyeFrames; lights?: string }

/** An eye's three pictures, named `<name>-played`, `-alone` and `-lit` (the pixels counted lit). */
function picturesOf(name: string, { frames }: EyeKept): PictureBytes[] {
  const { played, alone } = frames;
  const { width, height } = played;
  return [
    { name: `${name}-played`, bytes: bytesOf(played), width, height },
    { name: `${name}-alone`, bytes: bytesOf(alone), width, height },
    { name: `${name}-lit`, bytes: litBytesOf(played, alone), width, height },
  ];
}

/** The frames of two eyes seen from above, kept as the eyes are read (a frame is some 33 MB: never kept for every
 *  eye), for each host to picture where the hosts' readings part: the one that read the least of the chamber, and the
 *  first, the same eye on every host (each reads them in one order), to be compared pixel for pixel. */
export class LeastSeen {
  least: EyeKept | null = null;
  first: EyeKept | null = null;

  /** `eye`'s frames kept if it's seen from above and is the first, or reads less of the chamber than the least. */
  offer(eye: Eye, frames: EyeFrames): void {
    if (!seenFromAbove(eye)) return;
    this.first ??= { eye, frames, lights: `at ${G.time.toFixed(3)} s, ${litPointLights()}` };
    if (!this.least || eye.lit < this.least.eye.lit) this.least = { eye, frames };
  }

  /** The first's frames as grids of mean light (`gridLine`): played, and the tunnel alone. */
  firstGrids(): string[] {
    if (!this.first) return [];
    const { played, alone } = this.first.frames;
    return [
      `  its light by area, played: ${gridLine(played)}`,
      `  and the tunnel alone: ${gridLine(alone)}`,
      `  the point lights lit: ${this.first.lights}`,
    ];
  }

  /** Their pictures: the least's (`least-seen-...`) and the first's (`first-seen-...`); none where none was seen. */
  pictures(): PictureBytes[] {
    const least = this.least ? picturesOf('least-seen', this.least) : [];
    const first = this.first ? picturesOf('first-seen', this.first) : [];
    return [...least, ...first];
  }
}

/** An eye's line: where it stood, which way, why it's outside and what its frames read. */
export function eyeLine(eye: Eye): string {
  const at = `(${eye.at.x.toFixed(2)}, ${eye.at.y.toFixed(2)}, ${eye.at.z.toFixed(2)})`;
  const turned = Math.round((eye.yaw * 180) / Math.PI) % 360;
  const alone = eye.heroAlone === null ? '' : ` (${(eye.heroAlone * 100).toFixed(3)}% with nothing else drawn)`;
  const share = eye.hero === null ? '' : (eye.hero * 100).toFixed(3);
  const showing = eye.hero === null ? 'his showing unread' : `his showing ${share}% of it${alone}`;
  const read = `${(eye.lit * 100).toFixed(2)}% lit round him, ${showing}`;
  const shown = eye.shown.length ? ` (shown: ${eye.shown.join(', ')})` : '';
  return `${eye.stand}, ${eye.tried}, turned ${turned} degrees: ${at} ${eye.outside}: ${read}${shown}`;
}

/** How much of the frame his showing changes from the eyes outside the passage at a stand that show his body, least
 *  to most: one host's line beside another's says where their pictures of him part. */
function heroAtStand(stand: string, outside: readonly Eye[]): string {
  const eyes = outside.filter((eye) => eye.stand === stand && bodyShown(eye) && eye.hero !== null && eye.drawn);
  if (!eyes.length) return `  ${stand}: no eye outside the passage shows him`;
  const showing = spanOf(eyes.map((eye) => eye.hero! * 100), 3);
  const drawn = spanOf(eyes.map((eye) => eye.drawn!.share * 100), 3);
  const change = spanOf(eyes.map((eye) => eye.drawn!.change), 4);
  return `  ${stand}: his showing ${showing}% of the frame, drawn over ${drawn}%, a pixel of his changed by `
    + `${change} (${eyes.length} eyes)`;
}

/** The least and the most of `values`, said to `digits` places. */
function spanOf(values: number[], digits: number): string {
  return `${Math.min(...values).toFixed(digits)} to ${Math.max(...values).toFixed(digits)}`;
}

/** A rule every eye outside the passage is held to: its name, the eyes that break it, the canary that must, and
 *  whether it reads his body (none where no hero is drawn). */
export interface Rule { name: string; broken: (eye: Eye) => boolean; canary: TunnelCanary; readsHero?: boolean }

/** The rules: the dark round the tunnel, him shown, the chamber seen where it's opened onto, the caps, the lights. */
export const RULES: readonly Rule[] = [
  { name: 'saw more than the dark', broken: notDark, canary: 'room' },
  { name: 'had him hidden', broken: heroHidden, canary: 'room', readsHero: true },
  { name: 'saw none of the chamber its stand opens onto', broken: chamberUnseen, canary: 'chamber' },
  { name: 'had the walls\' caps the wrong way from above', broken: capsWrong, canary: 'caps' },
  { name: 'had the chamber\'s lights lit, shut off from it', broken: lightsOn, canary: 'lights' },
];

/** What the eyes outside the passage read (tried the ways `tries`), in lines and problems. */
export function judged(along: Along, canary: TunnelCanary | null, tries: readonly Try[], lines: string[],
  problems: string[]): void {
  const { outside, read } = along;
  lines.push(`${read} eyes read along the tunnel (${stands().length} stands, ${YAWS} turns, ${tries.length} ways)`);
  lines.push(`${outside.length} outside its passage, each read by its frames`);
  for (const at of stands()) lines.push(`  ${at.name}: opens onto ${(at.opens * 100).toFixed(0)}% of the chamber`);
  const worst = Math.max(0, ...outside.filter(shut).map((eye) => eye.lit));
  const most = `at most ${LIT_SHARE * 100}%`;
  lines.push(`the most lit round him, shut off from the chamber: ${(worst * 100).toFixed(2)}% (${most})`);
  const seen = outside.filter(seenFromAbove);
  const leastEye = seen.reduce<Eye | null>((low, eye) => (low && low.lit <= eye.lit ? low : eye), null);
  const least = leastEye ? leastEye.lit : 0;
  lines.push(`the least of the chamber seen from above where it's opened onto: ${(least * 100).toFixed(2)}%`
    + ` (at least ${SEEN_SHARE * 100}%, ${seen.length} eyes)`);
  if (leastEye) lines.push(`  read at ${eyeLine(leastEye)}`);
  if (seen.length) lines.push(`  the first: ${eyeLine(seen[0])}`);
  if (!outside.length) problems.push('no eye stood outside the passage: nothing was read');
  if (tries.some((tried) => tried.view === 'top') && !seen.length) {
    problems.push('no eye from above stood over a stand that opens onto the chamber');
  }
  const heroRead = outside.some((eye) => eye.hero !== null);
  if (heroRead) for (const at of stands()) lines.push(heroAtStand(at.name, outside));
  for (const rule of RULES) {
    if (rule.readsHero && !heroRead) {
      lines.push(`not read: whether any ${rule.name} (no hero drawn)`);
      continue;
    }
    const broken = outside.filter(rule.broken);
    lines.push(`${broken.length} ${rule.name}`);
    for (const eye of broken.slice(0, 6)) lines.push(`  ${eyeLine(eye)}`);
    if (canary === null) {
      if (broken.length) problems.push(`${broken.length} of ${outside.length} eyes outside the passage ${rule.name}`);
    } else if (canary === rule.canary) {
      if (broken.length) lines.push(`canary ${canary} caught: eyes ${rule.name}`);
      else problems.push(`canary ${canary}: no eye ${rule.name}`);
    }
  }
}
