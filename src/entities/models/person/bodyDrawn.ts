// A dressed body (dressed.ts) as it's drawn: each part's geometry and picture, one for everyone in it, in the module's own
// look, and its levels for the engine's pool of clustered meshes as they come (bodyLevels.ts).
import {
  Attribute, DataTexture, FrontSide, Geometry, LookMaterial, Mat4, SkinnedMesh, SRGBColorSpace,
} from '../../../engine/api/index.ts';
import { rustLook, type RustShader } from '../../../engine/custom';
import { G } from '../../../state';
import { poolGeometry } from '../heroClusters';
import type { PartLevels } from './bodyLevels';
import { SEEN, type DressedBody } from './dressed';
import { withLevels, type GrownBodyPart } from './growing';

SEEN.from = () => G.camera.position;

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

/** `part`'s levels on its geometry: the engine's pool draws it by them, and its shadow is cast by the coarse one. */
const levelled = new WeakSet<Geometry>();
export function level(geometry: Geometry, { clusters, shadow }: PartLevels): void {
  if (levelled.has(geometry)) return;
  levelled.add(geometry);
  const casts = new Geometry();
  Object.assign(casts.attributes, geometry.attributes);
  casts.setIndex(new Attribute(shadow, 1));
  casts.userData.shared = true;
  geometry.userData.caster = casts;
  poolGeometry(geometry, clusters);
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

/** `parts` in what they're drawn with, on `body`'s skeleton. */
export function drawnOn(body: DressedBody, parts: readonly GrownBodyPart[], shaderOf: (kind: number) => RustShader, who: string): SkinnedMesh[] {
  return parts.map((part) => {
    const mesh = new SkinnedMesh(shapeOf(part), materialOf(part, shaderOf(part.kind)));
    mesh.name = `${who} dressed ${part.kind}`;
    mesh.bind(body.skeleton, new Mat4());
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    withLevels(part, (levels) => {
      level(shapeOf(part), levels);
      mesh.redraw();
    });
    return mesh;
  });
}
