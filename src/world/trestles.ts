// The two trestles the swords' crate is packed on (data/swordPickup.ts `TRESTLES`), built with the forge
// (places/forge.ts) in its frame: a beam on four splayed legs each, braced across, worn along its top.
import { type Batch } from './forgeKit';
import { FORGE } from '../data/forge';
import { TRESTLES } from '../data/swordPickup';

/** how far either side of the crate's middle each stands, along it (m), its beam's length, and its legs' spread */
const STANDS = { apart: 0.36, long: 0.74, beam: 0.075, foot: { along: 0.3, out: 0.17 } };
const OAK = [0x6f553a, 0x7a5d3f, 0x64492f] as const;

/** A point by the crate, x across it and z along it, in the forge's frame. */
export function byTrestles(x: number, z: number): [number, number] {
  const { yaw } = TRESTLES, wx = TRESTLES.x + x * Math.cos(yaw) + z * Math.sin(yaw) - FORGE.x, wz = TRESTLES.z - x * Math.sin(yaw) + z * Math.cos(yaw) - FORGE.z;
  const c = Math.cos(FORGE.facing), s = Math.sin(FORGE.facing);
  return [wx * c - wz * s, wx * s + wz * c];
}

export function layTrestles(wood: Batch, iron: Batch): void {
  const { apart, long, beam, foot } = STANDS, top = TRESTLES.high - 0.002, turn = TRESTLES.yaw - FORGE.facing;
  const at = (x: number, y: number, z: number): [number, number, number] => { const [a, b] = byTrestles(x, z); return [a, y, b]; };
  for (const s of [-1, 1]) {
    const z = s * apart, [x0, z0] = byTrestles(0, z);
    wood.hewn(long, beam, beam, x0, top - beam / 2, z0, { edge: 0.012, rough: 0.003, tint: OAK[s > 0 ? 0 : 1], grain: 'x', turn: [0, turn, 0] });
    for (const e of [-1, 1]) {
      for (const o of [-1, 1]) {
        wood.beam(at(e * foot.along * 0.82, top - beam * 0.6, z + o * 0.03), at(e * foot.along, 0.005, z + o * foot.out), 0.048, 0.048, { edge: 0.009, tint: OAK[(e + o) & 1 ? 2 : 0] });
      }
      // (a board across each pair of its legs, nailed through)
      wood.beam(at(e * foot.along * 0.92, 0.27, z - 0.115), at(e * foot.along * 0.92, 0.27, z + 0.115), 0.022, 0.06, { edge: 0.006, tint: OAK[1] });
      const n = byTrestles(1, 0), m = byTrestles(0, 0);
      iron.studs([at(e * (foot.along * 0.92 + 0.014), 0.275, z - 0.09), at(e * (foot.along * 0.92 + 0.014), 0.275, z + 0.09)], [e * (n[0] - m[0]), 0, e * (n[1] - m[1])], 0.007, 0x4a4c52);
    }
  }
}
