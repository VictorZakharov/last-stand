// The stone chamber's guardians (data/foes/deepstone.ts, data/foes/sentinel.ts): the Deepstone Guardian and its Stone
// Sentinels, one build at two sizes, after Kenneth's reference (a massive armoured knight of carved slate edged in
// gold). Its armour is turned shells (`shell`), each a lathe's section moved by a rule of its own, with hard creases
// where a plate turns (a profile point doubled: its two rings take their normals from their own faces alone), so a
// plate's edge reads sharp and bevelled, never a rounded lump; the gold along an edge (`edge`) is cut from the same
// rule and lies on its rim. Its limbs are banded in overlapping lames, each lipped over the next (`lames`), the
// lower ones darker than the plate over them so the forms part in the cave's light; flat plates (the tabards, the
// knee and elbow wings, the collar's and pauldrons' flanges, the crest) are bevelled outlines (`slab`) with pointed
// tips. The swirls are carved large in the slate, big enough to read from the fight's camera: one height drawn
// once (`carving`), made a normal map and baked into the slate's colour map as a carving lit from above, its grooves
// dark and its ridges pale, over a mottle of lighter and darker stone (`slateMaps`); the same swirls are traced in
// gold before a great attack (`traced`). Every shell's texture is laid by its own size (`layUV`), so a swirl is the
// same size on a pauldron as on a greave. Its helm is crested, its mask a long shield of plate with a ridge running
// up into the crest, a heavy brow and two narrow eyes of cold light; the Guardian's crown curls into two horns. Pink
// and blue crystals grow out of its back and its pauldrons (the shard fan's colours). Its chest holds a lantern of
// the eyes' light behind two plates on joints of their own, each cracked off as its phases come (shrunk to nothing on
// its joint: a crowd draws a hidden mesh), its light brightening as they go. A Sentinel is the plainer guard: no
// horns, a low crest, a single lame to a pauldron, a short tabard, gold on its belt and main rims alone and one small
// cluster of crystals. Both kneel asleep till they wake (`dormant`: down on one knee, bowed over the other, `kneel`),
// rising through `wake` (the helm lifting, a shudder as the stone stirs, then up off the knee to a planted stance),
// and walk heavily on planted feet (the leg IK), the body sinking onto each and the chest rolling against the hips.
// Swirls stand in relief on the pauldrons, the chest, the vambraces, the greaves and the tabard (`relief`,
// `flatSwirl`), rivets round the great rims (`rivets`), and its carvings breathe a faint light while it's awake (its
// aura's part on the body; the motes and the glow round its feet are entities/deepstone.ts's).
import { CanvasTexture, Color, NoColorSpace, RepeatWrapping, SRGBColorSpace, Vec2, Vec3 } from '../../engine/api/index.ts';
import type { Geometry, Material, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { canvasOf, ctx2d, grunge, pbrMaterialMaps, readCtx2d } from '../../core/textures';
import { buildHumanoid, joint, resetPose, walkCycle, idle, deathFall, ramp } from './rig';
import { LegIK } from './ik';
import { Sculpt, limb, organic, skipping, stripRig, taperTube } from './shapes';
import type { AnimState, Model } from '../../types';
import { mulberry } from '../../util';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { tunable } from '../../core/tuning';
import { SHARD_COLOURS, DEEPSTONE_GOLD, DEEPSTONE_LIGHT } from '../../data/foes/deepstone';
import { SENTINEL } from '../../data/foes/sentinel';

type Guardian = 'deepstone' | 'sentinel';
/** each guardian's size (its rig's scale) and its slate's colour, light and dark */
const GUARDIANS: Record<Guardian, { scale: number; slate: number; dark: number }> = {
  deepstone: { scale: 3.0, slate: 0x7c858e, dark: 0x41484f },
  sentinel: { scale: 1.45, slate: 0x80878e, dark: 0x4a5158 },
};
/** the cool light its slate catches at glancing angles, and how strongly */
const RIM = { color: 0xa8c4d8, strength: 0.22 };
/** how small a plate cracked off is drawn (never 0: a zero scale's inverse is NaN, black lines on screen) */
const GONE = 1e-3;
/** the size of one tile of the carving on the armour (rig units: 0.72 m on the Guardian) */
const TILE = 0.5;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** where the Guardian's belt lanterns hang from (rig units, its left; mirrored for its right): outside its tassets'
 *  backs, inside its arms' swing, and how far they swing with its walk (rad) */
const LANTERN_HANG = { x: 0.355, y: -0.02, z: -0.11, swing: 0.22, size: 1.35 };
/** how far before and behind the hips its tabards hang (rig units) */
const TABARD_OFF = { front: 0.255, back: 0.235 };
/** how it walks: `snap` 0 a smooth cycle, else snapped to steps of that many a cycle, and `ik` 1 its feet planted
 *  by the leg IK, 0 left to the cycle: the Sentinel's old walk was both, the glitch Kenneth saw (`lab trialfight`'s
 *  walk canary sets it back); `skirts` 1 its tabards and tassets swung off its thighs, 0 held still (the canary of
 *  `lab trialfight`'s clipping read) */
export const GUARDIAN_WALK = tunable('guardianWalk', { snap: 0, ik: 1, skirts: 1 });
/** how long a guardian lies a kneeling statue's pose into its wake (shares of the wake): its helm lifting, the stone
 *  shuddering, rising off its knee, settled */
const WAKE = { lift: 0.3, shudder: 0.45, rise: 0.82, settle: 1 };
/** how far its hips stand over the rig's own (rig units): the rig's hips are its legs' length over the floor, and its
 *  sabatons lift its ankles some 0.16 off it, so stood there it walked in a crouch, its knees bent 55 degrees on a
 *  planted foot and its thighs swung 65 to 73 forward (Kenneth's round 16: "knees are going up to high"); kneeling
 *  takes it back off */
const STAND_UP = 0.13;

const _down = new Vec3();
/** How far a thigh swings about the hips' x axis (rad, forward negative, as its `rotation.x`), read off its turn as
 *  posed: the leg IK turns it by its quaternion after the cycle's Euler. */
function swingOf(thigh: Node): number {
  _down.set(0, -1, 0).applyQuaternion(thigh.quaternion);
  return -Math.atan2(_down.z, -_down.y);
}

/** A grid of points over a leg's plates' face before (`side` 1) or behind (-1) them (rig units, in a thigh's or a
 *  knee's space, `x` toward the body's middle, `legPoints` mirroring it for each leg): its thigh lames, its kneecap and its greave, each
 *  an oval round its bone as `models/deepstone.ts` lays them; a tabard is swung clear of these (`clearSwing`). */
function legFace(side: 1 | -1): { thigh: number[][]; knee: number[][] } {
  const oval = (x: number, wide: number, deep: number): number => deep * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2));
  const across = [0, 0.04, 0.08, 0.12];
  const thigh = [-0.1, -0.25, -0.4].flatMap((y) => across.map((x) => [x, y, side * (oval(x, 0.17, side > 0 ? 0.175 : 0.155) + 0.012)]));
  const knee = [0.1, 0, -0.15, -0.3, -0.45].flatMap((y) => across.map((x) => {
    const ridge = side > 0 ? 0.025 * Math.exp(-(x * x) / 0.0012) : 0;
    const out = y >= 0 ? (side > 0 ? 0.18 : 0.15) : oval(x, 0.14, 0.15) + ridge + 0.01;
    return [x, y, side * out];
  }));
  return { thigh, knee };
}
const LEG_FRONT = legFace(1), LEG_BACK = legFace(-1);
/** how far a tabard is kept off the leg's plates (rig units), and the most it swings (rad): swung to clear the thighs'
 *  tops by its hinge, the front one stood out level (round 18), so a point within `hinge` down it is left to the belt */
const SKIRT_CLEAR = { gap: 0.02, most: 1.4, step: 0.01, hinge: 0.06, ride: 0.16 };
/** how wide the front tabard is (rig units): between the thighs, whose plates' fronts stand 0.12 out at its middle;
 *  at 0.27 it lay over both thighs, and a raised thigh came through it */
const FRONT_WIDE = 0.15;
/** how long the back tabard is, a share of the front's: at 0.8 a knee bent back to lift its foot came through its
 *  foot (round 18) */
const BACK_LONG = 0.5;
/** how far a tasset follows its thigh forward: at 0.8 a raised thigh came 3 to 4 cm through its rim (round 18) */
const TASSET_FOLLOWS = 1;
/** and back: left still, a thigh swung back met its side's rim, 1.5 cm in a walk's frame */
const TASSET_BACK = 0.35;
const _r = new Vec3(), _k = new Vec3();

/** The legs' plates' points before (or behind) them, in the hips' space, posed as they stand now. */
function legPoints(legs: readonly { thigh: Node; knee: Node }[], front: boolean, out: Vec3[]): Vec3[] {
  const at = front ? LEG_FRONT : LEG_BACK;
  out.length = 0;
  for (const { thigh, knee } of legs) {
    // (the points' x toward the body's middle: given for a leg on +x, the left)
    const inward = thigh.position.x > 0 ? -1 : 1;
    for (const p of at.thigh) {
      out.push(new Vec3(p[0] * inward, p[1], p[2]).applyQuaternion(thigh.quaternion).add(thigh.position));
    }
    for (const p of at.knee) {
      _k.set(p[0] * inward, p[1], p[2]).applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(thigh.quaternion);
      out.push(_k.clone().add(thigh.position));
    }
  }
  return out;
}

/**
 * The least swing (rad, from `from`) of a tabard hung at `pivot` (the hips' space) that keeps every point clear of
 * its plate, `long` down it: before (`front`) each point must stand behind the plate's back face (`face`, its back
 * from the joint), behind each before its face. Swung by the thighs alone, the knees and the calves came through it
 * as the knees bent (round 18, Kenneth: "no leg clipping through the tabard"; `lab trialfight`).
 */
function clearSwing(points: readonly Vec3[], pivot: Vec3, long: number, half: number, front: boolean, face: number,
  from: number): number {
  for (let swing = from; swing < SKIRT_CLEAR.most; swing += SKIRT_CLEAR.step) {
    // (its axes as swung: down it, and out of it on the body's side)
    const down = front ? [Math.cos(swing), -Math.sin(swing)] : [Math.cos(swing), Math.sin(swing)];
    const clear = points.every((q) => {
      _r.copy(q).sub(pivot);
      const along = -(_r.y * down[0] + _r.z * down[1]);
      if (along < SKIRT_CLEAR.hinge || along > long || Math.abs(_r.x) > half + SKIRT_CLEAR.gap) return true;
      const out = front ? _r.y * Math.sin(swing) + _r.z * Math.cos(swing) : -_r.y * Math.sin(swing) + _r.z * Math.cos(swing);
      return front ? out <= face - SKIRT_CLEAR.gap : out >= face + SKIRT_CLEAR.gap;
    });
    if (clear) return swing;
  }
  return SKIRT_CLEAR.most;
}

/**
 * How far a tabard hung at `rest` (the hips' space) rides out off the belt (rig units, along z: before + or behind -)
 * to keep clear the points within `SKIRT_CLEAR.hinge` of its top, which no swing clears: a raised thigh's top lames
 * come up there (round 18), so it's pushed out by them as a plate would be. At most `SKIRT_CLEAR.ride`.
 */
function rideOut(points: readonly Vec3[], rest: Vec3, half: number, front: boolean, face: number): number {
  let ride = 0;
  for (const q of points) {
    _r.copy(q).sub(rest);
    const below = -_r.y;
    if (below < -SKIRT_CLEAR.gap * 2 || below > SKIRT_CLEAR.hinge * 2 || Math.abs(_r.x) > half + SKIRT_CLEAR.gap) continue;
    ride = Math.max(ride, front ? _r.z - (face - SKIRT_CLEAR.gap) : face + SKIRT_CLEAR.gap - _r.z);
  }
  return Math.min(SKIRT_CLEAR.ride, ride) * (front ? 1 : -1);
}

/**
 * A rune of its light cut into a plate: three or four straight strokes at right angles or on the diagonal within
 * `size` of its middle (rig units), facing +z, the same rune for the same `seed` (round 18, Kenneth: "a more detailed
 * model": its plates carved and its light showing through them, as the lantern's does).
 */
function runeShape(seed: number, size: number): Geometry {
  const rng = mulberry(seed), strokes: Geometry[] = [];
  const n = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const len = size * (0.55 + 0.5 * rng()), turn = Math.round(rng() * 4) / 4 * Math.PI;
    const x = (rng() - 0.5) * size * 0.7, y = (rng() - 0.5) * size;
    strokes.push(shapes.box(len, RUNE.stroke, RUNE.deep).rotateZ(turn).translate(x, y, 0));
  }
  return mergeGeometries(strokes);
}

/** a rune's strokes: how wide and how deep (rig units) */
const RUNE = { stroke: 0.0075, deep: 0.006 };

/** A point of a shell moved by its rule (in place). */
type Rule = (p: Vec3) => void;
/** A shell's profile point: radius, height, and `1` where the plate turns at a hard crease. */
type Point = [number, number] | [number, number, 1];

// ---------------------------------------------------------------- the carving

/** the carving's canvas size; the glow map's is half */
const CARVE = 512;
/** the swirls, as centres, turns, reaches and ways (seeded: every map draws the same) */
interface Swirl { x: number; y: number; turns: number; reach: number; spin: number; a0: number }
let swirlSet: Swirl[] | null = null;
function swirlsOf(): Swirl[] {
  if (swirlSet) return swirlSet;
  const r = mulberry(4471), out: Swirl[] = [];
  // (three great scrolls across the tile, each its tail sweeping on towards the next)
  for (const [gx, gy, k] of [[0.26, 0.24, 1], [0.78, 0.18, 0.6], [0.72, 0.64, 1], [0.2, 0.74, 0.8], [0.48, 0.46, 0.5]]) {
    out.push({
      x: gx + (r() - 0.5) * 0.04, y: gy + (r() - 0.5) * 0.04, turns: 1.25 + r() * 0.35,
      reach: (0.13 + r() * 0.03) * k, spin: r() < 0.5 ? 1 : -1, a0: r() * Math.PI * 2,
    });
  }
  return (swirlSet = out);
}

/** A swirl's line, as points with a width each (a share of the line's widest): a spiral unwinding from its eye, then
 *  a long tail sweeping off and curling back into a small counter-curl at its end, thin at the eye and the tip. */
function swirlLine(s: Swirl): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, a = s.a0 + s.spin * t * s.turns * Math.PI * 2, rr = s.reach * (0.06 + 0.94 * t ** 0.9);
    pts.push([s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, 0.35 + 0.65 * t]);
  }
  // (the tail: on along the spiral's last heading, turning the other way, into its counter-curl)
  let [x, y] = pts[pts.length - 1];
  let heading = s.a0 + s.spin * (s.turns * Math.PI * 2 + Math.PI / 2);
  for (let i = 1; i <= 70; i++) {
    const t = i / 70, step = s.reach * 0.05 * (1 - 0.55 * t);
    heading -= s.spin * (0.012 + 0.11 * t ** 2.2);
    x += Math.cos(heading) * step;
    y += Math.sin(heading) * step;
    pts.push([x, y, 1 - 0.75 * t]);
  }
  return pts;
}

/** The swirls drawn white on black at `size` px, tiling (each drawn at every tile offset); `width` their widest
 *  line (a share of the tile), tapering along each. */
function drawSwirls(size: number, width: number): HTMLCanvasElement {
  const c = canvasOf(size), g = ctx2d(c);
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  for (const s of swirlsOf()) {
    const line = swirlLine(s);
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
      for (let i = 1; i < line.length; i++) {
        const [x0, y0] = line[i - 1], [x1, y1, w] = line[i];
        g.lineWidth = width * size * w;
        g.beginPath();
        g.moveTo((x0 + ox) * size, (y0 + oy) * size);
        g.lineTo((x1 + ox) * size, (y1 + oy) * size);
        g.stroke();
      }
    }
  }
  return c;
}

/** The carving's height (0 the slate's face, 1 a ridge's top), CARVE² floats, tiling: the swirls' ridges, softened. */
let carved: Float32Array | null = null;
function carving(): Float32Array {
  if (carved) return carved;
  const lines = drawSwirls(CARVE, 0.045), soft = canvasOf(CARVE), sg = readCtx2d(soft);
  sg.filter = 'blur(5px)';
  for (const ox of [-CARVE, 0, CARVE]) for (const oy of [-CARVE, 0, CARVE]) sg.drawImage(lines, ox, oy);
  const h = sg.getImageData(0, 0, CARVE, CARVE).data, out = new Float32Array(CARVE * CARVE);
  // (a ridge with a rounded top and steep sides: the soft line pushed up its curve)
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, (h[i * 4] / 255) * 1.6) ** 0.7;
  return (carved = out);
}

/** A tiling value noise of `cells` cells across, at CARVE², 0..1 (the stone's mottle). */
function mottle(cells: number, seed: number): Float32Array {
  const r = mulberry(seed), grid = new Float32Array(cells * cells).map(() => r()), out = new Float32Array(CARVE * CARVE);
  const at = (x: number, y: number) => grid[((y + cells) % cells) * cells + ((x + cells) % cells)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < CARVE; y++) for (let x = 0; x < CARVE; x++) {
    const fx = (x / CARVE) * cells, fy = (y / CARVE) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
    const u = ease(fx - ix), v = ease(fy - iy);
    const top = at(ix, iy) * (1 - u) + at(ix + 1, iy) * u, low = at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u;
    out[y * CARVE + x] = top * (1 - v) + low * v;
  }
  return out;
}

/** the slate's maps: its colour (the carving lit from above, grooves dark, over a mottle of lighter and darker stone)
 *  and its normals (the carving and a little grain) */
let maps: { color: CanvasTexture; normal: CanvasTexture } | null = null;
function slateMaps(): { color: CanvasTexture; normal: CanvasTexture } {
  if (maps) return maps;
  const h = carving(), big = mottle(5, 31), small = mottle(23, 77), grain = mulberry(907);
  const at = (x: number, y: number): number => h[((y + CARVE) % CARVE) * CARVE + ((x + CARVE) % CARVE)];
  const colour = canvasOf(CARVE), cg = ctx2d(colour), cimg = cg.createImageData(CARVE, CARVE);
  const normal = canvasOf(CARVE), ng = ctx2d(normal), nimg = ng.createImageData(CARVE, CARVE);
  const steep = 5, light = new Vec3(-0.45, -0.6, 0.66).normalize();
  for (let y = 0; y < CARVE; y++) for (let x = 0; x < CARVE; x++) {
    const i = y * CARVE + x, o = i * 4;
    const dx = (at(x + 1, y) - at(x - 1, y)) * steep, dy = (at(x, y + 1) - at(x, y - 1)) * steep;
    const len = Math.hypot(dx, dy, 1), nx = -dx / len, ny = -dy / len, nz = 1 / len;
    nimg.data[o] = (nx * 0.5 + 0.5) * 255;
    nimg.data[o + 1] = (-ny * 0.5 + 0.5) * 255;
    nimg.data[o + 2] = (nz * 0.5 + 0.5) * 255;
    nimg.data[o + 3] = 255;
    // (lit from above-left: a ridge's upper flank pale, its lower dark; the groove round a ridge's foot darker still)
    const lit = nx * light.x + ny * light.y + nz * light.z, foot = Math.max(0, 0.35 - h[i]) * (1 - h[i]);
    const pit = grain() < 0.006 ? 0.55 : 1, worn = Math.max(0, h[i] - 0.72) * 0.55;
    const stone = 0.78 + (big[i] - 0.5) * 0.4 + (small[i] - 0.5) * 0.22 + (grain() - 0.5) * 0.12;
    const v = Math.max(0, Math.min(1, stone * pit * (0.6 + 0.58 * lit) * Math.max(0.2, 1 - foot * 1.5) + worn));
    cimg.data[o] = cimg.data[o + 1] = cimg.data[o + 2] = v * 255;
    cimg.data[o + 3] = 255;
  }
  cg.putImageData(cimg, 0, 0);
  ng.putImageData(nimg, 0, 0);
  const tex = (c: HTMLCanvasElement, space: typeof SRGBColorSpace | typeof NoColorSpace) => {
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = space;
    t.needsUpdate = true;
    return t;
  };
  return (maps = { color: tex(colour, SRGBColorSpace), normal: tex(normal, NoColorSpace) });
}

/** the swirls' glow map (traced in gold before a great attack), drawn where the carving's ridges are */
let swirlGlow: CanvasTexture | null = null;
function swirls(): CanvasTexture {
  if (swirlGlow) return swirlGlow;
  const t = new CanvasTexture(drawSwirls(CARVE / 2, 0.02));
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return (swirlGlow = t);
}

// ---------------------------------------------------------------- the pieces

/** a seeded run of offsets, each shell's carving moved by its own (reset each build, so a replay agrees) */
let offsets = mulberry(1);

/** Its uvs laid by its size: `u` round it at whole tiles of TILE (so the seam meets), `v` along its profile by the
 *  length walked. `rows` points a column; `cols` columns (a full turn's last meets its first). */
function layUV(geo: Geometry, rows: number, cols: number): void {
  const p = geo.attributes.position, uv = geo.attributes.uv, a = new Vec3(), b = new Vec3();
  let round = 0;
  for (let j = 0; j < rows; j++) {
    let len = 0;
    for (let i = 1; i < cols; i++) len += a.fromBufferAttribute(p, i * rows + j).distanceTo(b.fromBufferAttribute(p, (i - 1) * rows + j));
    round = Math.max(round, len);
  }
  const across = Math.max(1, Math.round(round / TILE)), shift = [offsets(), offsets()];
  for (let i = 0; i < cols; i++) {
    let walked = 0;
    for (let j = 0; j < rows; j++) {
      if (j > 0) walked += a.fromBufferAttribute(p, i * rows + j).distanceTo(b.fromBufferAttribute(p, i * rows + j - 1));
      uv.setXY(i * rows + j, (i / (cols - 1)) * across + shift[0], walked / TILE + shift[1]);
    }
  }
}

/** how thick a shell's wall is, a share of its radius: seen from below or behind, a shell of one surface showed its
 *  inside (culled, or black where drawn), and its gold rim floated round the limb as a hoop (Kenneth's round 16) */
const WALL = 0.07;

/** A turned shell: `profile` (radius, height) bottom to top, turned round y, each point moved by `rule`; a point
 *  marked `1` is a hard crease. Its wall is `WALL` thick: the profile runs back down inside it and closes across its
 *  foot, so from any side it's a solid plate. The seam's normals are joined, and its uvs laid by its size. `sweep`
 *  turns only part way (from `from`), a plate round part of a limb. */
function shell(profile: Point[], rule: Rule, segs = 24, sweep = Math.PI * 2, from = 0): Geometry {
  const pts: Vec2[] = [];
  // (a crease at either end would leave a ring touching only the empty band between its copies: a zero normal)
  profile.forEach(([r, y, crease], i) => {
    pts.push(new Vec2(Math.max(1e-4, r), y));
    if (crease && i > 0 && i < profile.length - 1) pts.push(new Vec2(Math.max(1e-4, r), y));
  });
  // (its inside: down from its top a share in, each point doubled where the wall turns, then across its foot; a dome
  // closed at the top, under 3% of its radius there, turns back at once)
  const [r0, y0] = profile[0], top = profile[profile.length - 1];
  if (top[0] > 0.03) pts.push(new Vec2(top[0], top[1]), new Vec2(top[0] * (1 - WALL), top[1]));
  for (let i = profile.length - 1; i >= 0; i--) pts.push(new Vec2(Math.max(1e-4, profile[i][0] * (1 - WALL)), profile[i][1]));
  pts.push(new Vec2(Math.max(1e-4, r0 * (1 - WALL)), y0), new Vec2(r0, y0), new Vec2(r0, y0));
  const geo = skipping() ? shapes.lathe(pts.slice(0, 2), 3) : shapes.lathe(pts, segs, from, sweep);
  if (skipping()) return geo;
  const p = geo.attributes.position, v = new Vec3(), rows = pts.length, cols = segs + 1;
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    rule(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  if (sweep >= Math.PI * 2 - 1e-6) {
    const n = geo.attributes.normal, s = new Vec3();
    for (let j = 0; j < rows; j++) {
      const a = j, b = segs * rows + j;
      s.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, s.x, s.y, s.z);
      n.setXYZ(b, s.x, s.y, s.z);
    }
  }
  layUV(geo, rows, cols);
  return geo;
}

/** A gold edge round a shell's section at radius `r` and height `y` (its profile's numbers), moved by the shell's own
 *  rule so it lies on that rim; `thick` its radius (rig units); `sweep` and `from` as the shell's. */
function edge(r: number, y: number, rule: Rule, thick: number, n = 28, sweep = Math.PI * 2, from = 0): Geometry {
  const pts: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = from + (i / n) * sweep, v = V(Math.sin(a) * r, y, Math.cos(a) * r);
    rule(v);
    pts.push(v);
  }
  return taperTube(pts, () => thick, n, 5);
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

/** One lame's profile from `low` up to `high` (heights; radii a share of its rule's): tucked in at its top under the
 *  lame above, swelling down its face to a lip that juts out and turns under at hard creases. */
function lameProfile(low: number, high: number, flare = 1.05): Point[] {
  const span = high - low;
  return [
    [0.86, low + span * 0.06], [flare, low, 1], [flare - 0.02, low + span * 0.1, 1], [1, low + span * 0.45],
    [0.97, high - span * 0.12], [0.9, high],
  ];
}

/** A run of lames down a limb (or a waist) between heights `top` and `bottom`, `n` of them, each lipped over the next;
 *  every other one dark. Returns the lips' heights (for their gold). */
function lames(S: Sculpt, rule: (k: number) => Rule, top: number, bottom: number, n: number, parent: Node,
  light: Material, dark: Material, pair?: Node): { y: number; k: number }[] {
  const step = (top - bottom) / n, lips: { y: number; k: number }[] = [];
  for (let k = 0; k < n; k++) {
    const high = top - k * step + step * 0.12, low = top - (k + 1) * step;
    const geo = shell(lameProfile(low, high), rule(k), 22);
    const mat = k % 2 ? dark : light;
    if (pair) S.pair(geo, mat, parent, pair);
    else S.add(geo, mat, parent);
    lips.push({ y: low, k });
  }
  return lips;
}

/** A flat plate: `outline` (x, y) bevelled to `thick` (rig units) with hard chamfers, its face at z 0 looking +z;
 *  `bend` curves it round a column of that radius about y (0: flat), `cup` round a row about x. */
function slab(outline: [number, number][], thick: number, bend = 0, cup = 0): Geometry {
  const shape = new shapes.Outline().setFromPoints(outline.map(([x, y]) => new Vec2(x, y)));
  const bevel = thick * 0.45;
  const geo = shapes.extrude(skipping() ? new shapes.Outline().setFromPoints([new Vec2(0, 0), new Vec2(0.01, 0), new Vec2(0, 0.01)]) : shape, {
    depth: Math.max(1e-3, thick - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8,
    bevelSegments: 1, curveSegments: 1,
  });
  if (skipping()) return geo;
  // (one material: its caps and sides kept as groups would draw the sides with a material it hasn't got)
  geo.clearGroups();
  geo.translate(0, 0, -thick + bevel);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (bend) {
      const a = x / bend, r = bend + z;
      x = Math.sin(a) * r;
      z = Math.cos(a) * r - bend;
    }
    if (cup) {
      const a = y / cup, r = cup + z;
      y = Math.sin(a) * r;
      z = Math.cos(a) * r - cup;
    }
    p.setXYZ(i, x, y, z);
    uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A gold edge along part of an outline (its points, in order), bent as `slab` bends it, standing proud of its face
 *  by `lift`. */
function outlineEdge(points: [number, number][], thick: number, bend = 0, cup = 0, lift = 0.004): Geometry {
  const pts = points.map(([x, y]) => {
    let px = x, py = y, pz = lift;
    if (bend) {
      const a = px / bend, r = bend + pz;
      px = Math.sin(a) * r;
      pz = Math.cos(a) * r - bend;
    }
    if (cup) {
      const a = py / cup, r = cup + pz;
      py = Math.sin(a) * r;
      pz = Math.cos(a) * r - cup;
    }
    return V(px, py, pz);
  });
  return taperTube(pts, () => thick, Math.max(4, pts.length * 3), 5);
}

/** A crystal: a six-sided prism with a pointed tip, `long` from its foot along +y and `wide` across, faceted. */
function crystal(long: number, wide: number): Geometry {
  const profile = [[0.001, -0.05], [0.8, 0], [1, 0.12], [0.9, 0.68], [0.001, 1]].map(([r, y]) => new Vec2(r * wide, y * long));
  const geo = shapes.lathe(profile, 6).toNonIndexed();
  geo.computeVertexNormals();
  return geo;
}

/** A profile's radius at height `y` (between its points, in a straight line). */
function radiusAt(profile: Point[], y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0));
  }
  return profile[profile.length - 1][0];
}

/** A swirl raised in relief on a shell (its `profile` and `rule`): a spiral unwinding from its eye at angle `a0`
 *  round the shell and height `y0` up its profile, reaching `spanA` (rad) round and `spanY` up, curling the way
 *  `spin` says, then its tail sweeping off and curling back; lying `lift` (a share of the radius) out on the face,
 *  `thick` its widest (rig units), thin at its eye and its tip. */
function relief(profile: Point[], rule: Rule, a0: number, y0: number, spanA: number, spanY: number, spin: number,
  thick: number, lift = 1.02): Geometry {
  void lift;
  // (on the face, sunk `SUNK` of its width into it along the face's normal: lifted off the face by a share of the
  // radius, the swirls stood off the plate as loose tubes, Kenneth's round 16 from behind)
  const at = (a: number, y: number): Vec3 => {
    const r = radiusAt(profile, y), v = V(Math.sin(a) * r, y, Math.cos(a) * r), out = V(Math.sin(a) * r * 1.01, y, Math.cos(a) * r * 1.01);
    rule(v);
    rule(out);
    return v.addScaledVector(out.sub(v).normalize(), -thick * SUNK);
  };
  const coil = 30, tail = 12, turns = 1.35, pts: Vec3[] = [];
  let a = a0, y = y0, heading = 0;
  for (let i = 0; i <= coil; i++) {
    const t = i / coil, ang = spin * t * turns * Math.PI * 2, rr = 0.12 + 0.88 * t;
    a = a0 + Math.cos(ang) * rr * spanA;
    y = y0 + Math.sin(ang) * rr * spanY;
    pts.push(at(a, y));
    heading = ang + spin * Math.PI / 2;
  }
  for (let i = 1; i <= tail; i++) {
    const t = i / tail;
    heading -= spin * (0.06 + 0.22 * t);
    a += Math.cos(heading) * spanA * 0.1 * (1 - 0.4 * t);
    y += Math.sin(heading) * spanY * 0.1 * (1 - 0.4 * t);
    pts.push(at(a, y));
  }
  const coilShare = coil / (coil + tail);
  const width = (t: number) => thick * Math.min(1, 0.3 + t * 2.4) * (t > coilShare ? 1 - 0.75 * (t - coilShare) / (1 - coilShare) : 1);
  return taperTube(pts, width, 64, 6);
}

/** how far a relief swirl is sunk into its plate's face, a share of its width */
const SUNK = 0.45;

/** A swirl in relief on a flat plate's face (`slab`'s, looking +z): its eye at (x, y), `reach` its widest (rig
 *  units), `spin` its way round, standing `lift` proud. */
function flatSwirl(x: number, y: number, reach: number, spin: number, thick: number, lift = 0.006): Geometry {
  const pts: Vec3[] = [];
  const coil = 26;
  let px = x, py = y, heading = 0;
  for (let i = 0; i <= coil; i++) {
    const t = i / coil, ang = spin * t * 1.3 * Math.PI * 2, rr = reach * (0.12 + 0.88 * t);
    px = x + Math.cos(ang) * rr;
    py = y + Math.sin(ang) * rr;
    pts.push(V(px, py, lift));
    heading = ang + spin * Math.PI / 2;
  }
  for (let i = 1; i <= 10; i++) {
    heading -= spin * (0.06 + 0.024 * i);
    px += Math.cos(heading) * reach * 0.1;
    py += Math.sin(heading) * reach * 0.1;
    pts.push(V(px, py, lift));
  }
  return taperTube(pts, (t) => thick * Math.min(1, 0.3 + t * 2.4) * (t > 0.72 ? 1 - 2.5 * (t - 0.72) : 1), 56, 6);
}

/** `n` rivets round a shell's section at radius `r` and height `y` (its profile's numbers), moved by its rule onto
 *  that rim, between `from` and `from + sweep` round it; `size` their radius (rig units). */
function rivets(r: number, y: number, rule: Rule, size: number, n: number, sweep = Math.PI * 2, from = 0): Geometry {
  const parts: Geometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = from + ((i + 0.5) / n) * sweep, v = V(Math.sin(a) * r, y, Math.cos(a) * r);
    rule(v);
    parts.push(shapes.sphere(size, 8, 6).translate(v.x, v.y, v.z));
  }
  return mergeGeometries(parts)!;
}

/** Kneeling asleep, by `w` (1 whole, 0 stood): down on its right knee, its left foot planted before it, its trunk bowed
 *  over its left knee with that forearm laid across it, its right fist down by its side, its helm hung. */
function kneel(j: ReturnType<typeof buildHumanoid>, w: number): void {
  if (w <= 0) return;
  j.body.position.y += -(0.44 + STAND_UP) * w;
  j.thighR.rotation.x += 0.12 * w;
  j.kneeR.rotation.x += 1.62 * w;
  j.ankleR.rotation.x += -0.55 * w;
  j.thighL.rotation.x += -1.42 * w;
  j.thighL.rotation.z += 0.1 * w;
  j.kneeL.rotation.x += 1.45 * w;
  j.ankleL.rotation.x += -0.05 * w;
  j.spine.rotation.x += 0.32 * w;
  j.chest.rotation.x += 0.12 * w;
  j.neck.rotation.x += 0.5 * w;
  j.shoulderL.rotation.x += -0.85 * w;
  j.shoulderL.rotation.z += -0.12 * w;
  j.elbowL.rotation.x += -1.0 * w;
  j.shoulderR.rotation.x += -0.35 * w;
  j.shoulderR.rotation.z += 0.05 * w;
  j.elbowR.rotation.x += -0.35 * w;
}

/** an ease in and out over 0..1 */
const smooth = (x: number): number => x * x * (3 - 2 * x);

/** the attacks its carvings are traced in gold through */
const GREAT = new Set(['shards', 'beam', 'lights', 'quake', 'smite']);
/** a held stone at no size (never 0: a zero scale's inverse is NaN) */
const NO_SIZE = 1e-4;
/** a Sentinel's own blows' hits, as shares of their actions (`sentinelAI`'s `slash` and `hurl` in entities/deepstone.ts:
 *  not telegraphed through the boss kit, so the model reads them off the data) */
const SENTINEL_HITS: Record<string, number> = {
  slash: SENTINEL.slash.warn / (SENTINEL.slash.warn + SENTINEL.slash.recover),
  hurl: SENTINEL.hurl.windup / (SENTINEL.hurl.windup + SENTINEL.hurl.recover),
};

/** How strongly its carvings are traced in gold through an action (0 at rest): rising over a great attack's warning to
 *  its hit, fading after. */
function traced(a: AnimState['action']): number {
  if (!a || !GREAT.has(a.name)) return 0;
  const h = a.hit ?? 0.5;
  return a.t < h ? ramp(a.t, 0, h) ** 1.5 : 1 - ramp(a.t, h, Math.min(1, h + 0.35));
}

export const buildDeepstone = (): Model => buildGuardian('deepstone');
export const buildSentinel = (): Model => buildGuardian('sentinel');

function buildGuardian(kind: Guardian): Model {
  const C = GUARDIANS[kind], deepstone = kind === 'deepstone';
  const kit = createKit(DEEPSTONE_LIGHT);
  offsets = mulberry(kind === 'deepstone' ? 11 : 12);
  const grime = pbrMaterialMaps(grunge(), 2, 1);
  const carvedMaps = slateMaps();
  const stone = (color: number) => kit.rim({
    color, roughness: 0.62, metalness: 0.18, map: carvedMaps.color,
    normalMap: carvedMaps.normal, normalScale: new Vec2(2.6, 2.6),
    emissive: new Color(DEEPSTONE_GOLD), emissiveMap: swirls(), emissiveIntensity: 0,
  }, RIM.color, RIM.strength);
  const slate = stone(C.slate), dark = stone(C.dark);
  // (a glint of its own, so its edges still read as gold where the cave gives a metal little to reflect)
  const gold = kit.std({ color: 0xe0ad52, metalness: 0.85, roughness: 0.3, emissive: new Color(DEEPSTONE_GOLD), emissiveIntensity: 0.22 });
  const under = kit.rim({ color: 0x343f4b, roughness: 0.75, normalMap: grime.normalMap }, RIM.color, RIM.strength * 0.6);
  const slit = kit.glow(DEEPSTONE_LIGHT, 4);
  const core = kit.glow(DEEPSTONE_LIGHT, 3);
  // (lit, so their facets show, and glowing from within)
  const gem = (c: number) => kit.std({
    color: new Color(c).multiplyScalar(0.6), emissive: new Color(c), emissiveIntensity: 0.75, roughness: 0.12, metalness: 0.2,
  });
  const pink = gem(SHARD_COLOURS[0]), blue = gem(SHARD_COLOURS[1]);

  const j = buildHumanoid({ skin: under }, {
    hipY: 0.9, hipW: 0.2, torsoL: 0.6, chestW: 0.3, chestD: 0.24, waistW: 0.18, shoulderW: 0.38,
    upperL: 0.34, foreL: 0.34, neckL: 0.05, headR: 0.1,
  });
  stripRig(j.root);
  const P = j.P, S = new Sculpt(`guardian-${kind}`).glow(slit).glow(core);
  const lim = (len: number, r0: number, r1: number) => organic(limb(len, r0, r1, 0.15, 0.3, 12), r0 * 0.05, 6, len * 10);
  /** a gold piece where this guardian has one (the Sentinel: only where `plain` says so) */
  const trim = (geo: () => Geometry, parent: Node, plain = false, pos?: [number, number, number], rot?: [number, number, number]) => {
    if (deepstone || plain) S.add(geo(), gold, parent, pos, rot);
  };
  const trimPair = (geo: () => Geometry, l: Node, r: Node, plain = false, pos?: [number, number, number], rot?: [number, number, number]) => {
    if (deepstone || plain) S.pair(geo(), gold, l, r, pos, rot);
  };
  /** a slab and the gold round its outline (the Sentinel's gold only where `plain`), on a joint or a pair */
  const plate = (outline: [number, number][], thick: number, mat: Material, l: Node, r: Node | null,
    pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], bend = 0, cup = 0, plain = false) => {
    if (r) S.pair(slab(outline, thick, bend, cup), mat, l, r, pos, rot);
    else S.add(slab(outline, thick, bend, cup), mat, l, pos, rot);
    if (deepstone || plain) {
      const ring: [number, number][] = [...outline, outline[0]];
      if (r) S.pair(outlineEdge(ring, 0.0085, bend, cup), gold, l, r, pos, rot);
      else S.add(outlineEdge(ring, 0.0085, bend, cup), gold, l, pos, rot);
    }
  };

  // --- legs: banded thighs, a pointed knee, banded greaves with a shin ridge, pointed sabatons
  S.skinPair(lim(P.thighL + 0.06, 0.1, 0.085), under, j.thighL, j.kneeL, j.thighR, j.kneeR, P.thighL - 0.12, P.thighL);
  const thighRule = (k: number) => oval(0.16 - k * 0.008, 0.17 - k * 0.008, 0.15 - k * 0.008, undefined, 0, [0.006, 0, 0.012]);
  const thighLips = lames(S, thighRule, -0.03, -0.4, 3, j.thighL, slate, dark, j.thighR);
  void thighLips;
  // (the knee: a dome under a pointed diamond with wings either side)
  const cop = (p: Vec3) => {
    p.multiplyScalar(0.1);
    const y = p.y, z = p.z;
    p.set(p.x, -z, y + 0.04);
  };
  S.pair(shell([[1.05, -0.02, 1], [1, 0.12], [0.78, 0.5], [0.42, 0.78], [0.02, 0.86]], cop, 16), dark, j.kneeL, j.kneeR);
  const diamond: [number, number][] = [[0, 0.17], [0.075, 0.03], [0.05, -0.05], [0, -0.16], [-0.05, -0.05], [-0.075, 0.03]];
  plate(diamond, 0.035, slate, j.kneeL, j.kneeR, [0, 0.0, 0.135], [0.05, 0, 0], 0.12, 0, true);
  const wing: [number, number][] = [[0, 0.06], [0.1, 0.03], [0.14, -0.06], [0.06, -0.02], [0, -0.05]];
  plate(wing, 0.025, slate, j.kneeL, j.kneeR, [0.07, 0.0, 0.07], [0, 0.9, 0], 0.1);
  // (the greave: three lames and a ridge down the shin)
  const shinRidge: Rule = (p) => { if (p.z > 0) p.z += 0.025 * Math.exp(-(p.x * p.x) / 0.0012); };
  const greaveRule = (k: number) => oval(0.135 - k * 0.006, 0.15 - k * 0.006, 0.13 - k * 0.006, shinRidge);
  const greaveLips = lames(S, greaveRule, -0.06, -0.42, 3, j.kneeL, slate, dark, j.kneeR);
  void greaveLips;
  S.pair(relief(lameProfile(-0.3, -0.1656), greaveRule(1), 0.75, -0.232, 0.55, 0.04, 1, 0.008, 1.05), dark,
    j.kneeL, j.kneeR);
  // (the sabaton: from its side, a heel, an instep and a broad toe rounded off, its lames' gold across it: drawn to
  // a point, Kenneth's round 16 found its toes "very pointy")
  const footSide: [number, number][] = [
    [-0.11, 0], [0.2, 0], [0.25, 0.012], [0.275, 0.04], [0.27, 0.068], [0.22, 0.092], [0.12, 0.112], [0.0, 0.13],
    [-0.08, 0.13], [-0.12, 0.08],
  ];
  const foot = (): Geometry => {
    const geo = slab(footSide, 0.17);
    if (skipping()) return geo;
    // (turned to lie along the foot, narrowed to its toe)
    geo.translate(0, 0, 0.085).rotateY(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // (narrowed a little to its toe, which stays broad and round)
      const z = p.getZ(i), t = Math.max(0, z / 0.275);
      p.setX(i, p.getX(i) * (1 - 0.3 * t ** 2) * (1 - 0.25 * Math.max(0, p.getY(i) - 0.05) / 0.08));
    }
    geo.computeVertexNormals();
    return geo;
  };
  S.pair(foot(), slate, j.ankleL, j.ankleR, [0, -0.1, -0.02]);
  for (const z of [0.06, 0.15]) trimPair(() => taperTube([V(-0.075, 0, 0), V(0, 0.03, 0), V(0.075, 0, 0)], () => 0.008, 8, 5),
    j.ankleL, j.ankleR, false, [0, z > 0.1 ? -0.04 : 0.0, z]);

  // --- waist and hips: banded lames under the cuirass, a belt with two medallions, tassets, the tabards
  const waistRule = (k: number) => oval(0.25 + k * 0.012, 0.2 + k * 0.01, 0.18 + k * 0.01);
  const waistLips = lames(S, waistRule, 0.16, -0.03, 2, j.spine, dark, slate);
  void waistLips;
  const belt = oval(0.285, 0.225, 0.2);
  S.add(shell([[0.95, -0.05, 1], [1, -0.04, 1], [1, 0.07, 1], [0.95, 0.08]], belt, 26), slate, j.hips);
  trim(() => edge(1, -0.045, belt, 0.012), j.hips, true);
  trim(() => edge(1, 0.072, belt, 0.012), j.hips, true);
  // (its buckle: one great boss of slate at the belt's middle, rimmed in gold, a swirl carved on it, rivets round the belt)
  S.add(shapes.torus(0.07, 0.013, 8, 26), gold, j.hips, [0, 0.012, 0.25]);
  S.add(shapes.sphere(0.066, 16, 10), dark, j.hips, [0, 0.012, 0.238], [0, 0, 0], [1, 1, 0.5]);
  trim(() => flatSwirl(0, 0, 0.042, 1, 0.006, 0.0), j.hips, true, [0, 0.012, 0.272]);
  S.add(rivets(1.0, 0.012, belt, 0.011, 10, Math.PI * 1.5, Math.PI * 0.25), deepstone ? gold : dark, j.hips);
  // (the tassets: two overlapping plates over each thigh, hung on a joint each that the thigh swings)
  const tassetL = joint(j.hips, 0.13, -0.04, 0.02), tassetR = joint(j.hips, -0.13, -0.04, 0.02);
  // (named for the lab, which reads the legs through them: `trialWalkClip.ts`)
  tassetL.name = 'tassetL';
  tassetR.name = 'tassetR';
  const tassetRule = (k: number): Rule => (p) => {
    // (round the thigh's front and side, its foot drawn to a point at its middle)
    const a = Math.atan2(p.x, p.z), point = Math.max(0, 1 - Math.abs(a - 0.65) / 1.0);
    if (p.y < -0.05) p.y -= 0.05 * point * ((-p.y - 0.05) / 0.1);
    p.x *= 0.2 + k * 0.012;
    p.z *= 0.215 + k * 0.012;
    p.y -= k * 0.075;
  };
  /** the tassets' arc round the thigh, from just inside its front round its outer side */
  const TASSET = 2.0;
  for (let k = 0; k < 2; k++) {
    const prof: Point[] = [[1.1, -0.15, 1], [1.05, -0.135, 1], [1, -0.06], [0.95, 0.02]];
    S.pair(shell(prof, tassetRule(k), 12, TASSET, -0.35), k ? slate : dark, tassetL, tassetR);
    trimPair(() => edge(1.1, -0.15, tassetRule(k), 0.008, 12, TASSET, -0.35), tassetL, tassetR, k === 1);
  }
  // (the tabards: a long pointed one before, a shorter behind, a narrow strip laid down the front's middle)
  // (hung off the belt's face, clear of the thighs' plates: at 0.215 the front one lay on them stood still, 0.187 out,
  // and a raised thigh came through its top, round 18)
  const tabardF = joint(j.hips, 0, -0.04, TABARD_OFF.front), tabardB = joint(j.hips, 0, -0.04, -TABARD_OFF.back);
  tabardF.name = 'tabardFront';
  tabardB.name = 'tabardBack';
  const long = deepstone ? 0.82 : 0.44, wide = 0.27;
  const tabard = (len: number, w: number): [number, number][] => [
    [-w / 2, 0], [w / 2, 0], [w * 0.42, -len * 0.55], [w * 0.22, -len * 0.9], [0, -len], [-w * 0.22, -len * 0.9],
    [-w * 0.42, -len * 0.55],
  ];
  plate(tabard(long, FRONT_WIDE), 0.03, slate, tabardF, null, [0, 0, 0], [0, 0, 0], 0, 0, true);
  plate(tabard(long * 0.72, FRONT_WIDE * 0.42), 0.02, dark, tabardF, null, [0, -0.04, 0.02], [0, 0, 0], 0, 0, false);
  plate(tabard(long * BACK_LONG, wide * 1.05), 0.03, dark, tabardB, null, [0, 0, 0], [0, Math.PI, 0], 0, 0, true);
  for (const [y, k] of deepstone ? [[-0.2, 1], [-0.46, 0.75]] : [[-0.16, 0.85]]) {
    S.pair(flatSwirl(0.045 * k, y, 0.025 * k, 1, 0.006), slate, tabardF, null, [0, 0, 0.004]);
  }

  // --- torso: a broad sculpted cuirass over the waist, a raised breastbone, a high collar, the lantern
  const chestRule = oval(0.35, 0.28, 0.22, (p) => {
    if (p.z <= 0) return;
    // (the chest's two great swells either side of a raised breastbone, the ribs' plates rounding off under them)
    for (const s of [1, -1]) p.z += 0.06 * Math.exp(-(((p.x - s * 0.15) ** 2) / 0.012 + (p.y - 0.13) ** 2 / 0.008));
    p.z += 0.012 * Math.exp(-(p.x ** 2) / 0.0006) * (p.y > -0.14 ? 1 : 0.3);
  });
  const chestP: Point[] = [
    [0.5, -0.215, 1], [0.56, -0.2, 1], [0.62, -0.13], [0.78, -0.02], [0.94, 0.11], [1, 0.2], [0.96, 0.27, 1],
    [0.74, 0.31], [0.4, 0.335],
  ];
  S.add(shell(chestP, chestRule, 32), slate, j.chest);
  S.add(edge(0.53, -0.208, chestRule, 0.013, 36), gold, j.chest);
  S.pair(relief(chestP, chestRule, 0.72, 0.1, 0.3, 0.075, 1, 0.011, 1.0), slate, j.chest, null);
  S.add(rivets(0.6, -0.17, chestRule, 0.011, 12, Math.PI * 1.6, -Math.PI * 0.8), deepstone ? gold : dark, j.chest);
  trim(() => edge(0.4, 0.335, chestRule, 0.011), j.chest, true);
  // (the breastbone's gold line from the collar down to the lantern, and from it to the cuirass's foot)
  for (const [a, b] of [[0.31, 0.24], [0.04, -0.2]]) {
    trim(() => {
      const pts: Vec3[] = [];
      for (let i = 0; i <= 6; i++) {
        const y = a + (b - a) * (i / 6), q = V(0, 0, 0);
        q.set(0, y, radiusAt(chestP, y));
        chestRule(q);
        q.z += 0.006;
        pts.push(q);
      }
      return taperTube(pts, () => 0.0085, 10, 5);
    }, j.chest);
  }
  // (the collar: a gorget, and a pointed flange standing up either side of the neck)
  const gorget = oval(0.14, 0.13, 0.12);
  S.add(shell([[0.95, -0.03, 1], [0.86, 0.04], [0.8, 0.09]], gorget, 18), dark, j.neck);
  const collar: [number, number][] = [[-0.09, 0], [0.09, 0], [0.11, 0.08], [0.06, 0.16], [0.03, 0.09], [-0.07, 0.06]];
  plate(collar, 0.025, slate, j.chest, null, [0.13, 0.3, 0.02], [0, 1.25, -0.15], 0.15, 0, true);
  plate(collar.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.025, slate, j.chest, null,
    [-0.13, 0.3, 0.02], [0, -1.25, 0.15], 0.15, 0, true);
  // (the lantern: its light in a round window of gold, behind two plates on joints of their own)
  const front = 0.3;
  S.add(shapes.sphere(0.085, 16, 12), core, j.chest, [0, 0.14, front - 0.05]);
  S.add(shapes.torus(0.096, 0.018, 8, 24), gold, j.chest, [0, 0.14, front + 0.006]);
  S.add(shapes.cylinder(0.115, 0.105, 0.065, 24).rotateX(Math.PI / 2), dark, j.chest, [0, 0.14, front - 0.035]);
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

  // --- shoulders: huge pauldrons with a hard rim, lames under them, a pointed flange standing up at the front
  const big = 0.235;
  const pauldron = oval(1, 1, 1, (p) => p.multiplyScalar(big), -0.42, [0.035, -0.02, 0]);
  const pauldronP: Point[] = [
    [1.0, -0.09], [1.08, -0.06, 1], [1.06, -0.03, 1], [1.02, 0.18], [0.94, 0.46], [0.72, 0.76], [0.38, 0.94], [0.02, 1],
  ];
  S.pair(shell(pauldronP, pauldron, 26), slate, j.shoulderL, j.shoulderR);
  trimPair(() => edge(1.08, -0.06, pauldron, 0.014), j.shoulderL, j.shoulderR, true);
  S.pair(relief(pauldronP, pauldron, Math.PI / 2 - 0.15, 0.4, 0.62, 0.5, 1, 0.013), slate, j.shoulderL, j.shoulderR);
  S.pair(relief(pauldronP, pauldron, 0.35, 0.62, 0.32, 0.26, -1, 0.009), slate, j.shoulderL, j.shoulderR);
  S.pair(rivets(1.05, 0.02, pauldron, 0.012, 9, Math.PI * 1.5, -Math.PI * 0.25), deepstone ? gold : dark,
    j.shoulderL, j.shoulderR);
  const pauldronLames = deepstone ? 2 : 1;
  /** the lames' arc round the arm's front, outer side and back */
  const ARC = Math.PI * 1.1, ARC_FROM = Math.PI / 2 - ARC / 2;
  for (let k = 0; k < pauldronLames; k++) {
    const r0 = 1.02 - k * 0.04, low = -0.42 - k * 0.24, high = low + 0.32;
    const rule = oval(1, 0.62, 0.62, (p) => p.multiplyScalar(big * 0.98), -0.42, [0.035, -0.02, 0]);
    const prof: Point[] = [[r0 * 0.86, low + 0.02], [r0 * 1.06, low, 1], [r0 * 1.04, low + 0.04, 1], [r0, low + 0.18], [r0 * 0.96, high]];
    S.pair(shell(prof, rule, 16, ARC, ARC_FROM), k % 2 ? slate : dark, j.shoulderL, j.shoulderR);
  }
  // (the flange: a tall plate standing up along the pauldron's front, drawn to a point over the shoulder)
  const flange: [number, number][] = [[-0.13, 0], [0.12, 0], [0.12, 0.06], [0.04, 0.13], [0.0, 0.23], [-0.06, 0.11], [-0.13, 0.05]];
  plate(flange, 0.03, slate, j.shoulderL, j.shoulderR, [0.02, 0.12, 0.13], [0.15, 0.1, -0.35], 0.3, 0, true);

  // --- arms: banded upper arms, couters with a pointed wing, huge vambraces with a pointed cuff, heavy gauntlets
  S.skinPair(lim(P.upperL + 0.06, 0.1, 0.09), under, j.shoulderL, j.elbowL, j.shoulderR, j.elbowR, P.upperL - 0.12, P.upperL);
  const upperRule = (k: number) => oval(0.12 - k * 0.005, 0.115 - k * 0.005);
  const upperLips = lames(S, upperRule, -0.1, -0.33, 3, j.shoulderL, dark, slate, j.shoulderR);
  void upperLips;
  S.pair(shell([[1.0, -0.02, 1], [1, 0.12], [0.78, 0.5], [0.42, 0.78], [0.02, 0.86]], (p) => {
    p.multiplyScalar(0.105);
    const y = p.y, z = p.z;
    p.set(p.x, -z, -y - 0.01);
  }, 16), slate, j.elbowL, j.elbowR);
  const couterWing: [number, number][] = [[0, 0.07], [0.06, 0.02], [0.16, 0.0], [0.06, -0.04], [0, -0.07], [-0.03, 0]];
  plate(couterWing, 0.025, dark, j.elbowL, j.elbowR, [0.05, 0, -0.07], [0, -0.4, 0.35], 0.12, 0, true);
  const vamb = oval(0.13, 0.125, 0.12, (p) => {
    // (its cuff drawn to a point over the back of the hand: the outer side's foot reaching down)
    const a = Math.atan2(p.x, p.z), point = Math.max(0, 1 - Math.abs(a - Math.PI / 2) / 1.1);
    if (p.y < -0.28) p.y -= 0.07 * point * ((-p.y - 0.28) / 0.04);
  });
  const vambP: Point[] = [
    [0.7, -0.33], [1.1, -0.32, 1], [1.12, -0.295, 1], [1.08, -0.24], [1.02, -0.14], [0.94, -0.06], [0.86, -0.02],
  ];
  S.pair(shell(vambP, vamb, 26), slate, j.elbowL, j.elbowR);
  trimPair(() => edge(1.1, -0.32, vamb, 0.012), j.elbowL, j.elbowR, true);
  S.pair(relief(vambP, vamb, Math.PI / 2, -0.17, 0.75, 0.07, 1, 0.009), slate, j.elbowL, j.elbowR);
  S.pair(rivets(1.1, -0.28, vamb, 0.01, 7, Math.PI * 1.2, Math.PI * 0.4), deepstone ? gold : dark, j.elbowL, j.elbowR);
  // (the fist: the back of the hand under a lame, the curled fingers' block in two knuckle rows, the thumb across)
  const ball = (x: number, y: number, z: number, seed: number) =>
    organic(shapes.sphere(1, 16, 12).scale(x, y, z), 0.005, 9, seed);
  S.pair(ball(0.095, 0.1, 0.09, 7), slate, j.handL, j.handR, [0, -0.08, 0.0]);
  S.pair(ball(0.092, 0.07, 0.08, 8), dark, j.handL, j.handR, [0, -0.165, 0.035]);
  for (const [y, z] of [[-0.125, 0.09], [-0.19, 0.085]]) {
    S.pair(shapes.capsule(0.03, 0.12, 4, 10).rotateZ(Math.PI / 2), slate, j.handL, j.handR, [0, y, z]);
  }
  S.pair(ball(0.032, 0.065, 0.032, 9), slate, j.handL, j.handR, [-0.08, -0.13, 0.06], [0, 0, 0.5]);
  trimPair(() => taperTube([V(-0.07, 0, 0), V(0, 0.012, 0.012), V(0.07, 0, 0)], () => 0.007, 8, 5),
    j.handL, j.handR, false, [0, -0.105, 0.115]);

  // --- head: a crested helm, a long mask with a ridge running up into the crest, a heavy brow, two narrow eyes
  const skull = oval(0.13, 0.14, 0.135, (p) => { p.y *= 0.85; }, 0, [0, 0, -0.01]);
  const skullP: Point[] = [[0.9, -0.03, 1], [0.96, 0.06], [1, 0.15], [0.94, 0.23], [0.72, 0.3], [0.38, 0.34], [0.02, 0.355]];
  S.add(shell(skullP, skull, 24), dark, j.head);
  trim(() => edge(0.9, -0.03, skull, 0.01), j.head, true);
  // (the mask: a long shield narrowing to a point at the chin, swept back at its sides, a ridge down its middle)
  const mask = (): Geometry => {
    const w = 0.185, h = 0.3, geo = shapes.box(w, h, 0.03, 10, 14, 1);
    if (skipping()) return geo;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // (t clamped: a hair under 0 at its foot, its root was NaN, and the face drew black)
      const t = Math.max(0, Math.min(1, (p.getY(i) + h / 2) / h)), x = p.getX(i) * (0.12 + 0.88 * Math.min(1, Math.sqrt(t) * 1.15));
      const k = x / (w / 2);
      p.setX(i, x);
      p.setY(i, p.getY(i) - 0.035 * (1 - Math.abs(k)) * (1 - t) ** 2);
      // (swept back at its sides, the ridge standing out down its middle)
      p.setZ(i, p.getZ(i) - 0.07 * k * k + 0.024 * Math.max(0, 1 - Math.abs(x) / 0.018));
    }
    geo.computeVertexNormals();
    return geo;
  };
  S.add(mask(), slate, j.head, [0, 0.09, 0.16]);
  trim(() => taperTube([V(0, -0.055, 0.2), V(0, 0.05, 0.2), V(0, 0.16, 0.19), V(0, 0.27, 0.12)], () => 0.0075, 12, 5), j.head, true);
  // (the brow: a heavy plate jutting over the eyes in a V, its edge gold)
  const brow: [number, number][] = [[-0.11, 0.035], [0.11, 0.035], [0.1, 0.0], [0.0, -0.035], [-0.1, 0.0]];
  plate(brow, 0.03, slate, j.head, null, [0, 0.178, 0.185], [-0.35, 0, 0], 0.13, 0, true);
  // (the eyes: narrow openings under the brow, slanting down to the ridge, lit from inside)
  for (const s of [1, -1]) S.add(shapes.box(0.058, 0.014, 0.02), slit, j.head, [s * 0.042, 0.146, 0.18], [0, s * 0.35, s * 0.28]);
  // (cheek plates flaring out at the sides, pointed at their feet)
  const cheek: [number, number][] = [[0, 0.07], [0.06, 0.06], [0.07, -0.04], [0.02, -0.11], [0, -0.03]];
  plate(cheek, 0.022, dark, j.head, null, [0.09, 0.07, 0.11], [0, 0.75, 0], 0.15);
  plate(cheek.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.022, dark, j.head, null,
    [-0.09, 0.07, 0.11], [0, -0.75, 0], 0.15);
  // (the crest: a fin from the brow over the crown to the nape, swept to a point before)
  const high = deepstone ? 0.11 : 0.05;
  const crest: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (0.22 + (i / 10) * 0.73) * Math.PI;
    crest.push([Math.cos(a) * 0.17, 0.12 + Math.sin(a) * (0.2 + high * Math.sin(a))]);
  }
  for (let i = 10; i >= 0; i--) {
    const a = (0.22 + (i / 10) * 0.73) * Math.PI;
    crest.push([Math.cos(a) * 0.13, 0.12 + Math.sin(a) * 0.19]);
  }
  S.add(slab(crest, 0.03), slate, j.head, [0.015, 0, 0], [0, -Math.PI / 2, 0]);
  trim(() => outlineEdge(crest.slice(0, 11), 0.009, 0, 0, -0.015), j.head, true, [0, 0, 0], [0, -Math.PI / 2, 0]);
  if (deepstone) {
    // (the crown: its sides curling out and down into two horns, their tips swept up, edged in gold)
    const curl = (s: number, k: number): Vec3[] => {
      const pts: Vec3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, a = t * Math.PI * 1.55;
        const r = 0.085 * (1 - 0.45 * t);
        pts.push(V(s * (0.1 + Math.sin(a) * r + t * 0.06), 0.27 + (Math.cos(a) - 1) * r * 0.9 + k, 0.02 - t * 0.02));
      }
      return pts;
    };
    for (const s of [1, -1]) {
      S.add(taperTube(curl(s, 0), (t) => 0.045 * (1 - 0.7 * t), 16, 8), dark, j.head);
      S.add(taperTube(curl(s, 0.0), (t) => 0.01 * (1 - 0.5 * t), 16, 5).translate(0, 0.03, 0.03), gold, j.head);
    }
  }

  // --- its detail (round 18, Kenneth: "a more detailed model"): runes of its light cut into its plates, its
  // gauntlets' fingers plated and its knuckles spiked, a ring of runes on its back, and on the Guardian two lanterns
  // hung from its belt on chains. No material of their own: its light, its gold and its slate (nothing to compile).
  const runeOn = (seed: number, size: number, l: Node, r: Node | null, at: [number, number, number],
    rot: [number, number, number]) => {
    if (r) S.pair(runeShape(seed, size), slit, l, r, at, rot);
    else S.add(runeShape(seed, size), slit, l, at, rot);
  };
  // (down each vambrace's outer side, and on each greave's front either side of its ridge)
  runeOn(21, 0.05, j.elbowL, j.elbowR, [0.138, -0.13, 0.0], [0, Math.PI / 2, 0]);
  runeOn(22, 0.045, j.elbowL, j.elbowR, [0.142, -0.215, 0.0], [0, Math.PI / 2, 0]);
  if (deepstone) runeOn(23, 0.04, j.elbowL, j.elbowR, [0.09, -0.17, 0.1], [0, 0.75, 0]);
  runeOn(24, 0.045, j.kneeL, j.kneeR, [0.06, -0.15, 0.142], [0, 0.4, 0]);
  if (deepstone) runeOn(25, 0.04, j.kneeL, j.kneeR, [0.06, -0.3, 0.128], [0, 0.4, 0]);
  // (on the back of each gauntlet)
  runeOn(26, 0.035, j.handL, j.handR, [0.0, -0.075, -0.093], [0, Math.PI, 0]);
  // (the fingers: a plate over each finger's two segments, the knuckles' row spiked in gold on the Guardian)
  for (let f = 0; f < 4; f++) {
    const x = (f - 1.5) * 0.03;
    S.pair(shapes.box(0.026, 0.04, 0.016), dark, j.handL, j.handR, [x, -0.125, 0.122], [0.1, 0, 0]);
    S.pair(shapes.box(0.024, 0.036, 0.014), dark, j.handL, j.handR, [x, -0.19, 0.115], [-0.25, 0, 0]);
    trimPair(() => shapes.cone(0.011, 0.04, 6).rotateX(Math.PI / 2), j.handL, j.handR, false, [x, -0.112, 0.138]);
  }
  // (a ring of runes on its back between its shoulder blades, its gold rim round it)
  S.add(shapes.torus(0.085, 0.009, 8, 32), gold, j.chest, [0, 0.03, -0.198], [0, Math.PI, 0]);
  S.add(shapes.torus(0.05, 0.005, 6, 24), gold, j.chest, [0, 0.03, -0.198], [0, Math.PI, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    runeOn(40 + i, 0.022, j.chest, null, [Math.cos(a) * 0.068, 0.03 + Math.sin(a) * 0.068, -0.2], [0, Math.PI, a]);
  }
  S.add(shapes.sphere(0.02, 10, 8), slit, j.chest, [0, 0.03, -0.192]);
  // (a spine of short ridged plates down its back from the ring to its belt)
  for (let i = 0; i < 3; i++) {
    const y = -0.08 - i * 0.05;
    S.add(shapes.box(0.05 - i * 0.008, 0.035, 0.025), dark, j.chest, [0, y, -0.19 + i * 0.006], [0.15, 0, 0]);
  }
  // (two lanterns of its light hung on short chains from its belt, outside the tassets' backs: swung by its walk)
  const lanterns: Node[] = [];
  if (deepstone) {
    for (const side of [1, -1]) {
      const hang = joint(j.hips, side * LANTERN_HANG.x, LANTERN_HANG.y, LANTERN_HANG.z);
      // (a third larger than drawn: at the size first drawn they read as specks beside its hips)
      hang.scale.setScalar(LANTERN_HANG.size);
      lanterns.push(hang);
      for (let k = 0; k < 3; k++) {
        S.add(shapes.torus(0.011, 0.0035, 5, 10), gold, hang, [0, -0.012 - k * 0.019, 0], [0, k % 2 ? Math.PI / 2 : 0, 0]);
      }
      S.add(shapes.cone(0.036, 0.03, 8), gold, hang, [0, -0.083, 0]);
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2 + Math.PI / 4;
        S.add(shapes.box(0.006, 0.075, 0.006), gold, hang, [Math.cos(a) * 0.03, -0.135, Math.sin(a) * 0.03]);
      }
      S.add(shapes.sphere(0.022, 10, 8), core, hang, [0, -0.135, 0]);
      S.add(shapes.cylinder(0.036, 0.028, 0.014, 8), dark, hang, [0, -0.178, 0]);
    }
  }

  // --- crystals: pink and blue shards grown out of its back and its pauldrons
  const shards: [Node, [number, number, number], [number, number, number], number, number, Material][] = deepstone ? [
    // (a fan out of its back, standing over its shoulders either side of the helm)
    [j.chest, [0.12, 0.28, -0.19], [-0.35, 0, -0.5], 0.5, 0.06, blue],
    [j.chest, [-0.1, 0.27, -0.2], [-0.4, 0, 0.55], 0.44, 0.055, pink],
    [j.chest, [0.02, 0.24, -0.23], [-0.75, 0, 0.1], 0.3, 0.045, blue],
    [j.chest, [0.2, 0.2, -0.18], [-0.45, 0, -0.95], 0.32, 0.045, pink],
    [j.chest, [-0.2, 0.19, -0.18], [-0.45, 0, 0.95], 0.34, 0.048, blue],
    // (a cluster breaking out of each pauldron's crown)
    [j.shoulderL, [0.08, 0.19, -0.03], [-0.25, 0, -0.55], 0.3, 0.045, pink],
    [j.shoulderL, [0.13, 0.15, 0.03], [0.1, 0, -0.95], 0.22, 0.038, blue],
    [j.shoulderL, [0.03, 0.2, -0.07], [-0.55, 0, -0.25], 0.2, 0.035, blue],
    [j.shoulderR, [-0.08, 0.19, -0.03], [-0.25, 0, 0.55], 0.3, 0.045, blue],
    [j.shoulderR, [-0.13, 0.15, 0.03], [0.1, 0, 0.95], 0.22, 0.038, pink],
    [j.shoulderR, [-0.03, 0.2, -0.07], [-0.55, 0, 0.25], 0.2, 0.035, pink],
    // (and out of each vambrace's outer side)
    [j.elbowL, [0.12, -0.15, -0.02], [0, 0, -1.35], 0.16, 0.032, blue],
    [j.elbowL, [0.12, -0.21, 0.02], [0.3, 0, -1.6], 0.12, 0.026, pink],
    [j.elbowR, [-0.12, -0.15, -0.02], [0, 0, 1.35], 0.16, 0.032, pink],
    [j.elbowR, [-0.12, -0.21, 0.02], [0.3, 0, 1.6], 0.12, 0.026, blue],
  ] : [
    [j.chest, [0.06, 0.28, -0.2], [-0.45, 0, -0.4], 0.28, 0.045, blue],
    [j.chest, [-0.06, 0.25, -0.21], [-0.55, 0, 0.5], 0.22, 0.04, pink],
    [j.shoulderL, [0.08, 0.18, -0.03], [-0.25, 0, -0.6], 0.16, 0.032, blue],
  ];
  for (const [parent, at, turn, long, wide, mat] of shards) S.add(crystal(long, wide), mat, parent, at, turn);
  // (a Sentinel's stone to hurl, torn from the floor: a slab of its slate with its light glowing out of its cracks,
  // held in its right fist at no size but while it throws; what flies is drawn from it, entities/deepstone.ts `stoneAt`)
  let held: Node | null = null;
  if (!deepstone) {
    held = joint(j.handR, 0, -0.17, 0.05);
    S.add(shapes.dodecahedron(0.15, 0).scale(1, 0.8, 1.1), slate, held);
    // (its light through three cracks across it, thin slabs standing just out of its faces: a glow inside it was hidden)
    for (const [turnX, turnY] of [[0.3, 0.2], [1.2, 1.4], [-0.6, 2.4]]) {
      S.add(shapes.box(0.27, 0.014, 0.2), slit, held, [0, 0, 0], [turnX, turnY, 0.5]);
    }
    held.scale.setScalar(NO_SIZE);
  }
  S.build();

  const root = j.root;
  root.scale.setScalar(C.scale);
  if (held) root.userData.stone = held;
  // (its eyes' and runes' glow, read by `lab trialintro` as it kindles)
  root.userData.slit = slit;
  const legs = new LegIK(j);
  const _ahead: Vec3[] = [], _behind: Vec3[] = [];
  const _frontRest = tabardF.position.clone(), _backRest = tabardB.position.clone();
  const plates = [plateL, plateR];

  function animate(st: AnimState): void {
    const { t } = st, a = st.action, k = a?.t ?? 0, h = a?.hit ?? 0.5;
    resetPose(j);
    idle(j, t * 0.5, 1 - st.move);
    j.body.position.y += STAND_UP;
    // (heavy and planted, both: the leg IK holds each foot where it lands; snapped from beat to beat, the Sentinel's
    // legs jumped a sixth of a stride a frame, which read as glitching)
    const steps = GUARDIAN_WALK.snap, cycle = steps > 0 ? Math.round(st.phase / (Math.PI * 2 / steps)) * (Math.PI * 2 / steps) : st.phase;
    // (a heavy stride, round 18: shorter, its thighs swung less far)
    walkCycle(j, cycle, st.move, { stride: deepstone ? 0.3 : 0.33, knee: 0.45, arm: deepstone ? 0.2 : 0.16, bob: deepstone ? 0.03 : 0.025 });
    // (its weight: the body sinking onto each foot as it lands and rolling over it, the chest turning against the
    // hips, leaning into the walk)
    const roll = Math.sin(cycle), m = st.move;
    j.body.position.y += -0.008 * Math.abs(Math.cos(cycle)) * m;
    j.hips.rotation.z += 0.06 * roll * m;
    j.chest.rotation.z += -0.045 * roll * m;
    j.chest.rotation.y += 0.07 * roll * m;
    j.spine.rotation.x += 0.08 * m;
    // (its arms held out off the cuirass and the pauldrons, the fists a little forward)
    j.shoulderL.rotation.z += 0.26;
    j.shoulderR.rotation.z += -0.26;
    j.elbowL.rotation.x += -0.25;
    j.elbowR.rotation.x += -0.25;
    let lifted = false, glowSlit = 1, legW = 1, awake = 1;
    if (a) {
      if (a.name === 'dormant' || a.name === 'wake') {
        // asleep on one knee; waking, its helm lifts and its slit kindles, the stone shudders, then it rises off the
        // knee and plants its feet, fists swung out as it settles
        const asleep = a.name === 'dormant';
        const w = asleep ? 1 : 1 - smooth(ramp(k, WAKE.shudder, WAKE.rise));
        kneel(j, w);
        const bowed = asleep ? 1 : 1 - smooth(ramp(k, 0, WAKE.lift));
        j.neck.rotation.x += -0.35 * (1 - bowed) * w;
        if (!asleep && k > WAKE.lift && k < WAKE.shudder + 0.08) {
          const s = Math.sin((k - WAKE.lift) * 140) * 0.022 * (1 - ramp(k, WAKE.shudder - 0.04, WAKE.shudder + 0.08));
          j.chest.rotation.z += s;
          j.spine.rotation.y += s * 0.6;
        }
        const out = asleep ? 0 : ramp(k, WAKE.rise - 0.1, WAKE.rise + 0.06) * (1 - smooth(ramp(k, WAKE.rise + 0.06, WAKE.settle)));
        j.shoulderL.rotation.z += 0.45 * out;
        j.shoulderR.rotation.z += -0.45 * out;
        j.spine.rotation.x += -0.12 * out;
        j.body.position.y += -0.05 * out;
        // (kindled while it kneels, by the Deep's intro: its eyes and runes stay lit as it wakes)
        const kindled = st.kindle ?? 0;
        glowSlit = Math.max(kindled, asleep ? 0 : smooth(ramp(k, 0.05, WAKE.lift)));
        legW = asleep ? 0 : ramp(k, WAKE.rise - 0.05, WAKE.settle);
        awake = asleep ? 0 : smooth(ramp(k, WAKE.lift, WAKE.settle));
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
      } else if (a.name === 'lights') {
        // its right gauntlet raised to the roof through the warning, the helm lifted after it, brought down at the hit
        // as the first bolt falls, then lowered
        const up = ramp(k, 0, h * 0.8) * (1 - ramp(k, h, Math.min(1, h + 0.12)));
        const down = ramp(k, h, Math.min(1, h + 0.12)) * (1 - ramp(k, 0.7, 1));
        j.shoulderR.rotation.x += -2.6 * up - 0.9 * down;
        j.shoulderR.rotation.z += -0.25 * up;
        j.elbowR.rotation.x += -0.3 * up - 0.4 * down;
        j.neck.rotation.x += -0.3 * up;
        j.spine.rotation.x += -0.12 * up + 0.12 * down;
        glowSlit = 1 + 2.5 * ramp(k, 0, h);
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
      } else if (a.name === 'slash') {
        // a Sentinel's sweep: its right gauntlet drawn far back across its body and up as the arc burns in, its
        // shoulders wound against its hips, then swept out round through the arc on the hit, its weight going after it
        const hs = SENTINEL_HITS.slash, wind = smooth(ramp(k, 0, hs * 0.85)) * (1 - ramp(k, hs - 0.04, hs + 0.04));
        const out = ramp(k, hs - 0.05, hs + 0.05) * (1 - smooth(ramp(k, hs + 0.15, 1)));
        j.shoulderR.rotation.x += -1.3 * wind - 1.1 * out;
        j.shoulderR.rotation.z += 1.0 * wind - 1.15 * out;
        j.elbowR.rotation.x += -1.1 * wind - 0.1 * out;
        j.spine.rotation.y += 0.65 * wind - 0.75 * out;
        j.chest.rotation.y += 0.2 * wind - 0.25 * out;
        j.spine.rotation.x += 0.1 * wind + 0.15 * out;
        j.shoulderL.rotation.z += 0.35 * wind;
        j.body.position.y += -0.05 * (wind + out);
      } else if (a.name === 'hurl') {
        // a Sentinel's throw: bent down to tear a stone from the floor at its right foot, risen with it drawn back
        // over its shoulder, its left arm out at what it aims at, then flung over on the hit
        const hh = SENTINEL_HITS.hurl, tear = ramp(k, 0, hh * 0.3) * (1 - ramp(k, hh * 0.3, hh * 0.55));
        const back = ramp(k, hh * 0.35, hh * 0.85) * (1 - ramp(k, hh - 0.03, hh + 0.03));
        const over = ramp(k, hh - 0.05, hh + 0.04) * (1 - smooth(ramp(k, hh + 0.15, 1)));
        j.spine.rotation.x += 0.75 * tear - 0.25 * back + 0.45 * over;
        j.body.position.y += -0.12 * tear;
        j.kneeL.rotation.x += 0.5 * tear;
        j.kneeR.rotation.x += 0.6 * tear;
        j.thighL.rotation.x += -0.35 * tear;
        j.shoulderR.rotation.x += -0.6 * tear - 2.7 * back - 1.4 * over;
        j.shoulderR.rotation.z += -0.2 * back;
        j.elbowR.rotation.x += -1.4 * back - 0.1 * over;
        j.spine.rotation.y += 0.5 * back - 0.4 * over;
        j.shoulderL.rotation.x += -1.1 * back + 0.3 * over;
        j.shoulderL.rotation.z += 0.3 * back;
        if (held) held.scale.setScalar(k > hh * 0.2 && k < hh ? 1 : NO_SIZE);
      } else if (a.name === 'smite') {
        // the Guardian's smite: both fists locked together and raised high over its helm through the long warning, the
        // helm thrown back and its whole body drawn up and back, a tremor through it at the top as its carvings blaze,
        // then hammered down before it on the hit, dropped into a lunge, its fists in the floor a moment
        const up = smooth(ramp(k, 0, h * 0.7)) * (1 - ramp(k, h - 0.06, h));
        const down = ramp(k, h - 0.06, h) * (1 - smooth(ramp(k, h + 0.3, 1)));
        const quiver = ramp(k, h * 0.55, h * 0.75) * (1 - ramp(k, h - 0.06, h)) * Math.sin(k * 160) * 0.02;
        j.shoulderL.rotation.x += -3.0 * up - 1.4 * down;
        j.shoulderR.rotation.x += -3.0 * up - 1.4 * down;
        j.shoulderL.rotation.z += -0.35 * up - 0.2 * down;
        j.shoulderR.rotation.z += 0.35 * up + 0.2 * down;
        j.elbowL.rotation.x += -0.45 * up;
        j.elbowR.rotation.x += -0.45 * up;
        j.spine.rotation.x += -0.32 * up + 0.95 * down + quiver;
        j.chest.rotation.z += quiver;
        j.neck.rotation.x += -0.3 * up + 0.25 * down;
        j.body.position.y += 0.04 * up - 0.28 * down;
        j.thighL.rotation.x += -0.7 * down;
        j.kneeL.rotation.x += 0.95 * down;
        j.thighR.rotation.x += 0.25 * down;
        j.kneeR.rotation.x += 0.7 * down;
        glowSlit = 1 + 3 * ramp(k, 0, h) * (1 - ramp(k, h, Math.min(1, h + 0.3)));
      }
    }
    if (held && a?.name !== 'hurl') held.scale.setScalar(NO_SIZE);
    if (st.hit > 0) j.spine.rotation.x += -0.12 * st.hit;
    if (st.dead >= 0) {
      deathFall(j, st.dead, 1);
      legs.reset();
    } else if (legW <= 0 || lifted || !GUARDIAN_WALK.ik) legs.reset();
    else legs.update(st.dt, st.phase, st.dead, legW);
    // (the tabards and tassets kept off the thighs as they swing: after the leg IK, which turns the thighs again to
    // plant the feet; turned by the cycle's thighs before it, the knees came through them, round 18)
    const skirts = GUARDIAN_WALK.skirts, swingL = swingOf(j.thighL), swingR = swingOf(j.thighR);
    const legsNow = [{ thigh: j.thighL, knee: j.kneeL }, { thigh: j.thighR, knee: j.kneeR }];
    const fore = Math.max(0, -swingL, -swingR) * 0.85, aft = Math.max(0, swingL, swingR) * 0.85;
    const ahead = legPoints(legsNow, true, _ahead), behind = legPoints(legsNow, false, _behind);
    tabardF.position.z = TABARD_OFF.front + (skirts ? rideOut(ahead, _frontRest, FRONT_WIDE / 2, true, -0.03) : 0);
    tabardB.position.z = -TABARD_OFF.back + (skirts ? rideOut(behind, _backRest, wide * 0.525, false, 0.03) : 0);
    tabardF.rotation.x = -(skirts ? clearSwing(ahead, tabardF.position, long, FRONT_WIDE / 2, true, -0.03, fore) : 0);
    tabardB.rotation.x = skirts ? clearSwing(behind, tabardB.position, long * BACK_LONG, wide * 0.525, false, 0.03, aft) : 0;
    tassetL.rotation.x = (Math.min(0, swingL) * TASSET_FOLLOWS + Math.max(0, swingL) * TASSET_BACK) * skirts;
    tassetR.rotation.x = (Math.min(0, swingR) * TASSET_FOLLOWS + Math.max(0, swingR) * TASSET_BACK) * skirts;
    // (its lanterns swung by its stride, against its step, and a little out as it turns)
    for (const [i, hang] of lanterns.entries()) {
      hang.rotation.x = LANTERN_HANG.swing * m * Math.sin(cycle + (i ? Math.PI : 0) + 0.6);
      hang.rotation.z = (i ? -1 : 1) * 0.06 * m;
    }
    // its plates cracked off by its phases; the lantern brighter as they go, and pulsing slowly while open
    const phaseNow = st.boss?.phase ?? 0, open = (st.boss?.weak ?? 0) > 0;
    plates.forEach((p, i) => p.scale.setScalar(deepstone && phaseNow > i ? GONE : 1));
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.7);
    const blaze = a?.name === 'smite' ? 5 * traced(a) : 0;
    core.emissiveIntensity = (deepstone ? 3 + phaseNow * 2.2 : 1.5) + (open ? 4 + 2 * pulse : 0) + blaze;
    slit.emissiveIntensity = 4 * glowSlit * (1 + phaseNow * 0.25);
    // (its aura's part on the body: the carvings breathing a faint light while it's awake, slowly, under a beat in
    // four seconds; traced bright through a great attack)
    const breath = awake * (0.22 + 0.12 * Math.sin(t * 1.4));
    const gleam = 2.2 * traced(a) + breath;
    slate.emissiveIntensity = gleam;
    dark.emissiveIntensity = gleam * 0.7;
  }

  const height = deepstone ? 5.87 : 2.85;
  return { root, kit, joints: j, animate, height, dispose() { kit.dispose(); } };
}
