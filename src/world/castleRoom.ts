// The castle's room (data/houses/castle.ts: its sizes, where he arrives, the way back), a chunk of its own that
// world/houses/castle.ts fetches as the room is first built, so none of it is in the page's main bundle: a meadow under
// the village's morning sky and on it the castle, its stones (world/castlePieces.ts, made in workers by
// world/castleStones.ts, laid by world/castleLayout.ts) each kind one instanced mesh drawn by Bulwark's virtual
// geometry alone (engine/clustered.ts, `alone`: never drawn whole, where a frame of them would be a billion
// triangles), the cores behind them plain boxes and cylinders, and circles round them the room's obstacles, which hold
// a body back. Lit by a sun of its own whose shadow's box is the whole castle (the place's shared sun draws 34 m round
// the village's middle); the engine draws the stones into its map, cut for the sun's view, once.
import { castleStone } from '../engine/looks/castleStone';
import { castleGround } from '../engine/looks/castleGround';
import { rustLook } from '../engine/custom';
import {
  AdditiveBlending, Attribute, Color, DirectionalLight, Geometry, InstancedMesh, LitMaterial, Mat4, Mesh, Node,
  PointLight, Quat, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { drawAsClusters } from '../engine/clustered';
import { CASTLE, HOUSE } from '../data/houses/castle';
import { castleLayout, KINDS } from './castleLayout';
import { makeStones, type StoneMade, type StoneMaps } from './castleStones';
import { SIDE as MAP_SIDE } from './castleMaps';
import { lookAt, VILLAGE_ENV, villageDaylight } from './villageLook';
import { Wall } from './wall';
import { daySkyMaterial } from './skyNodes';
import type { Room } from './rooms';
import { castleSky, hallVault, inHall } from './castleHall';
import { HALL } from './castleKeep';
import { G } from '../state';

/** the room's edge, unseen: its height and thickness (m) */
const EDGE = { high: 2, thick: 0.25 };
/** its light, a clear late morning's of its own (the village's noon fills its shade with the sky nearly as bright as
 *  its sun: every face lit alike, the stones' dressing flat): a warm sun strong against a sky's fill a fifth of it,
 *  the sky deep blue overhead and pale where it meets the meadow, the haze only far off, past the boulders */
const LIGHT = {
  sun: { color: 0xffe2b8, intensity: 5 },
  fill: { sky: 0xbfd6ff, ground: 0x8a7d62, intensity: 0.95 },
  env: 0.35,
  horizon: 0xb4cde6, zenith: [0.12, 0.3, 0.72] as [number, number, number],
  haze: { near: 220, far: 1000 },
};
/** the sky's dome's radius (m): it's read by where its corners point, so drawn large it's off the less as the eye
 *  moves over the castle (it's drawn on the far plane whatever its size) */
const DOME = 1200;
/** the floor's side (m): on into the fog, never an edge over the sky */
const FLOOR_SIDE = 3000;
/** the hour its light is the village's at */
const HOUR = 10;
/** its own sun's shadow: the box's half side (m: the castle and its boulders however the box is turned round the
 *  sun), how far back along the sun it's drawn from (m), and its map's side (texels) */
const SUN = { half: 92, back: 160, map: 4096, from: [-0.2, 0.42, -0.88] as [number, number, number] };
/** the stone's colour (a grey limestone), each stone's tint a little lighter or darker, warmer or cooler */
const STONE = 0xc4baa6;
/** the mortar in the joints, a buff lime */
const MORTAR = 0xb8ad96;
/** torches, as every place has ten point lights, two casting (arena.ts' `checkLights`): four by the gate, the two
 *  outside casting, and six along the keep's front; how bright and how far they reach */
const TORCHES = { strength: 0.6, reach: 4 };

/** What the castle holds once built: each kind's mesh, its triangles at the finest and those it was made with before
 *  the finest was kept to what the surface needs (the lab's). */
export const castleBuilt = { meshes: [] as InstancedMesh[], triangles: 0, dense: 0, stones: 0, kinds: 0, madeMs: 0 };

/** The castle's room built into `group`, its stones made in workers first. */
/** the camera in the castle's own frame, as `cutAway` reads it */
const eyeLocal = new Vec3();

export function* buildCastleRoom(group: Node): Generator<PromiseLike<unknown>, Room, undefined> {
  const began = performance.now();
  const kinds: { made?: StoneMade[]; maps?: StoneMaps } = {};
  if (CASTLE.shown) yield makeStones(KINDS).then(({ stones, maps }) => { kinds.made = stones; kinds.maps = maps; });
  const [halfX, halfZ] = HOUSE.half;
  const floor = new Mesh(shapes.plane(FLOOR_SIDE, FLOOR_SIDE).rotateX(-Math.PI / 2),
    rustLook(new LitMaterial({ color: 0xffffff, roughness: 0.95 }), castleGround({
      half: CASTLE.wall.half, thick: CASTLE.wall.thick, tower: CASTLE.tower.radius, keep: CASTLE.keep.half,
      gate: CASTLE.wall.gate.wide,
    })));
  floor.name = 'castle meadow';
  floor.receiveShadow = true;
  group.add(floor);
  // --- the stones: each kind placed as one instanced mesh drawn as clusters alone ---
  const { stones, cores, solid: circles } = castleLayout();
  const material = new LitMaterial({ color: STONE, roughness: 0.9 });
  if (kinds.maps) rustLook(material, castleStone(kinds.maps.colour, kinds.maps.relief, MAP_SIDE));
  const at = new Mat4(), turn = new Quat(), up = new Vec3(0, 1, 0), unit = new Vec3(1, 1, 1), place = new Vec3();
  const tint = new Color();
  const tilted = new Quat(), face = new Vec3(0, 0, 1);
  castleBuilt.meshes.length = 0;
  castleBuilt.triangles = 0;
  castleBuilt.dense = 0;
  // (what's over the keep's hall apart, left out from above while he's in it)
  const over = new Node();
  over.name = 'castle over the hall';
  KINDS.forEach((_kind, k) => { for (const top of [false, true]) {
    const mine = stones.filter((stone) => stone.kind === k && !!stone.top === top);
    const made = kinds.made?.[k];
    if (!mine.length || !made) continue;
    const geometry = new Geometry();
    geometry.setAttribute('position', new Attribute(made.mesh.positions, 3));
    geometry.setAttribute('normal', new Attribute(made.mesh.normals, 3));
    geometry.setIndex(made.mesh.index);
    const mesh = new InstancedMesh(geometry, material, mine.length);
    mesh.name = `castle stones ${k}${top ? ' over the hall' : ''}`;
    mine.forEach((stone, i) => {
      turn.setFromAxisAngle(up, stone.turn);
      // (an arch's stone tilted along its curve, round its own face's axis)
      if (stone.tilt) turn.multiply(tilted.setFromAxisAngle(face, stone.tilt));
      at.compose(place.set(stone.x, stone.y, stone.z), turn, unit);
      mesh.setMatrixAt(i, at);
      mesh.setColorAt(i, tint.setRGB(stone.shade * (1 + stone.warm), stone.shade, stone.shade * (1 - stone.warm)));
    });
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    (top ? over : group).add(mesh);
    drawAsClusters(mesh, { alone: true, given: { ...made.mesh, made: made.made } });
    castleBuilt.meshes.push(mesh);
    castleBuilt.triangles += (geometry.index!.count / 3) * mine.length;
    castleBuilt.dense += made.dense * mine.length;
  } });
  castleBuilt.stones = stones.length;
  castleBuilt.kinds = castleBuilt.meshes.length;
  castleBuilt.madeMs = performance.now() - began;
  // --- the cores behind the stones, which also hold him back, and the room's unseen edge ---
  // (the cores show only in the joints: a buff lime mortar)
  const coreMaterial = new LitMaterial({ color: MORTAR, roughness: 0.95 });
  const solid = new Node();
  for (const core of cores) {
    const mesh = 'box' in core
      ? new Mesh(shapes.box(core.box[3], core.box[4], core.box[5]), coreMaterial)
      : new Mesh(shapes.cylinder(core.cylinder[3], core.cylinder[3], core.cylinder[4], 48), coreMaterial);
    const [x, y, z] = 'box' in core ? core.box : core.cylinder;
    mesh.position.set(x, y, z);
    mesh.name = 'castle core';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    (core.top ? over : solid).add(mesh);
  }
  over.add(hallVault());
  group.add(solid, over);
  const wall = new Wall('village', Math.hypot(halfX, halfZ) + 1);
  const sides: [number, number, number, number][] = [
    [0, -halfZ, halfX * 2, EDGE.thick], [0, halfZ, halfX * 2, EDGE.thick],
    [-halfX, 0, EDGE.thick, halfZ * 2], [halfX, 0, EDGE.thick, halfZ * 2],
  ];
  for (const [x, z, width, depth] of sides) {
    const side = shapes.box(width, EDGE.high, depth);
    wall.addGeometry(side, new Mat4().makeTranslation(x, EDGE.high / 2, z), false, 'wall', undefined, 'castle edge');
  }
  wall.seal();
  // --- torches either side of the gate, inside and out, and along the keep's front ---
  const { gate, half: wallHalf, thick } = CASTLE.wall;
  const torchAt: [number, number][] = [];
  for (const out of [-1, 1]) for (const side of [-1, 1]) {
    torchAt.push([side * (gate.wide / 2 + 0.8), -wallHalf + out * (thick / 2 + 0.6)]);
  }
  for (let i = 0; i < 6; i++) torchAt.push([(i - 2.5) * 3.4, -CASTLE.keep.half - 0.6]);
  torchAt.forEach(([tx, tz], i) => {
    const torch = new PointLight(0xffb070, TORCHES.strength, TORCHES.reach, 2);
    torch.position.set(tx, 3.2, tz);
    torch.castShadow = i < 2;
    group.add(torch);
  });
  // --- the way back: a ring of light on the floor ---
  const [x, z] = HOUSE.out!.at!;
  const ring = new Mesh(shapes.ring(0.75, 1, 40).rotateX(-Math.PI / 2), new UnlitMaterial({
    color: new Color(0xffd27a).multiplyScalar(1.6), transparent: true, opacity: 0.8, blending: AdditiveBlending,
    depthWrite: false,
  }));
  ring.name = 'way back';
  ring.position.set(x, 0.03, z);
  group.add(ring);
  // (its own light; the place's shared sun put out for its own, which casts the castle's shadow)
  const light = lookAt(HOUR);
  const sun = new DirectionalLight(LIGHT.sun.color, LIGHT.sun.intensity);
  sun.name = 'castle sun';
  sun.castShadow = true;
  sun.shadow.mapSize.set(SUN.map, SUN.map);
  const box = sun.shadow.camera;
  box.left = box.bottom = -SUN.half; box.right = box.top = SUN.half;
  box.near = 1; box.far = SUN.back * 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  // (from the front, a little left, and low, a late morning's: raking across the front's stones as he comes to the
  // gate, and long through the keep's door and front windows onto its hall's floor; the morning look's own sun stood
  // behind the castle, its front in shade, every stone's dressing flat)
  sun.position.set(...SUN.from).normalize().multiplyScalar(SUN.back);
  group.add(sun, sun.target);
  // (the day's dome, as the places' own (props.ts' `buildDaySky`): a sun, its glow, slow clouds)
  const horizon = new Color(LIGHT.horizon);
  const skyTime = { value: 0 };
  const sky = new Mesh(shapes.sphere(DOME, 32, 16), daySkyMaterial({
    uHorizon: { value: new Vec3(horizon.r, horizon.g, horizon.b) }, uZenith: { value: new Vec3(...LIGHT.zenith) },
    uSun: { value: new Vec3(...SUN.from).normalize() }, uTime: skyTime,
  }));
  sky.renderOrder = 100;
  sky.frustumCulled = false;
  sky.name = 'castle sky';
  group.add(sky);
  return {
    id: 'castle', group, wall, obstacles: circles, seats: [], daylight: villageDaylight(HOUR),
    skylight: castleSky(stones, cores, new Color(STONE)),
    look: {
      ...light, background: LIGHT.horizon, moon: { ...light.moon, intensity: 0 }, env: VILLAGE_ENV,
      fog: { color: LIGHT.horizon, ...LIGHT.haze }, hemi: LIGHT.fill, envIntensity: LIGHT.env,
    },
    relief: { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false },
    update(_dt, t) {
      ring.rotation.y = t * 0.3;
      skyTime.value = t;
    },
    // (from above, what's over the hall is left out while he's in it: the hall seen into as a house's room is. From
    // under its ceiling, over his shoulder in the doorway, it stays: left out there, the vault vanished a moment as
    // he came in; from play, "top briefly disappears")
    cutAway(eye) {
      over.visible = !(inHall(group, G.player.pos) && group.worldToLocal(eyeLocal.copy(eye)).y >= HALL.high);
    },
    cutNow: () => [],
    ghostNow: () => [],
    showSide() {},
    showAll() {},
  };
}
