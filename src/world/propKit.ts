// What the biomes' props and the houses' rooms build with alike, apart from world/props.ts (the biome contract,
// the portals, the skies, the shadows' bakes: what reaches the engine, the particles and the fight): the arena's
// radius, boxes with their UVs in metres, instances placed, a point light casting the still shadows. A room's
// builder loads this, and a worker may build a room (#1506): it names nothing of the page.
import { Euler, type Geometry, type InstancedMesh, Mat4, type Node, type PointLight, Quat, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

export type Updater = (dt: number, t: number) => void;

/** Linear RGB, used as-is in shaders. */
export type RGB = [number, number, number];

export const WALL_R = 28.5;   // radius of the arena's boundary (inner face)
export const GATE_W = 4.2;    // spawn gate width

const _m = new Mat4(), _q = new Quat(), _e = new Euler(), _s = new Vec3(), _p = new Vec3();

/** the point lights casting the shadows of what stands still (`staticShadow`) */
const stillShadows = new Set<PointLight>();
/** The lights casting still shadows (a room's build's, carried to the page: roomPack/carriers.ts). */
export const stillShadowsKept = (): PointLight[] => [...stillShadows];
/** Lights made to cast still shadows elsewhere (a worker's build) kept as made here. */
export function keepStillShadows(kept: readonly PointLight[]): void {
  for (const light of kept) stillShadows.add(light);
}
/** their shadow maps' size (px a face of the cube), their nearest (m), their bias and their edges' softness */
export const STILL_SHADOW = { size: 512, near: 0.3, bias: -0.004, radius: 3 };

/**
 * `light` casting the shadows of what stands in its biome (the props, the wall, the trees), drawn only when they change
 * (`drawStillShadows`): a point light lit everything round it through the props, its reflection on the crypt's marble
 * walks through a column ("shadows on ground for reflected lights still dont work"). Each biome's two warmest (the
 * braziers, the bonfires): a biome casting another count would compile every lit program again as it's shown, and
 * each light that casts is a lit shader's point light written out again (`loopPointLights` in `core/renderer.ts`).
 */
export function staticShadow(light: PointLight): void {
  light.castShadow = true;
  light.shadow.mapSize.set(STILL_SHADOW.size, STILL_SHADOW.size);
  light.shadow.camera.near = STILL_SHADOW.near;
  light.shadow.bias = STILL_SHADOW.bias;
  light.shadow.radius = STILL_SHADOW.radius;
  light.shadow.autoUpdate = false;
  // (drawn by three's own pass as it's first lit, so a lit shader finds its map; drawn again of what stands still)
  light.shadow.needsUpdate = true;
  stillShadows.add(light);
}

export function setInstance(mesh: InstancedMesh, i: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx): void {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)));
}

// Box whose UVs are scaled by world size so textures don't stretch.
// `grained`: a map's v laid along each face's longer side, as a beam's grain runs along it.
export function boxWithUV(w: number, h: number, d: number, texel = 0.5, grained = false): Geometry {
  const g = shapes.box(w, h, d);
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const sw = ax > 0.5 ? d : w, sh = ay > 0.5 ? d : h;
    const a = uv.getX(i) * sw * texel, b = uv.getY(i) * sh * texel;
    if (grained && sw > sh) uv.setXY(i, b, a);
    else uv.setXY(i, a, b);
  }
  return g;
}

/** Keep static parts in their local frame so a moving parent can still carry the whole assembly. */
export function freezeLocalTransforms(object: Node): void {
  object.updateMatrixWorld(true);
  object.traverse((part) => { part.matrixAutoUpdate = false; });
}

/** `object` and all under it standing still for good: their matrices made once, never again each frame. */
export function standStill(object: Node): void {
  freezeLocalTransforms(object);
  object.matrixWorldAutoUpdate = false;
  // (never written again: what doesn't move isn't, `engine/stage.ts`)
  object.userData.standsStill = true;
}

/** Nudge every vertex along its direction from the origin by a hash of its position, so
 * duplicated (non-indexed) corners move together and the surface stays closed. */
export function lumpy(g: Geometry, amount: number, seed: number): Geometry {
  const pos = g.attributes.position, v = new Vec3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 43758.5453;
    const n = (k - Math.floor(k)) * 2 - 1;
    v.multiplyScalar(1 + n * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** A biome's environment's colours: its sky's, and its one soft panel's. */
export interface EnvColours { sky: RGB; panel: RGB }
