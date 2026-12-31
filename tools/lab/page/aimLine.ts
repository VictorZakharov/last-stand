// tools/lab aimline: a drawn shot's aim line (fx/aimLaser.ts), as the player sees it. A bow is held drawn over
// open floor in each view, and the frame drawn with the line and without it (its meshes hidden), so the pixels it
// lit are told apart. They must lie along the path it was asked for: every point of the path in the frame lit,
// nothing lit away from it, and the line as wide as it should be. Its next point once rode as the vertex's normal,
// which the engine came to pack to a unit's length: the line went thin in every view, and no check read it.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Fixture, Frame, Lab, Pictured, Report, Tile } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import * as renderer from '../../../src/core/renderer';
import { laserPaths } from '../../../src/fx/aimLaser';
import type { Attribute } from '../../../src/engine/api';
import { G } from '../../../src/state';
import { distanceToSegment, litBetween, type Point } from './sweptArea';
import { drawnBytes, withoutBloom, type Screen } from './trail';

/** Shot setup for checking the visible aim line. */
export interface AimLineOptions {
  fixture: Fixture;
  views: ViewMode[];
  canary: boolean;
}

/** how far ahead of him the floor aimed at is (m), and how long the draw is held first (frames). He aims across the
 *  way to the world's middle, where the fault planted turns the line's width: aimed along it, it hid. */
const AIM_AHEAD = 9;
const HOLD_FRAMES = 150;
const STANDS: [number, number] = [12, 22];
/** a pixel the line lit: risen this much in some channel (as stored, 0 to 255) */
const LIT_RISE = 10;
/** how near the path a lit pixel must lie to be the line's, and one must be for a point of it to count as lit (px) */
const NEAR = 5;
/** how near its end a lit pixel is the dot's (px) */
const DOT = 14;
/** the path is read this often (m), from here to here of its length: it fades in off the bow and out at its end */
const EVERY = 0.03;
const READ = { from: 0.2, to: 0.75 } as const;
/** the least share of the path lit, the most of the light away from it, and the line's most mean width (px) */
const LEAST_LIT = 0.95;
const MOST_AWAY = 0.03;
const MOST_WIDE = 8;
/** the least mean width in each view (px): 2.1, 1.7 and 1.0 as it should be, 1.2, 1.6 and 0.5 with the fault */
const LEAST_WIDE: Record<ViewMode, number> = { top: 1.6, third: 1.2, first: 0.75 };
/** the views the canary is planted in: over the shoulder the line is seen along its length, and the fault hides */
const PLANTED_IN: readonly ViewMode[] = ['top', 'first'];

/** What a view's line was found to be. */
interface Seen {
  points: number;
  litShare: number;
  awayShare: number;
  width: number;
  pixels: number;
}

const holding = (aim: Vec3): Frame => ({ aim, sight: aim, m0: true });

/** The line's and its dots' meshes. */
function lineMeshes(): Mesh[] {
  return G.scene.children.filter((object): object is Mesh => {
    if (!(object instanceof Mesh)) return false;
    const { next, corner } = object.geometry.attributes;
    return Boolean(next ?? corner);
  });
}

/** Where `point` is on the screen, its rows from the bottom (px); null behind the camera or off the frame. */
function onScreen(point: Vec3, screen: Screen): Point | null {
  const seen = point.clone().project(G.camera);
  const inFrame = Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1 && seen.z > 0 && seen.z < 1;
  if (!inFrame) return null;
  return { x: (seen.x + 1) / 2 * screen.width, y: (seen.y + 1) / 2 * screen.height, z: 0 };
}

/** The path's points on the screen, those in the frame alone (cut small first: its first step off the bow through the
 *  eyes begins outside the frame). */
function pathOnScreen(path: readonly Vec3[], screen: Screen): Point[] {
  const points: Point[] = [];
  for (let i = 1; i < path.length; i++) {
    const steps = Math.max(1, Math.ceil(path[i - 1].distanceTo(path[i]) / EVERY));
    for (let step = 0; step < steps; step++) {
      const at = onScreen(path[i - 1].clone().lerp(path[i], step / steps), screen);
      if (at) points.push(at);
    }
  }
  return points;
}

/** Each next point cut to a unit's length, as a packed normal carries it. */
function plantPackedNormal(mesh: Mesh): void {
  const next = mesh.geometry.getAttribute('next') as Attribute | undefined;
  if (!next) return;
  const point = new Vec3();
  for (let i = 0; i < next.count; i++) {
    point.set(next.getX(i), next.getY(i), next.getZ(i)).normalize();
    next.setXYZ(i, point.x, point.y, point.z);
  }
  // (the version the engine reads of a geometry is its position's)
  mesh.geometry.getAttribute('position').needsUpdate = true;
  next.needsUpdate = true;
}

/** The frame with the line and without it, both without bloom. */
function drawnBoth(lab: Lab, screen: Screen, meshes: Mesh[]): { shown: Uint8Array; plain: Uint8Array } {
  return withoutBloom(() => {
    const shown = drawnBytes(lab, screen);
    for (const mesh of meshes) mesh.visible = false;
    try {
      return { shown, plain: drawnBytes(lab, screen) };
    } finally {
      for (const mesh of meshes) mesh.visible = true;
    }
  });
}

/** The lit `pixels` read against the path's `points` and the `ends` its dots stand at. */
function readLine(pixels: readonly number[], points: Point[], ends: Point[], screen: Screen): Seen {
  const lit = pixels.map((pixel) => ({ x: pixel % screen.width, y: Math.floor(pixel / screen.width), z: 0 }));
  const nearLine = (at: Point) => points.some((to, i) => {
    const from = points[i - 1];
    return i > 0 && distanceToSegment(at.x, at.y, from.x, from.y, to.x, to.y) <= NEAR;
  });
  const nearDot = (at: Point) => ends.some((end) => Math.hypot(at.x - end.x, at.y - end.y) <= DOT);
  const own = lit.filter((at) => !nearDot(at));
  const away = own.filter((at) => !nearLine(at));
  const read = points.slice(Math.floor(points.length * READ.from), Math.floor(points.length * READ.to));
  const covered = read.filter((point) => lit.some((at) => Math.hypot(at.x - point.x, at.y - point.y) <= NEAR));
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return {
    points: read.length,
    litShare: covered.length / Math.max(1, read.length),
    awayShare: away.length / Math.max(1, lit.length),
    width: own.length / Math.max(1, length),
    pixels: lit.length,
  };
}

/** What is wrong with the line as it was `seen`. */
function faultsOf(seen: Seen, view: ViewMode): string[] {
  const faults: string[] = [];
  if (seen.litShare < LEAST_LIT) faults.push(`the line is lit on ${percent(seen.litShare)} of its path`);
  if (seen.awayShare > MOST_AWAY) faults.push(`${percent(seen.awayShare)} of its light lies away from its path`);
  if (seen.width < LEAST_WIDE[view]) faults.push(`the line is ${seen.width.toFixed(1)} px wide: too thin`);
  if (seen.width > MOST_WIDE) faults.push(`the line is ${seen.width.toFixed(1)} px wide: too wide`);
  return faults;
}

const percent = (share: number): string => `${Math.round(share * 100)}%`;

/** The frame as it was drawn, as a picture. */
function tileOf(bytes: Uint8Array, screen: Screen): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = screen.width;
  canvas.height = screen.height;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(screen.width, screen.height);
  const row = screen.width * 4;
  for (let y = 0; y < screen.height; y++) {
    image.data.set(bytes.subarray(y * row, (y + 1) * row), (screen.height - 1 - y) * row);
  }
  for (let alpha = 3; alpha < image.data.length; alpha += 4) image.data[alpha] = 255;
  context.putImageData(image, 0, 0);
  return { view: 'seen', png: canvas.toDataURL('image/png'), width: screen.width, height: screen.height };
}

/** The line held in `view`, read and pictured. */
async function lineIn(lab: Lab, options: AimLineOptions, view: ViewMode, planted: boolean):
  Promise<{ seen: Seen; moment: Pictured }> {
  const at = options.fixture.at ?? STANDS;
  const facing = Math.atan2(at[1], -at[0]);
  await lab.setup({ ...options.fixture, at, facing, view, nocked: true });
  const hero = lab.player;
  const ahead = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const aim = hero.pos.clone().addScaledVector(ahead, AIM_AHEAD);
  await lab.step(HOLD_FRAMES, () => holding(aim));
  const paths = laserPaths();
  if (!paths.length) throw new Error(`lab: ${view}: the draw showed no aim line`);

  const frame = renderer.frameRect();
  const screen = { width: frame.width, height: frame.height };
  const meshes = lineMeshes().filter((mesh) => mesh.visible);
  if (planted) meshes.forEach(plantPackedNormal);
  const { shown, plain } = drawnBoth(lab, screen, meshes);
  const points = paths.flatMap((path) => pathOnScreen(path.pts, screen));
  const ends = paths.flatMap((path) => (path.end ? [onScreen(path.end, screen)] : [])).filter((end) => end !== null);
  const seen = readLine(litBetween(shown, plain, LIT_RISE).pixels, points, ends, screen);
  if (!seen.points) throw new Error(`lab: ${view}: none of the aim line's path is in the frame`);
  const moment = { label: `${view}: the aim line`, tiles: [tileOf(shown, screen)], notes: [lineOf(view, seen)] };
  return { seen, moment };
}

const lineOf = (view: string, seen: Seen): string => `${view}: lit on ${percent(seen.litShare)} of its path, `
  + `${seen.width.toFixed(1)} px wide, ${percent(seen.awayShare)} of its ${seen.pixels} pixels away from it`;

/** Each view's aim line, and with `canary` each again with the fault the engine's packed normals made. */
export async function aimLine(lab: Lab, options: AimLineOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  for (const view of options.views) {
    const { seen, moment } = await lineIn(lab, options, view, false);
    lines.push(lineOf(view, seen));
    problems.push(...faultsOf(seen, view).map((fault) => `${view}: ${fault}`));
    moments.push(moment);
    if (!options.canary || !PLANTED_IN.includes(view)) continue;
    const planted = await lineIn(lab, options, view, true);
    const caught = faultsOf(planted.seen, view);
    lines.push(`canary ${lineOf(view, planted.seen)}: ${caught.length ? 'caught' : 'MISSED'}`);
    if (!caught.length) problems.push(`${view}: the canary was missed`);
  }
  return { text: lines.join('\n'), problems, moments };
}
