// `lab village`'s fires' sparks and smoke where the fires stand (from play, "weird particles like fire burning, in the
// plaza... roughly between the fountain and stairs up"): the yard's gate torches, gone since, laid out in a group
// turned and moved, threw theirs from the group's own numbers. Every ember spawned over some frames must lie near a
// fire's flames, and
// each fire's shader must be told where it stands, and each bed's and charred log's glow where its coals lie: the
// Hall of Records' hearth, its room built at the world's middle and set before the living room after, burned and
// glowed 7.8 m off, so dark where it stood. `canary` puts every ember a few metres off, as those were, and a bed's
// glow with them.
import { Box3, InstancedMesh, LookMaterial, Mat4, Material, Mesh, Node, Uniform, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { UPPER } from '../../../src/data/castleKeep';
import { YARD, yardToWorld } from '../../../src/data/village';
import { aloftAt, groundHeight, setAloft } from '../../../src/world/ground';
import { faceCamera } from '../../../src/core/renderer';
import { particles } from '../../../src/fx/particles';
import * as fire_ from '../../../src/world/fire';
import type { LightsChecked } from './villageLights';
import { goInto, outOfRooms } from './roomsEntered';

/** the frames watched, how near a fire an ember must rise (m), how far the canary throws one (m), and the most a
 *  fire's shader may be off where its flames stand (m) */
const FRAMES = 240;
const NEAR_FIRE = 1.5;
const THROWN = 5;
const SHADER_OFF = 0.01;
/** the most a bed's or a charred log's glow may be told off the coals and logs that wear it (m): its middle is the
 *  fire's, a log's end a little off it */
const GLOW_OFF = 1;
/** where a material's glow is told to be, where this commit says (an A/B's other side may not) */
const { emberCentreOf } = fire_ as { emberCentreOf?: (material: Material) => Vec3 | undefined };
const PLACES_SAID = 6;
/** how far from the middle the portals stand (m), whose own sparks these aren't */
const PORTALS_FROM = 27;
/** the largest ember's size and its least rise: what's told from the portals' motes and the like */
const EMBER_SIZE = 0.06;
const EMBER_RISE = 1.1;

/** how near the yard's gate a fire may stand (m; from play, the fires on its posts "make no sense"), how far before the
 *  gate he's stood for its picture (m), and the frames he's given to settle */
const OFF_THE_GATE = 3;
const BEFORE_GATE = 2;
const SETTLE = 60;

/** A spawn's fields read here. */
interface Spawned {
  x: number;
  z: number;
  size?: number;
  vy?: number;
  gravity?: number;
  color: { r: number; b: number };
}

/** A shader's uniforms, by name. */
type Uniforms = Record<string, Uniform | undefined>;

/** A fire's flames' uniforms, if `mesh` is one: kept on the mesh (`buildFire`), as the node material it's drawn with
 *  has none of three's `uniforms` (read off it, no fire was found). */
export function flameUniforms(mesh: Node): Uniforms | undefined {
  const kept = mesh.userData.flames as Uniforms | undefined;
  return kept ?? ((mesh as Mesh).material as LookMaterial | undefined)?.uniforms;
}

/** Where each fire's flames stand, and how many of their shaders are told elsewhere. */
function fires(): { at: Vec3[]; off: number } {
  const at: Vec3[] = [];
  let off = 0;
  G.scene.updateWorldMatrix(true, true);
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    const centre = flameUniforms(mesh)?.uCentre?.value as Vec3 | undefined;
    if (!mesh.isMesh || !centre) return;
    const where = mesh.getWorldPosition(new Vec3());
    if (where.distanceTo(centre) > SHADER_OFF) off++;
    at.push(where);
  });
  return { at, off };
}

/** A mesh's box in the world. */
function worldBox(mesh: Mesh): Box3 {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox as Box3;
  if (!(mesh instanceof InstancedMesh)) return box.clone().applyMatrix4(mesh.matrixWorld);
  const all = new Box3(), matrix = new Mat4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    all.union(box.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld)));
  }
  return all;
}

/** Each glow told to a bed's or a charred log's material, with the box of all that wears it. */
function glows(): Map<Vec3, Box3> {
  const found = new Map<Vec3, Box3>();
  if (!emberCentreOf) return found;
  G.scene.updateWorldMatrix(true, true);
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const worn = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of worn) {
      const centre = emberCentreOf(material);
      if (!centre) continue;
      const box = found.get(centre) ?? new Box3();
      found.set(centre, box.union(worldBox(mesh)));
    }
  });
  return found;
}

/** How many glows are told off what wears them; `thrown` the first one moved as far first, and put back. */
function glowsOff(thrown: number) {
  const found = glows();
  const first = [...found.keys()][0];
  if (first) first.x += thrown;
  const missed: string[] = [];
  for (const [centre, box] of found) {
    const distance = box.distanceToPoint(centre);
    if (distance > GLOW_OFF) {
      const xyz = (v: Vec3) => [v.x, v.y, v.z].map(n => n.toFixed(1)).join(',');
      missed.push(`glow at ${xyz(centre)}, bed at ${xyz(box.getCenter(new Vec3()))}, off ${distance.toFixed(2)} m`);
    }
  }
  if (first) first.x -= thrown;
  return { beds: found.size, off: missed.length, missed };
}

/** Every ember near a fire, every fire's shader told where it stands, and every glow where its coals lie. */
export async function firesWhereTheyStand(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const { at, off } = fires();
  if (at.length === 0) throw new Error('lab: village: no fire found');
  const glowing = glowsOff(canary ? THROWN : 0);
  if (emberCentreOf && glowing.beds === 0) throw new Error('lab: village: no glowing coals found');
  const pool = particles.glow;
  const own = pool.spawn.bind(pool);
  let embers = 0;
  let astray = 0;
  const places: string[] = [];
  pool.spawn = (spawned: Parameters<typeof own>[0]) => {
    const { x, z, size = 1, vy = 0, gravity = 0, color } = spawned as Spawned;
    // (an ember is warm: the Wayfarer's Arch throws blue motes as small and as fast)
    const warm = color.r > color.b;
    // Smith's sparks fall back to the anvil. Fire embers rise in the hot air.
    if (gravity <= 0 && warm && size <= EMBER_SIZE && vy >= EMBER_RISE && Math.hypot(x, z) < PORTALS_FROM) {
      embers++;
      const placed = x + (canary ? THROWN : 0);
      const near = at.some((fire) => Math.hypot(fire.x - placed, fire.z - z) < NEAR_FIRE);
      if (!near) {
        astray++;
        if (places.length < PLACES_SAID) places.push(`${x.toFixed(1)},${z.toFixed(1)}`);
      }
    }
    return own(spawned);
  };
  await lab.step(FRAMES);
  pool.spawn = own;
  if (embers === 0) throw new Error('lab: village: no ember spawned');
  const [gateX, gateZ] = yardToWorld(YARD.gateAt, -YARD.halfZ);
  const onGate = at.filter((fire) => Math.hypot(fire.x - gateX, fire.z - gateZ) < OFF_THE_GATE).length;
  const line = `the fires' embers: ${embers} over ${FRAMES} frames, ${astray} away from a fire `
    + `(${places.join(' ')}); `
    + `${off} of ${at.length} fires' shaders told elsewhere; `
    + `${glowing.off} of ${glowing.beds} coals' glows told elsewhere; ${onGate} on the yard's gate`;
  const glowCaught = !emberCentreOf || glowing.off > 0;
  if (canary) return { lines: [line], problems: [], caught: astray > 0 && glowCaught, moments: [] };
  const [standX, standZ] = yardToWorld(YARD.gateAt, -YARD.halfZ - BEFORE_GATE);
  G.player.walkTo = null;
  G.player.place(new Vec3(standX, groundHeight(standX, standZ), standZ), YARD.turn);
  faceCamera(YARD.turn);
  await lab.step(SETTLE);
  const gate = await lab.screen('its gate', ['no fires on its posts']);
  const moments = [gate];
  // After the sweep the keep is in the measured scene too. Show the fireplace whose coals
  // used to glow one floor below it, without making a gate check alone build the whole keep.
  if (G.arena.roomIsBuilt?.('castleKeep')) {
    await goInto(lab, 'castleKeep');
    try {
      const bed = at.find(p => Math.abs(p.y - UPPER.top) < 0.4 && p.x < -12 && p.z < -11);
      if (!bed) throw new Error('lab: the riders’ upstairs hearth is missing');
      setAloft(aloftAt(UPPER.top));
      G.player.place(new Vec3(bed.x + 1.1, UPPER.top, bed.z + 1.8), Math.PI);
      await lab.step(SETTLE);
      if (G.player.obj.position.y < UPPER.top - 0.1) throw new Error('lab: still below the riders’ hearth');
      G.camera.position.copy(bed).add(new Vec3(0.3, 0.56, 1.55));
      G.camera.lookAt(bed.clone().add(new Vec3(0, 0.19, 0)));
      G.camera.updateMatrixWorld(true);
      moments.push(await lab.screenNow('upstairs hearth'));
    } finally {
      setAloft(false);
      outOfRooms();
    }
  }
  const wrong = astray || off || glowing.off || onGate;
  return { lines: [line, ...glowing.missed], problems: wrong ? [line] : [], caught: null, moments };
}
