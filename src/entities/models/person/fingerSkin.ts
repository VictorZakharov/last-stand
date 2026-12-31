import type { GrownBody } from './growing';

// The dressed hand has its own bind pose. Tint skin near each knuckle and
// fingertip in that pose, once in the worker, before the levels are built.
export function shadeFingers({ parts, names, rest }: GrownBody): void {
  const finger = names.map(name => /^finger[1-5]-([123])\.[LR]$/.exec(name)?.[1]);
  for (const { kind, mesh, joints, weights } of parts) {
    if (kind !== 9) continue; // bare skin only
    const { colors, positions, normals } = mesh;
    for (let i = 0, p = 0; i < joints.length; i += 4, p += 3) {
      let flush = 0, pad = 0, nx = 0, ny = 0, nz = 0;
      for (let k = i; k < i + 4; k++) {
        const joint = joints[k], section = finger[joint];
        if (!section || !weights[k]) continue;
        const x = positions[p] - rest[3 * joint], y = positions[p + 1] - rest[3 * joint + 1];
        const z = positions[p + 2] - rest[3 * joint + 2];
        const radius = section === '1' ? 0.021 : 0.014;
        const near = Math.max(0, 1 - (x * x + y * y + z * z) / (radius * radius));
        const influence = weights[k] * near;
        flush += influence;
        // Soften the sharp planes at a bent joint. Only round the outward
        // side of the joint, leaving the folds between the fingers intact.
        if (x * normals[p] + y * normals[p + 1] + z * normals[p + 2] > 0) {
          const slope = 0.55 * influence / radius;
          nx += x * slope;
          ny += y * slope;
          nz += z * slope;
        }
        if (section === '3') pad += weights[k] * (1 - near);
      }
      if (!flush && !pad) continue;
      if (flush) {
        nx += normals[p];
        ny += normals[p + 1];
        nz += normals[p + 2];
        const length = Math.hypot(nx, ny, nz) || 1;
        normals[p] = nx / length;
        normals[p + 1] = ny / length;
        normals[p + 2] = nz / length;
      }
      colors[i] *= 1 + 0.04 * flush + 0.04 * pad;
      colors[i + 1] *= 1 - 0.045 * flush + 0.035 * pad;
      colors[i + 2] *= 1 - 0.05 * flush + 0.02 * pad;
    }
  }
}
