import type { GrownBody } from './growing';

// The dressed hand has its own bind pose. Tint skin near each knuckle and
// fingertip in that pose, once in the worker, before the levels are built.
export function shadeFingers({ parts, names, rest }: GrownBody): void {
  const finger = names.map(name => /^finger[1-5]-([123])\.[LR]$/.exec(name)?.[1]);
  for (const { kind, mesh, joints, weights } of parts) {
    if (kind !== 9) continue; // bare skin only
    const { colors, positions } = mesh;
    for (let i = 0, p = 0; i < joints.length; i += 4, p += 3) {
      let flush = 0, pad = 0;
      for (let k = i; k < i + 4; k++) {
        const joint = joints[k], section = finger[joint];
        if (!section || !weights[k]) continue;
        const x = positions[p] - rest[3 * joint], y = positions[p + 1] - rest[3 * joint + 1];
        const z = positions[p + 2] - rest[3 * joint + 2];
        const radius = section === '1' ? 0.022 : 0.015;
        const near = Math.max(0, 1 - (x * x + y * y + z * z) / (radius * radius));
        flush += weights[k] * near;
        if (section === '3') pad += weights[k] * (1 - near);
      }
      colors[i] *= 1 + 0.09 * flush + 0.06 * pad;
      colors[i + 1] *= 1 - 0.23 * flush - 0.08 * pad;
      colors[i + 2] *= 1 - 0.19 * flush - 0.11 * pad;
    }
  }
}
