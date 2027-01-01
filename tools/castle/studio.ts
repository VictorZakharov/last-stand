// The castle studio's page (tools/castle): the engine and Highwarden's ward (src/world/castle), nothing else of the
// game. A picture of a place took a boot of the whole game, which a machine with no GPU never finishes; here the ward
// is up in seconds, lit as the arena lights it, at the hour asked for, its folk seated and their day stepped on.
import { Node, PerspectiveCamera, Vec3, World } from '../../src/engine/api/index.ts';
import { photosFor } from '../../src/core/pbr';
import { everyMapCome } from '../../src/core/textures';
import { frameRect, initRenderer } from '../../src/core/renderer';
import { drawRust, RUST } from '../../src/engine';
import { PLAIN_GRADE, type Grade } from '../../src/engine/globals';
import { PIPELINES } from '../../src/engine/pipelinesAside';
import { SHADING_WAITS } from '../../src/engine/shadingWaits';
import { preloadHands } from '../../src/entities/models/hands';
import { UPPER } from '../../src/data/castleKeep';
import { INNER_WATCH, PLACES as WARD, WATER_STOP } from '../../src/data/castle';
import { FRONT, FRONT_FOOT, groundAt } from '../../src/data/castlePlan';
import { particles } from '../../src/fx/particles';
import { holdHour, hourNow } from '../../src/game/clock';
import { G } from '../../src/state';
import { aimSun, arenaLights, readyRoom, setLookColours } from '../../src/world/arenaRig';
import { POSED } from '../../src/world/castle/company';
import { castleTalk } from '../../src/world/castle/talking';
import { preloadFlames } from '../../src/world/fire';
import { setRelief } from '../../src/world/ground';
import { envMap } from '../../src/world/props';
import { ladderSettled } from '../../src/world/roomLadder';
import type { Room } from '../../src/world/rooms';
import { villageDaylight } from '../../src/world/villageLook';
import { webGpuPixels } from '../lab/page/pixels';
import { armour } from './armour';
import { chancery } from './chancery';
import { checkPlace, type Checked, type Half } from './checks';
import { instanceSets, placeCounts } from './counts';
import { cullCheck, type Culled } from './cullCheck';
import { grooming } from './grooming';
import { hawking } from './hawking';
import { service } from './service';
import { ladderCheck } from './ladderCheck';
import { motionCheck, STEP } from './motionCheck';
import { galleryRoute } from './galleryRoute';
import { yardShiftCheck } from './yardShift';
import { holdCutFades } from '../../src/core/cutFade';
import { updateSeeThrough } from '../../src/core/seeThrough';
import { pieceCosts, pieceSheet, type Sheet } from './pieces';
import { PLACES, type PlaceId } from './places';
import { sampleRate } from './sampling';
import type { View } from './views';
import { standIn } from './standIn';
import { workshop } from './workshop';
import { portersCheck } from './porters';
import { freightCheck } from './freight';
import { deliveryCheck } from './delivery';
import { cellarDeliveryCheck } from './cellarDelivery';
import { caravanRound } from '../../src/world/castle/bayQueue';
import { armouryLoad } from '../../src/world/castle/dayBook';
import { freightAt } from '../../src/world/castle/freightRoute';
import { easeIn, loadAt } from '../../src/world/castle/unload';

/** What the ward is asked to be: its hour, how long its day has run (s), where the hero stands, who he talks to. */
export interface Asked { hour?: number; clock?: boolean; at?: number; hero?: [number,
  number]; talk?: string; task?: string; him?: boolean }

/** the eye's adaptation the game's top view and close views are graded by (core/renderer.ts `ADAPT`) */
const GRADES = { top: { small: 0.35, large: 0.11 }, close: { small: 1.2, large: 0.26 } };
/** how long pipelines may take to compile (ms) */
const COMPILE_MS = 60_000;

Object.assign(window, {
  __labClock: { realNow: () => performance.now(), realFrame: () => new Promise((done) => setTimeout(done, 8)) },
});

/** which of the castle's places is up (`?place=`, places.ts), the ward unless said; and whether it's indoors */
const PLACE = (new URLSearchParams(location.search).get('place') ?? 'ward') as PlaceId;
const INSIDE = PLACE !== 'ward';
const { room: ROOM, build: BUILD, views: PLACE_VIEWS } = PLACES[PLACE];
/** whether it's the keep's two lower floors, one over the other */
const TWO_FLOORS = PLACE === 'keep';

/** what the castle wears that takes its colours from a photo: without them its recipe draws another stone than the
 * game's */
const PHOTOGRAPHED = ['bark', 'cobblestone'] as const;

let room: Room;
/** whether where the hero stands was asked for */
let placed = false;
/** the figure that stands for him (`--him`), once it's asked for */
let himself: Node | null = null;
const marks: Record<string, number> = {};

/** The engine up, and what the place asks of the game. */
async function engineUp(): Promise<object> {
  G.scene = new World();
  G.camera = new PerspectiveCamera(45, 1, 0.05, 500);
  await Promise.all([initRenderer(document.getElementById('game')!, false, G.scene), ...PHOTOGRAPHED.map(photosFor)]);
  particles.init(G.scene);
  const arena = {
    place: 'village', room: ROOM, roomOutdoors: !INSIDE, hallShown: false, obstacles: [],
    get villageDaylight() { return villageDaylight(hourNow()); },
  };
  G.arena = arena as unknown as typeof G.arena;
  G.player = { pos: new Vec3(0, 0, 13), obj: { position: new Vec3(0, 0, 13) } } as unknown as typeof G.player;
  preloadFlames();
  return arena;
}

/** whether the place is looked at with nobody in it (`?empty=1`), up in half the time */
const EMPTY = new URLSearchParams(location.search).has('empty');
/** The engine and the ward, its folk seated. */
async function boot(): Promise<void> {
  const began = performance.now();
  const arena = await engineUp();
  if (!EMPTY) await preloadHands();
  marks.engine = performance.now() - began;
  const group = new Node();
  const steps = BUILD(group);
  let step = steps.next();
  while (!step.done) step = steps.next();
  room = step.value;
  Object.assign(arena, { wall: room.wall, obstacles: room.obstacles });
  await everyMapCome();
  marks.ward = performance.now() - began - marks.engine;
  G.scene.add(group);
  setRelief(room.relief);
  lights = arenaLights(G.scene);
  for (const _ of readyRoom(room, lights.moon)) { /* run whole */ }
  group.visible = true;
  const seated = performance.now();
  if (!EMPTY) for (const wait of room.seatFolk!(true)) await wait;
  await everyMapCome();
  marks.folk = performance.now() - seated;
}
let lights: ReturnType<typeof arenaLights>;

/** Cross shift boundaries at playback speed, independent of how long rendering takes. */
let clock = false;
let interruption: { actor: Node; id: string; action: string; phase: number; seconds: number; until?: number } | null;

/** Begin one visit at the chosen point of the job, even when a different walk led up to it. */
function visitor(talk?: string): void {
  interruption = null;
  if (!talk?.includes('@')) {
    castleTalk.with = talk ?? null;
    return;
  }
  const [id, cue, ...rest] = talk.split('@');
  const actor = room.group.getObjectByName('castle ' + id);
  const [action, at, duration, ...extra] = cue.split(':');
  const phase = Number(at), seconds = Number(duration);
  if (!actor || !action || !at || !(phase >= 0 && phase < 1) || !(seconds > 0 && Number.isFinite(seconds))
    || extra.length || rest.length) throw Error('Expected --talk housekeeper@pin:0.22:1.5');
  interruption = { actor, id, action, phase, seconds };
  castleTalk.with = null;
}

function advance(step: number): void {
  if (followingVisitor) {
    const [x, z] = INNER_WATCH.round[0].at;
    const across = -5.6 + 11.2 * easeIn(G.time + step, 0.25, 7.2);
    G.player.pos.set(x + across, 0, z + 1.16);
    G.player.obj.position.set(x + across, groundAt(x, z), z + 1.16);
  }
  const call = interruption;
  if (call) {
    const work = call.actor.userData;
    if (call.until === undefined && work.action === call.action && work.phase >= call.phase)
      call.until = G.time + call.seconds;
    if (call.until !== undefined) castleTalk.with = G.time + 1e-6 < call.until ? call.id : null;
  }
  if (clock) holdHour(hourNow() + step / 3600);
  G.time += step;
  room.update(step, G.time);
  particles.update(step);
}

/** The ward's day stepped on by `seconds`. */
function run(seconds: number): void {
  for (let gone = 0; gone < seconds - 1e-6; gone += STEP) {
    advance(STEP);
  }
}

/** The ward drawn from `view`, as a picture's data URL. */
async function drawn(view: View, type = 'image/png'): Promise<string> {
  return (await shot(aimed(view))).toDataURL(type, 0.92);
}

/** The ward seen from `view`, as its pixels. */
async function look(view: View): Promise<ImageData> {
  return pixels(aimed(view));
}

/** The camera, the hero and the place's walls set for `view`; the grade it's drawn in. */
function aimed(view: View): Grade {
  const camera = G.camera as PerspectiveCamera;
  const frame = frameRect();
  camera.fov = view.fov;
  camera.aspect = frame.width / frame.height;
  camera.position.set(...view.from);
  camera.lookAt(...view.to);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  // (the hero on the floor it's seen from, and in the garden if it's seen from there: the wall between stood cut away)
  if (INSIDE) {
    const [x, z] = view.him ?? [view.from[0], view.from[2]];
    G.player.obj.position.set(x, view.stands ?? (view.up ? UPPER.top : 0), z);
  } else {
    // (before him from above, where he'd stand to see it from beside)
    const [x, , z] = view.top ? view.to : view.from;
    if (!placed) G.player.pos.set(x, 0, z);
    const { pos } = G.player;
    G.player.obj.position.set(pos.x, view.stands ?? groundAt(pos.x, pos.z), pos.z);
  }
  // (what opens round him is told where he is as the game's camera tells it, nothing else dissolved)
  const { x: hisX, y: hisY, z: hisZ } = G.player.obj.position;
  updateSeeThrough(hisX, hisY + 1.2, hisZ, 0, 0, hisY);
  himself?.position.copy(G.player.obj.position);
  room.update(0, G.time);
  // (what's seen through as it's left once it has faded: a still has no frames for it to ease over)
  holdCutFades(true);
  room.cutAway(camera.position, !view.top);
  holdCutFades(false);
  const { small, large } = GRADES[view.top ? 'top' : 'close'];
  return { ...PLAIN_GRADE, small, large: large * (view.top ? room.look.adapt ?? 1 : 1) };
}

/** The scene as the camera has it, on a canvas. */
async function shot(grade: Grade = { ...PLAIN_GRADE, ...GRADES.close }): Promise<HTMLCanvasElement> {
  return canvasOf(await pixels(grade));
}

/** `image` on a canvas; and as a picture's data URL. */
function canvasOf(image: ImageData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas;
}
const pictured = (image: ImageData): string => canvasOf(image).toDataURL('image/png');

/** The scene as the camera has it, once everything in it is drawn. */
async function pixels(grade: Grade): Promise<ImageData> {
  const camera = G.camera as PerspectiveCamera;
  const frame = frameRect();
  // Mesh selection and GPU compilation are separate waits. A cold camera
  // must not consume the shader deadline before the first draw.
  const selecting = performance.now();
  while (!ladderSettled(room?.group)) {
    if (performance.now() - selecting > COMPILE_MS) throw new Error('castle: mesh selection did not settle');
    await new Promise((done) => setTimeout(done, 4));
  }
  const began = performance.now();
  for (;;) {
    const unready = PIPELINES.unready;
    drawRust(G.scene, camera, G.time, frame.width, frame.height, G.renderer, grade);
    // (a depth is held back a frame past its shading's pipeline: shot then, a ghost's shading alone drew nothing)
    if (PIPELINES.unready === unready && SHADING_WAITS.left === 0) break;
    if (performance.now() - began > COMPILE_MS) {
      throw new Error(`castle: ${PIPELINES.unready - unready} draws left out, `
        + `${PIPELINES.compiling} pipelines compiling, ${SHADING_WAITS.left} waiting on shading`);
    }
    // As at game entry, give the GPU time to compile before resubmitting
    // the whole scene. The simulation clock is stationary during this wait.
    await new Promise((done) => setTimeout(done, PIPELINES.compiling ? 50 : 8));
  }
  const image = webGpuPixels({ left: 0, top: 0, width: frame.width, height: frame.height });
  for (let k = 3; k < image.data.length; k += 4) image.data[k] = 255;
  return image;
}

/** The place built and nothing more: what the checks read, no engine started and no one seated. */
async function builtAlone(): Promise<Room> {
  await Promise.all(PHOTOGRAPHED.map(photosFor));
  G.scene = new World();
  G.camera = new PerspectiveCamera(45, 1, 0.05, 500);
  G.player = { pos: { x: 0, y: 0, z: 13 } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: ROOM, hallShown: false } as unknown as typeof G.arena;
  particles.init(G.scene);
  preloadFlames();
  const group = new Node();
  const steps = BUILD(group);
  let step = steps.next();
  while (!step.done) step = steps.next();
  setRelief(step.value.relief);
  holdHour(22);
  void step.value.look;
  return step.value;
}

/** whether the page is up for the checks alone (`?check=1`) */
const CHECKING = new URLSearchParams(location.search).has('check');
/** Half of the place's checks (checks.ts). */
const check = async (half: Half): Promise<Checked> => checkPlace(await builtAlone(), PLACE, half);

/** whether it's up for its pieces alone (`?pieces=1`) */
const PIECES_ALONE = new URLSearchParams(location.search).has('pieces');
/** The place's pieces named, each alone, on one sheet (pieces.ts). */
async function pieces(names: string[]): Promise<Sheet> {
  await engineUp();
  return pieceSheet(names, PLACE, () => shot());
}

/** What each kind of piece is drawn with (pieces.ts). */
async function costs(names: string[]): Promise<string[]> {
  await engineUp();
  return pieceCosts(PLACE, names);
}

const booted = CHECKING || PIECES_ALONE ? Promise.resolve() : boot();
let ran = 0;
const exchange: Node[] = [];

/** The ward made ready as `asked`. */
async function ready({ hour = 10, at = 2, hero, talk, task, him = false }: Asked): Promise<void> {
  await booted;
  if (him && !himself) G.scene.add(himself = standIn());
  if (himself) himself.visible = him;
  holdHour(hour);
  if (!INSIDE && !ran && !exchange.length) {
    const [x, z] = INNER_WATCH.round[0].at;
    room.group.traverse(n => {
      if (n.name === 'castle guard' && ((n.position.x === x && n.position.z === z) ||
        (Math.abs(n.position.x) < FRONT.half && n.position.z > FRONT.wall
          && n.position.z < FRONT.edge))) exchange.push(n);
    });
  }
  const look = room.look;
  G.scene.environment = envMap(null, look.env);
  setLookColours(lights, look);
  aimSun(lights.moon, room.sun);
  placed = !!hero;
  if (hero) Object.assign(G.player.pos, { x: hero[0], z: hero[1] });
  visitor(talk);
  if (at > ran) run(at - ran);
  ran = Math.max(ran, at);
  if (task) untilDoing(task);
}

/** The longest the day is run on for somebody to come to a task (s of play). */
const TASK_WAITED = 240;
/** whoever is at the task asked for (`--task`): the views `doer`, `doer-face`, `doer-side` */
let doer: Node | null = null;

/** The day run on until somebody is halfway through the task named (part of its name in `jobs.ts` or `watch.ts`
 * will do). */
function untilDoing(task: string): void {
  const wanted = task.toLowerCase();
  const folk: Node[] = [];
  room.group.traverse((node) => {
    if (node.name === 'castle guard' || node.name === 'castle gateSergeant') node.userData.rehearse = true;
    if (typeof node.userData.task === 'string') folk.push(node);
  });
  for (const until = ran + TASK_WAITED; ran < until; ran += STEP) {
    doer = folk.find(({ userData: { task: doing, phase } }) => (
      doing.toLowerCase().includes(wanted) && phase > 0.45 && phase < 0.6)) ?? null;
    if (doer) return;
    run(STEP);
  }
  throw new Error(`castle: nobody came to "${task}" in ${TASK_WAITED} s`);
}

let followingVisitor = false;

/** The ward pictured from each of the views named. */
async function picture(names: string[], asked: Asked = {}): Promise<Record<string, string>> {
  const timed = names.some(name => name.includes('@'));
  followingVisitor = names.some(name => name.split('@')[0] === 'visitor');
  if (followingVisitor) asked = { ...asked, hero: [-15, 0.26] };
  clock = !!asked.clock;
  if (timed && asked.task) throw new Error('Timed views cannot seek by task');
  await ready(timed ? { ...asked, at: 0 } : asked);
  // A close-up must not bring the hero to the camera and keep a worker waiting between timed shots.
  if (timed) placed = true;
  const pictures: Record<string, string> = {};
  unknown.length = 0;
  for (const name of names) {
    const [view, seconds] = name.split('@');
    if (timed) {
      const at = Number(seconds);
      if (!seconds || !Number.isFinite(at) || at < ran || at > TASK_WAITED) {
        throw new Error('Give every view a time in ascending order, e.g. grey@2 grey@4');
      }
      const steps = Math.round(at / STEP) - Math.round(ran / STEP);
      run(steps * STEP);
      ran = at;
    }
    let from: View;
    try {
      from = viewOf(view);
    } catch (error) {
      unknown.push((error as Error).message);
      continue;
    }
    pictures[name] = await drawn(from);
    frames[name] = { ...RUST.bridge!.stats };
  }
  return pictures;
}

/** the views asked for that there are none of: the others are pictured all the same, as a page takes half a minute
 *  to put up */
const unknown: string[] = [];
/** what the engine drew for each view pictured */
const frames: Record<string, { draws: number; triangles: number; shadowTriangles: number }> = {};
/** What each view pictured was drawn with, in a line. */
const drawnWith = (name: string): string => {
  const { draws, triangles, shadowTriangles } = frames[name];
  const round = (n: number): string => Math.round(n).toLocaleString('en');
  const shadows = shadowTriangles ? `, ${round(shadowTriangles)} in shadows` : '';
  return `${draws} draws, ${round(triangles)} triangles${shadows}`;
};

/** One of the castle's folk or beasts from before them, `round` rad about them: whole, or their face alone. */
function portrayed(body: Node, face: boolean, round: number): View {
  const { x, y, z } = body.getWorldPosition(new Vec3());
  const from = body.rotation.y + round;
  const far = face ? 1.3 : 3.6;
  const high = y + (face ? 1.62 : 1.0);
  return {
    from: [x + Math.sin(from) * far, high + (face ? 0.05 : 0.5), z + Math.cos(from) * far],
    to: [x, high, z],
    fov: face ? 26 : 36, up: TWO_FLOORS && y >= UPPER.top - 0.1,
  };
}

/** a view by its name, or one of the folk's (`smith`, `smith-side`, `smith-face`), or by its numbers: x,y,z to x,y,z
 *  and a field of view, joined by commas */
function viewOf(name: string): View {
  const views = PLACE_VIEWS;
  if (PLACE === 'keep' && (name === 'greatflight' || name === 'greatpage')) {
    const actor = name === 'greatflight' ? room.group.getObjectByName('castle housekeeper')!
      : room.group.getObjectByName('keep upper floor')!.getObjectByName('castle page')
        ?? room.group.children.find(n => n.name === 'castle page' && !n.getObjectByName('serving pitcher'))!;
    const { x, y, z } = actor.position;
    // Turn with the stair, then look back along the carpet from the hall.
    const bend = easeIn(-x, 0.1, 4.85);
    const far = 1.4 + 1.3 * bend;
    return {
      from: [x + far, y + 1.5 + 0.76 * bend + 4 * bend * (1 - bend), z + 2.65 - bend * 2.5],
      to: [x, y + 0.95, z], fov: 52, stands: y, up: y > 2.65,
    };
  }
  if (PLACE === 'keep' && name === 'hallpass') {
    // Stay beside the pitcher through the turn, then give both leaves room
    // to swing in frame. Finish looking along the centre of the vestibule.
    const page = room.group.children.find(n => n.name === 'castle page')!;
    const { x, z } = page.position;
    const pull = easeIn(z, 4.5, 10.6);
    const angle = 1.72 + 1.34 * pull;
    const distance = 2.36 + 1.32 * pull;
    return {
      from: [x + distance * Math.sin(angle), 1.69 + 0.14 * pull, Math.min(z + distance * Math.cos(angle), 7.64)],
      to: [x * (1 - pull), 1.1 + 0.18 * pull, Math.min(z, 12)], fov: 51,
    };
  }
  if (PLACE === 'cellars' && name === 'binrun') {
    const { time } = caravanRound(hourNow());
    const { x, z } = room.group.getObjectByName('provision chest')!.position;
    const carried = easeIn(z, -2.32, 1.29) * easeIn(time, 102, 104);
    const follow = easeIn(time, 99, 104) * easeIn(time, 460, 457);
    return {
      from: [-12.6 + 1.45 * carried, 2.83, 1.38 + 0.73 * carried],
      to: [-13.8 + (x + 13.8) * follow, 0.99, -2.32 + (z + 2.32) * follow], fov: 55,
    };
  }
  if (!INSIDE && name === 'shaftturn') {
    // Keep north fixed as the shoulders swing past both shafts. Follow the
    // saddle rather than the bob of the head or a point on the spinning rim.
    const { x, z } = freightAt(caravanRound(hourNow()).time);
    const y = groundAt(x, z);
    return { from: [x + 0.84, y + 3.21, z + 0.47], to: [x, y + 0.69, z], fov: 48 };
  }
  if (!INSIDE && name === 'visitor') {
    const [x, z] = INNER_WATCH.round[0].at;
    const y = groundAt(x, z);
    return { from: [x, y + 1.69, z + 2.6], to: [x, y + 1.39, z], fov: 32 };
  }
  if (!INSIDE && name === 'swordround') {
    const { time, index } = caravanRound(hourNow());
    if (armouryLoad(index) !== 'Swords') throw Error('Use the village forge round at 07:30 or 13:30');
    if (time >= -22 && time < -10) {
      return { from: [11.15, 2.28, 34.45], to: [7.77, 1.24, 32.13], fov: 47 };
    }
    if ((time >= 51 && time < 58) || (time >= 304 && time < 316)) {
      return { from: [-23.57, 3.1, -29.58], to: [-21.74, 2.54, -27.57], fov: 48 };
    }
    if (time >= 58 && time < 94) {
      const blades = room.group.getObjectByName('Ironbridge Swords');
      if (!blades?.visible) throw Error('No sword sample on the shipment');
      return viewOf('loadrun');
    }
    if ((time >= 94 && time < 105) || (time >= 281 && time < 291)) {
      return { from: [-21.54, 3.30, -32.265], to: [-21.45, 2.195, -32.265], fov: 25 };
    }
    if (time >= 105 && time < 280) {
      if ((time >= 155 && time < 164) || (time >= 215 && time < 224)) return viewOf('weighing');
      return viewOf('loadrun');
    }
    if (time >= 316 && time < 324) return viewOf('harnessover');
    const camera = viewOf('cartwalk');
    // Narrow the view on the exposed ridge, away from the edge of the terrain.
    camera.fov -= 10 * (easeIn(time, -39, -50) + easeIn(time, 407, 419));
    return camera;
  }
  if (!INSIDE && name === 'cartwalk') {
    // centre of the team, without spinning with the cart on the hairpin.
    const { time } = caravanRound(hourNow());
    const { x, z, ax, az } = freightAt(time);
    const mx = 0.58 * x + 0.42 * ax, mz = 0.58 * z + 0.42 * az;
    const lane = easeIn(mx, -7, -13);
    const north = easeIn(mz, -1.4, -5.7), west = easeIn(mz, -5.7, -14.3);
    const overlook = easeIn(mx, -18, -22) * easeIn(mz, -5, -1.3);
    const tx = mx, tz = mz;
    const y = groundAt(tx, tz);
    // Look straight down the gate passage between the drums. Stay
    // below its arch until the rear axle has cleared the stonework.
    const gate = easeIn(mz, 16.5, 22) * easeIn(mz, 40, 33);
    const outside = easeIn(mz, 32, 41);
    // Follow the empty cart from inside the turn. The west parapet and
    // its timber rail would otherwise come between the lens and the team.
    const yard = west * easeIn(mx, -22.5, -28.5);
    const angle = -2.43 + 2.53 * easeIn(mz, 10.5, 4.7) + 1.08 * north - 2.38 * west
      + (-Math.PI - 0.14 + 2.43) * gate - 0.12 * outside + 1.72 * yard;
    const radius = 5.8 - 1.13 * west;
    return {
      from: [tx + radius * Math.sin(angle), y + 2.16 + 2.45 * lane + 0.35 * west + 1.48 * overlook + outside,
        tz + radius * Math.cos(angle)],
      to: [tx, y + 0.96, tz], fov: 46,
    };
  }
  if (!INSIDE && name === 'loadrun') {
    const { time } = caravanRound(hourNow());
    // Between loads the previous crate has already left the ward. On a
    // cold seek its hidden mesh is at the world origin. Frame the next
    // piece on the cart, or the cart itself once the last load has gone.
    const current = loadAt(time);
    const load = room.group.getObjectByName('provision ' + current)!.visible ? current : loadAt(time + 60);
    const item = room.group.getObjectByName('provision ' + load)!;
    if (!item.visible) return viewOf('cartwalk');
    const { x, z } = item.position;
    const turn = easeIn(x, -20.9, -19.3);
    const rolls = easeIn(z, -25.54, -28.9);
    const landing = easeIn(z, -30.28, -33.15);
    const bar = easeIn(z, -27.3, -29.4) * easeIn(z, -31.28, -30.16);
    // A lone bearer stands directly behind the load. Stay above his far
    // shoulder at the scale, clear of the raised bar in front of the clerk.
    const single = load === 'chest' ? 0 : 1;
    const swing = -0.55 + 0.51 * turn - 0.86 * rolls + (0.83 - 0.82 * single) * landing
      - single * (0.38 + 0.28 * turn) * (1 - rolls);
    const distance = 3.35 + 0.5 * rolls - (0.96 + 0.48 * single) * landing;
    return {
      from: [x + Math.sin(swing) * distance,
        3.21 + 1.53 * turn - 0.76 * rolls + (1.71 * single - 0.94) * landing + 0.73 * bar
          + single * (1 - rolls) * (1 - turn) * 0.57,
        z + Math.cos(swing) * distance],
      to: [x, 2.1 + 0.08 * rolls, z], fov: 43 + 14 * single * landing,
    };
  }
  if (name === 'wayorders' && !INSIDE) {
    // Start over the book. Follow the seal across to the chart while
    // her left hand travels, staying below the awning.
    const seal = easeIn(ran, 11.3, 13.6);
    const chart = easeIn(ran, 15.8, 18.85);
    const reach = easeIn(ran, 18.5, 20.58);
    return {
      from: [-8.41 - 1.76 * chart, 2.97 + 0.22 * chart, -11.73 - 0.34 * chart],
      to: [-8.925 + 0.182 * seal - 0.93 * chart + 0.098 * reach, 2.222 + 0.19 * chart, -11.14],
      fov: 40 + 6 * chart,
    };
  }
  if (name === 'washrun' && !INSIDE) {
    // Move around the outside of the cook's walk so he never passes
    // behind the tripod. Keep the trough in frame as the carrier arrives.
    const move = easeIn(ran, 21.65, 29.28);
    const sweep = Math.sin(Math.PI * move);
    const walk = easeIn(ran, 23.6, 28.2);
    const unload = easeIn(ran, 31.3, 34.4);
    return {
      from: [-24.78 - 0.88 * move - 2.51 * sweep, 2.97 + 0.16 * move + 1.06 * sweep,
        -21.56 - 1.92 * move + 1.09 * sweep],
      to: [-24.85 - 0.56 * walk - 0.051 * unload, 2.35 - 0.11 * walk, -23.6 + 2.55 * walk - 0.28 * unload],
      fov: 40 + 13 * move + 8 * sweep + 13 * unload,
    };
  }
  if (name === 'watertrip' && !INSIDE) {
    // Follow the load without turning with his shoulders. Show the well from the side,
    // then swing round the walking line to see both streams land in the trough.
    const { x, y, z } = room.group.getObjectByName('castle carrier')!.position;
    const along = (start: number, end: number) => {
      const u = Math.max(0, Math.min(1, (z - start) / (end - start)));
      return u * u * (3 - 2 * u);
    };
    const road = along(WARD.well.z, WARD.well.z - 4.3);
    const wash = along(WATER_STOP.at[1] + 5.0, WATER_STOP.at[1]);
    const angle = 0.34 + 1.15 * road + 1.65 * wash;
    const reach = 3.2 + wash * 0.22;
    return {
      from: [x + reach * Math.sin(angle), y + 1.72 - 0.55 * road + 0.92 * wash, z + reach * Math.cos(angle)],
      to: [x - 0.18 * (1 - road) + 0.45 * wash, y + 0.93, z - 0.24 * wash], fov: 42,
    };
  }
  if (name === 'staffside' && !INSIDE) {
    // Stay inside the stone rail. A straight side view separates both boots
    // from the far edge of the dress as it clears the next riser.
    const { x, y, z } = room.group.getObjectByName('castle castellan')!.position;
    return { from: [x + 2.61, y + 0.91, z + 0.44], to: [x, y + 0.75, z], fov: 47 };
  }
  if (name === 'treads' && exchange.length === 3) {
    const { x, y, z } = exchange.reduce((a, b) => a.position.z > b.position.z ? a : b).position;
    return { from: [x - 3.45, y + 1.36, z + 0.75], to: [x, y + 0.92, z], fov: 41 };
  }
  if (name === 'stride' && exchange.length === 3) {
    // Ankle height and a fixed bearing along the approach. Keep the paving in
    // frame to see the foot stay behind the body as it takes the next step.
    const { x, y, z } = exchange.reduce((a, b) => a.position.z > b.position.z ? a : b).position;
    return { from: [x + 2.2, y + 0.66, z + 1.8], to: [x, y + 0.86, z], fov: 43 };
  }
  if (name === 'exchange' && exchange.length === 3) {
    // Stay with the walker. Widen the frame over the stairs so that both
    // sentries are in shot when the focus passes from one to the other.
    const { x, z } = exchange.reduce((a, b) => a.position.z > b.position.z ? a : b).position;
    const u = Math.min(1, Math.max(0, (FRONT_FOOT + 1.1 - z) / (FRONT_FOOT + 1.1 - FRONT.edge)));
    const stair = u * u * (3 - 2 * u);
    const y = groundAt(0, FRONT_FOOT + 0.1) * (1 - u) + groundAt(0, FRONT.edge - 0.1) * u;
    const tx = x * (1 - stair), tz = z * (1 - stair) + (FRONT.edge - 0.75) * stair;
    // Clear Isolde and the signpost on the west approach to the flight.
    const rise = Math.max(0, 1 - ((z + 8.2) / 4.2) ** 2) ** 2;
    return { from: [tx - 3.8 * (1 - stair), y + 1.84 + stair * 0.54 + 1.65 * rise, tz + 1.65 + 4.5 * stair],
      to: [tx, y + 0.93, tz], fov: 44 };
  }
  if (name === 'peregrine' && !INSIDE) {
    const { x, y, z } = room.group.getObjectByName('Needle')!.position;
    // Track with a level horizon, without rolling the camera with her wings.
    const high = Math.min(1, Math.max(0, (y - 5) / 19));
    const turn = -0.82 + 2 * high * high * (3 - 2 * high);
    return { from: [x + 1.88 * Math.sin(turn), y + 0.94 + high * 0.83, z - 1.88 * Math.cos(turn)],
      to: [x, y + 0.13, z], fov: 39 };
  }
  if (views[name]) return views[name];
  const one = name.split('-');
  if (doer && one[0] === 'doer') return portrayed(doer, one[1] === 'face', one.includes('side') ? 1.5 : 0.45);
  const title = 'castle ' + one[0];
  const parent = one.includes('up') ? room.group.getObjectByName('keep upper floor') : room.group;
  const found = parent?.children.find((child) => child.name === title) ?? parent?.getObjectByName(title);
  const body = one[0] && (found ?? parent?.getObjectByName(one[0]));
  if (body) return portrayed(body, one[1] === 'face', one.includes('side') ? 1.5 : one.includes('back') ? 2.9 : 0.45);
  const n = name.split(',').map(Number);
  if (n.length !== 7 || n.some(Number.isNaN)) {
    throw new Error(`castle: no view "${name}" (${Object.keys(views).join(', ')})`);
  }
  return { from: [n[0], n[1], n[2]], to: [n[3], n[4], n[5]], fov: n[6],
    up: TWO_FLOORS && n[1] >= UPPER.top && n[4] >= UPPER.top };
}

/** One frame of a clip from view `name`: the day stepped on by `step` seconds, then drawn. */
async function frame(name: string, step: number): Promise<string> {
  if (step) {
    run(step);
    ran += step;
  }
  return drawn(viewOf(name), 'image/jpeg');
}

/** The frames culled held to the same frames drawn whole (cullCheck.ts). */
async function culls(names: string[], asked: Asked = {}): Promise<Culled> {
  await ready(asked);
  return cullCheck(names, PLACE, { viewOf, look, pictured });
}

/** The frames drawn from fewer triangles held to the same drawn from every one (ladderCheck.ts). */
async function fewer(names: string[], asked: Asked = {}): Promise<Culled> {
  await ready(asked);
  return ladderCheck(room.group, PLACES[PLACE].face, names, { viewOf, look, pictured });
}

/** The plants' and other sets of instances (counts.ts). */
async function instances(): Promise<string[]> {
  await booted;
  return instanceSets(room.group);
}

/** What the place is made of (counts.ts), and how long each part of it took (ms). */
async function counts(): Promise<Record<string, number>> {
  await booted;
  return { ...placeCounts(room), ...marks };
}

/** Its tools and its walkers followed (motionCheck.ts). */
async function motion(names: string[] = []): Promise<{ measured: string[]; faults: string[] }> {
  await ready({ at: 0.6 });
  // (in play whoever is far off is posed ten times a second, which reads here as feet sliding)
  POSED.always = true;
  if (names.includes('gallery')) {
    if (PLACE !== 'keep') throw Error('Gallery checks need --keep');
    return galleryRoute(room, sampleRate(names));
  }
  return motionCheck({ room, inside: INSIDE, run }, names.includes('shifts'));
}

const castleStudio = {
  async yardshift(names: string[]) {
    await ready({ at: 0.6, hero: [0, 13] });
    return yardShiftCheck(room, sampleRate(names));
  },
  armour, chancery, culls, fewer, grooming, hawking, service, workshop, motion, picture, drawnWith, frame, ready,
  porters: (names: string[]) => portersCheck(sampleRate(names),
    names.includes('tailoring'), names.includes('attachments')),
  freight: (names: string[]) => freightCheck(sampleRate(names)),
  delivery: (names: string[]) => (names.includes('cellar') ? cellarDeliveryCheck : deliveryCheck)(sampleRate(names)),
  counts, instances, check, pieces, costs,
  get unknown() {
    return interruption && interruption.until === undefined
      ? [...unknown, 'Did not reach ' + interruption.id + ' doing ' + interruption.action] : unknown;
  },
  room: () => room, G,
};
Object.assign(window, { castleStudio });
