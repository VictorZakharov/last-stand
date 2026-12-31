// The Ossuary Twins' haul (`lab twins --parts haul`; entities/twins.ts `haul`): with the hero on their chain's line the
// pair mark its lane on the floor and haul it tight. One who stands is hurt as the warning ends and not before, one who
// steps off as it shows isn't, and a stun of either twin stops it.
//
// `--canary` strikes far wider than the lane marked, so the one who stepped off is hurt.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { TWINS } from '../../../src/data/foes/twins';
import { forgetBeats } from '../../../src/entities/bossKit';
import { setFxSink } from '../../../src/entities/enemyAI';

/** the pair, stood either side of him so far apart (m), and how far he steps off the line (m) */
export const HAUL_APART = 10;
const STEPS_OFF = 2.2;
/** how much wider than its lane the canary's chain strikes (m) */
const CANARY_WIDER = 4;
const FPS = 60;
/** how long the haul may take to begin (frames), and how far its hit may land off its warning's end (s) */
const BEGINS_WITHIN = 2 * FPS;
const ON_TIME = 0.1;

/** the film's length (frames of the game) and how many go by between two pictures of it (20 a second) */
const FILMED = 132;
const EVERY = 3;

type Answer = 'stands' | 'steps off' | 'stuns Reliquary';

/** The pair stood either side of the hero, thinking, nothing but the haul left to them. */
export function eitherSide(slab: Enemy, reliquary: Enemy): void {
  const way = new Vec3(G.player.pos.x - slab.pos.x, 0, G.player.pos.z - slab.pos.z).normalize();
  slab.pos.copy(G.player.pos).addScaledVector(way, -HAUL_APART / 2);
  reliquary.pos.copy(G.player.pos).addScaledVector(way, HAUL_APART / 2);
  for (const twin of [slab, reliquary]) {
    twin.dazed = 0;
    twin.cd = 1e4;
  }
  slab.brain.haulT = 0;
  // (a set-up turns the clock back: the haul before it would hold this one off)
  forgetBeats();
}

/** One haul met by a hero who answers so. */
async function haulMet(lab: Lab, slab: Enemy, reliquary: Enemy, answer: Answer, lines: string[], problems: string[]):
  Promise<void> {
  const hero = G.player;
  const takeDamage = hero.takeDamage;
  let marked = -1;
  let snapped = -1;
  let hurt = 0;
  setFxSink((name) => {
    if (name === 'chainHaul') marked = G.time;
    if (name === 'chainSnap') snapped = G.time;
  });
  hero.takeDamage = (...args) => {
    const result = takeDamage.apply(hero, args);
    hurt += result?.taken ?? 0;
    return result;
  };
  try {
    eitherSide(slab, reliquary);
    await lab.until(() => marked >= 0, BEGINS_WITHIN, 'the Twins never hauled at a hero on their chain');
    if (answer === 'steps off') {
      const along = new Vec3(reliquary.pos.x - slab.pos.x, 0, reliquary.pos.z - slab.pos.z).normalize();
      hero.pos.x += along.z * STEPS_OFF;
      hero.pos.z -= along.x * STEPS_OFF;
    }
    if (answer === 'stuns Reliquary') reliquary.daze(1);
    await lab.step(Math.ceil((TWINS.chain.warn + 0.3) * FPS));
  } finally {
    setFxSink(null);
    hero.takeDamage = takeDamage;
  }
  const after = snapped < 0 ? 'no snap' : `the snap ${(snapped - marked).toFixed(2)} s after its lane showed`;
  lines.push(`haul: he ${answer}: ${after}, hurt ${hurt.toFixed(0)}`);
  if (answer === 'stuns Reliquary') {
    if (snapped >= 0) problems.push('haul: a stun of Reliquary did not stop the chain');
    return;
  }
  if (snapped < 0) problems.push(`haul: he ${answer}: the chain never snapped`);
  else if (Math.abs(snapped - marked - TWINS.chain.warn) > ON_TIME) {
    problems.push(`haul: he ${answer}: ${after}, its warning ${TWINS.chain.warn} s`);
  }
  if (answer === 'stands' && hurt <= 0) problems.push('haul: the hero stood on the chain and was not hurt');
  if (answer === 'steps off' && hurt > 0) problems.push('haul: the hero stepped off the lane and was hurt');
}

/** `haulFilm`: a haul at a hero who stands, on the player's screen, for `--parts haulFilm`'s clip. */
export async function haulFilmed(
  lab: Lab,
  { slab, reliquary }: { slab: Enemy; reliquary: Enemy }
): Promise<Pictured[]> {
  const frames: Pictured[] = [];
  const whole = (): Record<string, never> => {
    G.player.life = G.player.stats.maxLife;
    return {};
  };
  eitherSide(slab, reliquary);
  slab.brain.haulT = G.time + 0.4;
  for (let frame = 0; frame < FILMED; frame += EVERY) {
    await lab.step(EVERY, whole);
    frames.push(await lab.screenNow(`haul-${frame}`));
  }
  return frames;
}

/** Each answer to a haul, `pair` giving a fresh pair for each. */
export async function haulsMet(lab: Lab, canary: boolean, pair: () => Promise<{ slab: Enemy; reliquary: Enemy }>,
  lines: string[], problems: string[]): Promise<void> {
  const reach = TWINS.chain.reach;
  for (const answer of ['stands', 'steps off', 'stuns Reliquary'] as const) {
    const { slab, reliquary } = await pair();
    try {
      if (canary) TWINS.chain.reach = reach + CANARY_WIDER;
      await haulMet(lab, slab, reliquary, answer, lines, problems);
    } finally {
      TWINS.chain.reach = reach;
    }
  }
}
