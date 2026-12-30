// The blacksmith's forge, on the village's north-east side by the road to the crypt, where a shut house stood: its
// building (world/forge.ts), its tools (world/forgeTools.ts), its fire and light, what a body meets of it, and its smith
// at work (game/smith.ts, built behind the lobby). data/forge.ts lays it out. A thing to see and hear, no shop.
import { LitMaterial, Mesh, Node, PointLight, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import {
  ANVIL, BELLOWS, BENCH, COAL, FORGE, FRAME, GRINDSTONE, HEARTH, LANTERNS, QUENCH, STOCK, SWORD_RACK,
} from '../../data/forge';
import { COMES_LATER } from '../../data/forgeSolids';
import { TRESTLES } from '../../data/swordPickup';
import { seeThrough } from '../../core/seeThrough';
import type { Obstacle } from '../../types';
import { damp } from '../../util';
import { buildFire, firesMoved, type FireSpec } from '../fire';
import { hearthSoot, layFloor, layHearth, layStack, layWalls, raiseFrame, raiseRoof, roofAt, slateRoof } from '../forge';
import { Batch, forgeMats, type ForgeMats } from '../forgeKit';
import { buildTools, type ForgeParts } from '../forgeTools';
import { rasterizeSubtree } from '../meadowSolids';
import type { PlaceKit } from '../placeKit';
import { byTrestles, layTrestles } from '../trestles';
import { VILLAGE_MEADOW_HALF } from '../villageMaskData';

/** The fire's light over what's round it: its colour, how far it reaches (m), how soft it is close to (m squared, in its
 *  decay, as the campfire's), and its strength by night and by day. It takes the place of one of the stair lamps' unlit
 *  lights (world/village.ts `buildLamp`). It hangs before the hearth's mouth: no light here is cut by what's before it,
 *  and from inside, the hearth's own face was all it lit. */
const LIGHT = { colour: 0xff8c40, reach: 14, soft: 9, night: 200, day: 55, at: [HEARTH.x + 0.25, 1.75, HEARTH.front + 0.5] } as const;
/** the flames: how high they stand (m), how bright they burn at rest and at the bellows' breath */
const FLAMES = { high: 1.0, rest: 1.15, blown: 1.0 };

/** The forge as it was built, for its smith to come to work in (game/smith.ts): its root, its materials, what moves of it,
 *  its fire, what a body meets round it, and his own work each frame once he's there. */
export interface Forge {
  root: Node; mats: ForgeMats; parts: ForgeParts; fire: ForgeFire; obstacles: Obstacle[]; step: ((dt: number) => void) | null;
}
export const forge: { built: Forge | null } = { built: null };

/** The forge's fire: burning, fanned by the bellows (`fan`) and by a shovel of coal, its light told the hour. */
export class ForgeFire {
  readonly light = new PointLight(LIGHT.colour, 0, LIGHT.reach, 2 + LIGHT.soft);
  private readonly spec: FireSpec;
  private readonly flames: Mesh | undefined;
  private blown = 0;
  private wanted = 0;
  private by: number = LIGHT.night;

  constructor(root: Node, kit: PlaceKit) {
    const { fire } = HEARTH;
    this.light.position.set(...LIGHT.at);
    root.add(this.light);
    this.spec = {
      at: new Vec3(fire.x, fire.y, fire.z), radius: fire.r, height: FLAMES.high, dish: 0.02, light: this.light, intensity: LIGHT.night,
      smoke: 0, smokeColour: 0x8a8580, embers: 5, glow: FLAMES.rest, clearance: 1.2,
    };
    kit.updaters.push((dt) => {
      this.blown = damp(this.blown, this.wanted, this.wanted > this.blown ? 9 : 2.2, dt);
      this.wanted = 0;
      this.spec.intensity = this.by * (1 + 0.55 * this.blown);
      const uniforms = this.flames?.userData.flames as { uGlow: { value: number } } | undefined;
      if (uniforms) uniforms.uGlow.value = FLAMES.rest + FLAMES.blown * this.blown;
    });
    buildFire(root, this.spec, kit.updaters);
    // (a fire reads the world: told where it stands in the village, its frame turned and moved)
    firesMoved(root, root.matrixWorld);
    this.flames = root.getObjectByName('flames') as Mesh | undefined;
    kit.hours.push((day) => { this.by = LIGHT.day + (LIGHT.night - LIGHT.day) * (1 - day); });
  }

  /** Fanned for this frame, `share` hard (0 to 1; past it as coal goes on). */
  fan(share: number): void { this.wanted = Math.max(this.wanted, share); }
}

/** What a body and an arrow meet of it: plain blocks over its walls, its hearth and what stands in it, circles round what
 *  is round, its roof only what's flown into. */
function solids(root: Node, { wall, M, obstacles }: PlaceKit): void {
  const box = (w: number, h: number, d: number, x: number, z: number, stone: boolean, turn = 0, y0 = 0): void => {
    const block = new Mesh(shapes.box(w, h, d), M.freeTimber);
    block.position.set(x, y0 + h / 2, z);
    block.rotation.y = turn;
    root.add(block);
    wall.add(block, stone, 'wall', true);
    root.remove(block);
  };
  const round = (x: number, z: number, r: number, h: number): void => {
    const at = root.localToWorld(new Vec3(x, 0, z));
    obstacles.push({ x: at.x, z: at.z, r, h });
  };
  const { postX, back, front, post, beam } = FRAME, half = HEARTH.half;
  box(postX * 2 + 0.3, beam, 0.34, 0, back, true);
  box(0.36, 1.28, -0.5 - back, -postX, (back - 0.5) / 2, true);
  box(half * 2, 3.3, HEARTH.front - HEARTH.back, HEARTH.x, (HEARTH.front + HEARTH.back) / 2, true);
  for (const s of [-1, 1]) round(s * postX, front, post * 0.95, beam);
  round(ANVIL.x, ANVIL.z, 0.36, 0.5);
  box(0.78, ANVIL.top - 0.5, 0.16, ANVIL.x, ANVIL.z, true, 0, 0.5);
  round(QUENCH.x, QUENCH.z, QUENCH.r + 0.04, QUENCH.high);
  box(BENCH.deep, BENCH.high, BENCH.long, BENCH.x, BENCH.z, false);
  box(0.6, 1, 0.86, GRINDSTONE.x, GRINDSTONE.z, true);
  box(COAL.half[0] * 2, COAL.high, COAL.half[1] * 2, COAL.x, COAL.z, false);
  box(1.0, 1.1, 0.8, BELLOWS.x, BELLOWS.z, false);
  box(STOCK.half * 2, 0.8, STOCK.half * 2, STOCK.x, STOCK.z, false);
  box(SWORD_RACK.half * 2 + 0.2, SWORD_RACK.rail + 0.2, 0.24, SWORD_RACK.x, SWORD_RACK.z, false, SWORD_RACK.facing);
  const [cx, cz] = byTrestles(0, 0);
  box(0.72, 0.92, 1.12, cx, cz, false, TRESTLES.yaw - FORGE.facing);
  // the roof's two slopes, and the stack over them
  const { ridge, ridgeZ, eave, eaveFront, eaveBack } = FRAME;
  for (const z of [eaveFront, eaveBack]) {
    const slab = new Mesh(shapes.box(FRAME.half * 2, 0.16, Math.hypot(z - ridgeZ, ridge - eave)), M.freeTimber);
    slab.position.set(0, roofAt((z + ridgeZ) / 2), (z + ridgeZ) / 2);
    slab.rotation.x = Math.atan2(ridge - eave, z - ridgeZ);
    root.add(slab);
    wall.add(slab, true, 'beyond', true);
    root.remove(slab);
  }
  const { stack } = HEARTH, chimney = new Mesh(shapes.box(stack.half * 2, stack.top - stack.from, stack.half * 2), M.freeTimber);
  chimney.position.set(HEARTH.x, (stack.top + stack.from) / 2, stack.z);
  root.add(chimney);
  wall.add(chimney, true, 'beyond', true);
  root.remove(chimney);
}

/** how far past its boards a crate's rope handles stand out (m) */
const JUTS = 0.075;

/** What's stood on the lawn only as the donkey's crew comes, behind the lobby, told to the grass now: it reads what it
 *  grows under once, as the village is built, and grew up through the crates and the crib that came after. */
function standsLater(scene: Node): void {
  const things = new Node(), told = new Node(), material = new LitMaterial();
  for (const { x, z, yaw, half, high, from = 0 } of COMES_LATER) {
    const block = new Mesh(shapes.box((half[0] + JUTS) * 2, high - from, (half[1] + JUTS) * 2), material);
    block.position.set(x, (high + from) / 2, z);
    block.rotation.y = yaw;
    things.add(block);
  }
  told.name = 'stood here later';
  told.userData.solidsPatch = rasterizeSubtree(things, VILLAGE_MEADOW_HALF);
  scene.add(told);
}

/** Its lanterns, a frame of iron round lit panes, each on a chain from its hook: lit as the street's are, by the hour. */
function lanterns(root: Node, { M }: PlaceKit): void {
  const iron = new Batch(1, 4811), glass = new Batch(1, 4812);
  for (const [x, y, z, drop] of LANTERNS) {
    const low = y - drop - 0.3;
    iron.rod([x, y, z], [x, low + 0.29, z], 0.006, 0xffffff);
    iron.turned([[0.001, 0.31], [0.03, 0.3], [0.1, 0.245], [0.105, 0.232], [0.001, 0.232]], x, low, z, 0xffffff, 6);
    iron.turned([[0.001, 0], [0.085, 0], [0.09, 0.022], [0.001, 0.022]], x, low, z, 0xffffff, 6);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      iron.rod([x + Math.sin(a) * 0.08, low + 0.02, z + Math.cos(a) * 0.08], [x + Math.sin(a) * 0.094, low + 0.235, z + Math.cos(a) * 0.094], 0.006, 0xffffff);
    }
    glass.turned([[0.072, 0.022], [0.085, 0.232]], x, low, z, 0xffffff, 6);
  }
  const panes = glass.mesh(M.lantern, 'forge lantern panes', false);
  panes.receiveShadow = false;
  root.add(iron.mesh(M.lanternIron, 'forge lantern iron', false), panes);
}

/** The forge built into the village. */
export function* buildSteps(kit: PlaceKit): Generator<void, void, undefined> {
  const M = forgeMats(), root = new Node();
  root.name = 'forge';
  // (its still parts merged among themselves, so they're drawn only where it's seen)
  root.userData.mergeApart = true;
  root.position.set(FORGE.x, 0, FORGE.z);
  root.rotation.y = FORGE.facing;
  kit.scene.add(root);
  root.updateMatrixWorld(true);
  const stone = new Batch(0.75, 4801, hearthSoot);
  layFloor(stone);
  yield;
  layHearth(stone);
  layWalls(stone);
  yield;
  const stoneRoof = new Batch(0.75, 4802, hearthSoot);
  const smokes = layStack(stoneRoof);
  slateRoof(stoneRoof);
  yield;
  const wood = new Batch(0.55, 4803), woodRoof = new Batch(0.55, 4804);
  raiseFrame(wood);
  raiseRoof(woodRoof);
  yield;
  const trays = { wood: new Batch(0.7, 4805), metal: new Batch(1, 4806), stone: new Batch(1.2, 4807), hide: new Batch(1, 4808) };
  const water = seeThrough(new LitMaterial({ name: 'quenchWater', color: 0x10181c, roughness: 0.08, metalness: 0.2 }), 'prop');
  const parts = buildTools(root, M, trays, water);
  layTrestles(trays.wood, trays.metal);
  root.add(stone.mesh(M.stone, 'forge stone'), stoneRoof.mesh(M.stoneRoof, 'forge roof'), wood.mesh(M.wood, 'forge frame'), woodRoof.mesh(M.woodRoof, 'forge rafters'),
    trays.wood.mesh(M.woodFree, 'forge wood'), trays.metal.mesh(M.metal, 'forge metal'), trays.stone.mesh(M.stoneFree, 'forge coal'));
  lanterns(root, kit);
  yield;
  solids(root, kit);
  standsLater(kit.scene);
  kit.chimneys.push(root.localToWorld(new Vec3(HEARTH.x, smokes, HEARTH.stack.z)));
  const fire = new ForgeFire(root, kit);
  const built: Forge = { root, mats: M, parts, fire, obstacles: kit.obstacles, step: null };
  forge.built = built;
}

/** The forge built at once. */
export function build(kit: PlaceKit): void {
  for (const _ of buildSteps(kit)) { /* run synchronously */ }
}
