// The heroes' census in `lab perf` (with `--partners`): each hero drawn, how tall he stands on the screen and how many
// triangles he is drawn with, against the frame's own. Asked to draw 63 partners close round the hero, the frame
// waited on its GPU's 10M triangles; how many of them a hero's few pixels could show is what says whether drawing
// fewer pays, and by how much, before any of it is built.
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Mesh, Node } from '../../../src/engine/api/index.ts';
import type { Player } from '../../../src/entities/player';
import { RUST } from '../../../src/engine/index';
import { registeredWhole } from '../../../src/entities/models/wholeGeometry';

/** a man's silhouette's width against his height, from the front with his arms down: the pixels he covers are
 *  about his height on the screen squared times this */
const SILHOUETTE = 0.3;

/** One hero as the frame drew him. */
interface Counted {
  /** whether any of him is within the screen */
  seen: boolean;
  /** his height on the screen (the canvas's pixels), the part of him within it */
  tall: number;
  /** the triangles he's drawn with (his merged meshes and his pieces drawn on their own) */
  triangles: number;
  /** the rung of the ladder he's drawn from (`heroLadder.ts`: 0 whole), where the commit has one */
  rung: number;
  /** his meshes drawn, each its name and triangles, the most first */
  meshes: { name: string; triangles: number }[];
}

/** The census of one frame. */
/** The pool's vertex buffer in bytes, the slots it refused and its cut's buffers in bytes (`EngineBridge.poolHeld`;
 *  the cut's missing where a commit's bridge lacks it). */
interface PoolHeld {
  made: number;
  taken: number;
  lost: number;
  refused: number;
  cut?: number;
}

/** What the census reads of the engine's pool, each read optional where a commit's bridge lacks it. */
interface PoolReads {
  poolDrawn?: () => { things: number; triangles: number };
  poolHeld?: () => PoolHeld;
}

/** Counts for the heroes drawn in a party performance run. */
export interface HeroCensus {
  heroes: Counted[];
  /** the triangles the engine drew in the scene's own pass (no shadow maps) */
  sceneTriangles: number;
  /** what the engine's pool of clustered meshes drew (`heroClusters.ts`): the things, the triangles of the levels
   *  it chose; the slots it draws are left out of each hero's count, which it can't tell apart */
  pooled: { things: number; triangles: number; held?: PoolHeld };
  /** a hero of each class's merged slots' triangles whole and on each rung, where the commit says */
  rungs: { name: string; triangles: number[] }[];
  /** the first hero's pieces heaviest on the top rung, where the commit says */
  heaviest: { name: string; whole: number; top: number }[];
}

/** What of a hero's merged meshes the commit's heroes have (an A/B's other side may lack the pool). */
interface MergedOf {
  drawnMeshes(): Mesh[];
  clusteredMeshes?(): Mesh[];
}

/** The triangles `mesh` draws: its index's or its points', within its draw range. */
function trianglesOf(mesh: Mesh): number {
  const geometry = mesh.geometry;
  const points = geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0;
  return Math.floor(Math.min(points, geometry.drawRange.count) / 3);
}

/** Whether `node` draws in the camera's view: a mesh shown on one of the camera's layers. */
function drawnByCamera(node: Node): node is Mesh {
  return (node as Mesh).isMesh === true && node.layers.test(G.camera.layers);
}

/** What `mesh` is called in the census: its name, or its material's, and whether it's one of his merged. */
function meshName(mesh: Mesh, merged: boolean): string {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const name = mesh.name || material?.name || material?.type || 'mesh';
  // (a sculpted piece's key, the hands' among them: an unnamed piece is otherwise its material's type alone)
  const key = (mesh.geometry.userData as { key?: string }).key;
  const said = key ? `${name} (${key})` : name;
  // (an unnamed piece is named by the joint it hangs from: the hands' skins are under their hand joints)
  const joint = mesh.name ? '' : jointAbove(mesh);
  const placed = joint ? `${said} on ${joint}` : said;
  // (a piece the ladder never found is drawn whole at every rung)
  const laddered = registeredWhole(mesh) ? placed : `${placed} [unladdered]`;
  return merged ? `merged ${laddered}` : laddered;
}

/** The name of the nearest node over `node` that has one, or '' for none. */
function jointAbove(node: Node): string {
  for (let at = node.parent; at; at = at.parent) if (at.name) return at.name;
  return '';
}

/** `hero`'s meshes drawn now, each with its triangles, the most first. */
function heroMeshes(hero: Player): { name: string; triangles: number }[] {
  const meshes: { name: string; triangles: number }[] = [];
  hero.obj.traverseVisible((node) => {
    if (drawnByCamera(node)) meshes.push({ name: meshName(node, false), triangles: trianglesOf(node) });
  });
  const merged = hero.heroAsOne as unknown as MergedOf;
  const pooled = new Set(merged.clusteredMeshes?.() ?? []);
  for (const mesh of merged.drawnMeshes()) {
    if (!pooled.has(mesh)) meshes.push({ name: meshName(mesh, true), triangles: trianglesOf(mesh) });
  }
  return meshes.sort((a, b) => b.triangles - a.triangles);
}

const _foot = new Vec3();
const _head = new Vec3();

/** `hero`'s height on the screen (pixels of a canvas `height` tall) and whether any of him is within it. */
function onScreen(hero: Player, height: number): { seen: boolean; tall: number } {
  const root = hero.obj.position;
  const size = hero.model.height * hero.model.root.scale.y;
  _foot.set(root.x, root.y, root.z).project(G.camera);
  _head.set(root.x, root.y + size, root.z).project(G.camera);
  const ahead = _foot.z < 1 && _head.z < 1;
  const across = Math.max(_foot.x, _head.x) > -1 && Math.min(_foot.x, _head.x) < 1;
  const top = Math.min(1, Math.max(_foot.y, _head.y));
  const bottom = Math.max(-1, Math.min(_foot.y, _head.y));
  const seen = ahead && across && top > bottom;
  return { seen, tall: seen ? (top - bottom) / 2 * height : 0 };
}

/** The rung `hero` is drawn from, 0 where the commit has no ladder (an A/B's other side). */
function rungOf(hero: Player): number {
  const merged = hero.heroAsOne as unknown as { rungNow?: number };
  return merged.rungNow ?? 0;
}

/** How many of `heroes` stand on each rung, as `rung 0 ×12, rung 2 ×30`. */
function rungsLine(heroes: Counted[]): string {
  const counts = new Map<number, number>();
  for (const hero of heroes) counts.set(hero.rung, (counts.get(hero.rung) ?? 0) + 1);
  const rungs = [...counts.keys()].sort((a, b) => a - b);
  return rungs.map((rung) => `rung ${rung} ×${counts.get(rung)}`).join(', ');
}

/** One hero as the frame drew him. */
function censusOf(hero: Player, height: number): Counted {
  const meshes = heroMeshes(hero);
  const triangles = meshes.reduce((sum, mesh) => sum + mesh.triangles, 0);
  return { ...onScreen(hero, height), triangles, rung: rungOf(hero), meshes };
}

/** The heaviest hero on the screen's meshes, the six with the most triangles. */
function heaviestLine(seen: Counted[]): string {
  const heaviest = [...seen].sort((a, b) => b.triangles - a.triangles)[0];
  if (!heaviest) return '';
  const parts = heaviest.meshes.slice(0, 6).map((mesh) => `${mesh.name} ${thousands(mesh.triangles)}`);
  return `    the heaviest on the screen (${thousands(heaviest.triangles)}, rung ${heaviest.rung}): ` +
    `${parts.join(', ')}`;
}

/** What of a hero's ladder the commit's heroes say (an A/B's other side may not). */
interface RungsOf {
  rungTriangles?(): number[];
  heaviestOnTop?(most: number): { name: string; whole: number; top: number }[];
}

/** The first hero of each class's merged slots' triangles whole and on each rung. */
function rungsOfEachClass(): { name: string; triangles: number[] }[] {
  const seen = new Map<string, number[]>();
  for (const hero of G.players) {
    const triangles = (hero.heroAsOne as unknown as RungsOf).rungTriangles?.();
    if (triangles && triangles[0] && !seen.has(hero.cls.id)) seen.set(hero.cls.id, triangles);
  }
  return [...seen].map(([name, triangles]) => ({ name, triangles }));
}

/** The ladder's line: each class's merged slots whole and on each rung. */
function rungTrianglesLine(rungs: { name: string; triangles: number[] }[]): string {
  const each = rungs.map((hero) => `${hero.name} ${hero.triangles.map(thousands).join(' / ')}`);
  return `    the merged slots whole / on rungs 1 to 4: ${each.join('; ')}`;
}

/** The first hero's pieces heaviest on the top rung. */
function heaviestOnTopLine(pieces: { name: string; whole: number; top: number }[]): string {
  const each = pieces.map((piece) => `${piece.name} ${thousands(piece.whole)} to ${thousands(piece.top)}`);
  return `    his pieces heaviest on the top rung: ${each.join(', ')}`;
}

/** The frame's heroes counted, every player shown (`sceneTriangles` from the engine's last frame). */
export function countHeroes(sceneTriangles: number): HeroCensus {
  const height = G.renderer.domElement.height;
  const heroes = G.players
    .filter((hero) => hero.obj.visible && hero.obj.parent)
    .map((hero) => censusOf(hero, height));
  const bridge = RUST.bridge as PoolReads | null;
  const pool = bridge?.poolDrawn?.();
  const pooled = { things: pool?.things ?? 0, triangles: pool?.triangles ?? 0, held: bridge?.poolHeld?.() };
  const first = G.players[0]?.heroAsOne as unknown as RungsOf | undefined;
  return { heroes, sceneTriangles, pooled, rungs: rungsOfEachClass(), heaviest: first?.heaviestOnTop?.(8) ?? [] };
}

/** `values`' share `at` (0 to 1) when sorted, 0 for none. */
function sharePoint(values: number[], at: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))];
}

const thousands = (value: number): string => `${(value / 1000).toFixed(1)}k`;
const millions = (value: number): string => `${(value / 1e6).toFixed(2)}M`;

/** What the engine's pool drew of the heroes' merged slots. */
function poolLine(census: HeroCensus): string {
  return `    by the engine's pool of clusters: ${census.pooled.things} merged slots, `
    + `${millions(census.pooled.triangles)} triangles at the levels it chose (before its cut), counted apart`;
}

const megabytes = (bytes: number): string => `${(bytes / 1e6).toFixed(0)} MB`;

/** What the engine's pool holds of their vertices (#1595: past the device's largest buffer it refuses a slot). */
function poolHeldLine(held: PoolHeld): string {
  return `    the pool's vertices: ${megabytes(held.made)} made, ${megabytes(held.taken)} taken, `
    + `${megabytes(held.lost)} of it let go (packed away at half); ${held.refused} slots refused for want of room; `
    + `its cut's buffers ${((held.cut ?? 0) / 1e6).toFixed(1)} MB`;
}

/** The census's lines: how many heroes were seen, how tall, their triangles, and the triangles a pixel of them. */
export function heroCensusLines(census: HeroCensus): string[] {
  const seen = census.heroes.filter((hero) => hero.seen);
  const unseen = census.heroes.filter((hero) => !hero.seen);
  const tall = seen.map((hero) => hero.tall);
  const triangles = census.heroes.map((hero) => hero.triangles);
  const ofSeen = seen.reduce((sum, hero) => sum + hero.triangles, 0);
  const ofUnseen = unseen.reduce((sum, hero) => sum + hero.triangles, 0);
  const pixels = seen.reduce((sum, hero) => sum + hero.tall * hero.tall * SILHOUETTE, 0);
  const share = census.sceneTriangles ? Math.round((ofSeen / census.sceneTriangles) * 100) : 0;
  return [
    `  the heroes' census: ${census.heroes.length} drawn, ${seen.length} on the screen; ` +
      `their height there ${Math.round(sharePoint(tall, 0.5))} px (10th ${Math.round(sharePoint(tall, 0.1))}, ` +
      `90th ${Math.round(sharePoint(tall, 0.9))}, most ${Math.round(sharePoint(tall, 1))})`,
    `    triangles each ${thousands(sharePoint(triangles, 0.5))} (most ${thousands(sharePoint(triangles, 1))}); ` +
      `those on the screen ${millions(ofSeen)} of the scene's ${millions(census.sceneTriangles)} (${share}%), ` +
      `those off it ${millions(ofUnseen)} (culled by the engine)`,
    `    the pixels they cover about ${millions(pixels)}, ${
      (ofSeen / Math.max(1, pixels)).toFixed(1)
    } triangles a pixel; ` +
      `those on the screen on ${rungsLine(seen)}`,
    ...(seen.length ? [heaviestLine(seen)] : []),
    ...(census.pooled.things ? [poolLine(census)] : []),
    ...(census.pooled.held ? [poolHeldLine(census.pooled.held)] : []),
    ...(census.rungs?.length ? [rungTrianglesLine(census.rungs)] : []),
    ...(census.heaviest?.length ? [heaviestOnTopLine(census.heaviest)] : []),
  ];
}
