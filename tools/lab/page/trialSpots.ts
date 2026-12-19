// `lab trialzoom --spots`: the Trials from above at the spots play found wrong, each turned round, pictured a few
// frames into each turn (while the cut eases) and settled: before the mouth, turning ("the passage to the right
// (up the stairs) sometimes disappears briefly... while geometry thinning settles"), facing the portal from the
// chamber ("also some geometry in my face, here"), at the steps' head zoomed in ("this christmas tree is an odd way
// to thin") and down the steps zoomed in ("why I only see half the wall in top down.. rest is black"). Settled,
// each turn reads the share of the frame the cavern's rock lies over: the rock the camera stands in or by is opened
// whole ("obstacles should be semi transparent, unless obstacle touches the camera (in my face)"), so no turn may
// leave a veil of it over the view. Its canary keeps the rock's ghost near the camera (`TUNE.coverGone` 0).
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { faceCamera, setView, setZoom, settleCamera } from '../../../src/core/renderer';
import { TUNE } from '../../../src/engine/globals';
import { putAway } from '../../../src/perf/consent';
import { TUNNEL } from '../../../src/world/trials/shape';
import { rockOverView } from './trialZoomRock';
import { stand } from './houses';
import { toVillage } from './village';
import { intoChamber } from './trialTunnel';

/** A spot from play: where he stands (x, z), the way he faces, the zoom from above and the turns of the camera. */
interface Spot {
  name: string;
  at: [number, number];
  facing: number;
  zoom: number;
  turns: number;
  /** the most of the frame the rock may lie over, settled, at any turn (a share: before the mouth the far rock's
   *  ghost reads 12 to 13% facing on, the rock by the camera turned 90 a veil of 18% kept as a ghost and 3.4% opened;
   *  facing the portal turned across, 10.3 to 10.7% against 6.6 to 6.8%) */
  rockMost: number;
}

/** the closest the top view comes (`setZoom` holds it to the room's closest) */
const CLOSEST = 0;
/** the spots, as the owner's pictures stood */
const SPOTS: readonly Spot[] = [
  { name: 'before the mouth', at: [-1.5, TUNNEL.mouth - 3.5], facing: 0, zoom: 0.6, turns: 8, rockMost: 0.15 },
  { name: 'facing the portal', at: [0, TUNNEL.mouth - 5], facing: 0, zoom: 0.55, turns: 4, rockMost: 0.085 },
  { name: 'before the arch, close', at: [0, TUNNEL.mouth - 2.2], facing: 0, zoom: 0.45, turns: 4, rockMost: 0.17 },
  { name: 'the steps\' foot, from the chamber', at: [0, TUNNEL.stairs[0] + 0.2], facing: 0, zoom: 0.55, turns: 4,
    rockMost: 0.02 },
  { name: 'the steps\' head, close', at: [0, TUNNEL.stairs[1] + 0.3], facing: Math.PI, zoom: CLOSEST, turns: 4,
    rockMost: 0.02 },
  { name: 'down the steps, close', at: [0.4, TUNNEL.stairs[0] + 0.6], facing: Math.PI, zoom: CLOSEST, turns: 4,
    rockMost: 0.02 },
];
/** frames into a turn its first picture is taken at (the cut's fades take about half a second) */
const EASING = 8;
/** frames a turn is given to settle */
const SETTLE = 120;

/** A share as a percentage, to a tenth. */
const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** What the spots read: a line a turn, and the turns whose rock lay over more of the view than its spot allows. */
interface SpotsRead {
  lines: string[];
  problems: string[];
}

/** One spot: each turn pictured a few frames in and settled, and the rock over the view read settled. */
async function pictureSpot(lab: Lab, spot: Spot, out: Pictured[], read: SpotsRead): Promise<void> {
  await stand(lab, spot.at, spot.facing);
  setZoom(spot.zoom);
  faceCamera(spot.facing);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const name = spot.name.replace(/\W+/g, '-');
  for (let turn = 0; turn < spot.turns; turn++) {
    const degrees = Math.round((turn * 360) / spot.turns);
    faceCamera(spot.facing + (turn * Math.PI * 2) / spot.turns);
    await lab.step(EASING);
    // (the slow load's prompt put away: it comes up after the boot, and stood over the arch in every picture)
    putAway();
    out.push(await lab.screenNow(`${name}-${degrees}-easing`, [`${spot.name}, turned ${degrees}`, 'easing']));
    await lab.step(SETTLE);
    const rock = rockOverView(lab);
    const where = `${spot.name}, turned ${degrees}`;
    read.lines.push(`${where}: rock over the view ${percent(rock)}`);
    if (rock > spot.rockMost) read.problems.push(`${where}: rock over ${percent(rock)} of the view`);
    out.push(await lab.screenNow(`${name}-${degrees}`, [where, 'settled', `rock over the view ${percent(rock)}`]));
  }
}

/** `lab trialzoom --spots`: the spots play found wrong, pictured turned round, the rock over the view read. */
export async function trialSpots(lab: Lab, canary = false): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  setView('top');
  const moments: Pictured[] = [];
  const read: SpotsRead = { lines: [], problems: [] };
  const was = TUNE.coverGone;
  // (the canary: the rock near the camera left its ghost, as before)
  if (canary) TUNE.coverGone = TUNE.coverBack;
  try {
    for (const spot of SPOTS) await pictureSpot(lab, spot, moments, read);
  } finally {
    TUNE.coverGone = was;
  }
  const lines = [`${moments.length} pictures at ${SPOTS.length} spots`, ...read.lines];
  if (!canary) return { text: lines.join('\n'), problems: read.problems, moments };
  const caught = read.problems.length > 0;
  lines.push(`canary: the rock's ghost kept near the camera ${caught ? 'caught' : 'missed'}`);
  const missed = caught ? [] : ['canary missed: the rock near the camera kept as a ghost read no more over the view'];
  return { text: lines.join('\n'), problems: missed, moments };
}
