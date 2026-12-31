// `lab trialzoom`: the wheel turned in from where the zoom starts, in each place a player stands (a run in the crypt
// and in the Thornwood, the village, the Trials' Stone Chamber and the Guardian's Deep), from above and over the
// shoulder, the camera's distance read before and after. From play, in the chamber: "cannot zoom in the camera in top
// down": its room held the top view's zoom from 0.75 out and he came in at 0.75, so the wheel took it nowhere toward
// him (the Deep's from 0.95, the tunnel's from 0.6). A pinch zooms through the same `zoomBy` (ui/touch.ts), so the
// wheel stands for both.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import type { ViewMode } from '../../../src/core/renderer';
import * as renderer from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { CAMERA } from '../../../src/data/balance';
import { HOUSES } from '../../../src/data/houses';
import type { BiomeId } from '../../../src/data/biomes';
import { villageObject } from '../../../src/game/village';
import { intoRoomNow, leaveRoom } from '../../../src/game/rooms';
import { stand } from './houses';
import { toVillage } from './village';
import { builtRoom } from './roomFrame';
import { OUTSIDE_MOST, outsideFrom, outsideLine } from './trialOutside';
import { COVERED_MOST, coverStands, coveredFrom, coveredLine } from './trialCovered';
import { settledView } from './trialOutside';
import { TUNNEL } from '../../../src/world/trials/shape';
import { type Mesh, Vec3 } from '../../../src/engine/api/index.ts';
import * as cavern from '../../../src/world/trials/cavern';
import * as islandLive from '../../../src/world/trials/islandLive';
import { cutAtOnce, fadesFilmed, fadesRead, holdCutFades } from './trialFades';
import { withoutPrompt } from './trialPrompt';

/** `lab trialzoom`'s options: `canary` holds the chamber's zoom from where it starts, as main's room did; `cover`
 *  reads what stands over the island's floor from above alone; `film` films the cut's fades by the stone alone;
 *  `same` reads the tunnel from above at both ends of the zoom alone (`trialZoomSame.ts`). */
export interface TrialZoomOptions {
  canary: boolean; cover: boolean; film?: boolean; same?: boolean; rock?: boolean; spots?: boolean;
  /** with `spots`, its `index`-th share of `count` (from 1), or all of them where null */
  share?: { index: number; count: number } | null;
  /** with `spots`, only those whose name holds it, or all of them where null */
  only?: string | null;
}

const { cameraTargetZoom, holdZoom } = renderer;
/** how far behind his shoulder the camera is coming to, or null on a commit that can't say (an A/B's other side) */
const boomNow = (): number | null => (renderer as { cameraTargetBoom?: () => number }).cameraTargetBoom?.() ?? null;

/** the Guardian's Deep's room */
const DEEP = 'trialsDeep';
/** a notch of the wheel (px), and the frames each is let take */
const NOTCH = 120;
const TURN_FRAMES = 4;
/** the frames the camera is let settle after the turns */
const SETTLE = 60;
/** the notches turned in from the start (a player's first few), and as far as it goes */
const FEW = 3;
const ALL = 20;
/** the least a few notches in must bring the zoom in by (3 notches at `CAMERA.zoomStep` are 0.71 of it) */
const FEW_BRINGS = 0.85;
/** how far past the closest zoom the closest read may be (the camera eases) */
const SLACK = 0.005;

/** What the wheel did in one place and view. */
interface Wheeled { start: number; few: number; most: number }

/** The wheel turned `notches` notches at the window's middle: less than 0 in, toward him, more than 0 out. */
async function wheel(lab: Lab, notches: number): Promise<void> {
  const middle = { x: innerWidth / 2, y: innerHeight / 2 };
  for (let turn = 0; turn < Math.abs(notches); turn++) {
    await lab.wheel(middle, Math.sign(notches) * NOTCH);
    await lab.step(TURN_FRAMES);
  }
  await lab.step(SETTLE);
}

/** The camera's distance in `view` now: the top view's zoom, or the boom behind his shoulder. */
const distance = (view: ViewMode): number => (view === 'top' ? cameraTargetZoom() : boomNow() ?? NaN);

/** The wheel turned in a few notches from where it starts, then as far as it goes, in `view`; the start given back. */
async function wheeledIn(lab: Lab, view: ViewMode): Promise<Wheeled> {
  await lab.useView(view);
  await lab.step(SETTLE);
  const start = distance(view);
  await wheel(lab, -FEW);
  const few = distance(view);
  await wheel(lab, -(ALL - FEW));
  const most = distance(view);
  await wheel(lab, ALL);
  return { start, few, most };
}

/** The line of what the wheel did, and its problems: the wheel in never takes it out; a few notches must bring it
 *  in where it starts past the view's closest (a room's boom starts at its closest, `ROOM_BOOM`), and the top view
 *  must reach the closest zoom there (`closestTop`: the game's, `CAMERA.minZoom`, but where a place holds it
 *  further out). */
function judged(
  where: string, view: ViewMode, read: Wheeled, problems: string[], closestTop = CAMERA.minZoom,
): string {
  const name = view === 'top' ? 'from above, zoom' : 'over the shoulder, boom';
  const fromTo = `from ${read.start.toFixed(2)} to ${read.few.toFixed(2)}`;
  const line = `${where} ${name}: starts ${read.start.toFixed(2)}, ${FEW} notches in ${read.few.toFixed(2)}, `
    + `as far in as it goes ${read.most.toFixed(2)}`;
  if (read.few > read.start + SLACK) problems.push(`${where} ${name}: ${FEW} notches in took it out, ${fromTo}`);
  const closest = view === 'top' ? closestTop : CAMERA.third.minBoom;
  if (read.start > closest + SLACK && !(read.few <= read.start * FEW_BRINGS)) {
    problems.push(`${where} ${name}: ${FEW} notches in took it ${fromTo}`);
  }
  if (view === 'top' && !(read.most <= closestTop + SLACK)) {
    problems.push(`${where} ${name}: the wheel in stopped at ${read.most.toFixed(2)}, short of ${closestTop}`);
  }
  return line;
}

/** The wheel in, from above and over the shoulder, where he stands now. */
async function bothViews(lab: Lab, where: string, lines: string[], problems: string[]): Promise<Wheeled> {
  const top = await wheeledIn(lab, 'top');
  lines.push(judged(where, 'top', top, problems));
  lines.push(judged(where, 'third', await wheeledIn(lab, 'third'), problems));
  await lab.useView('top');
  return top;
}

/** The chamber pictured from above where the zoom starts and a few notches in. */
async function pictured(lab: Lab, moments: Pictured[]): Promise<void> {
  await lab.useView('top');
  await lab.step(SETTLE);
  const start = `the zoom as he comes in: ${cameraTargetZoom().toFixed(2)}`;
  moments.push(await lab.screen('trialzoom-chamber-start', [start]));
  await wheel(lab, -FEW);
  moments.push(await lab.screen('trialzoom-chamber-in', [`${FEW} notches in: ${cameraTargetZoom().toFixed(2)}`]));
  await wheel(lab, FEW);
}

/** What's gathered: the lines, the problems and the moments pictured. */
interface Gathered { lines: string[]; problems: string[]; moments: Pictured[] }

/** The pictures' names of the outermost zoom, by room (a number after each: the worst view first). */
const OUTERMOST = { trials: 'trialzoom-chamber-outermost', [DEEP]: 'trialzoom-deep-outermost' } as const;

/** Room `id` from above with the zoom out as far as it goes, at stands across its island: no frame may show more
 *  than `OUTSIDE_MOST` of what lies outside the cavern (from play, zoomed out in the chamber: "when zoomed out too
 *  far, seeing junk, I think we should remove it"). The `PICTURED` worst views are pictured. */
async function outsideJudged(
  lab: Lab, id: keyof typeof OUTERMOST, where: string, stoneStand: readonly [number, number] | null, out: Gathered,
): Promise<void> {
  await lab.useView('top');
  const reads = await outsideFrom(lab, id, stoneStand, () => wheel(lab, ALL));
  const most = cameraTargetZoom().toFixed(2);
  out.lines.push(`${where}: the zoom out as far as it goes ${most}`);
  for (const read of reads) {
    out.lines.push(outsideLine(where, read));
    if (read.share <= OUTSIDE_MOST) continue;
    const percent = (read.share * 100).toFixed(2);
    const limit = (OUTSIDE_MOST * 100).toFixed(1);
    const looking = Math.round((read.facing * 180) / Math.PI);
    out.problems.push(`${where} from above zoomed out at ${read.stand} looking ${looking}°: ${percent}% outside the `
      + `cavern, over ${limit}%`);
  }
  const shown = reads.filter((read) => read.held === undefined).slice(0, PICTURED);
  for (const [rank, read] of shown.entries()) {
    await stand(lab, read.at, Math.PI);
    await wheel(lab, ALL);
    renderer.faceCamera(read.facing);
    renderer.settleCamera(G.player.pos);
    const looking = Math.round((read.facing * 180) / Math.PI);
    const note = `${where} at ${read.stand} looking ${looking}°, zoomed out to ${most}`;
    out.moments.push(await lab.screen(`${OUTERMOST[id]}-${rank + 1}`, [note]));
  }
}

/** The pictures' names of the floor covered, by room (a number after each: the worst view first). */
const COVERED = { trials: 'trialzoom-chamber-covered', [DEEP]: 'trialzoom-deep-covered' } as const;

/** Room `id` from above with the zoom out as far as it goes, at stands across its island and before its tunnel's
 *  mouth: no frame may show more than `COVERED_MOST` of its island's floor with something stood before it (from play,
 *  before the Waking Stone: "you only fixed part", a tower out in the chasm across a third of the frame). The
 *  `PICTURED` worst views are pictured. */
async function coveredJudged(
  lab: Lab, id: keyof typeof COVERED, where: string, stoneStand: readonly [number, number] | null, out: Gathered,
  pictured = PICTURED,
): Promise<void> {
  await lab.useView('top');
  const stands = coverStands(id, stoneStand, id === 'trials' ? TUNNEL.mouth : null);
  const reads = await coveredFrom(lab, id, stands, () => wheel(lab, ALL));
  for (const read of reads) {
    out.lines.push(coveredLine(where, read));
    if (read.share <= COVERED_MOST) continue;
    const looking = Math.round((read.facing * 180) / Math.PI);
    out.problems.push(`${where} from above zoomed out at ${read.stand} looking ${looking}°: `
      + `${(read.share * 100).toFixed(2)}% of the island's floor covered, over ${(COVERED_MOST * 100).toFixed(1)}%`);
  }
  for (const [rank, read] of reads.slice(0, pictured).entries()) {
    await stand(lab, read.at, Math.PI);
    await wheel(lab, ALL);
    renderer.faceCamera(read.facing);
    renderer.settleCamera(G.player.pos);
    const looking = Math.round((read.facing * 180) / Math.PI);
    const note = `${where} at ${read.stand} looking ${looking}°, ${(read.share * 100).toFixed(2)}% covered`;
    out.moments.push(await lab.screen(`${COVERED[id]}-${rank + 1}`, [note]));
  }
}

/** The tunnel's closest zoom from above, where the commit holds one (`TUNNEL_ZOOM`: over its walls' tops), else the
 *  game's. */
function tunnelClosest(): number {
  const held = (islandLive as { TUNNEL_ZOOM?: { least: number } }).TUNNEL_ZOOM;
  return held?.least ?? CAMERA.minZoom;
}

/** The rock's switch to the houses' rule from above (`ROCK_COVER`, where the commit has it). */
const rockCover = (islandLive as { ROCK_COVER?: { on: boolean } }).ROCK_COVER;

/** Runs `work` with the rock cut by the room's own slices from above, the houses' rule off for it, and puts the
 *  rule back after. The canaries of the zoom out and of the old cut plant faults of that cut: with the rule on, the
 *  rock's slices are never cut from above, and both read nothing planted (the rule's own canaries are `--rock`'s
 *  and `--same`'s). */
async function withRoomsOwnCut<T>(lab: Lab, work: () => Promise<T>): Promise<T> {
  const was = rockCover?.on;
  if (rockCover) rockCover.on = false;
  await lab.step(SETTLE);
  try {
    return await work();
  } finally {
    if (rockCover && was !== undefined) rockCover.on = was;
  }
}

/** where the old cut's canary is read: its pictures and problems kept apart from the chamber's own */
const OLD_CUT = 'the chamber, its walls cut as before';

/** The chamber from above with its walls cut as they were (`SLICE_CUT_OLD`, where the commit has it), which must
 *  cover the floor (before the stone, the front's rock over 47% of the frame). */
async function oldCutCaught(lab: Lab, stoneStand: readonly [number, number]): Promise<boolean> {
  const hold = (cavern as { SLICE_CUT_OLD?: { on: boolean } }).SLICE_CUT_OLD;
  if (!hold) return false;
  const seen: Gathered = { lines: [], problems: [], moments: [] };
  intoRoomNow('trials');
  await lab.step(SETTLE);
  hold.on = true;
  try {
    await coveredJudged(lab, 'trials', OLD_CUT, stoneStand, seen, 0);
  } finally {
    hold.on = false;
  }
  return seen.problems.length > 0;
}

/** how many of a room's worst views are pictured: one alone hid a view as bad as it, turned another way */
const PICTURED = 3;

/** A view from above a play report showed, pictured as it stands whatever it reads: where he stands, the way the
 *  camera looks (rad) and what was reported there. */
interface Reported { at: readonly [number, number]; facing: number; note: string }

/** The chamber's views from above zoomed out that play reported, beside the stone's stand (`reportedViews`). */
function reportedViews(stoneStand: readonly [number, number]): Reported[] {
  return [
    { at: stoneStand, facing: Math.PI, note: 'before the stone, looking 180°: "you only fixed part"' },
    { at: [-4, TUNNEL.mouth - 3], facing: (3 * Math.PI) / 2, note: 'beside the mouth, looking 270°: "also bug"' },
    {
      at: [0, TUNNEL.stairs[1] + 0.3],
      facing: Math.PI,
      note: 'at the steps\' head in the tunnel, looking 180°: "what is chamber black?"',
    },
    {
      at: [0.5, TUNNEL.mouth - 2.5],
      facing: Math.PI,
      note: 'walking to the mouth, looking 180°: "I see this, I walk down and end up here"',
    },
    {
      at: [-5, TUNNEL.mouth - 4],
      facing: Math.PI,
      note: 'beside the front wall, looking 180°: "I should see obstacles too... semi transparent"',
    },
  ];
}

/** the frames a reported view is let take for the chamber to ease in from the tunnel (a second at 60) */
const REVEAL_FRAMES = 60;

/** The views play reported in the chamber, pictured from above zoomed out (named alike on every commit, so `--ab`
 *  pairs them). */
async function reportedPictured(lab: Lab, stoneStand: readonly [number, number], out: Gathered): Promise<void> {
  await lab.useView('top');
  for (const [rank, view] of reportedViews(stoneStand).entries()) {
    await stand(lab, view.at, Math.PI);
    await wheel(lab, ALL);
    renderer.faceCamera(view.facing);
    await settledView(lab);
    // (the chamber eases in as his place opens onto it, `REVEAL.rate` a second)
    await lab.step(REVEAL_FRAMES);
    const ghosts = ghostsShown();
    out.lines.push(`${view.note.split(':')[0]}: ${ghosts}`);
    out.moments.push(await lab.screen(`trialzoom-reported-${rank + 1}`, [view.note, ghosts]));
  }
}

/** The cut walls' ghosts shown now (`wallGhost.ts`), each by its slice, its triangles and the heights it spans. */
function ghostsShown(): string {
  const shown: string[] = [];
  builtRoom('trials').group.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.name.endsWith(' ghost') || !mesh.visible) return;
    const geometry = mesh.geometry;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const triangles = geometry.getAttribute('position').count / 3;
    const span = box
      ? `y ${box.min.y.toFixed(1)} to ${box.max.y.toFixed(1)}, x ${box.min.x.toFixed(1)} to ${
        box.max.x.toFixed(1)
      }, z ${
        box.min.z.toFixed(1)
      } to ${
        box.max.z.toFixed(1)
      }`
      : 'no box';
    shown.push(`${mesh.name.replace(' ghost', '')} (${triangles} triangles, ${span})`);
  });
  return shown.length === 0 ? 'no wall ghost shown' : `ghosts shown: ${shown.join(', ')}`;
}

/** His own camera's distances: the top view's zoom and the boom over his shoulder. */
interface Own { zoom: number; boom: number | null }

/** Out of the Trials by the way up: his own zoom and boom, as he had them in the village, given back. */
async function givenBack(lab: Lab, own: Own, problems: string[]): Promise<string> {
  leaveRoom();
  await lab.step(SETTLE);
  const now = { zoom: cameraTargetZoom(), boom: boomNow() };
  if (Math.abs(now.zoom - own.zoom) > 1e-6) {
    problems.push(`out again, the zoom is ${now.zoom.toFixed(3)}, not his ${own.zoom.toFixed(3)}`);
  }
  if (own.boom !== null && now.boom !== null && Math.abs(now.boom - own.boom) > 1e-6) {
    problems.push(`out again, the boom is ${now.boom.toFixed(3)}, not his ${own.boom.toFixed(3)}`);
  }
  return `out again: zoom ${now.zoom.toFixed(2)} (his ${own.zoom.toFixed(2)}), boom ${now.boom?.toFixed(2) ?? '?'} `
    + `(his ${own.boom?.toFixed(2) ?? '?'})`;
}

/** how far out main's chamber let the zoom go, the canary's: its eye rose over the walls' top (31 m) */
const MAIN_MOST = 1.3;

/** By the stone over his shoulder, the view taken up above: the cut's fades read (`trialFades.ts`), and with
 *  `canary` read again with everything cut at once, which must be caught. */
async function fadesJudged(
  lab: Lab,
  stoneStand: readonly [number, number],
  canary: boolean,
  out: Gathered
): Promise<void> {
  const read = async (what: string): Promise<string[]> => {
    await lab.useView('third');
    await stand(lab, stoneStand, Math.PI);
    await settledView(lab);
    await lab.step(SETTLE);
    const fades = await fadesRead(lab, what);
    out.lines.push(...fades.lines);
    return fades.problems;
  };
  // (the check's own read, the fades let go: the rest of the command reads the cut settled, `cutAtOnce`)
  holdCutFades(false);
  try {
    out.problems.push(...await read('the chamber'));
  } finally {
    holdCutFades(true);
  }
  if (!canary) return;
  const caught = (await read('canary, the cut at once')).length > 0;
  out.lines.push(`canary: the cut at once ${caught ? 'caught' : 'missed'}`);
  if (!caught) out.problems.push('canary missed: the cut at once read as fading');
}

/** the frames `--film` films him walking, and its walk: from the steps' head in the tunnel out past its mouth */
const FILM_FRAMES = 300;
const FILM_WALK = { from: [0, TUNNEL.stairs[1] + 0.3], to: [0.5, TUNNEL.mouth - 4] } as const;

/** From above, zoomed out, him walked from the steps' head out through the mouth, filmed (`fadesFilmed`): the
 *  play report's walk, where the arch showed and hid in a frame. */
async function fadesFilm(lab: Lab): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  await lab.useView('top');
  await stand(lab, FILM_WALK.from, Math.PI);
  await wheel(lab, ALL);
  renderer.faceCamera(Math.PI);
  await settledView(lab);
  await lab.step(SETTLE);
  const [x, z] = FILM_WALK.to;
  G.player.walkTo = new Vec3(x, G.player.pos.y, z);
  const moments = await fadesFilmed(lab, 0, FILM_FRAMES);
  leaveRoom();
  await lab.step(SETTLE);
  return { text: `the walk out of the tunnel from above: ${moments.length} pictures`, problems: [], moments };
}

/** The chamber and the Deep from above, zoomed out: what stands over their island's floor, alone. */
async function coverAlone(lab: Lab, out: Gathered, canary: boolean): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialzoom: the chamber has no stone');
  await fadesJudged(lab, stone.stand, canary, out);
  await coveredJudged(lab, 'trials', 'the chamber', stone.stand, out);
  await reportedPictured(lab, stone.stand, out);
  if (!G.arena.roomIsBuilt(DEEP)) await G.arena.buildRoom(DEEP);
  intoRoomNow(DEEP);
  await lab.step(SETTLE);
  await coveredJudged(lab, DEEP, 'the Deep', null, out);
  intoRoomNow('trials');
  await lab.step(10);
  leaveRoom();
  await lab.step(SETTLE);
  return { text: out.lines.join('\n'), problems: out.problems, moments: out.moments };
}

/** `lab trialzoom`: the zoom wheeled in and out, and what the cut shows from above, read settled (`cutAtOnce`). */
export async function trialZoom(lab: Lab, options: TrialZoomOptions): Promise<Report> {
  return withoutPrompt(() => cutAtOnce(() => zoomRead(lab, options)));
}

async function zoomRead(lab: Lab, options: TrialZoomOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  lab.drawing = true;
  if (options.film) return fadesFilm(lab);
  if (options.cover) return coverAlone(lab, { lines, problems, moments }, options.canary);
  if (options.same) return (await import('./trialZoomSame')).zoomSame(lab, options.canary);
  if (options.rock) return (await import('./trialZoomRock')).zoomRock(lab, options.canary);
  if (options.spots) {
    const { trialSpots } = await import('./trialSpots');
    return trialSpots(lab, options.canary, options.share ?? null, options.only ?? null);
  }
  const was = G.arena.biome;
  for (const biome of ['crypt', 'forest'] as BiomeId[]) {
    if (G.arena.biome !== biome) G.arena.setBiome(biome);
    await bothViews(lab, `a run in the ${biome}`, lines, problems);
  }
  if (G.arena.biome !== was) G.arena.setBiome(was);
  await toVillage(lab);
  await bothViews(lab, 'the village', lines, problems);
  if (!builtRoom('trials')) {
    return { text: lines.join('\n'), problems: [...problems, 'no stone chamber in this tree'] };
  }
  const own: Own = { zoom: cameraTargetZoom(), boom: boomNow() };
  await intoChamber(lab);
  await lab.useView('top');
  await lab.step(SETTLE);
  lines.push(judged('the tunnel', 'top', await wheeledIn(lab, 'top'), problems, tunnelClosest()));
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialzoom: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await pictured(lab, moments);
  // (the canary: the chamber's zoom as main's was, held from where it starts and out to 1.3, which must be found;
  // put on the room's own data, as the room holds it again whenever he leaves the tunnel: held by hand alone, the
  // outside's first stand round the island, in the tunnel, gave the room's own back and 1.3 went unseen)
  const canaryAt = problems.length;
  const chamber = HOUSES.trials as { zoom?: { least: number; most: number; start?: number } };
  const zoomed = chamber.zoom;
  if (options.canary) {
    chamber.zoom = { least: cameraTargetZoom(), most: MAIN_MOST };
    holdZoom(chamber.zoom);
  }
  const chamberRead = async (): Promise<void> => {
    await bothViews(lab, 'the chamber', lines, problems);
    await outsideJudged(lab, 'trials', 'the chamber', stone.stand, { lines, problems, moments });
    await coveredJudged(lab, 'trials', 'the chamber', stone.stand, { lines, problems, moments });
    if (!options.canary) await reportedPictured(lab, stone.stand, { lines, problems, moments });
  };
  try {
    await (options.canary ? withRoomsOwnCut(lab, chamberRead) : chamberRead());
  } finally {
    chamber.zoom = zoomed;
    holdZoom(zoomed ?? null);
  }
  const ofCanary = problems.slice(canaryAt).filter((p) => p.startsWith('the chamber from above'));
  const caughtIn = ofCanary.some((p) => p.includes('notches in'));
  const caughtOut = ofCanary.some((p) => p.includes('zoomed out'));
  if (!G.arena.roomIsBuilt(DEEP)) await G.arena.buildRoom(DEEP);
  intoRoomNow(DEEP);
  await lab.step(SETTLE);
  await bothViews(lab, 'the Deep', lines, problems);
  await outsideJudged(lab, DEEP, 'the Deep', null, { lines, problems, moments });
  await coveredJudged(lab, DEEP, 'the Deep', null, { lines, problems, moments });
  const caughtCut = options.canary && await withRoomsOwnCut(lab, () => oldCutCaught(lab, stone.stand));
  intoRoomNow('trials');
  await lab.step(10);
  lines.push(await givenBack(lab, own, problems));
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  lines.push(`canary: the walls cut by their foot alone, as they were, ${caughtCut ? 'caught' : 'missed'}`);
  lines.push(`canary: the chamber's zoom held from its start ${caughtIn ? 'caught' : 'missed'}`);
  lines.push(`canary: the chamber's zoom out to 1.3, as it was, ${caughtOut ? 'caught' : 'missed'}`);
  const rest = problems.filter((p) => !p.startsWith('the chamber from above'));
  if (!caughtIn) rest.push('canary missed: the chamber held from its start went unseen');
  if (!caughtOut) rest.push('canary missed: the chamber zoomed out to 1.3 showed nothing outside');
  if (!caughtCut) rest.push('canary missed: the walls cut by their foot alone covered none of the floor');
  return { text: lines.join('\n'), problems: rest, moments };
}
