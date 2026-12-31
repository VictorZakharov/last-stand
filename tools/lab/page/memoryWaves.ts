// `lab memory`: what the page holds as a run goes on, wave after wave (from the owner, after the guide's stale looks:
// "between waves, is our memory usage growing? could be a memory leak"). The run's own waves come as the game plays
// them (`letWavesCome`), every foe killed by a blow as it stands up, the choice's Continue pressed as a player presses
// it; at each wave's end, its bodies settled, the page's memory is read after a full garbage collection (`lab.memory`:
// the JavaScript heap, the DOM's nodes and listeners) beside what the game itself keeps (the kit's panels, the
// engine's WebAssembly memory, the scene's nodes, the foes and the effects still going). A leak is what keeps growing
// from wave to wave once the first waves have warmed what the run needs: the later half's growth a wave, past a
// budget for each. The canary leaks a little every wave (a heap array, page elements with a listener each).
import type { Lab, PageMemory, Report } from './lab';
import type { Node } from '../../../src/engine/api/scene/index.ts';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { hitEnemy } from '../../../src/combat/damage';
import { livePanels } from '../../../src/ui/kit/panel';
import { effectsGoing } from '../../../src/fx/effects';

/** What `lab memory` is asked for. */
export interface MemoryOptions {
  /** how many waves are played (from the run's first) */
  waves?: number;
  /** a leak planted every wave, which the measure must catch */
  canary?: boolean;
  /** the heap written down after the warming waves and at the last, for the Node side to weigh what grew */
  snapshots?: boolean;
}

/** What `lab memory` returns: its report, and the heap snapshots' files where asked (before, after). */
export interface MemoryReport extends Report {
  snapshots?: [string, string];
}

/** One wave's end as read. */
interface WaveReading extends PageMemory {
  wave: number;
  panels: number;
  engineBytes: number;
  sceneNodes: number;
  foes: number;
  effects: number;
}

/** the waves played unless asked */
const WAVES = 12;
/** the waves left out of the judgement: what the run builds and warms as it first meets each foe and effect */
const WARMING = 3;
/** the most frames a wave is given to clear (its countdown, its spawns, its foes rising and killed) */
const WAVE_FRAMES = 6000;
/** the frames its bodies are given to fall and fade before the reading */
const SETTLE_FRAMES = 240;
/** the most a wave may grow each, over the later waves: a leak keeps growing past these */
const GROWTH_MOST: Record<string, { most: number; unit: string; of: (reading: WaveReading) => number }> = {
  heap: { most: 0.5, unit: 'MB', of: (reading) => reading.heapUsed / 2 ** 20 },
  'engine memory': { most: 0.5, unit: 'MB', of: (reading) => reading.engineBytes / 2 ** 20 },
  'page nodes': { most: 10, unit: '', of: (reading) => reading.nodes },
  listeners: { most: 2, unit: '', of: (reading) => reading.listeners },
  'kit panels': { most: 10, unit: '', of: (reading) => reading.panels },
  // (the last wave's bodies still come and go round the reading: over five waves it read +11.7 with none kept, a
  // run of 16 +1.7)
  'scene nodes': { most: 25, unit: '', of: (reading) => reading.sceneNodes },
};
/** the canary's leak a wave: this many small objects on the heap (some 1.5 MB: a typed array's bytes are outside
 *  the heap the measure reads, and 2 MB of them went unseen), and this many page elements with a listener each */
const CANARY_OBJECTS = 40_000;
const CANARY_ELEMENTS = 40;

/** what the canary keeps, given back as the command ends */
const leaked: { objects: object[][]; elements: HTMLElement[] } = { objects: [], elements: [] };

/** A little more leaked: objects on the heap and page elements, each with a listener. */
function leakALittle(): void {
  const objects = Array.from({ length: CANARY_OBJECTS }, (_, at) => ({ at, said: `leaked ${at}` }));
  leaked.objects.push(objects);
  for (let made = 0; made < CANARY_ELEMENTS; made++) {
    const element = document.createElement('div');
    element.hidden = true;
    element.addEventListener('click', () => objects.length);
    document.body.append(element);
    leaked.elements.push(element);
  }
}

/** The canary's leak given back. */
function giveBack(): void {
  for (const element of leaked.elements) element.remove();
  leaked.elements = [];
  leaked.objects = [];
}

/** Every foe standing (risen, not invulnerable) killed by a blow, as a wave's are met. */
function killStanding(lab: Lab): void {
  const skill = lab.player.cls.skills[0];
  for (const foe of G.enemies) {
    if (foe.alive && !foe.invulnerable) hitEnemy(foe, 1e9, { by: lab.player, skill, unnumbered: true });
  }
}

/** The scene's nodes, every one down from the world but the foes' still lying (their count moves wave to wave with
 *  the bodies not yet gone, 300 nodes and more, and hid a canary's 40). */
function sceneNodes(): number {
  const foes = new Set(G.enemies.map((foe) => foe.obj));
  let count = 0;
  const walk = (node: Node): void => {
    if (foes.has(node)) return;
    count++;
    for (const child of node.children) walk(child);
  };
  walk(G.scene);
  return count;
}

/** The wave's end read: the page's memory after a garbage collection, and what the game keeps. */
async function readWave(lab: Lab, wave: number): Promise<WaveReading> {
  const memory = await lab.memory();
  return {
    ...memory,
    wave,
    panels: livePanels(),
    engineBytes: RUST.bridge?.memoryBytes ?? 0,
    sceneNodes: sceneNodes(),
    foes: G.enemies.length,
    effects: effectsGoing(),
  };
}

/** A wave played: its countdown waited out, its foes killed as they stand, its bodies left to settle. */
async function playWave(lab: Lab, wave: number): Promise<void> {
  try {
    await lab.until(() => {
      killStanding(lab);
      return G.run?.phase === 'cleared';
    }, WAVE_FRAMES, `memory: wave ${wave} never cleared`);
  } catch (error) {
    throw new Error(`${(error as Error).message} (${runSaid()})`);
  }
  await lab.step(SETTLE_FRAMES);
}

/** The run as it stands, for a wave that never cleared: its phase and timer, what's queued, the foes alive. */
function runSaid(): string {
  const run = G.run;
  if (!run) return `no run, mode ${G.mode}`;
  const alive = G.enemies.filter((foe) => foe.alive);
  const kinds = alive.slice(0, 4).map((foe) => `${foe.type}${foe.invulnerable ? ' (invulnerable)' : ''}`);
  return `wave ${run.wave}, phase ${run.phase}, timer ${run.timer.toFixed(1)}, queued ${run.queue.length}, `
    + `pending ${run.pending}, foes alive ${alive.length} ${kinds.join(', ')}, the hero ${G.player.out ?? 'in'}`;
}

/** Continue pressed on the choice after a wave, as a player presses it, and the next wave begun. */
async function continueTo(lab: Lab, wave: number): Promise<void> {
  const button = document.querySelector('#decision .cont');
  if (!button) throw new Error(`lab: memory: no Continue after wave ${wave - 1}`);
  await lab.clickOn(button);
  await lab.until(() => G.run?.wave === wave, 600, `memory: Continue never began wave ${wave}`);
}

/** A reading's line: its wave, its memory and what the game keeps. */
function lineOf(reading: WaveReading): string {
  const heap = (reading.heapUsed / 2 ** 20).toFixed(1);
  const engine = (reading.engineBytes / 2 ** 20).toFixed(0);
  return `wave ${reading.wave}: heap ${heap} MB, engine ${engine} MB, page nodes ${reading.nodes}, `
    + `listeners ${reading.listeners}, kit panels ${reading.panels}, scene nodes ${reading.sceneNodes}, `
    + `foes ${reading.foes}, effects ${reading.effects}`;
}

/** The least squares' slope of `values` against their place: the growth a wave. */
function slopeOf(values: number[]): number {
  const count = values.length;
  const meanX = (count - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / count;
  let across = 0;
  let spread = 0;
  values.forEach((value, at) => {
    across += (at - meanX) * (value - meanY);
    spread += (at - meanX) ** 2;
  });
  return spread ? across / spread : 0;
}

/** Each kind's growth a wave over the waves after the warming ones, and those past their budget. */
function growthOf(readings: WaveReading[]): { lines: string[]; over: string[] } {
  const judged = readings.slice(WARMING);
  const lines: string[] = [];
  const over: string[] = [];
  for (const [name, budget] of Object.entries(GROWTH_MOST)) {
    const slope = slopeOf(judged.map(budget.of));
    const said = `${name} ${slope >= 0 ? '+' : ''}${slope.toFixed(2)}${budget.unit} a wave (at most ${budget.most})`;
    lines.push(said);
    if (slope > budget.most) over.push(said);
  }
  return { lines, over };
}

/** `lab memory`: the run played wave after wave, the page's memory read at each wave's end and held to not growing. */
export async function memoryWaves(lab: Lab, options: MemoryOptions): Promise<MemoryReport> {
  const waves = options.waves ?? WAVES;
  if (waves < WARMING + 3)
    throw new Error(`lab: memory: at least ${WARMING + 3} waves, to judge ${3} past the warm-up`);
  await lab.setup({});
  lab.letWavesCome();
  if (G.run?.wave !== 1) throw new Error(`lab: memory: the run began at wave ${G.run?.wave}, not 1`);
  // (the set-up holds its run's first countdown for good, the timer at Infinity: ended here, as a run's begins)
  if (G.run.phase === 'countdown' && !Number.isFinite(G.run.timer)) G.run.timer = 0;
  const readings: WaveReading[] = [];
  const snapshots: string[] = [];
  try {
    for (let wave = 1; wave <= waves; wave++) {
      if (wave > 1) await continueTo(lab, wave);
      await playWave(lab, wave);
      if (options.canary) leakALittle();
      readings.push(await readWave(lab, wave));
      if (options.snapshots && (wave === WARMING + 1 || wave === waves)) {
        snapshots.push(await lab.heapSnapshot(`memory-wave-${wave}`));
      }
    }
  } finally {
    giveBack();
  }
  const growth = growthOf(readings);
  const text = [
    `${waves} waves played from the run's first, every foe killed as it stood, Continue pressed after each; read at `
      + `each wave's end after a garbage collection, ${SETTLE_FRAMES} frames after it cleared`,
    ...readings.map(lineOf),
    `growth a wave over waves ${WARMING + 1} to ${waves}: ${growth.lines.join('; ')}`,
  ];
  const problems = options.canary
    ? (growth.over.length ? [] : ['memory canary: a leak of 40,000 objects and 40 elements a wave went unseen'])
    : growth.over.map((said) => `memory: grows wave after wave: ${said}`);
  if (options.canary) text.push(`canary: ${growth.over.length ? `caught (${growth.over.join('; ')})` : 'unseen'}`);
  const written = snapshots.length === 2 ? { snapshots: snapshots as [string, string] } : {};
  return { text: text.join('\n'), problems, ...written };
}
