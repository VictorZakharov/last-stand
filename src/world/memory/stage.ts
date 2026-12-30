// The stage of Odo's memory: the old village (village.ts) and its people (people.ts, cast.ts), staged shot by shot
// (data/hornFilm.ts) from the film's own time, so any moment of it can be held and looked at. Its lights are the place's
// ten, carried to whatever burns nearest what's filmed; its smoke, dust and sparks the game's particles.
import { boundsOf, Box3, Mesh, Node, PointLight, UnlitMaterial, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { limestone, steel, pbrMaterialMaps, wood as woodMaps } from '../../core/textures';
import { LitMaterial, Vec2 } from '../../engine/api/index.ts';
import { HORN_SHOTS, SHOT_STARTS, type HornLook, type HornShot } from '../../data/hornFilm';
import { burst, col, particles, smokePuff } from '../../fx/particles';
import { clamp, lerp, mulberry } from '../../util';
import type { BiomeLook } from '../props';
import { keepApart } from '../rooms';
import { staticShadow } from '../propKit';
import { VILLAGE_ENV } from '../villageLook';
import { SKY_LIGHT_FAR } from '../skyClock';
import { buildHourSky } from '../villageSky';
import { Actor, flicker, type Tool } from './cast';
import { buildHorn } from './horn';
import { bigMoon } from './dressing';
import { alongGrain, grained, hewn } from './gather';
import { DOORS, oldVillageSteps, type OldVillage } from './village';
import { readyRemembered, REMEMBERED, rememberedSteps, type RememberedId } from './people';

export interface MemoryStage {
  look: BiomeLook;
  update(dt: number, t: number): void;
  /** the stage as it stands at `at` s of shot `shot`, `dt` s on; `cut`, the first frame of it. `calm`: less motion asked for */
  show(shot: number, at: number, dt: number, cut: boolean, calm: boolean): void;
  showAll(): void;
  /** its people and the horn in the mud (a harness) */
  cast: { boy: Actor; father: Actor; captain: Actor; tollmen: Actor[]; farmers: Actor[]; muddy: Node };
}

const smooth = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/** Each look: its hour for the sky, its air, its sky light and its one light far off (the moon, the burning, the sun). */
interface Light { hour: number; fog: number; far: number; sky: number; ground: number; fill: number; light: number; strength: number; from: [number, number, number]; env: number; adapt: number }
const LIGHTS: Record<HornLook, Light> = {
  night: { hour: 0, fog: 0x17223c, far: 95, sky: 0x6f86c4, ground: 0x161c1c, fill: 2.1, light: 0xaec6ff, strength: 4.2, from: [-26, 32, -24], env: 0.26, adapt: 1 },
  fire: { hour: 0, fog: 0x2b1c1e, far: 80, sky: 0x8484a8, ground: 0x3a261a, fill: 1.9, light: 0xffba88, strength: 2.9, from: [18, 17, -36], env: 0.2, adapt: 1 },
  moon: { hour: 0, fog: 0x1a2744, far: 110, sky: 0x7f98d8, ground: 0x161c22, fill: 1.7, light: 0xc4d6ff, strength: 4.8, from: [2.6, 21, -38], env: 0.28, adapt: 1 },
  dawn: { hour: 6.2, fog: 0xd9a58c, far: 120, sky: 0xe6c8bc, ground: 0x94806c, fill: 8.5, light: 0xffc9a2, strength: 7, from: [26, 32, -20], env: 1, adapt: 4 },
};

/** who stands on the stage, how many of each and what's in their hands */
const TOLLMEN: readonly (readonly [RememberedId, Tool])[] = Array.from({ length: 16 }, (_, n) =>
  [n % 3 === 1 ? 'tollmanGrey' : 'tollman', (['torch', 'axe', 'torch', 'sword'] as const)[n % 4]] as const);
const FARMERS: readonly (readonly [RememberedId, Tool])[] = [
  ['smith', 'hammer'], ['ploughman', 'fork'], ['goodwife', 'pan'], ['carter', 'axe'], ['shepherd', 'lantern'],
  ['ploughman', 'torch'], ['smith', 'fork'], ['carter', 'hammer'], ['goodwife', 'lantern'], ['shepherd', 'fork'],
];

/** the torches seen in the wood, too far off for the men who hold them */
const FAR_TORCHES = 44;

export function* memorySteps(group: Node): Generator<void | PromiseLike<unknown>, MemoryStage, undefined> {
  yield readyRemembered(Object.keys(REMEMBERED) as RememberedId[]);
  const village = yield* oldVillageSteps(group);
  yield;
  const actor = function* (id: RememberedId, tool: Tool | null, n: number, horn = false): Generator<void | PromiseLike<unknown>, Actor, undefined> {
    const body = yield* rememberedSteps(id, n);
    group.add(body.root);
    return new Actor(body, tool, horn, n);
  };
  const boy = yield* actor('boy', null, 0, true);
  const father = yield* actor('father', null, 1, true);
  const captain = yield* actor('captain', 'sword', 2);
  const tollmen: Actor[] = [], farmers: Actor[] = [];
  for (const [n, [id, tool]] of TOLLMEN.entries()) tollmen.push(yield* actor(id, tool, n));
  for (const [n, [id, tool]] of FARMERS.entries()) farmers.push(yield* actor(id, tool, n));
  yield;
  const props = stageProps(group);
  const everyone = [boy, father, captain, ...tollmen, ...farmers];
  const flames = everyone.map((a) => a.flame);

  // --- the place's ten lights, two of them casting: carried to what burns ---
  const lamps = Array.from({ length: 10 }, (_, k) => {
    const lamp = new PointLight(0xff9440, 0, 13, 1.7);
    lamp.name = `memory light ${k}`;
    if (k < 2) staticShadow(lamp);
    group.add(lamp);
    return lamp;
  });

  // --- the sky ---
  const sky = buildHourSky();
  group.add(sky.mesh);
  const moon = bigMoon();
  group.add(moon.node);
  keepApart(moon.node, true);
  const look: BiomeLook = {
    background: 0, fog: { color: 0, near: 14, far: 95 }, hemi: { sky: 0, ground: 0, intensity: 0 }, moon: { color: 0, intensity: 0, pos: [0, 30, 0] },
    env: VILLAGE_ENV, envIntensity: 0.25, adapt: 1, eyes: 1,
  };
  function lit(name: HornLook): void {
    const l = LIGHTS[name];
    look.background = look.fog.color = l.fog;
    look.fog.far = l.far;
    look.hemi = { sky: l.sky, ground: l.ground, intensity: l.fill };
    // (the sky divides it by this: put any further, its disc filled a third of the sky, white and blank)
    const far = SKY_LIGHT_FAR / Math.hypot(...l.from);
    moon.place(new Vec3(...l.from).normalize(), name !== 'dawn');
    look.moon = { color: l.light, intensity: l.strength, pos: [l.from[0] * far, l.from[1] * far, l.from[2] * far] };
    look.envIntensity = l.env;
    look.adapt = l.adapt;
    sky.set(l.hour, look);
  }
  lit('night');

  const _at = new Vec3();
  /** The lamps put to the flames nearest `eye`, and to the lit windows after them. */
  function carryLamps(eye: Vec3, windows: readonly number[], t: number): void {
    const burning = everyone.filter((a) => a.flame?.visible && a.root.visible).map((a) => {
      a.flame!.updateWorldMatrix(true, false);
      // (a lantern hangs by its bearer's skirts: its light a little out from them, and soft)
      const at = a.flame!.getWorldPosition(new Vec3()), hung = (a.flame!.userData.size as number) < 1, { y } = a.root.rotation, out = hung ? 0.5 : 0.12;
      at.x += Math.sin(y) * out;
      at.z += Math.cos(y) * out;
      at.y += 0.2;
      return { at, strength: hung ? 5 : 12, tone: 0xff8f3a };
    });
    for (const k of windows) {
      const d = DOORS[k];
      if (d) burning.push({ at: new Vec3(d.x + Math.sin(d.facing) * 0.9, 1.3, d.z + Math.cos(d.facing) * 0.9), strength: 13, tone: 0xffb060 });
    }
    burning.sort((a, b) => a.at.distanceToSquared(eye) - b.at.distanceToSquared(eye));
    lamps.forEach((lamp, k) => {
      const b = burning[k];
      lamp.intensity = b ? b.strength * (1 + 0.09 * Math.sin(t * 5.3 + k * 2.1) + 0.05 * Math.sin(t * 8.1 + k)) : 0;
      if (!b) return;
      lamp.position.copy(b.at);
      lamp.color.setHex(b.tone);
    });
  }

  const eye = new Vec3();
  let owed = 0;
  const kit: Kit = { boy, father, captain, tollmen, farmers, village, props };
  return {
    look, cast: { boy, father, captain, tollmen, farmers, muddy: props.muddy },
    update(dt, t) { sky.update(dt, t); },
    show(shot, at, dt, cut, calm) {
      const s = HORN_SHOTS[shot], t = SHOT_STARTS[shot] + at, u = at / s.for;
      if (cut) {
        lit(s.look);
        everyone.forEach((a) => { a.hide(); a.cut(); });
        props.clear();
        village.gate(true);
        village.fall(shot >= 3 ? 1 : 0);
        village.wood.visible = !['cart', 'windows', 'line'].includes(s.id);
        for (let k = 0; k <= DOORS.length; k++) village.light(k, 0);
        owed = 0;
      }
      for (const a of everyone) if (a.flame) a.flame.visible = s.look !== 'dawn';
      const lights = STAGED[s.id](kit, { u, at, t, dt, cut, calm });
      flicker([...flames, ...props.far], t);
      eye.set(...s.from).lerp(_at.set(...s.to), smooth(0, 1, u));
      carryLamps(eye, lights, t);
      // (sparks off the torches near by, a few a second)
      if (!calm && s.look === 'fire') {
        // (and the smoke of what burns beyond the wall, lying low over the way)
        if (Math.random() < dt * 2) smokePuff({ x: -9 + Math.random() * 15, y: 0.25 + Math.random() * 0.6, z: -4 + Math.random() * 4 },
          { count: 1, color: 0x4a3f3c, alpha: 0.13, size: 1.4, sizeEnd: 4.2, life: 4.5, rise: 0.22 });
        owed += dt * 26;
        for (; owed >= 1; owed--) {
          const a = everyone[Math.floor(Math.random() * everyone.length)];
          if (!a.flame || !a.root.visible) continue;
          a.flame.getWorldPosition(_at);
          particles.glow.spawn({ x: _at.x, y: _at.y + 0.25, z: _at.z, vx: (Math.random() - 0.5) * 0.7, vy: 0.9 + Math.random(), vz: (Math.random() - 0.5) * 0.7,
            life: 0.7 + Math.random() * 0.9, size: 0.02 + Math.random() * 0.02, sizeEnd: 0.004, color: col(0xffa040, 3), colorEnd: col(0xff4a10, 0), gravity: 0, drag: 0.6 });
        }
      }
    },
    showAll() { everyone.forEach((a) => { a.root.visible = true; }); props.all(); village.gate(true); village.wood.visible = true; },
  };
}

interface Props {
  cart: Node; fallen: Node; muddy: Node; far: Node[]; rubble: Node;
  clear(): void; all(): void;
}
/** What's stood on the stage for a shot or two: the cart he hides under, the horn in the mud, the wardens' helmets, the
 *  torches in the wood. */
function stageProps(group: Node): Props {
  const grain = pbrMaterialMaps(woodMaps(), 1, 1), wood = new LitMaterial({ ...grain, color: 0x7d6148, roughness: 0.9 }), dark = new LitMaterial({ ...grain, color: 0x4a392c, roughness: 0.9 });
  const plate = new LitMaterial({ ...pbrMaterialMaps(steel(), 1, 0.5), color: 0x9aa0a8, metalness: 0.75, roughness: 0.4 });
  const tyre = new LitMaterial({ ...pbrMaterialMaps(steel(), 1, 0.7), color: 0x4a4340, metalness: 0.5, roughness: 0.6 });
  const stone = new LitMaterial({ ...pbrMaterialMaps(limestone(3), 1, 1.7), color: 0xffffff, vertexColors: true, roughness: 0.95 });
  const part = (): Node => { const n = new Node(); group.add(n); return n; };
  const add = (to: Node, g: ReturnType<typeof shapes.box>, m: LitMaterial | UnlitMaterial, x: number, y: number, z: number, turn: [number, number, number] = [0, 0, 0]): Mesh => {
    const mesh = new Mesh(m === wood || m === dark ? alongGrain(g.index ? g.toNonIndexed() : g) : g, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const cart = part();
  cart.position.set(-4.4, 0, 8);
  for (let k = 0; k < 6; k++) add(cart, shapes.roundedBox(2.9, 0.07, 0.24, 1, 0.015), k % 2 ? wood : dark, 0, 1.12, -0.63 + k * 0.252);
  for (const z of [-0.78, 0.78]) { add(cart, shapes.roundedBox(3, 0.3, 0.06, 1, 0.015), wood, 0, 1.3, z); add(cart, shapes.roundedBox(3.1, 0.1, 0.1, 1, 0.02), dark, 0, 1.05, z * 0.6); }
  for (const x of [-1.05, 1.05]) {
    add(cart, shapes.cylinder(0.05, 0.05, 1.9, 8), dark, x, 0.62, 0, [Math.PI / 2, 0, 0]);
    for (const z of [-0.88, 0.88]) {
      add(cart, shapes.torus(0.57, 0.05, 8, 32), tyre, x, 0.62, z);
      add(cart, shapes.cylinder(0.1, 0.1, 0.16, 12), wood, x, 0.62, z, [Math.PI / 2, 0, 0]);
      for (let k = 0; k < 5; k++) add(cart, shapes.roundedBox(1.1, 0.055, 0.045, 1, 0.01), wood, x, 0.62, z, [0, 0, k * Math.PI / 5 + 0.2]);
    }
  }
  const muddy = buildHorn(true, false);
  muddy.scale.setScalar(1.15);
  muddy.position.set(-3.85, 0.085, 7.05);
  muddy.rotation.set(-Math.PI / 2 + 0.24, 0, 0.5);
  group.add(muddy);
  // (lying in the mud, a little sunk: it hung a hand over its own shadow)
  muddy.updateMatrixWorld(true);
  muddy.position.y -= boundsOf(muddy, new Box3(), true).min.y + 0.012;
  // (the stones he climbs up on to blow it)
  const rubble = part();
  for (const [x, y, z, w, h, d, turn] of [[-4.6, 0, 2.6, 1.5, 0.7, 1.2, 0.25], [-5.35, 0, 2.05, 1.3, 0.48, 1, -0.35], [-3.8, 0, 2.2, 1, 0.42, 0.9, 0.6], [-4.7, 0, 3.4, 0.8, 0.3, 0.6, 0.9]] as const)
    add(rubble, grained(hewn(w, h, d, 0x8a8a90, Math.round(w * 90), 0.09)), stone, x, y, z, [0, turn, 0]);
  const fallen = part();
  for (const [n, x] of [-6, -5.1, -4.2].entries()) {
    add(fallen, grained(hewn(0.6, 1, 0.3, 0x96949a, n + 90, 0.07)), stone, x, -0.04, 4.1, [0.03, 0.06 * (n - 1), 0.05 * (n - 1)]);
    const helm = shapes.lathe([[0.182, -0.008], [0.178, 0], [0.14, 0.012], [0.133, 0.06], [0.11, 0.115], [0.06, 0.15], [0, 0.162]].map(([r, y]) => new Vec2(r, y)), 28);
    add(fallen, helm, plate, x, 0.965, 4.1, [0, 0, 0.05 * (n - 1)]);
  }
  const rng = mulberry(5), far: Node[] = [];
  const glow = new UnlitMaterial({ color: 0xffa040 });
  glow.color.multiplyScalar(3);
  const drop = shapes.sphere(0.11, 8, 6).scale(1, 2, 1);
  for (let n = 0; n < FAR_TORCHES; n++) {
    const node = part();
    node.add(new Mesh(drop, glow));
    node.userData.size = 1;
    node.userData.home = [(rng() - 0.5) * 36, 1.7 + rng() * 0.4, -24 - rng() * 13];
    far.push(node);
  }
  const parts = [cart, muddy, rubble, fallen, ...far];
  // (each shown for its own shots: merged with what stands still, the cart stood in every one)
  for (const p of parts) keepApart(p, true);
  const props: Props = {
    cart, muddy, rubble, fallen, far,
    clear() { for (const p of parts) p.visible = false; },
    all() { for (const p of parts) p.visible = true; },
  };
  props.clear();
  return props;
}

interface Kit { boy: Actor; father: Actor; captain: Actor; tollmen: Actor[]; farmers: Actor[]; village: OldVillage; props: Props }
/** a moment of a shot: its share, its seconds, the film's, the frame's */
interface Now { u: number; at: number; t: number; dt: number; cut: boolean; calm: boolean }

const AHEAD = Math.PI, HOME = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2;
/** a torch or a tool raised in the hand, and one swung */
const RAISED = [0.32, -0.3, 1.52] as const, CARRIED = [0.3, -0.32, 1.12] as const;
const run = (t: number, n: number, rate = 8): number => t * rate + n * 1.9;

/** Each shot's staging; it says which houses' lights are lit. */
const STAGED: Record<HornShot['id'], (k: Kit, now: Now) => readonly number[]> = {
  father({ boy, father, village }, { u, dt, t }) {
    const lit = [0, 2, 5, 7];
    for (const k of lit) village.light(k, 1);
    // (the horn in his hands, held out for the boy to see; the boy looks at it, up at him, then out at the wood)
    const tells = smooth(0.12, 0.4, u);
    father.act({ x: -4.6, z: 1.2, up: 2.5, facing: AHEAD - 0.5, horn: 0.12, nod: 0.16 * tells * (u < 0.6 ? 1 : 0.3),
      look: u < 0.6 ? new Vec3(-3.75, 3.6, 0.72) : new Vec3(-3.2, 3, -20) }, dt, t);
    boy.act({ x: -3.75, z: 0.74, up: 2.5, facing: AHEAD + 0.2, left: [0.42, 0.16, 1.06], right: [0.42, -0.16, 1.06],
      look: u < 0.55 ? new Vec3(-4.6, 4.25, 1.2) : new Vec3(-3, 2, -20) }, dt, t);
    return lit;
  },
  torches({ boy, father, village, props }, { u, dt, t }) {
    village.light(0, 1);
    // (one, then a few, then all the wood)
    const n = Math.floor(1 + (FAR_TORCHES - 1) * smooth(0.22, 0.85, u));
    props.far.forEach((torch, k) => {
      torch.visible = k < n;
      const [x, y, z] = torch.userData.home as [number, number, number];
      torch.position.set(x + 0.2 * Math.sin(t * 1.7 + k), y + 0.09 * Math.abs(Math.sin(t * 4 + k)), z + 4.5 * u);
    });
    father.act({ x: -3.95, z: 0.75, up: 2.5, facing: AHEAD, right: [0.4, -0.2, 1.1], left: [0.4, 0.24, 1.1], lean: 0.1 * smooth(0.3, 0.6, u) }, dt, t);
    boy.act({ x: -3.05, z: 0.8, up: 2.5, facing: AHEAD, left: [0.4, 0.16, 1.05], right: [0.4, -0.16, 1.05], lean: -0.1 * smooth(0.55, 0.8, u) }, dt, t);
    return [0];
  },
  breach({ boy, tollmen, village }, { u, at, dt, t, cut, calm }) {
    const down = smooth(0.12, 0.62, u);
    village.fall(down);
    if (!cut && !calm && down > 0.05 && down < 0.95 && Math.floor(at * 14) !== Math.floor((at - dt) * 14)) {
      smokePuff({ x: -7.5 + Math.random() * 5, y: 0.5 + Math.random() * 1.6, z: 0.8 + Math.random() * 1.4 }, { count: 3, color: 0x6b5c52, alpha: 0.34, size: 1, sizeEnd: 3.4, life: 1.9, rise: 0.5 });
      burst({ x: -5.4, y: 1, z: 0.7 }, { count: 4, color: 0xffa050, intensity: 2, speed: 3, up: 2, life: 0.7, size: 0.05 });
    }
    tollmen.slice(0, 11).forEach((man, n) => {
      const z = -5.6 - (n % 3) * 1.1 + 8.6 * smooth(0.18, 1.05, u), over = 0.72 * Math.max(0, 1 - Math.abs(z - 1.1) / 2.1);
      man.act({ x: -7.9 + n * 0.66, z, up: over, facing: HOME + 0.12 * Math.sin(n * 2), stride: run(t, n), lean: 0.24, right: RAISED }, dt, t);
    });
    boy.act({ x: -4.4, z: 7.2 + 0.7 * u, facing: AHEAD - 0.3, lean: -0.16, left: [0.34, 0.2, 1.42], right: [0.34, -0.24, 1.34], sink: 0.08 }, dt, t);
    return [];
  },
  cart({ boy, tollmen, props }, { u, dt, t }) {
    props.cart.visible = true;
    boy.act({ x: -4.35, z: 7.95, facing: AHEAD - 0.45, sink: 0.42, lean: 0.42, nod: 0.06, left: [0.26, 0.05, 1.3], right: [0.27, -0.04, 1.24], look: new Vec3(-4.4 + 5 * (u - 0.5), 1.1, 4.5) }, dt, t);
    tollmen.slice(0, 5).forEach((man, n) => {
      man.act({ x: -11.5 + n * 2.7 + 6.4 * u, z: 5.5 + 0.55 * (n % 2), facing: EAST, stride: run(t, n), lean: 0.2, right: RAISED }, dt, t);
    });
    return [];
  },
  mud({ boy, captain, tollmen, props }, { u, dt, t }) {
    props.muddy.visible = true;
    const reaches = smooth(0.25, 0.95, u);
    boy.act({ x: -3.95, z: 8.15, facing: AHEAD - 0.1, sink: 0.42, lean: 0.5 + 0.18 * reaches, nod: -0.25,
      left: [0.34, 0.2, 0.72], right: [0.4 + 0.3 * reaches, -0.06, 0.74 - 0.2 * reaches], look: new Vec3(-2.8, 1.6, 5) }, dt, t);
    captain.act({ x: -2.75, z: 5.1 + 0.75 * u, facing: HOME - 0.3, stride: t * 2.6, pace: 0.42, right: [0.26, -0.42, 0.95 + 0.4 * reaches],
      aim: [0.55 - 0.7 * reaches, -0.25, 0.8], look: new Vec3(-3.9, 0.6, 8) }, dt, t);
    tollmen.slice(0, 6).forEach((man, n) => {
      man.act({ x: -7.4 + n * 2.1, z: 2.3 - (n % 2) * 0.8, facing: HOME, right: RAISED, left: [0.1, 0.3, 0.95], up: 0.12 }, dt, t);
    });
    return [];
  },
  blows({ boy, props }, { u, dt, t }) {
    props.rubble.visible = true;
    const up = smooth(0.04, 0.34, u), breath = smooth(0.34, 0.44, u);
    boy.act({ x: -4.6, z: 2.6, up: 0.71, facing: AHEAD + 0.42, horn: up, lean: -0.1 * up - 0.08 * breath, nod: -0.16 * breath }, dt, t);
    return [];
  },
  windows({ boy, farmers, village, props }, { u, dt, t }) {
    props.rubble.visible = true;
    const lit: number[] = [];
    // (one, and then door after door up the way, the Hall's round window last)
    for (let k = 0; k <= DOORS.length; k++) {
      const on = smooth(0, 0.05, u - (k === DOORS.length ? 0.86 : 0.1 + 0.07 * k));
      village.light(k, on);
      if (on > 0.5 && k < DOORS.length) lit.push(k);
    }
    boy.act({ x: -4.6, z: 2.6, up: 0.71, facing: HOME, horn: 1, lean: -0.14, nod: -0.12 }, dt, t);
    farmers.forEach((man, n) => {
      const door = DOORS[n % 6], out = (u - 0.18 - (n % 6) * 0.07 - (n > 5 ? 0.14 : 0)) * 5.4;
      if (out <= 0) { man.hide(); man.cut(); return; }
      const sx = Math.sin(door.facing), cz = Math.cos(door.facing);
      // (out of the door, then down the way toward the wall)
      const turn = smooth(1.6, 3.2, out), x = door.x + sx * Math.min(out, 3), z = door.z + cz * Math.min(out, 3) - Math.max(0, out - 2.2) * 1.1;
      man.act({ x, z, facing: lerp(door.facing, door.facing > 0 ? AHEAD : -AHEAD, turn), stride: run(t, n), pace: 0.85, right: CARRIED, left: [0.2, 0.3, 1.05] }, dt, t);
    });
    return lit;
  },
  line({ boy, farmers, village }, { u, dt, t }) {
    for (let k = 0; k <= DOORS.length; k++) village.light(k, 1);
    farmers.forEach((man, n) => {
      const row = n > 5 ? 1 : 0, along = n % 6;
      // (each lifts what's in their hands as the camera comes by)
      const lifts = smooth(0.12 + along * 0.11, 0.3 + along * 0.11, u);
      man.act({ x: -5.2 + along * 1.12 + row * 0.55, z: 8.5 + row * 1.15 + 0.2 * Math.sin(n * 2), facing: AHEAD + 0.09 * Math.sin(n * 5),
        right: [0.34, -0.3, lerp(1.0, 1.36, lifts)], left: [0.22, 0.24, lerp(0.95, 1.12, lifts)], aim: [0.4 * lifts, 0.15, 1], lean: 0.07 * lifts }, dt, t);
    });
    boy.act({ x: 0.85, z: 7.7, facing: AHEAD - 0.1, horn: 0, look: new Vec3(0, 1.7, -4) }, dt, t);
    return DOORS.map((_, k) => k);
  },
  charge({ farmers, tollmen, village }, { u, dt, t }) {
    for (let k = 0; k <= DOORS.length; k++) village.light(k, 1);
    const meet = smooth(0, 0.5, u), breaks = smooth(0.42, 0.95, u);
    farmers.forEach((man, n) => {
      const swing = Math.sin(t * 6.5 + n * 1.7), near = meet * (1 - 0.4 * breaks);
      man.act({ x: -7 + 4.1 * meet + 5.2 * breaks - Math.floor(n / 4) * 1.25, z: 7.5 + (n % 4) * 0.98, facing: EAST, stride: run(t, n), lean: 0.26,
        right: [0.36 + 0.14 * swing * near, -0.28, 1.36 + 0.22 * swing * near], aim: [0.7 + 0.7 * swing * near, 0, 0.8], left: [0.28, 0.25, 1.15] }, dt, t);
    });
    tollmen.slice(0, 14).forEach((man, n) => {
      const flees = breaks > 0.1 + 0.05 * (n % 4);
      man.act({ x: 1.7 - 3 * meet + 9.4 * breaks + Math.floor(n / 4) * 1.15, z: 7.4 + (n % 4) * 1, facing: flees ? EAST - 0.1 : WEST, stride: run(t, n, 8.6),
        lean: flees ? 0.34 : 0.12, right: flees ? CARRIED : RAISED }, dt, t);
    });
    return DOORS.map((_, k) => k);
  },
  dawn({ boy, farmers, village, props }, { u, dt, t }) {
    props.fallen.visible = true;
    for (const k of [0, 3]) village.light(k, 0.25);
    boy.act({ x: -5.1, z: 5.4, facing: AHEAD, horn: 0, nod: 0.3 * smooth(0.05, 0.4, u) + 0.1 }, dt, t);
    farmers.forEach((man, n) => {
      man.act({ x: -8.4 + n * 0.82, z: 7.3 + (n % 3) * 0.75, facing: AHEAD - 0.12 * (n / 5 - 1), nod: 0.32, left: [0.2, 0.05, 0.98], right: [0.2, -0.05, 0.96],
        aim: [0.1, 0, -1] }, dt, t);
    });
    return [];
  },
};
