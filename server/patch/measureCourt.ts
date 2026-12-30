// Build and tests only. Ask the game for the fixed stone and a unit roof.
import '../../src/headless/page';
import { bannerGeo, buildCryptSteps, buildHeadstoneGeo, gable } from '../../src/world/crypt';
import { sigilPlates } from '../../src/world/standingSigil';
import { Node, type Geometry } from '../../src/engine/api/index.ts';
import type { Court } from './court.ts';

function positions(g: Geometry): number[] {
  if (g.index) throw Error('The Crypt now builds indexed solids');
  return Array.from(g.attributes.position.array);
}

// Keep all the original Float32 bits, including the sign of zero. These
// attributes share the room's existing compressed data table.
function packed(g: Geometry): string {
  const points = g.attributes.position.array;
  if (!(points instanceof Float32Array)) throw Error('Expected Float32 collision positions');
  return Buffer.from(points.buffer, points.byteOffset, points.byteLength).toString('base64');
}

export function shapes(width = 2, height = 1, length = 2): Court {
  const banners: Court['banners'] = {};
  // Record the actual stream. The setup roll for the Crypt's columns is independent.
  const scene = new Node();
  const crypt = buildCryptSteps(scene, undefined, rng => {
    const draws: number[] = [];
    const g = bannerGeo(() => { const roll = rng(); draws.push(roll); return roll; });
    if (!g.index || !draws.length || banners[draws[0]]) throw Error('Ambiguous Crypt banner');
    banners[draws[0]] = [draws.length, packed(g), Array.from(g.index.array)];
    return g;
  });
  for (const _ of crypt) { /* the wall is built in steps */ }
  if (!Object.keys(banners).length) throw Error('No Crypt banners measured');
  const { back, field } = sigilPlates(false);
  const plates = [back, sigilPlates(true).back, field].map(packed);
  return { banners, plates, stone: packed(buildHeadstoneGeo()), roof: positions(gable(width, height, length)) };
}
