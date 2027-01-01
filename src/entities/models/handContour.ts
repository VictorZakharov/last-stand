import { type Geometry, Mat4, Vec3 } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import type { Hand } from './hands';
import { finishPalm, palmRelief } from './handPalm';
import { fitNailBeds, knuckleRelief } from './handDetail';

/** Shape skin and plates together in bind space, once per sculpt and side. */
export function refineHand(hand: Hand) {
  const skin = hand.bareSkin!;
  const frames = [...hand.f, hand.thumb].map((d, i) => {
    const local = new Mat4().multiplyMatrices(skin.skeleton.boneInverses[2 + 3 * i], skin.bindMatrix);
    return { local, world: local.clone().invert(), len: d.len, width: d.r / 0.86 };
  });
  const p = new Vec3();
  for (const mesh of [skin, hand.nails]) {
    const nail = mesh === hand.nails;
    const g = mesh.geometry;
    const { position, color, skinIndex, skinWeight, normal } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      let strongest = 0;
      for (let j = 1; j < 4; j++) {
        if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, strongest)) strongest = j;
      }
      const digit = Math.floor((skinIndex.getComponent(i, strongest) - 1) / 3);
      if (!nail) {
        // Lift the saddle into the index and fill the hollow on its back.
        const saddle = soft((p.x + hand.s * 0.047) / 0.015) * soft((p.y + 0.08) / 0.018);
        p.y -= 0.006 * saddle;
        p.z += 0.0036 * saddle * ramp(p.z, -0.008, 0.004);
        const pad = soft((p.x + hand.s * 0.035) / 0.017) * soft((p.y + 0.05) / 0.026);
        p.z -= 0.002 * pad * ramp(p.z, -0.004, -0.019);
        thenar(p, hand.s);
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
        if (digit < 4) {
          // Start just before the last joint so it doesn't stand proud. Narrow
          // the nail with its bed, leaving more depth for the rounded pulp.
          const end = ramp((t - len[1]) / len[2], -0.48, 0.89);
          const reduction = fingertipTaper[digit] * end;
          p.x *= 1 - reduction;
          p.z *= 1 - 0.64 * reduction;
        }
        if (digit === 4) {
          thumbThickness(p, len[1], len[2]);
          thumbContour(p, len[1], len[2]);
          thumbProfile(p, len[1], len[2], hand.s, nail);
          p.y -= 0.005 * ramp(t, 0.002, len[1]);
        }
        p.applyMatrix4(world);
      }
      // The root spans both palm and thumb weights. Work on the continuous
      // surface after the contour changes, independent of the dominant bone.
      if (!nail) {
        const { local, world, len } = frames[4];
        p.applyMatrix4(local);
        thumbKnuckles(p, len[1] + 0.005, hand.s);
        {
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
    if (!nail) {
      roundWeb(g, hand.s);
      palmRelief(g, -hand.s);
      knuckleRelief(g, hand);
    }
    const rest = normal.clone(), next = new Vec3();
    g.computeVertexNormals();
    // Keep the original forearm seam normals and the sculpted veins.
    if (!nail) for (let i = 0; i < position.count; i++) {
      const blend = ramp(-position.getY(i), 0.032, 0.065);
      p.fromBufferAttribute(rest, i).lerp(next.fromBufferAttribute(g.attributes.normal, i), blend).normalize();
      g.attributes.normal.setXYZ(i, p.x, p.y, p.z);
    }
  }
  fitNailBeds(hand);
  finishPalm(skin.geometry, -hand.s);
}

// Ease the two sharp corners where the thumb meets the index. Only average
// across connected triangles so the facing sides stay separate.
function roundWeb(g: Geometry, side: number) {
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
  const passes = 14;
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
// before the nail bed so its rim stays seated on the fingertip.
function thumbKnuckles(p: Vec3, joint: number, side: number) {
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
  p.z -= region * back * (0.0018 * base + 0.00085 * hinge);
}

// Widen the shaft and fingertip in the straight bone frame, before bending
// the skin and nail together. Leave the base alone and ease through the
// distal joint so the added thickness comes mostly from the fleshy sections.
function thumbThickness(p: Vec3, joint: number, tip: number) {
  const t = -p.y;
  const free = ramp(t, 0.003, joint * 0.59);
  const hinge = soft((t - joint) / 0.010);
  const pad = ramp(t, joint, joint + 0.55 * tip);
  p.x *= 1 + free * (0.19 - 0.13 * hinge - 0.045 * pad);
  p.z *= 1 + free * (0.20 - 0.17 * hinge - 0.055 * pad);
  {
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
