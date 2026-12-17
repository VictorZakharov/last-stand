// `lab trialzoom`: the wheel turned in from where the zoom starts, in each place a player stands (a run in the crypt
// and in the Thornwood, the village, the Trials' Stone Chamber and the Guardian's Deep), from above and over the
// shoulder, the camera's distance read before and after. From play, in the chamber: "cannot zoom in the camera in top
// down": its room held the top view's zoom from 0.75 out and he came in at 0.75, so the wheel took it nowhere toward
// him (the Deep's from 0.95, the tunnel's from 0.6). A pinch zooms through the same `zoomBy` (ui/touch.ts), so the
// wheel stands for both.
import type { Lab, Pictured, Report } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import * as renderer from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { CAMERA } from '../../../src/data/balance';
import type { BiomeId } from '../../../src/data/biomes';
import { villageObject } from '../../../src/game/village';
import { intoRoomNow, leaveRoom } from '../../../src/game/rooms';
import { stand } from './houses';
import { toVillage } from './village';
import { intoChamber } from './trialTunnel';
import { builtRoom } from './roomFrame';

/** `lab trialzoom`'s options: `canary` holds the chamber's zoom from where it starts, as main's room did. */
export interface TrialZoomOptions { canary: boolean }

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
 *  must reach the game's closest zoom (`CAMERA.minZoom`). */
function judged(where: string, view: ViewMode, read: Wheeled, problems: string[]): string {
  const name = view === 'top' ? 'from above, zoom' : 'over the shoulder, boom';
  const fromTo = `from ${read.start.toFixed(2)} to ${read.few.toFixed(2)}`;
  const line = `${where} ${name}: starts ${read.start.toFixed(2)}, ${FEW} notches in ${read.few.toFixed(2)}, `
    + `as far in as it goes ${read.most.toFixed(2)}`;
  if (read.few > read.start + SLACK) problems.push(`${where} ${name}: ${FEW} notches in took it out, ${fromTo}`);
  const closest = view === 'top' ? CAMERA.minZoom : CAMERA.third.minBoom;
  if (read.start > closest + SLACK && !(read.few <= read.start * FEW_BRINGS)) {
    problems.push(`${where} ${name}: ${FEW} notches in took it ${fromTo}`);
  }
  if (view === 'top' && !(read.most <= CAMERA.minZoom + SLACK)) {
    problems.push(`${where} ${name}: the wheel in stopped at ${read.most.toFixed(2)}, short of ${CAMERA.minZoom}`);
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

export async function trialZoom(lab: Lab, options: TrialZoomOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  lab.drawing = true;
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
  lines.push(judged('the tunnel', 'top', await wheeledIn(lab, 'top'), problems));
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialzoom: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await pictured(lab, moments);
  // (the canary: the chamber held from where its zoom starts, as main's was, which must be found)
  const canaryAt = problems.length;
  if (options.canary) holdZoom({ least: cameraTargetZoom(), most: 1.3 });
  await bothViews(lab, 'the chamber', lines, problems);
  const caught = problems.slice(canaryAt).some((p) => p.startsWith('the chamber from above'));
  if (!G.arena.roomIsBuilt(DEEP)) await G.arena.buildRoom(DEEP);
  intoRoomNow(DEEP);
  await lab.step(SETTLE);
  await bothViews(lab, 'the Deep', lines, problems);
  intoRoomNow('trials');
  await lab.step(10);
  lines.push(await givenBack(lab, own, problems));
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  lines.push(`canary: the chamber's zoom held from its start ${caught ? 'caught' : 'missed'}`);
  const rest = problems.filter((p) => !p.startsWith('the chamber from above'));
  if (!caught) rest.push('canary missed: the chamber held from its start went unseen');
  return { text: lines.join('\n'), problems: rest, moments };
}
