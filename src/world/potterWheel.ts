// A low turntable on the front of Kiln End's bench. The wheel, wet pot
// and both supporting hands take their phase from the same workshop clock.
import { HOUSES } from '../data/houses';
import { LitMaterial, Node, mergeGeometries } from '../engine/api/index.ts';
import * as shape from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';
import { lathe } from '../entities/models/shapes';

export const WHEEL_Z = 0.711, WHEEL_TOP = 0.957, CLAY_RADIUS = 0.091;
export const THROW_BEAT = 3.2;

// The head gathers speed, runs free and coasts to its parking mark. The
// integral of a linear ramp gives the turn, so scrubbing time and arriving
// mid-stroke both give the same angle without sending frames over the link.
export function wheelAngle(t: number, duration: number) {
  const spin = 0.8, coast = 1.4;
  // First the palms reach the sides of the wet clay. They give the first turn.
  t = Math.max(0, t - 0.92);
  duration -= 0.92;
  const span = duration - (spin + coast) / 2;
  const progress = t < spin ? 0.5 * t * t / spin
    : t > duration - coast ? span - 0.5 * (duration - t) ** 2 / coast : t - spin / 2;
  return 2 * Math.PI * Math.round(span * 0.54) * progress / span;
}

export function potterWheel() {
  const root = new Node(), head = new Node();
  root.name = 'potter’s bench';
  root.position.set(HOUSES.pottery.half[0] - 1.4, 0, 0);
  root.rotation.y = Math.PI / 2;
  root.add(head);
  head.name = 'throwing wheel';
  head.position.set(0, WHEEL_TOP, WHEEL_Z);
  const wood = new LitMaterial({ color: 0x744125, roughness: 0.86 });
  const clay = new LitMaterial({ color: 0xba694a, roughness: 0.31 });
  const slip = new LitMaterial({ color: 0xe1996c, roughness: 0.33 });
  const wet = new LitMaterial({ color: 0x985039, roughness: 0.22 });
  const iron = new LitMaterial({ color: 0x433935, roughness: 0.67, metalness: 0.48 });
  const bronze = new LitMaterial({ color: 0xc18946, roughness: 0.45, metalness: 0.68 });
  const ring = (r: number, w: number) => shape.torus(r, w, 7, 44).rotateX(Math.PI / 2);
  part(shape.cylinder(0.063, 0.114, 0.084, 24), iron, root, 0, 0.877, WHEEL_Z);
  part(shape.cylinder(0.216, 0.207, 0.043, 44), wood, head, 0, -0.0215);
  part(ring(0.214, 0.004), iron, head, 0, -0.013);
  part(ring(0.182, 0.002), bronze, head);
  const pins = Array.from({ length: 6 }, (_, i) => shape.cylinder(0.006, 0.006, 0.0024, 8)
    .translate(0, 0, 0.197).rotateY(i * Math.PI / 3));
  part(mergeGeometries(pins), bronze, head);
  // A heavy foot, a straight wall to compress with both palms, and a rolled
  // lip turned back into the bowl. The cavity is open right down to its floor.
  const r = CLAY_RADIUS;
  const wall: [number, number][] = [[0, 0], [0.083, 0], [0.094, 0.005], [0.094, 0.012], [0.089, 0.018]];
  // Fine ridges left by the pads of the fingers. Shallow enough for wet
  // clay, strongest near the foot, with a soft fold just under the rim.
  for (let i = 0; i < 13; i++) {
    const y = 0.033 + i * 0.0108;
    wall.push([r - 0.00068, y], [r, y + 0.003], [r - 0.00023, y + 0.006]);
  }
  wall.push([r, 0.176], [0.095, 0.184], [0.096, 0.19], [r, 0.194],
    [0.084, 0.194], [0.079, 0.189], [0.08, 0.178], [0.078, 0.051], [0.071, 0.03], [0.056, 0.022], [0, 0.022]);
  part(lathe(wall, 48), clay, head);
  part(shape.cylinder(0.061, 0.061, 0.002, 32), wet, head, 0, 0.024);
  part(ring(0.043, 0.001), slip, head, -0.006, 0.025, 0.004);
  part(mergeGeometries([0.024, 0.03, 0.168, 0.173].map(y => ring(r, 0.0013).translate(0, y, 0))), slip, head);
  // Clay slurry drying in an uneven arc on the bat makes the speed visible.
  const marks = [0.127, 0.152].map((r, i) => ring(r, 0.0023).scale(1, 0.52, 1).translate(0.006 * (i + 1), 0, 0));
  for (let i = 1; i <= 8; i++) {
    marks.push(shape.sphere(1, 8, 4).scale(0.007, 0.0013, 0.003).translate(0, 0, 0.109 + 0.005 * i).rotateY(0.48 * i));
  }
  part(mergeGeometries(marks), clay, head);
  return { root, head };
}
