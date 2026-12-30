// A house's room built off the page (#1506): started spare as the hero nears a door, told to load that house's builder
// ahead (`RoomAsk.load`), then told the house to build and what the page says a build reads (`Told`, carriers.ts).
// It runs the house's builder whole (waiting where a piece waits) and what's pure of its finish (`prepareRoom`),
// packs the room and what it left in its modules' stores (`pack`, roomPack/), and hands them over, its buffers
// moved, not copied, its painted canvases as their pixels (a bitmap of its own reads blank once it ends); then it
// ends. The maps are the page's: each canvas stands for its map by its recipe.
import { Node } from '../engine/api/index.ts';
import { mapRecipeOf, mapsAsRecipes } from '../core/textures';
import { keptOnPage } from '../core/keptPictures';
import { carriedNow, hear } from './roomPack/carriers';
import { loadFonts } from './roomPack/fonts';
import { pack } from './roomPack/pack';
import type { Built, Laid } from './rooms';
import type { Unfinished } from './roomFinish';
import { prepareRoom, settleStill } from './roomPrepare';
import type { RoomAsk, RoomBuilt, RoomStep } from './roomWorker';

/** Every 2D canvas painted here is read back to cross to the page (`pack`'s pixels), so each is drawn on the CPU
 *  (`willReadFrequently`): on the GPU each read is a round trip to the GPU's process, waiting behind its work, and in
 *  a room of eight pages, each compiling its pipelines, the Homestead's build hung in its packing for good, every
 *  other house's build queued behind it (its marks: settled, never packed; `lab coop --scenarios load --party 8`). */
function paintOnTheCpu(): void {
  type Open = (kind: string, options?: object) => unknown;
  const prototype = OffscreenCanvas.prototype as unknown as { getContext: Open };
  const open = prototype.getContext;
  prototype.getContext = function cpuContext(this: OffscreenCanvas, kind: string, options?: object): unknown {
    const asked = kind === '2d' ? { ...options, willReadFrequently: true } : options;
    return open.call(this, kind, asked);
  };
}
paintOnTheCpu();

/** The page told a step reached (marked on its timeline: what a build that never answers got to). */
function reached(step: string): void {
  const said: RoomStep = { step };
  self.postMessage(said);
}

type Made = Built<unknown> | Laid<unknown> | { unfinished?: undefined };
type Builder = (group: Node) => Made | Generator<void | PromiseLike<unknown>, Made, undefined>;
// (the chair field's room, Highwarden's and Odo's memory of the old wall are built on the page alone, never here: left
// out, so this worker holds none of them)
const BUILDERS = import.meta.glob<Builder>(['./houses/*.ts', '!./houses/castle*.ts', '!./houses/chairs.ts', '!./houses/oldWall.ts'],
  { import: 'build' });

/** The house's room built whole, its pieces run one after another. */
async function buildWhole(id: string): Promise<Unfinished> {
  const load = BUILDERS[`./houses/${id}.ts`];
  if (!load) throw new Error(`No room for house "${id}"`);
  const build = await load();
  const group = new Node();
  group.name = `room ${id}`;
  const building = build(group);
  let made: Made;
  if ('next' in building) {
    for (;;) {
      const piece = building.next();
      if (piece.done) {
        made = piece.value;
        break;
      }
      if (piece.value) await piece.value;
    }
  } else made = building;
  if (!made.unfinished) throw new Error(`house "${id}" finishes its own room: it can't be built off the page`);
  return made as Unfinished;
}

/** A room as built, what's pure of its finish done here too and ready to cross: a room of the kit's prepared (its
 *  still casters baked and its still parts merged: on the page they were most of what the tavern cost it, its seal
 *  60 ms, its merge 35), its stream of random numbers left here (nothing on the page draws from it, `streamLeft`); a
 *  laid room's still casters baked and its still parts merged again with them (`settleStill`), as the arena does. */
function settled(made: Unfinished): Unfinished {
  if ('laid' in made) {
    settleStill(made.group);
    return made;
  }
  made.prepared = prepareRoom(made.id, made.b, true);
  const { rng: _stream, ...left } = made.b;
  return { ...made, b: left as Built<unknown>['b'] };
}

/** A picture kept by its name the page has its own of, named so (none of its pixels cross). */
function keptOnPageKey(canvas: object): { kept: string } | null {
  const kept = keptOnPage(canvas);
  return kept ? { kept } : null;
}

self.onmessage = async ({ data }: MessageEvent<RoomAsk>) => {
  if ('load' in data) {
    // (its typefaces too, which its signs are lettered in)
    void loadFonts(data.fonts);
    // (its modules fetched and run now, as the hero walks up: in the dev server one by one, 300 ms of the tavern's
    // wait; a failure here is met again by the build, which says it)
    void BUILDERS[`./houses/${data.load}.ts`]?.().catch(() => {});
    return;
  }
  try {
    reached('asked');
    mapsAsRecipes();
    hear(data.told);
    const asked = performance.now();
    await loadFonts(data.fonts);
    reached('fonts loaded');
    const from = performance.now();
    const made = await buildWhole(data.build);
    reached('built');
    const crossing = { made: settled(made), carried: carriedNow() };
    const built = performance.now();
    reached('settled');
    const { value, transfer } = await pack(crossing, (canvas) => mapRecipeOf(canvas) ?? keptOnPageKey(canvas));
    reached('packed');
    const answer: RoomBuilt = {
      crossed: value, fontsMs: from - asked, buildMs: built - from, packMs: performance.now() - built,
    };
    self.postMessage(answer, { transfer });
  } catch (error) {
    const answer: RoomBuilt = { failed: (error as Error).stack ?? String(error) };
    self.postMessage(answer);
  }
  self.close();
};
