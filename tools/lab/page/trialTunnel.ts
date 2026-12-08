// `lab trialtunnel`: the dark round the Trials' tunnel while he's in it (`eyeInTunnel` in `src/world/trials/tunnel.ts`,
// the room's `cutAway`; from Kenneth: "just remove this roof thing around, it does not work. What should be around if
// if you can acombish it, is just darkness around it, no matter where you look outside the tunnel"). He's stood at
// stands all along it, from where he arrives to its mouth, and at each the camera is tried every way round, in every
// view: from above zoomed as far out as the wheel takes it, over the shoulder with the boom at its longest and the view
// pitched to its lowest and its highest, through the eyes. Where the eye stands is read against the tunnel's rock as a
// body meets it (`TUNNEL_BOUNDS`: boxes a little inside the rock as drawn), its floor and its roof's top, never
// against the game's own test: an eye in the rock, under the floor or over the roof is outside the passage. For each
// such eye the frame is drawn as the player sees it, then with him hidden, then with the tunnel alone shown: the
// second may show nothing more than the third (nothing of the cavern, its crystals, its rocks), and the first must
// show him (nothing between the eye and him). (The body's bounds stand 0.2 m inside the walls as drawn and the mouth
// flares, so an eye "in the rock" there may still be inside the passage: its walls hide all round it, and it reads
// dark the same.) Out of the mouth, in the chamber, the camera is as it was: the boom left at its longest there reaches out.
// The worst views are pictured. Its canary shows the room's every part again for the second frame, as the room stood
// before the dark: it must be caught, pictured so as the before.
import type { Lab, Pictured, Report } from './lab';
import { Node, Vec3 } from './sceneApi.ts';
import { stand, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { drawFrame, pixelLight, type Canvas, type CanvasBox } from './light';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { faceCamera, holdAdaptation, lookBy, settleCamera, zoomBy, type ViewMode } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { acceptTrials, trialsOf } from '../../../src/game/trialsQuest';
import { insideOf } from '../../../src/data/houses';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';
import { TUNNEL, TUNNEL_BOUNDS } from '../../../src/world/trials/shape';
import type { Room } from '../../../src/world/rooms';

/** `lab trialtunnel`'s options: `--canary` shows the room round the tunnel again. */
export interface TrialTunnelOptions { canary: boolean }

/** A stand along the tunnel: its name, where he stands (x, z) and the way along it he faces. */
interface Stand { name: string; at: readonly [number, number]; facing: number }

/** A way the camera is tried: its view, the pitch asked of it (`lookBy`'s y, past either end), and its name. */
interface Try { view: ViewMode; pitch: number; name: string }

/** An eye outside the passage: where it stood, why it's outside, and what its frames read. */
interface Eye {
  stand: string;
  tried: string;
  yaw: number;
  at: Vec3;
  outside: string;
  /** the share of the frame lit round him past the frame with the tunnel alone shown */
  lit: number;
  /** the share of the frame his showing changes */
  hero: number;
  /** the room's meshes shown round the tunnel, by name */
  shown: string[];
}

/** the frames a turn settles for (the boom springs out over about a second) */
const TURN_FRAMES = 40;
/** the ways round the camera is turned at each stand */
const YAWS = 16;
/** the wheel's notches out, far past the zoom's and the boom's longest */
const ZOOM_OUT = 30;
/** the look's pitch asked, far past either end of a view's range */
const PITCH = 4000;
/** the roof's top over the floor at its highest (m: tunnel.ts' `top`, the arch's 3.5 m and its mouth's flare) */
const ROOF_TOP = TUNNEL.rise + TUNNEL.high + 1.6;
/** how far under the floor an eye may stand and still be over it (m: the floor's height read at a step's nose) */
const UNDER_SLACK = 0.05;
/** where the tunnel's mouth opens into the chamber (z): an eye short of it is out in the chamber, which shows */
const MOUTH_OUT = TUNNEL.mouth - 0.6;
/** how far past the body's bounds the walls stand as drawn (m: tunnel.ts' `ARCH.half` 1.6 against `TUNNEL.half` 1.4) */
const WALL_PAST = 0.2;
/** the mouth's flare into the chamber: how far in from the mouth it reaches and its half width there at the most
 *  (m: tunnel.ts' `archAt`, its arch eased from `MOUTH.half` + 0.35 to its own over 1.8 m) */
const MOUTH_FLARE = { long: 1.8, half: 2.65 };
/** past the passage's end in the mist over the stair up (x) */
const PASSAGE_END = -12.5;
/** a stand in the chamber, before the mouth, facing into it: the boom there reaches out as the chamber's own */
const CHAMBER_STAND: Stand = { name: 'in the chamber before the mouth', at: [0, TUNNEL.mouth - 3], facing: 0 };
/** how long the boom must be there at the least (m) */
const CHAMBER_BOOM = 3;
/** a pixel's light (linear) past which it's lit: the room's background, 0x050a10, is some 0.003 */
const LIT = 0.02;
/** the share of the frame (sampled) that may be lit with him and the tunnel hidden: a mote or two of the room's dust */
const LIT_SHARE = 0.004;
/** every how many pixels across and down the frame is sampled */
const SAMPLE = 3;
/** the least share of the frame (sampled) his showing must change, where his body is drawn (not through the eyes):
 *  from above zoomed out he is some 0.1% of it */
const HERO_SHARE = 0.0004;
/** how much a pixel's light must change for him to count as shown there */
const HERO_CHANGE = 0.01;
/** a frame read only to be drawn: the engine shows a mesh's `visible` a frame late */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };

/** The stands, from where he arrives at the old stair, along the west leg, round the bend, down the steps, to the
 *  mouth: each faced both ways along the tunnel by the turns. */
function stands(): Stand[] {
  const enter = insideOf('trials');
  return [
    { name: 'where he arrives', at: [enter.x, enter.z], facing: enter.facing },
    { name: 'the west leg', at: [-3.4, TUNNEL.stairs[1] + 2], facing: Math.PI / 2 },
    { name: 'round the bend', at: [-1.2, 21.4], facing: Math.PI * 0.75 },
    { name: 'the steps\' head', at: [0, TUNNEL.stairs[1] + 0.3], facing: Math.PI },
    { name: 'half down the steps', at: [0.4, (TUNNEL.stairs[0] + TUNNEL.stairs[1]) / 2], facing: Math.PI },
    { name: 'at the mouth', at: [0, TUNNEL.mouth + 0.5], facing: Math.PI },
  ];
}

/** The ways tried: from above, zoomed out; over the shoulder pitched to its lowest and its highest; through the eyes. */
const TRIES: readonly Try[] = [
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
function outsideOf(p: Vec3): string | null {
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

/** The frame after one drawn and left unread: drawn as the engine shows what's hidden or shown now. */
function settledFrame(lab: Lab): Canvas {
  drawFrame(lab, UNREAD);
  return drawFrame(lab);
}

/** The share of `canvas` (sampled) lit past `LIT` and brighter than `alone` there (the frame with the tunnel alone
 *  shown: what it and the HUD draw, on the engine's canvas too). */
function litShare(canvas: Canvas, alone: Canvas): number {
  let lit = 0, read = 0;
  for (let y = 0; y < canvas.height; y += SAMPLE) {
    for (let x = 0; x < canvas.width; x += SAMPLE) {
      read++;
      const at = (y * canvas.width + x) * 4;
      const light = pixelLight(canvas, at);
      if (light > LIT && light - pixelLight(alone, at) > HERO_CHANGE) lit++;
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
      if ((node as { isMesh?: boolean }).isMesh && shownUnder(node, room.group)) names.add(node.name || part.name || '?');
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

/** The tunnel's own parts in the room: its passage and its roof (tunnel.ts names them). */
function tunnelParts(room: Room): Node[] {
  const parts = room.group.children.filter((part) => part.name === 'tunnel' || part.name === 'tunnel roof');
  if (parts.length !== 2) throw new Error(`lab: trialtunnel: found ${parts.length} of the tunnel's 2 parts`);
  return parts;
}

/** The room's parts round the tunnel shown, as the room stood before the dark (the canary), or as they were. */
function showAround(room: Room, tunnel: Node[]): () => void {
  const was = room.group.children.map((part) => [part, part.visible] as const);
  for (const part of room.group.children) if (!tunnel.includes(part)) part.visible = true;
  return () => {
    for (const [part, shown] of was) part.visible = shown;
  };
}

/** Whether `part` is a light (the room's lights light the tunnel too, and stay). */
const isLight = (part: Node): boolean => Boolean((part as { isLight?: boolean }).isLight);

/** The frames at an eye outside the passage: how much more the frame as played, him hidden, shows than the frame with
 *  the tunnel alone shown (its lights kept), and how much his showing changes. */
function framesAt(lab: Lab, room: Room, canary: boolean): { lit: number; hero: number; shown: string[] } {
  const tunnel = tunnelParts(room);
  const hero = G.player.model.root;
  const putBack = canary ? showAround(room, tunnel) : null;
  const kept = room.group.children.map((part) => [part, part.visible] as const);
  // (the eye's adaptation held, so the three frames differ by what's shown alone)
  holdAdaptation(true);
  try {
    const withHim = settledFrame(lab);
    hero.visible = false;
    const played = settledFrame(lab);
    const shown = shownAround(room, tunnel);
    for (const part of room.group.children) if (!tunnel.includes(part) && !isLight(part)) part.visible = false;
    const alone = settledFrame(lab);
    return { lit: litShare(played, alone), hero: changedShare(withHim, played), shown };
  } finally {
    holdAdaptation(false);
    for (const [part, shown] of kept) part.visible = shown;
    putBack?.();
    hero.visible = true;
  }
}

/** Down the crack into the chamber, the quest taken up for it. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false });
  acceptTrials();
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialtunnel: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** The camera at a stand tried one way, turned to `yaw` about him: where its eye settled. */
async function triedAt(lab: Lab, tried: Try, yaw: number): Promise<Vec3> {
  faceCamera(yaw);
  settleCamera(G.player.pos);
  zoomBy(ZOOM_OUT);
  lookBy(0, tried.pitch);
  await lab.step(TURN_FRAMES);
  return G.camera.position.clone();
}

/** What every stand tried every way found: the eyes outside the passage, and how many were read. */
interface Along { outside: Eye[]; read: number }

/** Every stand tried every way, each eye outside the passage read by its frames. */
async function eyesAlong(lab: Lab, room: Room, canary: boolean): Promise<Along> {
  const outside: Eye[] = [];
  let read = 0;
  for (const tried of TRIES) {
    await viewAs(lab, tried.view);
    for (const at of stands()) {
      await stand(lab, at.at, at.facing);
      for (let k = 0; k < YAWS; k++) {
        const yaw = at.facing + (k / YAWS) * Math.PI * 2;
        const eye = await triedAt(lab, tried, yaw);
        read++;
        const why = outsideOf(eye);
        if (!why) continue;
        const { lit, hero, shown } = framesAt(lab, room, canary);
        outside.push({ stand: at.name, tried: tried.name, yaw, at: eye, outside: why, lit, hero, shown });
      }
    }
  }
  return { outside, read };
}

/** Whether an eye's view shows his body (through the eyes it's hidden by the game). */
const bodyShown = (eye: Eye): boolean => !eye.tried.startsWith('through the eyes');
/** An eye outside the passage that sees more than the dark round the tunnel. */
const notDark = (eye: Eye): boolean => eye.lit > LIT_SHARE;
/** An eye outside the passage from which he's hidden. */
const heroHidden = (eye: Eye): boolean => bodyShown(eye) && eye.hero < HERO_SHARE;

/** The boom over his shoulder in the chamber before the mouth, at its longest, looking back at the tunnel's front:
 *  how far the eye stands from his shoulder (m). */
async function chamberBoom(lab: Lab): Promise<number> {
  await viewAs(lab, 'third');
  await stand(lab, CHAMBER_STAND.at, CHAMBER_STAND.facing);
  const eye = await triedAt(lab, { view: 'third', pitch: 0, name: '' }, Math.PI);
  const p = G.player.pos;
  return Math.hypot(eye.x - p.x, eye.z - p.z);
}

/** The views Kenneth's pictures showed, pictured: over the shoulder pitched lowest, turned square across the passage
 *  at the steps and the bend; and from above zoomed out, across the steps and along them behind him. */
async function pictured(lab: Lab): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  const bend = stands()[2], steps = stands()[4], mouth = stands()[5];
  for (const [view, pitch, at, turn, name] of [
    ['third', -PITCH, steps, Math.PI / 2, 'over the shoulder, pitched lowest, across the steps'],
    ['third', -PITCH, bend, Math.PI / 2, 'over the shoulder, pitched lowest, at the bend'],
    ['third', PITCH, bend, Math.PI, 'over the shoulder, pitched highest, along the passage'],
    ['third', -PITCH, mouth, Math.PI * 1.25, 'over the shoulder, pitched lowest, at the mouth, out of it'],
    ['top', 0, steps, Math.PI / 2, 'from above, zoomed out, across the steps'],
    ['top', 0, steps, Math.PI, 'from above, zoomed out, along the steps behind him'],
  ] as const) {
    await viewAs(lab, view);
    await stand(lab, at.at, at.facing);
    await triedAt(lab, { view, pitch, name }, at.facing + turn);
    const where = `${at === bend ? 'bend' : at === mouth ? 'mouth' : 'steps'}${turn === Math.PI ? '-along' : ''}${pitch > 0 ? '-high' : ''}`;
    shots.push(await lab.screen(`trialtunnel-${view}-${where}`, [name]));
  }
  return shots;
}

/** An eye's line: where it stood, which way, why it's outside and what its frames read. */
function eyeLine(eye: Eye): string {
  const at = `(${eye.at.x.toFixed(2)}, ${eye.at.y.toFixed(2)}, ${eye.at.z.toFixed(2)})`;
  const turned = Math.round((eye.yaw * 180) / Math.PI) % 360;
  const read = `${(eye.lit * 100).toFixed(2)}% lit round him, his showing ${(eye.hero * 100).toFixed(2)}% of it`;
  const shown = eye.shown.length ? ` (shown: ${eye.shown.join(', ')})` : '';
  return `${eye.stand}, ${eye.tried}, turned ${turned} degrees: ${at} ${eye.outside}: ${read}${shown}`;
}

/** What the eyes outside the passage read, in lines and problems. */
function judged(along: Along, canary: boolean, lines: string[], problems: string[]): void {
  const { outside, read } = along;
  lines.push(`${read} eyes read along the tunnel (${stands().length} stands, ${YAWS} turns, ${TRIES.length} ways)`);
  lines.push(`${outside.length} outside its passage, each read by its frames`);
  const lit = outside.filter(notDark), hidden = outside.filter(heroHidden);
  const worst = Math.max(0, ...outside.map((eye) => eye.lit));
  lines.push(`the most lit round him: ${(worst * 100).toFixed(2)}% of the frame (at most ${LIT_SHARE * 100}%)`);
  lines.push(`${lit.length} not dark round him, ${hidden.length} with him hidden`);
  for (const eye of [...lit, ...hidden].slice(0, 12)) lines.push(`  ${eyeLine(eye)}`);
  if (!outside.length) problems.push('no eye stood outside the passage: nothing was read');
  if (canary) {
    if (!lit.length) problems.push('canary: with the room shown round the tunnel, every eye read dark');
    else lines.push('canary caught: with the room shown round the tunnel, eyes read it lit');
    return;
  }
  if (lit.length) problems.push(`${lit.length} of ${outside.length} eyes outside the passage saw more than the dark`);
  if (hidden.length) problems.push(`${hidden.length} of ${outside.length} eyes outside the passage had him hidden`);
}

/** The dark round the tunnel read from every way along it; the chamber's boom past the mouth. */
export async function trialTunnel(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  await toVillage(lab);
  const room: Room | undefined = G.arena.rooms?.trials;
  if (!room) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  try {
    await intoChamber(lab);
    judged(await eyesAlong(lab, room, options.canary), options.canary, lines, problems);
    const boom = await chamberBoom(lab);
    lines.push(`in the chamber before the mouth the boom reaches ${boom.toFixed(2)} m (the chamber's own)`);
    if (boom < CHAMBER_BOOM) problems.push(`in the chamber the boom reached ${boom.toFixed(2)} m, under ${CHAMBER_BOOM}`);
    if (!options.canary) moments.push(...(await pictured(lab)));
  } finally {
    await toVillage(lab);
  }
  return { text: lines.join('\n'), problems, moments };
}
