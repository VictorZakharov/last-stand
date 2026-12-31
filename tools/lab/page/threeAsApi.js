// The scene API's names bound to three.js, for an A/B's other side alone: a commit from before Bulwark's API
// (VictorZakharov/last-stand#973), whose game is three's. The lab's measures import the API from `sceneApi.ts`; in
// such a tree the lab's Vite plugin resolves that module's two re-exports here and to `threeShapes.js`
// (`exportedTreePaths` in node/commits.mjs), so a measure runs on either side as it's written. Plain JavaScript,
// never typechecked: this tree has no three to check it against, and the other tree never typechecks the lab.
// Only what the measures use is bound; a name left out is undefined there, and a measure using it fails on that side.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

export * from 'three';
export * from './threeShapes.js';
export { mergeGeometries, mergeVertices };

// (the maths)
export const Vec2 = THREE.Vector2;
/** Three-component vector used for scene positions and directions. */
export const Vec3 = THREE.Vector3;
/** Four-component vector for homogeneous coordinates. */
export const Vec4 = THREE.Vector4;
/** Quaternion representation of a scene rotation. */
export const Quat = THREE.Quaternion;
/** Three-by-three matrix for transforming directions. */
export const Mat3 = THREE.Matrix3;
/** Four-by-four matrix for scene transforms. */
export const Mat4 = THREE.Matrix4;
/** Scalar math helpers from the legacy renderer. */
export const Maths = THREE.MathUtils;
/** Encode a number as a half-precision float. */
export const toHalfFloat = THREE.DataUtils.toHalfFloat;
/** Decode a half-precision float into a number. */
export const fromHalfFloat = THREE.DataUtils.fromHalfFloat;

// (the scene)
export const Node = THREE.Object3D;
/** Root scene containing the objects to render. */
export const World = THREE.Scene;
/** Camera with a constant scale at every depth. */
export const OrthoCamera = THREE.OrthographicCamera;

// (geometry)
export const Geometry = THREE.BufferGeometry;
/** Per-vertex data backed by a typed buffer. */
export const Attribute = THREE.BufferAttribute;
/** Buffer values shared by vertices of the same instance. */
export const InstancedAttribute = THREE.InstancedBufferAttribute;
/** Geometry that supplies per-instance attributes. */
export const InstancedGeometry = THREE.InstancedBufferGeometry;

/** A float attribute of `values`, `itemSize` a vertex (the API's `floats`). */
export function floats(values, itemSize) {
  return new THREE.Float32BufferAttribute(values, itemSize);
}

/** `geometry` laid out a vertex a corner (the API's `unindexed`). */
export function unindexed(geometry) {
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

/** The convex hull of `points` (the API's `convexHull`). */
export function convexHull(points) {
  return new ConvexGeometry(points);
}

/** `box` made the world's box round `node` (the API's `boundsOf`). */
export function boundsOf(node, box = new THREE.Box3(), precise = false) {
  return box.setFromObject(node, precise);
}

/** `box` grown to hold `node` (the API's `growByNode`). */
export function growByNode(box, node, precise = false) {
  return box.expandByObject(node, precise);
}

// (materials and textures)
export const LitMaterial = THREE.MeshStandardMaterial;
/** Basic mesh material unaffected by scene lighting. */
export const UnlitMaterial = THREE.MeshBasicMaterial;
/** Material with custom vertex and fragment shaders. */
export const LookMaterial = THREE.ShaderMaterial;
/** Basic material for drawing lines. */
export const LineMaterial = THREE.LineBasicMaterial;
/** Texture sampled in three dimensions. */
export const VolumeTexture = THREE.Data3DTexture;
