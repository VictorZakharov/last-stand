// The Marshal's long glass as a material: her wardrobe (marshalRooms.ts) as it's seen in the steel. A module of its own, asked
// for by the page's materials alone (mats.ts): a look can't be made in a worker, and the workers read the rooms' builders.
import { HIGH_CEILING, HIGH_ROOMS } from '../../data/castleHigh';
import { LitMaterial } from '../../engine/api/index.ts';
import { rustLook } from '../../engine/custom';
import { castleMirrorLook, type Mirrored } from '../../engine/looks/castleMirror';

/** the colours of what stands in it (linear) */
const SEEN = { blue: [0.026, 0.055, 0.15], red: [0.26, 0.018, 0.024], oak: [0.11, 0.064, 0.036], steel: [0.4, 0.42, 0.44], cloth: [0.26, 0.03, 0.03] } as const;

/** Her wardrobe and what stands in it, as marshalRooms.ts places them. */
function herWardrobe(): Mirrored {
  const { west, east, north, south } = HIGH_ROOMS.wardrobe;
  return {
    x: [west, east], z: [north, south], high: HIGH_CEILING, lamp: [2.85, 2.7, 7.0],
    rug: { x: 2.85, z: 8.2, wide: 4.6, deep: 2.3, colour: [0.028, 0.05, 0.11] }, window: { x: 2.9, y: 1.95, z: south, half: 0.38 },
    stands: [
      { x: west + 0.62, z: 5.0, high: 1.45, r: 0.36, taper: 0.38, colour: SEEN.blue },
      { x: west + 0.62, z: 6.15, high: 1.45, r: 0.36, taper: 0.38, colour: SEEN.red },
      { x: 2.35, z: 8.1, high: 0.48, r: 0.5, taper: 1, colour: SEEN.cloth },
      { x: west + 0.3, z: 10.35, high: 1.8, r: 0.42, taper: 0.9, colour: SEEN.blue },
      { x: 0.8, z: north + 0.3, high: 2.4, r: 0.85, taper: 1, colour: SEEN.oak },
      { x: east - 0.62, z: 5.35, high: 1.75, r: 0.3, taper: 0.8, colour: SEEN.steel },
    ],
  };
}

export function herGlass(): LitMaterial {
  return rustLook(new LitMaterial({ color: 0xffffff, roughness: 0.6 }), castleMirrorLook(herWardrobe()));
}
