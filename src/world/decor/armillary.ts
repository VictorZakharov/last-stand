// The Brass Armillary (data/decor.ts, a grand piece): a great armillary sphere: a fixed horizon ring on three scrolled legs
// over a turned walnut foot, inside it the meridian, the equator, the ecliptic with its twelve gilt zodiac studs and the two
// colures, all graduated and turning on a leaning axis through a little painted earth, a gilt sun on an arm.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';
import { mapMaterial } from './globe';

/** the sphere's radius (m), its middle's height over the foot, the axis's lean (rad) */
const R = 0.1;
const MIDDLE = 0.2;
const LEAN = 0.41;
/** how far out the sun stands on its arm (m) */
const SUN = 0.06;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the foot: a turned walnut base with a brass band, a baluster column up to the horizon's cross)
  part(g, turned([[0, 0], [0.09, 0], [0.095, 0.008], [0.09, 0.016], [0.06, 0.024], [0.04, 0.04], [0.026, 0.056], [0.03, 0.07],
    [0.022, 0.086], [0.014, 0.11], [0, 0.11]], 28), F.walnut);
  ring(g, 0.0945, 0.0035, F.brass, [0, 0.01, 0]);
  ring(g, 0.03, 0.004, F.brass, [0, 0.07, 0]);
  // (the horizon ring and three scrolled legs from the column's top out to it)
  const horizon = MIDDLE - 0.025;
  ring(g, R + 0.012, 0.0045, F.brass, [0, horizon, 0], [0, 0], 48);
  ring(g, R + 0.012, 0.0022, F.gold, [0, horizon + 0.005, 0], [0, 0], 48);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.5;
    const out = Math.sin(a), deep = Math.cos(a);
    line(g, [out * 0.02, 0.1, deep * 0.02], [out * (R * 0.55), 0.13, deep * (R * 0.55)], 0.005, F.brass, 7);
    line(g, [out * (R * 0.55), 0.13, deep * (R * 0.55)], [out * (R + 0.012), horizon, deep * (R + 0.012)], 0.0045, F.brass, 7);
    part(g, shapes.sphere(0.008, 8, 6), F.gold, [out * (R * 0.55), 0.13, deep * (R * 0.55)]);
  }
  // (the sphere's rings on the leaning axis)
  const axis = new Node();
  axis.position.set(0, MIDDLE, 0);
  axis.rotation.z = LEAN;
  g.add(axis);
  part(axis, shapes.torus(R, 0.0042, 6, 48), F.brass);
  part(axis, shapes.torus(R - 0.002, 0.0028, 6, 48), F.gold, [0, 0, 0], [0, Math.PI / 2, 0]);
  part(axis, shapes.torus(R - 0.012, 0.0034, 6, 48).rotateX(Math.PI / 2), F.brass);
  part(axis, shapes.torus(R - 0.004, 0.0034, 6, 48).rotateX(Math.PI / 2), F.gold, [0, 0, 0], [0.41, 0, 0]);
  // (graduations along the equator and the meridian, studs for the twelve houses of the zodiac)
  for (let k = 0; k < 36; k++) {
    const a = k * Math.PI / 18;
    part(axis, shapes.box(0.0025, 0.0025, 0.012), F.gold, [Math.sin(a) * (R - 0.012), 0, Math.cos(a) * (R - 0.012)], [0, a, 0]);
    part(axis, shapes.box(0.0025, 0.01, 0.0025), F.gold, [Math.sin(a) * R, Math.cos(a) * R, 0.004], [0, 0, -a]);
  }
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, r = R - 0.004;
    const z = Math.cos(a) * r;
    part(axis, shapes.sphere(0.0048, 8, 6), F.ruby, [Math.sin(a) * r, -z * Math.sin(0.41), z * Math.cos(0.41)]);
  }
  // (the polar axis through it, its caps, the little earth in the middle and the sun on its arm)
  line(axis, [0, -R - 0.03, 0], [0, R + 0.03, 0], 0.0035, F.brass, 8);
  for (const s of [-1, 1]) part(axis, shapes.sphere(0.009, 8, 6), F.gold, [0, s * (R + 0.032), 0]);
// (the earth painted with the brass globe's own map: blobs of land laid on a ball stood off it and cut into it)
  part(axis, shapes.sphere(0.02, 24, 16), mapMaterial());
  // (the sun on its arm, well inside the rings: on the ring it sank into it, from play: "overlapping")
  line(axis, [0, 0, 0], [SUN, 0, 0], 0.0018, F.brass, 5);
  part(axis, shapes.sphere(0.011, 16, 12), F.gold, [SUN, 0, 0]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    part(axis, shapes.cone(0.003, 0.009, 5), F.gold, [SUN + Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0], [0, 0, a - Math.PI / 2]);
  }
}
