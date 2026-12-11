// The crypt's dais dressed: its tiers kerbed in honed granite, a round inlay of grey limestone laid in courses in its
// middle, ringed by a band of old bronze, and the summoning circle cut into it, its lines glowing in channels darker
// than the stone round them, a faint light spilled round it and motes rising off it; the obelisks' faces carved with
// columns of glyphs in the dais's script (`obeliskGlyphs`). Kept dim on purpose: the inlay a shade over the slate and
// the circle no brighter than main's (the paler inlay and the brighter glow read as too bright, #1353's review).
import {
  AdditiveBlending, Color, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ARENA } from '../data/balance';
import { GROUND_LEVELS } from './ground';
import { limestone, pbrMaterialMaps } from '../core/textures';
import { particles, col } from '../fx/particles';
import { mulberry, rand, TAU } from '../util';
import { runPhase } from './runPhase';
import {
  addTinted, aged, band, circleAt, circlePictures, courseOutlines, glyph, kerbOutlines, line, pavingOutlines, ribbon, ring, slabsTinted, softDisc, strokesAt, weathered,
  type Draw, type Stroke,
} from './daisKit';
import type { Updater } from './props';

/** the dais's own stream of random numbers (the biome's is never drawn from: every prop placed after would move) */
const SEED = 9173;
/** the kerbs' stones: the top tier's band (m in from its side) and the step's, a stone's length, the joints */
const KERB = { top: 0.55, step: 0.712, length: 1.3, vary: 0.5, joint: 0.02, chamfer: 0.018 };
/** how far the kerbs' faces stand proud of the tiers' sides (flush, they'd fight them) and their tops over the tiers'
 *  (4 mm: under a foot's notice, and the tiers' slate shows only in their joints) */
const PROUD = 0.012;
const RISE = 0.004;
/** the inlay's courses (the first radius the middle stone's), its top over the dais (m), its chamfer and its band */
const INLAY = { radii: [0.75, 1.5, 2.25, 2.95, 3.6, 4.15], length: 0.95, vary: 0.5, joint: 0.022 };
const INLAY_RISE = 0.006;
/** the paving between the kerbs and the band: loose slabs of the inlay's limestone in rows (slate's strata read as planks), laid under the band's edge */
const PAVING = { rows: [0.5, 0.85] as const, length: 1.1, vary: 0.7, joint: 0.03, rise: 0.002 };
/** its weather: no moss in the crypt, the slabs' own shades and a slow grime in blotches this wide */
const WEATHER = { seed: 9173, half: ARENA.daisHalf, moss: 0, value: 0.14, blotch: 3 };
const BAND = { from: 4.15, to: 4.27, rise: 0.009 };
/** the circle's picture: metres across, its glow's pixels (its channels' are half), and its lines' heights over the
 *  dais, the channels under the glow */
const SPAN = 8.7;
const SIZE = 1024;
const CUT_Y = 0.011;
const GLOW_Y = 0.014;
/** the light it seems to spill: how far across, how strong against the lines */
const SPILL = { span: 10.6, share: 0.07 };
/** the heptagram's points' radius (m) */
const STAR = 3.45;

/** The crypt's dais dressed on its two tiers (crypt.ts builds the tiers); what eases its circle to the run's calm. */
export function buildCryptDais(scene: Node, kerbMat: Material, updaters: Updater[]): (calm: number) => void {
  const rng = mulberry(SEED);
  const h = ARENA.daisHalf, [top, step] = GROUND_LEVELS;

  // the kerbs: the top tier's band of granite round its edge, and the step's treads
  // (each stone its own place on the granite's map and its own shade: laid by the world's x and z the map repeated
  // every half metre, and a few stones are chipped or cracked)
  const look = weathered(rng, WEATHER);
  const topKerb = aged(kerbOutlines(h + PROUD, KERB.top, KERB.length, KERB.vary, KERB.joint, rng), rng, 0.2, 0.08);
  const stepKerb = aged(kerbOutlines(h + 0.7 + PROUD, KERB.step, KERB.length, KERB.vary, KERB.joint, rng), rng, 0.2, 0.08);
  const onTop = (k: number) => k < topKerb.length;
  addTinted(
    scene,
    slabsTinted(
      [...topKerb, ...stepKerb], (k) => (onTop(k) ? top : step) + RISE, KERB.chamfer,
      (k) => (onTop(k) ? top - step + RISE : step + RISE + 0.01), 0.5, look, 4,
    ),
    0xffffff, 'crypt dais kerbs',
    (tint) => {
      // (a copy of the plinths' granite, its colour taken by the stones' tint)
      const m = kerbMat.clone() as LitMaterial;
      m.color.r *= tint.r; m.color.g *= tint.g; m.color.b *= tint.b;
      return m;
    },
  );

  // the inlay: limestone in courses, a shade lighter than the slate, and its bronze band
  const inlayMaps = pbrMaterialMaps(limestone(11), 2, 1.6);
  addTinted(
    scene,
    slabsTinted(
      aged(courseOutlines(INLAY, rng), rng, 0.2, 0.08), () => top + INLAY_RISE, 0.012, 0.03, 0.35,
      weathered(rng, { ...WEATHER, seed: 9174, value: 0.1, blotch: 2.4 }), 3,
    ),
    0x62646e, 'crypt dais inlay', (color) => new LitMaterial({ ...inlayMaps, color }),
  );
  // the paving: loose slabs of the inlay's limestone in rows round it, no two the same
  addTinted(
    scene,
    slabsTinted(
      aged(pavingOutlines(h - KERB.top, INLAY.radii[5] + 0.1, PAVING.length, PAVING.vary, PAVING.joint, PAVING.rows, rng), rng, 0.25, 0.12),
      () => top + PAVING.rise + rng() * 0.003, 0.014, 0.03, 0.55, weathered(rng, { ...WEATHER, value: 0.1 }), 5,
    ),
    0x52545e, 'crypt dais paving', (color) => new LitMaterial({ ...inlayMaps, color }),
  );
  const bronze = new Mesh(band(BAND.from, BAND.to, top, BAND.rise, 0.02), new LitMaterial({ color: 0x5e5038, metalness: 0.85, roughness: 0.42 }));
  bronze.name = 'crypt dais band';
  bronze.receiveShadow = true;
  scene.add(bronze);

  // the circle: its channels darkening the stone, its lines glowing in them, the light spilled round it
  const { glow, cut } = circlePictures(SPAN, SIZE, (d, w) => paintCircle(d, w, mulberry(SEED + 1)), SEED);
  const plane = (span: number, y: number, mat: Material, order: number) => {
    const m = new Mesh(shapes.plane(span, span).rotateX(-Math.PI / 2), mat);
    m.position.y = top + y;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const spillMat = new UnlitMaterial({ map: softDisc(), color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false });
  plane(SPILL.span, CUT_Y - 0.002, spillMat, 0);
  plane(SPAN, CUT_Y, new UnlitMaterial({ map: cut, color: 0x000000, transparent: true, opacity: 0.72, depthWrite: false }), 1);
  const runeMat = new UnlitMaterial({ map: glow, color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false });
  plane(SPAN, GLOW_Y, runeMat, 2);

  const eased = runPhase({ calm: 0, motes: 0 });
  let calmTarget = 0;
  const lit = new Color();
  updaters.push((dt: number, t: number) => {
    eased.calm += (calmTarget - eased.calm) * Math.min(1, dt * 2);
    const calm = eased.calm;
    const pulse = 0.55 + Math.sin(t * 1.6) * 0.1;
    // calm (lobby / between waves) brightens the circle slightly; keep the peak low, under the bloom's threshold
    lit.setRGB(0.25, 0.8, 1.0).multiplyScalar(pulse * (0.4 + calm * 0.45));
    runeMat.color.copy(lit);
    spillMat.color.copy(lit).multiplyScalar(SPILL.share);
    // motes rising off its ring and its star's points, more of them as the run calms
    eased.motes += dt * (1 + calm * 1.5);
    while (eased.motes > 1) {
      eased.motes -= 1;
      const k = Math.floor(Math.random() * 7), onStar = Math.random() < 0.4;
      const a = onStar ? (k / 7) * TAU - Math.PI / 2 : Math.random() * TAU, r = onStar ? STAR : 4.0;
      particles.glow.spawn({
        x: Math.cos(a) * r, y: top + 0.05, z: Math.sin(a) * r,
        vx: rand(-0.04, 0.04), vy: rand(0.25, 0.5), vz: rand(-0.04, 0.04),
        life: rand(1.5, 2.6), size: rand(0.03, 0.06), sizeEnd: 0.01, color: col(0x6ad8ff, 1.3), colorEnd: col(0x2050a0, 0.4), alpha: 0.8,
      });
    }
  });
  return (v: number) => { calmTarget = v; };
}

/** The crypt's circle (m about its middle): a double ring round a band of glyphs, a heptagram of two stars with a small
 *  ringed glyph at each point, rings where the inlay's courses meet, and a rayed boss in its middle. */
function paintCircle(d: Draw, w: (m: number) => number, rng: () => number): void {
  const { g, px, mid } = d;
  ring(d, 4.05, w(0.035));
  ring(d, 3.96, w(0.014));
  const glyphs = 44;
  for (let k = 0; k < glyphs; k++) strokesAt(d, glyph(rng), 3.78, (k / glyphs) * TAU, 0.2, 0.26, w(0.02));
  ring(d, 3.6, w(0.03));
  // the heptagram: {7/3} and {7/2} through the same seven points
  const point = (k: number, r: number, turn = -Math.PI / 2): [number, number] =>
    [Math.cos((k / 7) * TAU + turn) * r, Math.sin((k / 7) * TAU + turn) * r];
  line(d, Array.from({ length: 7 }, (_, k) => point(k * 3, STAR)), w(0.032), true);
  line(d, Array.from({ length: 7 }, (_, k) => point(k * 2, STAR)), w(0.016), true);
  for (let k = 0; k < 7; k++) {
    const [x, z] = point(k, STAR);
    circleAt(d, x, z, 0.22, w(0.02));
    strokesAt(d, glyph(rng), STAR, (k / 7) * TAU - Math.PI / 2, 0.14, 0.2, w(0.016));
  }
  ring(d, 2.25, w(0.016));
  ring(d, 1.5, w(0.03));
  ring(d, 1.42, w(0.012));
  // a small reversed star inside, and the boss: a ring, rays between the star's points, a filled middle
  line(d, Array.from({ length: 7 }, (_, k) => point(k * 3, 1.32, Math.PI / 2)), w(0.018), true);
  ring(d, 0.75, w(0.026));
  const rays: [number, number][][] = Array.from({ length: 7 }, (_, k) => {
    const a = ((k + 0.5) / 7) * TAU - Math.PI / 2;
    return [[Math.cos(a) * 0.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.62, Math.sin(a) * 0.62]];
  });
  for (const ray of rays) line(d, ray, w(0.02));
  g.beginPath(); g.arc(mid, mid, 0.13 * px, 0, TAU); g.fill();
}

/** the obelisk's shaft (m from its foot): where it starts and ends, its radius there (to its corners) */
export const SHAFT = { from: 0.88, to: 5.08, foot: 0.72, head: 0.5 };
/** the glyphs up each face: the lowest's and highest's middles (m), a glyph's cell, its strokes' and the rules' widths,
 *  and how far the rules stand either side of the column */
const COLUMN = { from: 1.4, to: 4.2, cell: 0.24, tall: 0.32, stroke: 0.032, rule: 0.018, ruleAt: 0.2 };

/**
 * A column of glyphs inlaid up each of an obelisk's four faces (in its frame, its foot at the origin), between two
 * rules: ribbons a few millimetres off its tapering faces, leaning with them. `seed` its own glyphs.
 */
export function obeliskGlyphs(seed: number): Geometry {
  const rng = mulberry(seed);
  const parts: Geometry[] = [];
  const taper = (SHAFT.foot - SHAFT.head) / (SHAFT.to - SHAFT.from);
  // (to a face's middle: its corners' radius times cos 45°)
  const face = (y: number) => (SHAFT.foot - taper * (y - SHAFT.from)) * Math.SQRT1_2 + 0.004;
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * TAU, n = new Vec3(Math.cos(a), 0, Math.sin(a)), t = new Vec3(-Math.sin(a), 0, Math.cos(a));
    const out = n.clone().add(new Vec3(0, taper * Math.SQRT1_2, 0)).normalize();
    const at = (u: number, y: number) => n.clone().multiplyScalar(face(y)).add(t.clone().multiplyScalar(u)).setY(y);
    const lay = (pts: [number, number][], width: number) =>
      parts.push(ribbon(pts.map(([u, y]) => at(u, y)), pts.map(() => out), width));
    for (const u of [-COLUMN.ruleAt, COLUMN.ruleAt]) lay([[u, COLUMN.from - 0.3], [u, COLUMN.to + 0.3]], COLUMN.rule);
    const n0 = Math.round((COLUMN.to - COLUMN.from) / 0.46);
    for (let k = 0; k <= n0; k++) {
      const y = COLUMN.from + ((COLUMN.to - COLUMN.from) * k) / n0;
      for (const [u0, v0, u1, v1] of glyph(rng) as Stroke[]) {
        lay([[(u0 - 0.5) * COLUMN.cell, y + (v0 - 0.5) * COLUMN.tall], [(u1 - 0.5) * COLUMN.cell, y + (v1 - 0.5) * COLUMN.tall]], COLUMN.stroke);
      }
    }
  }
  return mergeGeometries(parts);
}
