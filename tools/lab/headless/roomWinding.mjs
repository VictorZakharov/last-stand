// The parts of a house's room that are built inside out (`roomFaults.mjs`): a closed part wound the wrong way has its
// outside culled, so the eye looks past it into its own back. The library's telescope was one: its outline turned from
// its head down, it read as an empty tube standing in its mount (#1796). Each mesh is split into its parts and each
// judged by its signed volume, as `lab winding` judges the models' (`page/windingParts.ts`).

/** the side of the box planted as a canary (m), and where it stands */
const PLANTED = 0.2;
const PLANTED_AT = [0, 2.8, 0];
/** a part smaller than this in every direction isn't told of (m) */
const SEEN_LEAST = 0.012;

/** the engine's name for a material drawn by its front faces alone */
const FRONT = 0;

/** A box wound inside out, as `trianglesOf` tells of one. */
export function plantedInsideOut() {
  const corner = (bits) => [0, 1, 2].map((axis) => PLANTED_AT[axis] + ((bits >> axis) & 1 ? 1 : -1) * (PLANTED / 2));
  /** each side's corners in turn, seen from within */
  const sides = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  const told = { look: 'planted inside out', material: { side: FRONT }, mesh: -5, plain: true, over: [] };
  return sides.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]])
    .map((face) => ({ corners: face.flatMap(corner), ...told }));
}

/** Every part of `triangles` that is inside out: what it's part of, where it is and how big (m). */
export function insideOut(triangles, { partsOf, facingOf, isLining }) {
  const meshes = new Map();
  for (const triangle of triangles) {
    const own = meshes.get(triangle.mesh) ?? { ...triangle, corners: [] };
    own.corners.push(...triangle.corners);
    meshes.set(triangle.mesh, own);
  }
  const found = [];
  for (const { corners, look, material } of meshes.values()) {
    if ((Array.isArray(material) ? material[0] : material).side !== FRONT) continue;
    const parts = partsOf(corners, null);
    for (const part of parts) {
      if (facingOf(part) !== 'in' || isLining(part, parts)) continue;
      const size = Math.max(...part.high.map((high, axis) => high - part.low[axis]));
      if (size >= SEEN_LEAST) found.push({ look, at: part.middle, size });
    }
  }
  return found;
}
