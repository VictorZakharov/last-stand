// The donkey that draws Odo's cart (world/donkeyCart.ts): built of donkeyForm.ts's shape and donkeyTack.ts's harness as
// a few skins on one skeleton, and moved here. Its hooves are planted: each stays where it landed while it bears it,
// and its leg's joints are solved to reach it, so it never skates (as the Stag of Ash's, stag.ts). A walk of four beats,
// each hind hoof landing before the fore one on its side; stood, it shifts its weight, rests a hind leg, swishes its
// tail, turns an ear to a sound and looks at who comes by.
import { Bone, DoubleSide, Geometry, Material, Mesh, Node, Quat, Skeleton, SkinnedMesh, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as solids from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { groundHeight } from '../../world/ground';
import { clamp, damp, mulberry, smooth } from '../../util';
import { fur, pbrMaterialMaps } from '../../core/textures';
import { EAR, EYE, FORE, HIND, JAW, JOINTS, joint, NECK, TAIL, type At } from './donkeyForm';
import { donkeyMade, type DonkeyParts } from './donkeyParts';
import { triplanar } from './triplanar';

/** Where each joint stands, on the ground's middle under it, and which joint it hangs on. */
const STANDS: Record<string, { at: At; on: string | null }> = {
  body: { at: [0, 0.84, 0], on: null }, neck: { at: NECK[0], on: 'body' }, nape: { at: NECK[1], on: 'neck' }, head: { at: NECK[2], on: 'nape' },
  jaw: { at: JAW, on: 'head' }, earL: { at: EAR.at, on: 'head' }, earR: { at: [-EAR.at[0], EAR.at[1], EAR.at[2]], on: 'head' },
  lidL: { at: EYE.at, on: 'head' }, lidR: { at: [-EYE.at[0], EYE.at[1], EYE.at[2]], on: 'head' },
  tail: { at: TAIL[0], on: 'body' }, tailMid: { at: TAIL[1], on: 'tail' }, tailTip: { at: TAIL[2], on: 'tailMid' },
};
for (const [leg, points] of [['fore', FORE], ['hind', HIND]] as const) for (const s of [1, -1]) {
  const name = leg + (s > 0 ? 'L' : 'R'), at = (p: At): At => [p[0] * s, p[1], p[2]];
  ['Top', 'Low', 'Cannon', 'Hoof'].forEach((bone, i) => { STANDS[name + bone] = { at: at(points[i]), on: i ? name + ['Top', 'Low', 'Cannon'][i - 1] : 'body' }; });
}

/** A walk's stride (m), the share of it a hoof is down, how high one lifts (m), and when each leg lands in it (`LEGS`'
 *  order: fore left, fore right, hind left, hind right); how far its trunk is let down for its legs to reach that far
 *  (m), and how far a hoof's heel is up as it leaves the ground (rad). At 0.9 m it trotted along in short quick steps
 *  (from Kenneth: "walking naimtion could be better"): a donkey of its height goes some 1.1 m a stride, one a second. */
const WALK = { stride: 1.1, down: 0.6, lift: 0.085, lands: [0.25, 0.75, 0, 0.5], sinks: 0.036, heel: 0.5 };
/** stood, a hoof further than this from its rest steps back under it (m), one at a time, in this long (s) */
const STAND = { off: 0.055, step: 0.42, lift: 0.05 };
/** how far each of a leg's joints turns as it folds (its elbow or stifle, its knee or hock; rad for each of `fold`) */
const FOLDS = { fore: [-0.62, 1.45], hind: [0.85, -1.05] } as const;
/** its trunk's height as it stands (m), a little under its legs' whole length */
const TRUNK = 0.84, GIVES = 0.012;
/** with its mouth at the grass: its neck let down joint by joint, its head hung from it, its trunk tipped over its fore legs
 *  (rad) and let down (m), one hoof set before the other (m), and its neck
 *  stretched out to it (its share) */
const GRAZES = { neck: 1.5, nape: 0.35, head: 1.62, reach: 0.28, tips: 0.1, down: 0.025, stride: 0.16 };

/** One leg: its bones, its rest under it, and where its hoof is planted or going (the world). */
export interface Leg {
  bones: Bone[]; rest: Vec3; fold: readonly [number, number]; hind: boolean;
  /** its joints as it stands, from its top joint's, in the trunk's frame (y, z) */
  links: readonly (readonly [number, number])[];
  at: Vec3; from: Vec3; now: Vec3; step: number; timed: boolean; pitch: number;
}
/** What it's asked for the frame, its root stood where its team is (world/donkeyTeam.ts). */
export interface DonkeyPose {
  /** how fast it goes ahead (m/s, back under 0), and how it bends into a turn (rad, to its left) */
  speed: number; bend: number;
  /** what it looks at (the world), or null */
  look: Vec3 | null;
  /** its nose down to the grass (0 to 1), and a tug on its halter (0 to 1) */
  graze: number; led: number;
}

/** Where joint `name` stands (a harness's). */
export const jointAt = (name: string): At => STANDS[name].at;

export class Donkey {
  readonly root = new Node();
  readonly bones: Bone[];
  triangles = 0;
  /** the foot of the ring under its chin, in its head's frame: where the lead is tied */
  readonly lead: Vec3;
  /** the saddle's left ring, in its body's frame: where the lead's other end is tied while nobody has it */
  readonly hook: Vec3;

  readonly legs: Leg[];
  private readonly rng = mulberry(77);
  private clock = 0;
  private round = 0;
  private walks = 0;
  private bob = 0;
  private lookYaw = 0;
  private lookPitch = 0;
  private graze = 0;
  private grazes = false;
  private bend = 0;
  private blink = 2;
  private rests = 0;
  private readonly ears = [0, 1].map(() => ({ at: 0, to: 0, until: 1 }));
  private swish = 0;
  private tailSwing = 0;
  private snort = 6;
  private readonly v = new Vec3();
  private readonly w = new Vec3();
  private readonly v2 = new Vec3();
  private readonly v3 = new Vec3();
  private readonly upright = new Quat();
  private readonly origin = new Vec3();

  constructor(parts: DonkeyParts) {
    this.root.name = 'donkey';
    this.bones = JOINTS.map((name) => { const bone = new Bone(); bone.name = `donkey ${name}`; return bone; });
    for (const name of JOINTS) {
      const { at, on } = STANDS[name], bone = this.bones[joint(name)], from = on ? STANDS[on].at : [0, 0, 0];
      bone.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (on ? this.bones[joint(on)] : this.root).add(bone);
    }
    this.root.updateMatrixWorld(true);
    const skeleton = new Skeleton(this.bones), kit = createKit(0x7a6a58);
    const nap = pbrMaterialMaps(fur(), 1, 1);
    const hide = triplanar(kit.rim({ name: 'donkeyHide', vertexColors: true, roughness: 0.86, normalMap: nap.normalMap, normalScale: new Vec2(0.5, 0.5) }, 0x8a7460, 0.22), 0.34);
    const horn = kit.rim({ name: 'donkeyHorn', vertexColors: true, roughness: 0.72 }, 0x8a7460, 0.15);
    const hair = kit.rim({ name: 'donkeyHair', vertexColors: true, roughness: 0.92, side: DoubleSide }, 0x8a7460, 0.2);
    const skin = (geometry: Geometry, material: Material, name: string, casts: boolean): void => {
      const mesh = new SkinnedMesh(geometry, material);
      mesh.name = name;
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      // The bind pose doesn't follow the cart. These skin nodes stay at
      // the donkey's feet, with room for raised ears and a stretched neck.
      // Keep casting parts for the same off-camera margin as the people.
      mesh.userData.drawnOn = mesh;
      mesh.userData.reach = 3 + (casts ? 8 : 0);
      this.root.add(mesh);
      mesh.updateMatrixWorld(true);
      mesh.bind(skeleton);
      this.triangles += geometry.index!.count / 3;
    };
    skin(parts.hide, hide, 'donkey hide', true);
    skin(parts.horn, horn, 'donkey horn', true);
    skin(parts.hair, hair, 'donkey hair', false);
    skin(parts.leather, kit.std({ name: 'donkeyLeather', vertexColors: true, roughness: 0.5, side: DoubleSide }), 'donkey leather', true);
    skin(parts.steel, kit.std({ name: 'donkeySteel', vertexColors: true, roughness: 0.32, metalness: 0.75 }), 'donkey steel', false);
    // its eyes: dark, wet, each a ball in its socket
    const wet = kit.std({ name: 'donkeyEye', color: 0x1c0f08, roughness: 0.05, metalness: 0 }), glint = kit.std({ name: 'donkeyGlint', color: 0xffffff, roughness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.55 });
    const ball = solids.sphere(EYE.r, 24, 16), head = this.bones[joint('head')], [hx, hy, hz] = STANDS.head.at;
    for (const s of [1, -1]) {
      const eye = new Mesh(ball, wet);
      eye.name = 'donkey eye';
      eye.position.set(EYE.at[0] * s - hx, EYE.at[1] - hy, EYE.at[2] - hz);
      // (the sky caught in it, high on its front: with none, a dark eye in a dark face looks blind)
      for (const [x, y, z, r] of [[0.83, 0.42, 0.36, 0.0042], [0.93, -0.2, -0.3, 0.0018]] as const) {
        const spark = new Mesh(solids.sphere(r, 8, 6), glint);
        spark.name = 'donkey glint';
        spark.position.set(x * s, y, z).normalize().multiplyScalar(EYE.r - r * 0.72);
        eye.add(spark);
      }
      head.add(eye);
    }
    this.lead = parts.lead.clone().sub(new Vec3(...STANDS.head.at));
    this.hook = parts.hook.clone().sub(new Vec3(...STANDS.body.at));
    this.legs = [FORE, FORE, HIND, HIND].map((points, i) => {
      const s = i % 2 ? -1 : 1, hind = i > 1, name = `${hind ? 'hind' : 'fore'}${s > 0 ? 'L' : 'R'}`;
      return {
        bones: ['Top', 'Low', 'Cannon', 'Hoof'].map((bone) => this.bones[joint(name + bone)]), hind, fold: hind ? FOLDS.hind : FOLDS.fore,
        rest: new Vec3(points[4][0] * s, 0, points[4][2]), links: points.map(([, y, z]) => [y - points[0][1], z - points[0][2]] as const),
        at: new Vec3(), from: new Vec3(), now: new Vec3(), step: -1, timed: false, pitch: 0,
      };
    });
  }

  /** Joint `name`'s bone (a harness's, and what's tied to it). */
  bone(name: string): Bone { return this.bones[joint(name)]; }

  /** How far its saddle is off where it stands at rest (m): what the shafts hang from. */
  saddle(): number { return this.bone('body').position.y - TRUNK; }

  /** Stood where its root is at once, its hooves under it. */
  placed(): void {
    this.root.updateMatrixWorld(true);
    this.frameOrigin(this.origin);
    for (const leg of this.legs) {
      this.restOf(leg, leg.at);
      leg.now.copy(leg.at);
      leg.from.copy(leg.at);
      leg.pitch = 0;
      leg.step = -1;
    }
  }

  private frameOrigin(out: Vec3): Vec3 {
    return this.root.parent?.getWorldPosition(out) ?? out.set(0, 0, 0);
  }

  /** The same road changes coordinate frames at the east gate. The bones
   *  follow their parent, but the planted soles and both ends of an ongoing
   *  step are in world coordinates. Move them together without resetting gait. */
  private followOrigin(): void {
    const here = this.frameOrigin(this.v);
    if (here.equals(this.origin)) return;
    const offset = this.w.subVectors(here, this.origin);
    this.origin.copy(here);
    for (const leg of this.legs) {
      leg.at.add(offset);
      leg.from.add(offset);
      leg.now.add(offset);
    }
  }

  private restOf(leg: Leg, out: Vec3): Vec3 {
    // (grazing, it stands with a fore hoof out before it and the other back)
    out.copy(leg.rest);
    if (!leg.hind && this.grazes) out.z += leg === this.legs[0] ? GRAZES.stride : -GRAZES.stride * 0.45;
    this.root.localToWorld(out);
    out.y = groundHeight(out.x, out.z);
    return out;
  }

  /** The next frame of it: `dt` on, its root moved there already. */
  pose(dt: number, p: DonkeyPose): void {
    this.clock += dt;
    const t = this.clock, { root } = this, body = this.bone('body');
    this.grazes = p.graze > 0.5 && Math.abs(p.speed) < 0.01;
    const pace = Math.abs(p.speed), walking = pace > 0.06;
    this.walks = damp(this.walks, walking ? Math.min(1, pace / 0.7) : 0, 6, dt);
    // (off from a stand on the hind leg next to lift)
    if (!walking && this.walks < 0.05 && !this.legs.some((leg) => leg.step >= 0)) this.round = p.speed < 0 ? 0.02 : WALK.down - 0.03;
    this.round = (((this.round + (p.speed * dt) / WALK.stride) % 1) + 1) % 1;
    root.updateMatrixWorld(true);
    this.followOrigin();
    this.stepLegs(dt, p.speed, walking);
    // its trunk: dipping as each fore leg takes it, rolling a little to the leg that bears it, breathing
    const beat = this.round * Math.PI * 2, breath = Math.sin(t * 1.55), w = this.walks;
    this.bob = Math.cos(beat * 2 + 0.6) * 0.012 * w;
    this.rests = damp(this.rests, !walking && Math.sin(t * 0.11) > 0.1 ? 1 : 0, 1.6, dt);
    const slouch = this.rests * (1 - w);
    body.position.set(Math.sin(beat) * 0.012 * w + 0.014 * slouch, TRUNK - GIVES + this.bob - WALK.sinks * w - GRAZES.down * this.graze, 0.004 * Math.sin(t * 0.37) * (1 - w));
    body.rotation.set(Math.sin(beat * 2 + 1.2) * 0.012 * w + 0.018 * w * Math.sign(p.speed) + GRAZES.tips * this.graze, Math.sin(beat) * 0.026 * w, Math.sin(beat + 0.5) * 0.027 * w - 0.028 * slouch);
    body.scale.set(1 + 0.007 * breath, 1 + 0.004 * breath, 1);
    root.updateMatrixWorld(true);
    for (const leg of this.legs) this.reach(leg);
    this.carryHead(dt, p, beat);
    this.livelies(dt, beat);
    root.updateMatrixWorld(true);
  }

  /** Each hoof held where it stands, or carried on to where it lands next. */
  private stepLegs(dt: number, speed: number, walking: boolean): void {
    const ahead = this.v.set(0, 0, 1).transformDirection(this.root.matrixWorld), dir = Math.sign(speed) || 1;
    const busy = this.legs.some((leg) => leg.step >= 0);
    this.legs.forEach((leg, i) => {
      const turn = (((this.round - WALK.lands[i]) * dir) % 1 + 1) % 1, rest = this.restOf(leg, this.w);
      const swing = turn > WALK.down ? (turn - WALK.down) / (1 - WALK.down) : -1;
      const wasLanding = leg.step >= 0.84;
      if (walking) {
        // (off the ground with its turn in the stride; the first steps from a stand begin as their turn comes)
        if (leg.step < 0 && swing >= 0 && swing < 0.7) { leg.step = swing; leg.timed = false; leg.from.copy(leg.now); }
        if (leg.step >= 0 && !leg.timed) leg.step = swing < leg.step - 0.02 ? 1 : Math.max(leg.step, swing);
      }
      // (left too far behind, by a start or a turn: it catches up out of its turn)
      if (walking && leg.step < 0 && Math.abs(this.v2.subVectors(leg.at, rest).dot(ahead)) > WALK.stride * WALK.down * 0.5 + 0.09 && !(swing >= 0)) { leg.step = 0; leg.timed = true; leg.from.copy(leg.at); }
      if (leg.step >= 0 && (leg.timed || !walking)) { leg.timed = true; leg.step = Math.min(1, leg.step + dt / (walking ? 0.26 : STAND.step)); }
      if (leg.step < 0 && !walking && !busy && !this.legs.some((o) => o.step >= 0) && leg.at.distanceTo(rest) > STAND.off) { leg.step = 0; leg.timed = true; leg.from.copy(leg.at); }
      if (leg.step < 0) {
        // (its heel comes up behind it as its weight goes on over it, its toe planted till it goes)
        const late = walking && dir > 0 ? smooth(clamp((turn / WALK.down - 0.74) / 0.26, 0, 1)) : 0;
        leg.now.copy(leg.at);
        leg.pitch = damp(leg.pitch, WALK.heel * late, 26, dt);
        return;
      }
      // (it lands as far ahead of its rest as the ground will carry it back by the time it lifts)
      const reach = leg.timed ? (walking ? 0.12 * dir : 0) : (WALK.stride * WALK.down * 0.5 + (1 - leg.step) * WALK.stride * (1 - WALK.down)) * dir;
      // Commit to the patch of ground below the hoof before it comes
      // down. In a turn its rest swings round with the trunk, dragging
      // the outside foot several centimetres after first contact.
      if (!wasLanding) {
        leg.at.copy(rest).addScaledVector(ahead, reach);
        leg.at.y = groundHeight(leg.at.x, leg.at.z);
      }
      const s = leg.step, k = smooth(clamp((s - 0.06) / 0.83, 0, 1));
      const was = this.v3.copy(leg.now);
      leg.now.lerpVectors(leg.from, leg.at, k);
      // (up quick, folded under it, and let down slowly out before it)
      const lift = Math.sin(Math.PI * Math.min(1, s ** 0.75)) ** 1.6;
      leg.now.y += lift * (leg.timed ? STAND.lift : WALK.lift * (leg.hind ? 0.85 : 1));
      // (stopped mid-stride, where it lands comes back under it: it goes there no faster than a leg swings)
      const far = leg.now.distanceTo(was);
      if (far > 5.5 * dt && dt > 0) { leg.now.lerpVectors(was, leg.now, (5.5 * dt) / far); if (s >= 1) leg.step = 0.999; }
      // A long outside stride can use up that speed allowance before
      // the toe is over its mark. Keep it clear of the ground until then.
      if (s > 0.72) {
        const away = Math.hypot(leg.now.x - leg.at.x, leg.now.z - leg.at.z);
        leg.now.y = Math.max(leg.now.y, groundHeight(leg.now.x, leg.now.z) + Math.min(0.012, away * 0.55));
      }
      // (its toe trails as it leaves the ground, and comes up to land flat)
      // Past 72% the hoof is already level. Extrapolating the cubic
      // through touchdown turned the toe back down by over a right angle.
      const unroll = smooth(clamp((s - 0.3) / 0.42, 0, 1));
      const pitch = leg.timed ? 0.5 * lift : (s < 0.3 ? WALK.heel + (1.12 - WALK.heel) * smooth(s / 0.3)
        : 1.12 * (1 - unroll)) - 0.22 * Math.sin(Math.PI * clamp((s - 0.6) / 0.4, 0, 1));
      leg.pitch = damp(leg.pitch, pitch, 22, dt);
      if (leg.step >= 1) { leg.step = -1; leg.now.copy(leg.at); }
    });
  }

  /** A leg's joints turned so its hoof is at `leg.now`: folded till it's as long as it's far, then swung to it. */
  private reach(leg: Leg): void {
    const [top, low, cannon, hoof] = leg.bones, { links, fold } = leg, body = top.parent!;
    // (its fetlock over its hoof, tipped by the hoof's pitch, in its trunk's frame from its top joint)
    const sole = this.root.worldToLocal(this.v.copy(leg.now)), [fy, fz] = [links[3][0] - links[4][0], links[3][1] - links[4][1]];
    const rested = this.rests * (1 - this.walks) * (leg === this.legs[2] ? 1 : 0), pitch = leg.pitch + 0.42 * rested;
    const c = Math.cos(pitch), s = Math.sin(pitch), toe = 0.0095 + 0.0515 * 1.12; // horn cup's ground ring
    // (tipped about its toe)
    const oz = fz - toe, y = sole.y + fy * c - oz * s, z = sole.z + toe + fy * s + oz * c;
    const at = body.worldToLocal(this.root.localToWorld(this.w.set(sole.x, y, z))).sub(top.position);
    // The fold is in the sagittal plane. Take out the hoof's own offset
    // from the shoulder before tilting that entire plane out to either side.
    // Using half the sideways distance left the outside foot above the road.
    const offset = leg.rest.x - STANDS[top.name.slice(7)].at[0];
    const down = -Math.sqrt(Math.max(0, at.y * at.y + at.x * at.x - offset * offset));
    const across = Math.atan2(at.x, -at.y) - Math.atan2(offset, -down);
    const far = Math.hypot(down, at.z);
    let lo = -0.12, hi = 1.5;
    const ends = (f: number): [number, number] => {
      let py = links[1][0], pz = links[1][1], turn = 0;
      for (const i of [1, 2]) {
        turn += f * fold[i - 1];
        const dy = links[i + 1][0] - links[i][0], dz = links[i + 1][1] - links[i][1], cs = Math.cos(turn), sn = Math.sin(turn);
        py += dy * cs - dz * sn;
        pz += dy * sn + dz * cs;
      }
      return [py, pz];
    };
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2, [py, pz] = ends(mid);
      if (Math.hypot(py, pz) > far) lo = mid; else hi = mid;
    }
    const f = (lo + hi) / 2, [py, pz] = ends(f), swing = Math.atan2(at.z, down) - Math.atan2(pz, py), by = Math.atan2(Math.sin(swing), Math.cos(swing));
    top.rotation.set(by, 0, across, 'ZXY');
    low.rotation.x = f * fold[0];
    cannon.rotation.x = f * fold[1];
    // Cancel the complete parent rotation, including the trunk's roll.
    // Separate Euler corrections twisted the foot sideways on a bend.
    hoof.rotation.set(pitch, 0, 0);
    hoof.quaternion.premultiply(this.upright.copy(body.quaternion).multiply(top.quaternion)
      .multiply(low.quaternion).multiply(cannon.quaternion).invert());
  }

  /** Its neck and head: nodding with its stride, bent into its turn, on what it looks at, or down at the grass. */
  private carryHead(dt: number, p: DonkeyPose, beat: number): void {
    const neck = this.bone('neck'), nape = this.bone('nape'), head = this.bone('head'), t = this.clock, w = this.walks;
    this.graze = damp(this.graze, p.graze, 1.7, dt);
    this.bend = damp(this.bend, p.bend, 4, dt);
    let yaw = 0.2 * Math.sin(t * 0.23) * Math.sin(t * 0.61) * (1 - w), pitch = 0;
    if (p.look) {
      const at = this.bone('body').worldToLocal(this.v.copy(p.look)).sub(neck.position);
      yaw = clamp(Math.atan2(at.x, at.z), -1.25, 1.25);
      pitch = clamp(Math.atan2(at.y - 0.25, Math.hypot(at.x, at.z)), -0.4, 0.35);
    }
    this.lookYaw = damp(this.lookYaw, yaw * (1 - 0.8 * this.graze), 2.4, dt);
    this.lookPitch = damp(this.lookPitch, pitch * (1 - this.graze), 2.4, dt);
    // (its head goes down as each fore leg takes its weight, and it swings its neck from its withers: a walk's nod)
    const nod = Math.sin(beat * 2 - 0.55) * 0.07 * w, g = this.graze, munch = Math.sin(t * 7.2), side = this.lookYaw + this.bend;
    const idle = 0.02 * Math.sin(t * 0.8);
    for (const [bone, on, name] of [[nape, 'neck', 'nape'], [head, 'nape', 'head']] as const) {
      bone.position.set(...STANDS[name].at).sub(this.v2.set(...STANDS[on].at)).multiplyScalar(1 + GRAZES.reach * g);
    }
    neck.rotation.set(0.05 + nod + 0.1 * w + GRAZES.neck * g - this.lookPitch * 0.35 + idle + p.led * 0.05, side * 0.34, 0);
    nape.rotation.set(-0.02 + GRAZES.nape * g - this.lookPitch * 0.25, side * 0.36, 0);
    head.rotation.set(-0.03 - nod * 0.7 - 0.06 * w - GRAZES.head * g + 0.045 * g * Math.sin(t * 1.9) - this.lookPitch * 0.4, side * 0.3, 0.05 * Math.sin(t * 0.37) * (1 - w) + side * -0.05);
    this.snort -= dt;
    if (this.snort < 0) this.snort = 9 + this.rng() * 16;
    const shaking = this.snort < 0.8 ? Math.sin(this.snort * 30) * Math.sin((this.snort / 0.8) * Math.PI) : 0;
    head.rotation.z += shaking * 0.13;
    this.bone('jaw').rotation.set(g > 0.6 || Math.sin(t * 0.19) > 0.62 ? 0.055 + 0.055 * munch : 0.01, 0, g > 0.6 ? 0.03 * Math.cos(t * 7.2) : 0);
    for (const [i, name] of ['earL', 'earR'].entries()) this.bone(name).rotation.z += shaking * 0.3 * (i ? 1 : 1);
  }

  /** Its ears turning each its own way, its lids, its tail. */
  private livelies(dt: number, beat: number): void {
    const t = this.clock, { rng } = this, w = this.walks;
    this.ears.forEach((ear, i) => {
      const s = i ? -1 : 1, bone = this.bone(i ? 'earR' : 'earL');
      ear.until -= dt;
      if (ear.until < 0) { ear.until = 0.8 + rng() * 3.6; ear.to = rng() < 0.4 ? 0.9 * rng() : -0.15 + 0.3 * rng(); }
      ear.at = damp(ear.at, ear.to, 11, dt);
      // (back and out as it turns to what's behind; flopping a hair with each step)
      bone.rotation.set(-0.1 - 0.42 * ear.at + 0.05 * Math.sin(beat * 2 - 0.9 + i * 0.3) * w, s * (1.15 * ear.at - 0.1), s * (-0.1 - 0.3 * ear.at + 0.02 * Math.sin(t * 1.3 + i)));
    });
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.6 + rng() * 4.2;
    const shut = this.blink < 0.2 ? Math.sin((this.blink / 0.2) * Math.PI) : 0;
    // (its upper lids down over the balls, about their own long way; a little heavy as it rests)
    for (const name of ['lidL', 'lidR']) this.bone(name).rotation.set(0, 0, (name === 'lidL' ? -1 : 1) * (1.25 * shut + 0.16 * this.rests));
    this.swish -= dt;
    if (this.swish < 0) this.swish = 2.4 + rng() * 5;
    const whisk = this.swish < 1.3 ? Math.sin((this.swish / 1.3) * Math.PI * 3) * Math.sin((this.swish / 1.3) * Math.PI) : 0;
    this.tailSwing = damp(this.tailSwing, 0.85 * whisk + 0.06 * Math.sin(beat) * w + 0.03 * Math.sin(t * 0.9), 9, dt);
    const lag = 0.7 * whisk;
    this.bone('tail').rotation.set(0.06 + 0.05 * w + 0.24 * Math.abs(whisk), 0, this.tailSwing * 0.75);
    this.bone('tailMid').rotation.set(0.05 * Math.sin(beat * 2) * w, 0, this.tailSwing * 0.55 + lag * 0.2);
    this.bone('tailTip').rotation.set(0.06 * Math.sin(beat * 2 - 0.7) * w, 0, this.tailSwing * 0.5 + lag * 0.35);
  }
}

export function* donkeySteps(tugX?: number): Generator<void, Donkey, undefined> {
  const parts = yield* donkeyMade(tugX);
  yield;
  return new Donkey(parts);
}
