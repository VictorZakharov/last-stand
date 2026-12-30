// The Marble Bust (data/decor.ts, a grand piece): a classical portrait bust in white veined marble, the head the
// mage's own (world/bustHead.ts), his neck, shoulders and chest cut off in a curve below the collarbones, a cloak over his left shoulder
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
import { blend, painted, shade } from '../decorCarve';
import { fineMats, part, turned } from '../decorKit';
import { modelOnPage } from '../decorPieces';
import type { Mats } from '../rooms';
import { carvedHead, type BustFace } from '../bustHead';

/** the bust's scale against a life-size man (the head kit's metres): the whole within `PIECE_ROOM`'s height */
const SCALE = 0.48;
/** the socle's height (m, the piece's own) and the bust's foot on it, a life-size bust's metres under the chin */
const SOCLE_TOP = 0.072;
const CUT = -0.29;
/** how far the head sits down into the shoulders from where the head's own frame puts it (m, life size): at its
 *  own height the neck showed half the head's height from chin to chest, the head stretched up off the shoulders (from
 *  play, Kenneth's: "Neck is wayyyy too long bud"); a man's chin to the notch of his collarbones is about a third of it */
const HEAD_DOWN = 0.05;
/** where a face lies in the head's frame (m, life size: y up from the chin, z forward from the ear canals): the veins
 *  fade out there, as a sculptor picks a block whose veins miss the face (one ran across his eye and cheek, a scar) */
const FACE = { front: [0.02, 0.05], chin: [-0.015, 0.015], brow: [0.15, 0.175] } as const;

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
  const stone = painted(geo, (at) => {
    const clear = face ? 1 - faceAt(at) : 1;
    const shadow = 1 - cut(at);
    at.applyMatrix4(toStone);
    const vein = clear === 0 ? 0 : veinAt(at.x, at.y, at.z) * clear;
    return shade(blend(GROUND, VEIN, vein), shadow);
  });
  return stone.deleteAttribute('uv');
}

// --- the chest and shoulders, cut off below the collarbones (life-size metres, the head's frame: y up from the chin)

/** the shoulders' half width, the chest's depth before and behind, the middle of the section (z) */
const BODY = { wide: 0.225, front: 0.11, back: 0.095, z: -0.02 };
/** where the shoulders' roll begins and where it closes round the neck (y), and the neck there (half width, depth): a
 *  little inside the head's own neck where it passes, the head seated down (`HEAD_DOWN`; level with its wider foot, the
 *  narrower neck left a dark slit round it at the back) */
const ROLL = { from: -0.15, to: -0.095, neckWide: 0.06, neckDeep: 0.051 };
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

/** The stone parts as first made, in the order a build makes them, by whether there was a head to carve: a build after
 *  the first (the curios menu's picture of the room's own bust, ui/guide/portraits.ts) takes them again, marked shared so
 *  a picture's end frees none. Painted afresh, the veins of a second build held a frame 96 ms as a display spot's card
 *  asked for its curios' pictures (the owner's review of #1321; `lab decor --frames`). */
const madeParts = new Map<boolean, Geometry[]>();
/** the head it's carved from, once it's grown (`preloadBust`): a bust built before is one without a head, as many are */
let face: BustFace | null = null;

/** The bust's stone parts with `grown`'s head, made by building it once: a worker's (world/bustStone.worker.ts), handed to
 *  the page (`keepBust`). */
export function bustStones(grown: BustFace): Geometry[] {
  face = grown;
  buildBust(new Node());
  return madeParts.get(true)!;
}

/** Head `grown` the bust's from now on, with the stone parts a worker made of it (`bustStones`), where one did, kept as if
 *  made here: painted on the page, the bust's veins were a piece of 113 ms as the Homestead's door was held (#1506). */
export function keepBust(grown: BustFace, stones: Geometry[] | null): void {
  face = grown;
  if (!stones || madeParts.get(true)?.length) return;
  for (const stone of stones) stone.userData.shared = true;
  madeParts.set(true, stones);
}

export function model(root: Node, M: Mats): void {
  void M;
  buildBust(root);
}

/** The bust built into `root`, its stone parts as first made. */
function buildBust(root: Node): void {
  const F = fineMats();
  const made = madeParts.get(!!face) ?? [];
  madeParts.set(!!face, made);
  let next = 0;
  /** The build's next stone part: as first made, or made now by `make` and kept. */
  const stone = (make: () => Geometry): Geometry => {
    const at = next++;
    if (!made[at]) {
      made[at] = make();
      made[at].userData.shared = true;
    }
    return made[at];
  };
  // (the socle: a round foot with a torus moulding, a cove up to a short stem, flaring to the bust's seat)
  // (its seat inside the chest's back: wider, its rim showed past it from the side)
  part(root, stone(() => stoned(turned([
    [0, 0], [0.07, 0], [0.07, 0.006], [0.067, 0.011], [0.06, 0.014], [0.052, 0.02], [0.04, 0.028], [0.032, 0.036],
    [0.029, 0.048], [0.031, 0.056], [0.036, 0.063], [0.041, 0.067], [0.042, 0.072], [0, SOCLE_TOP],
  ], 48), new Mat4().makeScale(1 / SCALE, 1 / SCALE, 1 / SCALE))), F.veined);

  // (the bust, life size in a node of its own scaled down, its cut resting on the socle)
  const bust = new Node();
  bust.scale.setScalar(SCALE);
  bust.position.set(0, SOCLE_TOP - (CUT + 0.02) * SCALE, -BODY.z * SCALE);
  root.add(bust);
  const same = new Mat4();
  part(bust, stone(() => stoned(chestGeometry(), same)), F.veined);
  // (the socle's stem up into the hollow under the cut)
  const stemFoot = CUT + 0.015, stemTop = VAULT + 0.005;
  const stemAt = new Mat4().makeTranslation(0, (stemFoot + stemTop) / 2, BODY.z);
  part(bust, stone(() => stoned(shapes.cylinder(STEM, STEM, stemTop - stemFoot, 32), stemAt)), F.veined,
    [0, (stemFoot + stemTop) / 2, BODY.z]);

  // (the brooch pinning the cloak on the left shoulder: a boss with a ring round it)
  const pin = new Vec3(0.15, -0.13, 0.055);
  const facing: [number, number, number] = [-0.55, 0.45, 0];
  const boss = part(bust, stone(() => stoned(shapes.sphere(0.026, 20, 12).scale(1, 1, 0.5),
    new Mat4().makeTranslation(pin.x, pin.y, pin.z))), F.veined, [pin.x, pin.y, pin.z], facing);
  boss.updateMatrix();
  part(bust, stone(() => stoned(shapes.torus(0.029, 0.006, 8, 28), boss.matrix)), F.veined, [pin.x, pin.y, pin.z],
    facing);

  if (!face) return;
  const grown = face, head = new Node();
  head.position.set(0, -HEAD_DOWN, 0);
  bust.add(head);
  const inHead = new Mat4().makeTranslation(0, -HEAD_DOWN, 0);
  let once: ReturnType<typeof carvedHead> | null = null;
  const carved = (): ReturnType<typeof carvedHead> => once ??= carvedHead(grown, fbm);
  // (the hair's grooves darker as the chisel's cut holds shadow: the locks read from the room)
  part(head, stone(() => stoned(carved().skin, inHead, true, carved().cut)), F.veined);
  for (const eye of [0, 1]) part(head, stone(() => stoned(carved().eyes[eye], inHead, true, carved().eyeCut)), F.veined);
}

// (the curio builder's on the page alone: a room's worker can't grow the head, decorPieces.ts `ON_PAGE`)
modelOnPage('bust', model);
