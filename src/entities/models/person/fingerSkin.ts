import type { GrownBody } from './growing';
import { TWISTS } from './twists';

// The dressed hand has its own bind pose. Tint skin near each knuckle and
// fingertip in that pose, once in the worker, before the levels are built.
export function shadeFingers({ parts, names, rest }: GrownBody, firstTwist: number): void {
  // The dressed Ranger replaces the rig surface. Taper only the four fingers.
  // His thumb pad locates the bow in fitHandle. Widening it folds the web.
  const axes = names.map((name, joint) => {
    const match = /^finger([2-5])-3\.([LR])$/.exec(name);
    if (!match) return;
    const [, digit, side] = match;
    const from = names.indexOf('finger' + digit + '-2.' + side);
    if (from < 0) return;
    const x = rest[3 * joint] - rest[3 * from], y = rest[3 * joint + 1] - rest[3 * from + 1];
    const z = rest[3 * joint + 2] - rest[3 * from + 2];
    const length = Math.hypot(x, y, z);
    if (!length) return;
    return { x: x / length, y: y / length, z: z / length, length, taper: digit === '5' ? 0.15 : 0.10 };
  });
  const finger = names.map(name => /^finger[1-5]-([123])\.[LR]$/.exec(name)?.[1]);
  // Fade the finish in along the hand axis rather than following the wrist
  // skinning weights, which can change abruptly across a single triangle.
  const wrists = names.map(name => {
    const side = /^(?:hand|forearm)\.([LR])$/.exec(name)?.[1];
    if (!side) return;
    const at = names.indexOf('hand.' + side), middle = names.indexOf('finger3-1.' + side);
    if (at < 0 || middle < 0) return;
    const x = rest[3 * middle] - rest[3 * at], y = rest[3 * middle + 1] - rest[3 * at + 1];
    const z = rest[3 * middle + 2] - rest[3 * at + 2];
    const length = Math.hypot(x, y, z);
    if (length) return { at: 3 * at, x: x / length, y: y / length, z: z / length };
  });
  // sharedTwist has already redistributed the forearm's weights.
  for (const [arm, side] of ['L', 'R'].entries()) {
    const wrist = wrists[names.indexOf('hand.' + side)];
    for (let n = 0; n < TWISTS; n++) wrists[firstTwist + arm * TWISTS + n] = wrist;
  }
  for (const { kind, mesh, joints, weights } of parts) {
    if (kind !== 9) continue; // bare skin only
    const { colors, positions, normals, indices } = mesh;
    // Average the steep shading on the tendons into the adjacent skin.
    // Keep the original surface and skinning through the wrist.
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
        const wrist = wrists[joint];
        if (wrist && weights[k]) {
          const { at, x, y, z } = wrist;
          const along = (positions[p] - rest[at]) * x + (positions[p + 1] - rest[at + 1]) * y
            + (positions[p + 2] - rest[at + 2]) * z;
          // From 28 mm up the forearm to 32 mm into the palm.
          const t = Math.max(0, Math.min(1, (along + 0.028) / 0.06));
          palm += weights[k] * t * t * (3 - 2 * t);
        }
        if (!section || !weights[k]) continue;
        const x = positions[p] - rest[3 * joint], y = positions[p + 1] - rest[3 * joint + 1];
        const z = positions[p + 2] - rest[3 * joint + 2];
        const axis = axes[joint];
        if (axis) {
          const along = x * axis.x + y * axis.y + z * axis.z;
          const t = Math.max(0, Math.min(1, along / axis.length + 0.24));
          const scale = -weights[k] * t * t * (3 - 2 * t) * axis.taper;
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
