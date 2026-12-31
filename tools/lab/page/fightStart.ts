// `lab fightstart`: a run begun in each battleground by Start, and every frame read as drawn until the arena shows:
// its first frames, which draw a whole place and its HUD for the first time, must be under the loading bar's dark
// (src/game/fightCover.ts), the countdown held meanwhile, and play whole as it goes.
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { BIOME_IDS, type BiomeId } from '../../../src/data/biomes';
import { drawFrame } from './light';
import { readOpaque } from './pixels';
import type { Lab, Pictured, Report } from './lab';

/** the frames that must be drawn before the arena shows, and the most it may stay hidden at the lab's even pace */
const HIDDEN_LEAST = 6;
const HIDDEN_MOST = 20;
/** frames drawn each time round: the step's own, and the one read */
const PER_LOOK = 2;
/** the dark over the arena (`#readying.covers`), and how far a channel may be from it */
const DARK = [7, 8, 11];
const NEAR = 3;

const cover = Object.values(import.meta.glob<{ COVER_LAB: { none: boolean; stay: boolean } }>(
  '../../../src/game/fightCover.ts', { eager: true }))[0];

/** the game's loading bar, put up as a wait leading into a run puts it (`coverBattle` none on a commit before it) */
const bar = Object.values(import.meta.glob<{ showJoining(on: boolean): void; coverBattle?(biome: BiomeId): void }>(
  '../../../src/ui/readying.ts', { eager: true }))[0];

/** Whether the frame as drawn is the dark: at points off its middle, where the bar's panel stands. */
function dark(lab: Lab): boolean {
  drawFrame(lab);
  return [[0.1, 0.2], [0.9, 0.3], [0.2, 0.85], [0.5, 0.9], [0.8, 0.8]].every(([x, y]) => {
    const { data } = readOpaque({ left: innerWidth * x, top: innerHeight * y, width: 4, height: 4 });
    return DARK.every((channel, at) => Math.abs(data[at] - channel) <= NEAR);
  });
}

async function begin(lab: Lab, biome: BiomeId): Promise<void> {
  await lab.abandonRun();
  await lab.step(3);
  G.arena.setBiome(biome);
  document.getElementById('btn-start')!.click();
  await lab.until(() => G.mode === 'run', 600, `fightstart: the run in the ${biome} never began`);
}

/** Start a run in each battleground through the game controls. */
export async function fightStart(lab: Lab, canary: boolean): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  if (canary && cover) cover.COVER_LAB.none = true;
  try {
    for (const biome of BIOME_IDS) {
      await begin(lab, biome);
      let hidden = 0;
      let moved = false;
      while (hidden <= HIDDEN_MOST && dark(lab)) {
        moved ||= G.run!.timer < RUN.countdown;
        hidden += PER_LOOK;
        await lab.step(1);
      }
      moments.push(await lab.screen(`${biome} shown`));
      const left = G.run!.timer.toFixed(2);
      lines.push(`${biome}: ${hidden} frames drawn under the dark, the countdown at ${left} s as it goes`);
      if (hidden < HIDDEN_LEAST) problems.push(`${biome}: the arena showed after ${hidden} of its first frames`);
      if (hidden > HIDDEN_MOST) problems.push(`${biome}: the arena stayed hidden past ${HIDDEN_MOST} frames`);
      if (moved) problems.push(`${biome}: the countdown ran under the dark`);
      await lab.step(90);
      if (!(G.run!.timer < RUN.countdown)) problems.push(`${biome}: the countdown never went on`);
    }
    await begin(lab, BIOME_IDS[0]);
    if (cover) cover.COVER_LAB.stay = true;
    moments.push(await lab.screen(`${BIOME_IDS[0]} begun`));
    bar.showJoining(true);
    bar.showJoining(false);
    bar.coverBattle?.(BIOME_IDS[0]);
    await lab.step(2);
    moments.push(await lab.screen(`${BIOME_IDS[0]} begun after a wait`));
    if (cover) cover.COVER_LAB.stay = false;
    await begin(lab, BIOME_IDS[0]);
    await lab.abandonRun();
    await lab.step(1);
    if (dark(lab)) problems.push('a run left under the dark: the village stayed hidden');
  } finally {
    if (cover) cover.COVER_LAB.none = cover.COVER_LAB.stay = false;
  }
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const caught = problems.filter((problem) => problem.includes('the arena showed after')).length === BIOME_IDS.length;
  return { text: lines.join('\n'), problems: caught ? [] : ['canary: an arena shown at once went unseen'], moments };
}
