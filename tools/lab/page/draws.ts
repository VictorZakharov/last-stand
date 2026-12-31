// `lab draws`: one frame's draw calls, by what drew them (tools/lab). The crowd of foes `crowd` times stands before the
// hero in the biome and view the set-up asks for, and one frame is drawn with each of the renderer's draw calls
// recorded: the pass it was in (the scene's, the shadow map's, the frame's post and overlays), the geometry and the
// material it drew. Its lists: the geometries drawn most often (one drawn many times a frame, a fern or a rock, is
// one an instanced mesh would draw once), the geometries that drew the most triangles (what the GPU's vertices cost),
// and the scene's draws by their material's look (draws of one look, a merge of what doesn't move would make one).
// And the triangles drawn for nothing: an instanced mesh's instances outside the view of the pass that drew them (the
// camera's, or the shadow map's box), as three.js culls an instanced mesh only whole, by the sphere round all of it.
// And the draws that drew nothing: an instanced mesh of no instances, a geometry of nothing in its range, each the
// renderer's work for a draw on the CPU. And through the eyes, what the arms' own camera drew (renderer.ts
// `drawArms`): the hero's arms and what they hold alone, anything else drawn over the frame at the arms' narrower view
// a problem (the crowds' bodies' own meshes were on the arms' layer, and a foe within reach was drawn huge over the
// frame). `--canary` stands seven boxes of one geometry before the hero, which must come out as seven draws of it,
// seven instanced boxes, four of them far behind the camera, which must come out as four drawn outside the view, an
// instanced mesh of none, which must come out as a draw of nothing, and through the eyes a box on the arms' layer
// before them, which must come out as drawn by the arms' camera though it isn't the hero's.
import {
  Camera, Frustum, Geometry, InstancedGeometry, InstancedMesh, LitMaterial, Mat4, Material, Mesh, Node, OrthoCamera,
  shapes, Sphere, Vec3, World,
} from './sceneApi.ts';
import type { Lab, Fixture, Report } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import { G } from '../../../src/state';
import { crowdPlaces, CROWD_FACING, CROWD_SPOT } from './crowd';
import { foesAt } from './death';
import * as swingTrail from '../../../src/fx/swingTrail';
import { armsLens } from './inFrame';
import { toLobby } from './hallMoves';
import { holdHour } from '../../../src/game/clock';
import { holdShadowsOnMove } from '../../../src/world/shadowsOnMove';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera, setZoom, type ViewMode } from '../../../src/core/renderer';
import { GHOST_COUNT_LAYER } from '../../../src/core/layers';
import { standIn } from './light';
import { PIPELINES } from '../../../src/engine/pipelinesAside';

/** Frame settings for identifying the sources of draw calls. */
export interface DrawsOptions {
  fixture: Fixture;
  /** how many foes stand before the hero (38 by default, the most a wave keeps alive; 0: none) */
  count?: number;
  /** how many rows each list shows */
  rows?: number;
  /** the biome (as the page has it when not given) */
  biome?: BiomeId;
  /** in the lobby's village instead: the run the set-up starts left, no foes, the hero where `fixture` says (the
   *  square by default) */
  village?: boolean;
  /** with `village`, the hour it's lit for (the page's own when not given) */
  hour?: number;
  /** with `village`, the frame as one in which he moves: what moves is drawn into the kept shadow maps (standing
   *  still they're left as they are, and a frame counts none of the heroes' shadows) */
  moving?: boolean;
  canary: boolean;
}

/** the frames run before the one recorded: the camera's glide in and the foes' first frames come to rest */
const SETTLE_FRAMES = 30;
/** where the hero stands in the village unless told: on the square, south of the fountain */
export const VILLAGE_SPOT: readonly [number, number] = [0, 6];
const ROWS = 16;
const CANARY_BOXES = 7;
/** the canary's instanced boxes put far behind the camera, and how far (m) */
const CANARY_OFF = 4;
const CANARY_AWAY = 500;
/** how far before the eyes (m) the canary's box on the arms' layer stands: within their camera's reach */
const CANARY_ARMS_AHEAD = 1.5;

/** a frame's passes: the ghosts' count drawn before the scene (`core/ghostLayers.ts`, the village's), the scene's,
 *  the arms' own camera's over it (through the eyes), the shadow map's, and after them (the post, the overlays) */
type Pass = 'ghosts' | 'scene' | 'arms' | 'shadow' | 'other';
const PASSES: Pass[] = ['ghosts', 'scene', 'arms', 'shadow', 'other'];
/** the passes that draw the world, whose triangles the GPU's vertices cost */
const WORLD_PASSES: Pass[] = ['ghosts', 'scene', 'arms', 'shadow'];
const noDraws = (): Record<Pass, number> => ({ ghosts: 0, scene: 0, arms: 0, shadow: 0, other: 0 });

/** What one geometry cost the frame: its draws in each pass, the most vertices and triangles a draw of it drew, the
 *  triangles it drew in each pass and those of them outside the view of the pass that drew them, and what drew it. */
interface Drawn {
  geometry: Geometry;
  draws: Record<Pass, number>;
  vertices: number;
  triangles: number;
  drew: Record<Pass, number>;
  off: Record<Pass, number>;
  objects: Set<Node>;
  material: Material;
  object: Node;
}

/** The scene's draws of one material's look, and the geometries they drew. */
interface Look {
  draws: number;
  geometries: Set<Geometry>;
}

/** One frame's draws: by geometry, the scene's by look and by the scene's part, and the objects the arms' own camera
 *  drew, with their draws. */
interface FrameDraws {
  geometries: Map<Geometry, Drawn>;
  looks: Map<string, Look>;
  parts: Map<string, number>;
  /** the triangles drawn under each part of the scene, by pass (its shadow maps' too) */
  weights: Map<string, Record<Pass, number>>;
  arms: Map<Node, number>;
  /** the scene's draws by program and look, and the materials and parts of the scene they drew with */
  alike: Map<string, Alike>;
}

/** The scene's draws of one program and look: their materials, apart, and the parts of the scene that drew them. */
interface Alike {
  draws: number;
  materials: Set<Material>;
  parts: Set<string>;
}

/** The vertices a draw of `geometry` (by `object`) ran: its range, times its instances. */
function verticesOf(geometry: Geometry, object: Node): number {
  const vertices = geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0;
  const range = Math.min(vertices, geometry.drawRange.count);
  const instanced = object as InstancedMesh;
  const shared = geometry as InstancedGeometry;
  const instances = instanced.isInstancedMesh ? instanced.count
    : shared.isInstancedGeometry ? shared.instanceCount : 1;
  return range * instances;
}

/** The triangles a draw of `geometry` (by `object`) drew: none but a mesh's (a point or a line is none). */
function trianglesOf(geometry: Geometry, object: Node): number {
  if (!(object as Mesh).isMesh) return 0;
  return Math.floor(verticesOf(geometry, object) / 3);
}

const _frustum = new Frustum();
const _viewing = new Mat4();
const _instance = new Mat4();
const _sphere = new Sphere();

/** How many of `object`'s instances of `geometry` lie outside `camera`'s view, each by its own bounding sphere: drawn
 *  for nothing. None for an object that isn't an instanced mesh. */
function instancesOff(object: Node, geometry: Geometry, camera: Camera): number {
  const instanced = object as InstancedMesh;
  if (!instanced.isInstancedMesh) return 0;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  _frustum.setFromProjectionMatrix(_viewing.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let off = 0;
  for (let i = 0; i < instanced.count; i++) {
    instanced.getMatrixAt(i, _instance);
    _instance.premultiply(instanced.matrixWorld);
    _sphere.copy(geometry.boundingSphere!).applyMatrix4(_instance);
    if (!_frustum.intersectsSphere(_sphere)) off++;
  }
  return off;
}

/** A material as the lists show it: its type, and its colour (or its name). */
export function lookOf(material: Material): string {
  const colour = (material as LitMaterial).color;
  const look = material.name || (colour ? `#${colour.getHexString()}` : '');
  return `${material.type.replace(/Material$/, '')}${look ? ` ${look}` : ''}`;
}

/** The pass a draw by `camera` of `scene` is in: the scene drawn by any camera but the game's is the arms' own over
 *  it, no scene the shadow map. */
function passOf(camera: Camera, scene: World | null): Pass {
  if (scene === null) return 'shadow';
  if (scene !== G.scene) return 'other';
  if (camera === G.camera && camera.layers.mask === 1 << GHOST_COUNT_LAYER) return 'ghosts';
  return camera === G.camera ? 'scene' : 'arms';
}

/** A draw as WebGPU's backend is given it (three's `RenderObject`, as far as this reads it). */
interface RenderObject {
  object: Node;
  material: Material;
  geometry: Geometry;
  camera: Camera;
  scene: World;
}

/** WebGPU's backend, its draw as this hooks it. */
interface DrawingBackend {
  draw(renderObject: RenderObject, info: unknown): void;
}

/** The pass a WebGPU draw is in: its shadow maps are drawn from the scene by the light's camera. */
function webgpuPassOf(drawn: RenderObject): Pass {
  const shadowed = drawn.scene === G.scene && drawn.camera !== G.camera
    && (drawn.camera as OrthoCamera).isOrthographicCamera;
  return passOf(drawn.camera, shadowed ? null : drawn.scene);
}

/** Records every draw call until `stop()`: what was drawn, and the record: each draw three's backend is given
 *  (`backend.draw`, a `RenderObject` a draw). */
function recordDraws(): { record: FrameDraws; stop(): void } {
  const record: FrameDraws = {
    geometries: new Map(), looks: new Map(), parts: new Map(), weights: new Map(), arms: new Map(), alike: new Map(),
  };
  const backend = (G.renderer as unknown as { backend: DrawingBackend }).backend;
  const draw = backend.draw;
  backend.draw = function (drawn, info) {
    recordDraw(record, webgpuPassOf(drawn), drawn.camera, drawn.geometry, drawn.material, drawn.object);
    draw.call(this, drawn, info);
  };
  return { record, stop: () => { backend.draw = draw; } };
}

/** One draw call into the record: by its geometry, by its look in the scene's pass, by its object in the arms'. */
function recordDraw(record: FrameDraws, pass: Pass, camera: Camera, geometry: Geometry,
  material: Material, object: Node): void {
  let drawn = record.geometries.get(geometry);
  if (!drawn) {
    drawn = {
      geometry, draws: noDraws(), vertices: 0, triangles: 0, drew: noDraws(), off: noDraws(), objects: new Set(),
      material, object,
    };
    record.geometries.set(geometry, drawn);
  }
  drawn.draws[pass]++;
  if (pass === 'arms') record.arms.set(object, (record.arms.get(object) ?? 0) + 1);
  // (summed draw by draw: a draw emptied for one camera alone, a lamp's face, drew nothing there; taken as the
  // last draw's times the draws, two lamps' shadows counted 2.9 million triangles they never drew)
  const triangles = trianglesOf(geometry, object);
  drawn.vertices = Math.max(drawn.vertices, verticesOf(geometry, object));
  drawn.triangles = Math.max(drawn.triangles, triangles);
  drawn.drew[pass] += triangles;
  const instances = (object as InstancedMesh).count;
  if (instances) drawn.off[pass] += (instancesOff(object, geometry, camera) * triangles) / instances;
  drawn.objects.add(object);
  const under = scenePartOf(object);
  const weight = record.weights.get(under) ?? noDraws();
  weight[pass] += triangles;
  record.weights.set(under, weight);
  if (pass === 'scene') {
    drawn.material = material;
    const key = lookOf(material);
    const look = record.looks.get(key) ?? { draws: 0, geometries: new Set() };
    look.draws++;
    look.geometries.add(geometry);
    record.looks.set(key, look);
    const part = scenePartOf(object);
    record.parts.set(part, (record.parts.get(part) ?? 0) + 1);
    recordAlike(record, material, part);
  }
}

/** A scene's draw by its look (`Alike`). */
function recordAlike(record: FrameDraws, material: Material, part: string): void {
  const key = lookOf(material);
  const alike = record.alike.get(key) ?? { draws: 0, materials: new Set(), parts: new Set() };
  alike.draws++;
  alike.materials.add(material);
  alike.parts.add(part);
  record.alike.set(key, alike);
}

/** The scene's programs and looks drawn by more than one material, the most materials first: what a merge by
 *  material can't join, each material a draw of its own however alike they are. */
function alikeRows(record: FrameDraws, rows: number): string[] {
  const apart = [...record.alike].filter(([, alike]) => alike.materials.size > 1);
  apart.sort((a, b) => b[1].materials.size - a[1].materials.size || b[1].draws - a[1].draws);
  return apart.slice(0, rows).map(([key, alike]) => `  ${String(alike.materials.size).padStart(4)} materials, `
    + `${alike.draws} draws  ${key}  in ${[...alike.parts].slice(0, 3).join(', ')}`);
}

/** An object's place in the scene as names (or types), from the scene down: `crowd mossback`, `forest > Group`. */
export function placeOf(object: Node): string {
  const path: string[] = [];
  for (let at: Node | null = object; at && at !== G.scene; at = at.parent) {
    path.unshift(at.name || at.type);
  }
  return path.slice(0, 2).join(' > ') + (path.length > 2 ? ' > …' : '');
}

/** The part of the scene an object is drawn under, by its two outermost named levels (an unnamed group passed over):
 *  `village > fountain`, `hero warrior > head`; with no name under the first, its own type. */
function scenePartOf(object: Node): string {
  const named: string[] = [];
  for (let at: Node | null = object; at && at !== G.scene; at = at.parent) {
    if (at.name) named.unshift(at.name);
  }
  if (named.length < 2) named.push(object.type);
  return named.slice(0, 2).join(' > ');
}

/** every pass */
const ALL_PASSES: Pass[] = ['ghosts', 'scene', 'arms', 'shadow', 'other'];

/** A part's row: its triangles in all, in the scene and in the shadow maps. */
function weightRow([part, weight]: [string, Record<Pass, number>]): string {
  const all = Math.round(sumOf(weight, ALL_PASSES));
  return `  ${String(all).padStart(8)}  ${part}  (${Math.round(weight.scene)} scene, ${
    Math.round(weight.shadow)
  } shadow)`;
}

/** A sum over `passes` of a record by pass. */
const sumOf = (byPass: Record<Pass, number>, passes: Pass[]): number =>
  passes.reduce((sum, pass) => sum + byPass[pass], 0);
/** A geometry's draws in all its passes. */
const drawsOf = (drawn: Drawn): number => sumOf(drawn.draws, PASSES);
/** The triangles a geometry drew in the frame, in the scene, the arms' pass and the shadows. */
const trianglesIn = (drawn: Drawn): number => sumOf(drawn.drew, WORLD_PASSES);

/** A geometry's row: its draws (and each pass's), the triangles, its material, and what drew it. */
function geometryRow(drawn: Drawn): string {
  const passes = PASSES.filter((pass) => drawn.draws[pass]).map((pass) => `${drawn.draws[pass]} ${pass}`).join(', ');
  const objects = drawn.objects.size > 1 ? `, ${drawn.objects.size} objects` : '';
  return `  ${String(drawsOf(drawn)).padStart(4)} (${passes})  ${trianglesIn(drawn)} triangles (${drawn.triangles} `
    + `the most a draw)  ${lookOf(drawn.material)}  ${drawn.object.type} in ${placeOf(drawn.object)}${objects}`;
}

/** The triangles a geometry drew outside the view of the pass that drew them, in the passes that draw the world. */
const offIn = (drawn: Drawn): number => Math.round(sumOf(drawn.off, WORLD_PASSES));

/** A geometry's row of what it drew outside the view: in the scene and in the shadow map (and the arms' pass if it
 *  drew there), of all it drew in each. */
function offRow(drawn: Drawn): string {
  const of = (pass: Pass) => `${Math.round(drawn.off[pass])} of ${drawn.drew[pass]} in the ${pass}`;
  const passes = WORLD_PASSES.filter((pass) => pass !== 'arms' || drawn.draws.arms).map(of).join(', ');
  return `  ${String(offIn(drawn)).padStart(7)} (${passes})  ${lookOf(drawn.material)}  `
    + `${drawn.object.type} in ${placeOf(drawn.object)}`;
}

/** Whether a geometry's draws drew nothing in the passes that draw the world (a draw after them, a full-screen
 *  pass's, is one triangle). */
const drewNothing = (drawn: Drawn): boolean => drawn.vertices === 0 && sumOf(drawn.draws, WORLD_PASSES) > 0;

/** Why a draw of `drawn` drew nothing: an instanced mesh holding no instance, or its geometry's range empty. */
function nothingWhy(drawn: Drawn): string {
  const instanced = drawn.object as InstancedMesh;
  const shared = drawn.geometry as InstancedGeometry;
  const empty = instanced.isInstancedMesh ? instanced.count === 0
    : shared.isInstancedGeometry && shared.instanceCount === 0;
  return `${drawn.geometry.type}, ${empty ? 'no instances' : 'nothing in its range'}`;
}

/** The draws that drew nothing, alike ones together: their draws (each pass's), how many geometries, why, the
 *  material and what drew them. */
function nothingRows(geometries: Drawn[], rows: number): string[] {
  const alike = new Map<string, { draws: Record<Pass, number>; geometries: number }>();
  for (const drawn of geometries.filter(drewNothing)) {
    const key = `${nothingWhy(drawn)}  ${lookOf(drawn.material)}  ${drawn.object.type} in ${placeOf(drawn.object)}`;
    const sum = alike.get(key) ?? { draws: noDraws(), geometries: 0 };
    for (const pass of PASSES) sum.draws[pass] += drawn.draws[pass];
    sum.geometries++;
    alike.set(key, sum);
  }
  const draws = (sum: { draws: Record<Pass, number> }) => sumOf(sum.draws, PASSES);
  return [...alike].sort((a, b) => draws(b[1]) - draws(a[1])).slice(0, rows).map(([key, sum]) => {
    const passes = PASSES.filter((pass) => sum.draws[pass]).map((pass) => `${sum.draws[pass]} ${pass}`).join(', ');
    return `  ${String(draws(sum)).padStart(4)} (${passes}), ${sum.geometries} geometries  ${key}`;
  });
}

/** The local hero's swing trails' meshes, in the scene though they're his (none on a tree without `swingTrailsOf`). */
function heroTrails(): Node[] {
  const trails = swingTrail as Partial<typeof swingTrail>;
  return trails.swingTrailsOf?.(G.player.model) ?? [];
}

/** Whether `object` is the local hero's: his model's root or under it, or a trail of his weapons. */
function heros(object: Node): boolean {
  if (heroTrails().includes(object)) return true;
  for (let up: Node | null = object; up; up = up.parent) {
    if (up === G.player.model.root) return true;
  }
  return false;
}

/** What the arms' own camera drew that isn't the hero's, alike places together: each place's draws and objects. */
function strangers(record: FrameDraws): Map<string, { draws: number; objects: number }> {
  const alike = new Map<string, { draws: number; objects: number }>();
  for (const [object, draws] of record.arms) {
    if (heros(object)) continue;
    const key = `${object.type} in ${placeOf(object)}`;
    const sum = alike.get(key) ?? { draws: 0, objects: 0 };
    sum.draws += draws;
    sum.objects++;
    alike.set(key, sum);
  }
  return alike;
}

/** The rows of what the arms' own camera drew: the hero's, then each place of what isn't his, the most draws first. */
function armsRows(record: FrameDraws, rows: number): string[] {
  const own = [...record.arms].filter(([object]) => heros(object));
  const ownDraws = own.reduce((sum, [, draws]) => sum + draws, 0);
  const strangerRow = ([place, { draws, objects }]: [string, { draws: number; objects: number }]) =>
    `  ${String(draws).padStart(4)}, ${objects} objects  ${place}, not the hero's`;
  const others = [...strangers(record)].sort((a, b) => b[1].draws - a[1].draws).slice(0, rows).map(strangerRow);
  return [`  ${String(ownDraws).padStart(4)}, ${own.length} objects  the hero's`, ...others];
}

/** The lists: the geometries drawn most often, those that drew the most triangles, those that drew the most outside
 *  the view, the draws that drew nothing, and the scene's looks; through the eyes, what the arms' camera drew. */
function lists(record: FrameDraws, rows: number): string[] {
  const geometries = [...record.geometries.values()];
  const often = [...geometries].sort((a, b) => drawsOf(b) - drawsOf(a)).slice(0, rows).map(geometryRow);
  const heavy = [...geometries].sort((a, b) => trianglesIn(b) - trianglesIn(a)).slice(0, rows).map(geometryRow);
  const unseen = geometries.filter((drawn) => offIn(drawn) > 0).sort((a, b) => offIn(b) - offIn(a)).slice(0, rows)
    .map(offRow);
  const looks = [...record.looks].sort((a, b) => b[1].draws - a[1].draws).slice(0, rows)
    .map(([look, { draws, geometries: drew }]) => `  ${String(draws).padStart(4)}  ${look}  (${drew.size} geometries)`);
  const parts = [...record.parts].sort((a, b) => b[1] - a[1]).slice(0, rows)
    .map(([part, draws]) => `  ${String(draws).padStart(4)}  ${part}`);
  const weights = [...record.weights].sort((a, b) => sumOf(b[1], ALL_PASSES) - sumOf(a[1], ALL_PASSES))
    .slice(0, rows).map(weightRow);
  return [
    'the triangles by the scene\'s part (all of them: in the scene, in the shadow maps):', ...weights,
    'the geometries drawn most often:', ...often,
    'the geometries that drew the most triangles:', ...heavy,
    'the geometries that drew the most triangles outside the view (an instanced mesh\'s instances beyond the camera '
      + 'of the pass that drew them, the scene\'s or the shadow map\'s):', ...unseen,
    'the draws that drew nothing (the renderer\'s work for a draw each, on the CPU: an instanced mesh of none never '
      + 'reaches the GPU, and the perf overlay counts no draw of it), alike ones together:',
    ...nothingRows(geometries, rows),
    'the scene\'s draws by their material\'s look:', ...looks,
    'the scene\'s draws by the scene\'s part:', ...parts,
    'the scene\'s programs and looks drawn by more than one material (each a draw of its own, however alike):',
    ...alikeRows(record, rows),
    ...(record.arms.size ? ['what the arms\' own camera drew over the frame (the hero\'s arms and what they hold '
      + 'alone):', ...armsRows(record, rows)] : []),
  ];
}

/** The frame's draws in each pass, those that drew nothing, and its triangles in the scene and shadows, and of them
 *  outside the view. */
function totalsOf(record: FrameDraws): string {
  const sum = { ...noDraws(), nothing: 0, triangles: 0, off: 0 };
  for (const drawn of record.geometries.values()) {
    for (const pass of PASSES) sum[pass] += drawn.draws[pass];
    if (drewNothing(drawn)) sum.nothing += drawsOf(drawn);
    sum.triangles += trianglesIn(drawn);
    sum.off += offIn(drawn);
  }
  const arms = sum.arms ? `, ${sum.arms} by the arms' own camera` : '';
  const ghosts = sum.ghosts ? `, ${sum.ghosts} in the ghosts' count before it` : '';
  return `${sum.scene} draws in the scene${ghosts}${arms}, ${sum.shadow} in its shadow map, ${sum.other} after it, `
    + `${sum.nothing} of them of nothing; ${sum.triangles} triangles in the scene and shadows, ${sum.off} of them `
    + `outside the view; ${record.geometries.size} geometries`;
}

/** The scene's objects as the frame updates their matrices: all of them, those whose own matrix is made again each
 *  frame, and of those the ones off the camera's layer (a crowd's bodies' own meshes, models/crowd.ts: only what reads
 *  them needs them). A subtree three leaves alone (`matrixWorldAutoUpdate` off: a hidden place, `matricesOfShownOnly`
 *  in core/renderer.ts, or what stands still, `standStill`) is counted in all alone: counted made again, the hidden
 *  biomes read as 1800 of 1861 objects made again in the village. */
function objectsOf(): string {
  let all = 0, auto = 0, hidden = 0;
  const byPart = new Map<string, number>();
  const visit = (object: Node, updated: boolean, part: string): void => {
    all++;
    const own = updated && object.matrixWorldAutoUpdate !== false;
    if (own && object.matrixAutoUpdate) {
      auto++;
      byPart.set(part, (byPart.get(part) ?? 0) + 1);
      if (!object.layers.isEnabled(0)) hidden++;
    }
    for (const child of object.children) visit(child, own, part || partName(child));
  };
  visit(G.scene, true, '');
  const parts = [...byPart].sort((a, b) => b[1] - a[1]).slice(0, PARTS_LISTED);
  const listed = parts.map(([part, count]) => `${part} ${count}`).join(', ');
  return `${all} objects in the scene, ${auto} made again each frame (${hidden} of them off the camera's layer; `
    + `by the scene's part: ${listed})`;
}

/** the scene's parts whose matrices made again are listed, the most first */
const PARTS_LISTED = 8;

/** A part of the scene by its name, or its first named child's, or its kind. */
function partName(object: Node): string {
  return object.name || object.children.find((child) => child.name)?.name || object.type;
}

/** the canary's box on the arms' layer */
const ARMS_CANARY = 'canary on the arms\' layer';

/** Whether the arms are drawn by their own camera this frame (through the eyes, renderer.ts `drawArms`). */
const ownArmsCamera = (): boolean => armsLens() !== G.camera;

/** Through the eyes, a box of its own geometry on the arms' own layer stood within their camera's reach before the
 *  eyes, not the hero's (the canary's), or none in another view. */
function armsBox(material: Material, way: Vec3): Mesh | null {
  if (!ownArmsCamera()) return null;
  const box = new Mesh(shapes.box(0.3, 0.3, 0.3), material);
  box.name = ARMS_CANARY;
  box.position.copy(G.player.pos).addScaledVector(way, CANARY_ARMS_AHEAD).setY(G.camera.position.y);
  box.layers.mask = armsLens().layers.mask;
  G.scene.add(box);
  return box;
}

/** Seven boxes of one geometry stood before the hero, and seven instanced boxes of another, `CANARY_OFF` of them far
 *  behind the camera, and through the eyes a box on the arms' layer (the canary's); returns what takes them away. */
function plantBoxes(): () => void {
  const geometry = shapes.box(0.3, 0.3, 0.3);
  const instancedGeometry = shapes.box(0.3, 0.3, 0.3);
  const material = new LitMaterial({ color: 0xff00ff });
  const way = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing));
  const ahead = (i: number) => G.player.pos.clone().addScaledVector(way, 2 + i * 0.4).setY(0.5);
  const boxes = Array.from({ length: CANARY_BOXES }, (_, i) => {
    const box = new Mesh(geometry, material);
    box.name = 'canary box';
    box.position.copy(ahead(i));
    G.scene.add(box);
    return box;
  });
  const instanced = new InstancedMesh(instancedGeometry, material, CANARY_BOXES);
  instanced.name = 'canary instances';
  const behind = G.camera.getWorldDirection(new Vec3()).multiplyScalar(-CANARY_AWAY).add(G.camera.position);
  for (let i = 0; i < CANARY_BOXES; i++) {
    const at = i < CANARY_OFF ? behind : ahead(i).setY(0.9);
    instanced.setMatrixAt(i, new Mat4().makeTranslation(at.x, at.y, at.z));
  }
  G.scene.add(instanced);
  // (drawn though it holds none: three culls an instanced mesh of none by its empty sphere)
  const emptyGeometry = shapes.box(0.3, 0.3, 0.3);
  const empty = new InstancedMesh(emptyGeometry, material, 1);
  empty.name = 'canary of nothing';
  empty.count = 0;
  empty.frustumCulled = false;
  G.scene.add(empty);
  const onArms = armsBox(material, way);
  return () => {
    for (const box of boxes) G.scene.remove(box);
    G.scene.remove(instanced, empty);
    if (onArms) {
      G.scene.remove(onArms);
      onArms.geometry.dispose();
    }
    geometry.dispose();
    instancedGeometry.dispose();
    emptyGeometry.dispose();
    material.dispose();
  };
}

/** The canary's problems: its boxes not seven draws of their geometry, its instanced boxes behind the camera not read
 *  as drawn outside the view. */
function canaryProblems(record: FrameDraws): string[] {
  const problems: string[] = [];
  const geometries = [...record.geometries.values()];
  const boxes = geometries.find((drawn) => drawn.object.name === 'canary box');
  if (!boxes || boxes.draws.scene !== CANARY_BOXES) {
    problems.push(`the canary's ${CANARY_BOXES} boxes came out as ${boxes?.draws.scene ?? 0} draws of their geometry`);
  }
  const instanced = geometries.find((drawn) => drawn.object.name === 'canary instances');
  const perBox = instanced ? instanced.triangles / CANARY_BOXES : 0;
  const offScene = instanced && perBox ? Math.round(instanced.off.scene / perBox) : 0;
  if (offScene !== CANARY_OFF) {
    problems.push(`the canary's ${CANARY_OFF} instanced boxes behind the camera came out as ${offScene} outside `
      + 'the view');
  }
  const empty = geometries.find((drawn) => drawn.object.name === 'canary of nothing');
  if (!empty || !drewNothing(empty) || !nothingWhy(empty).endsWith('no instances')) {
    problems.push('the canary\'s instanced mesh of no instances didn\'t come out as a draw of nothing');
  }
  const armsCanary = [...record.arms.keys()].some((object) => object.name === ARMS_CANARY && !heros(object));
  if (ownArmsCamera() && !armsCanary) {
    problems.push('the canary\'s box on the arms\' layer didn\'t come out as drawn by their camera, not the hero\'s');
  }
  return problems;
}

/** The problem of what the arms' own camera drew over the frame that isn't the hero's (but the canary's box). */
function strangerProblems(record: FrameDraws): string[] {
  const found = [...strangers(record)].filter(([place]) => !place.includes(ARMS_CANARY));
  if (!found.length) return [];
  const places = found.map(([place, { draws }]) => `${place} (${draws} draws)`).join(', ');
  return [`through the eyes, the arms' own camera drew what isn't the hero's over the frame, at their view: ${places}`];
}

/** One frame drawn with its draw calls recorded, after the set-up's frames have settled. */
async function recordedFrame(lab: Lab): Promise<FrameDraws> {
  // (the frames drawn: the lab skips the draws of a command that reads none)
  lab.drawing = true;
  try {
    await lab.step(SETTLE_FRAMES);
    const recording = recordDraws();
    try {
      await lab.step(1);
    } finally {
      recording.stop();
    }
    return recording.record;
  } finally {
    lab.drawing = false;
  }
}

/** where he faces in the village: as `draws --village` has him */
export const VILLAGE_FACING = Math.PI;

/** Where a measure stands the hero: in a biome (`standIn` in page/light.ts), or in the lobby's village. */
export interface Stand {
  biome: BiomeId;
  view: ViewMode;
  /** where he stands (x, z): the biome's spot off the dais, or the village's square, when not given */
  at?: [number, number];
  village: boolean;
  /** with `village`, the hour it's lit for (the page's own when not given) */
  hour?: number;
  /** with `village`, the camera's zoom from above (the lobby's own when not given; 1.7 the furthest out) */
  zoom?: number;
  /** with `village`, on the hero selection screen, opened from where he stands */
  heroes?: boolean;
}

/** the frames the camera is given to glide to a zoom asked for */
const ZOOM_FRAMES = 90;

/** The hero stood where `stand` asks: in a biome, or in the lobby's village as `draws --village` stands him. */
export async function standAt(lab: Lab, stand: Stand): Promise<void> {
  if (!stand.village) {
    await standIn(lab, { biome: stand.biome, view: stand.view, facing: 0, at: stand.at, fresh: true });
    return;
  }
  await lab.setup({ view: stand.view, facing: VILLAGE_FACING, fresh: true });
  if (stand.hour !== undefined) holdHour(stand.hour);
  await inVillage(lab, stand.at ?? VILLAGE_SPOT, VILLAGE_FACING);
  if (stand.zoom !== undefined) {
    setZoom(stand.zoom);
    await lab.step(ZOOM_FRAMES);
  }
  // (loaded as it's asked for: the hall's moves bring the lab's own modules of the heroes' screen with them)
  if (stand.heroes) await (await import('./heroSelection')).onHeroSelection(lab);
}

/** The run the set-up started left for the village, the hero put at (x, z) facing `facing` and let settle. */
export async function inVillage(lab: Lab, [x, z]: readonly [number, number], facing: number): Promise<void> {
  await toLobby(lab);
  if (G.arena.place !== 'village') throw new Error('lab: draws: the run never gave way to the village');
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  // (the camera turned with him, as back from a run: the view's yaw is the set-up's otherwise)
  faceCamera(facing);
}

/** Group a frame’s draw calls by their source. */
export async function draws(lab: Lab, options: DrawsOptions): Promise<Report> {
  if (options.village) return villageDraws(lab, options);
  const count = options.count ?? 38;
  if (options.biome && G.arena.biome !== options.biome) G.arena.setBiome(options.biome);
  G.arena.restoreProps();
  const facing = options.fixture.facing ?? (CROWD_FACING * Math.PI) / 180;
  await lab.setup({ ...options.fixture, at: options.fixture.at ?? CROWD_SPOT, facing });
  if (count > 0) await foesAt(lab, crowdPlaces(count, G.player.pos, G.player.facing), Array(count).fill(1));
  const unplant = options.canary ? plantBoxes() : () => {};
  let record: FrameDraws;
  try {
    record = await recordedFrame(lab);
  } finally {
    unplant();
  }
  const foes = `${count} ${count === 1 ? 'foe' : 'foes'}`;
  const view = options.fixture.view ?? 'top';
  const head = `${G.player.cls.id}, ${foes}, ${G.arena.biome}, ${view} view: ${totalsOf(record)}; ${objectsOf()}`;
  const problems = [...strangerProblems(record), ...(options.canary ? canaryProblems(record) : [])];
  return { text: [head, ...lists(record, options.rows ?? ROWS)].join('\n'), problems };
}

/** The programs the renderer has compiled so far. */
const programCount = (): number => PIPELINES.made;

/** One frame's draws in the village, where the hero stands (`--at`, `--facing`), in the view the set-up asks for. */
async function villageDraws(lab: Lab, options: DrawsOptions): Promise<Report> {
  const facing = options.fixture.facing ?? Math.PI;
  await lab.setup({ ...options.fixture, at: undefined, facing });
  if (options.hour !== undefined) holdHour(options.hour);
  // (the programs compiled from the run left to the frame drawn: by night the lamps' shadows draw what the braziers'
  // never did, the hero among it)
  const before = programCount();
  await inVillage(lab, options.fixture.at ?? VILLAGE_SPOT, facing);
  const unplant = options.canary ? plantBoxes() : () => {};
  let record: FrameDraws;
  if (options.moving) holdShadowsOnMove('every');
  try {
    if (options.moving) await lab.step(2);
    record = await recordedFrame(lab);
  } finally {
    if (options.moving) holdShadowsOnMove('level');
    unplant();
  }
  const view = (options.fixture.view ?? 'top') + (options.moving ? ' (as he moves)' : '');
  const hour = options.hour === undefined ? '' : ` at ${options.hour}:00`;
  const compiled = programCount() - before;
  const head = `${G.player.cls.id}, the village${hour}, ${view} view: ${totalsOf(record)}; ${objectsOf()}; `
    + `${compiled} programs compiled in it`;
  const late = compiled ? [`draws: ${compiled} programs compiled in the village`] : [];
  const problems = [...strangerProblems(record), ...late, ...(options.canary ? canaryProblems(record) : [])];
  return { text: [head, ...lists(record, options.rows ?? ROWS)].join('\n'), problems };
}
