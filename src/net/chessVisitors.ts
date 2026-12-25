// A villager's visit to a hero at chess shown on every game of the party: he gets up, walks to the board, thinks over
// his moves and walks back for all who stand in the room, and his work stops on every game meanwhile, the host's too
// (it runs Bertram's: world/tavernKeeper.ts). The game he visits tells it (`cgv`) as it changes and every few seconds,
// so one who comes in later sees him at the board; the walk itself each plays (world/chessVisit.ts). The game they
// play is told by `cgw` (net/chessMatch.ts).
import { PLAYERS, setAway, type Villager } from '../chess/villagers';
import type { Colour } from '../chess/rules';
import { G } from '../state';
import { hideVisit, showVisit, type visiting } from '../world/chessVisit';
import { chessTable } from '../world/chessTable';
import { onMessages } from './messages';
import { placeLife } from './placeLife';
import { selfId, sendTavern, session } from './session';

/** how often it's told unchanged, and how long after its last word it's over (ms) */
const TOLD_EVERY = 3000, SILENT = 9000;
/** how long his walk back takes, for a game that doesn't show it (ms), and the most of a visit lived through at once by
 *  one who comes in (s: by then he's sat) */
const WALK_BACK = 9000, CATCH_UP = 16;

let toldKey = '', toldAt = 0;

/** This game's own visitor told to the party as he is now (`over`: he's back at his work). */
export function tellVisit(guest: NonNullable<ReturnType<typeof visiting>>, thinking: boolean, worried: boolean, over = false): void {
  if (!selfId()) return;
  const now = performance.now(), key = [guest.id, guest.returning, thinking, worried, over].join();
  if (key === toldKey && now - toldAt < TOLD_EVERY) return;
  toldKey = over ? '' : key;
  toldAt = now;
  sendTavern({
    t: 'cgv', id: guest.id, side: guest.side, for: Math.round(guest.elapsed * 10) / 10,
    ...(guest.returning ? { back: 1 } : {}), ...(thinking ? { think: 1 } : {}), ...(worried ? { worry: 1 } : {}), ...(over ? { over: 1 } : {}),
  });
}

interface Told {
  from: string;
  side: Colour;
  /** how long the visit had lasted when last told (s), and when that was heard (ms) */
  lasted: number;
  heard: number;
  back: boolean;
  think: boolean;
  worry: boolean;
  /** when his work goes on here if this game doesn't show his walk back (ms; none: he's still at the board) */
  free?: number;
  shown?: NonNullable<ReturnType<typeof showVisit>>;
}
const told = new Map<Villager, Told>();

onMessages(['cgv'], (m, from) => {
  if (!session.peers.has(from) || typeof m.id !== 'string' || !Object.hasOwn(PLAYERS, m.id)) return;
  const id = m.id as Villager, now = performance.now(), was = told.get(id);
  if (was && was.from !== from && was.free === undefined) return;
  if (!was && m.over) return;
  const one: Told = was ?? { from, side: 'w', lasted: 0, heard: now, back: false, think: false, worry: false };
  one.from = from;
  one.side = m.side === 'b' ? 'b' : 'w';
  one.lasted = typeof m.for === 'number' && Number.isFinite(m.for) ? m.for : 0;
  one.heard = now;
  // (home already, or gone from the room with him still at the board: his walk back is each game's own)
  if (m.over) one.free ??= now + (one.back ? 0 : WALK_BACK);
  one.back = !!m.back || !!m.over;
  one.think = !!m.think;
  one.worry = !!m.worry;
  told.set(id, one);
});

/** A frame of every partner's visitor. */
export function stepVisitors(dt: number): void {
  const now = performance.now();
  for (const [id, one] of told) {
    if (one.free === undefined && (now - one.heard > SILENT || !session.peers.has(one.from))) {
      one.back = true;
      one.free = now + WALK_BACK;
    }
    const here = G.mode !== 'run' && G.arena.room === PLAYERS[id].home && !!chessTable();
    if (!here && one.shown) { hideVisit(id); one.shown = undefined; }
    setAway(id, true);
    // (once he's where the others have him: he goes back there after)
    if (here && !one.shown && !one.back && placeLife.known) {
      one.shown = showVisit(id, one.side);
      const late = Math.min(CATCH_UP, one.lasted + (now - one.heard) / 1000);
      if (one.shown && late > 1) for (let t = 0; t < late; t += 1 / 20) one.shown.update(1 / 20);
    }
    if (one.shown) {
      if (one.back) one.shown.leave();
      if (one.shown.update(dt, one.think, one.worry)) { hideVisit(id); told.delete(id); }
    } else if (one.free !== undefined && now >= one.free) {
      told.delete(id);
      setAway(id, false);
    }
  }
}
