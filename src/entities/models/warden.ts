// The stone chamber's guardians (data/foes/warden.ts, data/foes/sentinel.ts): the Lantern Warden and its Stone
// Sentinels, one build at two sizes, after Kenneth's reference (a massive armoured knight). Its armour is turned
// shells (`shell`), each a lathe's section moved by a rule of its own, so the gold along a plate's edge (`edge`) is
// cut from the same rule and lies on its rim, never a ring floating by it. A broad sculpted cuirass over a narrow waist
// in two lames, a belt with a medallion and a long tabard hanging from it; big rounded pauldrons with raised rims;
// thick vambraces flaring at the cuff over heavy clenched gauntlets; plated thighs, knee cops, greaves and sabatons.
// Mid grey-blue slate, its swirls carved in relief in the slate itself (a normal map, `swirlRelief`), a cool rim of
// light at glancing angles so the chamber's dark walls don't swallow it, and the same swirls traced in gold before a
// great attack (`traced`). Its helm is crested, its mask a shield of plate with a ridge and two narrow eye openings of
// cold light; the Warden's crest bears two curled gold horns. Its chest holds a lantern of the same light behind two
// plates on joints of their own, each cracked off as its phases come (shrunk to nothing on its joint: a crowd draws a
// hidden mesh), its light brightening as they go. A Sentinel is the plainer guard: no horns, a low crest, one lame to
// a pauldron, a short tabard, gold on its belt and rims alone, standing as a statue till it wakes (`dormant`, `wake`)
// and walking stiffly, its legs' pose snapped from beat to beat as a machine's.
import { CanvasTexture, Color, NoColorSpace, RepeatWrapping, SRGBColorSpace, Vec2, Vec3 } from '../../engine/api/index.ts';
import type { Geometry, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { canvasOf, ctx2d, grunge, pbrMaterialMaps, readCtx2d } from '../../core/textures';
import { buildHumanoid, joint, resetPose, walkCycle, idle, deathFall, ramp } from './rig';
import { LegIK } from './ik';
import { Sculpt, horn, lathe, limb, organic, skipping, stripRig, taperTube } from './shapes';
import type { AnimState, Model } from '../../types';
import { mulberry } from '../../util';
import { WARDEN_GOLD, WARDEN_LIGHT } from '../../data/foes/warden';

type Guardian = 'warden' | 'sentinel';
/** each guardian's size (its rig's scale) and its slate's colour */
const GUARDIANS: Record<Guardian, { scale: number; slate: number }> = {
  warden: { scale: 2.25, slate: 0x7b8ea3 },
  sentinel: { scale: 1.3, slate: 0x86939f },
};
/** the cool light its slate catches at glancing angles, and how strongly */
const RIM = { color: 0x8fc4e8, strength: 0.55 };
/** how small a plate cracked off is drawn (never 0: a zero scale's inverse is NaN, black lines on screen) */
const GONE = 1e-3;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A point of a shell moved by its rule (in place). */
type Rule = (p: Vec3) => void;

/** the swirls' size on the canvas, and the canvas */
const SWIRL = 256;
/** The swirls, white on black, tiling: spirals unwinding into long curls, each drawn at every tile offset so the
 *  map wraps without seams; `width` scales their lines. */
function drawSwirls(width: number): HTMLCanvasElement {
  const c = canvasOf(SWIRL), g = ctx2d(c), r = mulberry(4471);
  g.fillStyle = '#000';
  g.fillRect(0, 0, SWIRL, SWIRL);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  for (let n = 0; n < 9; n++) {
    const cx = r() * SWIRL, cy = r() * SWIRL, turns = 1.6 + r() * 1.4, reach = 22 + r() * 26, spin = r() < 0.5 ? 1 : -1;
    const a0 = r() * Math.PI * 2;
    g.lineWidth = (2.2 + r() * 1.6) * width;
    for (const ox of [-SWIRL, 0, SWIRL]) for (const oy of [-SWIRL, 0, SWIRL]) {
      g.beginPath();
      for (let i = 0; i <= 90; i++) {
        const t = i / 90, a = a0 + spin * t * turns * Math.PI * 2, rr = 3 + t * reach;
        const x = cx + ox + Math.cos(a) * rr, y = cy + oy + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      // (and its tail curling off along the way it left)
      const a1 = a0 + spin * turns * Math.PI * 2;
      g.quadraticCurveTo(cx + ox + Math.cos(a1) * (reach + 30), cy + oy + Math.sin(a1) * (reach + 30),
        cx + ox + Math.cos(a1 + spin) * (reach + 46), cy + oy + Math.sin(a1 + spin) * (reach + 46));
      g.stroke();
    }
  }
  return c;
}

/** the swirls' glow map (traced in gold before a great attack) */
let swirlGlow: CanvasTexture | null = null;
function swirls(): CanvasTexture {
  if (swirlGlow) return swirlGlow;
  const t = new CanvasTexture(drawSwirls(1));
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return (swirlGlow = t);
}

/** the swirls carved in relief: a normal map of the swirls raised as soft ridges out of the slate, with a little
 *  grain over it, tiling as the glow map does */
let swirlNormals: CanvasTexture | null = null;
function swirlRelief(): CanvasTexture {
  if (swirlNormals) return swirlNormals;
  // (the height: the swirls drawn wider and softened, read back once)
  const lines = drawSwirls(1.8), soft = canvasOf(SWIRL), sg = readCtx2d(soft);
  sg.filter = 'blur(2.5px)';
  for (const ox of [-SWIRL, 0, SWIRL]) for (const oy of [-SWIRL, 0, SWIRL]) sg.drawImage(lines, ox, oy);
  const h = sg.getImageData(0, 0, SWIRL, SWIRL).data, grain = mulberry(907);
  const height = new Float32Array(SWIRL * SWIRL);
  for (let i = 0; i < height.length; i++) height[i] = h[i * 4] / 255 + (grain() - 0.5) * 0.04;
  const at = (x: number, y: number): number => height[((y + SWIRL) % SWIRL) * SWIRL + ((x + SWIRL) % SWIRL)];
  const out = canvasOf(SWIRL), og = ctx2d(out), img = og.createImageData(SWIRL, SWIRL), steep = 3.2;
  for (let y = 0; y < SWIRL; y++) for (let x = 0; x < SWIRL; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * steep, dy = (at(x, y + 1) - at(x, y - 1)) * steep;
    const len = Math.hypot(dx, dy, 1), i = (y * SWIRL + x) * 4;
    img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
    img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  og.putImageData(img, 0, 0);
  const t = new CanvasTexture(out);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = NoColorSpace;
  t.needsUpdate = true;
  return (swirlNormals = t);
}

/** A turned shell: `profile` (radius, height) bottom to top, turned round y, each point then moved by `rule`. */
function shell(profile: [number, number][], rule: Rule, segs = 28): Geometry {
  const geo = lathe(profile, segs);
  if (skipping()) return geo;
  const p = geo.attributes.position, v = new Vec3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    rule(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A gold edge round a shell's section at radius `r` and height `y` (its profile's numbers), moved by the shell's own
 *  rule so it lies on that rim; `thick` its radius (m). */
function edge(r: number, y: number, rule: Rule, thick: number, n = 36): Geometry {
  const pts: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, v = V(Math.sin(a) * r, y, Math.cos(a) * r);
    rule(v);
    pts.push(v);
  }
  return taperTube(pts, () => thick, n, 6);
}

/** A rule scaling a shell to `w` wide and `d` deep (`back` deep behind), then turned about z by `tilt` and moved to
 *  `at`, after `more` if given. */
function oval(w: number, d: number, back = d, more?: Rule, tilt = 0, at: [number, number, number] = [0, 0, 0]): Rule {
  const c = Math.cos(tilt), s = Math.sin(tilt);
  return (p) => {
    p.x *= w;
    p.z *= p.z > 0 ? d : back;
    more?.(p);
    const x = p.x * c - p.y * s, y = p.x * s + p.y * c;
    p.set(x + at[0], y + at[1], p.z + at[2]);
  };
}

/** How strongly its carvings are traced in gold through an action (0 at rest): rising over a great attack's warning to
 *  its hit, fading after. */
function traced(a: AnimState['action']): number {
  if (!a || (a.name !== 'shards' && a.name !== 'beam' && a.name !== 'quake')) return 0;
  const h = a.hit ?? 0.5;
  return a.t < h ? ramp(a.t, 0, h) ** 1.5 : 1 - ramp(a.t, h, Math.min(1, h + 0.35));
}

export const buildWarden = (): Model => buildGuardian('warden');
export const buildSentinel = (): Model => buildGuardian('sentinel');

function buildGuardian(kind: Guardian): Model {
  const C = GUARDIANS[kind], warden = kind === 'warden';
  const kit = createKit(WARDEN_LIGHT);
  const grime = pbrMaterialMaps(grunge(), 2, 1);
  const slate = kit.rim({
    color: C.slate, roughness: 0.48, metalness: 0.3, map: grime.map,
    normalMap: swirlRelief(), normalScale: new Vec2(1.25, 1.25),
    emissive: new Color(WARDEN_GOLD), emissiveMap: swirls(), emissiveIntensity: 0,
  }, RIM.color, RIM.strength);
  const gold = kit.std({ color: 0xd4a24a, metalness: 1, roughness: 0.3 });
  const under = kit.rim({ color: 0x3a4652, roughness: 0.75, normalMap: grime.normalMap }, RIM.color, RIM.strength * 0.6);
  const slit = kit.glow(WARDEN_LIGHT, 4);
  const core = kit.glow(WARDEN_LIGHT, 3);

  const j = buildHumanoid({ skin: under }, {
    hipY: 0.9, hipW: 0.2, torsoL: 0.6, chestW: 0.3, chestD: 0.24, waistW: 0.18, shoulderW: 0.36,
    upperL: 0.34, foreL: 0.34, neckL: 0.05, headR: 0.1,
  });
  stripRig(j.root);
  const P = j.P, S = new Sculpt(`guardian-${kind}`).glow(slit).glow(core);
  const lim = (len: number, r0: number, r1: number) => organic(limb(len, r0, r1, 0.15, 0.3, 12), r0 * 0.05, 6, len * 10);
  /** a gold edge of `thick` where this guardian has one (the Sentinel: only where `plain` says so) */
  const trim = (geo: () => Geometry, parent: Node, plain = false) => {
    if (warden || plain) S.add(geo(), gold, parent);
  };
  const trimPair = (geo: () => Geometry, l: Node, r: Node, plain = false) => {
    if (warden || plain) S.pair(geo(), gold, l, r);
  };

  // --- legs: plated thighs, knee cops, thick greaves, broad sabatons
  S.skinPair(lim(P.thighL + 0.06, 0.1, 0.085), under, j.thighL, j.kneeL, j.thighR, j.kneeR, P.thighL - 0.12, P.thighL);
  const cuisse = oval(0.15, 0.16, 0.14, undefined, 0, [0.005, 0, 0.01]);
  const cuisseP: [number, number][] = [
    [0.62, -0.43], [0.8, -0.425], [0.84, -0.4], [0.92, -0.32], [1, -0.16], [0.98, -0.04], [0.9, 0.02],
  ];
  S.pair(shell(cuisseP, cuisse), slate, j.thighL, j.thighR);
  trimPair(() => edge(0.82, -0.415, cuisse, 0.011), j.thighL, j.thighR);
  const cop = (p: Vec3) => {
    p.multiplyScalar(0.095);
    const y = p.y, z = p.z;
    p.set(p.x, -z, y + 0.045);
  };
  const copP: [number, number][] = [[1.05, -0.02], [1, 0.12], [0.78, 0.5], [0.42, 0.78], [0.02, 0.86]];
  S.pair(shell(copP, cop, 20), slate, j.kneeL, j.kneeR);
  trimPair(() => edge(1.05, -0.02, cop, 0.01, 24), j.kneeL, j.kneeR, true);
  const greave = oval(0.13, 0.145, 0.13);
  const greaveP: [number, number][] = [
    [0.6, -0.44], [0.84, -0.435], [0.88, -0.41], [0.96, -0.34], [1.05, -0.2], [1, -0.08], [0.9, -0.02],
  ];
  S.pair(shell(greaveP, greave), slate, j.kneeL, j.kneeR);
  trimPair(() => edge(0.86, -0.425, greave, 0.011), j.kneeL, j.kneeR);
  S.pair(organic(shapes.box(0.18, 0.1, 0.32, 3, 2, 4), 0.01, 8, 5), slate, j.ankleL, j.ankleR, [0, -0.04, 0.07]);
  trimPair(() => shapes.box(0.17, 0.02, 0.03), j.ankleL, j.ankleR);

  // --- waist and hips: two lames under the cuirass, a belt with a medallion, short faulds, and the tabard
  const lame = oval(0.24, 0.19, 0.17);
  S.add(shell([[0.62, -0.05], [0.66, 0.0], [0.62, 0.04]], lame), slate, j.spine);
  S.add(shell([[0.62, 0.02], [0.68, 0.07], [0.64, 0.12]], lame), slate, j.spine);
  const belt = oval(0.28, 0.22, 0.2);
  const beltP: [number, number][] = [[0.7, -0.04], [0.76, 0.02], [0.7, 0.09]];
  S.add(shell(beltP, belt), slate, j.hips);
  S.add(edge(0.71, -0.035, belt, 0.012), gold, j.hips);
  S.add(edge(0.71, 0.085, belt, 0.012), gold, j.hips);
  S.add(shapes.cylinder(0.065, 0.065, 0.03, 18).rotateX(Math.PI / 2), gold, j.hips, [0, 0.025, 0.165]);
  S.add(shapes.sphere(0.042, 12, 8), slate, j.hips, [0, 0.025, 0.18], [0, 0, 0], [1, 1, 0.6]);
  const fauld = oval(0.29, 0.24, 0.22);
  const fauldP: [number, number][] = [[0.88, -0.13], [0.8, -0.07], [0.72, -0.02]];
  S.add(shell(fauldP, fauld), slate, j.hips);
  trim(() => edge(0.88, -0.13, fauld, 0.01), j.hips);
  const tabardF = joint(j.hips, 0, -0.03, 0.22), tabardB = joint(j.hips, 0, -0.03, -0.2);
  const long = warden ? 0.8 : 0.42, wide = 0.28;
  /** the tabard's half-width down it (`t` 0 at the belt, 1 at its foot): narrowing to a blunt point */
  const halfAt = (t: number) => (wide / 2) * (1 - 0.5 * t);
  const tabard = (): Geometry => {
    const geo = shapes.box(wide, long, 0.028, 4, 12, 1).translate(0, -long / 2, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = -p.getY(i) / long, x = p.getX(i) / (wide / 2);
      p.setX(i, x * halfAt(t));
      p.setY(i, p.getY(i) - 0.07 * (1 - Math.abs(x)) * t ** 6);
      p.setZ(i, p.getZ(i) + 0.02 * (1 - x * x));
    }
    geo.computeVertexNormals();
    return geo;
  };
  /** a gold edge down the tabard's side `s` (+1, -1), on its face */
  const tabardSide = (s: number): Geometry => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(V(s * (halfAt(t) - 0.008), -t * long, 0.016));
    }
    for (let i = 1; i <= 4; i++) {
      const x = s * (halfAt(1) - 0.008) * (1 - i / 4);
      pts.push(V(x, -long - 0.07 * (i / 4) ** 1 + 0.002, 0.016));
    }
    return taperTube(pts, () => 0.01, 18, 6);
  };
  for (const [tab, turn] of [[tabardF, 0], [tabardB, Math.PI]] as const) {
    S.add(tabard(), slate, tab, [0, 0, 0], [0, turn, 0]);
    for (const s of [1, -1]) S.add(tabardSide(s), gold, tab, [0, 0, 0], [0, turn, 0]);
  }

  // --- torso: a broad sculpted cuirass over the waist, a gorget, the lantern's window in the chest
  const chestRule = oval(0.34, 0.27, 0.21, (p) => {
    if (p.z <= 0) return;
    // (the chest's two swells either side of a sunk breastbone, and the ribs' lower plates rounding off under them)
    for (const s of [1, -1]) p.z += 0.045 * Math.exp(-(((p.x - s * 0.15) ** 2) + (p.y - 0.12) ** 2) / 0.01);
    p.z -= 0.014 * Math.exp(-(p.x ** 2) / 0.0012) * (p.y > -0.12 ? 1 : 0.4);
  });
  const chestP: [number, number][] = [
    [0.52, -0.2], [0.6, -0.12], [0.78, 0.0], [0.94, 0.12], [1, 0.2], [0.95, 0.27], [0.7, 0.31], [0.36, 0.335],
  ];
  S.add(shell(chestP, chestRule, 32), slate, j.chest);
  S.add(edge(0.52, -0.2, chestRule, 0.013, 40), gold, j.chest);
  trim(() => edge(0.36, 0.335, chestRule, 0.011), j.chest);
  const gorget = oval(0.13, 0.12, 0.11);
  S.add(shell([[0.95, -0.03], [0.85, 0.04], [0.8, 0.08]], gorget, 20), slate, j.neck);
  // (the lantern: its light in a round window of gold, behind two plates on joints of their own)
  const front = 0.29;
  S.add(shapes.sphere(0.085, 16, 12), core, j.chest, [0, 0.14, front - 0.05]);
  S.add(shapes.torus(0.094, 0.02, 8, 24), gold, j.chest, [0, 0.14, front + 0.004]);
  S.add(shapes.cylinder(0.11, 0.1, 0.06, 24).rotateX(Math.PI / 2), slate, j.chest, [0, 0.14, front - 0.035]);
  const plateL = joint(j.chest, 0.004, 0.14, front), plateR = joint(j.chest, -0.004, 0.14, front);
  /** half the shutter: a low dome over the window, its side `s` (+1 its left) */
  const shutter = (s: number): Geometry => {
    const profile = [[0.99, 0], [0.92, 0.22], [0.62, 0.4], [0.02, 0.46]].map(([r, y]) => new Vec2(r * 0.1, y * 0.1));
    return shapes.lathe(profile, 12, s > 0 ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2);
  };
  for (const [p, s] of [[plateL, 1], [plateR, -1]] as const) {
    S.add(shutter(s), slate, p);
    trim(() => shapes.box(0.008, 0.19, 0.012).translate(0, 0, 0.044), p);
  }

  // --- shoulders: big rounded pauldrons, a raised rim round each, the Warden's with a second lame below
  const pauldron = oval(1, 1, 1, (p) => p.multiplyScalar(0.2), -0.42, [0.03, -0.02, 0]);
  const pauldronP: [number, number][] = [
    [1.04, -0.08], [1.06, -0.02], [1.01, 0.01], [1.02, 0.2], [0.94, 0.48], [0.72, 0.78], [0.38, 0.95], [0.02, 1],
  ];
  S.pair(shell(pauldronP, pauldron), slate, j.shoulderL, j.shoulderR);
  trimPair(() => edge(1.06, -0.05, pauldron, 0.013), j.shoulderL, j.shoulderR, true);
  const lower = oval(1, 1, 1, (p) => p.multiplyScalar(0.2), -0.42, [0.03, -0.02, 0]);
  S.pair(shell([[0.84, -0.4], [1, -0.38], [1.06, -0.26], [1.04, -0.14], [1, -0.07]], lower), slate, j.shoulderL, j.shoulderR);
  trimPair(() => edge(0.98, -0.38, lower, 0.011), j.shoulderL, j.shoulderR);

  // --- arms: plated upper arms, couters, thick vambraces flaring at the cuff, heavy clenched gauntlets
  S.skinPair(lim(P.upperL + 0.06, 0.1, 0.09), under, j.shoulderL, j.elbowL, j.shoulderR, j.elbowR, P.upperL - 0.12, P.upperL);
  const rere = oval(0.115, 0.11);
  S.pair(shell([[0.92, -0.31], [1, -0.2], [0.96, -0.08]], rere), slate, j.shoulderL, j.shoulderR);
  S.pair(shapes.sphere(0.1, 14, 10), slate, j.elbowL, j.elbowR, [0, 0, -0.015]);
  const vamb = oval(0.115, 0.11);
  const vambP: [number, number][] = [
    [0.62, -0.335], [1.08, -0.325], [1.16, -0.305], [1.14, -0.26], [1.06, -0.16], [0.96, -0.08], [0.86, -0.03],
  ];
  S.pair(shell(vambP, vamb), slate, j.elbowL, j.elbowR);
  trimPair(() => edge(1.15, -0.312, vamb, 0.012), j.elbowL, j.elbowR, true);
  // (the fist: the back of the hand, the curled fingers' block, its knuckles' ridge and the thumb across them)
  const ball = (x: number, y: number, z: number, seed: number) =>
    organic(shapes.sphere(1, 16, 12).scale(x, y, z), 0.006, 9, seed);
  S.pair(ball(0.09, 0.095, 0.085, 7), slate, j.handL, j.handR, [0, -0.08, 0.0]);
  S.pair(ball(0.088, 0.065, 0.075, 8), slate, j.handL, j.handR, [0, -0.16, 0.035]);
  S.pair(shapes.capsule(0.028, 0.12, 4, 10).rotateZ(Math.PI / 2), slate, j.handL, j.handR, [0, -0.125, 0.085]);
  S.pair(ball(0.03, 0.06, 0.03, 9), slate, j.handL, j.handR, [-0.075, -0.13, 0.06], [0, 0, 0.5]);

  // --- head: a crested helm, its mask a shield of plate with a ridge and two narrow eyes of light
  const skull = oval(0.125, 0.135, 0.13, (p) => { p.y *= 0.8; }, 0, [0, 0, -0.005]);
  const skullP: [number, number][] = [[0.88, -0.03], [0.96, 0.06], [1, 0.14], [0.93, 0.22], [0.7, 0.29], [0.36, 0.33], [0.02, 0.345]];
  S.add(shell(skullP, skull, 28), slate, j.head);
  trim(() => edge(0.88, -0.03, skull, 0.01), j.head, true);
  const mask = (): Geometry => {
    const w = 0.2, h = 0.25, geo = shapes.box(w, h, 0.03, 8, 12, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + h / 2) / h, x = p.getX(i) * (0.3 + 0.7 * Math.sqrt(t));
      const k = x / (w / 2);
      p.setX(i, x);
      p.setY(i, p.getY(i) - 0.03 * (1 - Math.abs(k)) * (1 - t));
      p.setZ(i, p.getZ(i) + 0.05 * (1 - k * k) + 0.016 * Math.exp(-(x * x) / 0.0004));
    }
    geo.computeVertexNormals();
    return geo;
  };
  S.add(mask(), slate, j.head, [0, 0.1, 0.105]);
  // (the eyes: narrow openings slanting down to the ridge, lit from inside)
  for (const s of [1, -1]) S.add(shapes.box(0.046, 0.008, 0.02), slit, j.head, [s * 0.04, 0.135, 0.158], [0, s * 0.3, s * 0.3]);
  // (the crest: a fin from the brow over the crown to the nape, its top edged in gold)
  const crestArc = (lift: number): Vec3[] => {
    const pts: Vec3[] = [], high = warden ? 0.08 : 0.04;
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 0.9 + 0.05 * Math.PI;
      pts.push(V(0, 0.12 + Math.sin(a) * (0.16 + high * Math.sin(a)) + lift, Math.cos(a) * 0.15));
    }
    return pts;
  };
  S.add(taperTube(crestArc(0), (t) => 0.034 * (0.6 + 0.4 * Math.sin(t * Math.PI)), 16, 8).scale(0.45, 1, 1), slate, j.head);
  trim(() => taperTube(crestArc(0.03), () => 0.009, 16, 6), j.head);
  if (warden) {
    S.pair(horn(0.36, 0.036, 3.6, V(0, 0, -1), V(0.7, 1, 0.1), 4), gold, j.head, null, [0.05, 0.24, 0.04]);
  }
  S.build();

  const root = j.root;
  root.scale.setScalar(C.scale);
  const legs = warden ? new LegIK(j) : null;
  const plates = [plateL, plateR];

  function animate(st: AnimState): void {
    const { t } = st, a = st.action, k = a?.t ?? 0, h = a?.hit ?? 0.5;
    resetPose(j);
    idle(j, t * 0.5, 1 - st.move);
    // (a sentinel's legs snapped from beat to beat as a machine's; the Warden's walk heavy and planted)
    const phase = warden ? st.phase : Math.round(st.phase / (Math.PI / 3)) * (Math.PI / 3);
    walkCycle(j, phase, st.move, { stride: 0.42, knee: 0.7, arm: warden ? 0.25 : 0.12, bob: 0.06 });
    // (its arms held out off the cuirass, the fists a little forward)
    j.shoulderL.rotation.z += 0.22;
    j.shoulderR.rotation.z += -0.22;
    j.elbowL.rotation.x += -0.25;
    j.elbowR.rotation.x += -0.25;
    let lifted = false, glowSlit = 1;
    if (a) {
      if (a.name === 'dormant' || a.name === 'wake') {
        // a statue: head bowed, fists crossed at its chest; waking, it comes out of it in jerks
        const w = a.name === 'dormant' ? 1 : 1 - Math.floor(ramp(k, 0.35, 1) * 5) / 5;
        j.neck.rotation.x += 0.45 * w;
        j.shoulderL.rotation.x += -0.55 * w;
        j.shoulderR.rotation.x += -0.55 * w;
        j.shoulderL.rotation.z += -0.3 * w;
        j.shoulderR.rotation.z += 0.3 * w;
        j.elbowL.rotation.x += -1.5 * w;
        j.elbowR.rotation.x += -1.5 * w;
        glowSlit = a.name === 'dormant' ? 0 : ramp(k, 0, 0.6);
      } else if (a.name === 'swipe') {
        // its right gauntlet drawn back across its body, then swept out through the hit
        const up = ramp(k, 0, h) * (1 - ramp(k, h, h + 0.12)), out = ramp(k, h - 0.06, h + 0.06) * (1 - ramp(k, h + 0.2, 1));
        j.shoulderR.rotation.x += -1.5 * up - 0.9 * out;
        j.shoulderR.rotation.z += 0.9 * up - 1.0 * out;
        j.elbowR.rotation.x += -1.2 * up - 0.2 * out;
        j.spine.rotation.y += 0.5 * up - 0.6 * out;
        j.shoulderL.rotation.x += 0.3 * out;
      } else if (a.name === 'shards' || a.name === 'slam' || a.name === 'attack') {
        // both fists raised over the helm, then driven into the floor, a knee bending under it
        const up = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.08, h)), down = ramp(k, h - 0.08, h) * (1 - ramp(k, h + 0.15, 1));
        j.shoulderL.rotation.x += -2.8 * up - 1.2 * down;
        j.shoulderR.rotation.x += -2.8 * up - 1.2 * down;
        j.elbowL.rotation.x += -0.6 * up;
        j.elbowR.rotation.x += -0.6 * up;
        j.spine.rotation.x += -0.3 * up + 0.8 * down;
        j.neck.rotation.x += 0.2 * down;
        j.body.position.y += -0.16 * down;
        j.thighL.rotation.x += -0.5 * down;
        j.kneeL.rotation.x += 0.7 * down;
        j.kneeR.rotation.x += 0.4 * down;
      } else if (a.name === 'beam') {
        // its chest thrown open, arms spread back, the helm bowed to aim its eyes; held through the burn
        const w = ramp(k, 0, h * 0.6) * (1 - ramp(k, 0.92, 1));
        j.shoulderL.rotation.z += 0.7 * w;
        j.shoulderR.rotation.z += -0.7 * w;
        j.shoulderL.rotation.x += 0.4 * w;
        j.shoulderR.rotation.x += 0.4 * w;
        j.spine.rotation.x += -0.22 * w;
        j.neck.rotation.x += 0.28 * w;
        glowSlit = 1 + 3 * ramp(k, 0, h) + 2 * (k >= h ? 1 - ramp(k, 0.85, 1) : 0);
      } else if (a.name === 'quake') {
        // its right foot raised high through the warning, then stamped down on the hit, arms flung out
        const up = ramp(k, 0, h - 0.05) * (1 - ramp(k, h - 0.05, h)), out = ramp(k, h - 0.05, h) * (1 - ramp(k, h + 0.25, 1));
        lifted = true;
        j.thighR.rotation.x += -1.25 * up;
        j.kneeR.rotation.x += 1.4 * up;
        j.kneeL.rotation.x += 0.35 * out;
        j.thighL.rotation.x += -0.25 * out;
        j.body.position.y += -0.1 * out;
        j.shoulderL.rotation.z += 0.8 * up + 1.1 * out;
        j.shoulderR.rotation.z += -0.8 * up - 1.1 * out;
        j.spine.rotation.x += -0.2 * up + 0.3 * out;
      }
    }
    if (st.hit > 0) j.spine.rotation.x += -0.12 * st.hit;
    // (the tabard's halves kept off the thighs as they swing)
    tabardF.rotation.x = -Math.max(0, -j.thighL.rotation.x, -j.thighR.rotation.x) * 0.85;
    tabardB.rotation.x = Math.max(0, j.thighL.rotation.x, j.thighR.rotation.x) * 0.85;
    if (st.dead >= 0) {
      deathFall(j, st.dead, 1);
      legs?.reset();
    } else if (legs && !lifted) legs.update(st.dt, st.phase, st.dead);
    else legs?.reset();
    // its plates cracked off by its phases; the lantern brighter as they go, and pulsing slowly while open
    const phaseNow = st.boss?.phase ?? 0, open = (st.boss?.weak ?? 0) > 0;
    plates.forEach((p, i) => p.scale.setScalar(warden && phaseNow > i ? GONE : 1));
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.7);
    core.emissiveIntensity = (warden ? 3 + phaseNow * 2.2 : 1.5) + (open ? 4 + 2 * pulse : 0);
    slit.emissiveIntensity = 4 * glowSlit * (1 + phaseNow * 0.25);
    slate.emissiveIntensity = 2.2 * traced(a);
  }

  const height = warden ? 4.3 : 2.5;
  return { root, kit, joints: j, animate, height, dispose() { kit.dispose(); } };
}
