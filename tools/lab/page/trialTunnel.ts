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
// The worst views are pictured.
//
// What each place opens onto (`TUNNEL_SPACES`, Kenneth: "You should be able to see things if you are standing in front
// of them... Figure a system to make it all work, seamlessly"): at a stand from which the chamber is seen through the
// mouth (`chamberSeenFrom`), the eye over it must see the chamber, as much of the frame lit past the tunnel alone as
// `SEEN_SHARE`; at every other stand, nothing. From above, the walls' caps must stand over the cut walls, and the
// chamber's lights must be out wherever the chamber isn't seen (their glow in the air stood as blobs of light in the
// dark, Kenneth's 363). Its canaries, each of which must be caught (`--canary room|chamber|caps|lights`): the room's
// every part shown again round the tunnel, as it stood before the dark; the chamber kept hidden from the stands that
// open onto it; the caps hidden; the chamber's lights left lit.
import type { Lab, Pictured, Report } from './lab';
import { Node, Vec3 } from './sceneApi.ts';
import { stand, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { portalWalk } from './trialsTunnel';
import { shroudWalks } from './trialShroud';
import { toVillage } from './village';
import { drawFrame, pixelLight, wholeFrame, type Canvas, type CanvasBox } from './light';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { leaveRoom } from '../../../src/game/rooms';
import { faceCamera, holdAdaptation, lookBy, settleCamera, zoomBy, type ViewMode } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { acceptTrials, openRuins, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import { goAsLoadedWith } from '../../../src/game/pr1286Go';
import { insideOf } from '../../../src/data/houses';
import { CRACK, TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { TUNNEL, TUNNEL_BOUNDS } from '../../../src/world/trials/shape';
import * as shape from '../../../src/world/trials/shape';
import * as islandLive from '../../../src/world/trials/islandLive';
import { chamberSeenFrom } from '../../../src/world/houses/trials';
import type { Room } from '../../../src/world/rooms';
import type { PointLight } from '../../../src/engine/api/index.ts';
import { builtRoom } from './roomFrame';
import { cutAtOnce, holdCutFades } from './trialFades';
import { withoutPrompt } from './trialPrompt';
import { fogGlides, playRoomFog } from './trialFogGlide';
import { fogHides, fogLine, fogRead, fogWrong } from './trialFog';
import { unseenLine, unseenLit, unseenWrong } from './trialUnseen';
import { wallsLine, wallsShown, wallsWrong } from './trialWallsShown';

/** A canary `lab trialtunnel` plants: the room shown round the tunnel, the chamber kept hidden where it's seen, the
 *  caps hidden, the chamber's lights left lit, the room's fog taken away, the fog eased with a switch of views,
 *  the fog held over his shoulder, the chamber's lights lit through the fog, the fog's old lines through the walls. */
export type TunnelCanary =
  'room' | 'chamber' | 'caps' | 'lights' | 'fog' | 'glide' | 'third' | 'glow' | 'shroud' | 'walls';


/** `lab trialtunnel`'s options: the canary planted, if any. */
export interface TrialTunnelOptions {
  canary: TunnelCanary | null;
  /** the walks to the portal's pillars alone (`--portal`) */
  portal: boolean;
  /** the fog alone, the eyes along the tunnel, the boom and the portal's walks left out (`--fog`) */
  fogOnly?: boolean;
  /** the eyes along the tunnel and the boom alone, the portal's walks and the fog left out (`--eyes`) */
  eyesOnly?: boolean;
  /** with `fogOnly`: the switches of views at the tunnel's other stands left out, `glidesOnly`'s (`--fog-head`) */
  headOnly?: boolean;
  /** the switches of views at the tunnel's stands past the steps' head alone (`--glides`) */
  glidesOnly?: boolean;
}

/** Which of the fog's reads a run makes: the steps' head's (its fog, its switches of views), the other stands'
 *  switches, or both. */
interface FogParts { head: boolean; others: boolean }

/** A stand along the tunnel: its name, where he stands (x, z), the way along it he faces, and how much of the
 *  chamber it opens onto (0 to 1: the room's `chamberSeenFrom`). */
export interface Stand { name: string; at: readonly [number, number]; facing: number; opens: number }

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
  /** the share of the frame his showing changes with nothing else of the room drawn: what nothing hides */
  heroAlone: number;
  /** the room's meshes shown round the tunnel, by name */
  shown: string[];
  /** how much of the chamber its stand opens onto */
  opens: number;
  /** whether the caps over the cut walls were shown (from above) */
  capped: boolean;
  /** the chamber's lights' strength summed, the tunnel's lantern left out */
  lights: number;
}

/** the frames a turn is drawn for once the camera is settled where it's sent: the room's cut, held at once, follows
 *  the eye in a frame. Settled before its zoom and pitch were set, the boom sprang out over 40 frames an eye, and the
 *  check's 384 eyes were 15 thousand of its frames */
const TURN_FRAMES = 4;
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
const CHAMBER_STAND: Stand = { name: 'in the chamber before the mouth', at: [0, TUNNEL.mouth - 3], facing: 0, opens: 1 };
/** how long the boom must be there at the least (m) */
const CHAMBER_BOOM = 3;
/** a pixel's light (linear) past which it's lit: the room's background, 0x050a10, is some 0.003 */
const LIT = 0.02;
/** the share of the frame (sampled) that may be lit with him and the tunnel hidden: a mote or two of the room's dust */
const LIT_SHARE = 0.004;
/** every how many pixels across and down the frame is sampled */
const SAMPLE = 3;
/** the least share of what his showing changes with nothing else drawn that it must change as played, where his body
 *  is drawn (not through the eyes): held to a share of the frame (0.04%), the ranger in his dark green, lit by the
 *  west leg's lantern alone and seen from above zoomed out, changed 0.02 to 0.03% of it, plainly shown in its picture */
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
const SEEN_SHARE = 0.02;
/** the share of the chamber a stand opens onto past which it must be seen (the steps' middle eases it in) */
const OPENS_SEEN = 0.5;
/** the frames the chamber's showing eases over at the most (it comes in at `REVEAL.rate`, 1.6 a second) */
const REVEAL_FRAMES = 60;
/** the chamber's lights' summed strength that counts as lit (they're scaled by its share seen, out at 0) */
const LIGHTS_OUT = 0.001;
/** a frame read only to be drawn: the engine shows a mesh's `visible` a frame late */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };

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

/** The frame after one drawn and left unread: drawn as the engine shows what's hidden or shown now, and whole, no
 *  draw of it left out for a pipeline still compiling (`wholeFrame`). */
function settledFrame(lab: Lab): Promise<Canvas> {
  drawFrame(lab, UNREAD);
  return wholeFrame(lab);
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
      if (light > LIT && light - pixelLight(alone, at) > LIT_CHANGE) lit++;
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
  if (!caps) throw new Error("lab: trialtunnel: the tunnel has no caps");
  return caps;
}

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

/** Whether `part` is a light (the room's lights light the tunnel too, and stay). */
const isLight = (part: Node): boolean => Boolean((part as { isLight?: boolean }).isLight);

/** The frames at an eye outside the passage: how much more the frame as played, him hidden, shows than the frame with
 *  the tunnel alone shown (its lights kept), and how much his showing changes. */
async function framesAt(lab: Lab, room: Room, canary: TunnelCanary | null, opens: number): Promise<Framed> {
  const tunnel = tunnelParts(room);
  const hero = G.player.model.root;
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
  // (the eye's adaptation held, so the three frames differ by what's shown alone)
  holdAdaptation(true);
  try {
    const withHim = await settledFrame(lab);
    hero.visible = false;
    const played = await settledFrame(lab);
    const shown = shownAround(room, tunnel);
    for (const part of room.group.children) if (!tunnel.includes(part) && !isLight(part)) part.visible = false;
    const alone = await settledFrame(lab);
    for (const part of tunnel) part.visible = false;
    const nothing = await settledFrame(lab);
    hero.visible = true;
    const himAlone = await settledFrame(lab);
    const heroAlone = changedShare(himAlone, nothing);
    return { lit: litShare(played, alone), hero: changedShare(withHim, played), heroAlone, shown, capped, lights };
  } finally {
    holdAdaptation(false);
    for (const [part, shown] of kept) part.visible = shown;
    putBack?.();
    caps.visible = capsShown;
    for (const [light, was] of lightsWere) light.intensity = was;
    hero.visible = true;
  }
}

/** What an eye's frames read: see `Eye`. */
interface Framed { lit: number; hero: number; heroAlone: number; shown: string[]; capped: boolean; lights: number }

/** The room's parts round the tunnel hidden, the chamber kept from a stand that opens onto it (a canary), or as they
 *  were. */
function hideAround(room: Room, tunnel: Node[]): () => void {
  const was = room.group.children.map((part) => [part, part.visible] as const);
  for (const part of room.group.children) if (!tunnel.includes(part) && !isLight(part)) part.visible = false;
  return () => {
    for (const [part, shown] of was) part.visible = shown;
  };
}

/** Down the crack into the chamber, the quest taken up for it. */
export async function intoChamber(lab: Lab): Promise<void> {
  // (out of it first where a part before this one on a check's kept page left him there: the village's way out of a
  // run leaves him in his room, and the crack's door was never near)
  if (G.arena.room === 'trials') {
    leaveRoom();
    await lab.until(() => G.arena.room !== 'trials', DOOR_FRAMES, 'he never left the chamber');
  }
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  // (the Sunken Key turned without its cutscene, lab ruinswake's: round 20)
  openRuins();
  wakeChamber(); // (the chamber awake: its waking is `lab chamberwake`'s)
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialtunnel: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** The camera at a stand tried one way, turned to `yaw` about him: where its eye settled. */
async function triedAt(lab: Lab, tried: Try, yaw: number): Promise<Vec3> {
  faceCamera(yaw);
  zoomBy(ZOOM_OUT);
  lookBy(0, tried.pitch);
  settleCamera(G.player.pos);
  await lab.step(TURN_FRAMES);
  return G.camera.position.clone();
}

/** What every stand tried every way found: the eyes outside the passage, how many were read, and the first eye that
 *  broke each rule pictured. */
interface Along { outside: Eye[]; read: number; shots: Pictured[] }

/** Every stand tried every way, each eye outside the passage read by its frames. */
async function eyesAlong(lab: Lab, room: Room, canary: TunnelCanary | null): Promise<Along> {
  const outside: Eye[] = [];
  const pictured = new Set<string>();
  const shots: Pictured[] = [];
  let read = 0;
  for (const tried of TRIES) {
    await viewAs(lab, tried.view);
    for (const at of stands()) {
      await stand(lab, at.at, at.facing);
      // (the chamber eases in or out as he comes to a stand)
      await lab.step(REVEAL_FRAMES);
      for (let k = 0; k < YAWS; k++) {
        const yaw = at.facing + (k / YAWS) * Math.PI * 2;
        const eye = await triedAt(lab, tried, yaw);
        read++;
        const why = outsideOf(eye);
        if (!why) continue;
        const framed = await framesAt(lab, room, canary, at.opens);
        const found: Eye = {
          stand: at.name, tried: tried.name, yaw, at: eye, outside: why, opens: at.opens, ...framed,
        };
        outside.push(found);
        if (canary === null) await pictureBroken(lab, found, pictured, shots);
      }
    }
  }
  return { outside, read, shots };
}

/** The first eye that breaks each rule pictured as the player sees it there: a count alone said nothing of whether
 *  he was hidden or only small and dim (the west leg from above, zoomed out). */
async function pictureBroken(lab: Lab, eye: Eye, pictured: Set<string>, shots: Pictured[]): Promise<void> {
  for (const rule of RULES) {
    if (pictured.has(rule.name) || !rule.broken(eye)) continue;
    pictured.add(rule.name);
    const name = `trialtunnel-broken-${RULES.indexOf(rule)}`;
    shots.push(await lab.screen(name, [`${rule.name}: ${eyeLine(eye)}`]));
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
/** An eye outside the passage from which he's hidden. */
const heroHidden = (eye: Eye): boolean =>
  bodyShown(eye) && (eye.heroAlone < HERO_READ || eye.hero < HERO_SEEN * eye.heroAlone);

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
  const [, , bend, , steps, mouth] = stands();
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
  const read = `${(eye.lit * 100).toFixed(2)}% lit round him, his showing ${(eye.hero * 100).toFixed(3)}% of it`
    + ` (${(eye.heroAlone * 100).toFixed(3)}% with nothing else drawn)`;
  const shown = eye.shown.length ? ` (shown: ${eye.shown.join(', ')})` : '';
  return `${eye.stand}, ${eye.tried}, turned ${turned} degrees: ${at} ${eye.outside}: ${read}${shown}`;
}

/** A rule every eye outside the passage is held to: its name, the eyes that break it, and the canary that must. */
interface Rule { name: string; broken: (eye: Eye) => boolean; canary: TunnelCanary }

/** The rules: the dark round the tunnel, him shown, the chamber seen where it's opened onto, the caps, the lights. */
const RULES: readonly Rule[] = [
  { name: 'saw more than the dark', broken: notDark, canary: 'room' },
  { name: 'had him hidden', broken: heroHidden, canary: 'room' },
  { name: 'saw none of the chamber its stand opens onto', broken: chamberUnseen, canary: 'chamber' },
  { name: 'had the walls\' caps the wrong way from above', broken: capsWrong, canary: 'caps' },
  { name: 'had the chamber\'s lights lit, shut off from it', broken: lightsOn, canary: 'lights' },
];

/** What the eyes outside the passage read, in lines and problems. */
function judged(along: Along, canary: TunnelCanary | null, lines: string[], problems: string[]): void {
  const { outside, read } = along;
  lines.push(`${read} eyes read along the tunnel (${stands().length} stands, ${YAWS} turns, ${TRIES.length} ways)`);
  lines.push(`${outside.length} outside its passage, each read by its frames`);
  for (const at of stands()) lines.push(`  ${at.name}: opens onto ${(at.opens * 100).toFixed(0)}% of the chamber`);
  const worst = Math.max(0, ...outside.filter(shut).map((eye) => eye.lit));
  lines.push(`the most lit round him, shut off from the chamber: ${(worst * 100).toFixed(2)}% (at most ${LIT_SHARE * 100}%)`);
  const seen = outside.filter((eye) => fromAbove(eye) && eye.opens > OPENS_SEEN);
  const least = seen.length ? Math.min(...seen.map((eye) => eye.lit)) : 0;
  lines.push(`the least of the chamber seen from above where it's opened onto: ${(least * 100).toFixed(2)}%`
    + ` (at least ${SEEN_SHARE * 100}%, ${seen.length} eyes)`);
  if (!outside.length) problems.push('no eye stood outside the passage: nothing was read');
  if (!seen.length) problems.push('no eye from above stood over a stand that opens onto the chamber');
  for (const rule of RULES) {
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

/** The stand in the tunnel its fog is read from: where the player stood (the chamber's middle seen through the mouth,
 *  its sides not). */
const FOG_STANDS = ["the steps' head"];
/** the turns from the stand's own facing the floor he can't see is read at (the player's shot looked back up the
 *  steps, the chamber over the top of the screen) */
const UNSEEN_TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/** The chamber's fog of what he can't see read from above at the steps' head: the mouth's floor seen, the waterfall
 *  and the side walls unseen and drawn black (`trialFog.ts`; its canary `fog`). */
async function fogAlong(
  lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[], problems: string[], parts: FogParts,
) {
  await viewAs(lab, 'top');
  const wrongs: string[] = [];
  const glidesAt: string[] = [];
  const unseenAt: string[] = [];
  const wallsAt: string[] = [];
  playRoomFog(canary === 'glow' ? 'greys' : null);
  const heads = parts.head ? stands().filter((stand) => FOG_STANDS.includes(stand.name)) : [];
  for (const at of heads) {
    await stand(lab, at.at, at.facing);
    await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing);
    await lab.step(REVEAL_FRAMES);
    lines.push(`the fog from above at ${at.name}${fogHides() ? '' : ' (not hiding whole)'}:`);
    for (const turn of UNSEEN_TURNS) {
      await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing + turn);
      await lab.step(REVEAL_FRAMES);
      const unseen = unseenLit(lab, room);
      lines.push(`  turned ${Math.round((turn * 180) / Math.PI)}°, ${unseenLine(unseen)}`);
      const dark = unseenWrong(unseen);
      if (dark) unseenAt.push(`at ${at.name} turned ${Math.round((turn * 180) / Math.PI)}° the fog ${dark}`);
      // (the rock round him drawn: from play, "not sure why this hides half the wall in front of him")
      const walls = await wallsShown(lab, room, canary === 'walls');
      lines.push(`  turned ${Math.round((turn * 180) / Math.PI)}°, ${wallsLine(walls)}`);
      const black = wallsWrong(walls);
      if (black) wallsAt.push(`at ${at.name} turned ${Math.round((turn * 180) / Math.PI)}° the fog ${black}`);
    }
    await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing);
    await lab.step(REVEAL_FRAMES);
    for (const read of await fogRead(lab, room, canary === 'fog')) {
      lines.push(`  ${fogLine(read)}`);
      const wrong = fogWrong(read);
      if (wrong) wrongs.push(`at ${at.name} the fog ${wrong}`);
    }
    if (glidesJudged(canary)) glidesAt.push(...await glidesThere(lab, room, canary, lines));
  }
  // (and in the tunnel's other stands, from play: "some lights flicker in the fog of war when changing views", "In
  // the tunnel")
  const othersRead = parts.others && glidesJudged(canary);
  const others = othersRead ? stands().filter((stand) => !FOG_STANDS.includes(stand.name)) : [];
  for (const at of others) {
    await stand(lab, at.at, at.facing);
    await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing);
    await lab.step(REVEAL_FRAMES);
    lines.push(`the switches of views at ${at.name}:`);
    glidesAt.push(...(await glidesThere(lab, room, canary, lines)).map((wrong) => `at ${at.name}, ${wrong}`));
  }
  playRoomFog(null);
  if (canary === null) problems.push(...unseenAt);
  else if (canary === 'glow') {
    if (unseenAt.length) lines.push(`canary glow caught: ${unseenAt[0]}`);
    else problems.push('canary glow: what he can\'t see read dark with the fog greying it, not hiding it');
  }
  if (canary === null) problems.push(...wallsAt);
  else if (canary === 'walls') {
    if (wallsAt.length) lines.push(`canary walls caught: ${wallsAt[0]}`);
    else problems.push('canary walls: the walls read drawn with the fog\'s old lines through them');
  }
  if (canary === null) problems.push(...wrongs);
  else if (canary === 'fog') {
    if (wrongs.length) lines.push(`canary fog caught: ${wrongs[0]}`);
    else problems.push('canary fog: the fog read right with the room\'s sight taken away');
  }
  if (canary === null) problems.push(...glidesAt);
  else if (canary === 'glide' || canary === 'third') {
    if (glidesAt.length) lines.push(`canary ${canary} caught: ${glidesAt.join('; ')}`);
    else problems.push(`canary ${canary}: the fog read right through the switches as the canary played it`);
  }
}

/** Whether the switches of views are judged in a run with `canary`: the fog's and the glow's canaries read the
 *  settled view alone, and the switches at seven stands took them past 15 minutes. */
const glidesJudged = (canary: TunnelCanary | null): boolean =>
  canary === null || canary === 'glide' || canary === 'third';

/** the switches' frames with a glow where he can't see, pictured for the run's moments */
const glideShots: Pictured[] = [];

/** the frames a view is given to settle before a switch is read from it */
const VIEW_SETTLE = 60;

/**
 * Where he stands, the fog read through a switch of views up to above and back, the cut's fades let go as the game
 * eases them (`trialFogGlide.ts`), its lines added; what's wrong in it.
 */
async function glidesThere(lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[]): Promise<string[]> {
  await lab.useView('third');
  holdCutFades(false);
  try {
    await lab.step(VIEW_SETTLE);
    const played = canary === 'glide' ? 'eased' : canary === 'third' ? 'always' : null;
    const glides = await fogGlides(lab, room, played);
    lines.push(...glides.lines.map((line) => `  ${line}`));
    glideShots.push(...glides.shots);
    return glides.wrongs;
  } finally {
    holdCutFades(true);
    await lab.useView('top');
    await lab.step(VIEW_SETTLE);
  }
}

/** The dark round the tunnel from every eye along it, and the chamber's boom past the mouth, read into `lines`. */
async function eyesAndBoom(
  lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[], problems: string[],
): Promise<Pictured[]> {
  const along = await eyesAlong(lab, room, canary);
  judged(along, canary, lines, problems);
  const boom = await chamberBoom(lab);
  lines.push(`in the chamber before the mouth the boom reaches ${boom.toFixed(2)} m (the chamber's own)`);
  if (boom < CHAMBER_BOOM) problems.push(`in the chamber the boom reached ${boom.toFixed(2)} m, under ${CHAMBER_BOOM}`);
  return along.shots;
}

/** The eyes and the boom, the room's fog of what he can't see taken away for the `room` canary: from above it
 *  hides the room shown round the tunnel black too, and the canary went unseen by the dark's own rule. */
async function eyesAndBoomAlone(
  lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[], problems: string[],
): Promise<Pictured[]> {
  const sight = room.sight;
  if (canary === 'room') room.sight = undefined;
  try {
    return await eyesAndBoom(lab, room, canary, lines, problems);
  } finally {
    room.sight = sight;
  }
}

/** `lab trialtunnel`, the room's cut read settled from each eye (`cutAtOnce`: its fades are `trialzoom`'s). */
export async function trialTunnel(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  return withoutPrompt(() => cutAtOnce(() => tunnelRead(lab, options)));
}

/** The dark round the tunnel read from every way along it; the chamber's boom past the mouth. */
async function tunnelRead(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  await toVillage(lab);
  const room: Room | undefined = builtRoom('trials');
  if (!room) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  glideShots.length = 0;
  try {
    // The main side of --ab predates the shared face and shortcut. Walk in there as before.
    if (options.portal && !options.canary && 'PORTAL_FACE' in shape) {
      const zStart = shape.PORTAL_FACE.z - 3;
      goAsLoadedWith('stairs');
      await lab.until(() => G.arena.room === 'trials' && Math.abs(G.player.pos.z - zStart) < 0.05,
        900, 'the stairs preview never reached the portal');
      await lab.step(15);
      const { x, z } = G.player.pos;
      lines.push(`?go=stairs at (${x.toFixed(2)}, ${z.toFixed(2)}), facing ${G.player.facing.toFixed(2)}`);
      if (Math.abs(x) > 0.05 || Math.abs(z - zStart) > 0.05 || Math.cos(G.player.facing) < 0.99)
        problems.push('stairs preview did not settle facing the opening');
      moments.push(await lab.screen('stairs-preview', ['Arrival from the preview link']));
    } else await intoChamber(lab);
    // (the walk through the portal goes with the fog's half: `lab check` runs the parts side by side)
    if (!options.canary && !options.eyesOnly && !options.glidesOnly) await portalWalk(lab, lines, problems, moments);
    if (options.portal && !options.canary) return { text: lines.join('\n'), problems, moments };
    if (options.glidesOnly) {
      await fogAlong(lab, room, options.canary, lines, problems, { head: false, others: true });
      return { text: lines.join('\n'), problems, moments: [...moments, ...glideShots] };
    }
    if (!options.fogOnly || options.canary === 'shroud') {
      lines.push('walked in at the mouth, over his shoulder and through the eyes:');
      problems.push(...await shroudWalks(lab, room, options.canary === 'shroud', lines));
    }
    if (options.canary === 'shroud') return { text: lines.join('\n'), problems, moments };
    if (!options.fogOnly) moments.push(...await eyesAndBoomAlone(lab, room, options.canary, lines, problems));
    const fogParts = { head: true, others: !options.headOnly };
    if (!options.eyesOnly) await fogAlong(lab, room, options.canary, lines, problems, fogParts);
    moments.push(...glideShots);
    if (options.canary === null && !options.fogOnly) moments.push(...(await pictured(lab)));
  } finally {
    await toVillage(lab);
  }
  return { text: lines.join('\n'), problems, moments };
}
