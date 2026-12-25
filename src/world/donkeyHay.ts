// The donkey's hay (from Kenneth: "Have maybe the blacksmith put some hay in front of the donkey once in a while, have it
// slowly eat it and it goes away"): the crib it's kept in by the forge, the armful the smith brings (smithFeeds.ts), and
// the pile before the donkey, eaten a mouthful at a time from where its mouth is, down to a few wisps. It's eaten only
// while its head is down to it, as fast as has it gone by the time the donkey's to go: `due` is how long that is.
import { InstancedMesh, Mat4, Mesh, Node, Quat, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HAY } from '../data/swordPickup';
import type { Donkey } from '../entities/models/donkey';
import { clamp, mulberry } from '../util';
import { Batch, drawn, type ForgeMats } from './forgeKit';
import { groundHeight } from './ground';

const STALKS = [0xb9a052, 0xa89447, 0xcab268, 0x97934a] as const, OAK = [0x7a5f44, 0x6c533a, 0x866a4c] as const, IRON = 0x4a4c52;
/** the pile: how far it spreads and how high it stands (m), and of how many tufts */
const PILE = { r: 0.27, high: 0.15, tufts: 46 }, ARMFUL = 20;
/** what's never eaten of it, how much of the time to come its head's down to it, and the fastest and slowest it eats (a
 *  share a second) */
const EATS = { leaves: 0.04, share: 0.76, most: 1 / 45, least: 1 / 900 };
/** how much sooner it's done than it's due (s) */
const SPARE = 8;
/** its mouth in its head's own frame (m) */
const MOUTH = new Vec3(0, -0.345, 0.15);

/** One tuft: a lump of it, stalks sticking out of it every way. */
function tuft(rng: () => number): Batch {
  const b = new Batch(1, 8301);
  b.put(shapes.sphere(0.04, 7, 5), 0, 0.008, 0, 0x6f6030, [0.4, 0.9, 0.2], [1.2, 0.45, 1.1]);
  for (let k = 0; k < 21; k++) {
    const a = rng() * Math.PI * 2, l = 0.05 + rng() * 0.07, up = (rng() - 0.25) * 0.05, x = (rng() - 0.5) * 0.06, z = (rng() - 0.5) * 0.06, dx = Math.sin(a) * l, dz = Math.cos(a) * l;
    b.rod([x - dx, 0.018 + up * 0.2, z - dz], [x + dx, 0.024 + up, z + dz], 0.0024, drawn(rng, STALKS, 0.16), 0.0015, 3);
  }
  return b;
}

interface Tuft { x: number; y: number; z: number; yaw: number; size: number; /** the share of the pile left as it's eaten */ goes: number }

export class DonkeyHay {
  /** the pile and the crib, in the village's frame; and what's in his arms, laid by the errand */
  readonly node = new Node();
  readonly armful = new Node();
  /** how much of the pile's left (0 to 1) */
  left = 0;
  /** how long till it's to be eaten (s) */
  due = 0;
  private readonly pile: InstancedMesh;
  private readonly tufts: Tuft[];
  private readonly wisp: Mesh;
  private shown = -1;

  constructor(M: ForgeMats, private readonly donkey: Donkey) {
    const rng = mulberry(8302), geometry = tuft(rng).geometry();
    this.node.name = 'donkey hay';
    // (nearest its mouth goes first, and the top of it before what's under)
    this.tufts = Array.from({ length: PILE.tufts }, (_, k) => {
      const a = k * 2.39996, far = Math.sqrt((k + 0.5) / PILE.tufts), rise = PILE.high * (1 - far ** 1.7);
      return { x: Math.sin(a) * far * PILE.r, y: rise * (0.35 + 0.65 * rng()), z: Math.cos(a) * far * PILE.r, yaw: rng() * 7, size: 0.85 + rng() * 0.5, goes: 0 };
    });
    const eaten = [...this.tufts].sort((p, q) => (q.y * 2.2 - q.z * 0.9 - Math.hypot(q.x, q.z) * 0.5) - (p.y * 2.2 - p.z * 0.9 - Math.hypot(p.x, p.z) * 0.5));
    eaten.forEach((t, i) => { t.goes = 1 - (i + 1) / eaten.length; });
    this.pile = new InstancedMesh(geometry, M.hide, PILE.tufts);
    this.pile.name = 'hay pile';
    const full = new InstancedMesh(geometry, M.hide, ARMFUL), q = new Quat(), m = new Mat4(), up = new Vec3(0, 1, 0), v = new Vec3(), s = new Vec3();
    for (let k = 0; k < ARMFUL; k++) {
      const a = k * 2.39996, r = 0.115 * Math.sqrt(((k * 7) % ARMFUL + 0.5) / ARMFUL), size = 1 + rng() * 0.4;
      full.setMatrixAt(k, m.compose(v.set(((k + 0.5) / ARMFUL - 0.5) * 0.34, Math.sin(a) * r, Math.cos(a) * r), q.setFromAxisAngle(up, rng() * 7), s.set(size, size * 1.2, size)));
    }
    full.computeBoundingSphere();
    full.name = 'hay armful';
    this.armful.add(full);
    this.armful.visible = false;
    for (const mesh of [this.pile, full]) mesh.castShadow = mesh.receiveShadow = true;
    // (a few stalks at its lips while it chews)
    const lips = new Batch(1, 8303);
    for (let k = 0; k < 9; k++) { const x = (k - 4) * 0.009; lips.rod([x, 0, 0], [x * 2.6 + (rng() - 0.5) * 0.04, -0.035 - rng() * 0.05, 0.03 + rng() * 0.05], 0.0021, drawn(rng, STALKS, 0.16), 0.0014, 3); }
    this.wisp = lips.mesh(M.hide, 'hay at its lips', false);
    this.wisp.position.copy(MOUTH);
    this.wisp.visible = false;
    donkey.bone('head').add(this.wisp);
    this.node.add(this.pile, this.crib(M));
    for (const root of [this.node, this.armful, this.wisp]) root.traverse((o) => { o.userData.noMerge = true; });
    this.lay();
  }

  /** An oak crib of it by the forge, heaped, a fork stood in it. */
  private crib(M: ForgeMats): Node {
    const { x, z, yaw, half: [hx, hz], high } = HAY.crib, node = new Node(), rng = mulberry(8304), wood = new Batch(1, 8305), hay = new Batch(1, 8306), iron = new Batch(1, 8307);
    node.position.set(x, groundHeight(x, z), z);
    node.rotation.y = yaw;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wood.stand(0.055, high + 0.09, 0.055, sx * hx, 0, sz * hz, { edge: 0.009, rough: 0.003, tint: drawn(rng, OAK, 0.1), grain: 'y' });
    for (let k = 0; k < 3; k++) {
      const y = 0.1 + k * (high - 0.1) / 2.4;
      for (const s of [-1, 1]) {
        wood.hewn(hx * 2 + 0.06, 0.07, 0.022, 0, y, s * (hz + 0.012), { edge: 0.006, rough: 0.003, tint: drawn(rng, OAK, 0.1), grain: 'x' });
        wood.hewn(0.022, 0.07, hz * 2 + 0.06, s * (hx + 0.012), y, 0, { edge: 0.006, rough: 0.003, tint: drawn(rng, OAK, 0.1), grain: 'z' });
      }
    }
    // (heaped over its top: a mound under, stalks laid all over it)
    const mound = (px: number, pz: number): number => high * 0.82 + 0.2 * Math.max(0, 1 - (px / hx) ** 2) * Math.max(0, 1 - (pz / hz) ** 2);
    hay.put(shapes.sphere(1, 14, 8), 0, high * 0.45, 0, 0x93813f, [0, 0, 0], [hx * 0.98, high * 0.45 + 0.12, hz * 0.98]);
    for (let k = 0; k < 230; k++) {
      const px = (rng() * 2 - 1) * (hx - 0.03), pz = (rng() * 2 - 1) * (hz - 0.03), y = mound(px, pz) - rng() * 0.07, a = rng() * 7, l = 0.05 + rng() * 0.08, dx = Math.sin(a) * l, dz = Math.cos(a) * l, tip = (rng() - 0.45) * 0.07;
      hay.rod([px - dx, y - tip * 0.4, pz - dz], [px + dx, y + tip, pz + dz], 0.0028, drawn(rng, STALKS, 0.18), 0.0016, 3);
    }
    for (let k = 0; k < 40; k++) { const a = rng() * 7, r = 0.42 + rng() * 0.3, px = Math.sin(a) * r, pz = Math.cos(a) * r, b = rng() * 7; hay.rod([px, 0.006, pz], [px + Math.sin(b) * 0.1, 0.008, pz + Math.cos(b) * 0.1], 0.0024, drawn(rng, STALKS, 0.18), 0.0015, 3); }
    // the fork, its tines down in it
    const foot = new Vec3(-0.1, high * 0.75, -0.05), top = new Vec3(-0.3, high + 1.02, -0.24);
    wood.rod([foot.x, foot.y, foot.z], [top.x, top.y, top.z], 0.0145, 0xa9845a, 0.0135, 8);
    for (const s of [-1, 0, 1]) iron.rod([foot.x + s * 0.012, foot.y + 0.03, foot.z], [foot.x + 0.02 + s * 0.055, foot.y - 0.16, foot.z + 0.03], 0.006, IRON, 0.003, 6);
    node.add(wood.mesh(M.woodFree, 'hay crib'), hay.mesh(M.hide, 'crib hay', false), iron.mesh(M.metal, 'hay fork', false));
    return node;
  }

  /** where the pile lies (the village's frame) */
  get lies(): { x: number; z: number; yaw: number } { const { position: { x, z }, rotation } = this.pile; return { x, z, yaw: rotation.y }; }

  /** The armful set down at (x, z), to be eaten in `due` s; or as much of one as is `left`. */
  set(x: number, z: number, yaw: number, due: number, left = 1): void {
    this.left = left;
    this.due = due;
    this.pile.position.set(x, groundHeight(x, z), z);
    this.pile.rotation.y = yaw;
    this.lay();
  }
  clear(): void { this.left = this.due = 0; this.armful.visible = false; this.wisp.visible = false; this.lay(); }

  /** whether there's some yet it would put its head down for */
  get tempts(): boolean { return this.left > EATS.leaves + 0.005; }

  /** `dt` s of it: `eats` while its head is down to it. */
  tick(dt: number, eats: boolean): void {
    this.due = Math.max(0, this.due - dt);
    this.eats = eats && this.tempts;
    if (!this.eats) return;
    const rate = (this.left - EATS.leaves) / (Math.max(5, this.due - SPARE) * EATS.share);
    this.left = Math.max(EATS.leaves, this.left - clamp(rate, EATS.least, EATS.most) * dt);
  }
  private eats = false;
  /** A frame of it drawn, `seen` where anybody's by. */
  draw(seen: boolean): void {
    this.wisp.visible = seen && this.eats;
    if (seen) this.lay();
  }

  /** Each tuft of it as it's eaten: drawn down and pulled apart as its turn comes, the rest settling. */
  lay(): void {
    const { left, pile, tufts } = this;
    if (Math.abs(left - this.shown) < 0.0015 && left > 0 && this.shown > 0) return;
    this.shown = left;
    pile.visible = left > 0;
    if (!left) return;
    const m = new Mat4(), q = new Quat(), v = new Vec3(), s = new Vec3(), up = new Vec3(0, 1, 0), sinks = 0.45 + 0.55 * left;
    tufts.forEach((t, k) => {
      const share = clamp((left - t.goes) * tufts.length * 0.22 + 0.15, 0, 1), size = t.size * (share <= 0 ? 0 : 0.35 + 0.65 * share);
      pile.setMatrixAt(k, m.compose(v.set(t.x, t.y * sinks * share, t.z), q.setFromAxisAngle(up, t.yaw), s.set(size, size * (0.35 + 0.65 * share), size)));
    });
    pile.instanceMatrix.needsUpdate = true;
    pile.computeBoundingSphere();
  }

  /** The donkey's own head, where it's to be set before. */
  get by(): Donkey { return this.donkey; }
}
