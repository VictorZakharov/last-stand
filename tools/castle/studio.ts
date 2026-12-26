// The castle studio's page (tools/castle): the engine and Highwarden's ward (src/world/castle), nothing else of the
// game. A picture of a place took a boot of the whole game, which a machine with no GPU never finishes; here the ward
// is up in seconds, lit as the arena lights it, at the hour asked for, its folk seated and their day stepped on.
import { Node, PerspectiveCamera, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { photosFor } from '../../src/core/pbr';
import { everyMapCome } from '../../src/core/textures';
import { frameRect, initRenderer } from '../../src/core/renderer';
import { drawRust } from '../../src/engine';
import { PLAIN_GRADE } from '../../src/engine/globals';
import { PIPELINES } from '../../src/engine/pipelinesAside';
import { preloadHands } from '../../src/entities/models/hands';
import { GARDEN_FOLK, POSTERN } from '../../src/data/castleGarden';
import { CASTLE_FOLK, CASTLE_HANDS, FOLK_THERE, PLACES, WARD, type Stop } from '../../src/data/castle';
import { KEEP_FOLK, KEEP_HANDS, KEEP_PLACES, SERVING_CUP, UPPER } from '../../src/data/castleKeep';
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
import { Gestures } from './gestures';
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
  Object.assign(arena, { wall: room.wall, obstacles: room.obstacles });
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
  const { x, y, z } = body.getWorldPosition(new Vec3());
  const from = body.rotation.y + round;
  const far = face ? 1.3 : 3.6;
  const high = y + (face ? 1.62 : 1.0);
  return {
    from: [x + Math.sin(from) * far, high + (face ? 0.05 : 0.5), z + Math.cos(from) * far],
    to: [x, high, z],
    fov: face ? 26 : 36, up: INSIDE && y >= UPPER.top - 0.1,
  };
}

/** a view by its name, or one of the folk's (`smith`, `smith-side`, `smith-face`), or by its numbers: x,y,z to x,y,z
 *  and a field of view, joined by commas */
function viewOf(name: string): View {
  const views = INSIDE ? KEEP_VIEWS : VIEWS;
  if (views[name]) return views[name];
  const one = name.split('-');
  const title = 'castle ' + one[0];
  const parent = one.includes('up') ? room.group.getObjectByName('keep upper floor') : room.group;
  const body = one[0] && (parent?.children.find(child => child.name === title) ?? parent?.getObjectByName(title) ?? parent?.getObjectByName(one[0]));
  if (body) return portrayed(body, one[1] === 'face', one.includes('side') ? 1.5 : one.includes('back') ? 2.9 : 0.45);
  const n = name.split(',').map(Number);
  if (n.length !== 7 || n.some(Number.isNaN)) {
    throw new Error(`castle: no view "${name}" (${Object.keys(views).join(', ')})`);
  }
  return { from: [n[0], n[1], n[2]], to: [n[3], n[4], n[5]], fov: n[6],
    up: INSIDE && n[1] >= UPPER.top && n[4] >= UPPER.top };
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

/** Follow actual tools through several cycles. The wall and floor checks run without any folk. */
async function motion() {
  await ready({ at: 0.6 });
  const measured: string[] = [];
  const faults: string[] = [];
  function named(name: string, parent = room.group): Node {
    const found = parent.getObjectByName(name);
    if (!found) throw new Error('Missing ' + name);
    return found;
  }
  const pen = named('writing quill');
  const spear = named('spear shaft', named('castle guard', INSIDE ? named('keep upper floor') : room.group));
  const ladle = named('cook ladle');
  const head = INSIDE ? null : named('horse head', named('horse Old Pepper'));
  const hammer = INSIDE ? null : named('hammer head');
  const jaws = INSIDE ? null : named('smith tongs');
  const brush = INSIDE ? null : named('grooming brush');
  const linen = INSIDE ? named('linen fold') : null;
  const dough = INSIDE ? named('dough') : null;
  const page = INSIDE ? named('castle page', named('keep upper floor')) : null;
  const start = page?.position.clone();
  const polished = INSIDE ? named('polished sword') : null;
  const cloth = INSIDE ? named('oiling cloth') : null;
  const stream = INSIDE ? named('pouring water', room.group.children.find(n => n.name === 'castle page')) : null;
  const pitcher = INSIDE ? named('serving pitcher', room.group.children.find(n => n.name === 'castle page')) : null;
  const fighters = room.group.children.filter(node => node.name === 'castle recruit');
  const boots = fighters.map(f => [named('lead boot', f), named('rear boot', f)]);
  const blades = fighters.map(node => named('practice sword', node));
  const shields = fighters.map(node => named('practice shield', node));
  if (!INSIDE && fighters.length !== 2) throw new Error('Missing one of the recruits');
  const samples = new Map<string, number[]>();
  function record(name: string, n: number) {
    if (!samples.has(name)) samples.set(name, []);
    samples.get(name)!.push(n);
  }
  for (let frame = 0; frame < (INSIDE ? 135 : 225); frame++) {
    run(STEP);
    const tip = pen.localToWorld(new Vec3(0, 0.16, 0));
    record('nib height', tip.y);
    record('nib across', tip.x);
    record('nib depth', tip.z);
    record('spear foot', spear.getWorldPosition(new Vec3()).y - (INSIDE ? UPPER.top : 0));
    if (INSIDE) {
      const polish = polished!.worldToLocal(cloth!.getWorldPosition(new Vec3()));
      record('oil along blade', polish.y);
      record('oil from blade', Math.hypot(polish.x, polish.z));
      const lip = pitcher!.localToWorld(new Vec3(0, 0.13, 0.1));
      record('pitcher lip', lip.y);
      record('pitcher reach', lip.z);
      const rim = pitcher!.localToWorld(new Vec3(0, 0.13, 0.16));
      if (rim.y < lip.y - 0.047) {
        const [x, z] = KEEP_PLACES.tableWest;
        record('pitcher over cup', Math.hypot(rim.x - (x - SERVING_CUP.x), rim.z - (z + SERVING_CUP.z)));
      }
      if (stream!.visible) {
        const flow = stream!.localToWorld(new Vec3(0, 0.5, 0));
        record('stream at lip', flow.distanceTo(rim));
      }
      record('linen corner height', linen!.localToWorld(new Vec3(0.26, 0, 0)).y);
      record('dough height', dough!.localToWorld(new Vec3(0, 0.17, 0)).y);
      if (ladle.visible && !faults.length) faults.push('Cook kneading with a ladle');
    } else {
      for (let k = 0; k < 2; k++) {
        const soles = boots[k].map(ankle => ankle.localToWorld(new Vec3(0, -0.034, 0)));
        record('supporting foot ' + k, Math.min(soles[0].y, soles[1].y));
        record('stepping foot ' + k, Math.max(soles[0].y, soles[1].y));
        const tip = blades[k].localToWorld(new Vec3(0, 0.86, 0));
        const boss = shields[1 - k].localToWorld(new Vec3(0, 0, 0.078));
        record('blade ' + k + ' to boss', tip.distanceTo(boss));
        const local = shields[1 - k].worldToLocal(tip);
        if (Math.hypot(local.x, local.y) < 0.3) record('blade ' + k + ' clearance', local.z);
      }
      const bowl = ladle.localToWorld(new Vec3(0, 0.61, 0));
      record('ladle height', bowl.y);
      record('ladle radius', Math.hypot(bowl.x - PLACES.cauldron[0], bowl.z - PLACES.cauldron[1]));
      const blow = hammer!.getWorldPosition(new Vec3());
      record('hammer height', blow.y);
      if (blow.y < 0.96) record('strike offset', Math.hypot(blow.x - PLACES.anvil[0], blow.z - PLACES.anvil[1]));
      const tongs = jaws!.localToWorld(new Vec3(0, 0.43, 0));
      record('tongs offset', Math.hypot(tongs.x - PLACES.anvil[0], tongs.z - PLACES.anvil[1]));
      record('tongs height', tongs.y);
      const bristles = head!.worldToLocal(brush!.localToWorld(new Vec3(0, 0, 0.06)));
      record('brush across', bristles.x);
      record('brush height', bristles.y);
      record('brush depth', bristles.z);
    }
  }
  function range(name: string, low: number, high: number, travel = 0) {
    const values = samples.get(name) ?? [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    measured.push(name + ' (m) ' + min.toFixed(3) + ' to ' + max.toFixed(3));
    if (!values.length || !(min >= low && max <= high && max - min >= travel)) faults.push('Out of range or still: ' + name);
  }
  range('spear foot', -0.005, 0.005);
  range('nib height', 0.91, 1.04, 0.025);
  range('nib across', INSIDE ? 11.12 : -11.07, INSIDE ? 11.68 : -10.57, 0.08);
  range('nib depth', INSIDE ? 6.4 : -12.29, INSIDE ? 6.8 : -11.91);
  if (page && start) {
    range('oil along blade', 0.1, 0.82, 0.2);
    range('oil from blade', 0, 0.045);
    range('pitcher reach', 3.06, 3.74, 0.07);
    range('pitcher lip', 0.94, 1.41, 0.06);
    range('pitcher over cup', 0, SERVING_CUP.radius);
    range('stream at lip', 0, 0.004);
    range('linen corner height', 0.86, 1.15, 0.23);
    range('dough height', 0.99, 1.04, 0.02);
    // On the landing the upper floor is being revealed, in either direction.
    for (const y of [0, 2.2, UPPER.top, 2.2]) {
      G.player.obj.position.y = y;
      room.update(0, G.time);
      room.cutAway(new Vec3(0, 14, 8), false);
      const upper = named('keep upper floor');
      let fading = false;
      upper.traverse(n => {
        const material = (n as Mesh).material;
        if (!Array.isArray(material) && material?.userData.inLayers && material.opacity > 0 && material.opacity < 1) fading = true;
      });
      if (fading !== (y === 2.2)) faults.push('Incorrect gallery fade at ' + y);
    }
    for (const up of [false, true]) {
      G.player.obj.position.y = up ? UPPER.top : 0;
      room.update(0, G.time);
      room.cutAway(new Vec3(0, 14, 8), false);
      if (named('keep upper floor').visible !== up) faults.push('Wrong floor visible');
    }
  } else {
    const hero = G.player.pos;
    const { x, z } = hero;
    for (const sign of [-1, 1]) for (let k = -8; k <= 8; k++) {
      hero.x = WARD.half + WARD.thick / 2 + 0.13 * k * sign;
      hero.z = POSTERN.z;
      room.cutAway(new Vec3(hero.x - sign * 2, 1.63, hero.z), true);
      if (room.cutNow?.().includes('east')) faults.push('Arch cut in the tunnel');
      room.cutAway(new Vec3(hero.x - sign * 4, 12, hero.z), false);
      if (Math.abs(k) < 6 && !room.cutNow?.().includes('east')) faults.push('Arch hiding the hero from above');
    }
    hero.x = x;
    hero.z = z;
    room.showAll?.();
    for (let k = 0; k < 2; k++) {
      range('supporting foot ' + k, -0.005, 0.006);
      range('stepping foot ' + k, -0.005, 0.08, 0.047);
      range('blade ' + k + ' to boss', 0, 3.6, 1.2);
      range('blade ' + k + ' clearance', 0.015, 2.5);
      const gaps = samples.get('blade ' + k + ' to boss')!;
      const hits = gaps.filter((gap, i) => gap < 0.06 && (!i || gaps[i - 1] >= 0.06));
      if (hits.length !== 2) faults.push('Expected two shield contacts for recruit ' + k + ', got ' + hits.length);
    }
    range('ladle height', 0.49, 0.81);
    range('ladle radius', 0, 0.31, 0.08);
    range('hammer height', 0.91, 1.95, 0.765);
    range('strike offset', 0, 0.14);
    range('tongs offset', 0, 0.1);
    range('tongs height', 0.84, 0.888);
    range('brush across', 0.04, 0.15);
    range('brush height', -0.45, 0.03, 0.07);
    range('brush depth', 0.18, 0.50);
  }
  // Play an entire round, including departures and the walk back. Each copy of a livery
  // is a separate walker, including the guards on the wall and both pages.
  const speakers = INSIDE ? KEEP_FOLK : [...CASTLE_FOLK, ...GARDEN_FOLK];
  const hands = INSIDE ? KEEP_HANDS : CASTLE_HANDS;
  const walkers: { node: Node; round: readonly Stop[]; reached: Set<Stop>; last: Vec3 }[] = [];
  const assigned = new Set<Node>();
  function follow(id: string, round: readonly Stop[], upper: boolean) {
    const parent = upper ? named('keep upper floor') : room.group;
    const node = parent.children.find(child => child.name === 'castle ' + id && !assigned.has(child));
    if (!node) throw new Error('Missing walker ' + id);
    assigned.add(node);
    walkers.push({ node, round, reached: new Set(), last: node.position.clone() });
  }
  for (const { id, round } of speakers) {
    if (!FOLK_THERE.has(id)) faults.push('No talk target for ' + id);
    follow(id, round, false);
  }
  for (const { livery, round, up } of hands) follow(livery, round, INSIDE && !!up);
  G.player.obj.position.y = 0;
  const tasks = new Map([...assigned, ...fighters].map(node => [node, new Set<string>()] as const));
  const contacts = new Set<string>();
  const gestures = new Gestures();
  for (let frame = 0; frame < 145 * 30; frame++) {
    run(STEP);
    if (frame === 240 && page && start && page.position.distanceTo(start) < 0.5) faults.push('Gallery page never set off');
    for (const [node, seen] of tasks) {
      const name = node.userData.task;
      if (name) {
        seen.add(name);
        gestures.sample(node, name);
      }
    }
    if (frame < 660) for (const [k, blade] of blades.entries()) {
      const tip = blade.localToWorld(new Vec3(0, 0.86, 0));
      const boss = shields[1 - k].localToWorld(new Vec3(0, 0, 0.078));
      if (tip.distanceTo(boss) < 0.06) contacts.add(fighters[k].userData.task);
      const local = shields[1 - k].worldToLocal(tip);
      if (Math.hypot(local.x, local.y) < 0.3 && local.z < 0.015) throw new Error('Sword through shield at ' + G.time);
    }
    for (const { node, round, reached, last } of walkers) {
      const p = node.position;
      if (!(last.distanceTo(p) <= 0.04)) throw new Error(node.name + ' jumped or lost its position at ' + G.time);
      last.copy(p);
      for (const stop of round) {
        if (Math.hypot(stop.at[0] - p.x, stop.at[1] - p.z) < 0.075) reached.add(stop);
      }
    }
    if (frame % 30 === 0) {
      room.group.updateMatrixWorld(true);
      for (const { node } of walkers) node.traverse(part => {
        if (!part.matrixWorld.elements.every(Number.isFinite)) throw new Error('Invalid pose in ' + node.name + ' at ' + G.time);
      });
    }
  }
  for (const { node, round, reached } of walkers) {
    if (reached.size < round.length) faults.push(node.name + ' visited ' + reached.size + ' of ' + round.length + ' stops');
  }
  gestures.check(faults, measured);
  const unique = new Set<string>();
  for (const [node, seen] of tasks) {
    if (seen.size !== 10) faults.push(node.name + ' performed ' + seen.size + ' tasks: ' + [...seen].join(', '));
    for (const task of seen) {
      if (unique.has(task)) faults.push('Repeated task ' + task);
      unique.add(task);
    }
  }
  if (!INSIDE && contacts.size !== 10) faults.push('Only ' + contacts.size + ' distinct strikes reached a shield');
  measured.push(tasks.size + ' people, ' + unique.size + ' tasks over 145 s, ' + contacts.size + ' sparring contacts');
  // Cross real shifts in a single visit. A hidden body must also lose its interaction.
  const guards: Node[] = [];
  room.group.traverse((node) => {
    if (node.name === 'castle guard') guards.push(node);
  });
  for (const hour of [18.25, 18.75, 0, 4, 11]) {
    holdHour(hour);
    for (let step = 0; step < 330; step++) {
      G.time += 0.25;
      room.update(0.25, G.time);
    }
    const watch = guards.filter((node) => node.visible).length;
    const expected = hour === 11 ? guards.length : hour === 4 ? (INSIDE ? 1 : 2) : (INSIDE ? 2 : 3);
    if (watch !== expected) faults.push('Wrong watch at ' + hour);
    if (fighters.some(node => node.visible !== (hour === 11 || hour === 18.25))) faults.push('Drilling at ' + hour);
    for (const { id } of speakers) {
      const present = named('castle ' + id).visible;
      if (present !== (hour >= 11) || present !== FOLK_THERE.has(id)) faults.push(id + ' at ' + hour);
    }
    measured.push(`Hour ${hour}, ${watch} on watch, ${FOLK_THERE.size} awake to talk`);
  }
  return { measured, faults };
}

Object.assign(window, { castleStudio: { motion, picture, frame, ready, counts, check, room: () => room, G } });
