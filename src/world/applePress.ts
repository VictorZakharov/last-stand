// Russet House. The press and both fists share one stroke. The ratchet
// advances the screw only on the downstroke and holds while the bar returns.
import { HOUSES } from '../data/houses';
import { LitMaterial, Node, mergeGeometries } from '../engine/api/index.ts';
import * as shape from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';
import { lathe } from '../entities/models/shapes';
import { preparedFor, type Errand } from './neighbourDay';

export const GRIP_X = 0.119, GRIP_RADIUS = 0.015, PIVOT_Y = 1.062, PIVOT_Z = 0.622, LEVER = 0.204;
export const PRESS_START = 1.1;
const ease = (v: number) => { v = Math.max(0, Math.min(v, 1)); return v * v * (3 - 2 * v); };
const times = (duration: number) => duration > 8 ? 5 : 2;
export const pressPeriod = (duration: number) => (duration - PRESS_START * 2) / times(duration);
const FLOW_START = 0.254, FLOW_END = 0.756, FALL = 0.139;
// Both game and studio sample crossings of the same two events per stroke.
export function pressSounds(before: number, now: number, duration: number, sound: (at: number, splash: boolean) => void) {
  const period = pressPeriod(duration);
  for (let i = 0; i < times(duration); i++) {
    const start = PRESS_START + period * i;
    if (start > now) break;
    const load = start + period * 0.13, hit = start + period * FLOW_START + FALL;
    if (before < load && now >= load) sound(load, false);
    if (before < hit && now >= hit) sound(hit, true);
  }
}
export function pressStroke(t: number, duration: number) {
  const cycle = Math.min(times(duration), Math.max(0, t - PRESS_START) / pressPeriod(duration));
  const n = Math.floor(cycle), u = cycle - n;
  const down = ease((u - 0.06) / 0.45), load = down * (1 - ease((u - 0.63) / 0.32));
  const angle = 0.362 - load * 0.884;
  const flow = ease((u - FLOW_START) / 0.204) * ease((FLOW_END - u) / 0.146);
  const elapsed = (u - FLOW_START) * pressPeriod(duration);
  const fall = Math.min(1, Math.max(0, elapsed / FALL));
  // Finish the rise before the thin tail fades below the visibility threshold.
  const fill = ease((elapsed - FALL) / ((FLOW_END - FLOW_START) * pressPeriod(duration) - FALL - 0.04));
  return { load, angle, flow, fall, filled: (n + fill) / times(duration), turns: (n + down) / times(duration) };
}

export function applePress() {
  const root = new Node(), bar = new Node(), screw = new Node(), swing = new Node();
  root.position.set(1.4 - HOUSES.orchard.half[0], 0, 0);
  root.rotation.y = -Math.PI / 2;
  root.name = 'cider press';
  bar.name = 'press handle';
  screw.name = 'press screw';
  root.add(screw);
  root.add(swing);
  swing.position.set(0, PIVOT_Y, PIVOT_Z);
  swing.add(bar);
  bar.position.z = -LEVER;
  const dark = new LitMaterial({ color: 0x473934, roughness: 0.5, metalness: 0.46 });
  const bronze = new LitMaterial({ color: 0xc38b3e, roughness: 0.4, metalness: 0.68 });
  const oak = new LitMaterial({ color: 0x854122, roughness: 0.66 });
  const rind = new LitMaterial({ color: 0xaa6035, roughness: 0.76 });
  const glaze = new LitMaterial({ color: 0x427969, roughness: 0.24 });
  const cider = new LitMaterial({ color: 0xf1a033, roughness: 0.15 });
  const froth = new LitMaterial({ color: 0xffde96, roughness: 0.26 });
  const crossbar = (r: number, length: number) => shape.cylinder(r, r, length, 16).rotateZ(Math.PI / 2);
  const ring = (r: number, w: number) => shape.torus(r, w, 6, 30).rotateX(Math.PI / 2);

  // A capped axle and two pawls on the front face of the staved barrel.
  part(crossbar(0.028, 0.18), dark, root, 0, PIVOT_Y, PIVOT_Z);
  part(shape.roundedBox(0.044, 0.039, LEVER, 2, 0.008), dark, swing, 0, 0, -LEVER / 2);
  part(crossbar(0.012, 0.354), dark, bar);
  for (const s of [-1, 1]) {
    part(shape.roundedBox(0.028, 0.155, 0.086, 2, 0.009), dark, root, s * 0.066, PIVOT_Y, PIVOT_Z + 0.036);
    part(crossbar(0.034, 0.014), bronze, root, s * 0.09, PIVOT_Y, PIVOT_Z);
    part(crossbar(0.012, 0.019), dark, root, s * 0.095, PIVOT_Y, PIVOT_Z);
    part(crossbar(GRIP_RADIUS, 0.114), oak, bar, s * GRIP_X);
    for (const edge of [-1, 1]) part(crossbar(0.019, 0.008), bronze, bar, s * GRIP_X + edge * 0.057);
  }

  // The screw and lid sit in the original frame behind the new lever.
  screw.position.z = 0.93;
  part(shape.cylinder(0.048, 0.048, 0.83, 18), dark, screw, 0, 1.685);
  const thread = Array.from({ length: 10 }, (_, i) => ring(0.053, 0.007).rotateZ(0.18).translate(0, 1.34 + i * 0.05, 0));
  part(mergeGeometries(thread), bronze, screw);
  part(crossbar(0.026, 0.73), oak, screw, 0, 2.064);
  part(shape.cylinder(0.244, 0.244, 0.065, 36), rind, screw, 0, 1.2825);
  part(ring(0.23, 0.005), bronze, screw, 0, 1.315);
  part(shape.cylinder(0.088, 0.115, 0.04, 20), dark, screw, 0, 1.334);

  // A glazed cup by the front stave. Keep the outlet to one side of both hands.
  const X = 0.276, Z = 0.544, Y = 1.022;
  part(crossbar(0.071, 0.062), dark, root, 0.252, Y + 0.038, 0.835);
  part(crossbar(0.05, 0.045), bronze, root, 0.287, Y + 0.038, 0.835);
  part(crossbar(0.019, 0.009), dark, root, 0.31, Y + 0.038, 0.835);
  part(shape.cylinder(0.025, 0.025, 0.318, 12).rotateX(Math.PI / 2), bronze, root, X, Y + 0.038, Z + 0.149);
  for (const offset of [0.046, 0.218]) {
    part(shape.cylinder(0.029, 0.029, 0.016, 16).rotateX(Math.PI / 2), dark, root, X, Y + 0.038, Z + offset);
  }
  part(shape.cylinder(0.022, 0.018, 0.056, 15), bronze, root, X, Y + 0.028, Z);
  part(ring(0.018, 0.003), dark, root, X, Y + 0.003, Z);
  part(shape.sphere(0.025, 12, 8), bronze, root, X, Y + 0.038, Z);
  const profile: [number, number][] = [[0, 0], [0.041, 0], [0.052, 0.013], [0.065, 0.082],
    [0.066, 0.1], [0.059, 0.103], [0.053, 0.08], [0.044, 0.018], [0, 0.018]];
  part(lathe(profile, 36), glaze, root, X, 0.835, Z);
  part(ring(0.063, 0.003), froth, root, X, 0.936, Z);
  part(shape.torus(0.027, 0.006, 7, 16), glaze, root, X + 0.067, 0.893, Z);
  const juice = part(shape.cylinder(1, 1, 0.012, 30), cider, root, X, 0.86, Z);
  juice.name = 'cider in cup';
  const stream = part(shape.cylinder(0.006, 0.0046, 1, 10), cider, root, X, 0.96, Z);
  stream.name = 'pressed juice';
  const ripple = part(ring(0.021, 0.002), froth, root, X, 0.86, Z);
  const skin = part(ring(0.046, 0.0022), froth, root, X, 0.86, Z);

  function update(e?: Errand, time = 0, hour = 12) {
    const t = e?.at ?? 0;
    const stroke = pressStroke(t, e?.duration ?? 8);
    swing.rotation.x = stroke.angle;
    const turns = stroke.turns * (1 - ease((t - (e?.duration ?? 8) + 0.94) / 0.92));
    screw.rotation.y = turns * Math.PI * 2;
    screw.position.y = -0.048 * turns;
    const filled = e ? stroke.filled : preparedFor('orchard', time, hour) ? 0 : 1;
    const top = 0.875 + 0.047 * filled;
    const radius = 0.046 + (top - 0.875) * 0.204;
    juice.position.y = top - 0.006;
    juice.scale.set(radius, 1, radius);
    skin.position.y = top;
    skin.scale.setScalar((radius - 0.004) / 0.046);
    const width = Math.sqrt(stroke.flow) * (1 + 0.08 * Math.sin(t * 44));
    stream.visible = stroke.flow > 0.001;
    ripple.visible = stream.visible && stroke.fall === 1;
    const length = (Y - top) * stroke.fall ** 2;
    stream.scale.set(width, length, width);
    stream.position.y = Y - length / 2;
    ripple.position.y = top;
    ripple.scale.setScalar(width * (1.12 + 0.53 * Math.sin(t * 21)));
  }
  update();
  return { root, work: bar, update };
}
