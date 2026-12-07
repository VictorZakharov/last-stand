// The stone chamber's guardians (data/foes/warden.ts, data/foes/sentinel.ts): the Lantern Warden and its Stone
// Sentinels, one build at two sizes. Dark slate plate carved all over in swirls (an emissive map of them, faint at
// rest, traced in gold before a great attack: `runes`), every edge trimmed in gold; a crested helm with a slit of cold
// light for a face; round pauldrons in two lames; a long tabard hanging from the belt; heavy gauntlets. The Warden's
// helm is horned and its chest holds a lantern of the same light behind two plates on joints of their own, each cracked
// off as its phases come (shrunk to nothing on its joint: a crowd draws a hidden mesh), its light brightening as they
// go. A Sentinel is the plainer guard: no horns, a short tabard, its plates whole, standing as a statue till it wakes
// (`dormant`, `wake`) and walking stiffly, its legs' pose snapped from beat to beat as a machine's.
import { CanvasTexture, Color, Node, RepeatWrapping, SRGBColorSpace, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { canvasOf, ctx2d, grunge, pbrMaterialMaps } from '../../core/textures';
import { buildHumanoid, joint, resetPose, walkCycle, idle, deathFall, ramp } from './rig';
import { LegIK } from './ik';
import { Sculpt, horn, limb, organic, stripRig } from './shapes';
import type { AnimState, Model } from '../../types';
import { mulberry } from '../../util';
import { WARDEN_GOLD, WARDEN_LIGHT } from '../../data/foes/warden';

type Guardian = 'warden' | 'sentinel';
/** each guardian's size (its rig's scale), its slate's colour and its carvings' rest glow */
const GUARDIANS: Record<Guardian, { scale: number; slate: number; rest: number }> = {
  warden: { scale: 2.25, slate: 0x2a3039, rest: 0.14 },
  sentinel: { scale: 1.3, slate: 0x343a42, rest: 0.08 },
};
/** how small a plate cracked off is drawn (never 0: a zero scale's inverse is NaN, black lines on screen) */
const GONE = 1e-3;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the swirls carved into the plate, white on black, tiling: the carvings' glow map */
let swirlMap: CanvasTexture | null = null;
function swirls(): CanvasTexture {
  if (swirlMap) return swirlMap;
  const size = 256, c = canvasOf(size), g = ctx2d(c), r = mulberry(4471);
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  // (spirals unwinding into long curls, each drawn at every tile offset so the map wraps without seams)
  for (let n = 0; n < 9; n++) {
    const cx = r() * size, cy = r() * size, turns = 1.6 + r() * 1.4, reach = 22 + r() * 26, spin = r() < 0.5 ? 1 : -1;
    const a0 = r() * Math.PI * 2;
    g.lineWidth = 2.2 + r() * 1.6;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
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
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  swirlMap = t;
  return t;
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
  const g = pbrMaterialMaps(grunge(), 2, 1);
  const slate = kit.std({
    color: C.slate, roughness: 0.5, metalness: 0.35, map: g.map, normalMap: g.normalMap, normalScale: new Vec2(1.4, 1.4),
    emissive: new Color(WARDEN_GOLD), emissiveMap: swirls(), emissiveIntensity: C.rest,
  });
  const gold = kit.std({ color: 0xc8963c, metalness: 1, roughness: 0.32, normalMap: g.normalMap, normalScale: new Vec2(0.4, 0.4) });
  const under = kit.std({ color: 0x14161b, roughness: 0.8, normalMap: g.normalMap });
  const slit = kit.glow(WARDEN_LIGHT, 5);
  const core = kit.glow(WARDEN_LIGHT, 3);

  const j = buildHumanoid({ skin: under }, {
    hipY: 0.9, hipW: 0.22, torsoL: 0.6, chestW: 0.34, chestD: 0.24, waistW: 0.22, shoulderW: 0.44,
    upperL: 0.34, foreL: 0.33, neckL: 0.05, headR: 0.11,
  });
  stripRig(j.root);
  const P = j.P, S = new Sculpt(`guardian-${kind}`).glow(slit).glow(core);
  const lim = (len: number, r0: number, r1: number) => organic(limb(len, r0, r1, 0.15, 0.3, 12), r0 * 0.05, 6, len * 10);
  /** a plate: a box bowed out along its face (its front +z), trimmed in gold along its foot */
  const plate = (w: number, h: number, d: number, bow: number) => {
    const geo = shapes.box(w, h, d, 6, 4, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2);
      p.setZ(i, p.getZ(i) + bow * (1 - x * x * 0.8) * (1 - y * y * 0.3));
    }
    geo.computeVertexNormals();
    return geo;
  };
  const trim = (w: number) => shapes.box(w, 0.025, 0.035);

  // --- legs: plated thighs, greaves, knee cops ringed in gold, broad sabatons
  S.skinPair(lim(P.thighL + 0.06, 0.11, 0.09), under, j.thighL, j.kneeL, j.thighR, j.kneeR, P.thighL - 0.12, P.thighL);
  S.pair(plate(0.16, P.thighL * 0.8, 0.04, 0.05), slate, j.thighL, j.thighR, [0, -P.thighL * 0.45, 0.08], [0.05, 0, 0]);
  S.pair(shapes.cylinder(0.1, 0.085, P.shinL * 0.9, 10).translate(0, -P.shinL * 0.48, 0), slate, j.kneeL, j.kneeR, [0, 0, 0.01]);
  S.pair(shapes.sphere(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), slate, j.kneeL, j.kneeR, [0, 0, 0.05], [Math.PI / 2, 0, 0], [1, 1, 0.8]);
  S.pair(shapes.torus(0.07, 0.012, 6, 16), gold, j.kneeL, j.kneeR, [0, 0, 0.08]);
  S.pair(shapes.torus(0.095, 0.012, 6, 16).rotateX(Math.PI / 2), gold, j.kneeL, j.kneeR, [0, -P.shinL * 0.9, 0]);
  S.pair(organic(shapes.box(0.15, 0.08, 0.28, 3, 2, 3), 0.01, 8, 5), slate, j.ankleL, j.ankleR, [0, -0.03, 0.06]);
  S.pair(trim(0.15), gold, j.ankleL, j.ankleR, [0, 0.0, 0.2]);

  // --- hips: a belt of gold-bossed plates, faulds over the hips, and the tabard hanging before and behind
  S.add(shapes.cylinder(0.27, 0.29, 0.12, 18), under, j.hips, [0, 0.06, 0]);
  S.add(shapes.torus(0.285, 0.022, 6, 24).rotateX(Math.PI / 2), gold, j.hips, [0, 0.1, 0]);
  S.add(shapes.cylinder(0.06, 0.06, 0.03, 10).rotateX(Math.PI / 2), gold, j.hips, [0, 0.07, 0.29]);
  S.pair(plate(0.16, 0.18, 0.03, 0.03), slate, j.hips, null, [0.2, -0.04, 0.08], [0.1, 0.6, 0.2]);
  const tabardF = joint(j.hips, 0, 0.0, 0.18), tabardB = joint(j.hips, 0, 0.0, -0.17);
  const long = warden ? 0.78 : 0.42;
  for (const [tab, s] of [[tabardF, 1], [tabardB, -1]] as const) {
    S.add(plate(0.24, long, 0.03, 0.02).translate(0, -long / 2, 0), slate, tab, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]);
    S.add(trim(0.25).translate(0, -long, 0.02 * s), gold, tab);
    S.pair(shapes.box(0.022, long, 0.035).translate(0, -long / 2, 0), gold, tab, null, [0.12, 0, 0.005 * s]);
  }

  // --- torso: a cuirass of carved slate over a dark undercoat, a gorget, the lantern's cage in the chest
  S.add(shapes.cylinder(0.25, 0.22, 0.3, 16).scale(1, 1, 0.78), slate, j.spine, [0, 0.16, 0]);
  S.add(shapes.cylinder(0.36, 0.27, 0.42, 18).scale(1, 1, 0.74), slate, j.chest, [0, 0.12, -0.01]);
  S.add(shapes.torus(0.3, 0.02, 6, 24).rotateX(Math.PI / 2).scale(1, 1, 0.78), gold, j.chest, [0, -0.08, 0]);
  S.add(shapes.torus(0.12, 0.035, 8, 20).rotateX(Math.PI / 2), gold, j.chest, [0, P.torsoL * 0.5, 0]);
  S.add(shapes.sphere(0.11, 16, 12), core, j.chest, [0, 0.16, 0.2]);
  // (the lantern's cage: gold bars over its light, seen between the chest's two plates)
  for (const x of [-0.05, 0, 0.05]) S.add(shapes.box(0.012, 0.24, 0.012), gold, j.chest, [x, 0.16, 0.29]);
  S.add(shapes.torus(0.1, 0.014, 6, 18), gold, j.chest, [0, 0.16, 0.285]);
  const plateL = joint(j.chest, 0.11, 0.16, 0.25), plateR = joint(j.chest, -0.11, 0.16, 0.25);
  for (const [p, s] of [[plateL, 1], [plateR, -1]] as const) {
    S.add(plate(0.19, 0.3, 0.05, 0.035), slate, p, [0, 0, 0], [0, s * 0.35, 0]);
    S.add(shapes.box(0.022, 0.3, 0.03), gold, p, [-s * 0.095, 0, 0.04], [0, s * 0.35, 0]);
    S.add(trim(0.19), gold, p, [0, -0.15, 0.035], [0, s * 0.35, 0]);
  }
  if (!warden) S.add(plate(0.2, 0.12, 0.04, 0.03), slate, j.chest, [0, 0.16, 0.3]);
  S.add(plate(0.5, 0.36, 0.05, -0.04), slate, j.chest, [0, 0.2, -0.22], [0, Math.PI, 0]);

  // --- shoulders: round pauldrons in two lames, each rimmed in gold
  for (let i = 0; i < 2; i++) {
    const s = 1 - i * 0.18;
    S.pair(shapes.sphere(0.25 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), slate, j.shoulderL, j.shoulderR,
      [0.04 + i * 0.04, 0.07 - i * 0.1, 0], [0, 0, -0.35 - i * 0.25], [1, 0.85, 1.05]);
    S.pair(shapes.torus(0.24 * s, 0.016, 6, 24).rotateX(Math.PI / 2), gold, j.shoulderL, j.shoulderR,
      [0.04 + i * 0.04 + 0.025, 0.04 - i * 0.1, 0], [0, 0, -0.35 - i * 0.25], [1, 1, 1.05]);
  }
  S.pair(shapes.sphere(0.035, 8, 6), gold, j.shoulderL, j.shoulderR, [0.06, 0.29, 0]);

  // --- arms: plated upper arms and vambraces, couters, heavy gauntlets with gold knuckles
  S.skinPair(lim(P.upperL + 0.06, 0.09, 0.08), under, j.shoulderL, j.elbowL, j.shoulderR, j.elbowR, P.upperL - 0.12, P.upperL);
  S.pair(shapes.cylinder(0.095, 0.085, P.upperL * 0.6, 10).translate(0, -P.upperL * 0.55, 0), slate, j.shoulderL, j.shoulderR);
  S.pair(shapes.sphere(0.08, 10, 8), slate, j.elbowL, j.elbowR, [0, 0, -0.02]);
  S.pair(shapes.cylinder(0.08, 0.1, P.foreL * 0.85, 10).translate(0, -P.foreL * 0.5, 0), slate, j.elbowL, j.elbowR);
  S.pair(shapes.torus(0.1, 0.014, 6, 16).rotateX(Math.PI / 2), gold, j.elbowL, j.elbowR, [0, -P.foreL * 0.9, 0]);
  S.pair(organic(shapes.box(0.13, 0.15, 0.13, 2, 2, 2), 0.012, 9, 7), slate, j.handL, j.handR, [0, -0.08, 0.01]);
  S.pair(shapes.box(0.14, 0.03, 0.04), gold, j.handL, j.handR, [0, -0.13, 0.07]);

  // --- head: a crested helm, its face a plate with a slit of light; the Warden's horned
  S.add(shapes.cylinder(0.13, 0.15, 0.22, 16), slate, j.head, [0, 0.08, 0.01]);
  S.add(shapes.sphere(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), slate, j.head, [0, 0.19, 0.01]);
  S.add(plate(0.2, 0.2, 0.04, 0.04), slate, j.head, [0, 0.08, 0.13]);
  S.add(shapes.box(0.15, 0.022, 0.03), slit, j.head, [0, 0.11, 0.18]);
  S.add(shapes.box(0.012, 0.09, 0.03), slit, j.head, [0, 0.06, 0.18]);
  S.add(shapes.torus(0.15, 0.014, 6, 20).rotateX(Math.PI / 2), gold, j.head, [0, -0.02, 0.01]);
  // (the crest: a gold fin from brow to nape)
  S.add(shapes.box(0.025, warden ? 0.14 : 0.08, 0.34), gold, j.head, [0, 0.3, -0.01]);
  S.pair(shapes.box(0.02, 0.16, 0.12), slate, j.head, null, [0.12, 0.04, 0.08], [0, 0.4, 0]);
  if (warden) {
    S.pair(horn(0.42, 0.045, 1.6, V(0, 0, -1), V(0.8, 0.9, -0.35), 5), gold, j.head, null, [0.12, 0.17, 0.0]);
    S.pair(horn(0.2, 0.03, 0.9, V(0, 0, -1), V(0.6, 0.4, -0.8), 3), slate, j.head, null, [0.12, 0.08, -0.06]);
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
    j.shoulderL.rotation.z += 0.12;
    j.shoulderR.rotation.z += -0.12;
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
        j.shoulderL.rotation.z += -0.25 * w;
        j.shoulderR.rotation.z += 0.25 * w;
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
        // its chest thrown open, arms spread back, the helm bowed to aim its slit; held through the burn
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
    core.emissiveIntensity = (warden ? 3 + phaseNow * 2.2 : 2) + (open ? 4 + 2 * pulse : 0);
    slit.emissiveIntensity = 5 * glowSlit * (1 + phaseNow * 0.25);
    slate.emissiveIntensity = C.rest + 2.6 * traced(a) + (warden && phaseNow >= 2 ? 0.25 + 0.15 * pulse : 0);
  }

  const height = warden ? 4.3 : 2.5;
  return { root, kit, joints: j, animate, height, dispose() { kit.dispose(); } };
}
