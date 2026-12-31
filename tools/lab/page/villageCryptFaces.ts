// `lab village --only cryptFaces`: the crypt's way (its gate, the gate's carved trim, the mausoleum behind it) built
// once more unmerged and read as `lab decor --faces` reads a curio: no two parts in different materials lying on each
// other facing the same way (from play, of its gate: "top z-fights with building"). Read within `NEAR`, wider than a
// curio's, as it is seen from across the village. Pictured from before the portal and closer in. The canary lays a
// slab of another material on the lintel's front.
import { LitMaterial, Mesh, Node, shapes, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { portalPlace } from '../../../src/data/village';
import { holdHour } from '../../../src/game/clock';
import { groundHeight } from '../../../src/world/ground';
import { buildCryptWay, type WayMats } from '../../../src/world/villageWays';
import { Wall } from '../../../src/world/wall';
import { eachPairOnce, overlapsOf } from './coplanar';
import { drawnOf, type Drawn } from './decorFaces';
import type { Lab, Pictured } from './lab';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** how near two faces lie to fight for the same pixels from across the
 * square (m), and the least area that shows (m²) */
const NEAR = 0.005;
const SEEN_AREA = 0.0005;
/** how far down a face looks to be a foot's (its normal's drop, 1 straight down) */
const DOWN = 0.99;

/** where each picture is taken from and what it looks at: across the way, up, and out before the portal (m) */
const SHOTS: { name: string; from: [number, number, number]; at: [number, number, number] }[] = [
  { name: 'before the portal', from: [0.6, 2.4, 9], at: [0.3, 4.4, 0] },
  { name: 'from the left', from: [-5, 2.2, 8], at: [0, 4.6, 0] },
  { name: 'the crest', from: [0.8, 4.4, 4.5], at: [0.6, 5.2, 0] },
  { name: 'the roof behind', from: [1.5, 6, 6], at: [0, 8.2, -3] },
];

/** The way's materials, each one told apart by its name. */
function namedMats(): WayMats {
  const names = ['flags', 'coping', 'column', 'iron', 'glass', 'freeCoping', 'freeBrass', 'wax'] as const;
  const mats = names.map((name) => {
    const material = new LitMaterial();
    material.name = name;
    return [name, material] as const;
  });
  return Object.fromEntries(mats) as unknown as WayMats;
}

/** The faces of `drawn` that don't look straight down: what stands on the
 * ground or a step meets it by those, unseen. */
function seenFaces({ triangles, owners }: Drawn): Pick<Drawn, 'triangles' | 'owners'> {
  const seen: Pick<Drawn, 'triangles' | 'owners'> = { triangles: [], owners: [] };
  owners.forEach((owner, t) => {
    const corners = triangles.slice(t * 9, t * 9 + 9);
    const [a, b, c] = [0, 3, 6].map((at) => new Vec3().fromArray(corners, at));
    const way = b.sub(a).cross(c.sub(a)).normalize();
    if (way.y < -DOWN) return;
    seen.triangles.push(...corners);
    seen.owners.push(owner);
  });
  return seen;
}

/** The parts lying on each other in the way as built, each pair named with its area and where it is. */
function overlapsIn(canary: boolean): string[] {
  const scene = new Node();
  buildCryptWay(scene, new Wall('village'), namedMats(), []);
  const place = portalPlace('crypt');
  const frame = new Node();
  frame.position.set(place.x, 0, place.z);
  frame.rotation.y = place.facing;
  scene.updateMatrixWorld(true);
  for (const part of [...scene.children]) frame.attach(part);
  if (canary) {
    const slab = new Mesh(shapes.box(1, 0.2, 0.2), new LitMaterial());
    slab.position.set(-1.6, 5.04, 0.9);
    slab.material.name = 'the canary';
    frame.add(slab);
    frame.updateMatrixWorld(true);
  }
  const drawn = drawnOf(frame);
  const facing = seenFaces(drawn);
  const materialOf = (owner: number) => drawn.meshes[owner].material as LitMaterial;
  const seen = (owner: number) => drawn.meshes[owner].visible;
  return eachPairOnce(overlapsOf(facing.triangles, facing.owners, NEAR))
    .filter(({ a, b, area }) => area > SEEN_AREA && seen(a) && seen(b) && materialOf(a) !== materialOf(b))
    .sort((one, other) => other.area - one.area)
    .map(({ a, b, area, at }) => {
      const names = [a, b].map((owner) => materialOf(owner).name || `#${materialOf(owner).color.getHexString()}`);
      const where = at.map((v) => v.toFixed(2)).join(', ');
      return `${names.join(' on ')} (${(area * 1e4).toFixed(0)} cm² at ${where} m)`;
    });
}

/** The gate pictured from each of `SHOTS`, the hero before it. */
async function pictured(lab: Lab): Promise<Pictured[]> {
  const place = portalPlace('crypt');
  const ahead = new Vec3(Math.sin(place.facing), 0, Math.cos(place.facing));
  const across = new Vec3(ahead.z, 0, -ahead.x);
  const point = ([side, up, out]: readonly [number, number, number]) => new Vec3(place.x, up, place.z)
    .addScaledVector(across, side).addScaledVector(ahead, out);
  holdHour(12);
  const stand = point([-0.8, 0, 3.6]);
  stand.y = groundHeight(stand.x, stand.z);
  G.player.walkTo = null;
  G.player.place(stand, place.facing);
  await viewBy(lab, 'third');
  const moments: Pictured[] = [];
  for (const { name, from, at } of SHOTS) {
    await lab.step(2);
    G.camera.position.copy(point(from));
    G.camera.lookAt(point(at));
    G.camera.updateMatrixWorld(true);
    moments.push(await lab.screenNow(`the crypt's gate, ${name}`));
  }
  return moments;
}

/** Inspect the visible faces along the path to the Crypt. */
export async function cryptFaces(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const found = overlapsIn(canary);
  const lines = [`the crypt's way: ${found.length} pairs of parts on each other`, ...found.map((each) => `  ${each}`)];
  if (canary) return { lines, problems: [], caught: found.some((each) => each.includes('the canary')), moments: [] };
  const problems = found.length ? [`cryptFaces: parts drawn over each other: ${found.join('; ')}`] : [];
  return { lines, problems, caught: null, moments: await pictured(lab) };
}
