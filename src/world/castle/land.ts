// What lies at the castle's feet: the bridge over the ditch before the gate, the
// rough grass along the walls and the thistles and stones nearest the garden. The land itself is pass/'s.
import { byFountain, RAIL_LINE } from '../../data/castleGarden';
import { byWall, GATE, POSTERN_AT, RING, STRETCHES, WALLS } from '../../data/castlePlan';
import type { Node } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { boulderGeo } from '../rockGeo';
import { BRIDGE, passage } from './gate';
import type { Planting } from './greenery';
import { framed } from './joinery';
import type { CastleMats } from './mats';
import { landHigh, roadBy } from './pass/lie';
import { block, put, surround } from './wallwork';

/** What lies about the castle's feet. */
export function foot(parent: Node, mats: CastleMats): void {
  bridge(parent, mats);
}

/** A segmental arch across the ditch. Keep the paving level with the
 * gate passage and the pass road so the axle doesn't jump at either end. */
function bridge(parent: Node, mats: CastleMats): void {
  const deck = framed(parent, GATE.x, 0, BRIDGE.centre, Math.PI / 2);
  const { span, width } = BRIDGE;
  const vault = framed(deck, 0, -3.91, 0);
  vault.scale.y = 0.72;
  put(vault, passage(span, width, { half: 3.8, spring: 0.8 }, 0.6), mats.wall, 0, 0, 0);
  // Project the flag course past the vault and bury the parapet ends
  // in the terminal piers. No two courses share an exposed face.
  block(deck, span + 0.04, 0.196, width + 0.04, 0, -0.192, 0, mats.flags);
  for (const side of [-1, 1]) {
    surround(vault, 3.8, 0.8, side * (width / 2 + 0.025), mats);
    const edge = side * (width / 2 - 0.21);
    block(deck, span + 0.08, 0.17, 0.68, 0, -0.18, edge, mats.trim);
    block(deck, span - 0.6, 0.79, 0.42, 0, 0, edge, mats.wall);
    // Individual coping stones between the four larger pier caps.
    const pitch = (span - 0.6) / 3;
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * pitch;
      block(deck, 0.6, 1.03, 0.58, x, -0.06, edge, mats.wall);
      block(deck, 0.72, 0.13, 0.71, x, 0.97, edge, mats.trim);
      block(deck, 0.54, 0.08, 0.53, x, 1.1, edge, mats.trim);
      if (i === 3) break;
      const step = (pitch - 0.6) / 5;
      for (let k = 0; k < 5; k++) {
        block(deck, step - 0.008, 0.13, 0.54, x + 0.3 + (k + 0.5) * step, 0.785, edge, mats.trim);
      }
    }
  }
}

/** The rough grass along the walls' feet outside, thick against the stone, where nobody scythes. */
export function wallFeet(planting: Planting): void {
  const rng = mulberry(808);
  RING.forEach((_, nth) => {
    const many = Math.round(STRETCHES[nth] * 5);
    for (let k = 0; k < many; k++) {
      const off = 0.1 + rng() ** 2 * 2.6;
      const { x, z } = byWall(nth, ((k + rng()) / many) * STRETCHES[nth], -WALLS.thick / 2 - off);
      if (Math.abs(roadBy(x, z).off) < 3.4 || Math.hypot(x - POSTERN_AT.x, z - POSTERN_AT.z) < 5) continue;
      const y = landHigh(x, z);
      planting.grass(x, y - 0.02, z, 0.52 + rng() * 0.3 - off * 0.09, [0x9db75c, 0x86a34c, 0xb0b267, 0x7c9a48][k % 4]);
      // (a dock or a nettle here and there)
      if (k % 9 === 0) planting.tuft(x, y + 0.1, z, 0.3 + rng() * 0.2, k % 2 ? 0x8ba35a : 0x7c9450);
    }
  });
}

/** What grows rough and lies about just past the garden's balustrade. */
export function roughGround(parent: Node, planting: Planting, mats: CastleMats): void {
  const rng = mulberry(5150);
  const line = RAIL_LINE.map(([x, z]) => byFountain(x, z));
  const [mx, mz] = byFountain(0, 0);
  for (let k = 0; k < 330; k++) {
    const nth = Math.min(line.length - 2, Math.floor(rng() * (line.length - 1))), share = rng();
    const [ax, az] = line[nth], [bx, bz] = line[nth + 1];
    const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
    const long = Math.hypot(x - mx, z - mz), off = 1.1 + rng() * rng() * 15;
    const [px, pz] = [x + ((x - mx) / long) * off, z + ((z - mz) / long) * off];
    const y = landHigh(px, pz);
    if (k % 22 === 0) {
      const size = 0.24 + rng() * 0.5;
      put(parent, boulderGeo(900 + k, size, 1), mats.rubble, px, y + size * 0.1, pz, rng() * TAU).castShadow = false;
    } else if (k % 7 === 0) for (let n = 0; n < 5; n++) planting.tuft(px + (rng() - 0.5) * 0.7, y + 0.15 + n * 0.1, pz + (rng() - 0.5) * 0.7, 0.75, n % 2 ? 0x55703a : 0x6d8a46);
    else planting.tuft(px, y + 0.1, pz, 0.34 + rng() * 0.3, [0x7d8f45, 0x65823c, 0x8f9450, 0x587338][k % 4]);
  }
}
