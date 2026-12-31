import type { GrownBody } from './growing';

// The dressed hand has its own bind pose. Tint skin near each knuckle and
// fingertip in that pose, once in the worker, before the levels are built.
export function shadeFingers({ parts, names, rest }: GrownBody): void {
  // The dressed Ranger replaces the rig surface. Use his own joint spacing
  // for the taper and keep his nail and pad moving as a single cross section.
  const axes = names.map((name, joint) => {
    const match = /^finger([1-5])-([123])\.([LR])$/.exec(name);
    if (!match) return;
    const [, digit, section, side] = match;
    const next = names.indexOf('finger' + digit + '-' + (section === '1' ? 2 : 3) + '.' + side);
    const from = section === '3' ? names.indexOf('finger' + digit + '-2.' + side) : joint;
    if (next < 0 || from < 0) return;
    let x = rest[3 * next] - rest[3 * from], y = rest[3 * next + 1] - rest[3 * from + 1];
    let z = rest[3 * next + 2] - rest[3 * from + 2];
    const length = Math.hypot(x, y, z);
    if (!length) return;
    if (digit === '1' && section === '3') {
      // Same thumb tip direction as the dressed rig.
      x = side === 'L' ? -0.68 : 0.68;
      y = -0.73;
      z = 0.08;
    }
    const norm = Math.hypot(x, y, z);
    return { x: x / norm, y: y / norm, z: z / norm, length, digit: Number(digit) };
  });
  const finger = names.map(name => /^finger[1-5]-([123])\.[LR]$/.exec(name)?.[1]);
  const hand = names.map(name => /^hand\.[LR]$/.test(name));
  for (const { kind, mesh, joints, weights } of parts) {
    if (kind !== 9) continue; // bare skin only
    const { colors, positions, normals, indices } = mesh;
    // Average the steep shading on the tendons into the adjacent skin.
    // Leave the wrist seam and finger webs untouched.
    const soft = new Float32Array(normals.length);
    for (let t = 0; t < indices.length; t += 3) {
      for (let c = 0; c < 3; c++) {
        const a = indices[t + c] * 3, b = indices[t + (c + 1) % 3] * 3;
        for (let axis = 0; axis < 3; axis++) {
          soft[a + axis] += normals[b + axis];
          soft[b + axis] += normals[a + axis];
        }
      }
    }
    for (let i = 0, p = 0; i < joints.length; i += 4, p += 3) {
      let flush = 0, pad = 0, palm = 0, nx = 0, ny = 0, nz = 0;
      let dx = 0, dy = 0, dz = 0;
      for (let k = i; k < i + 4; k++) {
        const joint = joints[k], section = finger[joint];
        if (hand[joint]) palm += weights[k];
        if (!section || !weights[k]) continue;
        const x = positions[p] - rest[3 * joint], y = positions[p + 1] - rest[3 * joint + 1];
        const z = positions[p + 2] - rest[3 * joint + 2];
        const axis = axes[joint];
        if (axis) {
          const along = x * axis.x + y * axis.y + z * axis.z;
          const t = Math.max(0, Math.min(1, along / axis.length + 0.24));
          const tip = section === '3' ? t * t * (3 - 2 * t) : 0;
          const base = axis.digit === 1 && section === '2' ? 0.095 * (1 - t) : 0;
          const scale = weights[k] * (base - tip * (axis.digit === 5 ? 0.15 : 0.10));
          dx += scale * (x - along * axis.x);
          dy += scale * (y - along * axis.y);
          dz += scale * (z - along * axis.z);
        }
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
      positions[p] += dx;
      positions[p + 1] += dy;
      positions[p + 2] += dz;
      if (!flush && !pad && !palm) continue;
      if (palm || flush) {
        const mix = (1.9 * palm + flush) / (Math.hypot(soft[p], soft[p + 1], soft[p + 2]) || 1);
        nx += mix * soft[p];
        ny += mix * soft[p + 1];
        nz += mix * soft[p + 2];
        nx += normals[p];
        ny += normals[p + 1];
        nz += normals[p + 2];
        const length = Math.hypot(nx, ny, nz) || 1;
        normals[p] = nx / length;
        normals[p + 1] = ny / length;
        normals[p + 2] = nz / length;
      }
      const tone = palm + flush + pad;
      colors[i] *= 1 + 0.12 * tone;
      colors[i + 1] *= 1 + 0.18 * tone - 0.04 * flush;
      colors[i + 2] *= 1 + 0.09 * tone;
    }
  }
}
