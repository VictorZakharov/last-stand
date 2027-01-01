// Lunaveil's wings painted as one map, made as her wave loads her (`readyMap` in textures.ts): the forewing on its left
// half, the hindwing on its right, the hindwing's streamer along the right half's foot. In each, u runs out from the
// shoulder to the fringe and v from the leading edge to the trailing one, so a vein is a line of one v.
import { clamp } from '../util';
import { fract, latticeFbm, latticeNoise, mix, smoothstep } from './patterns';
import type { PBRSample } from './pbr';

type Colour = readonly [number, number, number];
type Surface = (u: number, v: number, out: PBRSample) => void;

/** where each part lies on the map (its left, top, width and height, shares), inside its own edges */
export const WING_MAP = {
  fore: [0.006, 0.006, 0.486, 0.988],
  hind: [0.508, 0.006, 0.486, 0.8],
  trail: [0.508, 0.83, 0.486, 0.16],
} as const;
/** the veins of each wing, fanned out from its shoulder */
export const VEINS = { fore: 9, hind: 7 } as const;

const NIGHT: Colour = [0.055, 0.05, 0.14];
const GOLD: Colour = [0.93, 0.68, 0.32];
const PEARL: Colour = [0.95, 0.95, 0.84];
/** each wing's own colours: at the shoulder, across its middle, towards its margin */
const FORE = {
  root: [0.1, 0.12, 0.33], middle: [0.2, 0.66, 0.62], pale: [0.6, 0.93, 0.8], margin: [0.24, 0.16, 0.42],
} as const;
const HIND = {
  root: [0.17, 0.1, 0.36], middle: [0.46, 0.28, 0.7], pale: [0.83, 0.62, 0.9], margin: [0.13, 0.2, 0.4],
} as const;
/** each wing's moon: where it lies, its radius (m), and the metres a whole u and a whole v are there */
export const EYES = {
  fore: { u: 0.6, v: 0.43, radius: 0.4, along: 2.45, across: 1.75 },
  hind: { u: 0.6, v: 0.42, radius: 0.31, along: 1.9, across: 1.9 },
} as const;

/** `from` turned towards `to` by `share`. */
function towards(from: number[], to: Colour, share: number): void {
  for (let i = 0; i < 3; i++) from[i] = mix(from[i], to[i], share);
}

/** 1 on a line `off` away from 0 no wider than `wide`, softened at its edges. */
const line = (off: number, wide: number, soft: number): number => 1 - smoothstep(wide, wide + soft, Math.abs(off));

export function moonWingSurface(): Surface {
  const mottle = latticeFbm(9, 9, 731, 3), fray = latticeNoise(48, 48, 732), scale = latticeNoise(170, 230, 733);
  const paint = [0, 0, 0];

  /** the moon set in a wing: a dark disc in rings of gold and pearl, a crescent alight in it */
  function moon(u: number, v: number, eye: typeof EYES['fore'] | typeof EYES['hind']): number {
    const out = (u - eye.u) * eye.along / eye.radius, down = (v - eye.v) * eye.across / eye.radius;
    const far = Math.hypot(out, down * 0.92);
    towards(paint, PEARL, 0.55 * (1 - smoothstep(1, 1.55, far)));
    towards(paint, NIGHT, 1 - smoothstep(0.96, 1.02, far));
    towards(paint, GOLD, line(far - 0.84, 0.045, 0.04));
    towards(paint, [0.1, 0.3, 0.46], 1 - smoothstep(0.62, 0.7, far));
    // (fine rays round the iris, as a moth's eyespot has)
    const ray = 0.5 + 0.5 * Math.cos(Math.atan2(down, out + 1e-4) * 26);
    towards(paint, [0.36, 0.86, 0.84], 0.55 * ray * smoothstep(0.3, 0.6, far) * (1 - smoothstep(0.58, 0.66, far)));
    const crescent = (1 - smoothstep(0.42, 0.47, far)) * smoothstep(0.38, 0.43, Math.hypot(out - 0.2, down + 0.1));
    towards(paint, NIGHT, 1 - smoothstep(0.44, 0.49, far));
    towards(paint, [1, 0.98, 0.86], crescent);
    return 1 - smoothstep(0.9, 1.1, far);
  }

  function wing(u: number, v: number, hind: boolean, out: PBRSample): void {
    const tones = hind ? HIND : FORE;
    const veins = VEINS[hind ? 'hind' : 'fore'];
    const at = v * veins;
    // (how near a vein, 0 on it to 1 half way to the next; every second one forks before the margin)
    const cell = Math.abs(fract(at) - 0.5) * 2;
    const between = 1 - cell;
    const fork = Math.abs(fract(at + 0.5) - 0.5) * 2;
    const cloud = mottle(u, v) - 0.5;
    const wave = u + 0.05 * cloud + 0.035 * (between - 0.5) + 0.03 * Math.sin(v * 9);
    paint[0] = tones.root[0];
    paint[1] = tones.root[1];
    paint[2] = tones.root[2];
    towards(paint, tones.middle, smoothstep(0.14, 0.42, wave));
    towards(paint, tones.pale, smoothstep(0.36, 0.72, wave + 0.12 * (between - 0.5)) * 0.8);
    // (two fine wavy lines cross the wing, a dark one with its pale echo)
    towards(paint, NIGHT, 0.75 * line(wave - 0.3, 0.006, 0.012));
    towards(paint, PEARL, 0.7 * line(wave - 0.325, 0.006, 0.014));
    const eye = moon(u, v, EYES[hind ? 'hind' : 'fore']);
    // the margin: a dusk band whose inner edge hangs in scallops between the veins, a gold thread, small moons in it
    const scallop = 0.045 * between ** 1.4;
    const band = smoothstep(0.79, 0.835, u + scallop);
    towards(paint, tones.margin, band);
    towards(paint, GOLD, 0.95 * line(u + scallop - 0.825, 0.005, 0.01));
    towards(paint, NIGHT, 0.55 * line(u + scallop - 0.8, 0.008, 0.014));
    const bead = Math.hypot((u - 0.893) * 2.6, (fract(at) - 0.5) / veins * 1.8) / 0.055;
    towards(paint, PEARL, 1 - smoothstep(0.75, 1, bead));
    // (the leading edge is a stout gold rib; the fringe pale hairs over the dark)
    towards(paint, GOLD, (1 - smoothstep(0.012, 0.03, v)) * smoothstep(0.02, 0.2, u));
    const hairs = fray(u * 0.2, v);
    towards(paint, NIGHT, 0.8 * smoothstep(0.935, 0.95, u));
    towards(paint, PEARL, 0.75 * smoothstep(0.962, 0.985, u + 0.03 * (hairs - 0.5)));
    // the veins, dark in a pale bed, thinner as they run out
    const reach = Math.max(0.12, u) * 1.6;
    const vein = Math.max(line(cell - 1, 0.03 / reach, 0.07 / reach),
      0.8 * smoothstep(0.55, 0.7, u) * line(fork - 1, 0.02 / reach, 0.05 / reach)) * (1 - 0.85 * eye);
    towards(paint, NIGHT, 0.6 * vein * (1 - 0.5 * smoothstep(0.85, 1, u)));
    // (rows of tiny scales lying outward)
    const rows = Math.abs(fract(u * 74 + 0.4 * scale(u, v)) - 0.5) * 2;
    const grain = 0.86 + 0.16 * scale(u, v) + 0.08 * rows + 0.22 * cloud;
    out.r = clamp(paint[0] * grain, 0, 1);
    out.g = clamp(paint[1] * grain, 0, 1);
    out.b = clamp(paint[2] * grain, 0, 1);
    out.h = 0.55 * vein + 0.05 * rows + 0.12 * between * (1 - eye) + (v < 0.03 ? 0.5 : 0);
    out.rough = clamp(0.5 + 0.2 * vein - 0.12 * eye, 0, 1);
  }

  /** the streamer, `u` down its length, `v` across it: pale, a dark rib down its middle, a gold-ringed end */
  function trail(u: number, v: number, out: PBRSample): void {
    const off = Math.abs(v - 0.5) * 2;
    [paint[0], paint[1], paint[2]] = HIND.middle;
    towards(paint, HIND.pale, 0.75 * smoothstep(0.15, 0.6, u + 0.1 * (mottle(u, v) - 0.5)));
    towards(paint, FORE.pale, 0.7 * smoothstep(0.55, 0.95, u));
    towards(paint, GOLD, 0.9 * line(off - 0.72, 0.03, 0.08));
    towards(paint, NIGHT, 0.75 * smoothstep(0.82, 0.92, off));
    towards(paint, NIGHT, 0.55 * line(off, 0.04, 0.08));
    const end = Math.hypot((u - 0.88) * 7.5, off * 1.05);
    towards(paint, NIGHT, 1 - smoothstep(0.55, 0.62, end));
    towards(paint, [1, 0.98, 0.86], 1 - smoothstep(0.3, 0.38, end));
    out.r = paint[0];
    out.g = paint[1];
    out.b = paint[2];
    out.h = 0.5 * line(off, 0.05, 0.2);
    out.rough = 0.55;
  }

  return (x, y, out) => {
    const [part, box] = x < 0.5 ? ['fore', WING_MAP.fore] as const
      : y < 0.818 ? ['hind', WING_MAP.hind] as const : ['trail', WING_MAP.trail] as const;
    const u = clamp((x - box[0]) / box[2], 0, 1), v = clamp((y - box[1]) / box[3], 0, 1);
    if (part === 'trail') trail(u, v, out);
    else wing(u, v, part === 'hind', out);
  };
}
