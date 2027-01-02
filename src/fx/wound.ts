// The wound a strike leaves on what it struck: a gash along the way the blade went,
// glowing as it's opened, cooling to a dark scar and closed again. It is drawn by the body's own look
// (`engine/looks/kit.ts`) in the world's space, so it runs on across every piece of the body it passes and no mesh,
// map or material is added for it: a foe with a wound still draws with its kind. It rides on a joint of the body.
import { Maths, Mat4, Vec3, type Node } from '../engine/api/index.ts';
import type { Joints } from '../entities/models/rig';
import { tunable } from '../core/tuning';
import type { KitLooks } from '../core/materials';
import { addEffect } from './effects';

/** how long a wound is seen (s), its reach over a body 1.8 m tall and the least and most of it (m) */
export const WOUND = tunable('strikeWound', { life: 2.6, reach: 0.46, least: 0.25, most: 1.6 });
/** how many sizes, ages and turns of the cut's plane the one number tells apart, and how long a size's step is (m).
 *  (All of it in 24 bits, what a float holds exactly.) */
const SIZES = 8, AGES = 64, TURNS = 64;
const SIZE_STEP = 0.2;
// The first 21 bits already describe one cut. Use the spare high bits
// for the distance from the centre to either edge of a paired chop.
const PAIR_UNIT = SIZES * AGES * TURNS * TURNS;
const HALF_STEP = 0.025;
/** how far to the side of a body's middle a wound may be told from, on one 1.8 m tall (m) */
const ASIDE = 0.14;
/** under this the number is a wound's; the cloak's is from here to 0 (`KitLooks.u.uShine`) */
export const WOUND_FROM = -2;

const clamp = Maths.clamp;
const sign = (value: number): number => (value < 0 ? -1 : 1);

/** One number for a wound: how far it reaches (m), how old it is (0..1) and which way the cut's plane faces (a unit vector, folded onto a square). Read back by `wound_of` in the kit's shader. */
export function woundCode(reach: number, age: number, facing: Vec3, halfGap = 0): number {
  const sum = Math.abs(facing.x) + Math.abs(facing.y) + Math.abs(facing.z) || 1;
  let across = facing.x / sum, up = facing.y / sum;
  if (facing.z < 0) [across, up] = [(1 - Math.abs(up)) * sign(across), (1 - Math.abs(across)) * sign(up)];
  const turn = (value: number): number => clamp(Math.round((value * 0.5 + 0.5) * (TURNS - 1)), 0, TURNS - 1);
  const size = clamp(Math.round(reach / SIZE_STEP) - 1, 0, SIZES - 1);
  const old = clamp(Math.floor(age * AGES), 0, AGES - 1);
  const packed = size + SIZES * (old + AGES * (turn(across) + TURNS * turn(up)));
  return WOUND_FROM - packed - PAIR_UNIT * clamp(Math.round(halfGap / HALF_STEP), 0, 6);
}

/** Separation of the two cuts in metres, or zero for a single wound. */
export function woundGap(code: number): number {
  return code <= WOUND_FROM ? Math.floor((WOUND_FROM - code) / PAIR_UNIT) * 2 * HALF_STEP : 0;
}

/** The kit's shader's own reading of `woundCode`, and the light and the dark of the wound there. */
export const WOUND_WGSL = /* wgsl */ `
struct Wound { reach: f32, age: f32, facing: vec3f, half_gap: f32 }
fn wound_of(told: f32) -> Wound {
  // The code is already integral. Adding 0.5 rounds odd numbers up
  // once the pair's spacing uses the top bit of the mantissa.
  let packed = u32(${WOUND_FROM.toFixed(1)} - told);
  var w: Wound;
  w.half_gap = f32(packed / ${PAIR_UNIT}u) * ${HALF_STEP};
  w.reach = f32((packed & ${SIZES - 1}u) + 1u) * ${SIZE_STEP.toFixed(2)};
  w.age = f32((packed >> 3u) & ${AGES - 1}u) / ${AGES}.0;
  let turned = vec2f(f32((packed >> 9u) & ${TURNS - 1}u), f32((packed >> 15u) & ${TURNS - 1}u)) / ${TURNS - 1}.0 * 2.0 - 1.0;
  var facing = vec3f(turned, 1.0 - abs(turned.x) - abs(turned.y));
  let folded = max(-facing.z, 0.0);
  facing.x -= folded * select(-1.0, 1.0, facing.x >= 0.0);
  facing.y -= folded * select(-1.0, 1.0, facing.y >= 0.0);
  w.facing = normalize(facing);
  return w;
}
// how deep in the wound this point of the skin is (x: 1 its middle, 0 out of it), and how near it (y)
// (normal: the skin's own; depth: how far off it is seen)
fn wound_at(w: Wound, off: vec3f, normal: vec3f, depth: f32, grain: f32, fine: f32) -> vec2f {
  let out = length(off) / w.reach;
  if (out >= 1.0) { return vec2f(0.0); }
  // (on the side it was struck from alone, its middle being out in front of that: right round the body, a gash across the back
  // of a skull was on its mouth as it turned, as if it slid, and one across a chest a wire tied round it)
  let open = 1.0 - smoothstep(0.15, 0.6, dot(normal, off) / max(0.001, length(off)));
  if (open <= 0.0) { return vec2f(0.0); }
  // (a gash: wide in its middle, its lips torn by the grain, drawn out to a long point at both ends. As wide nearly to its
  // ends it was a wire laid round the body)
  let taper = pow(1.0 - out, 0.8);
  // (and never too thin to be seen from over his shoulder)
  let wide = max(0.024, 0.0066 * depth) * taper * (0.45 + 1.1 * fine) * (0.7 + 0.6 * w.reach);
  // (measured along the skin, not through the air: where a jaw or a cheekbone lies nearly in the cut's plane, the slit
  // spread over it and drew its edge)
  let level = dot(normal, w.facing);
  let across = dot(off, w.facing) + (grain - 0.5) * 0.012;
  let aside = abs(abs(across) - w.half_gap) / max(0.2, sqrt(max(0.0, 1.0 - level * level)));
  return vec2f(1.0 - smoothstep(wide * 0.35, wide, aside), (1.0 - smoothstep(0.0, 0.07, aside)) * taper) * open;
}
`;

/** The part of a body a wound at `at` rides on: his head for all that's over his neck, his chest down to his hips. (Not
 *  by the nearest of them: a blow is told from out in front of him.) */
export function woundedPart(joints: Joints, at: Vec3): Node {
  const place = new Vec3();
  if (at.y > joints.head.getWorldPosition(place).y) return joints.head;
  // (a chest's joint is under the ribs)
  return at.y > (joints.hips.getWorldPosition(place).y + joints.chest.getWorldPosition(new Vec3()).y) / 2 ? joints.chest : joints.hips;
}

const _middle = new Vec3(), _facing = new Vec3(), _turned = new Mat4();

export interface Wounded {
  /** the body's own numbers (`Model.kit.u`), and the joint the wound rides on */
  kit: KitLooks['u'];
  on: Node;
  /** where it was struck, the way the weapon went, and the way into the body (the world's); how far out from there, back the way
   *  it was struck from, the body's skin is well behind (m) */
  at: Vec3;
  way: Vec3;
  into: Vec3;
  clear?: number;
  /** how tall the body is (m), and how hard it was struck (1 a quick cut) */
  tall: number;
  hard?: number;
  /** Separation between the two blade tracks on a paired overhead (m). */
  gap?: number;
}

/** A wound opened on a body, in place of the one it had. */
export function openWound({ kit, on, at, way, into, clear = 0, tall, hard = 1, gap }: Wounded): void {
  const wound = kit.uWound.value;
  on.updateWorldMatrix(true, false);
  _turned.copy(on.matrixWorld).invert();
  // (never told from past his middle: struck at his far shoulder, all the skin in sight was behind the wound, and none was drawn)
  // (nor from out at his side: a long blade met him past his shoulder, and the gash was all on his back)
  const axis = _facing.setFromMatrixPosition(on.matrixWorld), off = _middle.copy(at).sub(axis).setY(0);
  const width = ASIDE * tall / 1.8;
  const halfGap = gap === undefined ? 0 : Math.min(width * 0.7, Math.max(0.065, gap / 2));
  // Centre the pair over the front of the joint. The view's impact point
  // is already out on the skin. Pulling it out again by the full clearance
  // put one blade beyond the visible face as the post rocked.
  const past = off.dot(into), aside = off.addScaledVector(into, -past), most = halfGap ? width * 0.1 : width;
  const over = Math.max(0, aside.length() - most) / Math.max(1e-6, aside.length());
  const middle = at.clone().addScaledVector(aside, -over)
    .addScaledVector(into, -clear - (halfGap ? past : Math.max(0, past))).applyMatrix4(_turned);
  const facing = new Vec3().crossVectors(way, into);
  if (facing.lengthSq() < 1e-6) facing.set(0, 1, 0);
  facing.normalize().transformDirection(_turned);
  // (as long on the skin however far out its middle is)
  const reach = Math.hypot(clamp(WOUND.reach * tall / 1.8 * hard, WOUND.least, WOUND.most), clear);
  let old = 0, told = 0;
  const tell = (): void => {
    // (nothing else brings a foe's joints up to date on the page: read as they last were, a gash hung where it was opened and
    // the head came up through it, from its crown to its mouth)
    on.updateWorldMatrix(true, false);
    _middle.copy(middle).applyMatrix4(on.matrixWorld);
    _facing.copy(facing).transformDirection(on.matrixWorld);
    told = woundCode(reach, old / WOUND.life, _facing, halfGap);
    wound.set(_middle.x, _middle.y, _middle.z, told);
    // (as the numbers are kept: one put away with its body, or struck over by a newer, is told by its own)
    told = wound.w;
  };
  tell();
  addEffect({
    update(dt) {
      if (wound.w !== told) return false;
      old += dt;
      if (old >= WOUND.life) return false;
      tell();
      return true;
    },
    dispose() { if (wound.w === told) wound.set(0, 0, 0, 0); },
  });
}
