// The heroes standing in the place this game's hero does, by their games' ids (net/placeLife.ts), as the village's folk
// see them: who is in Odo's shop, who is nearest, who talks to him. Every game of a party reads the same ids, so the one
// that leads the place says which of them a villager heeds and each shows him to that hero's own place.
import { placeLife } from '../net/placeLife';
import { G } from '../state';
import type { Player } from '../entities/player';
import { standsAloft } from './ground';
import type { Vec3 } from '../engine/api/index.ts';

export interface HeroHere { id: string; player: Player }

/** this game's own hero's name where it's in no party (its id there is '') */
const ALONE = 'me';
/** the name here of the hero whose game goes by `id` in the party */
export const idHere = (id: string): string => id || ALONE;

/** The heroes in this place: this game's own first, then his partners. */
export function heroesHere(): HeroHere[] {
  const here: HeroHere[] = G.player ? [{ id: idHere(placeLife.me), player: G.player }] : [];
  for (const one of placeLife.partners) if (one.player) here.push({ id: one.id, player: one.player });
  return here;
}

/** Whether `player` is on the place's upper floor (a loft, the library's gallery): over the heads of those who keep to
 *  its lower, neither looked up at nor waited for as one in their way. */
export const overhead = (player: Player): boolean => (player.local ? standsAloft() : !!player.remote.upper);

/** how much nearer another hero must stand to be heeded in the last one's stead (m) */
const NEARER_BY = 0.4;

/** The hero nearest `at` (world), `was` while no other is nearer by more than a little: two who stand as near as each
 *  other never have him look from one to the other. */
export function nearestHero(heroes: readonly HeroHere[], at: { x: number; z: number }, was = ''): HeroHere | undefined {
  let best: HeroHere | undefined, near = Infinity;
  for (const one of heroes) {
    const d = Math.hypot(one.player.pos.x - at.x, one.player.pos.z - at.z) - (one.id === was ? NEARER_BY : 0);
    if (d < near) { near = d; best = one; }
  }
  return best;
}

/** Where hero `id` stands (world), if he's here. */
export const placeOfHero = (heroes: readonly HeroHere[], id: string): Vec3 | undefined => heroes.find((one) => one.id === id)?.player.pos;

/** how often a talk that goes on is told the lead (s), and how long after it was last told it's over (s) */
const TOLD_EVERY = 1, OVER_AFTER = 2.5;

/** Who talks to villager `id`: each game says so of its own hero while it lasts, and the lead reads who. */
export class Talks {
  private readonly till = new Map<string, number>();
  /** what else is said of each one's talk (`keep`) */
  private readonly words = new Map<string, unknown>();
  private open = false;
  private word: unknown;
  private toldAt = -Infinity;
  private led = false;

  constructor(private readonly id: string) {}

  /** A frame of this game's own hero's talk with him, `open` or not; `word`: a plain value the others should know of it
   *  (how many lines he's said), told as it changes. */
  keep(open: boolean, word?: string | number): void {
    // The room calls now() only on the lead. Retire its list here on
    // losing the role, before fresh messages reach a returning lead.
    if (!placeLife.leads && this.led) this.forgetLead();
    const due = open && (word !== this.word || Math.abs(placeLife.time - this.toldAt) > TOLD_EVERY);
    if (open === this.open && !due) return;
    this.open = open;
    this.word = word;
    this.toldAt = placeLife.time;
    placeLife.tell(this.id, { talk: open, word });
  }

  /** A word of a hero's talk with him, at the lead's. */
  said(who: string, what: unknown): void {
    const { talk, word } = (what ?? {}) as { talk?: boolean; word?: unknown };
    this.words.set(idHere(who), word);
    if (talk) this.till.set(idHere(who), placeLife.time + OVER_AFTER);
    else if (talk === false) this.till.delete(idHere(who));
  }

  /** Who talks to him now, the first of them ('' no one), as the lead has it; `was`: as it was last said, which a game
   *  that has just come to lead goes on from. */
  now(was: string): string {
    if (!placeLife.leads) { this.forgetLead(); return was; }
    if (!this.led) {
      this.led = true;
      // A partner can already have opened or closed a talk in the
      // interval between the handover and this room's first pose.
      if (was && was !== idHere(placeLife.me) && !this.words.has(was)) this.till.set(was, placeLife.time + OVER_AFTER);
      if (this.open) this.said(placeLife.me, { talk: true, word: this.word });
    }
    const heroes = heroesHere();
    for (const [who, till] of this.till) {
      if (till >= placeLife.time && heroes.some((one) => one.id === who)) return who;
      this.till.delete(who);
    }
    return '';
  }

  /** What `who` last said of his talk with him. */
  wordOf<T>(who: string): T | undefined { return this.words.get(who) as T | undefined; }

  private forgetLead(): void {
    this.till.clear();
    this.words.clear();
    this.led = false;
  }

  clear(): void {
    this.forgetLead();
    this.open = false;
    this.toldAt = -Infinity;
  }
}
