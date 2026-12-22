// `lab perf --village --home`: the Homestead's frames timed, the same four moments whatever the commit: standing in it
// as it starts, walking across it, the Wordwatch table set out (a commit whose table starts in storage draws as much
// as one whose table can't be moved), and other finishes on. Said too: how long the house took to walk into the first
// time, and to change its finishes. The finishes are ones every commit has (the second of each).
import type { Frame, Lab } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { builtRoom } from './roomFrame';
import { showFurniture } from '../../../src/furniture/world/furniture';
import { HOME_WORDWATCH } from '../../../src/data/houses/home';

/** frames given to a change (a finish's maps, a pipeline) before the next phase is timed */
const SETTLE = 90;
/** how many times the finishes are changed to time it */
const CHANGES = 8;

type Shown = Parameters<typeof showFurniture>[1];

export async function homePhases<P>(lab: Lab, time: (name: string, input: (f: number) => Frame) => Promise<P>,
  lines: string[]): Promise<P[]> {
  const now = window.__labClock.realNow;
  const from = now();
  enterRoom('home');
  await lab.until(() => G.arena.room === 'home', 3000, 'the Homestead never opened');
  lines.push(`walked into the Homestead the first time: ${(now() - from).toFixed(0)} ms`);
  await lab.step(SETTLE);
  const room = builtRoom('home');
  const phases = [
    await time('home as it starts, standing', () => ({})),
    await time('home, walking', (f) => ({ keys: f % 60 < 30 ? ['w'] : ['s'] })),
  ];
  const table = { wordwatch: { ...HOME_WORDWATCH, turn: 0, stored: false } } as Shown;
  showFurniture(room, table);
  await lab.step(SETTLE);
  phases.push(await time('home, the Wordwatch table set out', () => ({})));
  const finished = { ...table, palette: { floor: 1, walls: 1, stairs: 1, light: 1, colour: 1 } } as Shown;
  showFurniture(room, finished);
  await lab.step(SETTLE);
  phases.push(await time('home, other finishes on', () => ({})));
  const took: number[] = [];
  for (let i = 0; i < CHANGES; i++) {
    const start = now();
    showFurniture(room, i % 2 ? finished : table);
    took.push(now() - start);
    await lab.step(3);
  }
  took.sort((a, b) => a - b);
  lines.push(`finishes changed: ${took[CHANGES / 2].toFixed(1)} ms (median of ${CHANGES}), `
    + `${took[CHANGES - 1].toFixed(1)} at most`);
  return phases;
}
