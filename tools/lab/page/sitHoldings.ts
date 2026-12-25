// `lab sit --holdings`: every way the hero can hold his weapons, on every seat asked for, on one page and with no
// picture taken. A weapon at a time, each on a page of its own booted for it, 12 holdings on 13 seats were hours of
// boots; here a page runs one after another, its frames passed over by the engine (`unread`), and says one line a sit.
import { G } from '../../../src/state';
import type { ClassDef } from '../../../src/types';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { inShard } from './shards.ts';
import { unread } from './unposed';

/** A way he holds his weapons: its name in the report, and what a set-up is asked for it. */
export interface Holding {
  name: string;
  fixture: Fixture;
}

/** A sit to run: a holding on a seat. */
interface Sit {
  name: string;
  fixture: Fixture;
  seat: string;
}

/** Tunable values each sit is tried with (`--tries`), as they were asked for. */
interface Try {
  name: string;
  tune?: Fixture['tune'];
}

/** What one sit came to: what's wrong, each as the seat's own measure says it. */
export type TrySeat = (seat: string, fixture: Fixture) => Promise<string[]>;

/** The ways a class can hold what it carries, each of its weapons in each style that takes it. */
export function holdingsOf(cls: ClassDef): Holding[] {
  const weapons = cls.bases?.weapon;
  // (a class that names no weapons of its own holds the one he rolled)
  if (!weapons) return [{ name: 'as he rolled', fixture: {} }];
  const holdings: Holding[] = [];
  for (const weapon of weapons) {
    if (cls.twoHanded?.includes(weapon)) {
      holdings.push({ name: weapon, fixture: { gear: 'twoHanded', weapon } });
      continue;
    }
    holdings.push({ name: weapon, fixture: { gear: 'oneHanded', weapon } });
    if (!cls.dualWield) continue;
    holdings.push({ name: `${weapon} and shield`, fixture: { gear: 'shield', weapon } });
    holdings.push({ name: `two of ${weapon}`, fixture: { gear: 'dual', weapon } });
  }
  return holdings;
}

/** The ways of holding his weapons asked for by name, or `all`. */
export function holdingsAsked(asked: readonly string[]): Holding[] {
  const every = holdingsOf(G.player.cls);
  // (a holding's whole name is that one alone: Sword, and not the Greatsword)
  const names = new Set(every.map((holding) => holding.name.toLowerCase()));
  const wanted = (name: string) => asked.map((each) => each.toLowerCase())
    .some((each) => (names.has(each) ? name.toLowerCase() === each : name.toLowerCase().includes(each)));
  const chosen = asked.includes('all') ? every : every.filter((holding) => wanted(holding.name));
  if (!chosen.length) {
    throw new Error(`lab: sit --holdings: none of ${asked.join(', ')} (${every.map((each) => each.name).join(', ')})`);
  }
  return chosen;
}

/** The sits asked for, seat by seat (a seat's place is slower to come to than a weapon is to take up). */
function sitsOf(asked: string[], seats: string[], shard?: string, tries: Try[] = [{ name: '' }]): Sit[] {
  const chosen = holdingsAsked(asked);
  const sits = seats.flatMap((seat) => chosen.flatMap((holding) => tries.map(({ name, tune }) => ({
    name: `${holding.name}, ${seat}${name && ` with ${name}`}`,
    fixture: { ...holding.fixture, ...(tune ? { tune } : {}) },
    seat,
  }))));
  const mine = new Set(inShard(sits.map((sit) => sit.name), shard));
  return sits.filter((sit) => mine.has(sit.name));
}

/** `run` with no picture taken: each asked for comes back with no tiles. */
async function unpictured<T>(lab: Lab, run: () => Promise<T>): Promise<T> {
  const { picture, screen, drawn, capture } = lab;
  const blank = (label: string): Pictured => ({ label, tiles: [], notes: [] });
  lab.picture = blank;
  lab.screen = async (label) => blank(label);
  lab.drawn = () => [];
  lab.capture = () => [];
  try {
    return await run();
  } finally {
    unread.on = false;
    Object.assign(lab, { picture, screen, drawn, capture });
  }
}

/** Every holding asked for on every seat: a line a sit that failed, the rest counted. */
export async function sitHoldings(lab: Lab, options: {
  asked: string[]; seats: string[]; shard?: string; tries?: Try[]; fixture: Fixture;
}, trySeat: TrySeat): Promise<Report> {
  const { asked, seats, shard, tries, fixture } = options;
  const sits = sitsOf(asked, seats, shard, tries);
  const problems: string[] = [];
  const text: string[] = [];
  const realNow = window.__labClock.realNow;
  let failed = 0;
  await unpictured(lab, async () => {
    for (const { name, fixture: held, seat } of sits) {
      const began = realNow();
      let found: string[];
      try {
        found = await trySeat(seat, { ...fixture, ...held });
      } catch (error) {
        found = [`it threw: ${error instanceof Error ? error.message : String(error)}`];
      }
      const seconds = ((realNow() - began) / 1000).toFixed(1);
      if (found.length) failed++;
      text.push(`  ${found.length ? 'FAIL' : 'ok  '} ${name} (${seconds} s)`);
      for (const each of found) problems.push(`sit: ${name}: ${each.replace(/^sit: /, '')}`);
    }
  });
  text.unshift(`the ${G.player.cls.id}: ${sits.length - failed} of ${sits.length} sits clean`);
  return { text: text.join('\n'), problems, moments: [] };
}
