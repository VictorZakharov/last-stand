// The wick and the wax stay on Honeycomb's worktable between shifts. The
// tabletop faces the same way as its worker, with the near edge at z = .425.
import { HOUSES } from '../data/houses';
import { LitMaterial, Node, mergeGeometries } from '../engine/api/index.ts';
import * as shape from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';

const board = 0.835;
export const WAX_RADIUS = 0.031;
export const WAX_TOP = board + 2 * WAX_RADIUS;
export const WAX_STROKE = 0.074;
export const WAX_BEAT = 0.8;
export const WAX_START = 0.649;

// A cylinder rolling between a fixed board and a moving palm travels half
// as far as the hand. Leave a beat to settle, and finish exactly at rest.
export function waxTravel(t: number, duration: number) {
  const at = Math.min(Math.max(0, duration - 2 * WAX_BEAT), Math.max(0, t - WAX_BEAT));
  return 0.5 * WAX_STROKE * (1 - Math.cos(Math.PI * at / WAX_BEAT));
}

export function candleBench() {
  const radius = WAX_RADIUS;
  const root = new Node(), candle = new Node();
  root.name = 'chandler’s bench';
  root.position.set(HOUSES.apiary.half[0] - 1.4, board, 0);
  root.rotation.y = Math.PI / 2;
  root.add(candle);
  candle.name = 'rolled beeswax';
  const wax = new LitMaterial({ color: 0xe69b39, roughness: 0.47 });
  const rim = new LitMaterial({ color: 0xffce70, roughness: 0.58 });
  const flax = new LitMaterial({ color: 0xede4c3, roughness: 0.93 });
  const across = (r: number, length: number) => shape.cylinder(r, r, length, 28).rotateZ(Math.PI / 2);
  part(across(radius, 0.373), wax, candle);
  part(across(0.0023, 0.435), flax, candle, -0.011);
  // A visible overlap turns with the roll. Two grooves on the ends expose
  // the edges of the coiled sheet around the core.
  part(shape.roundedBox(0.37, 0.002, 0.006, 2, 0.0008), rim, candle, 0, radius, 0);
  part(mergeGeometries([-1, 1].flatMap(s => [0.014, 0.026].map(r =>
    shape.torus(r, 0.0013, 5, 20).rotateY(Math.PI / 2).translate(0.1865 * s, 0, 0)))), rim, candle);
  function roll(travel: number) {
    candle.position.set(0, radius, WAX_START - travel);
    candle.rotation.x = -travel / radius;
  }
  roll(0);
  return { root, candle, roll };
}
