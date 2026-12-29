// What a room's build keeps in its modules, carried from the worker that built it to the page (#1506): a module's
// list or map the build adds to (the tavern's table tops, the stools, the chess boards, the pages, the doors' glows)
// is the worker's alone, so each is read there as the build ends, packed with the room (its nodes and materials the
// room's own, shared by identity) and kept again on the page. And what the page says that a build reads (the plates
// plain or not) is told the worker as it begins. A module whose store a builder adds to is listed here, or what it
// adds is lost on the page.
import { keepPieces, piecesKept } from '../../furniture/world/furnitureKit';
import { glowsKept, keepGlows } from '../doorGlow';
import { keepPages, pagesKept } from '../parchments';
import { keepStillShadows, stillShadowsKept } from '../propKit';
import { keepShadowsOnly, shadowsOnlyKept } from '../culling';
import { homeSetKept, keepHomeSet, keepStools, stoolsKept } from '../wordwatchSeats';
import { keepTables, tablesKept } from '../chessTable';
import { keepShelfBooks, shelfBooksKept } from '../homeFurniture';
import { plainSlipware, setPlainSlipware } from '../slipware';
import { curiosToTell, hearCurios } from '../curiosBuilt';
import { heardKept, keptNames } from '../../core/keptPictures';
import type { DecorId } from '../../data/decor';
import { shelf } from '../scrollShelf';
import { TOP_THINGS } from '../tavernTables';
import { keepPins, pinsKept } from '../warTablePins';
import { CRYSTALS_GROWN } from '../trials/crystals';
import { WARDEN_PARTS } from '../trials/walls';
import { ROCKS_LAID, TRIALS_ROCK } from '../houses/trials';

/** A module's store a build adds to: read in the worker as the build ends, kept on the page. */
interface Carrier<Kept> {
  /** What the build left in the store (the worker's: what this build alone added). */
  kept(): Kept;
  /** `kept` added to the page's store. */
  keep(kept: Kept): void;
}

const carrier = <Kept>(kept: () => Kept, keep: (kept: Kept) => void): Carrier<Kept> => ({ kept, keep });

/** A build's own list kept in the page's in its place, where it made any: the Trials' crystals as grown and the
 *  Wardens' parts as carved (dev builds' alone, for the lab). */
function keepList<Item>(list: Item[], kept: readonly Item[]): void {
  if (kept.length) list.splice(0, Infinity, ...kept);
}

/** The chamber's rock and spires as laid kept, where the build laid them (dev builds' alone, for the lab; the Trials'
 *  islands' rock each, `ROCKS_LAID`, kept whatever). */
function keepTrialsRock(kept: typeof TRIALS_ROCK): void {
  if (kept.geometry) Object.assign(TRIALS_ROCK, kept);
}

/** The Trials' crystals as grown, to carry: what each was rooted by left behind (`Ground`'s tests are closures,
 *  which can't cross, and no check reads them). */
function crystalsGrownKept(): typeof CRYSTALS_GROWN {
  return CRYSTALS_GROWN.map((grown) => ({ ...grown, rootedBy: null }));
}

// sorted
const CARRIERS: Record<string, Carrier<never>> = ({
  chessTables: carrier(tablesKept, keepTables),
  crystalsGrown: carrier(crystalsGrownKept, (kept: typeof CRYSTALS_GROWN) => keepList(CRYSTALS_GROWN, kept)),
  doorGlows: carrier(glowsKept, keepGlows),
  furniture: carrier(piecesKept, keepPieces),
  homeSet: carrier(homeSetKept, keepHomeSet),
  pages: carrier(pagesKept, keepPages),
  // (the library's alone: another house's build leaves it as it was)
  scrollShelf: carrier(() => ({ ...shelf }), (kept: typeof shelf) => { if (kept.glow) Object.assign(shelf, kept); }),
  shadowsOnly: carrier(shadowsOnlyKept, keepShadowsOnly),
  shelfBooks: carrier(shelfBooksKept, keepShelfBooks),
  stillShadows: carrier(stillShadowsKept, keepStillShadows),
  stools: carrier(stoolsKept, keepStools),
  // (a build empties it as it begins, so what it holds is the tavern's own)
  tableTops: carrier(() => [...TOP_THINGS], (kept: typeof TOP_THINGS) => { TOP_THINGS.splice(0, Infinity, ...kept); }),
  trialsRock: carrier(() => ({ ...TRIALS_ROCK }), (kept: typeof TRIALS_ROCK) => keepTrialsRock(kept)),
  trialsRocksLaid: carrier(() => ({ ...ROCKS_LAID }), (kept: typeof ROCKS_LAID) => Object.assign(ROCKS_LAID, kept)),
  wardenParts: carrier(() => [...WARDEN_PARTS], (kept: typeof WARDEN_PARTS) => keepList(WARDEN_PARTS, kept)),
  warTablePins: carrier(pinsKept, keepPins),
}) as unknown as Record<string, Carrier<never>>;

/** What the builds left in every store, by name (in the worker, as a build ends). */
export function carriedNow(): Record<string, unknown> {
  return Object.fromEntries(Object.entries(CARRIERS).map(([name, store]) => [name, store.kept()]));
}

/** What a build in a worker left, kept in the page's stores. */
export function keepCarried(carried: Record<string, unknown>): void {
  for (const [name, kept] of Object.entries(carried)) {
    const store = CARRIERS[name];
    if (!store) throw new Error(`no store "${name}" to keep a build's in`);
    store.keep(kept as never);
  }
}

/** What the page says a build reads (on the page, as one begins): the slipware's look, the curios Odo's shop
 *  shows (curiosBuilt.ts), and the pictures kept by name the page has (core/keptPictures.ts: none of theirs cross). */
export interface Told { plainSlipware: boolean; curios: DecorId[]; pictures: string[] }

/** What the page says now. */
export const toldNow = (): Told => ({ plainSlipware: plainSlipware(), curios: curiosToTell(), pictures: keptNames() });

/** What the page said, set in the worker before the build. */
export function hear(told: Told): void {
  setPlainSlipware(told.plainSlipware);
  hearCurios(told.curios);
  heardKept(told.pictures);
}
