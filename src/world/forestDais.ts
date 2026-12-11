// The Thornwood's dais dressed: its tiers kerbed in old weathered stones, uneven and worn round, a round inlay of pale
// rock laid in courses in its middle, a few of its stones gone to moss, moss in cushions along its kerbs, and the
// druids' circle cut into it (a band of tallies round a vine, three rings woven round a triskele), its lines glowing
// green in darker channels, a faint light spilled round it and fireflies drifting off it; the standing stones carved
// with a line of tallies (`oghamGeo`) and small glowcaps at their feet (`footCaps`).
import {
  AdditiveBlending, Color, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node, UnlitMaterial, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ARENA } from '../data/balance';
import { GROUND_LEVELS } from './ground';
import { moss, pbrMaterialMaps, rock } from '../core/textures';
import { particles, col } from '../fx/particles';
import { mulberry, rand, TAU } from '../util';
import { runPhase } from './runPhase';
import { lumpy, type Updater } from './props';
import {
  circlePictures, courseOutlines, kerbOutlines, line, ribbon, ring, slabs, softDisc, strokesAt, tally, type Draw,
} from './daisKit';

/** the dais's own stream of random numbers (the biome's is never drawn from: every prop placed after would move) */
const SEED = 6151;
/** the kerbs' stones (as the crypt's, `cryptDais.ts`, but rougher: lengths that vary more, wider joints, their edges
 *  worn rounder and their tops not quite level) */
const KERB = { top: 0.6, step: 0.712, length: 1.1, vary: 0.8, joint: 0.035, chamfer: 0.035, uneven: 0.01 };
const PROUD = 0.012;
const RISE = 0.004;
/** the inlay's courses, its stones' tops over the dais (give or take), and the share of them gone to moss */
const INLAY = { radii: [0.8, 1.6, 2.4, 3.15, 3.85, 4.3], length: 1.05, vary: 0.75, joint: 0.035 };
const INLAY_RISE = 0.006;
const GONE = 0.07;
/** the circle's picture (as the crypt's) */
const SPAN = 8.7;
const SIZE = 1024;
const CUT_Y = 0.011;
const GLOW_Y = 0.014;
const SPILL = { span: 10.6, share: 0.14 };
/** the moss's cushions: how many along the kerbs, how thick in their middles (m, give or take a quarter) */
const CUSHIONS = 26;
const CUSHION_THICK = 0.028;

/** The Thornwood's dais dressed on its two tiers (forest.ts builds the tiers and the standing stones, which `clear`
 *  lists, x, z and how far round each the moss keeps off); what eases its circle to the run's calm. */
export function buildForestDais(scene: Node, clear: readonly [number, number, number][], updaters: Updater[]): (calm: number) => void {
  const rng = mulberry(SEED);
  const h = ARENA.daisHalf, [top, step] = GROUND_LEVELS;
  const stoneMaps = pbrMaterialMaps(rock(17), 1, 1.6);

  // the kerbs: weathered, mossier stones round the top tier's edge, and the step's treads
  const uneven = () => rng() * KERB.uneven;
  const kerb = mergeGeometries([
    slabs(kerbOutlines(h + PROUD, KERB.top, KERB.length, KERB.vary, KERB.joint, rng), () => top + RISE + uneven(), KERB.chamfer, top - step + RISE + 0.01, 1),
    slabs(kerbOutlines(h + 0.7 + PROUD, KERB.step, KERB.length, KERB.vary, KERB.joint, rng), () => step + RISE + uneven(), KERB.chamfer, step + RISE + 0.02, 1),
  ]);
  const kerbs = new Mesh(kerb, new LitMaterial({ ...stoneMaps, color: 0x86927a, roughness: 0.95 }));
  kerbs.name = 'forest dais kerbs';
  kerbs.receiveShadow = true;
  scene.add(kerbs);

  // the inlay: paler rock in courses, a few stones gone and moss grown where they lay
  const stones = courseOutlines(INLAY, rng);
  const kept: Vec2[][] = [], gone: Vec2[][] = [];
  stones.forEach((s, k) => (k > 0 && rng() < GONE ? gone : kept).push(s));
  const inlay = new Mesh(slabs(kept, () => top + INLAY_RISE + rng() * 0.006, 0.02, 0.03, 1), new LitMaterial({ ...stoneMaps, color: 0xaeb2a2, roughness: 0.9 }));
  inlay.name = 'forest dais inlay';
  inlay.receiveShadow = true;
  scene.add(inlay);

  // moss: where the inlay's stones are gone, and in cushions along the kerbs' inner edges, clear of the standing stones
  const cushions: [number, number, number, number, number][] = gone.map((s) => {
    const m = s.reduce((a, p) => a.add(p), new Vec2()).multiplyScalar(1 / s.length);
    // (out from the middle 0.3 m, along its course 0.48: as the stone lay)
    return [m.x, m.y, 0.3, 0.48, Math.atan2(m.y, m.x)];
  });
  for (let k = 0, tries = 0; k < CUSHIONS && tries < 400; tries++) {
    const side = Math.floor(rng() * 4), u = (rng() * 2 - 1) * (h - 0.4), w = h - KERB.top - rng() * 0.25;
    const [x, z] = [[u, w], [u, -w], [w, u], [-w, u]][side];
    if (clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
    cushions.push([x, z, 0.18 + rng() * 0.22, 0.1 + rng() * 0.12, side < 2 ? 0 : Math.PI / 2]);
    k++;
  }
  const cushionGeo = (k: number) => lumpy(shapes.sphere(1, 14, 5, 0, TAU, 0, Math.PI / 2), 0.28, k);
  const mossGeo = mergeGeometries(cushions.map(([x, z, a, b, turn], k) =>
    cushionGeo(k).scale(a, CUSHION_THICK, b).rotateY(-turn).translate(x, top - 0.004, z).toNonIndexed()));
  const mossy = new Mesh(mossGeo, new LitMaterial({
    ...pbrMaterialMaps(moss(5), 2, 1.5), sheen: 1, sheenColor: new Color(0x5a7040), sheenRoughness: 0.6, roughness: 1,
  }));
  mossy.name = 'forest dais moss';
  mossy.receiveShadow = true;
  scene.add(mossy);

  // the circle: its channels darkening the stone, its lines glowing in them, the light spilled round it
  const { glow, cut } = circlePictures(SPAN, SIZE, (d, w) => paintCircle(d, w, mulberry(SEED + 1)));
  const plane = (span: number, y: number, mat: Material, order: number) => {
    const m = new Mesh(shapes.plane(span, span).rotateX(-Math.PI / 2), mat);
    m.position.y = top + y;
    m.renderOrder = order;
    scene.add(m);
  };
  const spillMat = new UnlitMaterial({ map: softDisc(), color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false });
  plane(SPILL.span, CUT_Y - 0.002, spillMat, 0);
  plane(SPAN, CUT_Y, new UnlitMaterial({ map: cut, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }), 1);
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
    // fireflies drifting up off the circle, a few more as the run calms
    eased.flies += dt * (1.2 + calm * 2);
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

/** The Thornwood's circle (m about its middle): a double ring round a band of tallies on a stem line, a vine with its
 *  leaves inside it, a ring, three rings woven round the middle, and a triskele in a ring at its heart. */
function paintCircle(d: Draw, w: (m: number) => number, rng: () => number): void {
  const { g, px, mid } = d;
  ring(d, 4.08, w(0.032));
  ring(d, 3.98, w(0.012));
  ring(d, 3.72, w(0.014));
  const groups = 30;
  for (let k = 0; k < groups; k++) {
    strokesAt(d, tally(1 + Math.floor(rng() * 5), Math.floor(rng() * 4)), 3.72, ((k + 0.5) / groups) * TAU, 0.5, 0.42, w(0.02));
  }
  ring(d, 3.46, w(0.024));
  // the vine: a wave round the circle, a leaf at each of its crests
  const waves = 14, vine: [number, number][] = [];
  for (let i = 0; i <= 420; i++) {
    const a = (i / 420) * TAU, r = 3.12 + 0.13 * Math.sin(a * waves);
    vine.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  line(d, vine, w(0.02));
  for (let k = 0; k < waves * 2; k++) {
    const crest = k % 2 === 0, a = ((k + 0.5) / (waves * 2)) * TAU, r = 3.12 + (crest ? 0.13 : -0.13);
    const out = crest ? 0.16 : -0.16, x = Math.cos(a) * (r + out), z = Math.sin(a) * (r + out);
    g.lineWidth = w(0.016);
    g.beginPath(); g.ellipse(mid + x * px, mid + z * px, 0.15 * px, 0.055 * px, a, 0, TAU); g.stroke();
  }
  ring(d, 2.78, w(0.02));
  // three rings woven round the middle
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU - Math.PI / 2;
    g.lineWidth = w(0.03);
    g.beginPath(); g.arc(mid + Math.cos(a) * 0.95 * px, mid + Math.sin(a) * 0.95 * px, 1.3 * px, 0, TAU); g.stroke();
  }
  ring(d, 0.8, w(0.022));
  // the triskele: three arms out of the middle, each curling into a spiral
  for (let k = 0; k < 3; k++) {
    const phi = (k / 3) * TAU - Math.PI / 2, cx = Math.cos(phi) * 0.36, cz = Math.sin(phi) * 0.36, arm: [number, number][] = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80, r = 0.36 * (1 - t * 0.85), a = phi + Math.PI + t * 3.2 * Math.PI;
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

/** A few small glowcaps at a standing stone's foot (x, z on the dais's top), their stems and their caps. */
export function footCaps(x: number, z: number, seed: number): { stems: Geometry; caps: Geometry } {
  const rng = mulberry(seed), top = GROUND_LEVELS[0], stems: Geometry[] = [], caps: Geometry[] = [];
  const n = 4 + Math.floor(rng() * 3);
  for (let k = 0; k < n; k++) {
    const a = rng() * TAU, d = rng() * 0.22, ht = 0.05 + rng() * 0.11, cr = 0.025 + ht * 0.3 + rng() * 0.01;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, lean = (rng() - 0.5) * 0.4, yaw = rng() * TAU;
    stems.push(shapes.cylinder(cr * 0.28, cr * 0.4, ht, 6).translate(0, ht / 2, 0).rotateZ(lean).rotateY(yaw).translate(px, top, pz).toNonIndexed());
    const tip = new Vec3(0, ht, 0).applyAxisAngle(new Vec3(0, 0, 1), lean).applyAxisAngle(new Vec3(0, 1, 0), yaw);
    caps.push(shapes.sphere(cr, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1).rotateZ(lean * 0.6).rotateY(yaw)
      .translate(px + tip.x, top + tip.y - cr * 0.1, pz + tip.z).toNonIndexed());
  }
  return { stems: mergeGeometries(stems), caps: mergeGeometries(caps) };
}
