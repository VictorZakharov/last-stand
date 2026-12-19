// The chair field's room (data/houses/chairs.ts: its size, where he arrives, the way back), a chunk of its own that
// world/houses/chairs.ts fetches as the room is first built, so none of it is in the page's main bundle: an open
// floor under the village's noon sky, a tape round it (world/chairTape.ts) and an unseen edge past that, its 10,000
// chairs not part of it but drawn by the engine's virtual geometry while it's shown (src/engine/chairField.ts,
// `chairFieldFrame` in engine/bridge.ts). Lit as a place is (10 point lights, two casting: arena.ts's
// `checkLights`), here a row of lamps along the field's front, dim by day; and by a sun of its own, the village's
// noon, its shadow's box the whole field: the place's shared sun draws its shadow 34 m round the village's middle,
// and the field reaches 74 m from it. Never moved, the engine draws the chairs into its map once (Bulwark's
// gpu/cut_sun.rs). Built on the page, not in a worker: there's nothing in it to build.
import {
  AdditiveBlending, Color, DirectionalLight, LitMaterial, Mat4, Mesh, Node, PointLight, UnlitMaterial,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { FIELD_HALF, HOUSE } from '../data/houses/chairs';
import { buildTape } from './chairTape';
import { lookAt, VILLAGE_ENV } from './villageLook';
import { Wall } from './wall';
import type { Room } from './rooms';

/** the room's edge, unseen, past the tape: its height and thickness (m) */
const EDGE = { high: 2, thick: 0.25 };
/** the lamps along the field's front: how many, how far apart (m), and how bright */
const LAMPS = { count: 10, apart: 9, strength: 4, reach: 9 };
/** its fog's colour: the sky's where it meets the floor (the village's noon fog, 0x9fc5e5, met it 17 levels less
 *  blue, a line along the horizon: the floor reaches the fog's colour at 420 m and runs on to 600) */
const FIELD_FOG = 0xa2cdff;
/** the floor's side (m): past the fence on into the fog (fog.far 420), never an edge over the sky */
const FLOOR_SIDE = 1200;
/** the hour its light is the village's at */
const HOUR = 12;
/** its own sun's shadow: the box's half side (m: the field and its tape however the box is turned round the sun, as
 *  its corners fell outside a box their own size and cast nothing; an edge across the field was a line past which no
 *  chair cast), how far back along the sun it's drawn from (m), and its map's side (texels: 5.5 cm) */
const FIELD_SUN = { half: Math.ceil((FIELD_HALF + 6) * Math.SQRT2), back: 120, map: 4096 };

/** the room's own sun, once it's built */
let sun: DirectionalLight | null = null;
/** The chair field's own sun: null till its room is built (the lab's, tools/lab/page/chairFieldShadow.ts). */
export const fieldSun = (): DirectionalLight | null => sun;

/** The chair field's room built into `group`. */
export function buildChairsRoom(group: Node): Room {
  const [halfX, halfZ] = HOUSE.half;
  const floor = new Mesh(shapes.plane(FLOOR_SIDE, FLOOR_SIDE).rotateX(-Math.PI / 2),
    new LitMaterial({ color: 0x6f7a55, roughness: 0.95 }));
  floor.name = 'chair field floor';
  floor.receiveShadow = true;
  group.add(floor);
  // --- the tape round the field, which holds nothing back, and the room's edge past it, unseen, which does ---
  buildTape(group);
  // (its floor far wider than the village's ring, which bounds a room's wall otherwise)
  const wall = new Wall('village', Math.hypot(halfX, halfZ) + 1);
  const sides: [number, number, number, number][] = [
    [0, -halfZ, halfX * 2, EDGE.thick], [0, halfZ, halfX * 2, EDGE.thick],
    [-halfX, 0, EDGE.thick, halfZ * 2], [halfX, 0, EDGE.thick, halfZ * 2],
  ];
  for (const [x, z, width, depth] of sides) {
    const side = shapes.box(width, EDGE.high, depth);
    const at = new Mat4().makeTranslation(x, EDGE.high / 2, z);
    wall.addGeometry(side, at, false, 'wall', undefined, 'chair field edge');
  }
  wall.seal();
  // --- the lamps along the field's front, two of them casting ---
  for (let i = 0; i < LAMPS.count; i++) {
    const light = new PointLight(0xffd7a0, LAMPS.strength, LAMPS.reach, 2);
    light.position.set((i - (LAMPS.count - 1) / 2) * LAMPS.apart, 2.6, -FIELD_HALF - 2);
    light.castShadow = i === 4 || i === 5;
    group.add(light);
  }
  // --- the way back: a ring of light on the floor ---
  const [x, z] = HOUSE.out!.at!;
  const ring = new Mesh(shapes.ring(0.75, 1, 40).rotateX(-Math.PI / 2), new UnlitMaterial({
    color: new Color(0xffd27a).multiplyScalar(1.6), transparent: true, opacity: 0.8, blending: AdditiveBlending,
    depthWrite: false,
  }));
  ring.name = 'way back';
  ring.position.set(x, 0.03, z);
  group.add(ring);
  // (the village's noon, its fog pushed out past the field's far rows; the place's shared sun put out for its own)
  const noon = lookAt(HOUR);
  sun = new DirectionalLight(noon.moon.color, noon.moon.intensity);
  sun.name = 'chair field sun';
  sun.castShadow = true;
  sun.shadow.mapSize.set(FIELD_SUN.map, FIELD_SUN.map);
  const box = sun.shadow.camera;
  box.left = box.bottom = -FIELD_SUN.half; box.right = box.top = FIELD_SUN.half;
  box.near = 1; box.far = FIELD_SUN.back * 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.position.set(...noon.moon.pos).normalize().multiplyScalar(FIELD_SUN.back);
  group.add(sun, sun.target);
  return {
    id: 'chairs', group, wall, obstacles: [], seats: [],
    look: {
      ...noon, moon: { ...noon.moon, intensity: 0 }, env: VILLAGE_ENV, fog: { color: FIELD_FOG, near: 90, far: 420 },
    },
    relief: { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false },
    update(_dt, t) { ring.rotation.y = t * 0.3; },
    cutAway() {},
    cutNow: () => [],
    ghostNow: () => [],
    showSide() {},
    showAll() {},
  };
}

