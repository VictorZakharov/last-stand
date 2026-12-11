// The Thornwood's dais dressed: its tiers kerbed in old weathered stones, uneven and worn round, a round inlay of pale
// rock laid in broad courses in its middle, and the druids' circle cut into it (a vine between rings, three rings
// woven round a triskele), its lines glowing green in darker channels, a faint light spilled round it and a few
// fireflies drifting off it; the standing stones carved with a line of tallies (`oghamGeo`). Kept plain on purpose:
// the moss cushions, the stones gone to moss, the band of tallies, the vine's leaves and the glowcaps at the stones'
// feet read as clutter (#1353's review).
import {
  AdditiveBlending, Color, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ARENA } from '../data/balance';
import { GROUND_LEVELS } from './ground';
import { limestone, pbrMaterialMaps, rock } from '../core/textures';
import { particles, col } from '../fx/particles';
import { mulberry, rand, TAU } from '../util';
import { runPhase } from './runPhase';
import type { Updater } from './props';
import {
  addTinted, aged, circleAt, circlePictures, courseOutlines, kerbOutlines, line, pavingOutlines, ribbon, ring, slabsTinted, softDisc, weathered, type Draw,
} from './daisKit';

/** the dais's own stream of random numbers (the biome's is never drawn from: every prop placed after would move) */
const SEED = 6151;
/** the kerbs' stones (as the crypt's, `cryptDais.ts`, but rougher: lengths that vary more, wider joints, their edges
 *  worn rounder and their tops not quite level) */
const KERB = { top: 0.6, step: 0.712, length: 1.1, vary: 0.8, joint: 0.035, chamfer: 0.035, uneven: 0.01 };
const PROUD = 0.012;
const RISE = 0.004;
/** the inlay's courses (few and broad, their stones long and even) and its stones' tops over the dais (give or take) */
const INLAY = { radii: [1.0, 2.15, 3.25, 4.3], length: 1.6, vary: 0.35, joint: 0.028 };
const INLAY_RISE = 0.006;
/** the paving between the kerbs and the inlay's circle: loose slabs in rows (m across), laid under the inlay's edge */
const PAVING = { rows: [0.55, 0.95] as const, length: 1.25, vary: 0.7, joint: 0.035, rise: 0.002 };
/** its weather: the moss in blotches this wide, the slabs' own shades, the most moss */
const WEATHER = { seed: 6151, half: ARENA.daisHalf, moss: 0.75, value: 0.13, blotch: 3.4 };
/** the circle's picture (as the crypt's) */
const SPAN = 8.7;
const SIZE = 1024;
const CUT_Y = 0.011;
const GLOW_Y = 0.014;
const SPILL = { span: 10.6, share: 0.1 };

/** The Thornwood's dais dressed on its two tiers (forest.ts builds the tiers and the standing stones); what eases its
 *  circle to the run's calm. */
export function buildForestDais(scene: Node, updaters: Updater[]): (calm: number) => void {
  const rng = mulberry(SEED);
  const h = ARENA.daisHalf, [top, step] = GROUND_LEVELS;
  const stoneMaps = pbrMaterialMaps(rock(17), 1, 1.6);

  // the kerbs: weathered, mossier stones round the top tier's edge, and the step's treads
  const uneven = () => rng() * KERB.uneven;
  // (each stone its own place on the rock's map, its own shade and moss, some chipped or cracked across: the map is
  // a metre, and laid by the world's x and z it repeated every metre along the kerb)
  const look = weathered(rng, WEATHER);
  const topKerb = aged(kerbOutlines(h + PROUD, KERB.top, KERB.length, KERB.vary, KERB.joint, rng), rng, 0.3, 0.12);
  const stepKerb = aged(kerbOutlines(h + 0.7 + PROUD, KERB.step, KERB.length, KERB.vary, KERB.joint, rng), rng, 0.3, 0.12);
  const onTop = (k: number) => k < topKerb.length;
  addTinted(
    scene,
    slabsTinted(
      [...topKerb, ...stepKerb], (k) => (onTop(k) ? top + RISE : step + RISE) + uneven(), KERB.chamfer,
      (k) => (onTop(k) ? top - step + RISE + 0.01 : step + RISE + 0.02), 0.8, look, 5,
    ),
    0x86927a, 'forest dais kerbs', (color) => new LitMaterial({ ...stoneMaps, color, roughness: 0.95 }),
  );

  // the inlay: plain pale stone in broad courses (the limestone the crypt's inlay is cut from, its maps shared: the
  // rock's moss and lichen on it too speckled the whole dais, and the circle was lost in them)
  const inlayMaps = pbrMaterialMaps(limestone(11), 2, 1.6);
  addTinted(
    scene,
    slabsTinted(
      aged(courseOutlines(INLAY, rng), rng, 0.25, 0.1), () => top + INLAY_RISE + rng() * 0.004, 0.02, 0.03, 0.55,
      weathered(rng, { ...WEATHER, seed: 6152, moss: 0.35, value: 0.1, blotch: 2.4 }), 3,
    ),
    0x9a9e8e, 'forest dais inlay', (color) => new LitMaterial({ ...inlayMaps, color, roughness: 0.9 }),
  );
  // the paving: loose flagstones of the rock, laid in rows round the inlay, no two the same
  addTinted(
    scene,
    slabsTinted(
      aged(pavingOutlines(h - KERB.top, INLAY.radii[3] + 0.05, PAVING.length, PAVING.vary, PAVING.joint, PAVING.rows, rng), rng, 0.3, 0.15),
      () => top + PAVING.rise + rng() * 0.003, 0.02, 0.03, 0.7, weathered(rng, WEATHER), 6,
    ),
    0x848e78, 'forest dais paving', (color) => new LitMaterial({ ...stoneMaps, color, roughness: 0.95 }),
  );

  // the circle: its channels darkening the stone, its lines glowing in them, the light spilled round it
  const { glow, cut } = circlePictures(SPAN, SIZE, (d, w) => paintCircle(d, w), SEED);
  const plane = (span: number, y: number, mat: Material, order: number) => {
    const m = new Mesh(shapes.plane(span, span).rotateX(-Math.PI / 2), mat);
    m.position.y = top + y;
    m.renderOrder = order;
    scene.add(m);
  };
  const spillMat = new UnlitMaterial({ map: softDisc(), color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false });
  plane(SPILL.span, CUT_Y - 0.002, spillMat, 0);
  plane(SPAN, CUT_Y, new UnlitMaterial({ map: cut, color: 0x000000, transparent: true, opacity: 0.7, depthWrite: false }), 1);
  const runeMat = new UnlitMaterial({ map: glow, color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false });
  plane(SPAN, GLOW_Y, runeMat, 2);

  const eased = runPhase({ calm: 0, flies: 0 });
  let calmTarget = 0;
  const lit = new Color();
  updaters.push((dt, t) => {
    eased.calm += (calmTarget - eased.calm) * Math.min(1, dt * 2);
    const calm = eased.calm;
    const pulse = 0.55 + Math.sin(t * 1.3) * 0.15;
    lit.setRGB(0.35, 1.0, 0.45).multiplyScalar(pulse * (0.5 + calm * 0.8));
    runeMat.color.copy(lit);
    spillMat.color.copy(lit).multiplyScalar(SPILL.share);
    // a few fireflies drifting up off the circle, a few more as the run calms
    eased.flies += dt * (0.5 + calm * 0.8);
    while (eased.flies > 1) {
      eased.flies -= 1;
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 4;
      particles.glow.spawn({
        x: Math.cos(a) * r, y: top + rand(0.1, 0.6), z: Math.sin(a) * r,
        vx: rand(-0.15, 0.15), vy: rand(0.08, 0.25), vz: rand(-0.15, 0.15),
        life: rand(2.5, 4), size: rand(0.03, 0.05), sizeEnd: 0.015, color: col(0xb8ff70, 1.4), colorEnd: col(0x3a9a40, 0.3), alpha: 0.85,
      });
    }
  });
  return (v: number) => { calmTarget = v; };
}

/** The Thornwood's circle (m about its middle): a double ring, a vine between it and a ring, three rings woven round the
 *  middle, and a triskele in a ring at its heart. */
function paintCircle(d: Draw, w: (m: number) => number): void {
  ring(d, 4.08, w(0.036));
  ring(d, 3.96, w(0.014));
  ring(d, 3.46, w(0.026));
  // the vine: a wave round the circle
  const waves = 14, vine: [number, number][] = [];
  for (let i = 0; i <= 420; i++) {
    const a = (i / 420) * TAU, r = 3.12 + (0.12 + 0.03 * Math.sin(a * 3 + 0.7)) * Math.sin(a * waves + 0.35 * Math.sin(a * 5)) + 0.03 * Math.sin(a * 4 + 1.3);
    vine.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  line(d, vine, w(0.024));
  ring(d, 2.78, w(0.02));
  // three rings woven round the middle
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU - Math.PI / 2;
    circleAt(d, Math.cos(a) * (0.95 + (d.rng() - 0.5) * 0.06), Math.sin(a) * (0.95 + (d.rng() - 0.5) * 0.06), 1.3 + (d.rng() - 0.5) * 0.08, w(0.03));
  }
  ring(d, 0.8, w(0.022));
  // the triskele: three arms out of the middle, each curling into a spiral
  for (let k = 0; k < 3; k++) {
    const phi = (k / 3) * TAU - Math.PI / 2 + (d.rng() - 0.5) * 0.12, size = 0.36 * (0.94 + d.rng() * 0.12), curl = 3.2 + (d.rng() - 0.5) * 0.5;
    const cx = Math.cos(phi) * size, cz = Math.sin(phi) * size, arm: [number, number][] = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80, r = size * (1 - t * 0.85), a = phi + Math.PI + t * curl * Math.PI;
      arm.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    line(d, arm, w(0.026));
  }
}

/** how the tallies run up a standing stone's face: from (m), to, the stem's and the strokes' widths, a stroke's reach
 *  either side of the stem (m), the strokes' spacing in a group and the gap between groups */
const TALLIES = { from: 1.0, to: 3.4, stem: 0.03, stroke: 0.028, reach: 0.11, apart: 0.065, gap: 0.14 };

/**
 * A line of tallies up a standing stone's face toward angle `a` (in its frame): a stem and groups of strokes across it,
 * laid on its face by `onFace(y, a, off)` (a point `off` out from its face at height y toward angle a). `seed` its own.
 */
export function oghamGeo(onFace: (y: number, a: number, off: number) => Vec3, a: number, seed: number): Geometry {
  const rng = mulberry(seed), off = 0.006, parts: Geometry[] = [];
  const outAt = (p: Vec3) => new Vec3(p.x, 0, p.z).normalize();
  const lay = (pts: Vec3[], width: number) => parts.push(ribbon(pts, pts.map(outAt), width));
  const stem: Vec3[] = [];
  for (let y = TALLIES.from; y <= TALLIES.to + 1e-6; y += 0.1) stem.push(onFace(y, a, off));
  lay(stem, TALLIES.stem);
  let y = TALLIES.from + 0.12;
  while (y < TALLIES.to - 0.1) {
    const n = 1 + Math.floor(rng() * 5), kind = Math.floor(rng() * 4);
    for (let k = 0; k < n && y < TALLIES.to - 0.05; k++, y += TALLIES.apart) {
      // the stroke's reach round the stone, as an angle at its radius there
      const r = Math.hypot(stem[0].x, stem[0].z), da = TALLIES.reach / r;
      const [a0, a1, y0, y1] = kind === 0 ? [a, a + da, y, y] : kind === 1 ? [a - da, a, y, y]
        : kind === 2 ? [a - da, a + da, y, y] : [a - da, a + da, y - 0.05, y + 0.05];
      lay([0, 0.5, 1].map((t) => onFace(y0 + (y1 - y0) * t, a0 + (a1 - a0) * t, off)), TALLIES.stroke);
    }
    y += TALLIES.gap;
  }
  return mergeGeometries(parts);
}
