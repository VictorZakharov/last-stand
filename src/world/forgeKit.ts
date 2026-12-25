// What the blacksmith's forge is put together from (world/forge.ts, world/forgeTools.ts): hewn blocks and beams with
// worn edges, turned and lofted pieces, all laid into a few batches, one a material, each piece's colour in its
// vertices. So a stone, a slate or a tool of another colour costs no draw, and the whole place is a handful.
import {
  Color, DoubleSide, Euler, floats, Geometry, LitMaterial, Mat4, Mesh, type Material, Quat, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { granite, hammered, pbrMaterialMaps, wood } from '../core/textures';
import { mulberry } from '../util';

/** The forge's looks, each a batch's: its walls' and hearth's stone, its roof's (thinned as a roof is), what stands
 *  free; its frame's wood, its roof's, what stands free; its metal; its hides. */
export interface ForgeMats {
  stone: Material; stoneRoof: Material; stoneFree: Material;
  wood: Material; woodRoof: Material; woodFree: Material;
  metal: Material; blade: Material; hide: Material;
}

/** The forge's materials, made once with it: the village's own maps (nothing painted afresh), white, each piece's
 *  colour its vertices'. */
export function forgeMats(): ForgeMats {
  const stone = () => new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1.1), roughnessMap: null, vertexColors: true, roughness: 0.94 });
  const grain = () => new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), vertexColors: true });
  return {
    stone: seeThrough(stone(), 'built'), stoneRoof: seeThrough(stone(), 'roof'), stoneFree: seeThrough(stone(), 'prop'),
    wood: seeThrough(grain(), 'built'), woodRoof: seeThrough(grain(), 'roof'), woodFree: seeThrough(grain(), 'prop'),
    // (iron as the hammer left it; the finished swords' steel is smooth)
    metal: seeThrough(new LitMaterial({ name: 'forgeMetal', vertexColors: true, metalness: 0.55, roughness: 0.62, normalMap: pbrMaterialMaps(hammered(), 5).normalMap, normalScale: new Vec2(0.22, 0.22) }), 'prop'),
    blade: seeThrough(new LitMaterial({ name: 'forgeBlades', vertexColors: true, metalness: 0.55, roughness: 0.42 }), 'prop'),
    hide: seeThrough(new LitMaterial({ name: 'forgeHide', vertexColors: true, roughness: 0.78, side: DoubleSide }), 'prop'),
  };
}

/** which way a piece's grain runs (its own axes): along a beam, up a board */
export type Grain = 'x' | 'y' | 'z';
/** how a block is hewn: its edges' width (m), how far its corners wander (m), its top's size as a share of its foot's
 *  (across, deep), its turn (rad), its colour, and its grain's way for wood */
export interface Hewn {
  edge?: number; rough?: number; top?: readonly [number, number]; turn?: readonly [number, number, number];
  tint: number; grain?: Grain;
}
/** a colour told by where a point is (the batch's frame): soot over a hearth's mouth, moss low on a wall */
export type Shade = (x: number, y: number, z: number, colour: Color) => void;

const _m = new Mat4(), _p = new Vec3(), _n = new Vec3(), _q = new Quat(), _e = new Euler(), _one = new Vec3(1, 1, 1);
const _c = new Color();
const SIGNS = [-1, 1] as const;

/** Pieces of one material laid into one geometry, in the forge's frame or a part's own. */
export class Batch {
  private readonly at: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colours: number[] = [];
  private readonly index: number[] = [];
  private readonly rng: () => number;
  private readonly frames: Mat4[] = [new Mat4()];

  /** A batch whose pictures lie `texel` tiles a metre, its wander drawn from `seed`, each point's colour passed
   *  through `shade`. */
  constructor(private readonly texel: number, seed: number, private readonly shade?: Shade) {
    this.rng = mulberry(seed);
  }

  /** how many triangles it holds */
  get triangles(): number { return this.index.length / 3; }

  /** What `lay` lays, laid in a frame of its own at (x, y, z), turned. */
  within(x: number, y: number, z: number, turn: readonly [number, number, number], lay: () => void): void {
    const frame = new Mat4().compose(new Vec3(x, y, z), new Quat().setFromEuler(new Euler(...turn)), _one);
    this.frames.push(frame.premultiply(this.frames[this.frames.length - 1]));
    lay();
    this.frames.pop();
  }

  /** a point in, its normal and picture's place, its colour `tint`'s through the shade */
  private point(p: Vec3, n: Vec3, u: number, v: number, tint: Color): void {
    const frame = this.frames[this.frames.length - 1];
    p.applyMatrix4(frame);
    n.transformDirection(frame);
    this.at.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uvs.push(u, v);
    _c.copy(tint);
    this.shade?.(p.x, p.y, p.z, _c);
    this.colours.push(_c.r, _c.g, _c.b);
  }

  /** A block (w, h, d) whose middle is (x, y, z): its faces a hair in from its corners, its edges worn round (44
   *  triangles, its shading rolling over them). */
  hewn(w: number, h: number, d: number, x: number, y: number, z: number, how: Hewn): void {
    const { edge = 0.012, rough = 0, top = [1, 1], turn, grain } = how, { rng } = this;
    const c = Math.min(edge, w * 0.45, h * 0.45, d * 0.45), base = this.at.length / 3;
    const tint = new Color(how.tint), u0 = rng() * 7, v0 = rng() * 7;
    _q.setFromEuler(_e.set(...(turn ?? [0, 0, 0])));
    _m.compose(new Vec3(x, y, z), _q, _one);
    // each corner thrice, a point for each face it's on, pushed a wander of its own
    for (let k = 0; k < 8; k++) {
      const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1, sz = k & 4 ? 1 : -1;
      const jx = (rng() - 0.5) * 2 * rough, jy = (rng() - 0.5) * 2 * rough, jz = (rng() - 0.5) * 2 * rough;
      const tx = sy > 0 ? top[0] : 1, tz = sy > 0 ? top[1] : 1;
      for (let axis = 0; axis < 3; axis++) {
        _p.set(sx * (w / 2 * tx - (axis === 0 ? 0 : c)) + jx, sy * (h / 2 - (axis === 1 ? 0 : c)) + jy, sz * (d / 2 * tz - (axis === 2 ? 0 : c)) + jz);
        _n.set(axis === 0 ? sx : 0, axis === 1 ? sy : 0, axis === 2 ? sz : 0);
        // (the picture laid flat on each face, a grained one's v along its grain)
        const [a, b] = axis === 0 ? [_p.z, _p.y] : axis === 1 ? [_p.x, _p.z] : [_p.x, _p.y];
        const across = grain === 'x' ? (axis !== 0) : grain === 'z' ? axis === 0 : false;
        const [u, v] = across ? [b, a] : [a, b];
        _p.applyMatrix4(_m);
        _n.applyQuaternion(_q);
        this.point(_p, _n, u * this.texel + u0, v * this.texel + v0, tint);
      }
    }
    const id = (sx: number, sy: number, sz: number, axis: number): number =>
      base + ((sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0)) * 3 + axis;
    const tri = (a: number, b: number, e: number, out: boolean): void => { this.index.push(a, out ? b : e, out ? e : b); };
    const quad = (a: number, b: number, e: number, f: number, out: boolean): void => { tri(a, b, e, out); tri(a, e, f, out); };
    for (const s of SIGNS) {
      quad(id(s, -1, 1, 0), id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), s > 0);
      quad(id(-1, s, 1, 1), id(1, s, 1, 1), id(1, s, -1, 1), id(-1, s, -1, 1), s > 0);
      quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2), s > 0);
      for (const t of SIGNS) {
        // the worn edges, along z, y and x
        quad(id(s, t, -1, 0), id(s, t, 1, 0), id(s, t, 1, 1), id(s, t, -1, 1), s * t < 0);
        quad(id(s, -1, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, -1, t, 2), s * t > 0);
        quad(id(-1, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(-1, s, t, 2), s * t < 0);
        for (const r of SIGNS) tri(id(s, t, r, 0), id(s, t, r, 1), id(s, t, r, 2), s * t * r > 0);
      }
    }
  }

  /** A block standing on `y0`. */
  stand(w: number, h: number, d: number, x: number, y0: number, z: number, how: Hewn): void {
    this.hewn(w, h, d, x, y0 + h / 2, z, how);
  }

  /** A beam (`wide` by `high`) from `a` to `b`, its grain along it. */
  beam(a: readonly [number, number, number], b: readonly [number, number, number], wide: number, high: number, how: Omit<Hewn, 'turn' | 'grain'>): void {
    const from = new Vec3(...a), to = new Vec3(...b), run = to.clone().sub(from), long = run.length();
    const flat = Math.hypot(run.x, run.z);
    this.within((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2,
      [0, 0, 0], () => {
        const turn = new Euler().setFromQuaternion(new Quat().setFromEuler(new Euler(0, flat > 1e-4 ? -Math.atan2(run.z, run.x) : 0, 0))
          .multiply(new Quat().setFromEuler(new Euler(0, 0, Math.atan2(run.y, flat)))));
        this.hewn(long, high, wide, 0, 0, 0, { ...how, turn: [turn.x, turn.y, turn.z], grain: 'x' });
      });
  }

  /** Any geometry laid at (x, y, z), turned and scaled, in one colour. */
  put(g: Geometry, x: number, y: number, z: number, tint: number, turn: readonly [number, number, number] = [0, 0, 0],
    scale: readonly [number, number, number] = [1, 1, 1]): void {
    const at = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, base = this.at.length / 3;
    const colour = new Color(tint);
    _q.setFromEuler(_e.set(...turn));
    _m.compose(new Vec3(x, y, z), _q, new Vec3(...scale));
    for (let i = 0; i < at.count; i++) {
      _p.set(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(_m);
      _n.set(n.getX(i) / scale[0], n.getY(i) / scale[1], n.getZ(i) / scale[2]).normalize().applyQuaternion(_q);
      this.point(_p, _n, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, colour);
    }
    const count = g.index ? g.index.count : at.count;
    for (let i = 0; i < count; i++) this.index.push(base + (g.index ? g.index.getX(i) : i));
  }

  /** A skin drawn over `rows` of points (each row the same count, a ring's last its first again), its faces out where
   *  each row runs round the way the right hand's fingers curl about the rows' direction. */
  drape(rows: readonly (readonly (readonly [number, number, number])[])[], tint: number): void {
    const n = rows[0].length, g = new Geometry(), index: number[] = [];
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
    g.setAttribute('position', floats(rows.flat(2), 3));
    g.setAttribute('uv', floats(rows.flatMap((row) => row.flatMap(([x, y, z]) => [(x + z) * this.texel, y * this.texel])), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    this.put(g, 0, 0, 0, tint);
  }

  /** A row of domed nails or bolt heads, `r` round, standing off toward `out`. */
  studs(at: readonly (readonly [number, number, number])[], out: readonly [number, number, number], r: number, tint: number): void {
    const flat = (k: number): number => (Math.abs(out[k]) > 0.5 ? 0.5 : 1);
    const g = shapes.sphere(r, 6, 4);
    for (const [x, y, z] of at) this.put(g, x, y, z, tint, [0, 0, 0], [flat(0), flat(1), flat(2)]);
  }

  /** A piece turned on a lathe from `profile` (radius, height), standing at (x, y, z). */
  turned(profile: readonly (readonly [number, number])[], x: number, y: number, z: number, tint: number, around = 12,
    turn: readonly [number, number, number] = [0, 0, 0], scale: readonly [number, number, number] = [1, 1, 1]): void {
    this.put(shapes.lathe(profile.map(([r, h]) => new Vec2(r, h)), around), x, y, z, tint, turn, scale);
  }

  /** A rod of radius `r` (`r1` at its far end) from `a` to `b`. */
  rod(a: readonly [number, number, number], b: readonly [number, number, number], r: number, tint: number, r1 = r, around = 7): void {
    const from = new Vec3(...a), to = new Vec3(...b), run = to.clone().sub(from), long = run.length();
    _q.setFromUnitVectors(new Vec3(0, 1, 0), run.normalize());
    const e = new Euler().setFromQuaternion(_q);
    this.put(shapes.cylinder(r1, r, long, around), (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2, tint, [e.x, e.y, e.z]);
  }

  /** All that's laid, as one geometry. */
  geometry(): Geometry {
    const g = new Geometry();
    g.setAttribute('position', floats(this.at, 3));
    g.setAttribute('normal', floats(this.normals, 3));
    g.setAttribute('uv', floats(this.uvs, 2));
    g.setAttribute('color', floats(this.colours, 3));
    g.setIndex(this.index);
    return g;
  }

  /** All that's laid, as one mesh of `material`, casting unless told not to. */
  mesh(material: Material, name: string, casts = true): Mesh {
    const mesh = new Mesh(this.geometry(), material);
    mesh.name = name;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** A colour of `tints`, a little lighter or darker by the draw. */
export function drawn(rng: () => number, tints: readonly number[], spread = 0.12): number {
  const c = _c.setHex(tints[Math.floor(rng() * tints.length)]).multiplyScalar(1 + (rng() - 0.5) * 2 * spread);
  return c.getHex();
}
