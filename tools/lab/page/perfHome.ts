// `lab perf --village --home`: the Homestead's frames timed, the same four moments whatever the commit: standing in it
// as it starts, walking across it, the Wordwatch table set out (a commit whose table starts in storage draws as much
// as one whose table can't be moved), and other finishes on. Said too: how long the house took to walk into the first
// time, and to change its finishes. The finishes are ones every commit has (the second of each).
import type { Frame, Lab } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { builtRoom } from './roomFrame';
import { showFurniture, furnitureNode } from '../../../src/furniture/world/furniture';
import { villageObject } from '../../../src/game/village';
import { useOf } from '../../../src/game/villageUses';
import { standAt } from './decorStand';
import { isShown } from './geometry';
import { HOME_WORDWATCH } from '../../../src/data/houses/home';

/** frames given to a change (a finish's maps, a pipeline) before the next phase is timed */
const SETTLE = 90;
/** how many times the finishes are changed to time it */
const CHANGES = 8;

type Shown = Parameters<typeof showFurniture>[1];

export async function homePhases<P>(lab: Lab, time: (name: string, input: (f: number) => Frame, count?: number) => Promise<P>,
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
  // Older commits have no winding actions. Leave their original phases comparable.
  if (villageObject('clock')) {
    const positions = { clock: 0, voyager: -1.25, orrery: 1.18, tideGlobe: 2.54, beacon: -2.56 };
    const pieces = Object.entries(positions);
    const layout = Object.fromEntries(pieces.map(([id, x]) => [id, { x, z: 6.75, turn: 0 }]));
    showFurniture(room, {});
    await standAt(lab, 0, 7.86, Math.PI);
    await lab.step(SETTLE);
    phases.push(await time('same view, orders stored', () => ({})));
    showFurniture(room, layout);
    await lab.step(SETTLE);
    const effects = () => G.scene.children.filter(n => n.name.startsWith('Homestead ') && n.visible).length;
    const idle = effects();
    for (const [id] of pieces) {
      const piece = furnitureNode(id as keyof typeof positions);
      if (!isShown(piece) || !piece.children.length || villageObject(id)?.away?.()) throw new Error('Missing ' + id);
    }
    phases.push(await time('same view, five orders idle', () => ({})));
    const use = (id: string) => {
      const object = villageObject(id)!;
      useOf(object.use).use(object);
    };
    // Include the press and the first upload, the peak and the tail. Check at 1.4 s
    // when even the clock's late projection must be visible.
    const layers = { clock: 1, voyager: 1, orrery: 2, tideGlobe: 2, beacon: 1 };
    const ids = Object.keys(layers) as (keyof typeof layers)[];
    const frameMs = window.__labClock.frame;
    for (const group of [...ids.map(id => [id]), ids]) {
      const name = group.length === 1 ? group[0] : 'all five';
      const expected = group.reduce((sum, id) => sum + layers[id], 0);
      phases.push(await time('same view, ' + name + ' active', f => {
        if (f === 0) group.forEach(use);
        if (f === Math.round(1400 / frameMs) && effects() - idle !== expected) {
          throw new Error(name + ': expected ' + expected + ' active layers, saw ' + (effects() - idle));
        }
        return {};
      }, Math.round(3600 / frameMs)));
      await lab.step(45);
      if (effects() !== idle) throw new Error(name + ': furniture effects outlived use');
    }
    phases.push(await time('same view, five orders settled', () => ({})));
  }
  return phases;
}
