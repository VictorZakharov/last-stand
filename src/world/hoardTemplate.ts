// Pure, worker-safe builder for the stash chest's hoard geometry template (850 coins, bars, crown, goblet, pearls,
// gems). Shared by `world/village.ts` (two identical chests) and `world/villagePrebuild.worker.ts` so the template is
// built off the main thread during boot.
import { Geometry, mergeGeometries, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../util';
import {
  barGeometry, CoinBed, crownGeometry, crownPointAngle, crownPoints, gemGeometry, gobletGeometry, mergeCoins,
  type LaidCoin, type PlacedCoin,
} from './hoardPieces';

/** Default stash chest interior dimensions (w, d, h in m) matching `buildChest` in `world/village.ts`. */
export const STASH_HOARD_BOX = [1.15 - 0.05 * 2, 0.7 - 0.05 * 2, 0.55] as const;

const GOLDEN = [0.6, 0.4, 0.13], TARNISHED = [0.42, 0.29, 0.13], SILVER = [0.5, 0.52, 0.54];
const COINS = 850, COIN_THICK = 0.007, COIN_TRIES = 6;
const GEM_TINTS = [0xc8142c, 0x10a060, 0x2048c8];
const COIN_STACKS = [[-0.12, 0.2, 7], [-0.05, 0.22, 4], [0.24, 0.17, 6], [0.08, -0.2, 5], [-0.37, -0.03, 6], [0.42, -0.14, 4]] as const;

export interface HoardTemplate {
  key: string;
  heap: Geometry;
  coins: Geometry;
  coinCount: number;
  perCoin: number;
  gems: { geo: Geometry; x: number; z: number; rx: number; ry: number; rz: number; skin: number; y: number; from: number; size: number }[];
  pearls: Geometry;
  pearlsOverSkin: number;
  gobletGilt: Geometry;
  gobletGems: Geometry;
  gobletAt: [number, number];
  gobletSkin: number;
  gobletY: number;
  crownGilt: Geometry;
  crownGems: Geometry;
  crownAt: [number, number];
  crownSkin: number;
  crownY: number;
  bars: Geometry;
  barsSkin: number;
  barsY: number;
}

let hoardTemplate: HoardTemplate | null = null;

/** Seed a prebuilt hoard template (from a boot worker). */
export function seedHoardTemplate(template: HoardTemplate): void {
  hoardTemplate = template;
}

/** Build or return the cached hoard geometry template for interior box `(w, d, h)`. */
export function hoardTemplateOf(w: number, d: number, h: number): HoardTemplate {
  const key = `${w}|${d}|${h}`;
  if (hoardTemplate && hoardTemplate.key === key) return hoardTemplate;
  const across = w / 2, deep = d / 2, base = h - 0.09, rise = 0.3, rng = mulberry(79);
  const lump = (u: number, v: number): number => 1 + 0.3 * Math.sin(11 * u + 1) * Math.cos(9 * v) + 0.18 * Math.sin(21 * v + 7 * u);
  const heapAt = (x: number, z: number): number => {
    const u = x / across, v = z / deep;
    return base + rise * lump(u, v) * (Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v)) ** 0.9;
  };
  const heap = shapes.plane(w - 0.02, d - 0.02, 36, 22).rotateX(-Math.PI / 2);
  const at = heap.attributes.position;
  for (let k = 0; k < at.count; k++) at.setY(k, heapAt(at.getX(k), at.getZ(k)));
  heap.computeVertexNormals();
  const coins: PlacedCoin[] = [];
  const bed = new CoinBed(w, d, heapAt);
  const coinOf = ({ x, y, z, turn }: LaidCoin, radius: number): void => {
    const metal = rng();
    const tint = metal < 0.08 ? SILVER : metal < 0.26 ? TARNISHED : GOLDEN;
    const shade = 0.82 + rng() * 0.3;
    coins.push({
      design: Math.floor(rng() * 4), radius, thick: COIN_THICK,
      r: tint[0] * shade, g: tint[1] * shade, b: tint[2] * shade, x, y, z, turn,
    });
  };
  for (let k = 0; k < COINS; k++) {
    let x = 0, z = 0, least = Infinity;
    for (let tries = 0; tries < COIN_TRIES; tries++) {
      const tryX = (rng() * 2 - 1) * across * 0.97, tryZ = (rng() * 2 - 1) * deep * 0.95;
      const over = bed.topAt(tryX, tryZ) - heapAt(tryX, tryZ);
      if (over < least) [x, z, least] = [tryX, tryZ, over];
    }
    const radius = 0.03 + rng() * 0.012;
    coinOf(bed.lay(x, z, radius, COIN_THICK, rng() * TAU, false), radius);
  }
  for (const [x, z, tall] of COIN_STACKS) {
    for (let k = 0; k < tall; k++) {
      const askew = 0.006 * (rng() - 0.5);
      coinOf(bed.lay(x + askew, z + askew, 0.032, COIN_THICK, rng() * TAU, true), 0.032);
    }
  }
  const coinCount = coins.length;
  const coinsGeo = mergeCoins(coins);
  const perCoin = coinsGeo.index!.count / coinCount;
  const stones = GEM_TINTS.map((tint, k) => gemGeometry(85 + k, tint));
  const gemsAt: [number, number, number][] = [[-0.3, 0.1, 0.85], [-0.01, -0.17, 0.7], [0.1, 0.17, 0.8], [0.34, -0.05, 0.75],
    [-0.03, 0.08, 0.85], [-0.17, 0.17, 0.7], [0.27, -0.13, 0.95], [-0.38, -0.13, 0.7], [0.42, 0.14, 0.8], [-0.02, 0.2, 0.6]];
  const gems = gemsAt.map(([x, z, size], k) => ({
    geo: gemGeometry(90 + k, GEM_TINTS[k % GEM_TINTS.length], k % 3 === 1 ? 1.35 : 1),
    x, z, rx: 0.45 * Math.sin(k * 2.1), ry: k * 1.3, rz: 0.45 * Math.cos(k * 1.7),
    skin: heapAt(x, z), y: bed.topOver(x, z, 0.025) - 0.006, from: (k + 1) / (gemsAt.length + 1), size,
  }));
  const pearlsList: Geometry[] = [];
  const pearlUnit = shapes.sphere(0.012, 10, 8);
  let pearlsOverSkin = 0;
  for (let k = 0; k < 34; k++) {
    const t = k / 33, x = -0.14 + 0.36 * t, z = 0.13 + 0.05 * Math.sin(t * Math.PI * 2.4);
    const pearlY = bed.topOver(x, z, 0.012) + 0.009;
    pearlsOverSkin += (pearlY - heapAt(x, z)) / 34;
    pearlsList.push(pearlUnit.clone().translate(x, pearlY, z));
  }
  pearlUnit.dispose();
  const pearls = mergeGeometries(pearlsList)!;
  for (const p of pearlsList) p.dispose();
  const gobletAt: [number, number] = [-0.16, -0.05];
  const gobletSkin = heapAt(gobletAt[0], gobletAt[1]), gobletY = bed.topOver(gobletAt[0], gobletAt[1], 0.03) - 0.006;
  const gobletGilt = gobletGeometry();
  const gobletStoneParts: Geometry[] = [];
  const tmp = new Node();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    tmp.position.set(Math.sin(a) * 0.049, 0.125, Math.cos(a) * 0.049);
    tmp.rotation.set(Math.PI / 2, a, 0, 'YXZ');
    tmp.scale.set(0.26, 0.12, 0.26);
    tmp.updateMatrix();
    gobletStoneParts.push(stones[k % stones.length].clone().applyMatrix4(tmp.matrix));
  }
  const gobletGems = mergeGeometries(gobletStoneParts)!;
  for (const p of gobletStoneParts) p.dispose();
  const crown = crownGeometry();
  const crownAt: [number, number] = [0.13, -0.03];
  const crownStoneParts: Geometry[] = [];
  for (let k = 0; k < crownPoints(); k++) {
    const a = crownPointAngle(k);
    tmp.position.set(Math.sin(a) * (crown.size.r + 0.003), crown.size.band * 0.55, Math.cos(a) * (crown.size.r + 0.003));
    tmp.rotation.set(Math.PI / 2, a, 0, 'YXZ');
    tmp.scale.set(0.34, 0.16, 0.34);
    tmp.updateMatrix();
    crownStoneParts.push(stones[k % stones.length].clone().applyMatrix4(tmp.matrix));
  }
  const crownGems = mergeGeometries(crownStoneParts)!;
  for (const p of crownStoneParts) p.dispose();
  const crownSkin = heapAt(crownAt[0], crownAt[1]), crownY = bed.topOver(crownAt[0], crownAt[1], crown.size.r) - 0.002;
  const bar = barGeometry(), barsSkin = heapAt(0.305, 0.155), barsY = bed.topOver(0.305, 0.155, 0.07) + 0.008;
  const barsLaid = [[0.3, 0.19, 0, 0.3], [0.31, 0.12, 0, 0.42], [0.305, 0.155, 0.03, 1.8]]
    .map(([x, z, up, turn]) => bar.clone().rotateY(turn).translate(x, up, z));
  const bars = mergeGeometries(barsLaid)!;
  for (const laid of barsLaid) laid.dispose();
  bar.dispose();
  for (const s of stones) s.dispose();
  for (const geo of [heap, coinsGeo, pearls, gobletGilt, gobletGems, crown.band, crownGems, bars, ...gems.map((x) => x.geo)]) {
    geo.userData.shared = true;
  }
  hoardTemplate = {
    key, heap, coins: coinsGeo, coinCount, perCoin, gems, pearls, pearlsOverSkin,
    gobletGilt, gobletGems, gobletAt, gobletSkin, gobletY,
    crownGilt: crown.band, crownGems, crownAt, crownSkin, crownY, bars, barsSkin, barsY,
  };
  return hoardTemplate;
}
