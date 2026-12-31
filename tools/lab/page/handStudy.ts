// A separate right hand for the studio. Dimensions in mm, positive x toward
// the thumb and positive z toward the nails, before the rig bends the fingers.
import { Attribute, Box3, Geometry, LitMaterial, Mat4, Vec3 } from './sceneApi.ts';
import { surfaceNets } from '../../../src/entities/models/surfaceNets';
import { smin } from '../../../src/entities/models/sdf';
import { type Hand } from '../../../src/entities/models/hands';
import { clamp, smooth, mulberry } from '../../../src/util';
import { canvasOf, ctx2d, pbrMaterialMaps } from '../../../src/core/textures';
import { finishPalm, palmRelief } from './palmStudy';
import { fitNailBeds, knuckleRelief } from './handDetailStudy';

/** Successive refinements rendered alongside the original hand and the separate sculpt. */
export const studies = [
  'refined', 'thumb', 'anatomy', 'knuckles', 'full', 'taper', 'palm', 'fingers', 'detail',
] as const;

/** Refine the existing Mage surface while keeping the rig and tendon detail.
 * Work in the rest frames so the thumb and nail move together through the curl. */
export function refinedHand(hand: Hand, version: typeof studies[number]) {
  const thumbStudy = version !== 'refined';
  const detail = version === 'detail';
  const taperedFingers = version === 'fingers' || detail;
  const shapedPalm = version === 'palm' || taperedFingers;
  const taper = version === 'taper' || shapedPalm;
  const full = version === 'full' || taper;
  const joints = version === 'knuckles' || full;
  const anatomy = version === 'anatomy' || joints;
  const skin = hand.bareSkin!;
  const frames = [...hand.f, hand.thumb].map((d, i) => {
    const local = new Mat4().multiplyMatrices(skin.skeleton.boneInverses[2 + 3 * i], skin.bindMatrix);
    return { local, world: local.clone().invert(), len: d.len, width: d.r / 0.86 };
  });
  const p = new Vec3();
  for (const mesh of [skin, hand.nails]) {
    const nail = mesh === hand.nails;
    const g = mesh.geometry = mesh.geometry.clone();
    const { position, color, skinIndex, skinWeight, normal } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      let strongest = 0;
      for (let j = 1; j < 4; j++) {
        if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, strongest)) strongest = j;
      }
      const digit = Math.floor((skinIndex.getComponent(i, strongest) - 1) / 3);
      if (!nail) {
        const web = soft((p.x + hand.s * 0.044) / 0.011) * soft((p.y + 0.079) / 0.016);
        if (thumbStudy) {
          // Lift the saddle into the index and fill the hollow on its back.
          const saddle = soft((p.x + hand.s * 0.047) / 0.015) * soft((p.y + 0.08) / 0.018);
          p.y -= (detail ? 0.006 : 0.0035) * saddle;
          p.z += (detail ? 0.0036 : 0.0024) * saddle * ramp(p.z, -0.008, 0.004);
          const pad = soft((p.x + hand.s * 0.035) / 0.017) * soft((p.y + 0.05) / 0.026);
          p.z -= 0.002 * pad * ramp(p.z, -0.004, -0.019);
          if (anatomy) thenar(p, hand.s);
        } else {
          p.y += 0.002 * web;
          p.z -= (p.z + 0.004) * 0.14 * web;
        }
        const light = 1 + 0.013 * Math.sin(p.x * 240 + p.y * 130) * Math.cos(p.y * 207);
        const palm = ramp(normal.getZ(i), 0, -0.8);
        color.setXYZ(i, color.getX(i) * light * (1 + 0.09 * palm),
          color.getY(i) * light * (1 + 0.065 * palm), color.getZ(i) * (1 + 0.08 * palm));
      }
      if (digit >= 0) {
        const { local, world, len, width } = frames[digit];
        p.applyMatrix4(local);
        const t = -p.y;
        if (nail) {
          const u = clamp(Math.abs(p.x) / (width * 0.5), 0, 1);
          const v = clamp(((t - len[1]) / len[2] - 0.26) / 0.6, 0, 1);
          const border = Math.min(1 - u, 2 * v, 3 * (1 - v));
          p.z -= 0.00016 * soft(border / 0.18);
          const fold = 1 - 0.16 * soft(border / 0.15);
          const edge = ramp(v, 0.84, 0.98);
          const moon = soft((v - 0.17) / 0.1) * (1 - u * u);
          color.setXYZ(i, fold + 0.2 * edge, fold * (0.85 + 0.17 * moon + 0.33 * edge),
            fold * (0.83 + 0.14 * moon + 0.34 * edge));
        } else if (digit < 4) {
          const joint = soft(t / 0.009) + 0.7 * soft((t - len[1]) / 0.007);
          p.x *= 1 - 0.037 * joint;
          p.z -= 0.00044 * joint * ramp(p.z, 0, width * 0.65);
        }
        if (taperedFingers && digit < 4) {
          // Start just before the last joint so it doesn't stand proud. Narrow
          // the nail with its bed, leaving more depth for the rounded pulp.
          const end = ramp((t - len[1]) / len[2], -0.48, 0.89);
          const reduction = fingertipTaper[digit] * end;
          p.x *= 1 - reduction;
          p.z *= 1 - 0.64 * reduction;
        }
        if (digit === 4) {
          if (full) thumbThickness(p, len[1], len[2], taper);
          if (anatomy) thumbContour(p, len[1], len[2]);
          if (thumbStudy) thumbProfile(p, len[1], len[2], hand.s, nail);
          p.y -= 0.005 * ramp(t, 0.002, len[1]);
        }
        p.applyMatrix4(world);
      }
      // The root spans both palm and thumb weights. Work on the continuous
      // surface after the contour changes, independent of the dominant bone.
      if (joints && !nail) {
        const { local, world, len } = frames[4];
        p.applyMatrix4(local);
        thumbKnuckles(p, len[1] + 0.005, hand.s, full);
        if (taper) {
          // Broaden the fleshy base across both palm and thumb weights.
          // Keep the dorsal knuckle low and blend into the shaft before the hinge.
          const root = soft((p.y + 0.005) / 0.022) * ramp(Math.hypot(p.x, p.z), 0.032, 0.018);
          p.x *= 1 + 0.15 * root;
          p.z *= 1 + 0.16 * root * ramp(p.z, 0.005, -0.008);
        }
        p.applyMatrix4(world);
      }
      position.setXYZ(i, p.x, p.y, p.z);
    }
    if (!nail) roundWeb(g, hand.s, thumbStudy);
    if (!nail && shapedPalm) palmRelief(g);
    if (detail && !nail) knuckleRelief(g, hand);
    const rest = normal.clone();
    g.computeVertexNormals();
    // Keep the original forearm seam normals and the sculpted veins.
    if (!nail) for (let i = 0; i < position.count; i++) {
      const blend = ramp(-position.getY(i), 0.032, 0.065);
      p.fromBufferAttribute(rest, i).lerp(new Vec3().fromBufferAttribute(g.attributes.normal, i), blend).normalize();
      g.attributes.normal.setXYZ(i, p.x, p.y, p.z);
    }
    if (!nail && shapedPalm) finishPalm(g, mesh.material as LitMaterial, detail);
  }
  if (detail) fitNailBeds(hand);
}

// Ease the two sharp corners where the thumb meets the index. Only average
// across connected triangles so the facing sides stay separate.
function roundWeb(g: Geometry, side: number, thumbStudy: boolean) {
  const p = g.attributes.position, faces = g.index!.array;
  const near = new Map<number, number[]>();
  for (let k = 0; k < faces.length; k++) {
    const i = faces[k];
    if (Math.abs(p.getX(i) + side * 0.045) > 0.019 || Math.abs(p.getY(i) + 0.08) > 0.024) continue;
    const ring = near.get(i) ?? [];
    ring.push(faces[k % 3 === 2 ? k - 2 : k + 1]);
    near.set(i, ring);
  }
  const v = new Vec3(), sum = new Vec3();
  const passes = thumbStudy ? 14 : 6;
  for (let pass = 0; pass < passes; pass++) {
    const prev = p.clone();
    for (const [i, ring] of near) {
      sum.set(0, 0, 0);
      for (const j of ring) sum.add(v.fromBufferAttribute(prev, j));
      v.fromBufferAttribute(prev, i);
      const weight = soft((v.x + side * 0.045) / 0.013) * soft((v.y + 0.08) / 0.016);
      v.lerp(sum.multiplyScalar(1 / ring.length), 0.8 * weight);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
}

const fingertipTaper = [0.13, 0.12, 0.15, 0.19]; // index through little finger
const sq = (x: number) => x * x;
const soft = (x: number) => Math.exp(-x * x);
const ramp = (x: number, a: number, b: number) => smooth(clamp((x - a) / (b - a), 0, 1));

// The MCP head sits just behind the base hinge. Take volume off its flanks
// and carry a low extensor ridge forward to the narrower IP head. Fade out
// before the nail bed so its rim stays seated on the fourth-pass fingertip.
function thumbKnuckles(p: Vec3, joint: number, side: number, full: boolean) {
  const t = -p.y;
  const region = ramp(t, -0.026, -0.012) * ramp(t, joint + 0.006, joint + 0.001)
    * ramp(Math.hypot(p.x, p.z), 0.027, 0.016);
  if (!region) return;
  const back = ramp(p.z, -0.002, 0.009);
  const across = side * p.x;
  const base = soft((t + 0.002 - 0.12 * across) / 0.014);
  const hinge = soft((t - joint + 0.002 + 0.14 * across) / 0.008);
  const tendon = soft((across + 0.002) / 0.0045) * soft((t - 0.014) / 0.025);
  const crown = soft((across - 0.001) / 0.008);
  p.x *= 1 - region * (0.10 * base + 0.075 * hinge);
  p.z += region * back * (base * (0.0026 * crown - 0.0021)
    + hinge * (0.0014 * crown - 0.00125) + 0.00072 * tendon);
  if (full) p.z -= region * back * (0.0018 * base + 0.00085 * hinge);
}

// Widen the shaft and fingertip in the straight bone frame, before bending
// the skin and nail together. Leave the base alone and ease through the
// distal joint so the added thickness comes mostly from the fleshy sections.
function thumbThickness(p: Vec3, joint: number, tip: number, taper: boolean) {
  const t = -p.y;
  const free = ramp(t, 0.003, joint * 0.59);
  const hinge = soft((t - joint) / 0.010);
  const pad = ramp(t, joint, joint + 0.55 * tip);
  p.x *= 1 + free * (0.19 - 0.13 * hinge - 0.045 * pad);
  p.z *= 1 + free * (0.20 - 0.17 * hinge - 0.055 * pad);
  if (taper) {
    // Narrow the whole distal section, nail included, without shortening it.
    const end = ramp(t, joint * 0.75, joint + 0.7 * tip);
    p.x *= 1 - 0.16 * end;
    p.z *= 1 - 0.14 * end;
  }
}

// Fan the muscle from the heel of the palm to the thumb's first knuckle.
// The inner edge is a curved valley, not a straight line across the palm.
function thenar(p: Vec3, side: number) {
  const x = -side * p.x, y = -p.y;
  const along = ramp(y, 0.009, 0.075);
  const palm = ramp(p.z, -0.003, -0.018);
  const belly = soft((x - 0.018 - 0.021 * along) / 0.019) * soft((y - 0.043) / 0.027);
  const fold = soft((x - 0.009 - 0.025 * along ** 3) / 0.0045) * soft((y - 0.048) / 0.029);
  p.z += palm * (0.00125 * fold - 0.004 * belly);
  const base = soft((x - 0.049) / 0.016) * soft((y - 0.058) / 0.018);
  p.x -= side * 0.0038 * base;
  p.z += 0.0018 * base * ramp(p.z, -0.007, 0.004);
}

// Shape the thumb in the proximal bone frame. Carry the nail through the same
// arc as the skin. Keep the knuckle broad, pinch in just below it and flatten
// the distal pad on the side that bears against the index.
function thumbContour(p: Vec3, joint: number, tip: number) {
  const t = -p.y, u = (t - joint) / tip;
  const free = ramp(t, 0.003, 0.022);
  const neck = soft((u + 0.48) / 0.36);
  const head = soft((u + 0.05) / 0.22);
  const pulp = soft((u - 0.52) / 0.32);
  const end = ramp(u, 0.05, 0.86);
  p.x *= 1 + free * (0.045 * head - 0.034 * neck + 0.036 * pulp - 0.085 * end);
  p.z *= 1 - free * (0.092 * neck + 0.135 * end);
  if (p.z < 0) {
    const crease = soft((u - 0.04 + 0.06 * sq(p.x / 0.01)) / 0.075);
    p.z += ramp(p.z, 0, -0.008) * (0.0013 * crease - 0.0011 * pulp);
  }
  // Flex the proximal shaft toward the fingers and ease back over the IP joint.
  const flex = 0.22 * free, extend = 0.21 * ramp(u, -0.22, 0.32);
  const offset = Math.max(0, t - joint);
  p.y += p.z * (extend - flex);
  p.z += offset * extend - (t - 0.009) * flex;
}

// Local -Y runs along the thumb, +Z through its nail. Turn the whole distal
// cross section so the nail stays seated and the pulp faces the index.
function thumbProfile(p: Vec3, joint: number, tip: number, side: number, nail: boolean) {
  const t = -p.y, u = (t - joint) / tip;
  const shaft = soft((t - joint * 0.63) / 0.011) * ramp(t, 0.004, 0.017);
  const pad = soft((u - 0.58) / 0.36);
  const crease = soft(u / 0.12);
  p.x *= 1 - 0.085 * shaft - 0.045 * ramp(u, 0.55, 1);
  p.z *= 1 - 0.07 * shaft;
  if (p.z < 0) p.z *= 1 + 0.055 * pad - 0.075 * crease;
  else p.z *= 1 - 0.065 * soft(u / 0.23);
  if (nail) {
    const corner = sq(clamp(p.x / 0.0068, -1, 1));
    // The nail follows the turn down onto the pulp at the free edge.
    p.z -= 0.00027 * corner + 0.00019 * ramp(u, 0.46, 0.23)
      + 0.00061 * ramp(u, 0.68, 0.89);
  }
  const roll = -side * 0.24 * ramp(t, 0.007, joint + 0.006);
  const x = p.x, z = p.z;
  p.x = x * Math.cos(roll) + z * Math.sin(roll);
  p.z = z * Math.cos(roll) - x * Math.sin(roll);
  // Shallow concave profile above the flexion fold.
  const angle = 0.13 * ramp(u, -0.32, 0.38);
  const y = p.y + joint;
  p.y = y * Math.cos(angle) + p.z * Math.sin(angle) - joint;
  p.z = p.z * Math.cos(angle) - y * Math.sin(angle) - 0.0009 * shaft;
}

// A low arch over the metacarpals, hollow in the palm between the two pads.
function palm(x: number, y: number, z: number) {
  const t = -y;
  const flare = ramp(t, 3, 78);
  const half = 28 + flare * 15;
  const root = ramp(t, 48, 104);
  const depth = 17.6 - 3.6 * flare - 5.6 * root;
  const u = (x + 3 * Math.sin(t / 31)) / half;
  const bow = 1.3 * flare * (1 - 1.3 * u * u);
  let ridge = 0;
  if (z > 0 && t > 12) {
    for (const axis of [-34, -11, 11, 34]) {
      const off = x - axis * (0.51 + 0.49 * ramp(t, 12, 98));
      ridge += (1.1 * soft(off / 4.2) * soft((t - 56) / 36)
        + 1.6 * soft(off / 8) * soft((t - 94 + sq((axis - 8) / 13)) / 17));
    }
  }
  const v = (z - bow) / (depth + ridge);
  const end = Math.max(0, t - 82 + sq((x - 6) / 14) - 0.07 * x) / 24;
  const heel = Math.max(0, 4 - t) / 13;
  const oval = (Math.cbrt(Math.abs(u ** 3) + Math.abs(v ** 3) + end ** 3 + heel ** 3) - 1) * depth;
  const mound = (Math.sqrt(sq((x - 20 - 0.34 * (t - 38)) / 18) + sq((t - 38) / 34)
    + sq((z + 11) / 15)) - 1) * 15;
  const outer = (Math.sqrt(sq((x + 24) / 16) + sq((t - 46) / 40) + sq((z + 8) / 14)) - 1) * 14;
  const web = (Math.sqrt(sq((x - 41) / 15) + sq((t - 59) / 17) + sq((z + 8) / 8)) - 1) * 8;
  return smin(smin(smin(oval, mound, 10), outer, 9), web, 7);
}

function digit(frame: Mat4, lengths: number[], width: number, thumb: boolean) {
  const e = frame.elements;
  const [a, b, c] = lengths.map(n => n * 1000);
  const end = a + b + c + (thumb ? 6 : 0);
  const tip = width * 0.81;
  const world = frame.clone().invert();
  const local = (x: number, y: number, z: number) => new Vec3(x, y, z).applyMatrix4(frame);
  const size = (t: number) => width * (1 - 0.21 * ramp(t, 1, end - 6)
    + 0.047 * soft((t - a) / 6) + 0.035 * soft((t - a - b) / 5)
    + 0.04 * soft((t - end + 8) / 6) + (thumb ? 0.28 * soft((t - 16) / 22) : 0));
  function field(x: number, y: number, z: number) {
    const t = -(e[1] * x + e[5] * y + e[9] * z + e[13]);
    if (t < -25 || t > end + 18) return 30;
    const u = e[0] * x + e[4] * y + e[8] * z + e[12];
    const v = e[2] * x + e[6] * y + e[10] * z + e[14];
    const r = size(t) * (thumb ? 1 : 0.72 + 0.28 * ramp(t, -11, 9));
    const side = v > 0 ? 0.84 - 0.13 * ramp(t, end - c, end - 6) : 0.94 + 0.09 * soft((t - end + 9) / 8);
    const cap = Math.max(0, t - end + tip, -t - (thumb ? 0 : 9));
    return Math.sqrt(sq(u) + sq(v / side) + sq(cap * r / tip)) - r;
  }
  return { field, local, world, a, b, c, end, width, tip, size };
}
type Finger = ReturnType<typeof digit>;

// Follow the arc of a short nail with a curved cuticle and a narrow pale edge.
function plates(fingers: Finger[]) {
  const pos: number[] = [], col: number[] = [], index: number[] = [], joints: number[] = [];
  const weights: number[] = [];
  for (const [i, f] of fingers.entries()) {
    const first = pos.length / 3;
    for (let row = 0; row <= 14; row++) for (let slot = 0; slot <= 16; slot++) {
      const u = slot / 8 - 1, v = row / 14;
      const x = u * f.width * 0.59 * (0.84 + 0.16 * Math.sin(v * Math.PI));
      const t = f.end - (i === 4 ? 18 : 15) + v * (i === 4 ? 15 : 12.5) + sq(u) * (2 - 3.2 * v);
      const r = f.size(t), cap = Math.max(0, t - f.end + f.tip);
      const z = Math.sqrt(Math.max(0, sq(r) - sq(x) - sq(cap * r / f.tip)))
        * (0.84 - 0.13 * ramp(t, f.end - f.c, f.end - 6));
      const border = Math.min(1 - Math.abs(u), v * 2, (1 - v) * 3);
      const at = new Vec3(x, -t, z + 0.29 - 0.52 * soft(border / 0.11)).applyMatrix4(f.world);
      pos.push(at.x / 1000, at.y / 1000, at.z / 1000);
      const moon = soft((v - 0.17) / 0.09) * (1 - u * u), edge = ramp(v, 0.87, 0.97);
      const fold = 1 - 0.16 * soft(border / 0.13);
      col.push(fold, fold * (0.86 + 0.18 * moon + 0.3 * edge), fold * (1.14 + 0.16 * moon + 0.29 * edge));
      joints.push(3 * i + 3, 0, 0, 0);
      weights.push(1, 0, 0, 0);
      const k = first + row * 17 + slot;
      if (row && slot) index.push(k - 18, k - 1, k, k - 18, k, k - 17);
    }
  }
  const g = new Geometry();
  for (const [name, values, width] of [
    ['position', pos, 3], ['color', col, 3], ['skinIndex', joints, 4], ['skinWeight', weights, 4],
  ] as const) g.setAttribute(name, new Attribute(Float32Array.from(values), width));
  g.setAttribute('uv', new Attribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The two faces of the bind pose occupy separate halves of a texture. Paint
// along the actual joint lines so the wrinkles bend with the skinned surface.
function maps(fingers: Finger[]) {
  const albedo = canvasOf(1024), normal = canvasOf(1024), rough = canvasOf(1024);
  const color = ctx2d(albedo), relief = ctx2d(normal), gloss = ctx2d(rough);
  for (const [g, base] of [[color, '#fffaf5'], [relief, '#8080ff'], [gloss, '#dedede']] as const) {
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 1024);
    g.scale(2.5, 4.5);
    g.translate(79, 15);
  }
  const random = mulberry(4127);
  function fold(p: number[], amount: number) {
    for (const [g, ink, shift] of [[color, '#9c4c34', 0], [relief, '#8056f8', -0.22],
      [relief, '#80acf8', 0.22], [gloss, '#ffffff', 0]] as const) {
      g.globalAlpha = amount;
      g.strokeStyle = ink;
      g.lineWidth = 0.42;
      g.beginPath();
      g.moveTo(p[0], p[1] + shift);
      g.bezierCurveTo(p[2], p[3] + shift, p[4], p[5] + shift, p[6], p[7] + shift);
      g.stroke();
      g.globalAlpha = 1;
    }
  }
  for (const line of [
    [-41, 81, -16, 86, -9, 76, 16, 76], [42, 78, 18, 76, 0, 68, -26, 56],
    [38, 76, 6, 66, 0, 37, 10, 12], [-15, 85, -13, 68, -3, 50, -6, 26],
    [-23, 9, -11, 13, 6, 8, 25, 10],
  ]) {
    const p = line.map((v, i) => i % 2 ? v : v + 204.8);
    fold(p, 0.09);
    fold(p.map(v => v + random() * 1.4), 0.045);
  }
  for (const f of fingers.slice(0, 4)) for (const t of [f.a, f.a + f.b]) {
    const at = new Vec3(0, -t, 0).applyMatrix4(f.world);
    for (const chart of [0, 204.8]) for (let j = -2; j <= 2; j++) {
      if (chart && Math.abs(j) > 1) continue;
      const x = chart + at.x, y = -at.y + j * 1.16, w = (0.44 + random() * 0.34) * f.width;
      fold([x - w, y, x - 2, y + random() * 2, x + 3, y - 1, x + w, y + random() - 0.5],
        (chart ? 0.29 : 0.18) * (1 - Math.abs(j) * 0.37));
    }
  }
  for (const g of [color, gloss, relief]) g.resetTransform();
  for (let i = 0; i < 2500; i++) {
    const x = random() * 1024, y = random() * 1024, r = random() * 21 + 2;
    const ink = color.createRadialGradient(x, y, 0, x, y, r);
    ink.addColorStop(0, i % 3 === 0 ? '#ae463524' : '#df9b681c');
    ink.addColorStop(1, '#dba38200');
    color.fillStyle = ink;
    color.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 74000; i++) {
    const x = random() * 1024, y = random() * 1024;
    color.fillStyle = '#99493115';
    color.fillRect(x, y, 0.9, 1.2);
    relief.fillStyle = i % 2 ? '#918ff9' : '#6f71f9';
    relief.fillRect(x, y, 1, 1);
  }
  return pbrMaterialMaps({ albedo, normal, rough }, 1, 0.35);
}

/** Fit one new bare surface and its nail beds to the studio Mage's existing right-hand skeleton. */
export function handStudy(hand: Hand) {
  const mesh = hand.bareSkin!;
  const fingers = [...hand.f, hand.thumb].map((d, i) => {
    const frame = new Mat4().multiplyMatrices(mesh.skeleton.boneInverses[1 + 3 * i], mesh.bindMatrix);
    for (let k = 12; k <= 14; k++) frame.elements[k] *= 1000;
    return digit(frame, d.len, [10.8, 11.1, 10.1, 8.65, 12.6][i], i === 4);
  });
  const field = (x: number, y: number, z: number) => {
    let d = palm(x, y, z);
    for (let i = 0; i < 5; i++) {
      const blend = i === 4 ? 9 : 2 + 7 * ramp(-y, 118, 85);
      d = smin(d, fingers[i].field(x, y, z), blend);
    }
    return d;
  };
  const box = new Box3(new Vec3(-86, -218, -64), new Vec3(105, 17, 36));
  const { positions, normals, index } = surfaceNets(field, box, 1.65);
  const count = positions.length / 3;
  const joints = new Float32Array(count * 4), weights = new Float32Array(count * 4);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = positions.subarray(3 * i, 3 * i + 3);
    const base = palm(x, y, z);
    const candidates = fingers.map((f, k) => ({ f, k, distance: f.field(x, y, z) })).sort((a, b) =>
      a.distance - b.distance);
    const { f, k, distance } = candidates[0];
    const t = -f.local(x, y, z).y;
    const root = ramp(base - distance, -9, 8) * ramp(t, -11, 12);
    const mid = ramp(t, f.a - 9, f.a + 9), last = ramp(t, f.a + f.b - 7, f.a + f.b + 7);
    const bone = 1 + k * 3;
    joints.set([0, bone, bone + 1, bone + 2], i * 4);
    weights.set([1 - root, root * (1 - mid), root * (mid - last), root * last], i * 4);
    const flush = root * (soft((t - f.a) / 7) + soft((t - f.a - f.b) / 6) + 0.55 * last);
    const pad = ramp(normals[i * 3 + 2], 0.1, -0.7);
    const path = 10 + 0.16 * y + 3 * Math.sin(y / 13);
    const vein = (soft((x - path) / 2.2) + 0.68 * soft((x - path + 0.53 * (y + 43)) / 1.9)
      * ramp(y, -40, -65) + 0.61 * soft((x + 20 + 2 * Math.sin(y / 8)) / 2.1))
      * soft((y + 45) / 32) * (1 - pad);
    const knuckle = soft((t + 4) / 13) * soft(f.local(x, y, z).x / 11);
    const light = 1 + 0.1 * pad + 0.036 * Math.cos(x * 0.63 + z) * Math.sin(y * 0.52)
      + 0.035 * Math.cos(x * 0.19 + y * 0.23) - 0.045 * knuckle;
    colors.set([light * (1 + 0.05 * flush - 0.23 * vein), light * (1 - 0.14 * flush),
      light * (1 - 0.1 * flush + 0.025 * vein)], i * 3);
  }
  const g = new Geometry();
  const uv = new Float32Array(4 * count);
  const faces = index.slice();
  for (let i = 0; i < count; i++) {
    const u = (positions[3 * i] + 79) * 2.5 / 1024, v = 1 - (15 - positions[3 * i + 1]) * 4.5 / 1024;
    uv.set([u, v], 2 * i);
    uv.set([u + 0.5, v], 2 * (count + i));
  }
  for (let i = 0; i < index.length; i += 3) {
    const nz = (j: number) => normals[3 * index[i + j] + 2];
    if (nz(0) + nz(1) + nz(2) < 0) for (let k = 0; k < 3; k++) faces[i + k] += count;
  }
  for (let i = 0; i < positions.length; i++) positions[i] /= 1000;
  for (const [name, arr, size] of [['position', positions, 3], ['normal', normals, 3], ['color', colors, 3],
    ['skinIndex', joints, 4], ['skinWeight', weights, 4]] as const) {
    const both = new Float32Array(arr.length * 2);
    both.set(arr);
    both.set(arr, arr.length);
    g.setAttribute(name, new Attribute(both, size));
  }
  g.setIndex(faces);
  g.setAttribute('uv', new Attribute(uv, 2));
  mesh.geometry = g;
  const skin = mesh.material as LitMaterial;
  Object.assign(skin, maps(fingers));
  skin.roughness = 0.66;
  hand.nails.geometry = plates(fingers);
  const nail = hand.nails.material as LitMaterial;
  nail.color.copy(skin.color).multiplyScalar(1.35);
  nail.roughness = 0.39;
}
