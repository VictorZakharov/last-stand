import type { GrownPart } from './growing';

/** The Woodsman's swept locks stopped a centimetre above his ears. Bring the lower
 *  edge down to the ear and the nape forward behind it, tapering into the rest of the cut. */
export function hairByEars(scalp: GrownPart): void {
  const p = scalp.meshes[0].positions, eyes = scalp.numbers[1];
  const falloff = (distance: number, radius: number): number => {
    const t = Math.max(0, 1 - Math.abs(distance) / radius);
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < p.length; i += 3) {
    const x = Math.abs(p[i]), y = p[i + 1] - eyes, z = p[i + 2];
    if (x < 0.06 || y > 0.05 || y < -0.08 || z < -0.02 || z > 0.1) continue;
    const side = Math.min(1, (x - 0.06) / 0.02);
    p[i + 1] -= 0.011 * side * falloff(y - 0.008, 0.04) * falloff(z - 0.046, 0.054);
    p[i + 2] += 0.009 * side * falloff(y + 0.022, 0.054) * falloff(z - 0.022, 0.04);
  }
}

/** Relax the two sharp hollows above the outer brows in the head's rest pose. Measurements
 *  are metres from the eye line. Leave the brow itself, ears and hairline in place.
 *  Average in a plane facing each temple so the hollow's steep walls count no more than
 *  the surrounding forehead. The radius stays the same at every mesh detail. */
export function softenTemples(skin: GrownPart): void {
  const { positions: p, normals: n } = skin.meshes[0];
  const eyes = skin.numbers[1];
  const points: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = Math.abs(p[i]), y = p[i + 1] - eyes;
    if (x > 0.008 && y > 0 && y < 0.09 && p[i + 2] > 0.08) points.push(i);
  }
  const radius = 0.023;
  const before = n.slice();
  const depth = new Float32Array(points.length);
  for (const [at, i] of points.entries()) {
    const x = Math.abs(p[i]), y = p[i + 1] - eyes, z = p[i + 2], side = Math.sign(p[i]);
    const edge = Math.min((x - 0.019) / 0.017, (0.073 - x) / 0.016,
      (y - 0.011) / 0.013, (0.077 - y) / 0.022, (z - 0.092) / 0.024, 1);
    if (edge <= 0) continue;
    const blend = edge * edge * (3 - 2 * edge);
    let sum = 0, shift = 0, nx = 0, ny = 0, nz = 0;
    for (const j of points) {
      const dx = side * p[j] - x, dy = p[j + 1] - p[i + 1], dz = p[j + 2] - z;
      if (Math.abs(dx) > radius || Math.abs(dz) > radius) continue;
      const weight = 1 - (0.5 * (dx - dz) ** 2 + dy * dy) / (radius * radius);
      if (weight <= 0) continue;
      sum += weight;
      shift += weight * (dx + dz) / 2;
      nx += weight * before[j];
      ny += weight * before[j + 1];
      nz += weight * before[j + 2];
    }
    // Fill inward creases only. A convex surface already stands proud of its neighbours.
    depth[at] = blend * Math.max(0, shift / sum);
    const keep = (1 - blend) * sum;
    nx = before[i] * keep + nx * blend;
    ny = before[i + 1] * keep + ny * blend;
    nz = before[i + 2] * keep + nz * blend;
    const length = Math.hypot(nx, ny, nz) || 1;
    n[i] = nx / length;
    n[i + 1] = ny / length;
    n[i + 2] = nz / length;
  }
  points.forEach((i, at) => {
    p[i] += Math.sign(p[i]) * depth[at];
    p[i + 2] += depth[at];
  });
}
