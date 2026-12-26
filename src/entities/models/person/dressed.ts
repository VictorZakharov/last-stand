// One of the village's folk whole, his body in its clothes as Bulwark's people module makes it (grow.worker.ts), moved
// by the game's own rig. His hips, back and head stand as the harness made them; each arm
// and leg is bent between his own joint and where the rig has his hand or foot, so what he holds stays in his hand; what
// hangs (Bertram's apron, Odo's) is swung by the module's cloth, 240 bones after his joints.
import {
  Attribute, Bone, DataTexture, FrontSide, Geometry, LookMaterial, Mat4, Mesh, Node, Quat, Skeleton, SkinnedMesh,
  SRGBColorSpace, Vec3,
} from '../../../engine/api/index.ts';
import { rustLook, type RustShader } from '../../../engine/custom';
import { loadPeople } from '../../../engine/people';
import { G } from '../../../state';
import { tunable } from '../../../core/tuning';
import type { Hand } from '../hands';
import type { Joints } from '../rig';
import type { GrownBody, GrownBodyPart } from './growing';
import { handSkin, type SkinOn } from './handSkin';
import { LapCloth } from './lapCloth';
import { TWISTS } from './twists';
import type { Who } from './who';
import type { SatOn } from './worn';

/** The man he's put on: his rig, his hands as posed, what he's built of till then, and whether a piece is no clothing of
 *  his (what he holds). */
export interface BodyOnHim { joints: Joints; hands: readonly [Hand, Hand]; parts: readonly Mesh[]; keeps: RegExp }

/** each one's head beside the size he was made with, about where it turns on his neck: right for his height, it looked
 *  too big over his shoulders from a talk's 2 m. `dressedHead`: all of them, for trying a size by eye */
const HEADS: Readonly<Record<Who, number>> = { bertram: 0.88, hollis: 1, odo: 0.94 };
const HEAD = tunable('dressedHead', { size: 1 });

/** Whether what hangs swings, and how near he must be for it (m): at any distance in his room. Let go past 7 m it went
 *  back to how his legs carry it in one frame, up to 29 cm as he walked, and took 14 to 22 ms to be hung again. */
export const HANGS = { on: true, near: 100, seat: true };
/** Cloth that's to be seen for the first time hangs first: so many frames of it (the engine lets it down over a few, then
 *  brings it in over half a second), as many a frame of the game's as fit in `most` (ms). Walked in on, Hollis had a
 *  corner of his coat over his table for three quarters of a second. */
export const HANGS_FIRST = { frames: 60, most: 4 };
/** ...and in the lab so many a frame, whatever they take: by the clock its runs of one tree hung him differently. */
const HANGS_FIRST_IN_LAB = 8;
/** Who lays his hands on his lap as he gets up and sits (`overLap`). */
const LAPS: ReadonlySet<Who> = new Set<Who>(['hollis']);
/** Sat: his hips under this much of their height stood. */
const SAT_BELOW = 0.8;
/** What of a frame he took on the page (ms), for the lab: his joints, and what hangs. */
const pageNow = (): number =>
  (globalThis as { __labClock?: { realNow(): number } }).__labClock?.realNow() ?? performance.now();
export const BODY_COST = { joints: 0, cloth: 0, frames: 0 };

/** how many cells hang (`HangingCloth.bones`), and how much further than straight an arm or leg reaches before it's lengthened */
const CELLS = 240, STRAIGHT = 0.9995;
/** which way his thumb's nail faces at rest (his left, x across him; by the module's own colours of it) */
const NAIL = [-0.1, -0.4, 0.9] as const;
const DOWN = new Vec3(0, -1, 0), BACK = new Vec3(0, 0, 1);
/** about how far apart the points his hands' skin is read by are (his own metres) */
const SKIN_APART = 0.004;
const SIDES = [{ side: 'L', s: 1 }, { side: 'R', s: -1 }] as const;

const picked = new WeakMap<GrownBodyPart, DataTexture>();
function mapOf(part: GrownBodyPart): DataTexture | null {
  if (!part.side) return null;
  let map = picked.get(part);
  if (!map) {
    map = new DataTexture(part.map, part.side, part.side);
    map.colorSpace = SRGBColorSpace;
    map.needsUpdate = true;
    picked.set(part, map);
  }
  return map;
}

const shapes = new WeakMap<GrownBodyPart, Geometry>();
function shapeOf(part: GrownBodyPart): Geometry {
  let geometry = shapes.get(part);
  if (!geometry) {
    const { mesh } = part;
    geometry = new Geometry();
    geometry.setAttribute('position', new Attribute(mesh.positions, 3));
    geometry.setAttribute('normal', new Attribute(mesh.normals, 3));
    geometry.setAttribute('uv', new Attribute(mesh.uv, 2));
    geometry.setAttribute('color', new Attribute(mesh.colors, 4));
    geometry.setAttribute('skinIndex', new Attribute(part.joints, 4));
    geometry.setAttribute('skinWeight', new Attribute(part.weights, 4));
    geometry.setIndex(new Attribute(mesh.indices, 1));
    geometry.userData.shared = true;
    shapes.set(part, geometry);
  }
  return geometry;
}

const SKIN = 9;
function materialOf(part: GrownBodyPart, shader: RustShader): LookMaterial {
  const made = Object.assign(new LookMaterial({ side: FrontSide }), {
    vertexColors: true, roughness: part.kind === SKIN ? 0.73 : 0.8, map: mapOf(part),
  });
  return rustLook(made, { shader, casts: true, static: true, maps: [], numbers: (out) => out.set(part.numbers) });
}

/** What a kind of piece is drawn with, for one that isn't made yet: a map of one texel where that kind has one. */
export function wornSample(kind: number, shader: RustShader): LookMaterial {
  const none = new Float32Array(), whole = new Uint8Array(4);
  const mesh = { positions: none, normals: none, colors: none, uv: none, indices: new Uint32Array() };
  return materialOf({ kind, numbers: [], mesh, joints: new Uint16Array(), weights: none, map: whole, side: kind === SKIN ? 0 : 1 }, shader);
}

/** A finger of his: its three joints' numbers, the rig's own three, and each joint's turn from its rest to the rig's (straight
 *  down the hand, its nail to the hand's back). */
interface Finger { at: [number, number, number]; of: Node[]; straight: Quat[] }
interface Limb {
  s: number; root: number; mid: number; end: number; long: [number, number];
  /** each part's turn from how it hangs at rest to straight down */
  straight: [Quat, Quat];
  game: { root: Node; mid: Node; end: Node };
  fingers: Finger[];
  /** an arm's: its hand's turn from its rest to the rig's, his forearm's way at rest, his hand's turn about it now, and
   *  the bones that share it (twists.ts) */
  fits: Quat; about: Vec3; twist: number; twists: Bone[];
}

/** The turn that takes `way` to `to` and `side` as near `toSide` as it then goes. */
function turnTo(way: Vec3, side: Vec3, to: Vec3, toSide: Vec3): Quat {
  const frame = (along: Vec3, beside: Vec3): Mat4 => {
    const y = along.clone().normalize(), z = beside.clone().addScaledVector(y, -beside.dot(y)).normalize();
    return new Mat4().makeBasis(new Vec3().crossVectors(y, z), y, z);
  };
  return new Quat().setFromRotationMatrix(frame(to, toSide).multiply(frame(way, side).transpose()));
}

/** His body on him: its skeleton, stood a frame at a time as the rig stands (`frame`). */
export class DressedBody {
  /** what his skeleton stands in: the harness's metres, at his size, under his rig's root */
  readonly place = Object.assign(new Node(), { name: 'dressed' });
  /** his head's bone (what grows on his head hangs on it, from where the harness has it: `headFrom`) */
  readonly head: Bone;
  readonly headFrom: Mat4;
  readonly skeleton: Skeleton;
  /** his head's skin's three bones, the back's twice: its shader reads the head's as the third */
  readonly neckSkeleton: Skeleton;
  /** his size beside the harness's */
  readonly size: number;
  private readonly bones: Bone[] = [];
  private readonly rest: Vec3[];
  private readonly inverses: Mat4[];
  private readonly arms: Limb[];
  private readonly legs: Limb[];
  private readonly hips: number;
  private readonly back: number;
  private readonly at: number;
  /** how far under his ankles his soles are: his boots' as the rig had them, and his shoes' now (the harness's metres) */
  private readonly lift: number;
  private readonly worldWas = new Quat();
  private readonly toPlace = new Mat4();
  private readonly skins: (SkinOn[] | null)[] = [null, null];
  private lap: LapCloth | null = null;
  private cloth: import('../../../engine/pkg-people/people').HangingCloth | null = null;
  private hung = false;
  /** how many frames of it are still to hang before it's as he wears it */
  private toHang = HANGS_FIRST.frames;
  /** what the cloth was last told of a seat, and by what it was swung, for the lab */
  seat: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  get told(): { stands: Float32Array; carried: Float32Array; names: readonly string[] } {
    return { stands: this.stands, carried: this.carried, names: this.grown.names };
  }
  private readonly carried: Float32Array;
  private readonly stands = new Float32Array(16);
  private time = 0;

  constructor(readonly grown: GrownBody, private readonly him: BodyOnHim, private readonly who: Who) {
    const { joints: j } = him, { names, rest, inverses } = grown;
    const at = (name: string): number => names.indexOf(name);
    this.rest = names.map((_, joint) => new Vec3().fromArray(rest, 3 * joint));
    this.inverses = names.map((_, joint) => new Mat4().fromArray(inverses, 16 * joint));
    [this.hips, this.back, this.at] = [at('hips'), at('back'), at('head')];
    const hipsUp = j.P.hipY, neckUp = hipsUp + j.spine.position.y + j.chest.position.y + j.neck.position.y + j.head.position.y;
    this.size = neckUp / this.rest[this.at].y;
    this.place.scale.setScalar(this.size);
    j.root.add(this.place);
    for (const name of names) this.bones.push(this.boneOf(name));
    // (room for what hangs in every one: Odo's apron hangs in his finest alone, and he's put on in the soonest first)
    for (let cell = 0; cell < CELLS; cell++) this.bones.push(this.boneOf(`cell ${cell}`));
    const binds = [...this.inverses, ...this.bones.slice(names.length).map(() => new Mat4())];
    const turned = SIDES.map(({ side }) => Array.from({ length: TWISTS }, (_, n) => {
      const bone = this.boneOf(`twist ${n + 1}.${side}`);
      this.bones.push(bone);
      binds.push(this.inverses[at(`forearm.${side}`)]);
      return bone;
    }));
    this.skeleton = new Skeleton(this.bones, binds);
    this.head = this.bones[this.at];
    this.headFrom = this.inverses[this.at];
    const back = this.bones[this.back];
    this.neckSkeleton = new Skeleton([back, back, this.head], [binds[this.back], binds[this.back], binds[this.at]]);
    this.carried = new Float32Array(16 * names.length);
    this.lift = this.rest[at('foot.L')].y - this.shod() - this.soles() / this.size;
    this.arms = SIDES.map(({ side, s }) => this.limb(['arm', 'forearm', 'hand'], side, s,
      { root: j[`shoulder${side}`], mid: j[`elbow${side}`], end: j[`hand${side}`] }));
    this.legs = SIDES.map(({ side, s }) => this.limb(['thigh', 'shin', 'foot'], side, s,
      { root: j[`thigh${side}`], mid: j[`knee${side}`], end: j[`ankle${side}`] }));
    for (const [arm, limb] of this.arms.entries()) {
      const hand = him.hands[arm], { side, s } = SIDES[arm], own = (name: string): Vec3 => this.rest[at(`${name}.${side}`)];
      const across = own('finger2-1').clone().sub(own('finger5-1')), down = own('finger3-1').clone().sub(own('hand'));
      const theirs = [hand.f[0], hand.f[3], hand.f[1]].map(({ j }) => j[0].position);
      limb.fits = turnTo(down, across, theirs[2].clone(), theirs[0].clone().sub(theirs[1]));
      limb.twists = turned[arm];
      const back = new Vec3(0, 0, 1).applyQuaternion(limb.fits.clone().invert());
      const nail = new Vec3(s * NAIL[0], NAIL[1], NAIL[2]);
      limb.fingers = [hand.thumb, ...hand.f].map((digit, finger) => {
        const joints = [1, 2, 3].map((n) => at(`finger${finger + 1}-${n}.${side}`)) as Finger['at'];
        const ways = [1, 2].map((n) => this.rest[joints[n]].clone().sub(this.rest[joints[n - 1]]).normalize());
        return { at: joints, of: digit.j, straight: [ways[0], ways[1], ways[1]].map((way) => turnTo(way, finger ? back : nail, DOWN, BACK)) };
      });
    }
    this.hang(grown.cloth);
    // (gathered as he's put on, behind his door: some 10 ms, a dropped frame as he first got up)
    if (LAPS.has(who)) this.lap = this.lapOf();
    this.frame(0);
  }

  /** What hangs swung from `numbers` (none for none), where nothing of his does yet. */
  hang(numbers: Float32Array): void {
    if (this.hung || !numbers.length) return;
    this.hung = true;
    void loadPeople().then((module) => { this.cloth = new module.HangingCloth(numbers); });
  }

  private boneOf(name: string): Bone {
    const bone = Object.assign(new Bone(), { name: `dressed ${name}` });
    this.place.add(bone);
    return bone;
  }

  /** How high the soles of the shoes he wears now are, him stood as he was made (the harness's metres): under nothing,
   *  as it's his bare feet that stand at nothing (they were taken to be there, and he stood 25 mm in the floor). */
  private shod(): number {
    const { names, parts } = this.grown, feet = ['foot.L', 'foot.R'].map((name) => names.indexOf(name));
    let low = 0;
    for (const { mesh: { positions }, joints, weights } of parts) {
      for (let at = 0; at < positions.length / 3; at++) {
        if (feet.includes(joints[4 * at]) && weights[4 * at] > 0.9) low = Math.min(low, positions[3 * at + 1]);
      }
    }
    return low;
  }

  /** How far under his ankle the soles of the boots he was built with are (m). */
  private soles(): number {
    const { ankleL } = this.him.joints, point = new Vec3();
    let low = 0;
    ankleL.traverse((piece) => {
      const mesh = piece as Mesh;
      if (!mesh.isMesh) return;
      const { position } = mesh.geometry.attributes;
      const toAnkle = ankleL.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
      for (let at = 0; at < position.count; at++) low = Math.min(low, point.fromBufferAttribute(position, at).applyMatrix4(toAnkle).y);
    });
    return -low;
  }

  private limb(parts: [string, string, string], side: string, s: number, game: Limb['game']): Limb {
    const [root, mid, end] = parts.map((name) => this.grown.names.indexOf(`${name}.${side}`));
    const ways = [this.rest[mid].clone().sub(this.rest[root]), this.rest[end].clone().sub(this.rest[mid])];
    return {
      s, root, mid, end, game, fingers: [], twist: (-s * Math.PI) / 2, twists: [], fits: new Quat(), about: ways[1].clone().normalize().negate(),
      long: [ways[0].length(), ways[1].length()],
      straight: ways.map((way) => new Quat().setFromUnitVectors(way.clone().normalize(), DOWN)) as [Quat, Quat],
    };
  }

  /** His parts in what they're drawn with, on his skeleton. */
  drawn(parts: readonly GrownBodyPart[], shaderOf: (kind: number) => RustShader, who: string): SkinnedMesh[] {
    return parts.map((part) => {
      const mesh = new SkinnedMesh(shapeOf(part), materialOf(part, shaderOf(part.kind)));
      mesh.name = `${who} dressed ${part.kind}`;
      mesh.bind(this.skeleton, new Mat4());
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }

  /** What he was built with hidden: it's his now. */
  puton(): void {
    for (const piece of this.him.parts) if (!this.him.keeps.test(piece.name)) piece.visible = false;
    for (const { skin, bareSkin, glove, nails } of this.him.hands) {
      for (const piece of [skin, bareSkin, glove, nails]) if (piece) piece.visible = false;
    }
  }

  /** Where the rig stands now read, which `turnOf` and `placeOf` are told from. */
  private stand(): void {
    this.place.getWorldQuaternion(this.worldWas).invert();
    this.toPlace.copy(this.place.matrixWorld).invert();
  }

  /** The way `of` (a joint of the rig) is turned in `place`. */
  private readonly turnOf = (of: Node, out: Quat): Quat => of.getWorldQuaternion(out).premultiply(this.worldWas);
  /** Where `of` is in `place`, as its world was last read. */
  private readonly placeOf = (of: Node, out: Vec3): Vec3 => out.setFromMatrixPosition(of.matrixWorld).applyMatrix4(this.toPlace);

  /** His hand's skin (`arm`: 0 his left, 1 his right) with its bones as the rig has that hand now, before the rest of him
   *  is stood: for a pose that keeps it out of what it lies on. */
  skinOfHand(arm: 0 | 1): readonly SkinOn[] {
    const { side } = SIDES[arm], limb = this.arms[arm], { vis } = this.him.hands[arm], hand = this.bones[limb.end];
    const skin = this.skins[arm] ??= handSkin(this.grown, this.bones, this.inverses, side, SKIN_APART);
    this.stand();
    hand.quaternion.copy(this.turnOf(vis, hand.quaternion)).multiply(limb.fits);
    this.placeOf(vis, hand.position);
    this.fingers(limb);
    for (const { bone } of skin) bone.updateWorldMatrix(false, false);
    return skin;
  }

  private lapOf = (): LapCloth => new LapCloth(this.grown, this.bones, this.inverses, CELLS);
  /** What he wears over his lap, each point where it was last drawn (his root's frame, m), three numbers each: for a hand
   *  laid on his thigh. */
  overLap(): Float32Array {
    return (this.lap ??= this.lapOf()).read(this.size);
  }

  /** Him stood as his rig stands this frame, and what hangs swung (`dt` on). */
  frame(dt: number, satOn: SatOn | null = null): void {
    const began = pageNow(), { joints: j } = this.him, { bones, rest } = this;
    this.stand();
    const { turnOf, placeOf } = this;
    const hips = bones[this.hips], back = bones[this.back], head = bones[this.at];
    turnOf(j.hips, hips.quaternion);
    placeOf(j.hips, hips.position).add(tmp.set(0, rest[this.hips].y - j.P.hipY / this.size, 0).applyQuaternion(hips.quaternion));
    turnOf(j.chest, back.quaternion);
    back.position.copy(rest[this.back]).sub(rest[this.hips]).applyQuaternion(hips.quaternion).add(hips.position);
    turnOf(j.head, head.quaternion);
    head.scale.setScalar(HEADS[this.who] * HEAD.size);
    head.position.copy(rest[this.at]).sub(rest[this.back]).applyQuaternion(back.quaternion).add(back.position);
    for (const [arm, limb] of this.arms.entries()) {
      const { game } = limb, { vis } = this.him.hands[arm], root = bones[limb.root];
      root.position.copy(rest[limb.root]).sub(rest[this.back]);
      // (his shoulder slid as the rig's shoulder girdle slides it)
      const { rest: hung } = game.root.userData as { rest?: Vec3 };
      if (hung) root.position.add(tmp.copy(game.root.position).sub(hung).multiplyScalar(1 / this.size));
      root.position.applyQuaternion(back.quaternion).add(back.position);
      // (his hand's way first: reading it brings his arm's places up to this frame's)
      const posed = turnOf(vis, bones[limb.end].quaternion);
      placeOf(vis, bones[limb.end].position);
      this.bend(limb, placeOf(game.mid, pole));
      this.hand(limb, posed);
    }
    for (const limb of this.legs) {
      const foot = bones[limb.end], root = bones[limb.root];
      root.position.copy(rest[limb.root]).sub(rest[this.hips]).applyQuaternion(hips.quaternion).add(hips.position);
      turnOf(limb.game.end, foot.quaternion);
      placeOf(limb.game.end, foot.position).add(tmp.set(0, this.lift, 0).applyQuaternion(foot.quaternion));
      this.bend(limb, placeOf(limb.game.mid, pole));
    }
    const stood = pageNow();
    this.swing(dt, satOn);
    BODY_COST.joints += stood - began;
    BODY_COST.cloth += pageNow() - stood;
    BODY_COST.frames++;
  }

  /** `limb` bent from its root to its end towards `pole`, its two parts as long as his own (longer, both alike, where
   *  the rig reaches further than he can). */
  private bend(limb: Limb, towards: Vec3): void {
    const [root, mid] = [this.bones[limb.root], this.bones[limb.mid]], end = this.bones[limb.end].position;
    const way = across.subVectors(end, root.position), far = Math.max(way.length(), 1e-6), whole = (limb.long[0] + limb.long[1]) * STRAIGHT;
    const longer = Math.max(1, far / whole), upper = limb.long[0] * longer, lower = limb.long[1] * longer;
    way.divideScalar(far);
    const along = (upper * upper - lower * lower + far * far) / (2 * far), out = Math.sqrt(Math.max(0, upper * upper - along * along));
    const aside = tmp.subVectors(towards, root.position);
    aside.addScaledVector(way, -aside.dot(way));
    if (aside.lengthSq() < 1e-8) aside.set(0, 0, 1);
    mid.position.copy(root.position).addScaledVector(way, along).addScaledVector(aside.normalize(), out);
    for (const [part, bone, to, long, of] of [
      [0, root, mid.position, limb.long[0], limb.game.root], [1, mid, end, limb.long[1], limb.game.mid],
    ] as const) {
      const pointing = segment.subVectors(to, bone.position), reach = pointing.length();
      this.turnOf(of, bone.quaternion);
      const from = down.copy(DOWN).applyQuaternion(bone.quaternion);
      bone.quaternion.premultiply(turn.setFromUnitVectors(from, pointing.divideScalar(reach))).multiply(limb.straight[part]);
      bone.scale.set(1, reach / long, 1);
    }
  }

  /** His hand as the rig's is turned (`posed`, its fingers down, its thumb across), his forearm turned some of the way
   *  with it. */
  private hand(limb: Limb, posed: Quat): void {
    const forearm = this.bones[limb.mid], hand = this.bones[limb.end];
    hand.quaternion.copy(posed).multiply(limb.fits);
    const own = turn.copy(forearm.quaternion).invert().multiply(hand.quaternion);
    let about = 2 * Math.atan2(own.x * limb.about.x + own.y * limb.about.y + own.z * limb.about.z, own.w);
    while (about - limb.twist > Math.PI) about -= 2 * Math.PI;
    while (about - limb.twist < -Math.PI) about += 2 * Math.PI;
    limb.twist = about;
    for (const [n, bone] of limb.twists.entries()) {
      bone.position.copy(forearm.position);
      bone.scale.copy(forearm.scale);
      bone.quaternion.copy(forearm.quaternion).multiply(turn.setFromAxisAngle(limb.about, (about * (n + 1)) / TWISTS));
    }
    this.fingers(limb);
  }

  /** Each finger of his hand bent as the rig's is, from his own knuckles. */
  private fingers(limb: Limb): void {
    const { rest, bones } = this;
    for (const finger of limb.fingers) {
      let from = limb.end;
      for (let n = 0; n < 3; n++) {
        const bone = bones[finger.at[n]], parent = bones[from];
        bone.position.copy(rest[finger.at[n]]).sub(rest[from]).applyQuaternion(parent.quaternion).add(parent.position);
        finger.of[n].getWorldQuaternion(bone.quaternion).premultiply(this.worldWas).multiply(finger.straight[n]);
        from = finger.at[n];
      }
    }
  }

  /** What hangs swung, by his joints as they stand. */
  private swing(dt: number, satOn: SatOn | null): void {
    const { cloth, bones, inverses, carried } = this, joints = inverses.length;
    if (!cloth) return;
    this.time += dt;
    for (let joint = 0; joint < joints; joint++) {
      const bone = bones[joint];
      into.compose(bone.position, bone.quaternion, bone.scale).multiply(inverses[joint]).toArray(carried, 16 * joint);
    }
    this.place.matrixWorld.toArray(this.stands);
    cloth.set_around(0, 0, 0, this.him.joints.root.getWorldPosition(tmp).y);
    const { hips, P } = this.him.joints, ground = tmp.y;
    // (the chair he's on as whoever sits him down has it, never one guessed from how low he is: Odo lowered to his crate
    // was told of one, which his apron, up on his thighs, happened to clear)
    const sat = HANGS.seat && satOn && hips.getWorldPosition(segment).y - ground < SAT_BELOW * P.hipY;
    this.seat = sat ? [...satOn] : [0, 0, 0, 0, 0, 0];
    cloth.set_seat(...this.seat);
    const near = HANGS.on && tmp.distanceTo(G.camera.position) < HANGS.near ? 1 : 0;
    let hung = cloth.bones(this.time, this.stands, carried, near);
    const began = pageNow(), left = this.toHang, inLab = '__labClock' in globalThis;
    const more = (): boolean => (inLab ? left - this.toHang < HANGS_FIRST_IN_LAB : pageNow() - began < HANGS_FIRST.most);
    for (; near && this.toHang > 0 && more(); this.toHang--) {
      this.time += 1 / 60;
      hung = cloth.bones(this.time, this.stands, carried, near);
    }
    for (let cell = 0; cell < CELLS && 16 * cell < hung.length; cell++) {
      into.fromArray(hung, 16 * cell);
      const bone = bones[joints + cell];
      bone.position.setFromMatrixPosition(into);
      bone.quaternion.setFromRotationMatrix(into);
    }
  }
}

const into = new Mat4(), tmp = new Vec3(), pole = new Vec3(), across = new Vec3(), segment = new Vec3(), down = new Vec3();
const turn = new Quat();
