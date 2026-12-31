// `lab perf --coming <foe>`: a crowd of one kind of foe risen in a block ahead of the hero and walking at him, every
// one in the camera's view, the hero unhurt so the crowd stays on him (from the owner, #1149: "an honest scene where
// we are looking at foes moving towards player, so they're all in the view... use mossback or husks"). The phase
// times its frames as `perf` times any phase; this module rises the crowd and counts the foes the camera sees.
import { Vec3 } from './sceneApi.ts';
import type { Clip, Lab, Pictured } from './lab';
import type { EnemyId } from '../../../src/data/enemies';
import type { Enemy } from '../../../src/entities/enemy';
import { ENEMIES } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { heroUnhurt } from './crowdTimes';
import { holdZoom } from '../../../src/core/renderer';
import { readOpaque } from './pixels';

/** the block's nearest row ahead of the hero (m): close enough that the far rows stay in the top view */
const NEAREST_ROW = 3.5;
/** the room a foe is given in the block, in its radii: they rise apart, not pushed out of each other */
const ROOM_IN_RADII = 2.4;
/** the block four times as wide as deep: the top view sees farther across than up the screen */
const WIDE_TO_DEEP = 4;
/** the frames given to a foe's rising before the crowd is timed (s at most) */
const RISE_WAIT = 300;
/** the top view's zoom raised by this much a try until the whole crowd is in view, and the most it's raised to (the
 *  camera's far plane, 300 m, is 10 times its distance at 1) */
const ZOOM_STEP = 1.1;
const ZOOM_MOST = 9;

/** The crowd risen, and what puts the hero's hurt back. */
export interface Coming {
  foes: Enemy[];
  /** the top view's zoom the crowd was seen whole at: 1 is the game's own, more is further out */
  zoom: number;
  back: () => void;
}

/** `count` foes of `kind` risen in a block up the screen from the hero, and the hero made unhurt. */
export async function crowdComing(lab: Lab, kind: EnemyId, count: number): Promise<Coming> {
  if (!(kind in ENEMIES)) throw new Error(`perf --coming: no foe called ${kind}`);
  const hero = G.player;
  const room = ENEMIES[kind].radius * ROOM_IN_RADII;
  const columns = columnsFor(count);
  const ahead = upTheScreen();
  const side = new Vec3(ahead.z, 0, -ahead.x);
  const foes = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const column = i % columns - (columns - 1) / 2;
    const at = hero.pos.clone()
      .addScaledVector(ahead, NEAREST_ROW + row * room)
      .addScaledVector(side, column * room);
    return lab.spawnFoe(kind, at);
  });
  const hurtBack = heroUnhurt();
  const back = (): void => {
    hurtBack();
    holdZoom(null);
  };
  try {
    await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_WAIT, 'the crowd never rose');
    const zoom = await zoomToSeeAll(lab, foes);
    return { foes, zoom, back };
  } catch (error) {
    back();
    throw error;
  }
}

/** the rings of a crowd closed round the hero: from this far off him to this far off the arena's middle (m) */
const RING_FROM = 4;
const RING_TO = 25;
/** the frames the crowd is given to close in on him, none of them drawn */
const CLOSE_IN_FRAMES = 240;

/**
 * `count` foes of `kind` risen in rings round the hero, as the dev panel spawns them, and closed in on him: what a
 * cast in the middle of a thousand costs (from the owner, report FV7F-4FE7: "1000 foes exceed 12ms CPU/frame", the
 * worst of it a Maelstrom with nearly all of them alive). The view's zoom is left as it is.
 */
export async function crowdClosedIn(lab: Lab, kind: EnemyId, count: number): Promise<Coming> {
  if (!(kind in ENEMIES)) throw new Error(`perf --coming: no foe called ${kind}`);
  const hero = G.player;
  const room = ENEMIES[kind].radius * ROOM_IN_RADII;
  const rings = Math.max(1, Math.floor((RING_TO - RING_FROM) / room));
  const foes: Enemy[] = [];
  // (a crowd wider than the arena begins again at the nearest ring, half a place round: they push each other apart)
  for (let ring = 0; foes.length < count; ring++) {
    const radius = RING_FROM + (ring % rings) * room;
    const places = Math.max(1, Math.floor(2 * Math.PI * radius / room));
    const turned = Math.floor(ring / rings) * Math.PI / places;
    for (let place = 0; place < places && foes.length < count; place++) {
      const way = (place / places) * 2 * Math.PI + turned;
      foes.push(
        lab.spawnFoe(kind, hero.pos.clone().add(new Vec3(Math.sin(way), 0, Math.cos(way)).multiplyScalar(radius)))
      );
    }
  }
  const back = heroUnhurt();
  try {
    await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_WAIT, 'the crowd never rose');
    const drawing = lab.drawing;
    lab.drawing = false;
    await lab.step(CLOSE_IN_FRAMES);
    lab.drawing = drawing;
    return { foes, zoom: 1, back };
  } catch (error) {
    back();
    throw error;
  }
}

/** The living foes and how many the camera sees, and of those it doesn't, how many are past each edge. */
export interface Seen {
  alive: number;
  seen: number;
  past: { left: number; right: number; top: number; bottom: number };
}

/** How many foes stand in each of the block's rows. */
function columnsFor(count: number): number {
  return Math.max(1, Math.ceil(Math.sqrt(count * WIDE_TO_DEEP)));
}

/** The top view held at the least zoom from the game's own (1) out that sees every foe, raised a step a frame: a
 *  crowd past some 200 mossbacks doesn't fit the game's own view at 1920x1080. Returns the zoom held. */
async function zoomToSeeAll(lab: Lab, foes: Enemy[]): Promise<number> {
  let zoom = 1;
  for (;;) {
    holdZoom({ least: zoom, most: zoom });
    await lab.step(1);
    const { alive, seen } = foesSeen(foes);
    if (seen === alive || zoom >= ZOOM_MOST) return zoom;
    zoom = Math.min(ZOOM_MOST, zoom * ZOOM_STEP);
  }
}

/** The way along the ground the camera looks: up the screen from the hero, in any view (his facing pointed down
 *  it in the top view, and half the block stood past the screen's bottom). */
function upTheScreen(): Vec3 {
  const looking = G.camera.getWorldDirection(new Vec3());
  looking.y = 0;
  return looking.normalize();
}

/** How many of the living foes the camera sees: each one's middle inside the view's edges, in front of it. */
export function foesSeen(foes: Enemy[]): Seen {
  const camera = G.camera;
  const middle = new Vec3();
  let alive = 0;
  let seen = 0;
  const past = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const foe of foes) {
    if (!foe.alive) continue;
    alive++;
    middle.set(foe.pos.x, foe.pos.y + foe.height * 0.5, foe.pos.z).project(camera);
    const inside = Math.abs(middle.x) <= 1 && Math.abs(middle.y) <= 1 && middle.z < 1;
    if (inside) seen++;
    if (middle.x < -1) past.left++;
    if (middle.x > 1) past.right++;
    if (middle.y > 1) past.top++;
    if (middle.y < -1) past.bottom++;
  }
  return { alive, seen, past };
}

/** a close-up's size on the screen (css px): a quarter of a 1920x1080 window each way */
const CLOSE_UP = { width: 480, height: 270 };
/** one foe's close-up: a box round it this many times its width on the screen, at least and at most this wide
 *  (css px), pictured this wide whatever its size (a mossback's box is 100 px, pictured 4 times its pixels) */
const ONE_FOE_ROOM = 2.2;
const ONE_FOE_LEAST = 100;
const ONE_FOE_MOST = 320;
const ONE_FOE_PICTURED = 400;
/** where on the screen (-1 to 1 each way) the single foes are looked for, at the game's own zoom: one just up the
 *  screen from the hero, one near its top, each clear of the HUD (the wave's badge at the top's middle, the
 *  minimap at its right). Zoomed out for a crowd of thousands, a foe is some 20 px and the canopy hides most. */
const NEAR_HERO = { x: 0.2, y: 0.3 };
const UP_THE_SCREEN = { x: -0.35, y: 0.7 };

/** The crowd as the player sees it before it walks: the whole screen, then close-ups on its nearest row's middle and
 *  its farthest row's, where each detail of a swarm's look is drawn (live rigs near the hero, its tiers further),
 *  at the zoom the run holds; then one foe near the hero and one up the screen, magnified, at the game's own zoom,
 *  the zoom the run holds put back after. */
export async function crowdPictures(lab: Lab, crowd: Coming, kind: EnemyId): Promise<Pictured[]> {
  const count = crowd.foes.length;
  const columns = columnsFor(count);
  const nearMiddle = crowd.foes[Math.min(count - 1, Math.floor(columns / 2))];
  const lastRow = Math.floor((count - 1) / columns) * columns;
  const farMiddle = crowd.foes[Math.min(count - 1, lastRow + Math.floor(columns / 2))];
  const zoom = `the top view's zoom ${crowd.zoom.toFixed(2)}`;
  const zoomed = [
    await lab.screen(`${count} ${kind}s`, [zoom]),
    await lab.screen(`${count} ${kind}s, the nearest row`, [zoom], closeUpAt(nearMiddle)),
    await lab.screen(`${count} ${kind}s, the farthest row`, [zoom], closeUpAt(farMiddle)),
  ];
  holdZoom({ least: 1, most: 1 });
  await lab.step(1);
  const near = oneFoe(nearestOnScreen(crowd.foes, NEAR_HERO));
  const up = oneFoe(nearestOnScreen(crowd.foes, UP_THE_SCREEN));
  const single = [
    await lab.screen(`${count} ${kind}s, one near the hero`, oneFoeNotes(near), near),
    await lab.screen(`${count} ${kind}s, one up the screen`, oneFoeNotes(up), up),
  ];
  holdZoom({ least: crowd.zoom, most: crowd.zoom });
  await lab.step(1);
  return [...zoomed, ...single];
}

/** `perf --one-foe`'s two foes: the one nearest the hero's spot that is drawn whole (a live rig, textured) and the
 *  nearest that is a crowd copy (drawn by the swarm in its palette's flat colours), each with its colour read. */
export interface WholeAndCopy {
  moments: Pictured[];
  lines: string[];
}

/** the share of a foe's width on the screen read for its colour, a square at its middle: its body, not the ground
 *  round it */
const BODY_SHARE = 0.4;

/** `perf --one-foe`: at the game's own zoom, the foe near the hero drawn whole and the nearest crowd copy, each
 *  pictured and the colour of its body's middle read off the frame (from the owner: "why both on main and this
 *  branch some brutes are not textured?": the copies' flat colour against the textured model's), the zoom the run
 *  holds put back after. */
export async function wholeAndCopy(lab: Lab, crowd: Coming, kind: EnemyId): Promise<WholeAndCopy> {
  holdZoom({ least: 1, most: 1 });
  await lab.step(1);
  const ways: { name: string; drawnWhole: boolean }[] = [
    { name: 'drawn whole', drawnWhole: true },
    { name: 'a crowd copy', drawnWhole: false },
  ];
  const found = ways.map((way) => {
    const foe = nearestOrNone(crowd.foes, NEAR_HERO, (each) => drawnWhole(each) === way.drawnWhole);
    return { ...way, foe, colour: foe ? bodyColour(foe) : 'none in the crowd' };
  });
  const moments: Pictured[] = [];
  for (const { name, foe, colour } of found) {
    if (!foe) continue;
    const box = oneFoe(foe);
    moments.push(await lab.screen(`${crowd.foes.length} ${kind}s, ${name}`, [...oneFoeNotes(box), colour], box));
  }
  holdZoom({ least: crowd.zoom, most: crowd.zoom });
  await lab.step(1);
  return { moments, lines: found.map(({ name, colour }) => `${name}: ${colour}`) };
}

/** Whether a foe is drawn whole, its own rig and textured materials, this frame: not handed to the swarm. The
 *  game's own state (`Enemy.inSwarm`, private), not its wish: the nearest foes are featured
 *  (`isFeaturedLive`), and one whose kind's pool of rigs is spent stays in the swarm. */
function drawnWhole(foe: Enemy): boolean {
  return !(foe as unknown as { inSwarm: boolean }).inSwarm;
}

/** The mean colour of a foe's body's middle as the frame shows it (a square `BODY_SHARE` of its width on the
 *  screen), as sRGB hex and its brightness (0 to 1). Read in the task that drew the frame. */
function bodyColour(foe: Enemy): string {
  const side = Math.max(4, Math.round(widthOnScreen(foe) * BODY_SHARE));
  const box = boxRound(foe, side, side);
  const image = readOpaque({ left: box.x, top: box.y, width: box.width, height: box.height });
  const sums = [0, 0, 0];
  const pixels = image.data.length / 4;
  for (let at = 0; at < image.data.length; at += 4) {
    sums[0] += image.data[at];
    sums[1] += image.data[at + 1];
    sums[2] += image.data[at + 2];
  }
  const mean = sums.map((sum) => Math.round(sum / pixels));
  const hex = mean.map((part) => part.toString(16).padStart(2, '0')).join('');
  const bright = (0.2126 * mean[0] + 0.7152 * mean[1] + 0.0722 * mean[2]) / 255;
  return `#${hex}, brightness ${bright.toFixed(2)}`;
}

/** A single foe's picture's notes: the zoom it was taken at, and how many times its pixels it was pictured. */
function oneFoeNotes(clip: Clip): string[] {
  return [`the game's own zoom`, `x${(clip.magnify ?? 1).toFixed(1)}`];
}

/** The living foe whose middle the camera shows nearest `spot` (the screen from -1 to 1 each way, up positive),
 *  of those `taken` takes. */
function nearestOnScreen(
  foes: Enemy[],
  spot: { x: number; y: number },
  taken: (foe: Enemy) => boolean = () => true,
): Enemy {
  const middle = new Vec3();
  let best: Enemy | undefined;
  let bestApart = Infinity;
  for (const foe of foes) {
    if (!foe.alive || !taken(foe)) continue;
    middle.set(foe.pos.x, foe.pos.y + foe.height * 0.5, foe.pos.z).project(G.camera);
    const apart = Math.hypot(middle.x - spot.x, middle.y - spot.y);
    if (middle.z < 1 && apart < bestApart) {
      best = foe;
      bestApart = apart;
    }
  }
  if (!best) throw new Error('perf --pictures: no foe on the screen');
  return best;
}

/** As `nearestOnScreen`, or none where no foe `taken` takes is on the screen. */
function nearestOrNone(
  foes: Enemy[],
  spot: { x: number; y: number },
  taken: (foe: Enemy) => boolean,
): Enemy | undefined {
  return foes.some((foe) => foe.alive && taken(foe)) ? nearestOnScreen(foes, spot, taken) : undefined;
}

/** A close-up's box on the screen round a foe's middle, kept inside the window. */
function closeUpAt(foe: Enemy): Clip {
  return boxRound(foe, CLOSE_UP.width, CLOSE_UP.height);
}

/** One foe magnified: a box round its middle as the player sees it, sized by its width on the screen and pictured
 *  `ONE_FOE_PICTURED` px wide (the frame as drawn, not a camera moved up to it, which would change which detail
 *  draws it): a Cinder Brute's box is wider than a mossback's, each pictured at one size. */
function oneFoe(foe: Enemy): Clip {
  const wide = Math.round(Math.min(ONE_FOE_MOST, Math.max(ONE_FOE_LEAST, widthOnScreen(foe) * ONE_FOE_ROOM)));
  return { ...boxRound(foe, wide, wide), magnify: ONE_FOE_PICTURED / wide };
}

/** How wide a foe stands on the screen (css px): its body's breadth across the view, at its middle. */
function widthOnScreen(foe: Enemy): number {
  const middle = new Vec3(foe.pos.x, foe.pos.y + foe.height * 0.5, foe.pos.z);
  const across = new Vec3().setFromMatrixColumn(G.camera.matrixWorld, 0).multiplyScalar(foe.radius);
  const left = middle.clone().sub(across).project(G.camera);
  const right = middle.clone().add(across).project(G.camera);
  return Math.hypot(right.x - left.x, right.y - left.y) / 2 * window.innerWidth;
}

/** A box `width` by `height` (css px) round a foe's middle on the screen, kept inside the window. */
function boxRound(foe: Enemy, width: number, height: number): Clip {
  const middle = new Vec3(foe.pos.x, foe.pos.y + foe.height * 0.5, foe.pos.z).project(G.camera);
  const x = (middle.x + 1) / 2 * window.innerWidth - width / 2;
  const y = (1 - middle.y) / 2 * window.innerHeight - height / 2;
  const left = Math.min(Math.max(0, x), window.innerWidth - width);
  const top = Math.min(Math.max(0, y), window.innerHeight - height);
  return { x: left, y: top, width, height };
}
