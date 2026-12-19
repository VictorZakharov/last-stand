// `lab perf --partners k --partners-pictures`: the whole screen with every partner as the player sees them, drawn
// whole (the ladder of detail off, as main draws them), on the ladder (`heroLadder.ts`) and by the engine's pool of
// clusters (`heroClusters.ts`, where the commit has it), each picture labelled
// with the triangles the frame drew and the heroes' share of them. A table of counts says how many triangles go;
// the pictures say whether the crowd still looks the same at its own size on the screen (from the owner, judging
// #1564's direction: "I need to see 64 characters ... before and after... and mark every pic with tris in scene and
// displayed"). The three are one moment, the game's clock held between them (`atOneMoment`): pictured frames
// apart, the partners' poses moved on, and a review of #1586's took a ranger's arrow held point down between shots
// and a bearded ranger turned to the camera for the ladder's faults.
import { HERO_LADDER } from '../../../src/entities/models/heroLadder';
import { CLUSTERS_SAID, HERO_CLUSTERS } from '../../../src/entities/models/heroClusters';
import { countHeroes, type HeroCensus } from './heroCensus';
import { PARTNERS_HELD } from './perfPartners';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { render } from '../../../src/core/renderer';
import { rungStrays, strayCanaryCaught, straysLine, type Stray } from './rungStrays';

/** frames stepped after the ladder is switched, so every partner's rung and his merged slots have settled */
const SETTLE_FRAMES = 30;
/** frames stepped once the partners are held, for their walk to come to a stand and their heads to come round to
 *  rest before the first picture */
const STAND_FRAMES = 90;
/** the most frames to wait, the browser let go after each, for the pool to take every slot (cut in a worker) */
const POOL_FRAMES = 600;

/** One way of drawing the heroes: its name in a label, the ladder and the pool on or off. */
interface Way {
  name: string;
  ladder: boolean;
  pool: boolean;
}

const WAYS: Way[] = [
  { name: 'before (whole, as main)', ladder: false, pool: false },
  { name: 'the ladder', ladder: true, pool: false },
  { name: 'the pool of clusters', ladder: true, pool: true },
];

/** what the ladder's picture drew through points its pieces hide (`rungStrays`), once it's been pictured */
export const LADDER_SEEN: { strays: Stray[] | null } = { strays: null };

/** The ladder's strays as lines and problems: none where it wasn't pictured. */
export function straysSaid(): { lines: string[]; problems: string[] } {
  const strays = LADDER_SEEN.strays;
  if (!strays) return { lines: [], problems: [] };
  const line = straysLine(strays);
  const problems = strays.length ? [line] : [];
  const unseen = 'the ladder\'s strays: its canary, a rung through a point its piece hides, went unseen';
  if (!strayCanaryCaught()) problems.push(unseen);
  return { lines: [`  ${line}`], problems };
}

/** Whether every hero's slots the pool can draw are drawn by it. */
function poolSettled(): boolean {
  return G.players.every((hero) => (hero.heroAsOne as { clustersSettled?: boolean }).clustersSettled ?? true);
}

/** Frames stepped, the browser let go after each, till the pool has every slot or `POOL_FRAMES` have gone. */
async function untilPooled(lab: Lab): Promise<boolean> {
  for (let frame = 0; frame < POOL_FRAMES; frame++) {
    if (poolSettled()) return true;
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  return poolSettled();
}

/** Millions, to two places. */
function millions(value: number): string {
  return `${(value / 1e6).toFixed(2)}M`;
}

/** The label of a picture: which way the heroes are drawn and the triangles the frame drew. */
function labelOf(way: string, census: HeroCensus): string {
  const seen = census.heroes.filter((hero) => hero.seen);
  const onScreen = seen.reduce((sum, hero) => sum + hero.triangles, 0);
  const all = census.heroes.reduce((sum, hero) => sum + hero.triangles, 0);
  // (the engine's scene counts the pool's triangles with its own: they're among the scene's, not more)
  const pool = census.pooled.things ? ` (the pool's ${millions(census.pooled.triangles)} among them)` : '';
  return `${way}: scene ${millions(census.sceneTriangles)} triangles drawn${pool}; `
    + `heroes' own draws ${millions(onScreen)} on the screen (${seen.length} of them), ${millions(all)} in the scene`;
}

/** Every hero drawn as `way` says at this moment, the game's clock held: his merged slots switch as the frame is
 *  drawn (`syncHeroesAsOne`, from the engine's bridge), his pieces drawn apart as told the camera's distance. */
function drawnNow(way: Way): void {
  HERO_LADDER.on = way.ladder ? 1 : 0;
  HERO_CLUSTERS.on = way.pool ? 1 : 0;
  for (const hero of G.players) hero.farDetail.update(G.camera.position.distanceTo(hero.obj.position));
  // (twice: the engine shows what's handed over a frame late)
  render();
  render();
}

/** The whole screen drawn one way at this moment. */
async function picturedWith(lab: Lab, way: Way, sceneTriangles: () => number): Promise<Pictured> {
  drawnNow(way);
  if (way.ladder && !way.pool) LADDER_SEEN.strays = rungStrays();
  const census = countHeroes(sceneTriangles());
  const label = labelOf(way.name, census);
  return lab.screenNow(label, [label]);
}

/** The whole screen each way (`WAYS`), the partners held where they stand so each picture is the same crowd; the
 *  ladder, the pool and their walk left as they were. */
export async function picturePartners(lab: Lab, sceneTriangles: () => number): Promise<Pictured[]> {
  const was = { ladder: HERO_LADDER.on, pool: HERO_CLUSTERS.on };
  const glanced = G.players.map((hero) => hero.glances);
  const pictured: Pictured[] = [];
  PARTNERS_HELD.at = G.time;
  // (their glances held: an idle hero looks round as the frames go, and between two ways' pictures the mages'
  // heads had turned from a profile to the camera, which a review took for the ladder's fault)
  for (const hero of G.players) hero.glances = false;
  try {
    await lab.step(STAND_FRAMES);
    // (the pool's way settled first, as the pool cuts the slots in a worker over frames; then each way drawn at the
    // moment that left, none stepped)
    const pooled = WAYS.find((way) => way.pool);
    if (pooled) {
      HERO_LADDER.on = 1;
      HERO_CLUSTERS.on = 1;
      await lab.step(SETTLE_FRAMES);
      if (!(await untilPooled(lab))) {
        throw new Error(`the pool never took every hero's slots: ${JSON.stringify(CLUSTERS_SAID)}`);
      }
    }
    for (const way of [...WAYS].reverse()) pictured.unshift(await picturedWith(lab, way, sceneTriangles));
    return pictured;
  } finally {
    PARTNERS_HELD.at = null;
    G.players.forEach((hero, at) => {
      hero.glances = glanced[at] ?? true;
    });
    HERO_LADDER.on = was.ladder;
    HERO_CLUSTERS.on = was.pool;
  }
}
