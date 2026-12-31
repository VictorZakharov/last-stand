// The scene API's generators and curves bound to three.js, for an A/B's other side alone (see `threeAsApi.js`): each
// generator a function making three's geometry from the same arguments in the same order, as the API's do.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** A function making three's `Kind` from the arguments it's given. */
const made = (Kind) => (...args) => new Kind(...args);

/** Build a sphere with the requested radius and subdivisions. */
export const sphere = made(THREE.SphereGeometry);
/** Build a box with independent dimensions along each axis. */
export const box = made(THREE.BoxGeometry);
/** Build a cylinder with separate top and bottom radii. */
export const cylinder = made(THREE.CylinderGeometry);
/** Build a cone with the requested base radius and height. */
export const cone = made(THREE.ConeGeometry);
/** Sweep a circular tube around a ring. */
export const torus = made(THREE.TorusGeometry);
/** Sweep a tube along a torus knot. */
export const torusKnot = made(THREE.TorusKnotGeometry);
/** Revolve a profile around the vertical axis. */
export const lathe = made(THREE.LatheGeometry);
/** Build a flat rectangular grid. */
export const plane = made(THREE.PlaneGeometry);
/** Build a filled disk or circular sector. */
export const circle = made(THREE.CircleGeometry);
/** Build a flat ring between two radii. */
export const ring = made(THREE.RingGeometry);
/** Build a cylinder capped by two hemispheres. */
export const capsule = made(THREE.CapsuleGeometry);
/** Build a solid from twenty triangular faces before subdivision. */
export const icosahedron = made(THREE.IcosahedronGeometry);
/** Build a solid from eight triangular faces before subdivision. */
export const octahedron = made(THREE.OctahedronGeometry);
/** Build a solid from twelve pentagonal faces before subdivision. */
export const dodecahedron = made(THREE.DodecahedronGeometry);
/** Build a polyhedron from indexed vertices. */
export const polyhedron = made(THREE.PolyhedronGeometry);
/** Sweep a tube along the supplied path. */
export const tube = made(THREE.TubeGeometry);
/** Give a planar outline depth. */
export const extrude = made(THREE.ExtrudeGeometry);
/** Triangulate a shape into flat geometry. */
export const flat = made(THREE.ShapeGeometry);
/** Build a box with rounded edges. */
export const roundedBox = made(RoundedBoxGeometry);

// (`Curve` and `Path` are three's own names: `threeAsApi.js` passes them on from three)
export const Outline = THREE.Shape;
/** Interpolate a smooth path through three-dimensional points. */
export const CatmullRom3 = THREE.CatmullRomCurve3;
/** Straight segment between two points in space. */
export const Line3Curve = THREE.LineCurve3;
/** Straight segment between two points in a plane. */
export const Line2Curve = THREE.LineCurve;
/** Quadratic Bézier path in three dimensions. */
export const Bezier2Curve3 = THREE.QuadraticBezierCurve3;
/** Cubic Bézier path in three dimensions. */
export const Bezier3Curve3 = THREE.CubicBezierCurve3;
/** Quadratic Bézier path in two dimensions. */
export const Bezier2Curve2 = THREE.QuadraticBezierCurve;
/** Cubic Bézier path in two dimensions. */
export const Bezier3Curve2 = THREE.CubicBezierCurve;
/** Planar elliptical arc. */
export const Ellipse = THREE.EllipseCurve;
/** Turn a contour and its holes into indexed triangles. */
export const triangulate = THREE.ShapeUtils.triangulateShape;
/** Calculate the signed area enclosed by a contour. */
export const area = THREE.ShapeUtils.area;
/** Check whether the contour winds clockwise. */
export const isClockWise = THREE.ShapeUtils.isClockWise;
