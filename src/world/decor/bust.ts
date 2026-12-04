// The Marble Bust (data/decor.ts, a grand piece): a classical portrait bust in white veined marble, the head the
// game's own sculpted head (entities/models/head.ts: the mage's, clean-shaven with his hair cropped short, a Roman
// portrait's), his neck, shoulders and chest cut off in a curve below the collarbones, a cloak over his left shoulder
// pinned by a round brooch and falling across his chest in folds, on a round turned socle. One marble for all of it,
// its veins painted into each part's vertex colours by where the part is in the stone, so they run on unbroken from
// the chest up into the neck and the face.
// (a face sculpted of spheres and boxes read as a cartoon, a box for a face and a slot for a mouth: from play,
// Kenneth's "This model is terrible")
// (its marble a near white with a cool fill of its own glowed and bloomed on the curios menu's card and in the room, its
// face lost in it: "too much light in image", from Kenneth's review of #1076; a grey-white now, its irises cut and its
// pupils drilled as a Roman portrait's are, its locks cut deeper, darker in their grooves)
import { Attribute, Geometry, Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { EYE, type FaceId } from '../../entities/models/face';
import {
  HERO_HEADS, buildNeck, headFor, headMade, headShapes, toGroup, type HeadSpec,
} from '../../entities/models/head';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the bust's scale against a life-size man (the head kit's metres): the whole within `PIECE_ROOM`'s height */
const SCALE = 0.48;
/** the socle's height (m, the piece's own) and the bust's foot on it, a life-size bust's metres under the chin */
const SOCLE_TOP = 0.072;
const CUT = -0.29;
/** the neck joint under the head's (m): the neck kit's length, life size */
const NECK = 0.085;
/** how far the head sits down into the shoulders from where the head kit's frame puts it (m, life size): at the kit's
 *  own height the neck showed half the head's height from chin to chest, the head stretched up off the shoulders (from
 *  play, Kenneth's: "Neck is wayyyy too long bud"); a man's chin to the notch of his collarbones is about a third of it */
const HEAD_DOWN = 0.05;
/** where a face lies in the head's frame (m, life size: y up from the chin, z forward from the ear canals): the veins
 *  fade out there, as a sculptor picks a block whose veins miss the face (one ran across his eye and cheek, a scar) */
const FACE = { front: [0.02, 0.05], chin: [-0.015, 0.015], brow: [0.15, 0.175] } as const;

/** The head whose geometry is there already (made by the head workers as the game loads): the mage's own first look,
 *  else the look he's played in (every hero's chosen head is made ahead), so the bust sculpts nothing as it's built. */
function bustHead(): HeadSpec {
  const own = HERO_HEADS.mage;
  if (headMade(own)) return own;
  const played = headFor('mage');
  return headMade(played) ? played : own;
}

// --- the stone's veins: a value noise in the stone's space (life-size metres)

const hash = (x: number, y: number, z: number): number => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** a smooth noise in [0, 1] at `p` */
function noise(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  const plane = (k: number): number => mix(
    mix(hash(ix, iy, iz + k), hash(ix + 1, iy, iz + k), fx),
    mix(hash(ix, iy + 1, iz + k), hash(ix + 1, iy + 1, iz + k), fx), fy);
  return mix(plane(0), plane(1), fz);
}

/** a few octaves of `noise` */
function fbm(x: number, y: number, z: number): number {
  let sum = 0, amp = 0.5, f = 1;
  for (let o = 0; o < 4; o++) {
    sum += amp * noise(x * f, y * f, z * f);
    amp *= 0.5;
    f *= 2.1;
  }
  return sum;
}

/** the marble's ground (linear) and its veins' grey */
// (cool, and its veins bold enough to read from the room: the rooms' firelight is orange, and a warm white read as
// tan with its veins lost; the material's cool fill does the most, `veined` in decorKit.ts, held by `lab decor`)
const GROUND = [0.44, 0.47, 0.53] as const;
const VEIN = [0.15, 0.17, 0.22] as const;

/** How much of a vein is at `p` (life-size metres): thin grey lines winding through the stone on a slant, a second
 *  fainter set crossing them, and a cloud of faint shading. */
function veinAt(x: number, y: number, z: number): number {
  const warp = fbm(x * 9, y * 9, z * 9) * 3.2;
  const main = Math.abs(Math.sin((x * 0.8 + y * 1.3 + z * 0.4) * 30 + warp));
  const fine = Math.abs(Math.sin((x * -1.1 + y * 0.6 + z * 0.9) * 41 + warp * 1.4));
  // (soft-edged and faint: drawn sharp and dark they read as cracks and scars across the face)
  const line = Math.max(1 - main / 0.4, 0) ** 2 * 0.85 + Math.max(1 - fine / 0.18, 0) ** 2 * 0.35;
  const cloud = (fbm(x * 4 + 7, y * 4, z * 4) - 0.5) * 0.6;
  return Math.min(Math.max(line + cloud, 0), 1);
}

/** How much of a face is at `p` (the head's frame), 0 to 1. */
function faceAt(p: Vec3): number {
  const ramp = (a: number, b: number, t: number): number => smooth(Math.min(Math.max((t - a) / (b - a), 0), 1));
  return ramp(FACE.front[0], FACE.front[1], p.z) * ramp(FACE.chin[0], FACE.chin[1], p.y)
    * (1 - ramp(FACE.brow[0], FACE.brow[1], p.y));
}

/** `geo` made a part of the stone: no index, its position and normal alone, and its veins' colours by where each
 *  corner is (`toStone`: the part's frame into the stone's, life size), none on a face where `face` (the head's parts),
 *  each corner darkened by `cut` (0 to 1, by its place in the part's frame) where the chisel cut in (a groove, a
 *  drilled pupil) */
function stoned(geo: Geometry, toStone: Mat4, face = false, cut: (at: Vec3) => number = () => 0): Geometry {
  const flat = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(flat.attributes)) {
    if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
  }
  if (!flat.attributes.normal) flat.computeVertexNormals();
  const position = flat.attributes.position;
  const colours = new Float32Array(position.count * 3);
  const at = new Vec3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const clear = face ? 1 - faceAt(at) : 1;
    const shadow = 1 - cut(at);
    at.applyMatrix4(toStone);
    const vein = veinAt(at.x, at.y, at.z) * clear;
    for (let c = 0; c < 3; c++) colours[i * 3 + c] = (GROUND[c] + (VEIN[c] - GROUND[c]) * vein) * shadow;
  }
  flat.setAttribute('color', new Attribute(colours, 3));
  return flat;
}

/** The hair's cap carved as a marble's hair is: the cap lifted off the scalp in locks combed forward from the crown,
 *  a groove between each and the locks broken into clumps (laid flat on the skin in one stone, the cap didn't show:
 *  the bust read as bald). */
function carvedHair(cap: Geometry): Geometry {
  const geo = cap.clone();
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const position = geo.attributes.position, normal = geo.attributes.normal;
  const at = new Vec3(), out = new Vec3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    out.fromBufferAttribute(normal, i);
    const lift = 0.0016 + 0.0056 * lockAt(at);
    position.setXYZ(i, at.x + out.x * lift, at.y + out.y * lift, at.z + out.z * lift);
  }
  geo.computeVertexNormals();
  return geo;
}

/** How far a lock stands out at `at` on the hair's cap (0 in a groove, 1 on a lock's crest): locks combed forward from
 *  the crown, each curling a little at its end, broken into clumps. */
function lockAt(at: Vec3): number {
  const skull = toGroup(0, 128, -12);
  const az = Math.atan2(at.x - skull.x, at.z - skull.z);
  const up = at.y - skull.y;
  // (smooth where the strands meet at the crown, or they read as a starburst from above)
  const fromCrown = Math.min(1, Math.max(0, (Math.hypot(at.x - skull.x, at.z - skull.z) - 0.02) / 0.04));
  const curl = Math.sin(up * 90 + az * 3) * 0.8;
  const strand = 0.5 + 0.5 * Math.sin(az * 30 + up * 46 + curl + fbm(at.x * 30, at.y * 30, at.z * 30) * 5);
  const clump = fbm(at.x * 45 + 3, at.y * 45, at.z * 45);
  return fromCrown * (0.25 + 0.75 * strand ** 1.6 * (0.55 + 0.9 * clump));
}

/** How dark the chisel left an eye at `p` (its middle `middle`, looking along +z): its iris a ring cut round, its
 *  pupil a drilled hollow, as a Roman portrait's eyes are carved; the rest plain. */
function irisCut(p: Vec3, middle: Vec3): number {
  const off = p.clone().sub(middle).normalize();
  const angle = Math.acos(Math.min(1, Math.max(-1, off.z)));
  const ring = Math.max(0, 1 - Math.abs(angle - IRIS.ring) / IRIS.width);
  const pupil = Math.max(0, 1 - angle / IRIS.pupil);
  return Math.min(0.75, ring * 0.55 + pupil * 0.75);
}

/** the iris's ring and the pupil cut into the eye: the ring's angle off the eye's axis, its width, the pupil's (rad) */
const IRIS = { ring: 0.36, width: 0.07, pupil: 0.16 };

// --- the chest and shoulders, cut off below the collarbones (life-size metres, the head's frame: y up from the chin)

/** the shoulders' half width, the chest's depth before and behind, the middle of the section (z) */
const BODY = { wide: 0.225, front: 0.11, back: 0.095, z: -0.02 };
/** where the shoulders' roll begins and where it closes round the neck (y), and the neck there (half width, depth): a
 *  hair inside the neck kit's neck where it passes, the head seated down (`HEAD_DOWN`; level with its wider foot, the
 *  narrower neck left a dark slit round it at the back) */
const ROLL = { from: -0.15, to: -0.095, neckWide: 0.06, neckDeep: 0.053 };
/** the cloak: its band from the left shoulder down across the chest, its folds */
const CLOAK = { from: [0.16, -0.12], to: [-0.12, CUT], half: 0.07, lift: 0.012, fold: 0.009, folds: 0.04 };

/** the cut's height round the chest: lowest at the breastbone, rising to the arms' stumps at the sides */
const cutAt = (sinA: number, cosA: number): number => CUT + 0.075 * sinA * sinA + (cosA < 0 ? 0.025 * -cosA : 0);
/** the hollow under the cut: its vault's height, over the cut's highest point at the arms */
const VAULT = CUT + 0.09;
/** the socle's stem up into the hollow (radius, life size) */
const STEM = 0.06;

/** how far the cloak lifts a point of the chest off it (x, y: before it), its folds running down its length */
function cloakAt(x: number, y: number, cosA: number, top: number): number {
  const [ax, ay] = CLOAK.from, [bx, by] = CLOAK.to;
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  const along = ((x - ax) * dx + (y - ay) * dy) / (len * len);
  const across = ((x - ax) * -dy + (y - ay) * dx) / len;
  // (over the shoulder it's gathered whole, before it in the band, fading round to the back)
  const onShoulder = Math.max(0, Math.min(1, (x - 0.07) / 0.05)) * Math.max(0, Math.min(1, (y + 0.2) / 0.04));
  const inBand = along > -0.15 && along < 1.05 ? Math.max(0, 1 - (across / CLOAK.half) ** 2) : 0;
  const front = Math.max(0, Math.min(1, (cosA + 0.35) / 0.4));
  const cover = Math.max(onShoulder, inBand * front);
  if (cover <= 0) return 0;
  // (round-backed folds a few fingers apart, deepening down the band as cloth hangs, a rolled hem along each edge)
  const folds = (Math.sin((across / CLOAK.folds) * Math.PI * 2 + along * 1.6) * 0.5 + 0.5) ** 0.6 * (0.5 + 0.5 * along);
  const hem = Math.exp(-(((Math.abs(across) - CLOAK.half * 0.86) / 0.006) ** 2)) * inBand * front;
  // (its edges a hem rolled thicker, the shoulder's folds gathered under the brooch)
  return cover ** 0.5 * (CLOAK.lift + CLOAK.fold * folds) * (1 - 0.3 * top) + hem * 0.004;
}

/** The chest and shoulders: a section round the body (boxy, a man's chest) from the cut up to the shoulders' line,
 *  then rolled in over the shoulders to close round the neck; the cloak lifted off it; the cut closed under it. */
function chestGeometry(): Geometry {
  const round = 96, rows = 52;
  const positions: number[] = [];
  const index: number[] = [];
  const out = new Vec3();
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    for (let i = 0; i <= round; i++) {
      const a = (i / round) * Math.PI * 2;
      const sinA = Math.sin(a), cosA = Math.cos(a);
      const sx = Math.sign(sinA) * Math.abs(sinA) ** 0.75;
      const sz = Math.sign(cosA) * Math.abs(cosA) ** 0.75;
      const deep = cosA >= 0 ? BODY.front : BODY.back;
      let x: number, y: number, z: number, roll = 0;
      // (the upper chest sloping up to the neck before, the collarbones' line: begun level all round it read as a shelf)
      const from = ROLL.from - 0.025 * Math.max(cosA, 0) ** 2;
      if (v <= 0.55) {
        // (the chest, drawn in a little to the cut as the arms' stumps are)
        const t = v / 0.55;
        const taper = 0.86 + 0.14 * Math.sin((t * Math.PI) / 2);
        y = cutAt(Math.abs(sinA), cosA) + (from - cutAt(Math.abs(sinA), cosA)) * t;
        x = sx * BODY.wide * taper;
        z = BODY.z + sz * deep * (0.92 + 0.08 * t);
      } else {
        // (the shoulders' roll: round over the deltoid, flattening in to the neck, the chest's front rising to it)
        roll = ((v - 0.55) / 0.45) * (Math.PI / 2);
        const keep = Math.cos(roll);
        const wide = ROLL.neckWide + (BODY.wide - ROLL.neckWide) * keep;
        const depth = ROLL.neckDeep + (deep - ROLL.neckDeep) * keep;
        y = from + (ROLL.to - from) * Math.sin(roll) - 0.02 * Math.abs(sinA) * Math.sin(roll) * keep;
        x = sx * wide;
        z = BODY.z + sz * depth;
      }
      // (lifted along the way the surface faces: out round the chest, up over the roll)
      const lift = cloakAt(x, y, cosA, roll / (Math.PI / 2));
      out.set(sinA * Math.cos(roll), Math.sin(roll), cosA * Math.cos(roll)).normalize();
      positions.push(x + out.x * lift, y + out.y * lift, z + out.z * lift);
    }
  }
  const across = round + 1;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < round; i++) {
      const a = row * across + i, b = a + across;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  // (the cut closed as a carver hollows a bust's back: a lip in from the rim, then a vault up over its highest point,
  // which the socle's stem rises into; closed by a plate from rim to middle, the cut rising to the arms showed it from
  // the side as a flat sheet past the socle)
  const middle = positions.length / 3;
  positions.push(0, VAULT, BODY.z);
  const ring = (share: number, up: number): number => {
    const from = positions.length / 3;
    for (let i = 0; i <= round; i++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
      positions.push(x * share, y + (VAULT - y) * up, BODY.z + (z - BODY.z) * share);
    }
    return from;
  };
  const hollow = [ring(0.93, 0.08), ring(0.7, 0.55), ring(0.4, 0.88)];
  let outer = 0;
  for (const inner of hollow) {
    for (let i = 0; i < round; i++) index.push(outer + i, inner + i, outer + i + 1, outer + i + 1, inner + i, inner + i + 1);
    outer = inner;
  }
  for (let i = 0; i < round; i++) index.push(middle, outer + i + 1, outer + i);
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function model(root: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the socle: a round foot with a torus moulding, a cove up to a short stem, flaring to the bust's seat)
  // (its seat inside the chest's back: wider, its rim showed past it from the side)
  part(root, stoned(turned([
    [0, 0], [0.07, 0], [0.07, 0.006], [0.067, 0.011], [0.06, 0.014], [0.052, 0.02], [0.04, 0.028], [0.032, 0.036],
    [0.029, 0.048], [0.031, 0.056], [0.036, 0.063], [0.041, 0.067], [0.042, 0.072], [0, SOCLE_TOP],
  ], 48), new Mat4().makeScale(1 / SCALE, 1 / SCALE, 1 / SCALE)), F.veined);

  // (the bust, life size in a node of its own scaled down, its cut resting on the socle)
  const bust = new Node();
  bust.scale.setScalar(SCALE);
  bust.position.set(0, SOCLE_TOP - (CUT + 0.02) * SCALE, -BODY.z * SCALE);
  root.add(bust);
  const same = new Mat4();
  part(bust, stoned(chestGeometry(), same), F.veined);
  // (the socle's stem up into the hollow under the cut)
  const stemFoot = CUT + 0.015, stemTop = VAULT + 0.005;
  const stemAt = new Mat4().makeTranslation(0, (stemFoot + stemTop) / 2, BODY.z);
  part(bust, stoned(shapes.cylinder(STEM, STEM, stemTop - stemFoot, 32), stemAt), F.veined,
    [0, (stemFoot + stemTop) / 2, BODY.z]);

  // (the brooch pinning the cloak on the left shoulder: a boss with a ring round it)
  const pin = new Vec3(0.15, -0.13, 0.055);
  const facing: [number, number, number] = [-0.55, 0.45, 0];
  const boss = part(bust, stoned(shapes.sphere(0.026, 20, 12).scale(1, 1, 0.5),
    new Mat4().makeTranslation(pin.x, pin.y, pin.z)), F.veined, [pin.x, pin.y, pin.z], facing);
  boss.updateMatrix();
  part(bust, stoned(shapes.torus(0.029, 0.006, 8, 28), boss.matrix), F.veined, [pin.x, pin.y, pin.z], facing);

  // (the head and its neck: the game's own sculpted head, its hair the cap's short crop, the eyes blank in their
  // sockets as a marble portrait's are)
  const spec = bustHead();
  const who: FaceId = spec.who;
  const head = new Node();
  head.position.set(0, -HEAD_DOWN, 0);
  bust.add(head);
  const inHead = new Mat4().makeTranslation(0, -HEAD_DOWN, 0);
  const headShape = headShapes(who, spec);
  // (the hair's grooves darker as the chisel's cut holds shadow: the locks read from the room)
  if (headShape.cap) {
    const cap = headShape.cap;
    part(head, stoned(carvedHair(cap), inHead, false, (at) => 0.5 * (1 - Math.min(1, lockAt(at) * 1.6))), F.veined);
  }
  for (const geo of [headShape.skin, ...headShape.ears, headShape.beard?.volume]) {
    if (geo) part(head, stoned(geo, inHead, true), F.veined);
  }
  for (const side of [1, -1]) {
    const at = toGroup(side * EYE.x, EYE.y, EYE.z);
    const eye = headShape.eye.clone().translate(at.x, at.y, at.z);
    part(head, stoned(eye, inHead, true, (p) => irisCut(p, at)), F.veined);
  }
  // (the neck kit's own neck under it, matched to the head's skin at its seam; its kit material swapped for the stone)
  const neckJoint = new Node();
  neckJoint.position.set(0, -NECK - HEAD_DOWN, 0);
  bust.add(neckJoint);
  buildNeck(neckJoint, createKit(), who, NECK);
  for (const neck of [...neckJoint.children]) {
    const mesh = neck as unknown as { geometry: Geometry; isMesh?: boolean };
    if (!mesh.isMesh) continue;
    neck.removeFromParent();
    part(neckJoint, stoned(mesh.geometry, new Mat4().makeTranslation(0, -NECK - HEAD_DOWN, 0)), F.veined);
    mesh.geometry.dispose();
  }
}
