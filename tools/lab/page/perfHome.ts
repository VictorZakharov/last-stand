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
import { askBuilt, whenCome } from '../../../src/furniture/world/furnitureWorker';
import { Mesh } from './sceneApi';
import { audioContext } from '../../../src/core/audio';
import { tapAudio } from './audioLoadTap';
import { useOf } from '../../../src/game/villageUses';
import { standAt } from './decorStand';
import { isShown } from './geometry';
import type { Mechanism } from '../../../src/furniture/data/joinery';
import { HOME_WORDWATCH } from '../../../src/data/houses/home';

/** frames given to a change (a finish's maps, a pipeline) before the next phase is timed */
const SETTLE = 90;
/** how many times the finishes are changed to time it */
const CHANGES = 8;

type Shown = Parameters<typeof showFurniture>[1];

/** Time the phases of a visit to the Homestead. */
export async function homePhases<P>(lab: Lab,
  time: (name: string, input: (f: number) => Frame, count?: number) => Promise<P>,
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
  const layouts: [string, Partial<Record<Mechanism, number>>][] = [
    ['', { clock: 0, voyager: -1.25, orrery: 1.18, tideGlobe: 2.54, beacon: -2.56 }],
    ['workshop ', { telescope: 0, harp: -1.23, wheel: 1.34, apothecary: -2.45, music: 2.52 }],
  ];
  for (const [label, positions] of layouts) {
    if (!villageObject(Object.keys(positions)[0])) continue;
    const pieces = Object.entries(positions);
    const layout = Object.fromEntries(pieces.map(([id, x]) => [id, { x, z: 6.75, turn: 0 }]));
    showFurniture(room, {});
    await standAt(lab, 0, 7.86, Math.PI);
    await lab.step(SETTLE);
    phases.push(await time('same view, ' + label + 'orders stored', () => ({})));
    // This layout bypasses the door. Ask the same worker for the five packs
    // before placing them, so a fallback painting on the page can't pass silently.
    const ids = Object.keys(positions) as (keyof typeof positions)[];
    askBuilt(ids);
    await whenCome(ids);
    showFurniture(room, layout);
    await lab.step(SETTLE);
    const effects = () => G.scene.children.filter(n => n.name.startsWith('Homestead ') && n.visible).length;
    const idle = effects();
    for (const [id] of pieces) {
      const piece = furnitureNode(id as keyof typeof positions);
      if (!isShown(piece) || !piece.children.length || villageObject(id)?.away?.()) throw new Error('Missing ' + id);
    }
    phases.push(await time('same view, ' + label + 'five orders idle', () => ({})));
    const use = (id: string) => {
      const object = villageObject(id)!;
      useOf(object.use).use(object);
    };
    // Include the press and the first upload, the peak and the tail. Check at 1.4 s
    // when even the clock's late projection must be visible.
    const layers: Record<Mechanism, number> = { telescope: 2, music: 1, wheel: 1, harp: 1, apothecary: 1,
      clock: 1, voyager: 1, orrery: 2, tideGlobe: 2, beacon: 1 };
    const firstUse = new Set<Mesh>();
    const context = audioContext();
    if (!context) throw new Error('No live audio for the Homestead');
    const sounds = new Set<AudioBuffer>();
    const frameMs = window.__labClock.frame;
    for (const group of [...ids.map(id => [id]), ids]) {
      const name = group.length === 1 ? group[0] : label + 'all five';
      const expected = group.reduce((sum, id) => sum + layers[id], 0);
      phases.push(await time('same view, ' + name + ' active', f => {
        if (f === 0) {
          const buffers: AudioBuffer[] = [];
          const tap = tapAudio(context, node => {
            if (node instanceof AudioBufferSourceNode && node.buffer) buffers.push(node.buffer);
          });
          try {
            const start = now();
            group.forEach(use);
            lines.push(name + ' Use handler: ' + (now() - start).toFixed(2) + ' ms, ' + tap.started + ' live sources');
          } finally {
            tap.remove();
          }
          if (tap.started !== group.length || buffers.length !== group.length
            || new Set(buffers).size !== group.length) {
            throw new Error(name + ': expected one distinct prepared sound per piece, saw ' + tap.started + ' sources');
          }
          for (const buffer of buffers) {
            if (buffer.numberOfChannels !== 2 || buffer.duration < 3.6) throw new Error(name + ': incomplete sound');
            if (group.length === 1) sounds.add(buffer);
            else if (!sounds.has(buffer)) throw new Error(name + ': rebuilt sound on replay');
          }
        }
        if (f === Math.round(1400 / frameMs) && effects() - idle !== expected) {
          throw new Error(name + ': expected ' + expected + ' active layers, saw ' + (effects() - idle));
        }
        if (f === Math.round(1400 / frameMs)) {
          for (const node of G.scene.children) {
            if (!(node instanceof Mesh) || !node.visible || !node.name.startsWith('Homestead ')) continue;
            if (Array.isArray(node.material) || !(node.material.map?.image instanceof ImageBitmap)) {
              throw new Error(node.name + ': missing worker artwork');
            }
            if (group.length === 1) firstUse.add(node);
            else if (!firstUse.has(node)) throw new Error(node.name + ': rebuilt on repeat use');
          }
        }
        return {};
      }, Math.round(3600 / frameMs)));
      await lab.step(45);
      if (effects() !== idle) throw new Error(name + ': furniture effects outlived use');
    }
    phases.push(await time('same view, ' + label + 'five orders settled', () => ({})));
    for (const buffer of sounds) {
      for (let ch = 0; ch < 2; ch++) {
        if (!buffer.getChannelData(ch).some(v => Math.abs(v) > .001)) throw new Error('Silent mechanism channel');
      }
    }
  }
  return phases;
}
