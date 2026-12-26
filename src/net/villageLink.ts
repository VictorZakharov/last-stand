// The village's life shared by a whole party (from Kenneth: "synced for all people in party"): its animals, birds and
// whatever else goes about by itself out of doors. One game leads, of those whose hero is out in the village the one in
// the lowest slot, so it goes on while the host is off in a run; it decides what each creature does, and tells the
// others only as one changes its mind (where it goes, what it does there), and everything again every few seconds for
// whoever has just come. Each game walks its own copies, which end where the leader's do. `villageClock` is one clock
// for them all: what runs by it alone (the fish, where they hold) needs nothing sent.
import { G } from '../state';
import { onMessages } from './messages';
import type { Player } from '../entities/player';

/** What the village asks of the party, set by net/session.ts as it loads (as `tavernLink.ts` is, for its reason). */
export interface VillageLink {
  send(m: Record<string, unknown>, to: readonly string[]): void;
  /** this game's slot in the village, and the partners out in it now */
  slot(): number;
  outdoors(): { id: string; slot: number; player: Player }[];
}
let link: VillageLink = { send: () => {}, slot: () => 0, outdoors: () => [] };
export function setVillageLink(to: VillageLink): void { link = to; }

/** Share a hero's animal visits only with the other heroes outside. */
export function tellOutdoors(packet: Record<string, unknown>): void {
  const to = link.outdoors().map(({ id }) => id);
  if (to.length) link.send(packet, to);
}

/** What one creature is told as: its number in its kind's list, then what it's about, in plain numbers. */
export type Said = readonly number[];
/** A kind of life shared: what each of its creatures is about now, and one taken from the game that leads. */
export interface SharedLife {
  /** what creature `k` is about, and whether that has changed since it was last told */
  said(k: number): number[];
  changed(k: number): boolean;
  count(): number;
  hear(k: number, said: Said): void;
}
const LIVES = new Map<string, SharedLife>();
/** A kind of life shared by the party, as `key` (one letter: it's sent). */
export function shareLife(key: string, life: SharedLife): void { LIVES.set(key, life); }

/** how often what changed is told, and everything (s) */
const NEWS = 0.1, WHOLE = 4;
/** for a harness's canary: every game goes by its own mind, as before */
export const lifePlant = { apart: false };

let ahead = 0, sayT = 0, wholeT = 0, heardBy = '';
/** The village's clock (s), one for every game in the room. */
export const villageClock = (): number => G.time + ahead;

/** The partner whose game leads the village, '' where this one does: the lowest slot of those out in it. */
function leader(): string {
  let id = '', slot = link.slot();
  for (const one of link.outdoors()) if (one.slot < slot) ({ id, slot } = one);
  return id;
}

/** Whether this game decides what the village's creatures do. */
export const leadsVillage = (): boolean => lifePlant.apart || leader() === '';

/** The party told, each frame the village shows. */
export function tellVillage(dt: number): void {
  const others = link.outdoors();
  sayT -= dt;
  wholeT -= dt;
  if (!others.length || lifePlant.apart || !leadsVillage() || sayT > 0) return;
  sayT = NEWS;
  const to = others.map(({ id }) => id), who = to.join();
  // (whoever has just come out is told everything at once)
  const all = wholeT <= 0 || who !== heardBy;
  if (all) { wholeT = WHOLE; heardBy = who; }
  const m: Record<string, unknown> = { t: 'vl', c: Math.round(villageClock() * 1000) };
  let any = all;
  for (const [key, life] of LIVES) {
    const rows: number[][] = [];
    for (let k = 0; k < life.count(); k++) if (life.changed(k) || all) rows.push([k, ...life.said(k).map((v) => Math.round(v * 100) / 100)]);
    if (rows.length) { m[key] = rows; any = true; }
  }
  if (any) link.send(m, to);
}

onMessages(['vl'], (m, from) => {
  // (from the one who leads alone, as this game sees it: two never both told it what to do)
  if (lifePlant.apart || from !== leader()) return;
  if (typeof m.c === 'number' && Number.isFinite(m.c)) {
    const off = m.c / 1000 - villageClock();
    // (eased onto it: a late message would have set it back)
    ahead += Math.abs(off) > 1.5 ? off : off * 0.08;
  }
  for (const [key, life] of LIVES) {
    const rows = m[key];
    if (!Array.isArray(rows)) continue;
    for (const row of rows as unknown[]) {
      if (!Array.isArray(row) || !row.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      const [k, ...said] = row as number[];
      if (Number.isInteger(k) && k >= 0 && k < life.count()) life.hear(k, said);
    }
  }
});

/** The heroes out in the village on this screen: what its creatures take notice of. */
export const heroesOutdoors = (): Player[] => G.players.filter((p) => p.alive && !p.away);
