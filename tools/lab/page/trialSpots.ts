// `lab trialzoom --spots`: the Trials from above at the spots play found wrong, each turned round, pictured a few
// frames into each turn (while the cut eases) and settled: before the mouth, turning ("the passage to the right
// (up the stairs) sometimes disappears briefly... while geometry thinning settles"), facing the portal from the
// chamber ("also some geometry in my face, here"), at the steps' head zoomed in ("this christmas tree is an odd way
// to thin") and down the steps zoomed in ("why I only see half the wall in top down.. rest is black").
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { faceCamera, setView, setZoom, settleCamera } from '../../../src/core/renderer';
import { TUNNEL } from '../../../src/world/trials/shape';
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
}

/** the closest the top view comes (`setZoom` holds it to the room's closest) */
const CLOSEST = 0;
/** the spots, as the owner's pictures stood */
const SPOTS: readonly Spot[] = [
  { name: 'before the mouth', at: [-1.5, TUNNEL.mouth - 3.5], facing: 0, zoom: 0.6, turns: 8 },
  { name: 'facing the portal', at: [0, TUNNEL.mouth - 5], facing: 0, zoom: 0.55, turns: 4 },
  { name: 'the steps\' head, close', at: [0, TUNNEL.stairs[1] + 0.3], facing: Math.PI, zoom: CLOSEST, turns: 4 },
  { name: 'down the steps, close', at: [0.4, TUNNEL.stairs[0] + 0.6], facing: Math.PI, zoom: CLOSEST, turns: 4 },
];
/** frames into a turn its first picture is taken at (the cut's fades take about half a second) */
const EASING = 8;
/** frames a turn is given to settle */
const SETTLE = 120;

/** One spot: each turn pictured a few frames in and settled. */
async function pictureSpot(lab: Lab, spot: Spot, out: Pictured[]): Promise<void> {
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
    out.push(await lab.screenNow(`${name}-${degrees}-easing`, [`${spot.name}, turned ${degrees}`, 'easing']));
    await lab.step(SETTLE);
    out.push(await lab.screenNow(`${name}-${degrees}`, [`${spot.name}, turned ${degrees}`, 'settled']));
  }
}

/** `lab trialzoom --spots`: the spots play found wrong, pictured turned round. */
export async function trialSpots(lab: Lab): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  setView('top');
  const moments: Pictured[] = [];
  for (const spot of SPOTS) await pictureSpot(lab, spot, moments);
  return { text: `${moments.length} pictures at ${SPOTS.length} spots`, problems: [], moments };
}
