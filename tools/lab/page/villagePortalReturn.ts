// `lab village --only portalReturn`: the hero back through each portal as the lobby shows him (from play, "this is
// what I saw when lower end player returned to sanctuary": out 3.3 m before the crypt's portal, under its gate and
// between the gap's walls, the view from behind him looked down on dark stone, the top half of the frame black and
// him in a hole cut through it). From the lobby's view over his shoulder, lines from the camera to the ground round
// him: the share met first by something standing over a man's height (an arch, a lintel, a roof). He's stood as
// `enterMenu` in main.ts stands him (the lab's runs begin at no portal, so their end stands him on the square).
// `canary` stands him where the exits were, which must be found.
import { InstancedMesh, Mat4, Mesh, Node, Raycaster, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { BIOME_IDS, type BiomeId } from '../../../src/data/biomes';
import { CAMERA } from '../../../src/data/balance';
import { portalPlace } from '../../../src/data/village';
import { faceCamera, setZoom } from '../../../src/core/renderer';
import { holdHour } from '../../../src/game/clock';
import { groundHeight } from '../../../src/world/ground';
import { drawnInShadowsOnly } from '../../../src/world/culling';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** the frames given to settle (the camera glides round, the see-through eases) */
const SETTLE = 120;
/** how far round him the ground is read (m), and the steps of the grid it's read on (m) */
const ROUND_HIM = 6;
const GRID = 0.5;
/** what stands over this height above the ground under it covers him (m), and the most of the ground it may cover */
const OVER_A_MAN = 2.4;
const MOST_COVERED = 0.1;
/** where the exits were, out of the portal (m): the canary's stand */
const OLD_OUT = 3.3;

/** A share as a whole percentage. */
const percent = (share: number): string => `${(share * 100).toFixed(0)}%`;

/** Whether `object` and everything over it is drawn in the frame, and not the hero's. */
function drawnScenery(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) {
    if (o === G.player.obj || o === G.arena.village!.meadow) return false;
    if (!o.visible || drawnInShadowsOnly(o as Mesh)) return false;
  }
  return (object as Mesh).isMesh === true;
}

/** What `object` is called, with the nodes it hangs under up to the village (`Mesh < sunken stair < ruins`). */
function namedUp(object: Node): string {
  const names: string[] = [];
  for (let node: Node | null = object; node && node !== G.arena.groupOf('village'); node = node.parent) {
    const unnamed = (node as Mesh).isMesh ? 'Mesh' : 'a group';
    names.push(node.name || unnamed);
  }
  return names.join(' < ');
}

/** Where an instance of `mesh` stands (its place in the world, x and z), or nothing for a mesh that has none. */
function instanceAt(mesh: InstancedMesh, id: number | undefined): string {
  if (!mesh.isInstancedMesh || id === undefined) return '';
  const matrix = mesh.getMatrixAt(id, new Mat4()) as unknown as Mat4;
  const at = new Vec3().setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
  return ` #${id} at ${at.x.toFixed(1)},${at.z.toFixed(1)}`;
}

/** What the line from the camera to the ground at (x, z) first meets over a man's height, named, or null. */
function coveredBy(x: number, z: number): string | null {
  const ground = new Vec3(x, groundHeight(x, z), z);
  const from = G.camera.getWorldPosition(new Vec3());
  const way = ground.clone().sub(from);
  const far = way.length();
  const ray = new Raycaster(from, way.normalize(), 0, far - 0.3);
  const hit = ray.intersectObject(G.arena.groupOf('village'), true).find((h) => drawnScenery(h.object));
  if (!hit) return null;
  if (hit.point.y - groundHeight(hit.point.x, hit.point.z) <= OVER_A_MAN) return null;
  return namedUp(hit.object) + instanceAt(hit.object as InstancedMesh, hit.instanceId);
}

/** The ground round him that's covered from the camera: its share, and what covers the most of it. */
interface Cover { share: number; most: string }

/** The share of the ground round him that's covered from the camera, and what covers the most. */
function coveredShare(): Cover {
  const { x, z } = G.player.pos;
  let read = 0;
  let hidden = 0;
  const by = new Map<string, number>();
  for (let dx = -ROUND_HIM; dx <= ROUND_HIM; dx += GRID) {
    for (let dz = -ROUND_HIM; dz <= ROUND_HIM; dz += GRID) {
      if (Math.hypot(dx, dz) > ROUND_HIM) continue;
      read++;
      const what = coveredBy(x + dx, z + dz);
      if (!what) continue;
      hidden++;
      by.set(what, (by.get(what) ?? 0) + 1);
    }
  }
  const ranked = [...by.entries()].sort((a, b) => b[1] - a[1]);
  const most = ranked.length ? `, the most by ${ranked[0][0]} (${percent(ranked[0][1] / read)})` : '';
  return { share: hidden / read, most };
}

/** He stood back from `biome`'s portal as the game stands him (`enterMenu` in main.ts), or where the exits were. */
async function standBack(lab: Lab, biome: BiomeId, old: boolean): Promise<void> {
  const exit = G.arena.village!.exits[biome];
  const portal = portalPlace(biome);
  const at = old
    ? new Vec3(portal.x + Math.sin(portal.facing) * OLD_OUT, 0, portal.z + Math.cos(portal.facing) * OLD_OUT)
    : exit.at.clone();
  at.y = groundHeight(at.x, at.z);
  G.player.walkTo = null;
  G.player.place(at, exit.facing);
  faceCamera(exit.facing);
  setZoom(CAMERA.lobbyZoom);
  await lab.step(SETTLE);
}

/** Each portal's return read from the lobby's view. */
export async function portalReturn(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  holdHour(12);
  await viewBy(lab, 'top');
  let caught = false;
  for (const biome of BIOME_IDS) {
    for (const old of canary ? [false, true] : [false]) {
      await standBack(lab, biome, old);
      const { share, most } = coveredShare();
      const where = old ? `${biome} (where the exits were)` : biome;
      lines.push(`${where}: ${percent(share)} of the ground round him covered from the camera${most}`);
      if (share <= MOST_COVERED) continue;
      if (old) caught = true;
      else
        problems.push(
          `portalReturn: back from the ${biome}, ${percent(share)} of the ground round him covered${most}`
        );
    }
    if (!canary) moments.push(await lab.screen(`back from the ${biome}`, []));
  }
  return { lines, problems, caught: canary ? caught : null, moments };
}
