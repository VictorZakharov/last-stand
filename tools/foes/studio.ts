// The sculpting studio's page (tools/foes): the engine and one foe, nothing else of the game. A picture of a foe took
// a boot of the whole game, 20 to 80 s of each 55 to 95 s round; here the page is up in seconds. It draws through the
// lab's own studio (tools/lab/page/studio.ts: the same light, lens and cameras as `lab foelook`), so a picture here and
// one there are the same.
import { World } from '../../src/engine/api/index.ts';
import { photosFor } from '../../src/core/pbr';
import { initRenderer } from '../../src/core/renderer';
import { particles } from '../../src/fx/particles';
import { G } from '../../src/state';
import { envMap } from '../../src/world/props';
import type { Pieces } from '../../src/entities/models/form/pieces';
import type { PackedPieces } from '../../src/entities/models/form/packed';
import { giveSculpted } from '../../src/entities/models/form/sculpts';
import type { Model } from '../../src/types';
import type { Lab } from '../lab/page/lab';
import { atEase, FRAMES, framedFrom } from '../lab/page/foeFrames';
import { bytesOf, countsOf, shoot, studio } from '../lab/page/studio';
import type { Hole } from './holes';
import type { PieceAsked, PieceMade } from './pieces.worker';

/** Each foe's builder, its module loaded as it's asked for: the models' registry would load every hero with it. */
const BUILDERS: Record<string, () => Promise<() => Model>> = {
  // sorted
  barkhulk: async () => (await import('../../src/entities/models/treant')).buildTreant,
  brute: async () => (await import('../../src/entities/models/brute')).buildBrute,
  husk: async () => (await import('../../src/entities/models/husk')).buildHusk,
  imp: async () => (await import('../../src/entities/models/imp')).buildImp,
  mossback: async () => (await import('../../src/entities/models/mossback')).buildMossback,
  sporecaller: async () => (await import('../../src/entities/models/sporecaller')).buildSporecaller,
  thornling: async () => (await import('../../src/entities/models/thornling')).buildThornling,
  witch: async () => (await import('../../src/entities/models/witch')).buildWitch,
};

const LISTS = import.meta.glob<{ sculpt: () => Pieces }>('../../src/entities/models/sculpts/*/pieces.ts');

/** the pieces made at once: the PC is shared */
const AT_ONCE = Math.min(6, Math.max(1, Math.floor(navigator.hardwareConcurrency / 3)));

/** a foe pictured: each view's picture (a data URL), what it's drawn with, and where the time went (ms) */
export interface FoePictured {
  pictures: Record<string, string>;
  triangles: number;
  bytes: number;
  pieces: { name: string; triangles: number; holes: Hole[]; ms: number }[];
  took: Record<string, number>;
}

// (the lab's studio reads the browser's time from the lab's clock, which stands still there: here it's the browser's)
Object.assign(window, {
  __labClock: { realNow: () => performance.now(), realFrame: () => new Promise((done) => setTimeout(done, 8)) },
});

/** The engine, booted with an empty scene. */
async function boot(): Promise<void> {
  G.scene = new World();
  // (the bark is made on this page, not by the game's loading workers, and only from its photo once that's decoded:
  // without it the forest's foes were pictured in a bark the game never shows)
  await Promise.all([initRenderer(document.getElementById('game')!, false, G.scene), photosFor('bark')]);
  G.scene.environment = envMap(null, {} as Parameters<typeof envMap>[1]);
  particles.init(G.scene);
  // (the engine asks the arena which place a frame is of: here it is none)
  G.arena = { place: 'studio', room: null, hallShown: false, villageDaylight: 0 } as unknown as typeof G.arena;
}

/** `kind`'s pieces made, several workers at once, handed to its next build, those `without` names drawn as nothing;
 *  each one's triangles and time. */
async function sculpted(kind: string, without: string[]): Promise<FoePictured['pieces']> {
  const list = (await LISTS[`../../src/entities/models/sculpts/${kind}/pieces.ts`]()).sculpt();
  const left = Object.keys(list);
  const unknown = without.filter((name) => !left.includes(name));
  if (unknown.length) throw new Error(`${kind} has no piece ${unknown.join(', ')} (its pieces: ${left.join(', ')})`);
  const made: PackedPieces = {};
  const told: FoePictured['pieces'] = [];
  const work = async (): Promise<void> => {
    const worker = new Worker(new URL('./pieces.worker.ts', import.meta.url), { type: 'module' });
    for (let name = left.shift(); name; name = left.shift()) {
      const { piece, holes = [], ms, error } = await new Promise<PieceMade>((done, fail) => {
        worker.onmessage = ({ data }) => done(data);
        worker.onerror = (event) => fail(new Error(event.message));
        worker.postMessage({ kind, name } satisfies PieceAsked);
      });
      if (!piece) throw new Error(error);
      if (without.includes(name)) piece.index = new Uint32Array(3);
      made[name] = piece;
      const corners = piece.index?.length ?? piece.attributes.position.array.length / 3;
      told.push({ name, triangles: corners / 3 * (list[name].twin ? 2 : 1), holes, ms });
    }
    worker.terminate();
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, left.length) }, work));
  giveSculpted(kind, made);
  return told;
}

const booted = boot();

/** Foe `kind` made and pictured from each of its views, but for the pieces `without` names. */
export async function picture(kind: string, without: string[] = []): Promise<FoePictured> {
  const marks: [string, number][] = [['start', performance.now()]];
  const mark = (name: string): void => { marks.push([name, performance.now()]); };
  await booted;
  mark('engine');
  const [build, pieces] = await Promise.all([BUILDERS[kind](), sculpted(kind, without)]);
  mark('sculpt');
  const model = atEase(build());
  mark('model');
  const scene = studio(true);
  scene.add(model.root);
  scene.updateMatrixWorld(true);
  const { tiles } = await shoot({ drawing: false } as Lab, scene, framedFrom(FRAMES[kind]));
  mark('pictures');
  const took = Object.fromEntries(marks.slice(1).map(([name, at], k) => [name, at - marks[k][1]]));
  const pictures = Object.fromEntries(tiles.map(({ view, png }) => [view, png]));
  const { triangles } = countsOf(model.root);
  const bytes = bytesOf(model.root);
  scene.remove(model.root);
  model.dispose();
  return { pictures, triangles, bytes, pieces, took };
}

Object.assign(window, { foeStudio: { picture, foes: Object.keys(BUILDERS) } });
