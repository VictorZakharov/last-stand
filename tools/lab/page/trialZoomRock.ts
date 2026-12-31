// `lab trialzoom --rock`: the Trials' tunnel from above with its rock cut by the houses' rule (the `rock` kind of
// core/seeThrough.ts, `ROCK_COVER` in src/world/trials/islandLive.ts) and by the room's own slices as before, side
// by side at each of the tunnel's stands, turned two ways: where the rock opens over the ground he sees, its ghost
// left, and none of the chamber shown past the fog (from play: "lets make sure the fixes we are doing here and
// reusable and generic enough to apply in other scenes"). Each picture says how much of him the frame shows (his
// pixels drawn against hidden): the rule must show him as the old cut did, or more. And at that zoom and the farthest
// out, how much of the frame the cavern's slices and their ghosts draw (the frame with them against without): the
// rule may lay no more rock over the view than the old cut (from play, zoomed out over the steps' head: "this
// geometry in my face from high up, is not expected", every slice between the camera and him left a third whole).
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import type { Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import {
  cameraTargetZoom,
  faceCamera,
  holdAdaptation,
  setView,
  setZoom,
  settleCamera,
} from '../../../src/core/renderer';
import * as islandLive from '../../../src/world/trials/islandLive';
import { stand } from './houses';
import { Raycaster, Vec3, type Mesh } from './sceneApi.ts';
import { meshOf, roomMeshes } from './trialOutside';
import { builtRoom } from './roomFrame';
import { TUNE } from '../../../src/engine/globals';
import { SIGHT } from '../../../src/core/sight';
import { coverRuleNow } from '../../../src/core/seeThrough';
import { drawFrame, pixelLight, wholeFrame, type Canvas, type CanvasBox } from './light';
import { toVillage } from './village';
import { stands, type Stand } from './trialTunnelRules';

/** the switch between the two cuts, where the commit has it (main's has none: its own cut alone) */
const ROCK_COVER = (islandLive as { ROCK_COVER?: { on: boolean } }).ROCK_COVER ?? { on: false };
/** frames the camera and the cut are given to settle (the cut's fades take about half a second) */
const SETTLE = 120;
/** the zoom from above the pictures are taken at (a middling one: the owner's) */
const ZOOM = 0.8;
/** past the farthest any room's zoom goes: `setZoom` holds it to the room's farthest */
const FARTHEST = 99;
/** the zooms the rock over the view is read at: the owner's middling one, and as far out as it goes */
const ZOOMS = [ZOOM, FARTHEST] as const;
/** a slice of the cavern, its ghost and its twin it fades through, by name (`trials/island.ts`, `wallGhost.ts`,
 *  `cutFade.ts`) */
const SLICE_OR_GHOST = /^rock \d+( ghost| fade)?$/;
/** how much more of the frame (a share) the rule's rock may cover than the room's own cut's */
const ROCK_MORE = 0.01;
/** the turns of the camera about him at each stand (radians, on the way he faces) */
const TURNS = [0, Math.PI / 2] as const;
/** a box of a pixel: a frame drawn and left unread, so the next shows what's hidden or shown now */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };
/** every how many pixels across and down a frame is read */
const SAMPLE = 2;
/** how much a pixel's light changes as he's hidden to be his (`HERO_CHANGE` in trialTunnel.ts: his robe in the
 *  tunnel's dark is 0.01 to 0.05 against it, and under the rock's ghost less: counted from 0.02, he read 19 of 383
 *  pixels down the steps where the picture showed him plainly) */
const HIS_CHANGE = 0.003;
/** the fewest of his pixels a view must show by the room's cut to be judged (the old stair up's far end shows a
 *  few dozen in the dark) */
const JUDGED_FROM = 100;
/** the least share of his pixels drawn under the rule against under the old cut */
const SHOWN_LEAST = 0.9;

/** The camera from above turned `yaw` at `zoom`, settled. */
async function viewFrom(lab: Lab, yaw: number, zoom: number = ZOOM): Promise<void> {
  setZoom(zoom);
  faceCamera(yaw);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
}

/** The frame after one drawn and left unread: drawn as the engine shows what's hidden or shown now, whole and with
 *  the engine's reads landed (`wholeFrame`: read at once, "the rule hides him" passed or failed by the PC's load). */
function settledFrame(lab: Lab): Promise<Canvas> {
  drawFrame(lab, UNREAD);
  return wholeFrame(lab);
}

/** How many of the frame's pixels (sampled) change as he's hidden: how much of him it shows. */
async function heroShown(lab: Lab): Promise<number> {
  const model = G.player.model.root;
  holdAdaptation(true);
  try {
    const shown = await settledFrame(lab);
    model.visible = false;
    const hidden = await settledFrame(lab);
    let changed = 0;
    for (let y = 0; y < shown.height; y += SAMPLE) {
      for (let x = 0; x < shown.width; x += SAMPLE) {
        const at = (y * shown.width + x) * 4;
        if (Math.abs(pixelLight(shown, at) - pixelLight(hidden, at)) > HIS_CHANGE) changed++;
      }
    }
    return changed;
  } finally {
    model.visible = true;
    holdAdaptation(false);
  }
}

/** The cavern's slices and their ghosts that are shown now. */
function slicesShown(): Node[] {
  const found: Node[] = [];
  builtRoom('trials').group.traverse((node) => {
    if (SLICE_OR_GHOST.test(node.name) && node.visible) found.push(node);
  });
  return found;
}

/** The share of the frame (sampled) that changes as the cavern's slices and their ghosts are hidden: how much of
 *  the view the rock draws. */
export async function rockOverView(lab: Lab): Promise<number> {
  const slices = slicesShown();
  holdAdaptation(true);
  try {
    const shown = await settledFrame(lab);
    for (const slice of slices) slice.visible = false;
    const hidden = await settledFrame(lab);
    let changed = 0;
    let read = 0;
    for (let y = 0; y < shown.height; y += SAMPLE) {
      for (let x = 0; x < shown.width; x += SAMPLE) {
        const at = (y * shown.width + x) * 4;
        read++;
        if (Math.abs(pixelLight(shown, at) - pixelLight(hidden, at)) > HIS_CHANGE) changed++;
      }
    }
    return changed / read;
  } finally {
    for (const slice of slices) slice.visible = true;
    holdAdaptation(false);
  }
}

/** how high over his feet the line to him is aimed (m: his chest) */
const CHEST = 1.2;

/** The names of what the room has drawn between the camera and his chest, the nearest first, with its kind of
 *  see-through: what stands over him there. */
function overHim(): string[] {
  const { meshes } = roomMeshes(builtRoom('trials').group);
  const eye = G.camera.getWorldPosition(new Vec3());
  const chest = G.player.pos.clone();
  chest.y += CHEST;
  const way = chest.clone().sub(eye);
  const caster = new Raycaster(eye, way.clone().normalize(), 0, way.length());
  const shown = meshes.filter((mesh) => mesh.visible && !mesh.name.endsWith(' ghost'));
  return caster.intersectObjects(shown, false).map((hit) => {
    const mesh = meshOf(hit) as Mesh;
    const see = (mesh.material as { seeThrough?: { cover?: boolean } }).seeThrough;
    return `${mesh.name || mesh.parent?.name}${see?.cover ? ' (a cover)' : ''}`;
  });
}

/** What the houses' rule reads this frame: how far it is on (the roofs' ghost from above), and the fog. */
function ruleNow(): string {
  const rule = coverRuleNow().toFixed(2);
  const fog = SIGHT.uSightOn.value.toFixed(2);
  return `the rule ${rule}, the fog on ${fog}, ${TUNE.sightFog} by the engine`;
}

/** What a stand under one cut read: his pixels at each turn, and the rock's share of the frame at each turn and
 *  zoom. */
interface StandRead {
  hero: number[];
  rock: number[][];
}

/** One stand at each turn under one cut: its pictures, how much of him it shows and how much rock lies over the
 *  view at each zoom. */
async function standUnder(lab: Lab, at: Stand, byRule: boolean, out: Pictured[]): Promise<StandRead> {
  ROCK_COVER.on = byRule;
  await stand(lab, at.at, at.facing);
  const read: StandRead = { hero: [], rock: [] };
  for (const turn of TURNS) {
    const degrees = Math.round((turn * 180) / Math.PI);
    const rocks: number[] = [];
    for (const zoom of ZOOMS) {
      await viewFrom(lab, at.facing + turn, zoom);
      const rock = await rockOverView(lab);
      rocks.push(rock);
      const far = zoom === FARTHEST;
      const label = `${byRule ? 'rule' : 'own'}-${at.name.replace(/\W+/g, '-')}-${degrees}${far ? '-far' : ''}`;
      const view = `${at.name}, turned ${degrees}${far ? ', zoomed out' : ''}`;
      const said = [view, `zoom ${cameraTargetZoom().toFixed(2)}, rock over the view: ${percent(rock)}`];
      if (!far) {
        const count = await heroShown(lab);
        read.hero.push(count);
        said.push(`his pixels shown: ${count}`);
        lastOver.set(`rule-${byRule}-${at.name}-${turn}`, [ruleNow()]);
        lastOver.set(`${byRule}-${at.name}-${turn}`, overHim());
      }
      out.push(await lab.screenNow(label, said));
    }
    read.rock.push(rocks);
  }
  return read;
}

/** A share as a percentage, to a tenth. */
const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** The rock over the view at each zoom of one turn, the room's cut's against the rule's, and its problems. */
function rockJudged(where: string, own: number[], rule: number[], problems: string[]): string {
  const said = ZOOMS.map((zoom, n) => {
    const name = zoom === FARTHEST ? 'zoomed out' : `at ${zoom}`;
    if (rule[n] > own[n] + ROCK_MORE) {
      const against = `${percent(rule[n])} against ${percent(own[n])}`;
      problems.push(`${where}, ${name}: the rule lays more rock over the view (${against})`);
    }
    return `${name} ${percent(own[n])} by the room's cut, ${percent(rule[n])} by the rule`;
  });
  return `${where}: rock over the view ${said.join('; ')}`;
}

/** what stood over him at each stand, turn and cut, as last read */
const lastOver = new Map<string, string[]>();

/** `lab trialzoom --rock`: the tunnel from above, its rock cut by the houses' rule beside the room's own cut. */
export async function zoomRock(lab: Lab, canary = false): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  setView('top');
  const was = ROCK_COVER.on;
  const ruleWas = TUNE.houseRule;
  // (the canary: the houses' rule off, the rock left whole where the room no longer cuts it)
  if (canary) TUNE.houseRule = 0;
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  try {
    for (const at of stands()) {
      const own = await standUnder(lab, at, false, moments);
      const rule = await standUnder(lab, at, true, moments);
      TURNS.forEach((turn, n) => {
        const where = `${at.name}, turned ${Math.round((turn * 180) / Math.PI)}`;
        const [mine, its] = [own.hero[n], rule.hero[n]];
        lines.push(`${where}: his pixels ${mine} by the room's cut, ${its} by the rule`);
        if (mine >= JUDGED_FROM && its < mine * SHOWN_LEAST) {
          const over = lastOver.get(`true-${at.name}-${turn}`) ?? [];
          const read = lastOver.get(`rule-true-${at.name}-${turn}`) ?? [];
          const overSaid = over.join(', ') || 'nothing';
          problems.push(`${where}: the rule hides him (${its} of ${mine}), over him: ${overSaid}; ${read}`);
        }
        lines.push(rockJudged(where, own.rock[n], rule.rock[n], problems));
      });
    }
  } finally {
    ROCK_COVER.on = was;
    TUNE.houseRule = ruleWas;
  }
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const caught = problems.length > 0;
  lines.push(`canary: the houses' rule off ${caught ? 'caught' : 'missed'}`);
  const missed = caught ? [] : ['canary missed: the rock left whole hid nothing of him'];
  return { text: lines.join('\n'), problems: missed, moments };
}
