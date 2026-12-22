// What a house of the village is dressed with outside, whichever house it is: tiles laid one by one up a roof's slope,
// casement windows with their shutters and flower boxes, quoins, lanterns, and the few materials it all shares. Most of
// it is one near-white grain with each piece's colour in its vertices, so a tile, a shutter and a petal draw as one with
// every other of their kind: a new colour costs no draw. Built in the house's own frame (x across its face, z out of its
// door), merged with the village's still parts (`stillMerge.ts`). Small pieces cast nothing (`blocks.trim`): each part
// cast is drawn again in every view of the shadows (`chimneyStack` in village.ts).
import { Color, Geometry, Attribute, LitMaterial, Material, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { flagstone, grunge, pbrMaterialMaps, wood } from '../core/textures';
import { seeThrough } from '../core/seeThrough';
import { mulberry } from '../util';
import { boxWithUV } from './propKit';

/** The houses' own materials: `tiles` thins with the roof, `gable` goes with it, `render` (plaster, paint, leaves on a
 *  wall) stands as the walls do and `dressed` is the same on what stands free; each takes its colour from its vertices.
 *  `stone` is field stone, `stack` the same over the roof; `oak` a frame's timber; `pane` glass lit from within, a
 *  little by day too (`paneGlow`). */
export interface HouseMats {
  tiles: LitMaterial; gable: LitMaterial; render: LitMaterial; dressed: LitMaterial;
  stone: LitMaterial; stack: LitMaterial; oak: LitMaterial; pane: LitMaterial;
}

/** how bright a warm house's panes burn, by day and by night: seen at noon, under the bloom at midnight */
const PANE_GLOW = { day: 0.5, night: 1.75 };

/** The houses' materials, on maps the village has made already; `window` is the cottages' glass. */
export function houseMats(window: LitMaterial): HouseMats {
  const grain = () => new LitMaterial({ ...pbrMaterialMaps(grunge(), 1, 0.6), color: 0xffffff, vertexColors: true });
  const stone = () => {
    const m = new LitMaterial({ ...pbrMaterialMaps(flagstone(47, 5), 1, 1.5), vertexColors: true });
    m.color.setRGB(5.2, 3.7, 2.35);
    return m;
  };
  const pane = window.clone();
  pane.name = 'warmWindow';
  // (duller than the cottages': from above, the hero's own light stood in a pane over the door as a white spot)
  pane.roughness = 0.75;
  pane.metalness = 0;
  return {
    tiles: seeThrough(grain(), 'roof'), gable: seeThrough(grain(), 'gable'), render: seeThrough(grain(), 'built'),
    dressed: seeThrough(grain(), 'prop'), stone: seeThrough(stone(), 'built'), stack: seeThrough(stone(), 'roof'),
    oak: seeThrough(new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0xd6a06c, userData: { grained: true } }), 'built'),
    pane: seeThrough(pane, 'built'),
  };
}

/** The warm panes' glow at a night's share, 0 to 1. */
export const paneGlow = (night: number): number => PANE_GLOW.day + (PANE_GLOW.night - PANE_GLOW.day) * night;

/** A colour at a point of a piece (its own frame, m), or one all over. */
export type Tone = number | ((x: number, y: number, z: number, into: Color) => Color);

const toned = new Color();
/** `g` with `tone` in its vertices, its triangles apart (so every toned piece merges with every other). */
export function tinted(g: Geometry, tone: Tone): Geometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const at = flat.attributes.position, colours = new Float32Array(at.count * 3);
  if (typeof tone === 'number') toned.set(tone);
  for (let i = 0; i < at.count; i++) {
    if (typeof tone !== 'number') tone(at.getX(i), at.getY(i), at.getZ(i), toned);
    toned.toArray(colours, i * 3);
  }
  flat.setAttribute('color', new Attribute(colours, 3));
  return flat;
}

/** `tone` darker toward `low` (m, the piece's frame), by `most` of it there, whole from `high` up: earth splashed up a
 *  wall, the shade under a jetty. */
export function shaded(tone: number, low: number, high: number, most: number): Tone {
  const base = new Color(tone);
  return (_x, y, _z, into) => into.copy(base).multiplyScalar(1 - most * Math.min(1, Math.max(0, (high - y) / (high - low))));
}

/** Pieces added to one node, by its frame. */
export class Blocks {
  constructor(readonly g: Node) {}

  /** `geometry` in `material`, casting and taking shadows; toned where the material is coloured by its vertices and
   *  it has no colours of its own (`layTiles`). */
  mesh(geometry: Geometry, material: Material, tone: Tone = 0xffffff): Mesh {
    const mesh = new Mesh((material as LitMaterial).vertexColors && !geometry.attributes.color ? tinted(geometry, tone) : geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    this.g.add(mesh);
    return mesh;
  }

  /** A box of (w, h, d) standing on `y`, its middle at (x, z). */
  box(w: number, h: number, d: number, x: number, y: number, z: number, material: Material, tone?: Tone, texel = 0.7): Mesh {
    const mesh = this.mesh(boxWithUV(w, h, d, texel, material.userData.grained === true), material, tone);
    mesh.position.set(x, y + h / 2, z);
    return mesh;
  }

  /** A box casting nothing: a detail on something that casts. */
  trim(w: number, h: number, d: number, x: number, y: number, z: number, material: Material, tone?: Tone, texel?: number): Mesh {
    const mesh = this.box(w, h, d, x, y, z, material, tone, texel);
    mesh.castShadow = false;
    return mesh;
  }

  /** A node of its own at (x, y, z), turned `turn` about y: its +z out of the wall it's on. */
  at(x: number, y: number, z: number, turn = 0): Blocks {
    const node = new Node();
    node.position.set(x, y, z);
    node.rotation.y = turn;
    this.g.add(node);
    return new Blocks(node);
  }
}

/** Masonry `w` by `h` by `d` standing on `y`, its courses run on round its corners, each stone the wall's place's. */
export function masonry(b: Blocks, w: number, h: number, d: number, x: number, y: number, z: number, material: Material, tone: Tone): Mesh {
  const mesh = b.box(w, h, d, x, y, z, material, tone);
  const at = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < at.count; i++) {
    const across = Math.abs(n.getX(i)) > 0.5 ? at.getZ(i) + z + 0.37 : at.getX(i) + x;
    const up = Math.abs(n.getY(i)) > 0.5 ? at.getZ(i) + z : at.getY(i) + y + h / 2;
    uv.setXY(i, across * 0.55, up * 0.55);
  }
  return mesh;
}

// --- a tiled roof ---------------------------------------------------------------------------------------------------

/** A slope to tile: its eave's corner, the ways along the eave and up the slope (`along` x `up` out of the roof), and
 *  how long and how deep it is (m). */
export interface Slope { corner: Vec3; along: Vec3; up: Vec3; long: number; deep: number }
/** How it's tiled: a tile's width, how much of one shows under the next course, its thickness (m), its colours, and
 *  which tiles are left out (by a tile's middle: those under another roof). */
export interface Tiling { wide: number; course: number; thick: number; tones: readonly number[]; keep?: (at: Vec3) => boolean }

/** how much darker a tile is under the course over it, and its cut end */
const TUCKED = 0.55, BUTT = 0.42;

/**
 * `slope`'s tiles as one geometry: each a plate lifted at its foot, its corners cut, laid half over the two under it, a
 * little uneven in its height, lift and colour as clay is laid by hand; ten triangles each, none of the sides that no
 * view sees (the roof's slab closes what's between them).
 */
export function layTiles(slope: Slope, how: Tiling, seed: number): Geometry {
  const rng = mulberry(seed), normal = new Vec3().crossVectors(slope.along, slope.up);
  const down = new Vec3().copy(slope.up).multiplyScalar(-1).addScaledVector(normal, 0.25).normalize();
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colours: number[] = [];
  const p = new Vec3(), middle = new Vec3(), tone = new Color();
  const point = (u: number, v: number, lift: number, face: Vec3, shade: number, ou: number, ov: number): void => {
    p.copy(slope.corner).addScaledVector(slope.along, u).addScaledVector(slope.up, v).addScaledVector(normal, lift);
    positions.push(p.x, p.y, p.z);
    normals.push(face.x, face.y, face.z);
    uvs.push(u * 0.9 + ou, v * 0.9 + ov);
    colours.push(tone.r * shade, tone.g * shade, tone.b * shade);
  };
  const rows = Math.ceil(slope.deep / how.course);
  for (let row = 0; row < rows; row++) {
    const v = row * how.course, top = Math.min(slope.deep, v + how.course * 1.12);
    for (let u = row % 2 ? -how.wide / 2 : 0; u < slope.long - 0.02; u += how.wide) {
      const u0 = Math.max(0, u) + 0.006, u1 = Math.min(slope.long, u + how.wide) - 0.006;
      const drop = (rng() - 0.35) * 0.035, lift = how.thick * (0.85 + rng() * 0.55), ou = rng(), ov = rng();
      const cut = Math.min(0.06, (u1 - u0) * 0.25), shade = 0.82 + rng() * 0.3;
      tone.set(how.tones[Math.floor(rng() * how.tones.length)]);
      if (u1 - u0 < 0.05) continue;
      middle.copy(slope.corner).addScaledVector(slope.along, (u0 + u1) / 2).addScaledVector(slope.up, v + how.course / 2);
      if (how.keep && !how.keep(middle)) continue;
      const v0 = v - drop - (row ? 0 : 0.03);
      // (its outline from its foot's left round: the cut corners a little up from the foot, the top under the next course)
      const foot: [number, number][] = [[u0, v0 + cut], [u0 + cut, v0], [u1 - cut, v0], [u1, v0 + cut]];
      const head: [number, number][] = [[u1, top], [u0, top]];
      const outline = [...foot.map(([a, c]) => [a, c, lift, shade]), ...head.map(([a, c]) => [a, c, 0.004, shade * TUCKED])];
      for (let k = 1; k + 1 < outline.length; k++) {
        for (const [a, c, l, s] of [outline[0], outline[k], outline[k + 1]]) point(a, c, l, normal, s, ou, ov);
      }
      for (let k = 0; k + 1 < foot.length; k++) {
        const [a, b] = [foot[k], foot[k + 1]], s = shade * BUTT;
        for (const [c, l] of [[a, lift], [a, 0], [b, 0], [a, lift], [b, 0], [b, lift]] as [[number, number], number][]) {
          point(c[0], c[1], l, down, s, ou, ov);
        }
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  g.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  g.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return g;
}

/** A row of ridge tiles from `from` to `to` (level), each a half round over the slopes' meeting, lapped on the next. */
export function ridgeTiles(b: Blocks, from: Vec3, to: Vec3, material: Material, tones: readonly number[], seed: number): void {
  const rng = mulberry(seed), way = new Vec3().subVectors(to, from), long = way.length(), n = Math.round(long / 0.4);
  const turn = Math.atan2(way.x, way.z);
  for (let k = 0; k < n; k++) {
    const r = 0.15 + (k % 2) * 0.014;
    const cap = shapes.cylinder(r, r, long / n + 0.03, 8).rotateX(Math.PI / 2);
    const mesh = b.mesh(cap, material, tones[Math.floor(rng() * tones.length)]);
    mesh.position.copy(from).addScaledVector(way, (k + 0.5) / n);
    mesh.position.y += (rng() - 0.5) * 0.012;
    mesh.rotation.y = turn;
    mesh.castShadow = false;
  }
}

// --- windows, flowers, lanterns -------------------------------------------------------------------------------------

/** A window: its foot's middle on its wall (the wall's frame), its lights side by side and each one's size (m), its
 *  shutters' colour if it has any, and whether flowers stand under it. */
export interface Casement { x: number; y: number; lights: number; wide: number; high: number; shutters?: number; flowers?: number }

/** A window on the wall whose frame `wall` is: leaded lights between oak mullions, a head and a sill standing out. */
export function casement(wall: Blocks, M: HouseMats, w: Casement): void {
  const bar = 0.07, across = w.lights * w.wide + (w.lights - 1) * bar, b = wall.at(w.x, w.y, 0);
  for (let k = 0; k < w.lights; k++) {
    const x = (k - (w.lights - 1) / 2) * (w.wide + bar);
    const pane = new Mesh(shapes.box(w.wide, w.high, 0.04), M.pane);
    pane.position.set(x, w.high / 2, 0.022);
    pane.receiveShadow = true;
    b.g.add(pane);
    if (k) b.trim(bar, w.high, 0.09, x - (w.wide + bar) / 2, 0, 0.05, M.oak);
  }
  for (const s of [-1, 1]) b.trim(0.09, w.high + 0.04, 0.12, s * (across / 2 + 0.045), -0.02, 0.062, M.oak);
  b.trim(across + 0.28, 0.1, 0.17, 0, w.high, 0.087, M.oak);
  b.trim(across + 0.34, 0.075, 0.23, 0, -0.075, 0.117, M.oak);
  if (w.shutters !== undefined) {
    // (folded back on the wall, each two boards and two battens)
    for (const s of [-1, 1]) for (const [k, u] of [0.1, 0.285].entries()) {
      const x = s * (across / 2 + 0.1 + u);
      b.trim(0.175, w.high + 0.02, 0.045, x, -0.01, 0.0235 + k * 0.003, M.render, w.shutters);
      for (const y of [0.13, w.high - 0.2]) b.trim(0.183, 0.07, 0.03, x, y, 0.058 + k * 0.003, M.render, new Color(w.shutters).multiplyScalar(0.72).getHex());
    }
  }
  if (w.flowers !== undefined) flowerBox(b, M.render, across + 0.1, -0.3, 0.13, w.flowers);
}

const LEAVES = [0x4c6a2c, 0x5c7c34, 0x3e5a28], PETALS = [0xd8433a, 0xf0b63c, 0xf2e8da, 0xc2487e];
/** A planted box `long` m standing on `y` against a wall, its flowers drawn from `seed`: tufts and heads of a few faces. */
export function flowerBox(b: Blocks, material: Material, long: number, y: number, z: number, seed: number): void {
  const rng = mulberry(seed);
  b.trim(long, 0.18, 0.2, 0, y, z, material, 0x6e4a30);
  b.trim(long + 0.03, 0.035, 0.23, 0, y + 0.15, z, material, 0x82593a);
  planted(b, material, long / 2 - 0.08, y + 0.2, z, 0.08, Math.round(long * 9), rng);
}

/** `count` tufts, each with a flower or two over it, `half` m either side of (0, y, z) and `deep` front to back. */
export function planted(b: Blocks, material: Material, half: number, y: number, z: number, deep: number, count: number, rng: () => number): void {
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) / count * 2 - 1) * half, r = 0.07 + rng() * 0.045, dz = (rng() - 0.4) * deep;
    const tuft = b.mesh(shapes.octahedron(r).scale(1, 1.15, 1), material, shaded(LEAVES[Math.floor(rng() * 3)], -r, r, 0.45));
    tuft.position.set(x, y + 0.02, z + dz);
    tuft.rotation.set(rng(), rng() * 3, rng());
    tuft.castShadow = false;
    for (let f = 0; f < 2; f++) {
      const head = b.mesh(shapes.octahedron(0.03 + rng() * 0.014), material, PETALS[Math.floor(rng() * PETALS.length)]);
      head.position.set(x + (rng() - 0.5) * 0.12, y + 0.06 + rng() * 0.09, z + dz + 0.03 + rng() * 0.06);
      head.rotation.set(rng() * 3, rng() * 3, 0);
      head.castShadow = false;
    }
  }
}

/** A lantern hung with its glass's middle at (x, y, z), its look the street lamps' (`lantern`, `iron`: unlit, as bright
 *  as the hour sets); no light of its own: the engine draws only so many (`MAX_POINTS`). */
export function hungLantern(b: Blocks, lantern: Material, iron: Material, x: number, y: number, z: number): void {
  const bare = (g: Geometry): Geometry => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute('uv');
    return flat;
  };
  const put = (g: Geometry, m: Material, dy: number): void => {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y + dy, z);
    mesh.receiveShadow = true;
    b.g.add(mesh);
  };
  put(shapes.cylinder(0.1, 0.075, 0.22, 6, 1, true), lantern, 0);
  put(bare(shapes.cone(0.14, 0.1, 6)), iron, 0.16);
  put(bare(shapes.cylinder(0.09, 0.09, 0.025, 6)), iron, -0.12);
  put(bare(shapes.box(0.014, 0.16, 0.014)), iron, 0.27);
  for (let k = 0; k < 3; k++) put(bare(shapes.box(0.19, 0.012, 0.012).rotateY(k * Math.PI / 3)), iron, 0.105);
}
