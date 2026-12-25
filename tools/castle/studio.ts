// The castle studio's page (tools/castle): the engine and Highwarden's ward (src/world/castle), nothing else of the
// game. A picture of a place took a boot of the whole game, which a machine with no GPU never finishes; here the ward
// is up in seconds, lit as the arena lights it, at the hour asked for, its folk seated and their day stepped on.
import { Node, PerspectiveCamera, World, type Mesh } from '../../src/engine/api/index.ts';
import { photosFor } from '../../src/core/pbr';
import { everyMapCome } from '../../src/core/textures';
import { frameRect, initRenderer } from '../../src/core/renderer';
import { drawRust } from '../../src/engine';
import { PLAIN_GRADE } from '../../src/engine/globals';
import { PIPELINES } from '../../src/engine/pipelinesAside';
import { preloadHands } from '../../src/entities/models/hands';
import { particles } from '../../src/fx/particles';
import { holdHour, hourNow } from '../../src/game/clock';
import { G } from '../../src/state';
import { aimSun, arenaLights, readyRoom, setLookColours } from '../../src/world/arenaRig';
import { buildKeep } from '../../src/world/castle/keepRoom';
import { buildCastle } from '../../src/world/castle/room';
import { castleTalk } from '../../src/world/castle/talking';
import { preloadFlames } from '../../src/world/fire';
import { setRelief } from '../../src/world/ground';
import { envMap } from '../../src/world/props';
import type { Room } from '../../src/world/rooms';
import { villageDaylight } from '../../src/world/villageLook';
import { webGpuPixels } from '../lab/page/pixels';
import { countsOf } from '../lab/page/studio';
import { checkPlace, type Checked } from './checks';
import { KEEP_VIEWS, VIEWS, type View } from './views';

/** What the ward is asked to be: its hour, how long its day has run (s), where the hero stands, who he talks to. */
export interface Asked { hour?: number; at?: number; hero?: [number, number]; talk?: string }

/** the eye's adaptation the game's top view and close views are graded by (core/renderer.ts `ADAPT`) */
const GRADES = { top: { small: 0.35, large: 0.11 }, close: { small: 1.2, large: 0.26 } };
/** how long pipelines may take to compile (ms) */
const COMPILE_MS = 60_000;
/** the day's step (s) */
const STEP = 1 / 30;

Object.assign(window, {
  __labClock: { realNow: () => performance.now(), realFrame: () => new Promise((done) => setTimeout(done, 8)) },
});

/** whether it's the keep's inside that's up (`?place=keep`), not the ward */
const INSIDE = new URLSearchParams(location.search).get('place') === 'keep';

let room: Room;
const marks: Record<string, number> = {};

/** The engine and the ward, its folk seated. */
async function boot(): Promise<void> {
  const began = performance.now();
  G.scene = new World();
  G.camera = new PerspectiveCamera(45, 1, 0.05, 500);
  await Promise.all([initRenderer(document.getElementById('game')!, false, G.scene), photosFor('bark')]);
  particles.init(G.scene);
  const arena = {
    place: 'village', room: INSIDE ? 'castleKeep' : 'castle', roomOutdoors: !INSIDE, hallShown: false, obstacles: [],
    get villageDaylight() { return villageDaylight(hourNow()); },
  };
  G.arena = arena as unknown as typeof G.arena;
  G.player = { pos: { x: 0, y: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  preloadFlames();
  await preloadHands();
  marks.engine = performance.now() - began;
  const group = new Node();
  const steps = INSIDE ? buildKeep(group) : buildCastle(group);
  let step = steps.next();
  while (!step.done) step = steps.next();
  room = step.value;
  await everyMapCome();
  marks.ward = performance.now() - began - marks.engine;
  G.scene.add(group);
  setRelief(room.relief);
  lights = arenaLights(G.scene);
  for (const _ of readyRoom(room, lights.moon)) { /* run whole */ }
  group.visible = true;
  const seated = performance.now();
  for (const wait of room.seatFolk!(true)) await wait;
  await everyMapCome();
  marks.folk = performance.now() - seated;
}
let lights: ReturnType<typeof arenaLights>;

/** The ward's day stepped on by `seconds`. */
function run(seconds: number): void {
  for (let gone = 0; gone < seconds - 1e-6; gone += STEP) {
    G.time += STEP;
    room.update(STEP, G.time);
    particles.update(STEP);
  }
}

/** The ward drawn from `view`, as a picture's data URL. */
async function drawn(view: View, type = 'image/png'): Promise<string> {
  const camera = G.camera as PerspectiveCamera;
  const frame = frameRect();
  camera.fov = view.fov;
  camera.aspect = frame.width / frame.height;
  camera.position.set(...view.from);
  camera.lookAt(...view.to);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  // (the hero on the floor it's seen from)
  G.player.obj.position.y = view.up ? 4.5 : 0;
  room.update(0, G.time);
  room.cutAway(camera.position, !view.top);
  const { small, large } = GRADES[view.top ? 'top' : 'close'];
  const grade = { ...PLAIN_GRADE, small, large: large * (view.top ? room.look.adapt ?? 1 : 1) };
  const began = performance.now();
  for (;;) {
    const unready = PIPELINES.unready;
    drawRust(G.scene, camera, G.time, frame.width, frame.height, G.renderer, grade);
    if (PIPELINES.unready === unready) break;
    if (performance.now() - began > COMPILE_MS) {
      throw new Error('castle: draws still left out, their pipelines compiling');
    }
    await new Promise((done) => setTimeout(done, 8));
  }
  const image = webGpuPixels({ left: 0, top: 0, width: frame.width, height: frame.height });
  for (let k = 3; k < image.data.length; k += 4) image.data[k] = 255;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.toDataURL(type, 0.92);
}

/** The place built and nothing more: what the checks read, no engine started and no one seated. */
async function builtAlone(): Promise<Room> {
  await photosFor('bark');
  G.scene = new World();
  G.camera = new PerspectiveCamera(45, 1, 0.05, 500);
  G.player = { pos: { x: 0, y: 0, z: 13 } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: INSIDE ? 'castleKeep' : 'castle', hallShown: false } as unknown as typeof G.arena;
  particles.init(G.scene);
  preloadFlames();
  const group = new Node();
  const steps = INSIDE ? buildKeep(group) : buildCastle(group);
  let step = steps.next();
  while (!step.done) step = steps.next();
  setRelief(step.value.relief);
  holdHour(22);
  void step.value.look;
  return step.value;
}

/** whether the page is up for the checks alone (`?check=1`) */
const CHECKING = new URLSearchParams(location.search).has('check');
/** The place checked (checks.ts). */
const check = async (): Promise<Checked> => checkPlace(await builtAlone(), INSIDE);

const booted = CHECKING ? Promise.resolve() : boot();
let ran = 0;

/** The ward made ready as `asked`. */
async function ready({ hour = 10, at = 2, hero, talk }: Asked): Promise<void> {
  await booted;
  holdHour(hour);
  const look = room.look;
  G.scene.environment = envMap(null, look.env);
  setLookColours(lights, look);
  aimSun(lights.moon, room.sun);
  if (hero) Object.assign(G.player.pos, { x: hero[0], z: hero[1] });
  castleTalk.with = talk ?? null;
  if (at > ran) run(at - ran);
  ran = Math.max(ran, at);
}

/** The ward pictured from each of the views named. */
async function picture(names: string[], asked: Asked = {}): Promise<Record<string, string>> {
  await ready(asked);
  const pictures: Record<string, string> = {};
  for (const name of names) pictures[name] = await drawn(viewOf(name));
  return pictures;
}

/** One of the castle's folk or beasts from before them, `round` rad about them: whole, or their face alone. */
function portrayed(body: Node, face: boolean, round: number): View {
  const { x, y, z } = body.position;
  const from = body.rotation.y + round;
  const far = face ? 1.3 : 3.6;
  const high = y + (face ? 1.62 : 1.0);
  return {
    from: [x + Math.sin(from) * far, high + (face ? 0.05 : 0.5), z + Math.cos(from) * far],
    to: [x, high, z],
    fov: face ? 26 : 36,
  };
}

/** a view by its name, or one of the folk's (`smith`, `smith-side`, `smith-face`), or by its numbers: x,y,z to x,y,z
 *  and a field of view, joined by commas */
function viewOf(name: string): View {
  const views = INSIDE ? KEEP_VIEWS : VIEWS;
  if (views[name]) return views[name];
  const one = name.split('-');
  const body = room.group.getObjectByName(`castle ${one[0]}`) ?? room.group.getObjectByName(one[0]);
  if (body) return portrayed(body, one[1] === 'face', one.includes('side') ? 1.5 : one.includes('back') ? 2.9 : 0.45);
  const n = name.split(',').map(Number);
  if (n.length !== 7 || n.some(Number.isNaN)) {
    throw new Error(`castle: no view "${name}" (${Object.keys(views).join(', ')})`);
  }
  return { from: [n[0], n[1], n[2]], to: [n[3], n[4], n[5]], fov: n[6] };
}

/** One frame of a clip from view `name`: the day stepped on by `step` seconds, then drawn. */
async function frame(name: string, step: number): Promise<string> {
  G.time += step;
  room.update(step, G.time);
  particles.update(step);
  ran += step;
  return drawn(viewOf(name), 'image/jpeg');
}

/** The folk's and the beasts' triangles by what they're a part of, the heaviest few. */
function heaviest(): Record<string, number> {
  const kinds: Record<string, number> = {};
  room.group.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const { index, attributes } = mesh.geometry;
    const kind = `${mesh.name || mesh.parent?.name || 'unnamed'}`.replace(/\d+/g, '');
    kinds[kind] = (kinds[kind] ?? 0) + (index ?? attributes.position).count / 3;
  });
  return Object.fromEntries(Object.entries(kinds).sort((one, other) => other[1] - one[1]).slice(0, 9));
}

/** What the ward is made of: its triangles and meshes, how many lights it has, how long each part took (ms). */
async function counts(): Promise<Record<string, number>> {
  await booted;
  let lit = 0;
  let casting = 0;
  room.group.traverse((node) => {
    if (!(node as { isPointLight?: boolean }).isPointLight) return;
    lit++;
    if (node.castShadow) casting++;
  });
  return { ...countsOf(room.group), ...heaviest(), lights: lit, casting, obstacles: room.obstacles.length, ...marks };
}

Object.assign(window, { castleStudio: { picture, frame, ready, counts, check, room: () => room, G } });
