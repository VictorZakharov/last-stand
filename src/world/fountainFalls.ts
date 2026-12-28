// The castle garden's fountain's finer water (fountain.ts, `fine`): each scallop's spill parted into strands that fray as
// they fall and come down in drops, and the drops thrown up where the water lands.
import { Euler, InstancedMesh, Mat4, mergeGeometries, Quat, Vec3, type Geometry, type LitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../util';

/** a bowl's spill: from its lip at `r0` and `top` out to `r1` and down to `bottom` (m) */
export interface Spill { r0: number; r1: number; bottom: number; top: number }

/** how many strands a scallop's spill parts into, how many steps down each has, and its least share of the fall before it
 *  goes to drops */
const STRANDS = 4, STEPS = 9, WHOLE = 0.72;

/** The spill over each of a bowl's `corners`. */
export function frayedSpill({ r0, r1, bottom, top }: Spill, corners: number): Geometry {
  const random = mulberry(Math.round(r0 * 1000) + 7);
  const parts: Geometry[] = [];
  const at = (angle: number, share: number, off = 0): Vec3 => {
    const radius = r0 + (r1 - r0) * share + r0 * 0.04 * Math.cos(corners * angle) * (1 - share) + off;
    return new Vec3(radius * Math.sin(angle), top - (top - bottom) * share * share, radius * Math.cos(angle));
  };
  for (let corner = 0; corner < corners; corner++) {
    const wide = 0.26 + random() * 0.14;
    const from = (corner * TAU) / corners - wide / 2;
    for (let strand = 0; strand < STRANDS; strand++) {
      const [middle, own] = [from + (wide * (strand + 0.5)) / STRANDS, (wide / STRANDS) * (0.8 + random() * 0.5)];
      const ends = WHOLE + random() * 0.28, sway = (random() - 0.5) * 0.05, [u0, v0] = [random(), random()];
      const ribbon = shapes.plane(1, 1, 2, STEPS);
      const { position, uv } = ribbon.attributes;
      for (let i = 0; i < position.count; i++) {
        const [u, down] = [uv.getX(i), 1 - uv.getY(i)];
        // (whole at the lip, drawn in and waisted as it falls, to a point where it breaks)
        const share = down * ends;
        const girth = (1 - 0.62 * down) * (1 + 0.22 * Math.sin(down * 11 + strand * 2)) * (down > 0.99 ? 0.15 : 1);
        const spot = at(middle + (u - 0.5) * own * girth + sway * down * down, share, 0.012 * Math.sin(u * Math.PI));
        position.setXYZ(i, spot.x, spot.y, spot.z);
        uv.setXY(i, u0 + u * own * r0 * 1.6, v0 + 1 - down);
      }
      ribbon.computeVertexNormals();
      parts.push(ribbon.toNonIndexed());
      for (let k = 0; k < 7; k++) {
        const share = Math.min(1, ends - 0.05 + (1.03 - ends) * random());
        const spot = at(middle + sway * share + (random() - 0.5) * own * 0.7, share, (random() - 0.5) * 0.03);
        parts.push(shapes.octahedron(0.005 + random() * 0.007, 0).scale(0.8, 1.9, 0.8).toNonIndexed().translate(spot.x, spot.y, spot.z));
      }
    }
  }
  return mergeGeometries(parts)!;
}

/** where falling water lands: how far out it throws its drops and how high (m) */
export interface Landing { at: Vec3; out: number; high: number }

/** how many throws each landing has going at once, and how long one takes (s) */
const THROWS = 3, FLIGHT = 0.52;

/** The drops thrown up at each landing, `move` putting them where they are at `t` seconds. */
export function splashing(landings: readonly Landing[], material: LitMaterial): { mesh: InstancedMesh; move(t: number): void } {
  const random = mulberry(613);
  const crown = mergeGeometries(Array.from({ length: 9 }, (_, k) => {
    const [angle, far] = [(TAU * (k + random() * 0.7)) / 9, 0.45 + random() * 0.55];
    return shapes.octahedron(0.0055 + random() * 0.006, 0).translate(Math.sin(angle) * far * 0.2, 0.2 * (0.4 + random() * 0.6), Math.cos(angle) * far * 0.2);
  }))!;
  const mesh = new InstancedMesh(crown, material, landings.length * THROWS);
  mesh.castShadow = mesh.receiveShadow = false;
  // (its instances move past where they were made: it's small and always near the bowls)
  mesh.frustumCulled = false;
  const set = new Mat4(), turned = new Quat(), size = new Vec3(), spot = new Vec3();
  const move = (t: number): void => {
    landings.forEach(({ at, out, high }, landing) => {
      for (let k = 0; k < THROWS; k++) {
        const since = t / FLIGHT + k / THROWS + landing * 0.37;
        const [turn, along] = [Math.floor(since), since % 1];
        const up = 4 * along * (1 - along);
        turned.setFromEuler(new Euler(0, turn * 2.4 + landing, 0));
        size.set((0.25 + 0.75 * along) * (out / 0.2), Math.max(0.02, up) * (high / 0.2), (0.25 + 0.75 * along) * (out / 0.2));
        mesh.setMatrixAt(landing * THROWS + k, set.compose(spot.copy(at), turned, size));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  move(0);
  return { mesh, move };
}
