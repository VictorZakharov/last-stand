// The frame: the page's canvas (the engine's, core/screen.ts: three's renderer is gone, #973), the frame's grade
// values handed to the engine (`src/engine`), and the camera rig: top-down, over the shoulder or first person.
import {
  Color, floats, Geometry, Light, Mat3, Mat4, Maths, Node, OrthoCamera, PerspectiveCamera, Quat,
  Texture, Vec2, Vec3, World,
} from '../engine/api/index.ts';
import { Flight, arcBump, smoother, type Window } from './flight';
import { aimSight } from './sight';
import { setWholeView, wholeView } from './wholeView';
import { GameScreen } from './screen';
import { G } from '../state';
import { bootRust, drawRust, drawRustOver, fitRustTargets, handedLater, type FramePicture, rustFrame, rustFrameSquare, rustPlain, rustSamples, RUST } from '../engine';
import { perfClock } from './perfClock';
import { sunShadowStill } from '../world/props';
import type { Wall, WallHit } from '../world/wall';
import { PLAIN_GRADE, type Grade } from '../engine/globals';
import { moonShadowKept } from '../world/moonShadow';
import { groundHeight } from '../world/ground';
import { keepOffPosts, postsReach } from './nearPosts';
import { CAMERA } from '../data/balance';
import { clamp, damp } from '../util';
import { faceTakes, leaveFace, settleFace, towardsFace } from './faceView';
import { sortBlendedFrom, updateSeeThrough } from './seeThrough';
import { builtOpening, fenceOpened, holeOpening, propsHideHim, propsOpening } from './heroHidden';
import type { QualityPreset } from '../data/quality';
import { hdrCanvasMade, hdrLevels, initHdr } from './hdr';
import { bloodMask, fitBloodMask } from './bloodEdges';
import { AS_THEY_ARE, type Closer } from '../entities/eyesFrame';
import { ARMS_LAYER, WARM_LAYER, GHOST_COUNT_LAYER } from './layers';
import { gpuFence, setFrameFence } from './frameLoop';
import { screenShakeOn } from './screenShake';
import { engineWorkDone, PIPELINES } from '../engine/pipelinesAside';
import { frameDrawn, frameStill } from './stillFrame';
import { overlayRows } from '../engine/overlay';
import { shapesDrawnOn } from '../engine/shapePictures';
import { sendPainted } from '../ui/overlay/atlas';
import { noOutlines } from '../engine/outlined';

/** Final colour: above HI_KNEE the brightest channel eases towards HI_CAP (hue kept); in HDR towards as much more
 *  as the peak has room over the paper white (`uCap`), so the highlights it grows aren't all held at SDR's. */
const HI_KNEE = 1, HI_CAP = 2;
/** HDR (core/hdr.ts): the share of white (as shown) under which the frame shows as on an SDR screen; above it the
 *  highlights grow towards the peak */
export const HDR_KNEE = 0.5;
/**
 * The eye adapts to how bright an area is, at two scales: where the average light over a small area (a 16x9
 * grid of the frame) or a large one (4x3) is over its target, the light above a base is compressed on a
 * power curve that brings that average down to the target. The dim part of every pixel is kept, so the ground
 * round a bright effect never darkens into a shadow, and a curve (not a scale) keeps a glow's falloff instead
 * of flattening it into a disc. Measured after bloom, which then still sees the full light (the eye sees the
 * halos too). The targets [small, large] sit just above each view's ordinary scenes (the close views see the
 * ground the staff light lights up close; the top view's is for its full distance and eases towards `lobby`
 * as it zooms in), which they leave untouched.
 */
const ADAPT = { top: [0.35, 0.11], lobby: [0.45, 0.13], third: [1.2, 0.26], first: [0.5, 0.13] } as const;
/**
 * The top view's large target (the lobby's too, which it zooms in to) is for the night crypt; a brighter
 * biome's ordinary scenes sit higher (the daylit forest's 4x3 areas average about 2.3 times the crypt's), so
 * the biome scales it (`BiomeLook.adapt`).
 * At the crypt's target the forest sat right at it doing nothing, and any effect tipped the area round it
 * over: all its ground compressed into a flat grey veil. (The small target is local enough, and the close
 * views look at the sky, which needs their targets as they are.)
 */
let adaptScale = 1;
/** How far the targets through the eyes are the third person's (1: the same; over it, past them), which daylight leaves alone. The eyes' own are for a
 *  dark night's effects close up: by day the sky and pale stone alone are over them, and all of a castle in the sun was
 *  pressed into one grey (from the owner: "some issue with color in 1st person, 3rd okay"). */
let eyesByDay = 0;
export function setAdaptScale(k: number, eyes = 0): void {
  adaptScale = k;
  eyesByDay = eyes;
}
/** `?adapt=0` holds the adaptation off (a studio render measured against a picture: its colours mustn't follow how
 *  much of the frame is dark hair) */
const NO_ADAPT = typeof location !== 'undefined' && /[?&]adapt=0/.test(location.search);
/** the adaptation held off from now on, or no longer, as `?adapt=0` holds it (the lab's haze draws a frame both ways) */
let adaptHeld = NO_ADAPT;
export function holdAdaptation(off: boolean): void { adaptHeld = off || NO_ADAPT; }
/** bloom left out from now on, or no longer (the lab's trail draws where an effect is, not its glow round it) */
let bloomHeld = false;
export function holdBloom(off: boolean): void {
  bloomHeld = off;
}
/** the share of the scene's pixels each way bloom draws at (`setBloomShare`) */
let bloomShare = 1;
/**
 * Bloom drawn at `share` of the scene's pixels each way (Low's half; from play, an S25 Edge's Profile at full res:
 * bloom 6 ms of an 80 ms frame): its targets sized again, so nothing compiles. Each of its levels is then as wide on
 * the screen as the next one up was.
 */
export function setBloomShare(share: number): void {
  bloomShare = share;
}
/** bloom's strength as last set (the Rust engine is told it against the game's own) */
let bloomStrengthNow = 0.85;
/** Bloom's strength (photo mode's, `core/photoLook.ts`; `BLOOM_STRENGTH` the game's own): a uniform, so nothing
 *  compiles. */
export function setBloomStrength(strength: number): void {
  bloomStrengthNow = strength;
}
/** Whether bloom is drawn now: Very low draws none, and a harness may hold it off. */
export const bloomDrawn = (): boolean => !bloomHeld && bloomShare > 0;

/** The pixels bloom's passes draw into targets of this module's a frame (the lab's): none, as it has no passes. */
export function bloomPixels(): number {
  return 0;
}
/** bloom's strength as the game draws it */
export const BLOOM_STRENGTH = 0.85;
/**
 * The grade's values, each `{ value }`: set here each frame and by photo mode (core/photoLook.ts), handed to the
 * engine as it draws a frame (`render`).
 */
const grade = {
  uniforms: {
    uTime: { value: 0 },
    uHurt: { value: 0 },
    uVignette: { value: 1.05 },
    uLow: { value: 0 }, uBeat: { value: 0 }, tBlood: { value: null as Texture | null },
    uSmall: { value: ADAPT.top[0] as number }, uLarge: { value: ADAPT.top[1] as number },
    uCap: { value: HI_CAP - HI_KNEE },
    uHdr: { value: 0 }, uPaper: { value: 1 }, uPeak: { value: 1 },
    // photo mode's look (core/photoLook.ts), read only while it's on (`uPhoto`): neutral and left out otherwise
    uPhoto: { value: 0 }, uExposure: { value: 1 }, uContrast: { value: 1 }, uSaturation: { value: 1 },
    uFilterLo: { value: new Mat3() }, uFilterHi: { value: new Mat3() }, uFilterMix: { value: 0 },
    uBlur: { value: 0 }, uFocusY: { value: 0.5 }, uFocusBand: { value: 0.1 },
  },
};
/** The grade's values (`grade`): photo mode's look sets them. */
export const gradeUniforms = (): typeof grade.uniforms => grade.uniforms;

/** The scene's size and samples, as three's render target for it held them: nothing is drawn into it (the scene is
 *  the engine's); what a warm-up is handed and what sizes points by. */
export interface SceneTarget { width: number; height: number; samples: number }

let gl: GameScreen;
const sceneRT: SceneTarget = { width: 1, height: 1, samples: 4 };

/** A pass's full-screen triangle as three's full-screen quad has it, to compile a pass's material on: positions and
 *  uvs alone, as normals would make another program. Seen through `passCamera`. */
export function passTriangle(): Geometry {
  const quad = new Geometry();
  quad.setAttribute('position', floats([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  quad.setAttribute('uv', floats([0, 2, 0, 0, 2, 0], 2));
  return quad;
}
/** what a pass's triangle is seen through, as three's full-screen quad's */
export const passCamera = new OrthoCamera(-1, 1, 1, -1, 0, 1);

const rig = {
  /** how long the glide into the view under way takes (s): a switch's, or longer back from a staged shot */
  glideFor: CAMERA.switchTime,
  /** the glide is back from a cutscene's shot (`stageCamera(null)`), and whether its length was set by how far it
   *  goes (on its first frame, where the view it ends in is known) */
  fromScene: false, sized: false,
  /** the staged camera's move as the glide back began (m/s; its turn, rad/s about the axis), carried into its start */
  fromSpeed: new Vec3(), fromSpin: new Vec3(),
  /** the floor the view from above looks at, eased as he climbs */
  floor: 0,
  zoom: 1,
  targetZoom: 1,
  shake: 0,
  impulse: new Vec3(), impulseAt: -Infinity,
  /** the field of view's widening for speed (kickFov), and what it eases to this frame */
  kick: 0, kickTo: 0,
  /** the view's roll through the eyes (rollView, rad), and what it eases to this frame */
  roll: 0, rollTo: 0,
  /** the eyes' lift (liftView, m) and the view's tip down (tipView, rad), and what each eases to this frame */
  lift: 0, liftTo: 0, tip: 0, tipTo: 0,
  /** the camera carried up with a hero aloft (soarView, m) and pulled out from him (a share of its distance), and
   *  what each eases to this frame */
  soar: 0, soarTo: 0, pull: 0, pullTo: 0,
  focus: new Vec3(),
  hurt: 0,
  yaw: 0,          // rotation around the focus; 0 looks toward -Z
  targetYaw: 0,
  /** the top-down view's yaw (its middle-drag orbit), kept while a close view turns the camera */
  topYaw: 0,
  view: 'top' as ViewMode,
  fromView: 'top' as ViewMode,
  look: 0,         // close views: pitch below the horizon
  boom: CAMERA.third.boom,
  targetBoom: CAMERA.third.boom,
  /** a view switch glides from the pose the camera had (blend 0) to the new view's (1) */
  blend: 1,
  /** the glide back from a staged shot that flew, its time (s: `STAGE_LEAVE`), 0 for a view switch's own */
  leave: 0,
  /** how far that glide bows out of its straight line at its middle (m): back off the spot and up, a crane's move */
  leaveArc: new Vec3(),
  /** whether the glide back from a staged shot is a crane's (`leaveArc`, on a quintic) */
  crane: false,
  fromPos: new Vec3(),
  fromQuat: new Quat(),
  fromFov: CAMERA.fov,
  fromNear: 0.5,
};

/** the arms camera's near and far planes (m): they're within reach */
const ARMS_NEAR = 0.03, ARMS_FAR = 6;
/**
 * Through the eyes, a hero's arms and what they hold can be drawn on a layer of their own (`ARMS_LAYER`) by a camera
 * of their own (`drawArms`), placed as the world's but with a narrower view, over the frame the world drew, as games
 * draw a first-person weapon: drawn through the world's 66 degrees (98 across on a wide screen), a weapon at the
 * frame's edge leaned in towards the middle, and a fist near the camera looked huge. The world's lights light them
 * too: every light is on their layer as well (`lightThePasses`).
 */
const armsCam = new PerspectiveCamera();
armsCam.layers.set(ARMS_LAYER);
/** the arms camera's field of view (vertical, degrees) while it draws them, none while the world's camera does */
let armsFov: number | null = null;
/** how much closer than they are it sees them */
let armsCloser: Readonly<Closer> = AS_THEY_ARE;
const _closer = new Mat4();

/**
 * Every light of `scene` on the arms' layer and the warm-ups' as well, from the moment it's added: a light missing
 * from a pass changes its lights' count, and every material it draws compiles again. (Put on it once, as the arms
 * were first drawn, a hero built afresh by a class switch brought his own light in after, and his arms compiled
 * mid-run: #268.)
 */
function lightThePasses(scene: World): void {
  const onPasses = (o: Node) => {
    if (!(o as Light).isLight) return;
    o.layers.enable(ARMS_LAYER);
    o.layers.enable(WARM_LAYER);
    // (the count of ghosts too: three keys even an unlit program by the lights in view, and one counted with none
    // was a program of its own, made at its first draw)
    o.layers.enable(GHOST_COUNT_LAYER);
  };
  scene.traverse(onPasses);
  // (the event's child is a node: the world's own events are typed loosely)
  scene.addEventListener('childadded', ({ child }) => (child as Node).traverse(onPasses));
}

/** The arms layer drawn by its own camera at `fov` (vertical, degrees) from this frame on, `closer` than they are, or no
 *  longer (null). */
export function drawArms(fov: number | null, closer: Readonly<Closer> = AS_THEY_ARE): void {
  armsFov = fov;
  armsCloser = closer;
}

/** The camera the arms are seen through this frame: their own while it draws them, else the world's. */
export function armsCamera(): PerspectiveCamera {
  if (armsFov === null) return G.camera as PerspectiveCamera;
  placeArmsCamera();
  return armsCam;
}

/** Where a point of what the arms hold (world, as posed) is seen in the world's view, into `out`: through their own
 *  camera it shows where the world's shows a point as far ahead and as far across the view by the views' widths, so
 *  what leaves from it (a skill cast from the weapon's tip) leaves where the weapon is seen. The point itself while the
 *  world's camera draws the arms. */
export function seenFromArms(p: Vec3, out: Vec3): Vec3 {
  if (armsFov === null) return out.copy(p);
  placeArmsCamera();
  const cam = G.camera as PerspectiveCamera;
  const half = Math.tan((cam.fov * Math.PI) / 360), k = half / Math.tan((armsCam.fov * Math.PI) / 360);
  const local = armsCam.worldToLocal(out.copy(p)), { times, across, up } = armsCloser;
  local.x = local.x * k * times - local.z * half * cam.aspect * across;
  local.y = local.y * k * times - local.z * half * up;
  return armsCam.localToWorld(local);
}

/** How many times larger what the arms' own camera draws is seen than the world's camera would show it at the same
 *  depth (1 while the world's camera draws the arms): what is sized against the hand in view takes it. */
export function armsScale(): number {
  if (armsFov === null) return 1;
  const cam = G.camera as PerspectiveCamera;
  return (armsCloser.times * Math.tan((cam.fov * Math.PI) / 360)) / Math.tan((armsFov * Math.PI) / 360);
}

/** The arms camera where the world's is, looking as it looks, its own view. */
function placeArmsCamera(): void {
  const cam = G.camera as PerspectiveCamera;
  cam.updateMatrixWorld();
  armsCam.position.copy(cam.position);
  armsCam.quaternion.copy(cam.quaternion);
  armsCam.aspect = cam.aspect;
  armsCam.fov = armsFov ?? cam.fov;
  armsCam.near = ARMS_NEAR;
  armsCam.far = ARMS_FAR;
  armsCam.updateProjectionMatrix();
  const { times, across, up } = armsCloser;
  if (times !== 1 || across || up) {
    armsCam.projectionMatrix.premultiply(_closer.set(times, 0, 0, across, 0, times, 0, up, 0, 0, 1, 0, 0, 0, 0, 1));
    armsCam.projectionMatrixInverse.copy(armsCam.projectionMatrix).invert();
  }
  armsCam.updateMatrixWorld();
}

/** the frames over which the sun's shadow is drawn every other one on WebGPU: from about 90 a second (ms a frame) */
const SHADOW_IN_TURNS_MS = 1000 / 65;
/** how much of the frames' mean a new frame moves (about the last 10 frames') */
const FRAME_MEAN_SHARE = 0.1;
const SHADOW_EVERY_FRAME = typeof location !== 'undefined' && /[?&]shadowEvery=1/.test(location.search);
let lastFrameAt = 0;
let frameMean = SHADOW_IN_TURNS_MS;
let shadowDrawnLast = false;
/** whether the quality level draws the sun's shadow every other frame whatever the frame rate (Very low) */
let shadowInTurns = false;
/** The sun's shadow drawn every other frame (`on`, a quality level's), or as the frame rate has it. */
export function setShadowInTurns(on: boolean): void { shadowInTurns = on; }
/** For a harness: whether the level draws the sun's shadow in turns, and the bloom's share of the pixels. */
export const shadowInTurnsNow = (): boolean => shadowInTurns;
export const bloomShareNow = (): number => bloomShare;

/**
 * The sun's shadow drawn every other frame while the frames come fast: its pass was a sixth of the frame's JS on WebGPU,
 * and at 144 a second its 72 show no lag. Told by the frames' mean: by each frame's own time, a frame that missed the
 * screen's refresh (13.9 ms at 144 Hz) had the next draw the shadow too, which missed it again, and the game stayed at
 * half the screen's rate with the shadow in every frame. A 60 Hz screen's stay whole. (`?shadowEvery=1` draws it every
 * frame, to compare.) A level may ask for it in turns at any frame rate (Very low, `setShadowInTurns`).
 */
function sunShadowInTurns(): void {
  const now = performance.now();
  frameMean += (Math.min(now - lastFrameAt, 2 * SHADOW_IN_TURNS_MS) - frameMean) * FRAME_MEAN_SHARE;
  const fast = frameMean < SHADOW_IN_TURNS_MS;
  lastFrameAt = now;
  const turns = shadowInTurns || fast;
  // Never hold the previous projection as the village's light moves to a new sample. On a
  // time-lapse or a photo slider that left every other frame with the previous hour's shadows.
  const shadow = G.arena.moon.shadow;
  const moved = shadow.viewOrigin && !shadow.viewOrigin.equals(shadow.camera.position);
  const skip = turns && shadowDrawnLast && !SHADOW_EVERY_FRAME && !moved;
  shadowDrawnLast = !skip;
  // (where the sun's shadow is the still world's alone, it's drawn with the still shadows, by no frame of its own)
  // (nor where its map is kept, the village's: set to draw here every frame, the whole map was drawn again, every
  // tree, the palisade and the hero, 430k triangles of a frame's 1.3M on High, and the kept copy then laid over it)
  shadow.autoUpdate = !skip && !sunShadowStill() && !moonShadowKept();
}

/** top-down (the default), over the shoulder, or through the character's eyes */
export type ViewMode = 'top' | 'third' | 'first';
export const VIEWS: ViewMode[] = ['top', 'third', 'first'];

/** the side of the largest texture the overlays' atlas is sized within (WebGPU's least limit is 8192) */
const MOST_TEXTURE_SIDE = 8192;

/** The engine made on the page's canvas in `container`, and the scene and camera the game is drawn from: its canvas
 *  in extended range where HDR is wanted as it starts and `hdrAllowed` (the level the boot starts at lets it). */
export async function initRenderer(container: HTMLElement, hdrAllowed: boolean, scene: World) {
  const { canvas, hdr } = await bootRust(container, initHdr(hdrAllowed));
  hdrCanvasMade(hdr);
  const renderer = gl = new GameScreen(canvas, MOST_TEXTURE_SIDE);
  const cr = canvasRatio();
  const cw = window.innerWidth, ch = window.innerHeight;
  renderer.setPixelRatio(cr);
  renderer.setSize(cw, ch);
  canvasFitted.w = cw; canvasFitted.h = ch; canvasFitted.pr = cr;
  // (each uncapped frame waits for the GPU to be done with all but the last frame: the engine's queue, which draws
  // it. Fenced on three's own device, the fence waited for the overlays' canvas alone, never the engine's frame.)
  setFrameFence(gpuFence({ onSubmittedWorkDone: engineWorkDone }));

  scene.background = new Color(0x030307);
  lightThePasses(scene);
  const camera = new PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.5, 300);

  const size = sceneSize(new Vec2());
  // (never drawn into: it holds the scene's size and samples for what reads them, `pointScale`, `sceneSamples`)
  sceneRT.width = size.x;
  sceneRT.height = size.y;
  grade.uniforms.tBlood.value = bloodMask;
  G.camera = camera; G.renderer = renderer;
  window.addEventListener('resize', fitViewport);
  fitViewport();
  return { scene, camera, renderer };
}

/** The frame's box within the canvas (physical pixels): the whole of it, the window's, so `left`, `top` and `bottom`
 *  are 0. */
export interface FrameRect { left: number; top: number; bottom: number; width: number; height: number }

/** the window size, device pixel ratio, and target canvas CSS size last fitted */
const fitted = { w: 0, h: 0, dpr: 0, cw: 0, ch: 0 };
/** the CSS size and pixel ratio the backing canvas was last allocated at */
const canvasFitted = { w: 0, h: 0, pr: 0 };

/** The frame's box on the screen, in physical pixels: the window's whole. */
export function frameRect(): FrameRect {
  const pr = gl.getPixelRatio();
  const width = Math.floor((fitted.w || window.innerWidth) * pr);
  const height = Math.floor((fitted.h || window.innerHeight) * pr);
  return { left: 0, top: 0, bottom: 0, width, height };
}

/** the most pixels the scene renders: the quality's, and Auto's budget (core/quality.ts) */
let pixelCap = Infinity;
/** the MSAA samples the quality level asks for, at one pixel per css px (`samplesOn` divides them by the scene's) */
let askedSamples = 0;
/** the share of the screen's pixels each way the game asks for (the player's Resolution, else the level's
 *  `sceneShare` in data/quality.ts): what its samples are fitted to, whatever share a harness sets after (a share set
 *  for one frame makes no pipeline again) */
let levelShare = 1;
/**
 * The MSAA samples of a scene of `ratio` pixels per css px (the screen's by the level's share of it: a scene at a
 * share of a phone's pixels each way is as coarse as a laptop's): the level's divided by it, to 4 or none, the
 * counts WebGPU draws (its 1 or 4: a 2 asked of the engine was drawn as one, and High and Medium drew no antialiasing
 * at all). A dense screen's pixels are already as fine as its samples would make an edge, and its samples cost the
 * most: with `msaa / sceneShare === 4` at every level (`data/quality.ts`), strict `> 2` draws 4 samples below 2x DPR
 * and 1 sample from 2x DPR up across all four levels, eliminating the 2x Retina `low (4x) -> medium (1x) -> high (4x)`
 * MSAA inversion and its 103 late pipeline compiles on Auto quality transitions (traces 11CW-PY3R, WSCE-4DBY).
 */
function samplesOn(asked: number, ratio: number): number {
  return asked / ratio > 2 ? 4 : 0;
}
/** Sets the scene's MSAA to the level's samples on this screen: the engine's. */
function fitSamples(): void {
  const samples = samplesOn(askedSamples, canvasRatio() * levelShare);
  sceneRT.samples = samples;
  rustSamples(samples);
}
/** Requested MSAA after display scaling. Zero asks for a single-sample scene. */
export const sceneSamples = (): number => sceneRT.samples;
/** Samples per pixel in Bulwark's active scene target. WebGL2 uses one even when High asks for four. */
export const drawnSceneSamples = (): number => RUST.bridge?.handle.scene_samples() ?? 0;
let pixelBudget = Infinity;
/** a scene of fewer pixels than the screen's renders a share of its pixels each way rounded down to a multiple of
 *  this (a power of two: the share times the screen's pixels comes out the same whatever the OS's scaling) */
const SHARE_STEP = 1 / 256;
/**
 * The canvas's pixels per css px: the screen's own. What is rendered is counted in the screen's pixels, never by the
 * OS's scaling (a 4K screen at 300% is a window of 1280x720 css px, at 100% of 3840x2160: both render the same).
 */
const screenRatio = (): number => window.devicePixelRatio || 1;
const canvasRatio = screenRatio;
/** The screen's pixels under the window. */
export function screenPixels(): number {
  const ratio = screenRatio();
  return Math.floor(window.innerWidth * ratio) * Math.floor(window.innerHeight * ratio);
}
/** The most pixels the scene renders now: the screen's, within the quality's and Auto's budget. */
export const scenePixels = (): number =>
  Math.max(Math.min(screenPixels() * resolutionShare * resolutionShare, pixelCap, pixelBudget), screenPixels() * closeShare * closeShare);
/**
 * The share of the screen's pixels each way the scene renders, set by `setRenderQuality` from the preset's
 * `sceneShare`: the quality level's (data/quality.ts), or the player's Resolution where it isn't Auto (`apply` in
 * core/quality.ts lays it over the level). It was the player's alone, which no level lowered (from play, "I want to
 * run the game at full phone res"), then the level's alone (#1256: "lets remove resolution slider 100% to 25% from
 * pause menu settings and autotoggle 100% on high, 75% on medium, 50% at low, and 25% at very low"; Very low's a
 * half since), and now the level's by default, the player's where chosen ("bring back resolution slider... but have
 * an Auto option, which will be the default"). Nothing lowers a share the player chose: no cap, no level, not Auto.
 */
let resolutionShare = 1;
/** the least share each way while someone is looked at close (a talk: game/talkSharp.ts), over the level's and Auto's
 *  budget; 0: none */
let closeShare = 0;
/** The share of the screen's pixels each way the scene renders: all of them, or as many as `scenePixels` gives. */
function sceneShare(): number {
  const most = Math.min(pixelCap, pixelBudget);
  const screen = screenPixels() * resolutionShare * resolutionShare;
  const budgeted = most >= screen ? 1 : Math.sqrt(most / screen);
  const share = budgeted * resolutionShare;
  if (share >= 1) return 1;
  return Math.max(SHARE_STEP, closeShare, Math.floor(share / SHARE_STEP) * SHARE_STEP);
}
/** The scene drawn at `share` of the screen's pixels each way, live: the scene's targets sized again, no shader
 *  changed. A harness's: the game sets it through `setRenderQuality` alone (the level's or the player's), which
 *  undoes it. */
export function setResolutionShare(share: number): void {
  resolutionShare = Math.min(1, Math.max(SHARE_STEP, share));
  if (applySceneRatio()) fitSceneTarget();
}
/** The scene drawn at `share` of the screen's pixels each way at the least from here on, live as a level's own is, its
 *  samples the level's: 0 for the level's share alone. */
export function setCloseShare(share: number): void {
  if (share === closeShare) return;
  closeShare = share;
  if (applySceneRatio()) fitSceneTarget();
}
/** The scene's pixels per css px (the last pass scales it up to the canvas). */
export const sceneRatio = (): number => screenRatio() * sceneShare();
/** The scene's render size in pixels (the canvas's at the scene's own ratio). */
export function sceneSize(out: Vec2): Vec2 {
  const r = sceneRatio();
  return out.set(Math.floor(window.innerWidth * r), Math.floor(window.innerHeight * r));
}
/**
 * Fit the canvas, render targets and camera to the window. Runs on resize and every frame, as
 * moving the window to another monitor can change the pixel ratio without a resize event, and can
 * report a zero size on the way: that would leave zero-sized render targets (a black screen) until
 * the next resize, so the last real size stays. Returns whether anything changed.
 */
function fitViewport(): boolean {
  const w = window.innerWidth, h = window.innerHeight, dpr = window.devicePixelRatio || 1;
  if (w < 1 || h < 1) return false;
  const cr = canvasRatio();
  const cw = w, ch = h;
  if (w === fitted.w && h === fitted.h && dpr === fitted.dpr && cw === fitted.cw && ch === fitted.ch) return false;
  const dprChanged = dpr !== fitted.dpr;
  fitted.w = w; fitted.h = h; fitted.dpr = dpr; fitted.cw = cw; fitted.ch = ch;
  G.camera.aspect = w / h;
  G.camera.updateProjectionMatrix();
  if (cw !== canvasFitted.w || ch !== canvasFitted.h || cr !== canvasFitted.pr) {
    if (cr !== gl.getPixelRatio()) gl.setPixelRatio(cr);
    gl.setSize(cw, ch);
    canvasFitted.w = cw; canvasFitted.h = ch; canvasFitted.pr = cr;
  }
  applySceneRatio();
  fitSceneTarget();
  if (dprChanged && askedSamples > 0) fitSamples();
  return true;
}

/** The target that holds the scene's size and samples (what a warm-up is handed): nothing is drawn into it, the
 *  scene being the engine's. */
export const sceneTarget = (): SceneTarget => sceneRT;

/** What a point's size (m) over its distance is multiplied by for its size in the scene's pixels: the scene's
 *  target's height over the view's height 1 m out. (Sized by the canvas's height, a point was as many times too
 *  wide as the canvas has more pixels than the scene, wherever the quality caps the scene's: 3 times as wide on
 *  #243's phone, 9 times the pixels to fill.) */
export const pointScale = (): number => sceneRT.height / (2 * Math.tan(Maths.degToRad(G.camera.fov) / 2));

/** the scene's ratio its target was last sized at */
let appliedSceneRatio = 0;
/** Takes the scene's ratio as it is now; whether it changed. */
function applySceneRatio(): boolean {
  const r = sceneRatio();
  if (r === appliedSceneRatio) return false;
  appliedSceneRatio = r;
  return true;
}

const _size = new Vec2();
function fitSceneTarget(): void {
  sceneSize(_size);
  sceneRT.width = _size.x;
  sceneRT.height = _size.y;
}

/** whether the level in use has the plain lit shading (Low and Very low: `plainLit`), for the Rust engine's */
let liteLevel = false;
/** whether the level in use is the barest (Very low: `bareLit`), for the Rust engine's */
let bareLevel = false;
let temporalAA = false;
/** the level's least caster of the sun's shadow (m, its `minCasterRadius`), for the Rust engine's */
let casterLeast = 0;
/** the level's light in the air, its cells across (`airCells`: 0 none), for the Rust engine's */
let airCells = 0;
/** Apply the render-cost settings of a quality preset, live, the scene rendering `budget` pixels at most (Auto's).
 *  None of them change shader variants. */
export function setRenderQuality(p: QualityPreset, budget = Infinity): void {
  liteLevel = p.plainLit;
  bareLevel = p.bareLit;
  temporalAA = p.temporalAA;
  casterLeast = p.minCasterRadius;
  airCells = p.airCells;
  pixelCap = p.pixels;
  pixelBudget = budget;
  // (the share of the screen's pixels each way: the level's `sceneShare`, or the player's Resolution over it)
  levelShare = Math.min(1, Math.max(SHARE_STEP, p.sceneShare));
  resolutionShare = levelShare;
  // (the canvas keeps the screen's pixels: the scene alone renders fewer)
  if (applySceneRatio()) fitSceneTarget();
  // Warm the pipelines for the level's scene before the first frame draws.
  if (RUST.frames === 0) fitRustTargets(sceneRT.width, sceneRT.height);
  // (the barest level's scene straight onto the screen only with no air to lay over a frame of light: the air
  // chosen on there, Advanced graphics, draws it into one)
  rustPlain(liteLevel, bareLevel && airCells <= 0);
  // a render target re-initialises with the new sample count on its next use
  askedSamples = p.msaa;
  fitSamples();
}

export function addShake(amount: number, direction?: number): void {
  if (!screenShakeOn()) return;
  if (direction !== undefined) {
    rig.impulseAt = G.time;
    rig.impulse.set(Math.sin(direction), -0.32, Math.cos(direction)).multiplyScalar(Math.min(0.34, amount));
    amount *= 0.55;
  }
  rig.shake = Math.min(1.2, rig.shake + amount);
}
/** The camera's shake now (a harness reads it: `lab ui --states pauseAdvancedGraphics`). */
export const shakeNow = (): number => rig.shake;
/** Widen the close views' field of view by `deg` while called each frame (a rush's speed): it eases in
 *  and back out. */
export function kickFov(deg: number): void { rig.kickTo = Math.max(rig.kickTo, deg); }
/** Roll the view through the eyes by `rad` (+ his head tipped to his left) while called each frame (a punch's turn
 *  of the shoulders behind it): it eases in and back out. About the line of sight, so the aim stays where it is. */
export function rollView(rad: number): void { rig.rollTo = rad; }
/** Lift the eyes by `m` (down for less than 0) while called each frame, the view through them alone: a leap's rise
 *  and fall, a landing's give in the knees. Eased in quickly and back out. */
export function liftView(m: number): void { rig.liftTo = m; }
/** Tip the view through the eyes down by `rad` while called each frame (a leap coming down onto what's under it): it
 *  eases in and back out, the aim going with it and back. */
export function tipView(rad: number): void { rig.tipTo = rad; }
/** Carry the camera up `m` with a hero high in the air and pull it out by `pull` of its distance from him (tipped down
 *  with it a little over the shoulder, to show the ground under him), in every view, while called each frame (the
 *  ranger's Moonleap): it eases in and back out. */
export function soarView(m: number, pull: number): void { rig.soarTo = m; rig.pullTo = pull; }
export function flashHurt(amount: number): void { rig.hurt = Math.min(1, rig.hurt + amount); }
/** How near to nothing the local hero's Health is shown (0 not at all, 1 nothing left) and the heart's beat (core/lowLife.ts). */
export function setLowLife(low: number, beat: number): void { grade.uniforms.uLow.value = low; grade.uniforms.uBeat.value = beat; }
export function setZoom(z: number): void { leaveFace(); rig.targetZoom = clamp(z, zoomLeast(), zoomMost()); }

/** How far the top view is tilted from its closest towards its usual pitch at `zoom` (0 to 1). */
const topTilt = (zoom: number): number => clamp((zoom - CAMERA.minZoom) / (1 - CAMERA.minZoom), 0, 1);

/** Where the top view's camera stands at `zoom`, over what it follows now and turned as it's turned. From the floor he
 *  stands on: from the ground whatever it was, zoomed in he rose up the frame as he climbed to the terrace, "this one
 *  is not (head cut off), and I didn't do anything, just climbed up". */
function topEyeAt(zoom: number, out: Vec3): Vec3 {
  const distance = CAMERA.distance * zoom;
  const pitch = CAMERA.closePitch + (CAMERA.pitch - CAMERA.closePitch) * topTilt(zoom);
  const across = Math.cos(pitch) * distance;
  return out.set(rig.focus.x + Math.sin(rig.yaw) * across, rig.floor + Math.sin(pitch) * distance,
    rig.focus.z + Math.cos(rig.yaw) * across);
}

/**
 * Where the top view's camera would stand at the farthest it zooms out here (the room's hold, or the game's): what a
 * place cut by the eye (`Room.cutAway`) is cut from above, so the wheel never changes what's shown, only how near.
 * Cut from the eye as it stood, zoomed in from above the Trials' tunnel stood under its rock's cut height, its arch
 * whole and the chamber undarkened, where zoomed out both were from above (from play: "this is top down, and this is
 * top down, but zoomed, why are they different?").
 */
export function topEyeFarthest(out: Vec3): Vec3 {
  return topEyeAt(zoomMost(), out);
}

/** a room's zoom (a house's: game/rooms.ts): the top view's range, and where the camera over the shoulder starts */
interface RoomHold { least: number; most: number; boom?: number }
/** the room's zoom held now, and the player's own zooms as they were when it was held, given back as it's let go */
let zoomHeld: (RoomHold & { own: number; ownBoom: number }) | null = null;
const zoomLeast = (): number => zoomHeld?.least ?? CAMERA.minZoom;
const zoomMost = (): number => zoomHeld?.most ?? CAMERA.maxZoom;
/** the closest the wheel takes the camera over the shoulder: where it starts in a room, if that's closer */
const boomLeast = (): number => Math.min(CAMERA.third.minBoom, zoomHeld?.boom ?? CAMERA.third.minBoom);
/**
 * The top view's zoom held between `least` and `most` (the wheel and a pinch kept to it, the zoom brought into it at
 * once), or let go (null): the zoom the player had before given back exactly, unless `giveBack` is false (a run's
 * start sets its own). From play, in a room: "zoom when inside a room should be locked, shouldn't be able to zoom out
 * that much": zoomed out, the room stood small in the middle of the screen, black all round its cut away walls.
 *
 * `boom`: the camera over the shoulder brought to it as the room is held, the wheel still his to pull it out. His own
 * is always given back, a run's start included (nothing else sets it).
 */
export function holdZoom(range: RoomHold | null, giveBack = true): void {
  leaveFace(true);
  if (range) {
    const own = zoomHeld?.own ?? rig.targetZoom;
    const ownBoom = zoomHeld?.ownBoom ?? rig.targetBoom;
    // (a room's hold changed within it, the Trials' tunnel's and its chamber's, keeps the room's boom where the new one
    // gives none: dropped, the wheel in over the shoulder pushed the camera out to the village's closest and his own
    // boom was never given back as he left)
    zoomHeld = { ...range, boom: range.boom ?? zoomHeld?.boom, own, ownBoom };
    rig.targetZoom = clamp(rig.targetZoom, range.least, range.most);
    rig.zoom = clamp(rig.zoom, range.least, range.most);
    if (range.boom !== undefined) rig.targetBoom = rig.boom = range.boom;
    return;
  }
  if (!zoomHeld) return;
  const { own, ownBoom, boom } = zoomHeld;
  zoomHeld = null;
  if (giveBack) rig.targetZoom = rig.zoom = own;
  if (boom !== undefined) rig.targetBoom = rig.boom = ownBoom;
}
/** The range the top view's zoom is held to now, or null (tools/lab `houses`). */
export const zoomHeldTo = (): { least: number; most: number } | null => (zoomHeld ? { least: zoomHeld.least, most: zoomHeld.most } : null);
/** The top view's zoom it's coming to (tools/lab `houses`). */
export const cameraTargetZoom = (): number => rig.targetZoom;
/** How far behind his shoulder the camera is coming to (tools/lab `houses`). */
export const cameraTargetBoom = (): number => rig.targetBoom;
/** 
otches = mouse-wheel steps (positive = zoom out). */
/**
 * The close views' lens zoom (#811, from the owner: "implement zoom on RMB in village when not in training grounds"):
 * the lens narrowed to `LENS.zoom` of its view while it's asked for, eased in and out at `LENS.rate`. Asked by the
 * village outside its yard, where the right mouse button casts nothing: held down by it (`setLens`), or through the
 * eyes by the wheel forward or a pinch outwards, back or inwards letting it go (`zoomBy`: there they did nothing).
 */
const LENS = { zoom: 0.55, rate: 10 };
let lensAllowed = false, lensByMouse = false, lensByStep = false, lens = 1;
/** The lens zoom allowed here (`allowed`) and asked by the mouse (`mouse`); let go wherever it isn't allowed. */
export function setLens(allowed: boolean, mouse: boolean): void {
  lensAllowed = allowed;
  lensByMouse = allowed && mouse;
  if (!allowed) lensByStep = false;
}
/** How far the lens is narrowed now (1: not at all; a harness reads it). */
export const lensNow = (): number => lens;

/** Who takes the wheel's and a pinch's notches in the views' place (a talk's camera, game/talkCam.ts): null for none. */
let zoomTaker: ((notches: number) => void) | null = null;
export function takeZoom(taker: ((notches: number) => void) | null): void { zoomTaker = taker; }

export function zoomBy(notches: number): void {
  if (zoomTaker) { zoomTaker(notches); return; }
  // (through the eyes where the lens may zoom, the wheel forward or a pinch outwards zooms it in, back or inwards out)
  if (rig.view === 'first' && lensAllowed && notches !== 0) { lensByStep = notches < 0; return; }
  // (at a view's closest the wheel goes on, to his face)
  const closest = rig.view === 'third' ? rig.targetBoom <= boomLeast() * 1.001 : rig.targetZoom <= zoomLeast() * 1.001;
  if (rig.view !== 'first' && faceTakes(notches, closest)) return;
  // over the shoulder the wheel pulls the camera in or out; through the eyes it does nothing
  if (rig.view === 'third') { rig.targetBoom = clamp(rig.targetBoom * CAMERA.zoomStep ** notches, boomLeast(), CAMERA.third.maxBoom); return; }
  if (rig.view !== 'top') return;
  rig.targetZoom = clamp(rig.targetZoom * CAMERA.zoomStep ** notches, zoomLeast(), zoomMost()); }

/** Middle-drag orbit: dragging right turns the world right (the camera swings left). */
export function orbitBy(px: number): void { if (rig.view === 'top') rig.targetYaw -= px * CAMERA.orbitSpeed; }
/** Turns the camera round what it follows by `rad` in any view (watching a co-op run: `game/spectate.ts`). */
export function turnBy(rad: number): void {
  rig.targetYaw += rad;
  if (rig.view !== 'top') rig.yaw = rig.targetYaw;
}
/** Mouse look in the close views: right turns right, down looks down. */
export function lookBy(dx: number, dy: number): void {
  if (rig.view === 'top') return;
  if (rig.view === 'first' && eyesHold.on && freeLook.on) { lookFreely(dx, dy); return; }
  rig.yaw = rig.targetYaw = rig.yaw - dx * CAMERA.lookSpeed;
  const v = CAMERA[rig.view];
  rig.look = clamp(rig.look + dy * CAMERA.lookSpeed, v.minPitch, v.maxPitch);
}
export const viewMode = (): ViewMode => rig.view;
/** First person: the way the character faces is where the camera looks. */
export const lookFacing = (): number | null => (rig.view === 'first' ? rig.yaw + Math.PI : null);
/** Switch view, gliding there from wherever the camera is now. */
export function setView(v: ViewMode): void {
  if (v === rig.view) return;
  leaveFace(true);
  const cam = G.camera;
  rig.fromPos.copy(cam.position); rig.fromQuat.copy(cam.quaternion); rig.fromFov = cam.fov;
  rig.blend = 0;
  rig.leave = 0;
  rig.glideFor = CAMERA.switchTime;
  rig.fromNear = cam.near;
  rig.fromScene = false;
  if (v !== 'top') rig.look = CAMERA[v].pitch;
  // leaving top-down keeps its yaw; coming back swings to it the short way round, not the way mouse look left it
  if (rig.view === 'top') rig.topYaw = rig.targetYaw;
  // Back away along the rungs. Recalling a top view from the opposite
  // side flies the camera through the ladder, then through its platform.
  else if (v === 'top' && G.player?.ladder) {
    const behind = G.player.facing + Math.PI - rig.yaw;
    rig.targetYaw = rig.yaw + Math.atan2(Math.sin(behind), Math.cos(behind));
  } else if (v === 'top') {
    const turn = Math.PI * 2;
    rig.targetYaw = rig.topYaw + Math.round((rig.yaw - rig.topYaw) / turn) * turn;
  }
  rig.fromView = rig.view; rig.view = v;
}
/** The camera has come to rest where the views put it (no zoom, turn, boom or view change still easing, no staged shot): what
 *  a flight that begins from it and ends at it meets as the same view (the tour's glides). */
export const cameraSettled = (): boolean => rig.blend >= 1 && !stage.shot
  && Math.abs(rig.zoom - rig.targetZoom) < 0.005 && Math.abs(rig.yaw - rig.targetYaw) < 0.005
  && Math.abs(rig.boom - rig.targetBoom) < 0.01;
/** The first-person view is still gliding in (the body stays visible until the camera reaches the eyes). */
export const viewSettled = (): boolean => rig.blend >= 1 && !stage.shot?.worldArms;
/** The camera is gliding into the eyes or out of them: the only time it comes to his head on its way (over the
 *  shoulder it comes within a hand's breadth of it, over his head, and stays there, #601). */
export const eyesInGlide = (): boolean => !stage.shot?.worldArms && rig.blend < 1 && (rig.view === 'first' || rig.fromView === 'first');
/** How far the camera is in a view (0 to 1): all of it once settled there, and the glide's share of it while a switch
 *  glides to it or away from it. What thins from above goes by it: by the view alone, eased in and out at its own
 *  pace, the hall of heroes stayed see-through a second after a switch from above had brought the camera down beside
 *  him, as cottages, which went by the glide, did not (#737) */
export function viewShare(view: ViewMode): number {
  const e = ease(rig.blend);
  return (rig.view === view ? e : 0) + (rig.fromView === view ? 1 - e : 0);
}
/** Camera yaw in radians: screen-up is world (-sin, -cos) on XZ. */
export const cameraYaw = (): number => rig.yaw;
/** Close views: how far below the horizon the camera looks (the talk's camera eases it onto a face). */
export const viewPitch = (): number => rig.look;

/** the view through the eyes held to a body's own eyes (a hero at a book, game/study.ts: his hands and the book stay
 *  where his pose has them, so the view goes to his eyes), eased in and out over `EYES_EASE` */
const eyesHold = { on: false, at: new Vec3(), look: new Vec3(0, 0, -1), w: 0 };
/** how fast the view through the eyes eases onto a body's own eyes and off them (1/s: over 0.4 s; over 0.2 it turned
 *  17 degrees in a twentieth of a second as he came to a book) */
const EYES_EASE = 2.5;
/** what holds the view through the eyes, asked each frame: true with where the eyes are (`at`) and their look
 *  (`look`, a unit way) written, false to let go */
const eyesOwners: { owner: (at: Vec3, look: Vec3) => boolean; look: FreeLook }[] = [];
/** The view through the eyes held by `owner` (game/study.ts's hero at a book, game/watchtowers.ts's on a ladder),
 *  asked each frame it's drawn, the first that holds it having it; the player looks round from it within `look`. */
export function holdEyesBy(owner: (at: Vec3, look: Vec3) => boolean, look: FreeLook = BOOK_LOOK): void {
  eyesOwners.push({ owner, look });
}
/** how far the view through the eyes is a body's own eyes now (0 none, 1 wholly) */
export const eyesHeld = (): number => (rig.view === 'first' ? eyesHold.w : 0);
/** The player's own look while his eyes are held (a hero at a book: #964, from play, "you should be able to move camera
 *  around (not locked), instead of moving the body of the character and messing with the animation. Could look up down
 *  mostly, and a bit to the side"): the mouse or a drag turns the view alone, as an offset on the held look, never the
 *  body (`lookFacing` turned him while he read, his legs stepping under the pose). Its turn (`yaw`, the rig's sense)
 *  and its pitch (`pitch`, down positive as the rig's `look`) are taken as given and shown through a soft limit
 *  (`softly`), and once the player has left it alone `FREE_LOOK.rest` s each eases back to none by a critically damped
 *  spring (its speed `yawSpeed`, `pitchSpeed`), so with the mouse still the view settles where the held look has it. */
const freeLook = { on: true, yaw: 0, pitch: 0, yawSpeed: 0, pitchSpeed: 0, idle: Infinity };
/** the free look's limits (rad: each side, up, down; the way its given turn may run past them before it's held, as a
 *  share of them), the seconds left alone before it eases back, and the spring's rate (1/s) */
export interface FreeLook { side: number; up: number; down: number; past: number; rest: number; back: number }
const BOOK_LOOK: FreeLook = { side: 0.6, up: 1.3, down: 0.75, past: 1.5, rest: 1.2, back: 2.2 };
/** the limits of whoever holds the eyes now */
let FREE_LOOK = BOOK_LOOK;
/** the held look's pitch is kept within this (rad) whatever the free look adds: past it the view would roll over */
const FREE_PITCH_MOST = 1.45;
const _freeLook = new Vec3();

/** `x` held softly within `-low` to `high`: as it is near none, easing into each limit and never quite reaching it. */
function softly(x: number, low: number, high: number): number {
  const most = x < 0 ? low : high;
  return most * Math.tanh(x / most);
}

/** The mouse's or a drag's movement taken as the free look's (right turns right, down looks down, as `lookBy`). */
function lookFreely(dx: number, dy: number): void {
  const L = FREE_LOOK;
  freeLook.yaw = clamp(freeLook.yaw - dx * CAMERA.lookSpeed, -L.side * L.past, L.side * L.past);
  freeLook.pitch = clamp(freeLook.pitch + dy * CAMERA.lookSpeed, -L.up * L.past, L.down * L.past);
  freeLook.yawSpeed = 0;
  freeLook.pitchSpeed = 0;
  freeLook.idle = 0;
}

/** `x` and its speed `v` one step of `dt` along a critically damped spring to none at `rate`. */
function springBack(x: number, v: number, rate: number, dt: number): [number, number] {
  const pull = -rate * rate * x - 2 * rate * v;
  const speed = v + pull * dt;
  return [x + speed * dt, speed];
}

/** The held look with the free look's offset on it (a unit way, valid till the next call); the offset eased back
 *  once it's been left alone. */
function lookedFreely(dt: number): Vec3 {
  const L = FREE_LOOK;
  freeLook.idle += dt;
  if (freeLook.idle > L.rest) {
    [freeLook.yaw, freeLook.yawSpeed] = springBack(freeLook.yaw, freeLook.yawSpeed, L.back, dt);
    [freeLook.pitch, freeLook.pitchSpeed] = springBack(freeLook.pitch, freeLook.pitchSpeed, L.back, dt);
  }
  const look = eyesHold.look;
  const yaw = Math.atan2(-look.x, -look.z) + softly(freeLook.yaw, L.side, L.side);
  const down = -Math.asin(clamp(look.y, -1, 1)) + softly(freeLook.pitch, L.up, L.down);
  const pitch = clamp(down, -FREE_PITCH_MOST, FREE_PITCH_MOST);
  const across = Math.cos(pitch);
  return _freeLook.set(-Math.sin(yaw) * across, -Math.sin(pitch), -Math.cos(yaw) * across);
}

/** The eyes let go: the free look's offset is kept in the look they ease off from, and none is left. */
function letLookGo(): void {
  if (freeLook.yaw === 0 && freeLook.pitch === 0) return;
  eyesHold.look.copy(lookedFreely(0));
  Object.assign(freeLook, { yaw: 0, pitch: 0, yawSpeed: 0, pitchSpeed: 0, idle: Infinity });
}

/** The free look's offset as shown (rad: its turn, the rig's sense, and its pitch, down positive), for a harness. */
export function freeLookShown(): { yaw: number; pitch: number } {
  const L = FREE_LOOK;
  return { yaw: softly(freeLook.yaw, L.side, L.side), pitch: softly(freeLook.pitch, L.up, L.down) };
}

/** For a harness's canary (tools/lab, `insights --look`): the free look off, the mouse turning the rig as before. */
export function lookFreeWhileHeld(on: boolean): void {
  freeLook.on = on;
}

/** the top-down view's zoom as drawn (1 the game's own, under it nearer) */
export const cameraZoom = (): number => rig.zoom;
/** The camera turned at once to look the way `facing` goes (a hero's heading), in every view: back from a run, out of
 *  its portal, the view kept the yaw it had and the hero looked back into the portal ("should be facing away from portal
 *  and overlooking the village"). */
export function faceCamera(facing: number): void { rig.yaw = rig.targetYaw = rig.topYaw = facing + Math.PI; timesFaced++; }
let timesFaced = 0;
/** How often it has been: what tells such a turn from a look of the player's own (game/walkView.ts). */
export const cameraFaced = (): number => timesFaced;

/** The camera rig as it is, and a function that puts it back: tools/lab pictures the game from its other views and
 *  leaves the game's own as it found it (the aim follows the camera). */
export function saveCamera(): () => void {
  const saved = { ...rig }, focus = rig.focus.clone(), fromPos = rig.fromPos.clone(), fromQuat = rig.fromQuat.clone();
  const leaveArc = rig.leaveArc.clone();
  return () => {
    Object.assign(rig, saved);
    rig.focus.copy(focus); rig.fromPos.copy(fromPos); rig.fromQuat.copy(fromQuat); rig.leaveArc.copy(leaveArc);
  };
}

/** The third view's boom times this, set each frame by a hero grown past his size (Colossus Form's pull-back,
 *  combat/colossusState.ts): 1 at his own. The boom eases to it as it eases to the player's zoom. */
let boomScale = 1;
export function setBoomScale(k: number): void { boomScale = k; }
/**
 * A body over whose shoulder the third view looks other than a hero's (a Versus player's foe, game/versus.ts): the
 * shoulder's side widened past its body and the boom drawn back by its height, so it stands left of the screen's
 * middle and the aim there is clear (from the owner, on the Elder Thornheart filling the view: "in 3rd person should
 * be more to the left, so I can see anything in center"). Null: a hero's, `CAMERA.third` as it is.
 */
let shoulderOf: { side: number; boom: number } | null = null;
/**
 * how far past a framed body's radius the shoulder stands (its radius times `past`, plus `more` m), and the height a
 * hero is framed at, which its boom is scaled against (m); a lab canary sets them to frame every foe as a hero
 */
export const SHOULDER_FRAMING = { past: 2.2, more: 0.35, heroHeight: 1.9 };
export function frameShoulderOf(body: { radius: number; height: number } | null): void {
  if (!body) {
    shoulderOf = null;
    return;
  }
  const framing = SHOULDER_FRAMING;
  const side = Math.max(CAMERA.third.side, body.radius * framing.past + framing.more);
  shoulderOf = { side, boom: Math.max(1, body.height / framing.heroHeight) };
}
/** In a fight the view stands further out past his shoulder, clear of him: how far (m), how quickly it goes there and comes
 *  back (1/s), and how long after his last blow it stays (s). (From `CAMERA.third.side` his own back hid the foe he struck:
 *  where a thrust went in and an overhead came down.) */
const FIGHTING = { side: 1.05, goes: 5, returns: 1.6, stays: 1.6 };
/** ...and further out and up (m) while he makes a strike that lands straight ahead of him, for this long after (s): a thrust and an
 *  overhead land where his back is */
const SEES_PAST = { side: 1.38, up: 0.26, stays: 0.5, /** how far before him the spot is that it keeps looking at (m) */ at: 1.8 };
let fightLeft = 0, fightSide: number = CAMERA.third.side, pastLeft = 0, fightUp = 0;
/** The hero this screen follows strikes, or holds a strike ready: `ahead`, one that lands straight ahead of him. */
export function fightsNow(ahead = false): void {
  fightLeft = FIGHTING.stays;
  if (ahead) pastLeft = SEES_PAST.stays;
}
/** The shoulder's side this frame, moved on by `dt`. */
function sideNow(dt: number): number {
  fightLeft = Math.max(0, fightLeft - dt);
  pastLeft = Math.max(0, pastLeft - dt);
  fightUp = damp(fightUp, pastLeft > 0 ? SEES_PAST.up : 0, pastLeft > 0 ? FIGHTING.goes : FIGHTING.returns, dt);
  fightSide = damp(fightSide, pastLeft > 0 ? SEES_PAST.side : fightLeft > 0 ? FIGHTING.side : CAMERA.third.side, fightLeft > 0 ? FIGHTING.goes : FIGHTING.returns, dt);
  return shoulderOf?.side ?? fightSide;
}
/** The third view's shoulder side and boom scale now, for the lab. */
export const shoulderNow = (): { side: number; boom: number } =>
  shoulderOf ?? { side: fightSide, boom: 1 };
/** The boom's scale now (1 out of the Colossus Form), for the lab. */
export const boomScaleNow = (): number => boomScale;

/** Screen px to move the view by, so the character stays in sight beside (x) or below (y) a lobby panel. */
const shift = { x: 0, y: 0, tx: 0, ty: 0 };
export function setViewShift(x: number, y: number, cut = false): void {
  shift.tx = x; shift.ty = y;
  if (cut) { shift.x = x; shift.y = y; }
}

/** The camera's follow, zoom, turn and shake brought to rest at once, on `focus`: tools/lab sets a run up again with
 *  the camera where it would have come to rest, whatever ran before it (the aim follows the camera: gliding back
 *  from where the last run ended, it left a run's arms a frame or two elsewhere past a range). */
export function settleCamera(focus: Vec3): void {
  rig.focus.set(focus.x, 0, focus.z);
  rig.zoom = rig.targetZoom; rig.yaw = rig.targetYaw; rig.boom = boomNow = rig.targetBoom;
  settleFace();
  rig.shake = rig.kick = rig.kickTo = rig.roll = rig.rollTo = rig.hurt = 0;
  rig.impulseAt = -Infinity;
  rig.lift = rig.liftTo = rig.tip = rig.tipTo = 0;
  rig.soar = rig.soarTo = rig.pull = rig.pullTo = 0;
  shift.x = shift.tx; shift.y = shift.ty;
}

/** A staged shot (the hero selection screen, game/hall.ts): where the camera stands and what it looks at, and how
 *  fast it glides there (`damp`'s rate: `STAGE_GLIDE` if left out; a drag's, faster, to keep up with the finger), or
 *  how long it flies there easing in and out (`ease`, s: the curio spots', `Flight`). */
export interface Shot { pos: Vec3; look: Vec3; fov: number; near?: number; glide?: number; ease?: number; arc?: ShotArc;
  /** Keep the hands at their world targets even if the previous view was first person. */
  worldArms?: boolean; leave?: number; straight?: boolean }
/** How a flown shot's flights bow out of their straight line (`Shot.arc`): back off the walls it looks at, `out` m
 *  a metre flown up to `outMost`, and up, `up` m a metre up to `upMost` (the curio spots': a film's dolly out
 *  and in, where a straight line slid the camera along the wall). `Shot.leave` is its glide back's time (s).
 *  `Shot.straight`: flown to without its bow, where a way without one is clear (a step along a row of one piece of
 *  furniture: from the owner, "when moving between slots in a line, dont need to go back and forth with camera",
 *  "only move back and forth when moving between locations"); left by its crane all the same. */
export interface ShotArc { out: number; outMost: number; up: number; upMost: number }
/** the shot asked for (null: the views have the camera), and the camera's glide to it */
const stage = { shot: null as Shot | null, pos: new Vec3(), look: new Vec3(), fov: CAMERA.fov };
/** how fast the camera glides to a new shot (`damp`'s rate: most of the way in about a second) */
const STAGE_GLIDE = 2.6;
/** a shot's eased flight (`Shot.ease`): its place, the point it looks at and its view's width, seven numbers */
const flight = new Flight(7);
const _flown = new Float64Array(7);
/** how long the camera glides back to the views from a staged shot that flew (s): the curio spot's close, slower than a
 *  view switch's, turning the whole way as it goes (a view switch turns to the hero in its first 40%: from a spot, a
 *  whip round in a fifth of a second, from Victor's review of #1321, "cancelling out ... is abrupt") */
const STAGE_LEAVE = 0.55;
/** how fast a glide back from a flown shot turns on the whole (degrees a second), and the longest it takes for it (s) */
const LEAVE_TURN = 70;
const LEAVE_TURN_MOST = 2.6;

const _arc = new Float64Array(7);
const _back = new Vec3();
const _backTo = new Vec3();

/** The horizontal way from where `look` is looked at back to `pos`, of length 1 (none where it looks straight down). */
function backFrom(pos: Vec3, look: Vec3, out: Vec3): Vec3 {
  out.set(pos.x - look.x, 0, pos.z - look.z);
  const length = out.length();
  return length > 1e-4 ? out.multiplyScalar(1 / length) : out.set(0, 0, 0);
}

/** How far a flight of `metres` from a shot looking back along `back` bows out by `arc`, into `out`. */
function bowOf(arc: ShotArc, back: Vec3, metres: number, out: Vec3): Vec3 {
  return out.copy(back).multiplyScalar(Math.min(arc.outMost, arc.out * metres))
    .setY(Math.min(arc.upMost, arc.up * metres));
}

/** A shot as `Flight`'s numbers: the camera's place, its look as a turn (its yaw, the short way round from `nearYaw`,
 *  its pitch, and how far off the point it looks at stands), its view's width. Carried as a point, the look slid in a
 *  straight line from one wall to the other, past the camera between two shots facing away from each other, and the
 *  view whipped round 20 degrees a frame (desk to the door's bookcase, `lab decor --ease`); as a turn, it turns at a
 *  pace its time sets. */
function shotNumbers(pos: Vec3, look: Vec3, fov: number, nearYaw: number, out: Float64Array | number[]): void {
  const [dx, dy, dz] = [look.x - pos.x, look.y - pos.y, look.z - pos.z];
  const level = Math.hypot(dx, dz);
  let yaw = Math.atan2(dx, dz);
  yaw += Math.round((nearYaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;
  out[0] = pos.x; out[1] = pos.y; out[2] = pos.z;
  out[3] = yaw; out[4] = Math.atan2(dy, level); out[5] = Math.hypot(level, dy); out[6] = fov;
}

/** `Flight`'s numbers as the staged camera's place, look and view's width. */
function fromNumbers(numbers: Float64Array): void {
  const [yaw, pitch, reach] = [numbers[3]!, numbers[4]!, numbers[5]!];
  stage.pos.set(numbers[0]!, numbers[1]!, numbers[2]!);
  stage.look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    .multiplyScalar(reach).add(stage.pos);
  stage.fov = numbers[6]!;
}

/** The staged camera as `Flight`'s numbers. */
function stageNumbers(out: Float64Array): Float64Array {
  shotNumbers(stage.pos, stage.look, stage.fov, 0, out);
  return out;
}

/** the least rise or fall (m) that's a change of floor, and the share of a flight's time its height is changed in
 *  then: rising first and then travelling, or travelling and then coming down, a crane's way (in a straight line the
 *  flight from the shelf up to the loft's chest went through the loft's deck, `lab decor --ease`) */
const FLOOR_RISE = 2;
const HEIGHT_SHARE = 0.55;
/** A way a flight may take: how far its bow reaches out into the room at the least (m: 0, as `ShotArc` has it), the
 *  windows its height and its travel move in (`Window`, the whole flight where none), and how much higher its bow
 *  rises (m). */
interface Way {
  wider: number;
  height?: Window;
  travel?: Window;
  lift: number;
}
/** the bows out a flight tries, its own and wider (m), and last none (`STRAIGHT`): between two spots in the gap behind
 *  the loft's stair, by the west wall, every bow out into the room crossed the stair (the ledger stack to the trophies'
 *  bookcase, `lab decor --ease`) */
const STRAIGHT = -1;
const WIDER = [0, 1.4, 2.4, 3.5, STRAIGHT];
/** a rise's ways at each bow: rising first, in the middle, last; then a crane's, up and then across, over what stands
 *  on the floor above at its edge (from the reading shelf beside the loft, its railing: up first and across into the
 *  deck's corner, `lab decor --ease`), lifted more and more. A fall's are these the other way round. */
const RISE_WAYS: Omit<Way, 'wider'>[] = [
  { height: { from: 0, to: HEIGHT_SHARE }, lift: 0 },
  { height: { from: (1 - HEIGHT_SHARE) / 2, to: (1 + HEIGHT_SHARE) / 2 }, lift: 0 },
  { height: { from: 1 - HEIGHT_SHARE, to: 1 }, lift: 0 },
  { height: { from: 0, to: 0.5 }, travel: { from: 0.3, to: 1 }, lift: 0 },
  { height: { from: 0, to: 0.5 }, travel: { from: 0.3, to: 1 }, lift: 0.35 },
  { height: { from: 0, to: 0.45 }, travel: { from: 0.35, to: 1 }, lift: 0.7 },
];
/** `way` the other way round in time (a fall's for a rise's) */
const backwards = (window: Window | undefined): Window | undefined =>
  window && { from: 1 - window.to, to: 1 - window.from };
/** how many points along a way are tried */
const WAY_POINTS = 16;

/** The ways a flight rising `rise` m (a change of floor past `FLOOR_RISE`) tries, in turn. */
function waysOf(rise: number, arced: boolean): Way[] {
  const ways: Way[] = [];
  for (const wider of arced ? WIDER : [0]) {
    if (Math.abs(rise) < FLOOR_RISE) ways.push({ wider, lift: 0 });
    else if (rise > 0) for (const way of RISE_WAYS) ways.push({ ...way, wider });
    else for (const way of RISE_WAYS) ways.push({ ...way, height: backwards(way.height), travel: backwards(way.travel), wider });
  }
  return ways;
}

/**
 * The camera on a staged shot, gliding to it from where it is (`cut`: there at once), or given back to the views
 * (null), which glide in from it as a view switch does, or over `backFor` s (a cutscene's end: from a shot metres
 * off, a switch's glide moved the camera a metre a frame). `scene`: a cutscene's end, glided back as long as its turn
 * needs, or through a dip to black (`glideBack`, round 28).
 */
export function stageCamera(shot: Shot | null, cut = false, backFor = CAMERA.switchTime, scene = false): void {
  const cam = G.camera;
  if (shot && rig.fromScene && rig.blend < 1 && dipBack) {
    // (a shot taking the camera in the glide back's dip ends it, its dark let go: left, a held shot took 0.27 of it)
    darkenFrame(0);
    dipBack = false;
    rig.blend = 1;
  }
  if (shot && (!stage.shot || cut)) {
    stage.pos.copy(cut ? shot.pos : cam.position);
    stage.look.copy(cut ? shot.look : _look.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(6).add(cam.position));
    stage.fov = cut ? shot.fov : cam.fov;
    flight.rest(stageNumbers(_flown));
  }
  if (!shot && stage.shot && !cut) {
    rig.fromPos.copy(cam.position); rig.fromQuat.copy(cam.quaternion); rig.fromFov = cam.fov;
    rig.blend = 0;
    rig.glideFor = backFor;
    rig.fromView = rig.view;
    // (its time by how far it turns too, toward the hero: no faster than `LEAVE_TURN` degrees a second on the whole)
    const turn = (cam.getWorldDirection(_back).angleTo(_backTo.copy(rig.focus).sub(cam.position).normalize()) * 180) / Math.PI;
    // (a shot flown on an arc is left as a crane: its time by its turn too, on a quintic, bowed back; one flown straight
    // on its old glide)
    const arc = stage.shot.ease ? stage.shot.arc : undefined;
    const leave = stage.shot.leave ?? STAGE_LEAVE;
    // A moving target (the biome flyover) can request a timed return without easing each frame's shot.
    rig.leave = !stage.shot.ease ? (stage.shot.leave ?? 0) : arc ? Math.max(leave, Math.min(LEAVE_TURN_MOST, turn / LEAVE_TURN)) : leave;
    rig.crane = !!arc;
    if (arc) bowOf(arc, backFrom(stage.pos, stage.look, _back), cam.position.distanceTo(rig.focus), rig.leaveArc);
    else rig.leaveArc.set(0, 0, 0);
    rig.fromScene = scene;
    rig.sized = false;
    rig.fromSpeed.copy(staged.speed);
    rig.fromSpin.copy(staged.spin);
    staged.shown = false;
    // (the view settled on him first: it followed him no further while the scene had the camera, and caught up from
    // where he stood before at 12 m/s as the glide began)
    if (scene) settleCamera(G.player.pos);
  }
  stage.shot = shot;
}

/** Whether a staged shot has the camera (the village keeps the object in use meanwhile: game/village.ts). */
export const cameraStaged = (): boolean => !!stage.shot;
/** Whether it's `shot` that has the camera, not one staged since. */
export const stagedOn = (shot: Shot | null): boolean => !!shot && stage.shot === shot;

/** The camera on its staged shot, gliding there. */
function onStage(cam: PerspectiveCamera, shot: Shot, dt: number): void {
  stageMoved(cam, dt);
  if (shot.ease) flyTo(shot, shot.ease, dt);
  else {
    const k = 1 - Math.exp(-(shot.glide ?? STAGE_GLIDE) * dt);
    stage.pos.lerp(shot.pos, k);
    stage.look.lerp(shot.look, k);
    stage.fov += (shot.fov - stage.fov) * k;
  }
  cam.position.copy(stage.pos);
  cam.lookAt(stage.look);
  const near = shot.near ?? 0.3;
  if (cam.fov !== stage.fov || cam.near !== near) { cam.fov = stage.fov; cam.near = near; cam.updateProjectionMatrix(); }
  // (nothing between the camera and the heroes to see through)
  updateSeeThrough(stage.look.x, stage.look.y, stage.look.z, 0, 0);
  cam.updateMatrixWorld();
}

/** The staged camera flown on toward `shot` (`Shot.ease`), a new flight begun where the shot is a new one. */
function flyTo(shot: Shot, time: number, dt: number): void {
  const here = flight.now(_flown);
  // (the shot's yaw the short way round from where the flight is going, not from where it is: half round, the short
  // way from the camera flipped as it turned, and the flight was aimed again midway, a kick, `lab decor --ease`)
  shotNumbers(shot.pos, shot.look, shot.fov, flight.goal(3), _flyTo);
  if (!flight.bound(_flyTo)) aimClear(shot, time, shot.pos.y - here[1]!);
  flight.step(dt, _flown);
  fromNumbers(_flown);
}
const _flyTo = new Float64Array(7);

/** The flight aimed at `_flyTo` by the first of its ways (`waysOf`) that meets nothing the camera keeps off, else by
 *  its straightest. */
function aimClear(shot: Shot, time: number, rise: number): void {
  // (the room's own wall too, where the loft's deck is, and what its flights alone keep off: the camera's own holds
  // the ceiling it stays under alone)
  const room = G.arena?.room ? G.arena.rooms[G.arena.room] : null;
  const walls = [cameraWall()?.wall, room?.wall, room?.flight].filter((wall): wall is Wall => !!wall);
  const ways = waysOf(rise, !!shot.arc);
  flight.aim(_flyTo, time, null);
  for (const way of ways) {
    aimBy(shot, way);
    if (wayClear(walls)) return;
  }
  // (none clear: the straightest, the way that strays least from where the two shots stand)
  aimBy(shot, ways.find((way) => way.wider === STRAIGHT) ?? ways[0]!);
}

/** The flight just aimed aimed again by `way`. */
function aimBy(shot: Shot, way: Way): void {
  const arc = shot.arc ? arcOf(shot, shot.arc, way.wider, way.lift) : null;
  _windows[0] = _windows[2] = way.travel;
  _windows[1] = way.height;
  flight.reaim(_flyTo, arc, _windows);
}
const _windows: (Window | undefined)[] = [undefined, undefined, undefined];

/** Whether the aimed flight's way meets nothing `walls` hold, tried at `WAY_POINTS` points. */
function wayClear(walls: readonly Wall[]): boolean {
  flight.sample(0, _wayFrom);
  for (let i = 1; i <= WAY_POINTS; i++) {
    flight.sample(i / WAY_POINTS, _wayTo);
    _wayA.set(_wayFrom[0]!, _wayFrom[1]!, _wayFrom[2]!);
    _wayB.set(_wayTo[0]!, _wayTo[1]!, _wayTo[2]!);
    if (walls.some((wall) => wall.cast(_wayA, _wayB, _boomHit, true, true))) return false;
    _wayFrom.set(_wayTo);
  }
  return true;
}
const _wayFrom = new Float64Array(7);
const _wayTo = new Float64Array(7);
const _wayA = new Vec3();
const _wayB = new Vec3();

/** A new flight's bow to `shot` from where the camera stands now: out of the room's walls the two shots look at (the
 *  mean of their ways back), and up, by the way it flies. */
function arcOf(shot: Shot, arc: ShotArc, wider = 0, lift = 0): Float64Array {
  const from = _flyFrom.copy(stage.pos);
  const fromLook = _flyLook.copy(stage.look);
  const back = backFrom(from, fromLook, _back).add(backFrom(shot.pos, shot.look, _backTo));
  // (shots looking at walls facing each other cancel out: out toward the room's middle then, where the hero stands, from
  // the way's middle)
  if (back.length() < 0.5) back.set(rig.focus.x - (from.x + shot.pos.x) / 2, 0, rig.focus.z - (from.z + shot.pos.z) / 2);
  const length = back.length();
  back.multiplyScalar(length > 1e-3 ? 1 / length : 0);
  const bow = bowOf(arc, back, from.distanceTo(shot.pos), _bow);
  if (shot.straight || wider === STRAIGHT) bow.set(0, 0, 0);
  // (a wider way: out at least `wider` m, its rise as it was)
  if (wider > 0) bow.set(back.x * wider, bow.y, back.z * wider);
  if (wider !== STRAIGHT) bow.y += lift;
  _arc.fill(0);
  _arc.set([bow.x, bow.y, bow.z]);
  return _arc;
}
const _flyFrom = new Vec3();
const _flyLook = new Vec3();
const _bow = new Vec3();

const _boomAt = new Vec3();
const _boomFrom = new Vec3();
const _boomHit = { point: new Vec3(), normal: new Vec3(), t: 0, stone: false, name: '' };
/** how far the camera's boom is, clear of what's built (m), that far when it comes off a wall, how far it stands off a wall
 *  (m), how close it comes to the shoulder (m), and how fast it goes out again */
let boomNow = 0;
const BOOM_OFF = 0.2;
const BOOM_LEAST = 0.45;
const BOOM_OUT = 3;
let boomThrough = false;
/** the boom under which the camera goes over his head as it comes in (m), how far over at its closest (m), and the
 *  near plane there: at the shoulder's side a hand's breadth off him, what it left in the frame was a slice of his back,
 *  cut by the near plane (from play, "if you stopped moving cam through walls, make sure it looks good at all angles") */
const BOOM_OVER_HEAD = 1.4;
const BOOM_RISE = 0.34;
/** how far short of a wall the camera stops at the last (m): past the near plane at its closest */
const CAMERA_OFF_WALL = 0.16;
/** how much wider the view is at its closest (degrees): at the third view's own, his head filled the frame's foot, a
 *  mass of hair on a backdrop with slivers of shoulder, and hid the way ahead (a review of each spot's picture) */
const BOOM_WIDER = 18;
const BOOM_NEAR = 0.12;
let boomOverHead = true;
/** For a harness (tools/lab): the camera left at his shoulder however close it comes, as it was. */
export function boomKeepsShoulder(on: boolean): void { boomOverHead = !on; }
/** How far over his head the camera is for the boom it has now, 0 to 1. */
function overHead(): number {
  if (!boomOverHead || boomNow <= 0) return 0;
  const share = clamp((BOOM_OVER_HEAD - boomNow) / (BOOM_OVER_HEAD - BOOM_LEAST), 0, 1);
  return share * share * (3 - 2 * share);
}

/** For a harness (tools/lab): the boom let stand behind what's built, as it did. */
export function boomStandsBehind(on: boolean): void { boomThrough = on; }

/** minimum clearance kept between the 3rd-person camera and any floor underneath or along the boom (m) */
const CAMERA_FLOOR_CLEAR = 0.4;
const FLOOR_STEP = 0.15;
const FLOOR_RADIUS = 0.2;
const FLOOR_RING: readonly (readonly [number, number])[] = [
  [FLOOR_RADIUS, 0], [-FLOOR_RADIUS, 0], [0, FLOOR_RADIUS], [0, -FLOOR_RADIUS],
];
let floorHeroOnly = false;
/** For a harness (tools/lab): ignore elevated floors along the 3rd-person boom and at the camera, as it was. */
export function holdCameraFloorHeroOnly(on: boolean): void { floorHeroOnly = on; }

/** Highest walkable floor round (x, z) (m): includes the terrace edge, stair steps, and hall dais. */
function cameraFloorAt(x: number, z: number): number {
  let highest = groundHeight(x, z);
  for (const [dx, dz] of FLOOR_RING) highest = Math.max(highest, groundHeight(x + dx, z + dz));
  return highest;
}

/** Share of `from -> to` before crossing within `clear` m of any elevated floor below; 1 if clear all the way. */
function floorReach(from: Vec3, to: Vec3, clear = CAMERA_FLOOR_CLEAR): number {
  const steps = Math.max(1, Math.ceil(from.distanceTo(to) / FLOOR_STEP));
  let prev = 0;
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const px = from.x + (to.x - from.x) * t;
    const py = from.y + (to.y - from.y) * t;
    const pz = from.z + (to.z - from.z) * t;
    if (py < cameraFloorAt(px, pz) + clear) {
      let lo = prev;
      let hi = t;
      for (let i = 0; i < 5; i++) {
        const mid = (lo + hi) * 0.5;
        const mx = from.x + (to.x - from.x) * mid;
        const my = from.y + (to.y - from.y) * mid;
        const mz = from.z + (to.z - from.z) * mid;
        if (my < cameraFloorAt(mx, mz) + clear) hi = mid;
        else lo = mid;
      }
      return lo;
    }
    prev = t;
  }
  return 1;
}

/** `pivot` brought back toward (x, z) short of a wall or elevated floor between: beside a wall or stair edge the
 *  shoulder stood through it, and the boom, read from there, never met it. */
function shoulderClear(pivot: Vec3, x: number, z: number): void {
  const wall = cameraWall();
  if (wall && wall.cast(_boomAt.set(x, pivot.y, z), pivot, _boomHit)) {
    const reach = Math.max(0, _boomHit.point.distanceTo(_boomAt) - BOOM_OFF);
    pivot.sub(_boomAt).setLength(reach).add(_boomAt);
  }
  if (!boomThrough && !floorHeroOnly) {
    const clear = floorReach(_boomAt.set(x, pivot.y, z), pivot);
    if (clear < 1) pivot.lerpVectors(_boomAt, pivot, clear);
  }
}

/**
 * The wall the close views' camera keeps off, every place's: the village's buildings, a battleground's outer ring (the
 * crypt's walls and gates, the thicket's bushes, rocks and leaves). In a battleground it kept off nothing, the ring
 * dissolving between it and him instead, and over the shoulder by the wall the camera stood outside it, the wall's
 * back seen from beyond and him hidden behind it (from play, in the crypt: "lets move closer to player"). None while
 * a harness stands it behind (`boomStandsBehind`).
 */
function cameraWall(): CameraWall | null {
  // (in a house's room its own alone, the ceilings it stays under: the camera passes the room's walls, each a ghost
  // as it stands past it, where drawn in by them it came in close behind him at every wall and the doorway, from
  // Victor's review of #1076: "camera should be see through, not zoom/in constantly.. its annoying")
  const room = G.arena?.room ? G.arena.rooms[G.arena.room] : null;
  const wall = boomThrough ? null : room ? room.camera : G.arena?.wall;
  if (!wall) return null;
  cameraWallOf.wall = wall;
  return cameraWallOf;
}
/** A place's wall as the camera meets it: its leaves too, which an arrow flies through.
 *  The arena floor also bounds the boom. A gate's swirling membrane stops a body but has no solid
 *  face to cast against, and a high boom can clear the top of the wall. */
const cameraWallOf = {
  wall: null as Wall | null,
  cast(a: Vec3, b: Vec3, hit: WallHit): boolean {
    const wall = this.wall!;
    const met = wall.cast(a, b, hit, true);
    if (G.arena.place === 'village') return met;
    const end = met ? hit.point : b;
    if (Math.hypot(end.x, end.z) <= wall.rimAt(end.x, end.z)) return met;
    // Keep the nearer solid hit when there is one. Only a cast ending outside needs the crossing
    // of the actual rim (including the recessed gates and the corners of the Crypt's octagon).
    let inside = 0, outside = met ? hit.t : 1;
    for (let i = 0; i < 12; i++) {
      const t = (inside + outside) / 2;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (Math.hypot(x, z) <= wall.rimAt(x, z)) inside = t;
      else outside = t;
    }
    hit.t = inside;
    hit.point.lerpVectors(a, b, inside);
    return true;
  },
};
type CameraWall = typeof cameraWallOf;

/** For a harness (`lab village --only cameraBeforeWalls`): while `on`, where the over-the-shoulder camera stood after
 *  each of the steps that move it in the frame drawn last (a jerk in the hall's doorway was one step's push flipping
 *  between frames: the near plane's off a seam of two faces). */
export const BOOM_SAID = { on: false, steps: [] as { step: string; at: [number, number, number] }[] };
/** The camera's place after `step`, said for a harness while it asks. */
function saidStep(step: string, at: Vec3): void {
  if (BOOM_SAID.on) BOOM_SAID.steps.push({ step, at: [at.x, at.y, at.z] });
}

/** The boom back from `pivot` along the view, short of the first wall or elevated floor the line to the camera meets. */
function boomClear(pivot: Vec3, x: number, chest: number, z: number, dt: number): number {
  const wall = cameraWall();
  let most = rig.boom;
  if (wall && wall.cast(pivot, _boomAt.copy(pivot).addScaledVector(_fwd, -rig.boom), _boomHit)) {
    most = Math.max(BOOM_LEAST, _boomHit.point.distanceTo(pivot) - BOOM_OFF);
  }
  // (and short of what stands between the camera and him: read from the shoulder alone, a wall's corner passed beside it
  // and hid him, the camera at its full length)
  if (wall && wall.cast(_boomFrom.set(x, chest, z), _boomAt.copy(pivot).addScaledVector(_fwd, -most), _boomHit)) {
    most = Math.max(BOOM_LEAST, most * _boomHit.t - BOOM_OFF);
  }
  // (short of an elevated floor — terrace, portico, stairs, dais — so pitching up lower on the stairs pulls in cleanly
  // rather than sinking under the portico floor or scraping behind the terrace lip)
  if (!boomThrough && !floorHeroOnly) {
    const pivotFloor = floorReach(pivot, _boomAt.copy(pivot).addScaledVector(_fwd, -most));
    if (pivotFloor < 1) most = Math.max(BOOM_LEAST, most * pivotFloor);
    const chestFloor = floorReach(_boomFrom.set(x, chest, z), _boomAt.copy(pivot).addScaledVector(_fwd, -most));
    if (chestFloor < 1) most = Math.max(BOOM_LEAST, most * chestFloor);
  }
  // (in at once, out by a spring: a post passed behind him sent it in and out)
  boomNow = Math.min(most, damp(Math.max(boomNow, BOOM_LEAST), most, BOOM_OUT, dt));
  return boomNow;
}

/** The camera brought back on his side of a wall or elevated floor it stands past: the boom's least, pressed against
 *  a wall or ledge, put it inside the obstacle, whose far side then showed through. */
function cameraClear(camera: Vec3, x: number, chest: number, z: number): void {
  const wall = cameraWall();
  if (wall && wall.cast(_boomFrom.set(x, chest, z), camera, _boomHit)) {
    const reach = Math.max(0, _boomHit.point.distanceTo(_boomFrom) - CAMERA_OFF_WALL);
    camera.sub(_boomFrom).setLength(reach).add(_boomFrom);
  }
  if (!boomThrough && !floorHeroOnly) {
    const clear = floorReach(_boomFrom.set(x, chest, z), camera);
    if (clear < 1) camera.lerpVectors(_boomFrom, camera, clear);
  }
}

/** how far across from his head's middle the camera stands over it (m), how far over at the middle (m), and where that
 *  middle is, a share of his height: brought back toward his chest by a wall behind him, the camera stood in his hair,
 *  0.3 m off his head's middle, and lifted only out of a ball round it, his head stood in the middle of the frame seen
 *  from behind, his eyes showing through his hair (#601, in the hall's door) */
const HEAD_CLEAR = 0.7;
const HEAD_RISE = 0.5;
const HEAD_AT = 0.88;
let headKept = true;
/** For a harness (tools/lab): the camera let come into his head, as it did. */
export function cameraClearsHead(on: boolean): void { headKept = on; }

/** The camera lifted over his head, short of what's over it: whatever brought it in, it looks over him there, out of
 *  a dome round his head's middle (so it lifts smoothly as it comes in). */
function headClear(camera: Vec3, x: number, head: number, z: number): void {
  const across = Math.hypot(camera.x - x, camera.z - z);
  if (!headKept || across >= HEAD_CLEAR) return;
  let up = head + HEAD_RISE * Math.sqrt(1 - (across / HEAD_CLEAR) ** 2);
  if (camera.y >= up) return;
  const wall = cameraWall();
  if (wall && wall.cast(camera, _boomAt.set(camera.x, up + CAMERA_OFF_WALL, camera.z), _boomHit)) {
    up = Math.min(up, _boomHit.point.y - CAMERA_OFF_WALL);
  }
  camera.y = Math.max(camera.y, up);
}

/** how close to a wall beside it the camera may stand (m), how far it looks for one, and the near plane as far as it
 *  goes (m) */
const SIDE_ROOM = 0.2;
const SIDE_REACH = 0.4;
const FAR_NEAR = 0.5;
/** how close to the box round a column the camera may stand (m): with the near plane brought in to it, as close as
 *  the plane may come, a column no nearer than this is never cut (`keepOffPosts`, #948) */
const POST_ROOM = 0.2;
/** the share of the way to the far near plane a wall is kept off at, along a line through its corners */
const NEAR_HELD = BOOM_NEAR / (FAR_NEAR * 0.85) + 0.02;
/** the plane's corners and middle, in the frame's own -1 to 1 */
const NEAR_POINTS: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]];
const _nearRight = new Vec3(), _nearUp = new Vec3(), _nearWay = new Vec3();
let farNearKept = false;
/** For a harness (tools/lab): the near plane left as far as it was, by a wall or a column beside the camera, and the
 *  camera let stand by a column (`keepOffPosts`). */
export function farNearAtWalls(on: boolean): void { farNearKept = on; }

/**
 * The camera moved off a wall beside it, and the near plane the frame may have there: at 0.5 m, a wall running along
 * the view beside the camera was cut away by the plane, and what's behind it showed on the wall's far side (from play,
 * "I should not able to see through walls like this").
 */
/** the way the camera looks, for the order of what blends */
const _sortToward = new Vec3();

function nearClear(camera: Vec3, sy: number, cy: number, fov: number): number {
  const wall = cameraWall();
  const checkFloor = !boomThrough && !floorHeroOnly;
  if ((!wall && !checkFloor) || farNearKept) return FAR_NEAR;
  keepOffPosts(G.arena?.place, camera, POST_ROOM);
  saidStep('posts', camera);
  _nearRight.set(cy, 0, -sy);
  if (wall) {
    // (either side, and an eave over it)
    for (const way of [1, -1, 0]) {
      _nearWay.copy(_nearRight).multiplyScalar(way);
      if (way === 0) _nearWay.set(0, 1, 0);
      if (!wall.cast(camera, _boomAt.copy(camera).addScaledVector(_nearWay, SIDE_REACH), _boomHit)) continue;
      camera.addScaledVector(_nearWay, Math.min(0, _boomHit.t * SIDE_REACH - SIDE_ROOM));
      saidStep('side', camera);
    }
  }
  _nearUp.crossVectors(_nearRight, _fwd);
  const high = Math.tan(Maths.degToRad(fov / 2));
  const wide = high * G.camera.aspect;
  let share = 1;
  for (const [x, y] of NEAR_POINTS) {
    _nearWay.copy(_fwd).addScaledVector(_nearRight, x * wide).addScaledVector(_nearUp, y * high).multiplyScalar(FAR_NEAR);
    if (wall && wall.cast(camera, _boomAt.copy(camera).add(_nearWay), _boomHit)) {
      // (off what slopes over it, an eave, as the plane comes no nearer than BOOM_NEAR: back along the ray, by its
      // distance alone; along the face's normal, a ray at a seam of two faces met at one distance flipped its push, and
      // in the hall's doorway the camera jumped 5 cm in a frame, "never settling", `lab village --only cameraBeforeWalls`)
      camera.addScaledVector(_nearWay, -Math.max(0, NEAR_HELD - _boomHit.t));
      saidStep('corner', camera);
      share = Math.min(share, Math.max(_boomHit.t, NEAR_HELD));
    }
    // (and short of a column it would cut, which the wall's casts never meet: at 0.5 m a column a hand before the
    // camera was cut away but its edges, a thin sliver down the screen, #948)
    const post = postsReach(G.arena?.place, camera, _boomAt.copy(camera).add(_nearWay));
    if (post < 1) share = Math.min(share, Math.max(post, NEAR_HELD));
    if (checkFloor) {
      _boomAt.copy(camera).add(_nearWay);
      const floorAt = groundHeight(_boomAt.x, _boomAt.z) + 0.05;
      if (_boomAt.y < floorAt && _nearWay.y < -1e-4) {
        const t = (floorAt - camera.y) / _nearWay.y;
        share = Math.min(share, Math.max(t, NEAR_HELD));
      }
    }
  }
  return share < 1 ? Math.max(BOOM_NEAR, FAR_NEAR * share * 0.85) : FAR_NEAR;
}

/** whether a harness holds the view from above on the village's ground, as it was */
let topOnGround = false;

/** For a harness (tools/lab): the view from above looking at the ground whatever floor he stands on. */
export function holdTopOnGround(held: boolean): void {
  topOnGround = held;
}

const _eyesAt = new Vec3(), _eyesLook = new Vec3();
/** The view through the eyes (`at`, and `_fwd` its way) eased onto a body's own eyes while they're held
 *  (`holdEyesBy`), and off them; held wholly, the camera's own turn is set to theirs, so letting go turns nothing. */
function heldEyes(at: Vec3, dt: number): void {
  const holder = eyesOwners.find(({ owner }) => owner(_eyesAt, _eyesLook));
  eyesHold.on = !!holder;
  if (holder) FREE_LOOK = holder.look;
  if (eyesHold.on) { eyesHold.at.copy(_eyesAt); eyesHold.look.copy(_eyesLook); } else letLookGo();
  eyesHold.w = clamp(eyesHold.w + (eyesHold.on ? dt : -dt) * EYES_EASE, 0, 1);
  if (eyesHold.w <= 0) return;
  const look = lookedFreely(dt);
  const e = ease(eyesHold.w);
  at.lerp(eyesHold.at, e);
  _fwd.lerp(look, e).normalize();
  if (eyesHold.on && eyesHold.w >= 1) {
    rig.yaw = rig.targetYaw = Math.atan2(-look.x, -look.z);
    rig.look = clamp(-Math.asin(clamp(look.y, -1, 1)), CAMERA.first.minPitch, CAMERA.first.maxPitch);
  }
}

/** `height`: the character's, for the close views' shoulder and eye level, over `floor`: the ground he stands on (his
 *  body's height, `obj.position.y`: the player's `pos.y` is always 0, and over it, through the eyes up the village's
 *  stair, the eyes stayed at the square's level, "in 1st person cannot walk up the stairs"). */
export function updateCamera(dt: number, focus: Vec3, height: number, floor = 0): void {
  const cam = G.camera;
  if (rig.view !== 'first') eyesHold.w = 0;
  shift.x = damp(shift.x, shift.tx, 6, dt);
  shift.y = damp(shift.y, shift.ty, 6, dt);
  if (Math.abs(shift.x) + Math.abs(shift.y) > 0.5) {
    const w = fitted.w, h = fitted.h;
    cam.setViewOffset(w, h, -shift.x, -shift.y, w, h);
  } else if (cam.view) cam.clearViewOffset();
  if (stage.shot) { onStage(cam, stage.shot, dt); return; }
  rig.zoom = damp(rig.zoom, rig.targetZoom, 8, dt);
  rig.focus.x = damp(rig.focus.x, focus.x, CAMERA.follow, dt);
  rig.focus.z = damp(rig.focus.z, focus.z, CAMERA.follow, dt);
  rig.focus.y = 0;
  rig.floor = damp(rig.floor, topOnGround ? 0 : floor, CAMERA.follow, dt);
  rig.yaw = damp(rig.yaw, rig.targetYaw, 18, dt);
  let fov: number = CAMERA.fov, near = 0.5;
  if (rig.view === 'top') {
    // (tilted towards the horizon as it zooms in)
    const k = topTilt(rig.zoom);
    const lookY = 0.6 + (1 - k) * 0.7;
    topEyeAt(rig.zoom, cam.position);
    _look.set(rig.focus.x, rig.floor + lookY, rig.focus.z);
    cam.lookAt(_look);
  } else {
    // close views sit right on the character: no follow lag, or the aim would swim
    const sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw), cp = Math.cos(rig.look), sp = Math.sin(rig.look);
    _fwd.set(-sy * cp, -sp, -cy * cp);
    if (rig.view === 'third') {
      fov = CAMERA.third.fov;
      rig.boom = damp(rig.boom, rig.targetBoom * boomScale * (shoulderOf?.boom ?? 1), 6, dt);
      const side = sideNow(dt);
      // the shoulder the camera looks over, then back along the view. Props in the way dissolve (core/seeThrough.ts);
      // in the village it stands on his side of what's built behind him: dissolved, a palisade left him in a small window
      // of black, "being behind obstacle - this is not useful... I should see more"
      // (the boom read from his shoulder as it stands with the camera out: read from where the camera's nearness had
      // moved it, the boom changed where it stands, which changed the boom, and in the doorway it jerked 0.65 m a frame,
      // "camera starts to jerk back and forth, never settling")
      _pivot.set(focus.x + cy * side, floor + height * 0.82 + (shoulderOf ? 0 : fightUp), focus.z - sy * side);
      if (BOOM_SAID.on) BOOM_SAID.steps.length = 0;
      shoulderClear(_pivot, focus.x, focus.z);
      saidStep('pivot', _pivot);
      const boom = boomClear(_pivot, focus.x, floor + height * 0.7, focus.z, dt);
      const over = overHead();
      _pivot.x += (focus.x - _pivot.x) * over;
      _pivot.z += (focus.z - _pivot.z) * over;
      _pivot.y += BOOM_RISE * over;
      cam.position.copy(_pivot).addScaledVector(_fwd, -boom);
      saidStep('boom', cam.position);
      cameraClear(cam.position, focus.x, floor + height * 0.7, focus.z);
      saidStep('wall', cam.position);
      const floorLimit = (cx: number, cz: number): number =>
        (floorHeroOnly ? floor : Math.max(floor, cameraFloorAt(cx, cz))) + CAMERA_FLOOR_CLEAR;
      cam.position.y = Math.max(floorLimit(cam.position.x, cam.position.z), cam.position.y);
      headClear(cam.position, focus.x, floor + height * HEAD_AT, focus.z);
      saidStep('head', cam.position);
      near = Math.min(0.5 + (BOOM_NEAR - 0.5) * over, nearClear(cam.position, sy, cy, fov + BOOM_WIDER * over));
      fov += BOOM_WIDER * over;
      saidStep('near', cam.position);
      // (and on his side of the wall again after the near plane's moves: by the grown village's palisade it stood a hand
      // before a log, the side's cast moved it along the row into a slit between two, and the plane's cast from there
      // met the log's back and pushed it out through, the palisade between it and him: `lab village --only
      // cameraBeforeWalls`)
      cameraClear(cam.position, focus.x, floor + height * 0.7, focus.z);
      cam.position.y = Math.max(floorLimit(cam.position.x, cam.position.z), cam.position.y);
      // (further out and up it looks at the same spot before him: moved alone, the crosshair went off a foe standing close, and
      // he turned 32 degrees aside of the dummy he held an upswing for)
      const past = shoulderOf ? 0 : Math.max(0, side - FIGHTING.side), up = shoulderOf ? 0 : fightUp;
      if (past > 0 || up > 0) {
        // Keep the correction angle fixed as the wheel changes the boom.
        _fwd.multiplyScalar(CAMERA.third.boom + SEES_PAST.at);
        _fwd.set(_fwd.x - cy * past, _fwd.y - up, _fwd.z + sy * past).normalize();
      }
    } else {
      fov = CAMERA.first.fov; near = 0.08;
      cam.position.set(focus.x - sy * 0.12, floor + height * 0.9, focus.z - cy * 0.12);
      heldEyes(cam.position, dt);
    }
    cam.lookAt(_look.copy(cam.position).add(_fwd));
  }
  const head = focus === G.player?.pos ? G.player.model.joints?.head : null;
  if (!head) leaveFace(true);
  else if (rig.view !== 'first') {
    // Leave the close-up for combat, but allow it beside dummies and allies.
    if (G.enemies.some((foe) => foe.alive && !foe.ally && !foe.def.dummy)) leaveFace();
    const closer = towardsFace(cam, dt, _look.set(focus.x, floor, focus.z), head, rig.view === 'third' ? rig.look : null, fov, near);
    if (closer) {
      ({ fov, near } = closer);
      cameraClear(cam.position, focus.x, floor + height * 0.9, focus.z);
    }
  }
  _viewEye.copy(cam.position);
  if (rig.blend < 1 && rig.fromScene) {
    glideBack(cam, dt);
    const lens = dipBack ? (rig.blend * rig.glideFor < GLIDE_BACK.dip.down ? 0 : 1) : smoother(rig.blend);
    fov = rig.fromFov + (fov - rig.fromFov) * lens;
    near = 0.5 + (near - 0.5) * lens;
  } else if (rig.blend < 1) {
    rig.blend = Math.min(1, rig.blend + dt / (rig.leave || CAMERA.switchTime));
    // (back from a staged shot, a crane's move: no speed or acceleration at either end, bowed back off the spot and
    // up at its middle)
    // (a view's switch after one leaves no crane: `rig.leave` is none then)
    const crane = !!rig.leave && rig.crane;
    const e = crane ? smoother(rig.blend) : ease(rig.blend);
    cam.position.lerpVectors(rig.fromPos, cam.position, e);
    if (crane) cam.position.addScaledVector(rig.leaveArc, arcBump(rig.blend));
  }
  // glideBack already turned the camera and set the lens for a cutscene exit.
  const switching = rig.blend < 1 && !rig.fromScene;
  if (switching && rig.leave) {
    // (back from a staged shot: turned from its look to the view's own the whole way, as it moves)
    const e = rig.crane ? smoother(rig.blend) : ease(rig.blend);
    cam.quaternion.slerpQuaternions(rig.fromQuat, _quat.copy(cam.quaternion), e);
    fov = rig.fromFov + (fov - rig.fromFov) * e;
    near = 0.5 + (near - 0.5) * e;
  } else if (switching && G.player?.ladder) {
    // Interpolate the point each lens sees at the ladder, then move
    // back along the blended sight line. A straight line to the high
    // camera leaves the climber below the frame halfway through.
    const e = ease(rig.blend);
    _look.set(focus.x, floor + height * 0.8, focus.z);
    const from = rig.fromPos.distanceTo(_look), to = _viewEye.distanceTo(_look);
    _pivot.set(0, 0, -from).applyQuaternion(rig.fromQuat).add(rig.fromPos);
    _fwd.set(0, 0, -to).applyQuaternion(cam.quaternion).add(_viewEye);
    cam.quaternion.slerpQuaternions(rig.fromQuat, _quat.copy(cam.quaternion), e);
    cam.position.set(0, 0, from + (to - from) * e).applyQuaternion(cam.quaternion)
      .add(_pivot.lerp(_fwd, e));
    fov = rig.fromFov + (fov - rig.fromFov) * e;
    near = rig.fromNear + (near - rig.fromNear) * e;
  } else if (switching) {
    const e = ease(rig.blend);
    // aim at the character all the way (turning to it early), and settle into the new view's own
    // framing (over the shoulder, through the eyes) only over the last stretch
    _quat.copy(cam.quaternion);
    cam.lookAt(focus.x, floor + height * 0.55, focus.z);
    _quat2.copy(cam.quaternion);   // (slerpQuaternions copies its first argument in before reading the second)
    // (into the eyes the character's direction swings wildly as the camera closes on it, so the settling
    // follows the distance closed, not the clock)
    cam.quaternion.slerpQuaternions(rig.fromQuat, _quat2, ease(Math.min(1, rig.blend / 0.4)));
    cam.quaternion.slerp(_quat, rig.view === 'first' ? ease(clamp((e - 0.3) / 0.65, 0, 1)) : ease(clamp((rig.blend - 0.6) / 0.4, 0, 1)));
    fov = rig.fromFov + (fov - rig.fromFov) * e;
    near = 0.5 + (near - 0.5) * e;
  }
  // props dissolve where they hide the character, from above and over the shoulder (through the eyes nothing is
  // between), fading in and out with the glide to and from the eyes. Over his head nothing stands between either, and the
  // short cone from the eye down to him widens into the wall beside the camera: pressed into a corner, it opened a patch
  // of it onto the outside. What hides him is read from where the view switched to stands, not from the glide's straight
  // line between the two views: that line runs low past cottages neither view's own sight to him crosses, and a house
  // opened round him from above for the glide alone, closing a second or so after it, slower than it opens (#737, "buildings
  // sometimes become transparent or partially see-through when switching between camera views")
  const e = ease(rig.blend);
  const share = viewShare;
  const props = (1 - share('first')) * (1 - share('third') * overHead());
  holeOpening(_viewEye, focus.x, floor, focus.z, height, props, dt);
  updateSeeThrough(focus.x, floor + height * 0.6, focus.z, props, share('top'), floor, propsOpening(),
    builtOpening(), fenceOpened(), propsHideHim());
  sortBlendedFrom(cam.position, cam.getWorldDirection(_sortToward));
  rig.kick = damp(rig.kick, rig.kickTo, rig.kickTo > rig.kick ? 14 : 6, dt); rig.kickTo = 0;
  // (the lens zoom: narrowed while asked for in the close views, eased back elsewhere)
  lens = damp(lens, rig.view !== 'top' && (lensByMouse || lensByStep) ? LENS.zoom : 1, LENS.rate, dt);
  if (rig.view !== 'top') fov *= lens;
  if (rig.view !== 'top') fov += rig.kick * e;
  if (cam.fov !== fov || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); }
  if (rig.shake > 0.001) {
    const s = rig.shake * rig.shake * (rig.view === 'top' ? 0.6 : 0.12);
    const t = G.time * 60;
    cam.position.x += Math.sin(t * 1.3) * s;
    cam.position.y += Math.sin(t * 1.7 + 1) * s * 0.6;
    cam.position.z += Math.sin(t * 1.1 + 2) * s;
  }
  rig.shake = Math.max(0, rig.shake - dt * 2.2);
  const age = G.time - rig.impulseAt;
  if (age >= 0 && age < 0.16 && screenShakeOn()) {
    const k = age / 0.16;
    cam.position.addScaledVector(rig.impulse, Math.sin(2 * Math.PI * k) * (1 - k) ** 2 * (rig.view === 'top' ? 0.46 : 0.14));
  }
  rig.roll = damp(rig.roll, rig.rollTo, Math.abs(rig.rollTo) > Math.abs(rig.roll) ? 30 : 12, dt); rig.rollTo = 0;
  rig.lift = damp(rig.lift, rig.liftTo, rig.liftTo !== 0 ? 40 : 10, dt); rig.liftTo = 0;
  rig.tip = damp(rig.tip, rig.tipTo, rig.tipTo !== 0 ? 22 : 7, dt); rig.tipTo = 0;
  // (carried up with him as he rises: the hero's height is followed closely, the pull out more slowly)
  rig.soar = damp(rig.soar, rig.soarTo, 14, dt); rig.soarTo = 0;
  rig.pull = damp(rig.pull, rig.pullTo, 3, dt); rig.pullTo = 0;
  if (rig.blend >= 1 && (rig.soar > 1e-3 || rig.pull > 1e-3)) {
    cam.position.y += rig.soar;
    if (rig.view !== 'first' && rig.pull > 1e-3) {
      const far = rig.view === 'top' ? CAMERA.distance * rig.zoom : rig.boom;
      cam.position.addScaledVector(cam.getWorldDirection(_sortToward), -rig.pull * far);
      if (rig.view === 'third') cam.rotateX(-SOAR_TIP * rig.pull);
    }
  }
  if (rig.view === 'first' && rig.blend >= 1) {
    if (Math.abs(rig.lift) > 1e-4) cam.position.y += rig.lift;
    if (Math.abs(rig.tip) > 1e-4) cam.rotateX(-rig.tip);
    if (Math.abs(rig.roll) > 1e-4) cam.rotateZ(rig.roll);
  }
  rig.hurt = Math.max(0, rig.hurt - dt * 1.6);
  // (its matrices as the frame will draw it: the world's labels are placed by them before the frame is drawn, and
  // with the last frame's turn they slid off what they label as a view switch glided round)
  cam.updateMatrixWorld();
}

const ease = (t: number): number => t * t * (3 - 2 * t);

/** how the staged camera moved over its last frame (m/s, and its turn as an axis whose length is rad/s), for the glide
 *  back to start at (`glideBack`): a glide begun still, after a shot moving on, stopped it within a frame (round 28) */
const staged = { at: new Vec3(), turn: new Quat(), speed: new Vec3(), spin: new Vec3(), shown: false };
const _turnBy = new Quat();
/** The staged camera's last frame's move read, before this frame's (from the pose the frame before left it in). */
function stageMoved(cam: PerspectiveCamera, dt: number): void {
  if (staged.shown && dt > 0) {
    staged.speed.copy(cam.position).sub(staged.at).divideScalar(dt);
    _turnBy.copy(cam.quaternion).multiply(_quat.copy(staged.turn).invert());
    if (_turnBy.w < 0) _turnBy.set(-_turnBy.x, -_turnBy.y, -_turnBy.z, -_turnBy.w);
    const half = Math.acos(Math.min(1, _turnBy.w)), sin = Math.sin(half);
    staged.spin.set(_turnBy.x, _turnBy.y, _turnBy.z).multiplyScalar(sin > 1e-6 ? (2 * half) / (sin * dt) : 0);
  }
  staged.at.copy(cam.position);
  staged.turn.copy(cam.quaternion);
  staged.shown = true;
}

/** The glide back from a cutscene's shot, as long as it needs (round 28, Kenneth: "continuous, no pop"): its place
 *  and its look each eased by one smoother curve from where the shot left them onto the view as it is this frame,
 *  over at least `GLIDE_BACK.least` of the way's turn and its distance (s a radian, s a metre: the curve's top speed is
 *  1.875 times its mean, so 2.7 s a radian is 40 degrees a second at most). The views' own glide turned to him over
 *  its first 40% and to the view's framing over its last, some 200 degrees a second back from a shot behind him. */
export const GLIDE_BACK = { perRad: 2.7, perMetre: 0.3, dipPast: 1.2, dipFarther: 14, dip: { down: 0.18, up: 0.4 } };
/** whether the glide back under way goes through a dip to black (a turn past `GLIDE_BACK.dipPast` rad, or further
 *  than `dipFarther` m: at 40 degrees a second a turn right round took 8.5 s, the fight waiting on the camera) */
let dipBack = false;
function glideBack(cam: PerspectiveCamera, dt: number): void {
  if (!rig.sized) {
    const turn = rig.fromQuat.angleTo(cam.quaternion), far = rig.fromPos.distanceTo(cam.position);
    dipBack = turn > GLIDE_BACK.dipPast || far > GLIDE_BACK.dipFarther;
    const glide = Math.max(rig.glideFor, turn * GLIDE_BACK.perRad, far * GLIDE_BACK.perMetre);
    rig.glideFor = dipBack ? GLIDE_BACK.dip.down + GLIDE_BACK.dip.up : glide;
    rig.sized = true;
  }
  rig.blend = Math.min(1, rig.blend + dt / rig.glideFor);
  if (dipBack) {
    // (held on the shot as it darkens, the view put on at the black and lit)
    const t = rig.blend * rig.glideFor, { down, up } = GLIDE_BACK.dip;
    if (t < down) {
      // (its move eased out as it darkens, never stopped in a frame: u - u^3 + u^4 / 2 leaves at the shot's speed)
      const u = t / down, eased = down * (u - u ** 3 + u ** 4 / 2);
      cam.position.copy(rig.fromPos).addScaledVector(rig.fromSpeed, eased);
      cam.quaternion.copy(rig.fromQuat);
      const spin = rig.fromSpin.length();
      if (spin > 1e-6) {
        cam.quaternion.premultiply(_turnBy.setFromAxisAngle(_spinAxis.copy(rig.fromSpin).divideScalar(spin), spin * eased));
      }
    }
    darkenFrame(t < down ? ease(t / down) : 1 - ease(Math.min(1, (t - down) / up)));
    return;
  }
  const e = smoother(rig.blend);
  cam.position.lerpVectors(rig.fromPos, cam.position, e);
  cam.quaternion.slerpQuaternions(rig.fromQuat, _quat.copy(cam.quaternion), e);
  // (the shot's own move carried on and let go: u (1 - u)^3 rises at the shot's speed and is none, still, at the end)
  const carry = rig.glideFor * rig.blend * (1 - rig.blend) ** 3;
  cam.position.addScaledVector(rig.fromSpeed, carry);
  const spin = rig.fromSpin.length();
  if (spin > 1e-6) {
    cam.quaternion.premultiply(_turnBy.setFromAxisAngle(_spinAxis.copy(rig.fromSpin).divideScalar(spin), spin * carry));
  }
}
const _spinAxis = new Vec3();
/** how far over the shoulder the view tips down at a whole pull out (`soarView`, rad) */
const SOAR_TIP = 0.16;
const _fwd = new Vec3(), _pivot = new Vec3(), _look = new Vec3(), _quat = new Quat(), _quat2 = new Quat();
/** where the view's own camera stands, before a switch's glide moves it: what hides him is read from there */
const _viewEye = new Vec3();
/** What is drawn over the finished frame: the world's labels and the outline (`labels`; ui/overlay) and the UI's
 *  panels (`panels`; ui/kit), handed to the engine for its frame, each frame before it's drawn, `shown` false for
 *  none (photo mode). */
export const overFrame = {
  labels: (_shown: boolean): void => {},
  panels: (_shown: boolean): void => {},
  /** the panels hidden for a draw apart, none of the kit's animations stepped (`sceneApart`) */
  hidePanels: (): void => {},
  /** what ran since the frame's last part was `name` (`perf/frameParts.ts`): the panels' own parts */
  part: (name: string): void => framePart(name),
};
/** For a harness: whether a canvas of three's lies over the engine's: none, there is one canvas (the lab's checks of
 *  the overlays ask it of this tree and of main's). */
export const overCanvasLeftOut = (): boolean => true;
/** whether the world's overlays are drawn over the frame (photo mode leaves them out: `showOverlays`) */
let overlaysShown = true;
/** The world's overlays (labels, names, bars, damage numbers) drawn over the frame, or left out (photo mode). */
export function showOverlays(on: boolean): void { overlaysShown = on; }
/** whether the UI's panels the engine draws over the frame are drawn (photo mode and a measure of the world alone
 *  leave them out: `showPanels`) */
let panelsShown = true;
/** The UI's panels drawn over the frame by the engine, or left out (a lab measure of the world alone: the HUD on
 *  the engine's canvas fell into `lab fire`'s close-ups, and its skill bar mirrored read as the fire turning). */
export function showPanels(on: boolean): void { panelsShown = on; }
/** the grade's look over the frame as the engine takes it (photo mode's, a veil's) */
type FrameLook = NonNullable<Grade['look']>;
/** a look that changes nothing (photo mode's values at rest): what a veil darkens with photo mode off */
const NEUTRAL_LOOK: FrameLook = {
  on: false, exposure: 1, contrast: 1, saturation: 1, filterLo: new Mat3(), filterHi: new Mat3(), filterMix: 0,
  blur: 0, focusY: 0.5, focusBand: 0.1, bloom: 1,
};
/** how far the frame is darkened to black (0 to 1: the Trial's way, game/trialRise.ts), by the grade's exposure */
let darkened = 0;
/** The frame drawn `share` of the way to black (0 to 1) by the engine's grade: the Trial's veil, drawn as the frame
 *  is (a page element over the canvas was UI the kit never drew: `npm run check:kit`). */
export function darkenFrame(share: number): void { darkened = Math.min(1, Math.max(0, share)); }
/** How far the frame is darkened to black now (a harness reads it). */
export const frameDarkened = (): number => darkened;
/** A place's light as its mood asks (round 22, Kenneth: the ruins and the chamber "DARKER while dormant ... then
 *  BRIGHTER as things come alive"; the ruins keep the village's own light but for their waking, as he asked since):
 *  the exposure a place asks for this frame (`liftScene`), eased toward at `LIFT.rate` a second so it never pops, and
 *  back to 1 once nothing asks (`LIFT.lets` s after the last ask). */
const LIFT = { rate: 0.9, lets: 0.2, least: 0.4, most: 1.4 } as const;
const lift = { now: 1, wanted: 1, askedAt: -Infinity, time: 0 };
/** The frame's exposure asked to be `k` (1 as ever, under it darker): asked each frame it's wanted. */
export function liftScene(k: number): void {
  lift.wanted = Math.min(LIFT.most, Math.max(LIFT.least, k));
  lift.askedAt = G.time;
}
/** The frame's exposure as a place's mood has it now (a harness reads it). */
export const sceneLift = (): number => lift.now;
/** The lift eased one frame on (by the game's clock, so a held frame holds it). */
function stepLift(): number {
  const dt = Math.min(0.1, Math.max(0, G.time - lift.time));
  lift.time = G.time;
  const wanted = G.time - lift.askedAt > LIFT.lets ? 1 : lift.wanted;
  const step = LIFT.rate * dt;
  lift.now += Math.max(-step, Math.min(step, wanted - lift.now));
  return lift.now;
}
/** The grade's look as handed to the engine: photo mode's, or a neutral one darkened by `darkened`, or none. */
function lookNow(u: typeof grade.uniforms, bloom: number): FrameLook {
  const photo = u.uPhoto.value > 0.5, lifted = stepLift();
  if (!photo && darkened <= 0 && Math.abs(lifted - 1) < 1e-4) return { ...NEUTRAL_LOOK, bloom };
  if (!photo) return { ...NEUTRAL_LOOK, on: true, exposure: lifted * (1 - darkened), bloom };
  return {
    on: true, photo: true, exposure: u.uExposure.value * lifted * (1 - darkened), contrast: u.uContrast.value,
    saturation: u.uSaturation.value, filterLo: u.uFilterLo.value, filterHi: u.uFilterHi.value,
    filterMix: u.uFilterMix.value, blur: u.uBlur.value, focusY: u.uFocusY.value, focusBand: u.uFocusBand.value,
    bloom,
  };
}
/**
 * What takes the next frame as it's drawn (photo mode's picture, ui/photo.ts): called once with the canvas in the
 * frame's own task, right after the post chain drew it and before anything is drawn over it, so the canvas still holds
 * it (no `preserveDrawingBuffer`). That frame is graded for an SDR screen (in HDR the canvas holds extended sRGB).
 */
export const frameShot = { take: null as ((canvas: HTMLCanvasElement) => void) | null };

/**
 * A picture of the scene from another camera, drawn apart from the frame (the developer mode's invited agent,
 * dev/agentSteps.ts; nothing sets it in production): the next frame draws the scene from `camera` first, whole as the
 * free camera shows it (core/wholeView.ts), hands that picture over, and then draws the frame as ever from the game's
 * own camera, all in the frame's one task. The page shows what a task drew last, so the player's view never changes
 * (flown there by the free camera for three frames, a picture was a flicker to him: "I also saw flicker in the
 * scene... think we have a bug").
 */
export const frameApart = {
  /** the one drawn whose picture the renderer's worker is still to hand over (`handedLater`) */
  coming: null as ApartAsk | null,
  take: null as ApartAsk | null,
};
/** What a picture apart is asked for with. */
interface ApartAsk {
  camera: PerspectiveCamera; taken?(canvas: HTMLCanvasElement): void;
  /** in place of `taken`: the engine's own canvas, the picture on it for this task alone (ui/squareRead.ts) */
  drawn?(engine: FramePicture): void;
  /** run round the draw (what the picture leaves out hidden for it alone, ui/roomShot.ts) */
  around?(draw: () => void): void;
  /** the scene alone: the labels, the outline and the panels left off it */
  sceneAlone?: boolean;
  /** when set, copy only the middle square directly at most `squarePx` wide (with optional `squareFilter`) */
  squarePx?: number;
  squareFilter?: string;
  /** handed over only from a draw that left nothing out for a pipeline still compiling, asked again of the next
   *  frame otherwise (the Homestead's minimap: its first picture, drawn as the room's pipelines compiled, was kept
   *  blank) */
  whole?: boolean;
}
/** The scene drawn from the camera of the picture asked for, and handed over; the game's own view set back. */
function drawApart(width: number, height: number, graded: Parameters<typeof drawRust>[6] & object): void {
  const ask = frameApart.take;
  if (!ask) return;
  frameApart.take = null;
  const whole = wholeView();
  setWholeView(true);
  aimSight(ask.camera);
  // (the scene alone: none of what the frame lays over the player's own view, his arms, a blow's red, low health's
  // grey and blood, photo mode's look)
  const plain = {
    ...graded, arms: null, hurt: 0, low: 0,
    look: graded.look && { ...graded.look, on: false },
    edges: graded.edges && { ...graded.edges, reach: 0 },
    // (read back as an SDR picture)
    hdr: null,
  };
  const hand = (picture?: ImageBitmap): void => {
    if (ask.drawn) {
      ask.drawn(picture ?? gl.domElement);
      return;
    }
    const frame = ask.squarePx
      ? rustFrameSquare(ask.squarePx, ask.squareFilter, picture)
      : rustFrame(frameRect().width, frameRect().height, picture);
    if (frame) ask.taken?.(frame);
  };
  try {
    if (ask.sceneAlone) {
      overlayRows(NO_ROWS, 0, width, height);
      noOutlines();
      overFrame.hidePanels();
    }
    const draw = (): void => drawRust(G.scene, ask.camera, G.time, width, height, gl, plain);
    const unready = PIPELINES.unready;
    // (the worker makes its pipelines as it draws, so it leaves nothing out)
    const later = handedLater((picture) => {
      if (frameApart.coming === ask) frameApart.coming = null;
      hand(picture);
    });
    if (ask.around) ask.around(draw);
    else draw();
    if (later) frameApart.coming = ask;
    else if (ask.whole && PIPELINES.unready !== unready) frameApart.take ??= ask;
    else hand();
  } finally {
    setWholeView(whole);
    aimSight(G.camera);
  }
}

/**
 * A scene of its own drawn apart before the frame (the guide's portraits, ui/guide/portraits.ts), handed the
 * frame's size and grade (drawn with another level's samples or bloom, every pipeline and target the engine has is
 * made again, twice a frame: 80,941 pipelines in a minute, and the GPU ran out of memory): called once in the frame's task, with nothing laid over what it draws (no labels, outline or
 * panels: the frame's own sends them again after it), and set again by it for the next frame if it must be.
 */
export const sceneApart = {
  take: null as ((width: number, height: number, graded: Parameters<typeof drawRust>[6] & object) => void) | null,
};
/** no rows: the labels left out of a draw apart */
const NO_ROWS = new Float32Array(0);
/** `sceneApart`'s draw, the labels, the outline and the panels taken off the engine's frame first. */
function drawSceneApart(width: number, height: number, graded: Parameters<typeof drawRust>[6] & object): void {
  const take = sceneApart.take;
  if (!take) return;
  sceneApart.take = null;
  overlayRows(NO_ROWS, 0, width, height);
  noOutlines();
  overFrame.hidePanels();
  take(width, height, graded);
}

/** what marks each of the render's passes as a part of the frame (`markPassesWith`; none until the game sets it) */
let framePart: (name: string) => void = () => {};

/** Each of the render's passes marked by `mark` as a part of the frame callback's (`perf/frameParts.ts`, set from
 *  main.ts: imported here, its module's imports came round to this one before it was made). */
export function markPassesWith(mark: (name: string) => void): void {
  framePart = mark;
}

/**
 * The frame drawn. Its passes are each a part of the frame callback's (`perf/frameParts.ts`), so a slow frame's mark in
 * the performance trace says which one held the page: from play, a phone's walk through the village had frames whose
 * render took 170 to 190 ms (trace JQ2E-3Y1K) and another's 380 to 440 (T1MM-NGVG), the render one part, and nothing
 * said where.
 */
/** the grade's numbers that change nothing a paused frame draws: the arms' camera (its fov is in the key), the blood's
 *  mask (a texture), and whether the sun's shadow is held this frame (drawn in turns, the world standing still) */
const SAME_DRAWN = new Set(['arms', 'mask', 'shadowHeld']);

/** What a frame draws but its world and panels: the camera, the frame's size and the grade's numbers, and the game's
 *  time (`stillFrame.ts`: a frame whose key and panels are the last drawn one's draws the same picture). */
function frameKey(pixels: { width: number; height: number }, graded: object): string {
  const camera = G.camera;
  const canvas = G.renderer.domElement;
  const numbers = JSON.stringify(graded, (key, value) => (SAME_DRAWN.has(key) ? undefined : value));
  return `${camera.matrixWorld.elements.join()}|${camera.projectionMatrix.elements.join()}|${pixels.width}x`
    + `${pixels.height}|${canvas.width}x${canvas.height}|${G.time}|${armsFov}|${Object.values(armsCloser).join()}|${numbers}`;
}

/** The village alone, before there are HUD panels to draw. Use the preset the visible
 *  frame will use so its sample count and lighting pipelines stay the same. */
export function drawVillageAhead(): void {
  RUST.bridge?.draw(G.scene, G.camera, G.time, gl, levelGrade());
}
/** A frame of the level in use, graded plainly (a harness's too: `tools/talk`). */
export const levelGrade = (): Grade => ({
  ...PLAIN_GRADE, samples: sceneSamples(), lite: liteLevel, bare: bareLevel, casterLeast, airCells, bloomShare,
});

export function render(backdrop = false): void {
  const renderBegan = perfClock.now();
  // a change the resize event missed: fit, and tell the rest of the page (UI scale...) too
  if (fitViewport()) window.dispatchEvent(new Event('resize'));
  // (the grade's, handed to the engine below)
  grade.uniforms.uTime.value = G.time;
  grade.uniforms.uHurt.value = rig.hurt;
  const frame = frameRect();
  fitBloodMask(frame.width, frame.height, grade.uniforms.uLow.value > 0);
  // the adaptation targets glide with the view
  const target = (v: ViewMode, i: 0 | 1): number => v === 'first' ? ADAPT.first[i] + (ADAPT.third[i] - ADAPT.first[i]) * eyesByDay
    : v === 'third' ? ADAPT.third[i]
    : (ADAPT.lobby[i] + (ADAPT.top[i] - ADAPT.lobby[i]) * clamp((rig.zoom - CAMERA.lobbyZoom) / (1 - CAMERA.lobbyZoom), 0, 1)) * (i === 1 ? adaptScale : 1);
  const e = ease(rig.blend), u = grade.uniforms;
  u.uSmall.value = target(rig.fromView, 0) + (target(rig.view, 0) - target(rig.fromView, 0)) * e;
  u.uLarge.value = target(rig.fromView, 1) + (target(rig.view, 1) - target(rig.fromView, 1)) * e;
  if (adaptHeld) u.uSmall.value = u.uLarge.value = 1e4;
  const hdr = hdrLevels();
  u.uHdr.value = hdr.peak > 1 || hdr.paper !== 1 ? 1 : 0;
  u.uPaper.value = hdr.paper;
  u.uPeak.value = hdr.peak;
  u.uCap.value = (HI_CAP - HI_KNEE) * Math.max(1, hdr.peak / hdr.paper);
  // (a photo's frame graded for an SDR screen: the picture is saved as one)
  if (frameShot.take) u.uHdr.value = 0;
  sunShadowInTurns();
  aimSight(G.camera);
  framePart('render: its set-up');
  // (the scene's size as the quality level and Auto's budget have it now: three's own target, read here before,
  // is sized inside three's frame, which the engine's replaces, so the engine drew the screen's every pixel at
  // every level: a phone at Very low 3120 by 1440, reports H37Q-PEYK and DGAP-G8SJ)
  const pixels = { width: sceneSize(_size).x, height: _size.y };
  const graded = {
    small: u.uSmall.value, large: u.uLarge.value, cap: u.uCap.value, vignette: u.uVignette.value as number,
    hurt: u.uHurt.value as number, low: u.uLow.value as number, samples: sceneSamples(),
    arms: armsFov === null ? null : (placeArmsCamera(), armsCam),
    lite: liteLevel,
    bare: bareLevel,
    temporalAA,
    casterLeast,
    airCells,
    bloomShare,
    shadowHeld: !shadowDrawnLast,
    look: lookNow(u, bloomStrengthNow / BLOOM_STRENGTH),
    edges: { mask: u.tBlood.value, reach: (u.uLow.value as number) * (1 + 0.06 * (u.uBeat.value as number)) },
    hdr: u.uHdr.value > 0.5 ? { paper: u.uPaper.value, peak: u.uPeak.value, knee: HDR_KNEE } : null,
  };
  // (a picture asked for from another camera: drawn first, the frame's own draw after it is what the page shows)
  const apart = !!(frameApart.take || sceneApart.take);
  if (frameApart.take) drawApart(pixels.width, pixels.height, graded);
  if (sceneApart.take) drawSceneApart(pixels.width, pixels.height, graded);
  overFrame.labels(overlaysShown);
  // (photo mode's panel drawn by the engine, the kit's other layers left out by photo mode: its photo's frame none)
  overFrame.panels(panelsShown && !(frameShot.take && document.body.classList.contains('photo')));
  // (the labels and panels' texts painted this frame, sent to the atlas in a copy a run)
  sendPainted();
  shapesDrawnOn();
  framePart('render: the texts sent');
  // (a paused solo game's frame that changed in nothing is left as drawn: core/stillFrame.ts;
  // skip expensive JSON.stringify(graded) + matrix joins on unpaused frames where frameStill always draws whole)
  // A solo loading bar holds its backdrop even while simulation time advances.
  // Key the retained picture separately so both edges and resizes draw in full.
  const key = backdrop ? `opening:${pixels.width}x${pixels.height}:${frame.width}x${frame.height}`
    : G.paused ? frameKey(pixels, graded) : '';
  const drawn = apart || frameShot.take ? 'whole' : frameStill(key, G.paused || backdrop);
  if (drawn === 'kept') {
    framePart('render: kept as drawn');
    RUST.renderMs = perfClock.now() - renderBegan;
    return;
  }
  if (drawn === 'over') {
    drawRustOver();
    framePart('render: drawn over the kept scene');
    RUST.renderMs = perfClock.now() - renderBegan;
    return;
  }
  const unready = PIPELINES.unready;
  // (a photo's picture: the engine's frame, the labels in it as photo mode leaves them out)
  const { take } = frameShot, { width, height } = frameRect();
  const taken = (picture?: ImageBitmap): void => {
    const photo = rustFrame(width, height, picture);
    if (photo) take?.(photo);
  };
  const later = !!take && handedLater(taken);
  drawRust(G.scene, G.camera, G.time, pixels.width, pixels.height, gl, graded);
  frameDrawn(PIPELINES.unready === unready && !later);
  if (take) {
    frameShot.take = null;
    if (!later) taken();
  }
  framePart('render: drawn (Rust)');
  RUST.renderMs = perfClock.now() - renderBegan;
}
