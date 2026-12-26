// The Homestead's owned furniture built as the hero holds its door to go in, a piece at a time, each handed to the
// engine with its pipelines (the review of #1463): built in one task as he walked in, a save of 8 to 10 placed
// designs held the door up (the owl's mask, the blue tit's 16k strokes, the bread's 18k arcs), and their materials
// (feathers drawn both sides, the bread's vertex colours, the rose window's glow, the glazed panes) were first asked
// for in play. Built behind the lobby from its first seconds, every owned design was held on the GPU for a house he
// might never walk into (#1502; from the owner: "we should only load when player starts holding the E button to
// enter, it takes about 1sec, thats our time to load everything, we also have a loading bar"). So the door's hold
// asks for it (`furnitureWhileHeld`), and what the hold didn't finish is waited for under the house's Opening bar
// (`furnitureLeft`, game/rooms.ts). Built on the page, each design was still a frame of 40 to 80 ms while he held E
// (from the owner: "unacceptable"): the furniture's worker builds them (furniture/world/furnitureWorker.ts), and the page makes
// each again from what it sends, a few meshes a frame. A design bought later is built as Arrange first places it.
import { designs, mechanisms, type Design, type Mechanism } from '../data/joinery';
import { patterns } from './filigreeArt';
import { prepareLayer } from './filigree';
import type { Mesh, Node } from '../../engine/api/index.ts';
import { AHEAD } from '../../engine/pipelinesAside';
import { perfClock } from '../../core/perfClock';
import { homeOrdersOf } from '../../loot/decor';
import { G } from '../../state';
import { furnitureNode, packFurniture, unpacked, unpackFurniture } from '../world/furniture';
import { askAgain, askBuilt, loadBuilders, stillComing, whenCome } from '../world/furnitureWorker';
import { invitations } from '../../game/home';
import { sameScene, type RoomId } from '../../data/houses';
import { buildLater, buildOnly, finishInSlices, queued } from '../../game/behind';

/** Whether a door's hold builds pieces (off: a harness's canary, all is left for the bar), and whether they're
 *  built wherever he stands (a harness's canary: as they first were, from the lobby's first seconds) */
export const FURNITURE_AHEAD = { on: true, anywhere: false };

/** what a held door does a frame (ms by `perfClock`, pieces): a design made again from the worker's pack, or a
 *  few of its meshes handed over (`lab ui --states furnitureAhead` holds each frame of the hold to its budget) */
const WHILE_HELD = { ms: 4, most: 2 };
/** the most of what's left built in one task under the bar before a frame is painted (ms): at 50 the bar stood
 *  still for three frames a slice (the review of #1463); a design made again is a few ms, as a room's own piece */
const LEFT_SLICE_MS = 12;

/** each design built ahead and how long its piece took (ms by `perfClock`), the latest last: a harness's read */
export const FURNITURE_BUILT: { id: Design; ms: number }[] = [];

/** the key its job is queued by behind the lobby (`game/behind.ts`) */
export const FURNITURE_JOB = 'homestead furniture';

/** how many of a piece's meshes are handed to the engine a frame */
const HANDED_A_PIECE = 8;

/** the profile and its receipts last read, so the owned designs are read again only as either changes */
let readFor: { profile: object; orders: object | undefined } | null = null;

/** The designs the slot owns (collected: a receipt of 0) whose pieces aren't built yet. */
export function ownedUnbuilt(): Design[] {
  const orders = homeOrdersOf(G.profile);
  return designs.filter((id) => orders[id] === 0 && !unpacked(id));
}

/** The designs placed in a Homestead this player is invited to (not stored), owned here or not: a visitor's game
 *  shows the host's layout, and a design it doesn't own was built on the page as the house opened, 40 to 80 ms a
 *  piece (the review of #1463). */
function hostsPlaced(): Design[] {
  const placed = new Set<Design>();
  for (const home of invitations.values()) {
    for (const id of designs) if (home.layout[id] && !home.layout[id]!.stored) placed.add(id);
  }
  return [...placed];
}

/** Every design whose piece is wanted built and isn't yet: the slot's own, and those an invited home places. */
function wantedUnbuilt(): Design[] {
  const own = ownedUnbuilt();
  const theirs = hostsPlaced().filter((id) => !own.includes(id) && !unpacked(id));
  return [...own, ...theirs];
}

/** The invited homes' layouts last read, so the designs wanted are read again as an invitation comes or changes. */
const homesRead = (): object[] => [...invitations.values()].map((home) => home.layout);
let homesFor: object[] = [];
const sameHomes = (now: object[]): boolean => now.length === homesFor.length && now.every((l, i) => l === homesFor[i]);

/** The Homestead's room let go (game/roomsAhead.ts): each design built there that the slot no longer owns (sold,
 *  traded, another slot's) let go with it, geometry and all, to be built again by the worker if it's wanted again. */
export function letFurnitureGo(): void {
  const orders = homeOrdersOf(G.profile);
  const gone = designs.filter((id) => orders[id] !== 0 && unpacked(id) && packFurniture(id));
  if (!gone.length) return;
  askAgain(gone);
  readFor = null;
}

/** the designs the queued job builds (`furnitureLeft` waits for the worker's) */
let building: readonly Design[] = [];

/** Each design made again from the worker's pack as it comes (built on the page where the worker can't), then its
 *  meshes handed over a few a frame. */
function* steps(owned: readonly Design[]): Generator<void, void, undefined> {
  for (const id of owned) {
    yield;
    while (stillComing(id)) yield;
    if (unpacked(id)) continue;
    const start = perfClock.now();
    unpackFurniture(id);
    FURNITURE_BUILT.push({ id, ms: perfClock.now() - start });
    if (Object.hasOwn(mechanisms, id)) {
      for (const layer of patterns[id as Mechanism]) {
        yield;
        prepareLayer(layer);
      }
    }
    const meshes: Node[] = [];
    furnitureNode(id).traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part); });
    for (let from = 0; from < meshes.length; from += HANDED_A_PIECE) {
      yield;
      AHEAD.prepare?.(meshes.slice(from, from + HANDED_A_PIECE));
    }
  }
}

/** Whether he is in the Homestead (one house, both its rooms). */
export function inHomestead(): boolean {
  const room = G.arena?.room as RoomId | null | undefined;
  return !!room && sameScene(room, 'records');
}

/** a door's hold on the Homestead begun: its furniture asked for until he goes in or the slot changes */
let asked = false;

/** He stands at the door into `into`: the Homestead's has the furniture's worker load its builders' code (nothing
 *  built, nothing on the GPU), so the hold's first piece doesn't wait on it (517 ms of a dev build's). */
export function furnitureNear(into: RoomId): void {
  if (FURNITURE_AHEAD.on && sameScene(into, 'records')) loadBuilders();
}

/** A frame of a hold on the door into `into`: the Homestead's builds its owned furniture's next pieces. */
export function furnitureWhileHeld(into: RoomId): void {
  if (!FURNITURE_AHEAD.on || !sameScene(into, 'records')) return;
  asked = true;
  queueFurnitureAhead();
  buildOnly(FURNITURE_JOB, WHILE_HELD);
}

/** What the door's hold left of the furniture built, a slice before each `pause`, as house `id` opens: null
 *  where nothing is left (or it isn't the Homestead). */
export function furnitureLeft(id: RoomId, pause: () => Promise<void>): Promise<void> | null {
  if (!sameScene(id, 'records')) return null;
  asked = true;
  queueFurnitureAhead();
  // (he's going in: inside, the Homestead asks for its pieces itself; a piece bought after he leaves waits for the
  // door's next hold, never built in the village. Left asked, a later lab state found one built there)
  asked = false;
  if (!queued(FURNITURE_JOB)) return null;
  // (the worker's pieces waited for first: the steps would wait on them a slice at a time, doing nothing)
  return whenCome(building).then(() => finishInSlices(FURNITURE_JOB, pause, LEFT_SLICE_MS)).then(() => undefined);
}

/** The owned designs not built yet queued behind the lobby, read again once the profile or its receipts change
 *  (a slot's switch, a delivery collected, a trade): asked every lobby frame, it reads nothing otherwise. */
export function queueFurnitureAhead(): void {
  if (queued(FURNITURE_JOB)) return;
  const orders = G.profile.furnitureOrders;
  // (a slot's switch asks for nothing until its Homestead's door is held)
  if (readFor && readFor.profile !== G.profile) asked = false;
  if (!asked && !inHomestead() && !FURNITURE_AHEAD.anywhere) return;
  const homes = homesRead();
  if (readFor?.profile === G.profile && readFor.orders === orders && sameHomes(homes)) return;
  readFor = { profile: G.profile, orders };
  homesFor = homes;
  const owned = wantedUnbuilt();
  if (!owned.length) return;
  building = owned;
  askBuilt(owned);
  buildLater(FURNITURE_JOB, steps(owned), () => undefined);
}
