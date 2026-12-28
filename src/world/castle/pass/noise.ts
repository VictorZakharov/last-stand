// The noise the pass is shaped by: slopes hashed at a lattice's corners and blended between them, so its ridges run every
// way (value noise's run along its lattice, and mountains made of it stood in rows). Plain numbers, for a worker.

/** how many slopes a corner's is picked from, round the compass */
const WAYS = 64;
const SLOPES = Float64Array.from({ length: WAYS * 2 }, (_, k) => (k % 2 ? Math.sin : Math.cos)((Math.PI * 2 * (k >> 1)) / WAYS));

/** what a lattice corner's slope gives (dx, dz) away from it */
function pull(ix: number, iz: number, salt: number, dx: number, dz: number): number {
  let hash = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 2147483647 - 1640531527);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  const way = ((hash ^ (hash >>> 16)) >>> 0) % WAYS;
  return SLOPES[way * 2] * dx + SLOPES[way * 2 + 1] * dz;
}

/** Noise at (x, z), some -1 to 1 and 0 on the whole, a lump about as wide as 1: `salt` one of its own. */
export function noiseAt(x: number, z: number, salt: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const dx = x - ix, dz = z - iz;
  const sx = dx * dx * dx * (dx * (dx * 6 - 15) + 10), sz = dz * dz * dz * (dz * (dz * 6 - 15) + 10);
  const near = pull(ix, iz, salt, dx, dz) * (1 - sx) + pull(ix + 1, iz, salt, dx - 1, dz) * sx;
  const far = pull(ix, iz + 1, salt, dx, dz - 1) * (1 - sx) + pull(ix + 1, iz + 1, salt, dx - 1, dz - 1) * sx;
  return (near * (1 - sz) + far * sz) * 1.5;
}

/** Ridges at (x, z), 0 in their valleys to some 1 on their crests: `octaves` of them, each half as wide as the one before,
 *  finer ones only where the broad stand up, as weather leaves them. */
export function ridgesAt(x: number, z: number, salt: number, octaves: number): number {
  let [sum, weight, much, most] = [0, 1, 1, 0];
  // (each turned from the last, or their folds lie over one another)
  let [px, pz] = [x, z];
  for (let k = 0; k < octaves; k++) {
    const crest = 1 - Math.min(1, Math.abs(noiseAt(px, pz, salt + k)));
    const one = crest * crest * weight;
    sum += one * much;
    most += much;
    weight = Math.min(1, one * 1.7);
    much *= 0.5;
    [px, pz] = [(px * 0.8 - pz * 0.6) * 2.03 + 11.3, (px * 0.6 + pz * 0.8) * 2.03 - 4.7];
  }
  return sum / most;
}

/** 0 to 1 and level at both ends. */
export const eased = (share: number): number => {
  const at = share < 0 ? 0 : share > 1 ? 1 : share;
  return at * at * (3 - 2 * at);
};
