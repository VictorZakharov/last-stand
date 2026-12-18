// The heroes' census in `lab perf` (with `--partners`): each hero drawn, how tall he stands on the screen and how many
// triangles he is drawn with, against the frame's own. Asked to draw 63 partners close round the hero, the frame
// waited on its GPU's 10M triangles; how many of them a hero's few pixels could show is what says whether drawing
// fewer pays, and by how much, before any of it is built.
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Mesh, Node } from '../../../src/engine/api/index.ts';
import type { Player } from '../../../src/entities/player';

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
}

/** The census of one frame. */
export interface HeroCensus {
  heroes: Counted[];
  /** the triangles the engine drew in the scene's own pass (no shadow maps) */
  sceneTriangles: number;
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

/** The triangles `hero` is drawn with now. */
function heroTriangles(hero: Player): number {
  let triangles = 0;
  hero.obj.traverseVisible((node) => {
    if (drawnByCamera(node)) triangles += trianglesOf(node);
  });
  for (const mesh of hero.heroAsOne.drawnMeshes()) triangles += trianglesOf(mesh);
  return triangles;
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

/** The frame's heroes counted, every player shown (`sceneTriangles` from the engine's last frame). */
export function countHeroes(sceneTriangles: number): HeroCensus {
  const height = G.renderer.domElement.height;
  const heroes = G.players
    .filter((hero) => hero.obj.visible && hero.obj.parent)
    .map((hero) => ({ ...onScreen(hero, height), triangles: heroTriangles(hero), rung: rungOf(hero) }));
  return { heroes, sceneTriangles };
}

/** `values`' share `at` (0 to 1) when sorted, 0 for none. */
function sharePoint(values: number[], at: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))];
}

const thousands = (value: number): string => `${(value / 1000).toFixed(1)}k`;
const millions = (value: number): string => `${(value / 1e6).toFixed(2)}M`;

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
    `  the heroes' census: ${census.heroes.length} drawn, ${seen.length} on the screen; `
      + `their height there ${Math.round(sharePoint(tall, 0.5))} px (10th ${Math.round(sharePoint(tall, 0.1))}, `
      + `90th ${Math.round(sharePoint(tall, 0.9))}, most ${Math.round(sharePoint(tall, 1))})`,
    `    triangles each ${thousands(sharePoint(triangles, 0.5))} (most ${thousands(sharePoint(triangles, 1))}); `
      + `those on the screen ${millions(ofSeen)} of the scene's ${millions(census.sceneTriangles)} (${share}%), `
      + `those off it ${millions(ofUnseen)} (culled by the engine)`,
    `    the pixels they cover about ${millions(pixels)}, ${(ofSeen / Math.max(1, pixels)).toFixed(1)} triangles a pixel; `
      + `those on the screen on ${rungsLine(seen)}`,
  ];
}
