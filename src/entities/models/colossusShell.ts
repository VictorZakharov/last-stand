// Colossus Form's shell (combat/colossusState.ts, docs/agents/colossus-form.md): obsidian plates with molten seams grow
// over the warrior's own armour, from his shins up to his helm, with glowing cracks and a split visor that
// burns. Every piece rides one of his joints (`Joints`), so it moves with his pose, and grows from nothing as the
// form takes him (`ColossusShell.grow`) and falls off him at its end (`crumble`). Each piece draws alone
// (`userData.drawsAlone`): merged with his body (`models/heroAsOne.ts`) its own scale would be baked in. Built once a
// model, the first time the form takes him; its geometry is made once and shared by every build.
import { floats, Geometry, Material, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { createKit } from '../../core/materials';
import { ARMS_LAYER, WORLD_LAYER } from '../../core/layers';
import { canvasOf, readCtx2d, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import { forgeSkin } from './colossusMetal';
import { OpenBuild } from './steps';
import { gauntlet, gauntletSkin } from './colossusHands';
import type { Joints } from './rig';
import type { Model } from '../../types';

/** the runes' and the visor's glow: a molten orange, the stone's heat inside it */
export const COLOSSUS_GLOW = 0xff8c22;
const HEAT = 2.45;

type Kit = ReturnType<typeof createKit>;
type JointName = Exclude<keyof Joints, 'P' | 'chestMesh'>;

/** A closed plate described in millimetres. The skirt dips to swept points while
 * the top stays round to slide beneath the next plate. Each lip has its own bevel.
 * UVs follow the turn and the profile, including the ridges at front and back. */
type Profile = [y: number, radius: number][];
function plate(row: 0 | 1 | 2 | 3, depth: number, dip: number, profile: Profile, wings = 4): Geometry {
  const path = profile.map(([y, r]) => new Vec2(r / 1000, y / 1000));
  path.unshift(new Vec2(0, path[0].y));
  path.push(new Vec2(0, path[path.length - 1].y));
  const g = shapes.lathe(path, 40, -Math.PI / 2);
  const { position, uv } = g.attributes;
  const low = profile[0][0], height = profile[profile.length - 1][0] - low;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), angle = (u - 0.25) * Math.PI * 2;
    const t = Math.max(0, Math.min(1, (position.getY(i) * 1000 - low) / height));
    const point = (1 - Math.abs(Math.sin(angle * wings / 2))) ** 1.65;
    const keel = (1 - Math.abs(Math.sin(angle))) ** 5;
    const sweep = dip * (0.6 * point + 0.4 * keel) * (1 - t * t);
    const radius = 1 + sweep * 0.0013;
    position.setXYZ(i, position.getX(i) * radius, position.getY(i) - sweep / 1000,
      position.getZ(i) * depth * radius * (1 + 0.048 * keel));
    uv.setXY(i, u, 1 - (row + 0.974 - t * 0.94) / 4);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** All the detail on a joint in one draw per material. */
const join = (...parts: Geometry[]): Geometry => mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p));
const pair = (part: (side: number) => Geometry): Geometry => join(part(-1), part(1));

/** A cut jewel with a raised centre and a point below. */
function gem(w: number, h: number, y: number, z: number): Geometry {
  return shapes.octahedron(1, 0).scale(w, h, w * 0.42).translate(0, y, z);
}

/** A raised, folded strip following a row of stations on the armour. Each station gives the
 * centre of the fold and the offset to its edge, in millimetres. Close the underside so the
 * crest keeps its silhouette from behind. Mirror the winding with the side. */
type Station = [x: number, y: number, z: number, dx: number, dy: number, dz: number];
function fold(side: number, ...stations: Station[]): Geometry {
  const positions: number[] = [], uv: number[] = [];
  const ring = stations.map(([x, y, z, dx, dy, dz]) =>
    [[x - dx, y - dy, z - dz - 5], [x, y, z], [x + dx, y + dy, z + dz - 5], [x, y, z - 19]]);
  const face = (a: number[], b: number[], c: number[]): void => {
    for (const p of side > 0 ? [a, b, c] : [c, b, a]) {
      positions.push(side * p[0] / 1000, p[1] / 1000, p[2] / 1000);
      uv.push((p[0] + p[2]) / 210, (p[1] + p[2]) / 210);
    }
  };
  // Stations go upwards for a vertical ridge and outwards for a wing (its edge points down).
  for (let i = 1; i < ring.length; i++) for (let j = 0; j < 4; j++) {
    const prev = ring[i - 1], next = ring[i], k = (j + 1) % 4;
    face(prev[j], prev[k], next[k]);
    face(prev[j], next[k], next[j]);
  }
  const a = ring[0], b = ring[ring.length - 1];
  face(a[0], a[2], a[1]); face(a[0], a[3], a[2]);
  face(b[0], b[1], b[2]); face(b[0], b[2], b[3]);
  const result = new Geometry();
  result.setAttribute('position', floats(positions, 3));
  result.setAttribute('uv', floats(uv, 2));
  result.computeVertexNormals();
  return result;
}

/** Thin, branching seams following the facets, separate from the gold rims. */
function fissure(...points: [number, number, number][]): Geometry {
  return join(...points.slice(1).map(([x, y, z], i) => {
    const [ax, ay, az] = points[i], dx = x - ax, dy = y - ay, dz = z - az;
    const length = Math.hypot(dx, dy, dz);
    return shapes.cylinder(i === points.length - 2 ? 0.0004 : 0.002, 0.0024, (length + 2) / 1000, 5)
      .rotateX(Math.acos(dy / length)).rotateY(Math.atan2(dx, dz))
      .translate((x + ax) / 2000, (y + ay) / 2000, (z + az) / 2000);
  }));
}

/** a piece of the shell: its geometry, the material it's of, the joint it rides, where on it and in what order it
 *  grows (0, first: his shins; 1, last: his helm) */
interface PieceSpec { geo: () => Geometry; mat: 'stone' | 'iron' | 'rune'; on: JointName; at: [number, number, number]; turn?: [number, number, number]; order: number }

const once = <T>(make: () => T): (() => T) => { let v: T | undefined; return () => (v ??= make()); };

/** A cold sky reflected in the black steel and fire caught on the raised edges.
 * Keep a little of both at night. The kit still lights the metal as he moves. */
function* reflection(stops: [number, string][]) {
  const c = canvasOf(256, 128), ctx = readCtx2d(c), random = mulberry(918);
  const gradient = ctx.createLinearGradient(0, 0, c.width, 0);
  for (const [t, color] of stops) gradient.addColorStop(t, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 3600; i++) {
    if (i % 256 === 0) yield;
    ctx.fillStyle = random() > 0.28 ? '#10042326' : '#fff4dd14';
    ctx.fillRect(random() * c.width, random() * c.height, random() ** 6 * 7 + 0.5, 0.7);
  }
  return textureFromCanvas(c);
}
const gold = new OpenBuild(reflection([[0, '#3d130a'], [0.32, '#7c310b'], [0.47, '#bd5911'],
  [0.58, '#ffb041'], [0.64, '#ffdf91'], [0.72, '#ae4d0e'], [1, '#ffc666']]));
const steel = new OpenBuild(forgeSkin());
export const colossusSteel = () => steel.finish();

/** A cast or eruption mid-warm-up finishes the same painting. No half-painted texture is exposed. */
export function* prepareShell(): Generator<void, void, undefined> {
  yield* steel.ahead();
  yield* gold.ahead();
  // The first sample of each material also builds the geometry shared with a real cast.
  G.helm();
  yield;
  G.band();
  yield;
  G.visor();
  yield;
}

/** Pick the reflection on each facet once, in local space. Taper its highlight across
 * the face to bring out the raised edges even in the shadow of the helmet. */
function finished(make: () => Geometry) {
  return once(() => {
    const g = make();
    const { normal, position, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const light = 0.44 + normal.getY(i) * 0.39 - normal.getX(i) * 0.22
        + 0.105 * Math.sin(43 * y + 17 * x - 12 * z);
      uv.setXY(i, Math.max(0.01, Math.min(0.99, light)), 0.5 + 0.47 * Math.sin(14 * y - 9 * x + 8 * z));
    }
    return g;
  });
}

/** Swept basalt fins growing out of the shoulder, with one hot edge on the
 * inside of each. Their roots stay sunk into the domes as the arms swing up. */
function mantle(side: number): Geometry {
  const spur = () => {
    const g = shapes.lathe([new Vec2(0, 0), new Vec2(0.062, 0.018), new Vec2(0.079, 0.063),
      new Vec2(0.057, 0.127), new Vec2(0.031, 0.197), new Vec2(0, 0.272)], 7).toNonIndexed();
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i) / 0.272;
      position.setX(i, position.getX(i) + side * h * h * 0.05);
      position.setZ(i, position.getZ(i) * 0.86 - 0.08 * h * h);
      uv.setXY(i, 0.09 + uv.getX(i) * 0.58, 0.26 + h * 0.23);
    }
    g.computeVertexNormals();
    return g;
  };
  return join(
    spur().rotateZ(-side * 0.35).translate(side * 0.065, 0.071, -0.028),
    spur().scale(0.83, 0.85, 0.79).rotateZ(-side * 0.83).translate(side * 0.119, 0.014, -0.022),
    spur().scale(0.66, 0.62, 0.7).rotateZ(-side * 1.16).translate(side * 0.119, -0.058, -0.064));
}

/** Raised bronze ribs protect the glowing core on both faces of the cuirass. */
function cage(): Geometry {
  const rim = pair((s) => fold(s, [0, 12, 245, 0, 0, 0], [28, 87, 254, 8, 0, -4],
    [59, 135, 248, 10, 0, -7], [79, 163, 233, 5, 0, -5], [114, 182, 217, 1, 0, 0]));
  const setting = join(rim, gem(0.045, 0.082, 0.115, 0.256),
    pair(s => fold(s, [0, 32, 258, 0, 0, 0], [32, 85, 272, 6, 0, -2],
      [44, 115, 267, 6, 0, -2], [18, 168, 266, 4, 0, -2], [0, 195, 250, 0, 0, 0])));
  return join(setting, setting.clone().rotateY(Math.PI));
}

// the pieces' geometry, made once (every build shares it: `userData.shared`, which a model's dispose keeps)
const G = {
  boot: once(() => join(
    plate(3, 1.86, 5, [[-54, 79], [-42, 85], [-7, 80], [12, 68], [24, 37]]).translate(0, 0, 0.071),
    plate(1, 1.24, 19, [[-8, 74], [2, 88], [41, 86], [70, 70]]))),
  greave: once(() => join(
    plate(3, 1.09, 15, [[-368, 75], [-363, 87], [-354, 88], [-328, 80], [-282, 79], [-158, 103],
      [-136, 109], [-94, 103], [-76, 89]]),
    plate(1, 1.18, 41, [[-89, 96], [-83, 111], [-66, 115], [-31, 118], [-6, 112], [23, 92], [38, 67]]))),
  greaveRim: finished(() => join(
    pair((s) => fold(s, [0, -117, 137, 0, -1, 0], [42, -82, 132, 0, -5, 0],
      [83, -70, 101, 0, -4, 0], [110, -78, 55, 0, -1, 0])),
    fold(1, [0, -352, 103, 1, 0, 0], [0, -292, 103, 7, 0, -4],
      [0, -181, 127, 11, 0, -4], [0, -116, 134, 1, 0, 0]))),
  greaveRune: once(() => gem(0.006, 0.024, -0.059, 0.15)),
  tasset: once(() => join(
    plate(2, 1.22, 44, [[-288, 100], [-282, 116], [-265, 116], [-215, 105], [-184, 97]]),
    plate(3, 1.23, 56, [[-198, 112], [-190, 128], [-164, 124], [-110, 113], [-63, 92]]),
    plate(1, 1.24, 33, [[-131, 115], [-125, 125], [-104, 124], [-82, 115], [-60, 88]])).translate(0, 0, 0.006)),
  tassetRim: finished(() => pair((s) => fold(s, [0, -159, 169, 0, -5, 0], [43, -129, 154, 0, -7, 0],
    [78, -122, 128, 0, -5, 0], [114, -131, 76, 0, -1, 0])).translate(0, 0, 0.006)),
  belt: finished(() => join(
    pair((s) => fold(s, [0, -10, 257, 0, -1, 0], [31, 25, 246, 0, -11, 0],
      [76, 48, 224, 0, -5, 0], [146, 54, 184, 0, -1, 0])),
    pair((s) => fold(s, [0, 51, 255, 0, -2, 0], [41, 23, 240, 0, -6, 0],
      [102, 4, 215, 0, -1, 0])).rotateY(Math.PI))),
  girdle: once(() => plate(3, 0.96, 16, [[-8, 216], [2, 238], [18, 242], [51, 234], [69, 227], [80, 209]])),
  breast: once(() => join(
    plate(3, 1, 9, [[232, 157], [257, 176], [284, 173], [309, 151]]),
    plate(1, 0.88, 22, [[-173, 163], [-162, 188], [-131, 181], [-98, 189], [-55, 166]]),
    plate(3, 0.8, 36, [[-102, 185], [-95, 204], [-74, 208], [-44, 216], [-9, 205], [37, 188]]),
    plate(2, 0.82, 56, [[17, 203], [23, 228], [43, 230], [89, 216], [134, 192]]),
    plate(0, 0.88, 73, [[99, 219], [107, 251], [125, 255], [161, 259], [191, 254], [229, 233],
      [254, 193], [267, 159]], 6))),
  band: finished(() => join(
    cage(),
    // The gorget curves down into a point between the two halves of the breastplate.
    pair((s) => fold(s, [0, 201, 247, 0, -41, 0], [28, 220, 230, 0, -22, -4],
      [84, 239, 195, 0, -13, -6], [134, 240, 159, 0, -9, -7],
      [177, 222, 133, 0, -10, -5], [218, 167, 105, 0, -1, 0])),
    pair((s) => fold(s, [0, 51, 244, 0, -16, 0], [36, 85, 225, 0, -7, -2],
      [94, 110, 211, 0, -4, 0], [152, 101, 177, 0, -2, 0])),
    pair((s) => fold(s, [0, 193, 246, 0, -37, 0], [40, 218, 226, 0, -19, -5],
      [107, 232, 189, 0, -11, -6], [155, 229, 154, 0, -9, -4],
      [216, 156, 115, 0, -1, 0])).rotateY(Math.PI),
    pair((s) => fold(s, [0, 57, 245, 0, -15, 0], [49, 97, 223, 0, -7, 0],
      [115, 113, 201, 0, -4, 0], [167, 94, 163, 0, -1, 0])).rotateY(Math.PI))),
  heart: once(() => join(
    gem(0.018, 0.045, 0.115, 0.274),
    gem(0.018, 0.045, 0.115, -0.274),
    fissure([0, 163, 249], [0, 200, 250], [27, 222, 232], [82, 240, 197]),
    fissure([0, 156, -249], [0, 194, -249], [40, 218, -228], [107, 232, -191]))),
  pauldronL: once((): Geometry => join(G.pauldron(), mantle(1))),
  pauldronR: once((): Geometry => join(G.pauldron(), mantle(-1))),
  pauldron: once(() => join(
    plate(3, 1.05, 18, [[-273, 62], [-266, 87], [-236, 88], [-197, 94], [-132, 96], [-118, 79]], 6),
    plate(3, 1.05, 49, [[-146, 102], [-139, 128], [-112, 139], [-91, 136], [-50, 123], [-32, 110]], 6),
    plate(1, 1.04, 63, [[-48, 132], [-41, 168], [-17, 164], [24, 143], [42, 125]], 6),
    plate(2, 1, 61, [[19, 163], [25, 191], [44, 188], [75, 174], [104, 146], [130, 110],
      [149, 66], [155, 28], [156, 5]], 4))),
  pauldronRim: finished(() => join(
    // One raised swoop over each shoulder, leaving the planes below clear.
    pair((s) => fold(-1, [0, 169, 0, 2, 0, 0], [0, 155, 47, 26, -7, 0],
      [0, 127, 104, 24, -11, 0], [0, 79, 160, 13, -10, 0],
      [0, 23, 192, 1, 0, 0]).rotateY(s * Math.PI / 2)),
    pair((s) => fold(s, [0, 18, 209, 0, -32, 0], [27, 45, 191, 0, -16, -5],
      [73, 70, 167, 0, -12, -6], [128, 75, 129, 0, -11, -5],
      [178, 48, 69, 0, -8, -4], [206, -26, 8, 0, -1, 0])),
    pair((s) => fold(s, [0, 18, 209, 0, -32, 0], [27, 45, 191, 0, -16, -5],
      [73, 70, 167, 0, -12, -6], [128, 75, 129, 0, -11, -5],
      [178, 48, 69, 0, -8, -4], [206, -26, 8, 0, -1, 0])).rotateY(Math.PI))),
  pauldronHeat: once(() => join(
    fissure([-72, 69, 169], [-27, 46, 192], [0, 18, 211], [0, -11, 206]),
    fissure([72, 69, -169], [27, 46, -192], [0, 18, -211], [0, -11, -206]))),
  bracer: once(() => join(
    plate(3, 1, 15, [[-242, 66], [-238, 82], [-220, 85], [-192, 81], [-141, 92], [-71, 102], [-25, 90]]),
    plate(1, 1, 46, [[-88, 96], [-82, 116], [-63, 114], [-36, 99], [-24, 87]]))),
  bracerRim: finished(() => pair((s) => fold(1, [0, -225, 94, 1, 0, 0], [0, -179, 96, 8, 0, 0],
    [0, -130, 107, 14, 0, 0], [0, -90, 126, 1, 0, 0]).rotateY(s * Math.PI / 2))),
  bracerRune: once(() => pair((s) => fissure([0, -194, 96], [0, -159, 102], [8, -142, 106],
    [0, -130, 110], [0, -105, 121]).rotateY(s * Math.PI / 2))),
  helm: once(() => join(
    plate(3, 1.13, 13, [[-38, 103], [-25, 132], [4, 148], [47, 144], [85, 142], [110, 149],
      [159, 146], [188, 139], [230, 109], [256, 65], [262, 17]]),
    plate(1, 1.09, 27, [[137, 147], [144, 160], [169, 151], [209, 133], [246, 96], [262, 58], [267, 11]]))),
  crest: finished(() => join(
    // A spear-shaped brow, pinched in below its crown. The cheek guards sweep
    // underneath the sockets and flare over the two lames at the jaw.
    fold(1, [0, 108, 209, 1, 0, 0], [0, 143, 204, 52, 5, -2],
      [0, 160, 198, 76, 0, -3], [0, 181, 190, 58, 0, -2], [0, 218, 167, 42, 0, 0],
      [0, 247, 145, 46, 0, 0], [0, 278, 122, 64, 0, 0], [0, 359, 73, 1, 0, 0]),
    pair((s) => fold(s, [39, -58, 196, 1, 0, 0], [33, -30, 199, 25, 13, -10],
      [30, 6, 197, 20, 2, -8], [31, 53, 199, 21, 2, -8], [32, 91, 198, 23, -10, -8])),
    pair((s) => fold(s, [15, 139, 201, 0, -9, 0], [58, 154, 184, 0, -17, 0],
      [96, 163, 157, 0, -18, 0], [123, 167, 129, 0, -27, 0],
      [145, 141, 106, 0, -15, 0], [164, 104, 81, 0, -12, 0], [184, 64, 55, 0, -1, 0])),
    pair((s) => fold(s, [52, 35, 185, 0, -2, 0], [66, 67, 178, 0, -17, 0],
      [92, 79, 163, 0, -13, 0], [119, 82, 138, 0, -20, 0], [143, 54, 101, 0, -15, 0],
      [166, 4, 68, 0, -1, 0])),
    pair((s) => fold(s, [50, -33, 181, 0, -1, 0], [79, -4, 163, 0, -6, 0],
      [115, 13, 137, 0, -8, 0], [142, -3, 103, 0, -5, 0], [157, -28, 74, 0, -1, 0])),
    fold(1, [0, 8, 179, 1, 0, 0], [0, 124, 189, 17, 0, -3],
      [0, 211, 153, 31, 0, -4], [0, 262, 71, 22, 0, -4], [0, 297, 6, 8, 0, 0],
      [0, 359, -73, 1, 0, 0]).rotateY(Math.PI),
    pair((s) => fold(s, [0, 71, 182, 0, -16, 0], [63, 110, 169, 0, -9, 0],
      [106, 135, 136, 0, -9, 0], [151, 133, 75, 0, -1, 0])).rotateY(Math.PI))),
  visor: once(() => join(
    pair((s) => fold(s, [24, 105, 187, 0, -1, 0], [49, 110, 180, 0, -7, 0],
      [67, 114, 175, 0, -10, 0], [86, 117, 164, 0, -6, 0], [105, 119, 150, 0, -1, 0])),
    pair((s) => fissure([s * 10, -25, 196], [s * 10, 29, 198], [s * 9, 99, 202], [s * 49, 83, 191])),
    pair((s) => fissure([0, 112, 210], [s * 43, 145, 201], [s * 82, 148, 168], [s * 122, 139, 129])),
    pair((s) => fissure([0, 251, 145], [s * 62, 278, 119], [0, 358, 76])),
    fissure([0, 112, 210], [0, 162, 200], [0, 218, 170], [0, 247, 147], [0, 278, 123], [0, 358, 76]))),
};

const SPECS: readonly PieceSpec[] = [
  { geo: G.boot, mat: 'stone', on: 'ankleL', at: [0, 0, 0], order: 0 },
  { geo: G.boot, mat: 'stone', on: 'ankleR', at: [0, 0, 0], order: 0 },
  { geo: G.greave, mat: 'stone', on: 'kneeL', at: [0, 0, 0], order: 0 },
  { geo: G.greave, mat: 'stone', on: 'kneeR', at: [0, 0, 0], order: 0 },
  { geo: G.greaveRim, mat: 'iron', on: 'kneeL', at: [0, 0, 0], order: 0.05 },
  { geo: G.greaveRune, mat: 'rune', on: 'kneeL', at: [0, 0, 0], order: 0.1 },
  { geo: G.greaveRim, mat: 'iron', on: 'kneeR', at: [0, 0, 0], order: 0.05 },
  { geo: G.greaveRune, mat: 'rune', on: 'kneeR', at: [0, 0, 0], order: 0.1 },
  { geo: G.tasset, mat: 'stone', on: 'thighL', at: [0.02, 0, 0], order: 0.2 },
  { geo: G.tasset, mat: 'stone', on: 'thighR', at: [-0.02, 0, 0], order: 0.2 },
  { geo: G.tassetRim, mat: 'iron', on: 'thighL', at: [0.02, 0, 0], order: 0.22 },
  { geo: G.tassetRim, mat: 'iron', on: 'thighR', at: [-0.02, 0, 0], order: 0.22 },
  { geo: G.belt, mat: 'iron', on: 'hips', at: [0, 0.04, 0], order: 0.3 },
  { geo: G.girdle, mat: 'stone', on: 'hips', at: [0, 0.04, 0], order: 0.3 },
  { geo: G.breast, mat: 'stone', on: 'chest', at: [0, 0, 0], order: 0.45 },
  { geo: G.band, mat: 'iron', on: 'chest', at: [0, 0, 0], order: 0.5 },
  { geo: G.heart, mat: 'rune', on: 'chest', at: [0, 0, 0], order: 0.55 },
  { geo: G.pauldronL, mat: 'stone', on: 'shoulderL', at: [0.02, 0, 0], order: 0.6 },
  { geo: G.pauldronR, mat: 'stone', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.6 },
  { geo: G.pauldronRim, mat: 'iron', on: 'shoulderL', at: [0.02, 0, 0], order: 0.65 },
  { geo: G.pauldronRim, mat: 'iron', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.65 },
  { geo: G.pauldronHeat, mat: 'rune', on: 'shoulderL', at: [0.02, 0, 0], order: 0.68 },
  { geo: G.pauldronHeat, mat: 'rune', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.68 },
  { geo: G.bracer, mat: 'stone', on: 'elbowL', at: [0, 0, 0], order: 0.7 },
  { geo: G.bracer, mat: 'stone', on: 'elbowR', at: [0, 0, 0], order: 0.7 },
  { geo: G.bracerRim, mat: 'iron', on: 'elbowL', at: [0, 0, 0], order: 0.72 },
  { geo: G.bracerRune, mat: 'rune', on: 'elbowL', at: [0, 0, 0], order: 0.75 },
  { geo: G.bracerRim, mat: 'iron', on: 'elbowR', at: [0, 0, 0], order: 0.72 },
  { geo: G.bracerRune, mat: 'rune', on: 'elbowR', at: [0, 0, 0], order: 0.75 },
  { geo: G.helm, mat: 'stone', on: 'head', at: [0, 0, 0], order: 0.85 },
  { geo: G.crest, mat: 'iron', on: 'head', at: [0, 0, 0], order: 0.9 },
  { geo: G.visor, mat: 'rune', on: 'head', at: [0, 0, 0], order: 1 },
];

/** the shell's three materials, of a kit (the hero's own, so it dissolves and flashes with him) */
function shellMaterials(kit: Kit): Record<PieceSpec['mat'], Material> {
  return {
    stone: kit.std({ color: 0x3a3139, emissive: 0xffffff, emissiveMap: colossusSteel(), emissiveIntensity: 2.4, metalness: 0.58, roughness: 0.36 }),
    iron: kit.std({ color: 0xc57136, emissive: 0xffffff, emissiveMap: gold.finish(), emissiveIntensity: 0.48, metalness: 0.65, roughness: 0.38 }),
    // (not dimmed near the camera: through the eyes his bracers' runes are in view, as a hero's glows are kept)
    rune: kit.glow(COLOSSUS_GLOW, HEAT, false),
  };
}

interface Piece { mesh: Mesh; spec: PieceSpec; off: Vec3; spin: Vec3 }

/** The shell on one hero's model. */
export class ColossusShell {
  private readonly pieces: Piece[] = [];
  private readonly rune: Material & { emissiveIntensity?: number };
  private readonly basalt: Material & { emissiveIntensity?: number };
  private readonly fists: Mesh[] = [];
  private readonly molten: ReturnType<Kit['std']>;

  constructor(model: Model, kit: Kit = model.kit) {
    const j = model.joints;
    const mats = shellMaterials(kit);
    this.rune = mats.rune as Material & { emissiveIntensity?: number };
    this.basalt = mats.stone;
    this.molten = kit.std({ color: 0x211426, emissive: 0xffffff, emissiveMap: gauntletSkin(),
      emissiveIntensity: 2, roughness: 0.39, metalness: 0.48 });
    if (model.hands) for (const h of [model.hands.L, model.hands.R]) this.fists.push(gauntlet(h, this.molten));
    const rnd = mulberry(91);
    for (const spec of SPECS) {
      const mesh = new Mesh(spec.geo(), mats[spec.mat]);
      mesh.position.set(...spec.at);
      mesh.userData.drawsAlone = true;
      mesh.userData.shared = true;
      mesh.castShadow = spec.mat !== 'rune';
      mesh.visible = false;
      mesh.name = `colossus ${spec.on}`;
      (j ? j[spec.on] : model.root).add(mesh);
      // (where it falls as it crumbles: out from his middle and down, turning)
      const side = spec.on.endsWith('L') ? 1 : spec.on.endsWith('R') ? -1 : rnd() - 0.5;
      this.pieces.push({ mesh, spec, off: new Vec3(side * (0.1 + rnd() * 0.12), -0.25 - rnd() * 0.2, 0.05 + rnd() * 0.1), spin: new Vec3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5) });
    }
  }

  /** Meshes of the shell, for a warm-up: one of each material on a kit of their own. */
  static samples(): Node[] {
    const kit = createKit();
    const mats = shellMaterials(kit);
    return (['stone', 'iron', 'rune'] as const).map((m) => new Mesh(m === 'stone' ? G.helm() : m === 'iron' ? G.band() : G.visor(), mats[m]));
  }

  /** Grown `k` of the way (0..1): each piece from nothing to its size in its turn, shins first, helm last, overshooting
   *  a little as it sets. `glow`: the runes' light now (1, full). `helm`: whether to show the whole suit (only arms
   *  through his own eyes). */
  grow(k: number, glow: number, helm: boolean, charge: number): void {
    for (const p of this.pieces) {
      const own = Math.min(1, Math.max(0, (k - p.spec.order * 0.55) / 0.45));
      const s = own <= 0 ? 0 : own < 1 ? settle(own) : 1;
      this.place(p, s, (1 - own) ** 2 * 0.85, helm);
    }
    this.rune.emissiveIntensity = HEAT * (glow + charge);
    this.basalt.emissiveIntensity = 1.45 + 1.1 * glow + 2.6 * charge;
    // A form cast after entering first person was not in viewArms' cached arm list.
    for (const mesh of this.fists) {
      mesh.visible = k > 0.44;
      mesh.layers.set(helm ? WORLD_LAYER : ARMS_LAYER);
    }
    this.molten.emissiveIntensity = (0.88 + 0.94 * glow + 1.15 * charge) * Math.min(1, Math.max(0, (k - 0.44) * 3));
  }

  /** Falling off him `k` of the way (0..1): each piece drops out and down from where it rode, turning, and shrinks to
   *  nothing, the helm first and the greaves last (the reverse of its growth). */
  crumble(k: number, helm: boolean): void {
    for (const mesh of this.fists) mesh.visible = k < 0.3;
    this.molten.emissiveIntensity = 2 * Math.max(0, 1 - k / 0.3);
    for (const p of this.pieces) {
      const own = Math.min(1, Math.max(0, (k - (1 - p.spec.order) * 0.4) / 0.6));
      this.place(p, 1 - own * own, own, helm);
    }
    if (this.rune.emissiveIntensity !== undefined) this.rune.emissiveIntensity = HEAT * Math.max(0, 1 - k * 2);
  }

  /** Every piece's world position now that is shown (where the dust of its crumbling rises), into `out`. */
  shownAt(out: Vec3[]): Vec3[] {
    out.length = 0;
    for (const p of this.pieces) if (p.mesh.visible && p.spec.mat === 'stone') out.push(p.mesh.getWorldPosition(new Vec3()));
    return out;
  }

  /** Gone: every piece hidden and back where it rides. */
  hide(): void {
    for (const mesh of this.fists) mesh.visible = false;
    for (const p of this.pieces) this.place(p, 0, 0, false);
  }

  dispose(): void {
    for (const mesh of this.fists) mesh.removeFromParent();
    this.fists.length = 0;
    for (const p of this.pieces) p.mesh.removeFromParent();
    this.pieces.length = 0;
  }

  private place(p: Piece, s: number, fall: number, helm: boolean): void {
    // In the arms view the scaled collar and shoulder tips cross the lens.
    const shown = s > 0.001 && (helm || p.spec.on === 'elbowL' || p.spec.on === 'elbowR');
    p.mesh.visible = shown;
    if (!shown) return;
    if (p.spec.on === 'elbowL' || p.spec.on === 'elbowR') p.mesh.layers.set(helm ? WORLD_LAYER : ARMS_LAYER);
    p.mesh.scale.setScalar(s);
    p.mesh.position.set(p.spec.at[0] + p.off.x * fall, p.spec.at[1] + p.off.y * fall * fall, p.spec.at[2] + p.off.z * fall);
    p.mesh.rotation.set(p.spin.x * fall * 2, p.spin.y * fall * 2, p.spin.z * fall * 2);
  }
}

/** an ease that overshoots by a few per cent and settles (a slab slammed into place) */
function settle(t: number): number {
  const c = 1.6;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}
