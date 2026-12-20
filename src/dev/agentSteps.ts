// What an invited agent may ask of the game (agent.ts, #529), each a step answered with plain data:
//   look     the hero, the camera, what's under the crosshair, the settings (the panel's controls, the quality) and
//            the frame's parts
//   picture  the frame as drawn, through the player's view or from a camera the agent places (the free camera)
//   set      what the developer panel sets, by its controls' names (agentControls.ts)
//   eval     code run in this page, with `G` (the game's state), `api` (the engine's scene API) and `dev` (this
//            mode's own pieces) in scope
//   make, makes, unmake   things built into the scene as the player watches (agentMakes.ts)
//   say      a line of the agent's in the game's chat, to the player (agentChat.ts)
// Nothing here runs until the owner has accepted the agent (agent.ts holds every message till then).
import {
  Color, Euler, Maths, Mesh, Node as SceneNode, PerspectiveCamera, Quat, Raycaster, Vec2, Vec3, Vec4,
} from '../engine/api/index.ts';
import * as sceneApi from '../engine/api/index.ts';
import { G } from '../state';
import { frameApart, frameRect, frameShot, viewMode } from '../core/renderer';
import { qualityLevel, qualitySetting, sceneShareNow } from '../core/quality';
import { perfHudStats } from '../ui/perfHud';
import { frameParts } from '../perf/sceneParts';
import { freeCamOn, placeFreeCam, setFreeCam } from './freeCam';
import { panelControls, setControl } from './agentControls';
import { frameCounts } from './frameCounts';
import { make, makes, unmake } from './agentMakes';
import { drawnStrokes, paintStrokes } from './agentDraw';
import { agentSays } from './agentChat';
import { cheats, time } from './index';
import { drawingShown } from './devSheet';

/** A step as the agent sends it. */
export interface AgentStep { step?: unknown; [key: string]: unknown }

/** what the steps ask of the mode around them: the free camera flown as F9 flies it (the game frozen, its overlay) */
export interface StepHooks { fly(on: boolean): void }
let hooks: StepHooks = { fly: () => {} };
export function initSteps(h: StepHooks): void { hooks = h; }

// --- frames --------------------------------------------------------------------------------------------------------
const waiting: { left: number; done: () => void }[] = [];
/** Called once a frame (index.ts): those waiting for frames are counted down. */
export function stepsFrame(): void {
  for (let i = waiting.length - 1; i >= 0; i--) {
    if (--waiting[i].left > 0) continue;
    waiting[i].done();
    waiting.splice(i, 1);
  }
}
/** Resolves once `count` more frames have been drawn. */
export const frames = (count: number): Promise<void> => new Promise((done) => { waiting.push({ left: Math.max(1, count), done }); });

// --- plain data ----------------------------------------------------------------------------------------------------
const round = (n: number): number => Math.round(n * 1000) / 1000;
const xyz = (v: Vec3): number[] => [round(v.x), round(v.y), round(v.z)];
/** how deep, how long and how wide a value is told before it's cut short */
const PLAIN = { depth: 5, text: 20_000, items: 200 };

/** `value` as data that goes over the link: numbers, texts, lists and plain objects, cut short where it's deep, long
 *  or loops back on itself; a vector as its numbers, anything else by its kind. */
export function plain(value: unknown, depth = PLAIN.depth, seen = new Set<object>()): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'string') return value.length > PLAIN.text ? `${value.slice(0, PLAIN.text)}… (${value.length} characters)` : value;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'bigint' || typeof value === 'symbol') return String(value);
  if (typeof value === 'function') return `[function ${value.name || 'anonymous'}]`;
  if (value instanceof Error) return { error: value.message, stack: value.stack?.split('\n').slice(0, 6).join('\n') };
  const object = value as object;
  if (seen.has(object)) return '[seen above]';
  const named = object.constructor?.name ?? 'Object';
  if (depth <= 0) return `[${named}]`;
  seen.add(object);
  try {
    if (object instanceof Vec3 || object instanceof Vec2 || object instanceof Vec4
      || object instanceof Quat) return (object.toArray() as unknown[]).map((n) => plain(n));
    if (object instanceof Euler) return [object.x, object.y, object.z, object.order];
    if (object instanceof Color) return `#${object.getHexString()}`;
    if (ArrayBuffer.isView(object) || Array.isArray(object)) {
      const list = Array.from(object as ArrayLike<unknown>);
      const told = list.slice(0, PLAIN.items).map((each) => plain(each, depth - 1, seen));
      if (list.length > PLAIN.items) told.push(`… (${list.length} in all)`);
      return told;
    }
    if (object instanceof Map) return plain(Object.fromEntries([...object].slice(0, PLAIN.items).map(([k, v]) => [String(k), v])), depth, seen);
    if (object instanceof Set) return plain([...object], depth, seen);
    if (object instanceof Node) return `[${named}${object instanceof Element && object.id ? ` #${object.id}` : ''}]`;
    const told: Record<string, unknown> = {};
    if (named !== 'Object') told['(a)'] = named;
    let count = 0;
    for (const key of Object.keys(object)) {
      if (++count > PLAIN.items) { told['…'] = `${Object.keys(object).length} keys in all`; break; }
      let each: unknown;
      try { each = (object as Record<string, unknown>)[key]; } catch (error) { each = `[threw: ${(error as Error).message}]`; }
      told[key] = plain(each, depth - 1, seen);
    }
    return told;
  } finally {
    seen.delete(object);
  }
}

// --- look ----------------------------------------------------------------------------------------------------------
const _ray = new Raycaster(), _centre = new Vec2(0, 0), _dir = new Vec3();
const _point = new Vec2();
const _euler = new Euler(0, 0, 0, 'YXZ');

/** Whether `object` and all above it are drawn. */
function shown(object: SceneNode): boolean {
  for (let each: SceneNode | null = object; each; each = each.parent) if (!each.visible) return false;
  return true;
}

/** The names above `object`, the scene's side first. */
function pathOf(object: SceneNode): string {
  const names: string[] = [];
  for (let each: SceneNode | null = object; each && each !== G.scene; each = each.parent) {
    names.unshift(each.name || each.type);
  }
  return names.join(' > ');
}

/** What the middle of the view looks at (where the crosshair is in the close views): the nearest drawn mesh along
 *  it, the foe it belongs to if it's one's, and the place hit. */
function underCrosshair(): unknown {
  return under(_centre);
}

/** What a point of the view (-1 to 1 across and up) looks at, as `underCrosshair` says the middle's. */
function under(point: Vec2): unknown {
  _ray.setFromCamera(point, G.camera);
  _ray.layers.mask = G.camera.layers.mask;
  const hit = _ray.intersectObjects(G.scene.children, true)
    .find((each) => (each.object as Mesh).isMesh && shown(each.object));
  if (!hit) return null;
  const foe = G.enemies.find((enemy) => {
    for (let each: SceneNode | null = hit.object; each; each = each.parent) if (each === enemy.obj) return true;
    return false;
  });
  const material = (hit.object as Mesh).material;
  const materials = (Array.isArray(material) ? material : [material]).map((each) => each?.name || each?.type);
  return {
    object: pathOf(hit.object), distance: round(hit.distance), at: xyz(hit.point), materials,
    instance: hit.instanceId ?? undefined,
    foe: foe ? { type: foe.type, name: foe.name, life: round(foe.life), maxLife: foe.maxLife, at: xyz(foe.obj.position) } : undefined,
  };
}

/** What the owner drew for the agent (agentDraw.ts), a stroke each: its box on the screen (CSS px: left, top, right,
 *  bottom) and what of the scene is under its box's middle and under its end, where an arrow points. */
function drawn(): unknown[] {
  const at = (x: number, y: number): unknown => under(_point.set(x * 2 - 1, 1 - y * 2));
  return drawnStrokes().map((stroke) => {
    const xs = stroke.points.map((point) => point[0]), ys = stroke.points.map((point) => point[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const end = stroke.points[stroke.points.length - 1];
    return {
      box: [box[0] * innerWidth, box[1] * innerHeight, box[2] * innerWidth, box[3] * innerHeight].map(Math.round),
      points: stroke.points.length,
      middle: at((box[0] + box[2]) / 2, (box[1] + box[3]) / 2),
      end: at(end[0], end[1]),
    };
  });
}

/** The game as it stands: the hero, the camera, what's under the crosshair, the settings, the frame's parts. */
export function look(): unknown {
  const hero = G.player, camera = G.camera, counts = frameCounts(), stats = perfHudStats();
  camera.getWorldDirection(_dir);
  _euler.setFromQuaternion(camera.quaternion, 'YXZ');
  const controls = panelControls();
  const taken = new Set(controls.filter((c) => c.name.startsWith('part:') && c.value === false).map((c) => c.name.slice(5)));
  return {
    mode: G.mode, biome: G.arena.biome,
    run: G.run ? { wave: G.run.wave, phase: G.run.phase, training: G.run.training } : null,
    foes: G.enemies.filter((enemy) => enemy.alive).length,
    hero: {
      class: hero.cls.id, at: xyz(hero.pos), facing: round(hero.facing), life: round(hero.life),
      maxLife: hero.stats.maxLife, energy: round(hero.energy), maxEnergy: hero.stats.maxEnergy,
    },
    camera: {
      view: freeCamOn() ? 'free' : viewMode(), at: xyz(camera.position), looks: xyz(_dir),
      yaw: round(_euler.y), pitch: round(_euler.x), fov: camera.fov,
    },
    crosshair: underCrosshair(),
    drawn: drawn(),
    time: { frozen: time.frozen, speed: time.scale },
    settings: {
      quality: { setting: qualitySetting(), level: qualityLevel(), resolution: sceneShareNow() },
      screen: { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
      panel: controls,
    },
    frame: {
      ...counts,
      fps: stats ? round(stats.fps) : null, ms: stats ? round(stats.p50) : null,
      cpu: stats ? round(stats.cpu) : null, gpu: stats ? round(stats.gpu) : null,
      parts: frameParts().map((part) => {
        const name = part.name.replace(/ \(\d+\)$/, '');
        return { name: part.name, in: !taken.has(name), untimed: part.untimed };
      }),
    },
  };
}

// --- picture -------------------------------------------------------------------------------------------------------
/** how long a picture waits for a frame (ms): none is drawn while the game's tab is out of view */
const SHOT_WAIT = 10_000;
/** frames a camera the player is left at is given before its picture: his frame settles on it */
const SETTLE_FRAMES = 3;
/** a picture's longest side by default (px), and the most its text may be to fit one message of the relay's */
const SIDE = 1280, DATA_MOST = 3_600_000;

/** the lens a placed camera looks through: the free camera's (freeCam.ts) */
const APART = { fov: 60, near: 0.05 };

/** The next frame as drawn, copied (shrunk to `side` px at its longest) before anything is drawn over it; with
 *  `apart`, the scene as that camera sees it in place of the frame, drawn beside it (`frameApart`). */
function shot(side: number, apart?: PerspectiveCamera): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const take = (canvas: HTMLCanvasElement): void => {
      clearTimeout(timer);
      try {
        const { left, top, width, height } = frameRect();
        const k = Math.min(1, side / Math.max(width, height));
        const out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(width * k));
        out.height = Math.max(1, Math.round(height * k));
        out.getContext('2d')!.drawImage(canvas, left, top, width, height, 0, 0, out.width, out.height);
        resolve(out);
      } catch (error) { reject(error as Error); }
    };
    const asked = apart ? { camera: apart, taken: take } : null;
    const timer = setTimeout(() => {
      if (frameShot.take === take) frameShot.take = null;
      if (asked && frameApart.take === asked) frameApart.take = null;
      reject(new Error('no frame was drawn in 10 s: is the game\'s tab in view?'));
    }, SHOT_WAIT);
    if (asked) frameApart.take = asked;
    else frameShot.take = take;
  });
}

async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

const numbers = (value: unknown, count: number, what: string): number[] => {
  if (!Array.isArray(value) || value.length !== count || !value.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new Error(`picture: ${what} is ${count} numbers`);
  }
  return value as number[];
};

/** A camera the agent asked for: where it stands and how it looks (a place looked at, or a yaw and a pitch). */
function placeOf(camera: Record<string, unknown>): { at: Vec3; yaw: number; pitch: number } {
  const at = new Vec3(...numbers(camera.at, 3, 'camera.at'));
  if (camera.to === undefined) return { at, yaw: Number(camera.yaw ?? 0), pitch: Number(camera.pitch ?? 0) };
  const way = new Vec3(...numbers(camera.to, 3, 'camera.to')).sub(at);
  if (way.lengthSq() < 1e-9) throw new Error('picture: camera.to is where the camera stands');
  way.normalize();
  return { at, yaw: Math.atan2(-way.x, -way.z), pitch: Math.asin(Maths.clamp(way.y, -1, 1)) };
}

/** A camera of its own at `place`, shaped as the game's is and looking through the free camera's lens. */
function cameraAt(place: { at: Vec3; yaw: number; pitch: number }): PerspectiveCamera {
  const camera = new PerspectiveCamera(APART.fov, G.camera.aspect, APART.near, G.camera.far);
  camera.layers.mask = G.camera.layers.mask;
  camera.position.copy(place.at);
  camera.quaternion.setFromEuler(_euler.set(place.pitch, place.yaw, 0));
  camera.updateMatrixWorld();
  return camera;
}

/**
 * The frame as drawn (the game's view without the page's UI), as a JPEG or a PNG in base64. With `camera` it's the
 * scene from there, whole as the free camera shows it, drawn beside the player's frame, which doesn't change
 * (`frameApart`); `keep` takes the player there instead, flying and frozen as F9 leaves him, and the picture is his
 * frame.
 */
export async function picture(args: AgentStep): Promise<unknown> {
  const side = Maths.clamp(Number(args.side ?? SIDE) || SIDE, 64, 4096);
  const type = args.format === 'png' ? 'image/png' : 'image/jpeg';
  let apart: PerspectiveCamera | undefined;
  if (args.camera && typeof args.camera === 'object') {
    const place = placeOf(args.camera as Record<string, unknown>);
    if (args.keep) {
      hooks.fly(true);
      placeFreeCam(place.at, place.yaw, place.pitch);
      await frames(SETTLE_FRAMES);
    } else apart = cameraAt(place);
  }
  // (the kit's drawing of the strokes left out of the frame: painted below as the picture asks)
  drawingShown(false);
  const canvas = await shot(side, apart).finally(() => drawingShown(true));
  // (what the owner drew, over a picture of his own view: it points at what he sees there. `plain` leaves it out)
  const strokes = apart || args.plain ? 0 : drawnStrokes().length;
  if (strokes) paintStrokes(canvas.getContext('2d')!, canvas.width, canvas.height, canvas.width / innerWidth);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.9));
  if (!blob) throw new Error('picture: the frame gave no picture');
  const data = await base64Of(blob);
  if (data.length > DATA_MOST) throw new Error(`picture: ${canvas.width}x${canvas.height} is too large to send as ${type}: ask for a smaller side, or a JPEG`);
  _euler.setFromQuaternion(G.camera.quaternion, 'YXZ');
  return { type, width: canvas.width, height: canvas.height, view: args.camera ? 'placed' : freeCamOn() ? 'free' : viewMode(), drawn: strokes, data };
}

// --- set -----------------------------------------------------------------------------------------------------------
/** The panel's controls named in `values` each set, in the order given; the controls as they then stand. */
export function set(args: AgentStep): unknown {
  const values = args.values;
  if (!values || typeof values !== 'object') throw new Error('set: give values, an object of the panel\'s controls by name');
  for (const [name, value] of Object.entries(values)) setControl(name, value);
  return panelControls();
}

// --- eval ----------------------------------------------------------------------------------------------------------
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (...names: string[]) => (...args: unknown[]) => Promise<unknown>;
/** what `dev` is in an agent's code: this mode's own pieces */
// (made as it's asked for: index.ts, which loads this module, isn't run through yet as this one is)
const devScope = (): object => ({ time, cheats, look, frames, placeFreeCam, setFreeCam, freeCamOn, panelControls, setControl, plain });

/** `code` run in this page, an expression or statements with a `return`, awaited; its value as plain data. */
export async function evaluate(args: AgentStep): Promise<unknown> {
  if (typeof args.code !== 'string' || !args.code.trim()) throw new Error('eval: give code, a text');
  let run: (...scope: unknown[]) => Promise<unknown>;
  try {
    run = new AsyncFunction('G', 'api', 'dev', `return (${args.code}\n);`);
  } catch {
    // (not one expression: statements, which say what they return)
    run = new AsyncFunction('G', 'api', 'dev', args.code);
  }
  // (`api`: the engine's scene API, where three stood: its maths, geometry, materials and scene)
  return plain(await run(G, sceneApi, devScope()));
}

/** A step run; its result as plain data. Throws at one it doesn't know. */
export async function runStep(message: AgentStep): Promise<unknown> {
  switch (message.step) {
    case 'look': return look();
    case 'picture': return picture(message);
    case 'set': return set(message);
    case 'eval': return evaluate(message);
    case 'make': return make(message);
    case 'makes': return makes();
    case 'unmake': return unmake(message);
    case 'say': return agentSays(message);
    default: throw new Error(`no step ${JSON.stringify(message.step)}: look, picture, set, eval, make, makes, unmake, say`);
  }
}
