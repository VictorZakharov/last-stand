// `lab merchant`'s check of PR 1025's preview gear (`src/loot/pr1025Gear.ts`): seeded on that PR's preview alone (and
// a dev build asked for it with `?pr1025Gear`), dormant on every other host, production and the other previews among
// them. Then every class's hero as the preview gives it: each rarity the PR lets Odo trade in the inventory (which he
// is paid from) as many as
// it says, every piece one he takes and as honest as play could roll, his best Crypt wave past Odo's legendary's, and
// a trade each way within reach (his legendary bought with epics, and with an ascendant alone). `canary` judges the
// hosts by a test that takes any PR's preview, which must be caught.
import { CLASS_IDS, CLASSES } from '../../../src/data/classes/index';
import { STOCKED_FROM } from '../../../src/data/merchant';
import { RUN } from '../../../src/data/balance';
import { legalItem } from '../../../src/loot/legal';
import { fewestFor, offer, stockOf, takes } from '../../../src/loot/merchant';
import { givePr1025Gear, pr1025Here, seedPr1025Gear, STASHED } from '../../../src/loot/pr1025Gear';
import type { Item, Profile } from '../../../src/types';

/** A host, the address's query and whether the build is a dev one, and whether the gear must be seeded there. */
interface HostCase { host: string; search: string; dev: boolean; seeds: boolean }

const PREVIEW = 'pr-1025.ls.wellscoped.dev';
const ASK = '?pr1025Gear';

/** every host the game is served from that matters, and what the gear must do there */
const HOSTS: readonly HostCase[] = [
  { host: PREVIEW, search: '', dev: false, seeds: true },
  { host: PREVIEW, search: ASK, dev: false, seeds: true },
  { host: 'ls.wellscoped.dev', search: '', dev: false, seeds: false },
  { host: 'ls.wellscoped.dev', search: ASK, dev: false, seeds: false },
  { host: 'victorzakharov.github.io', search: ASK, dev: false, seeds: false },
  { host: 'pr-1024.ls.wellscoped.dev', search: '', dev: false, seeds: false },
  { host: 'pr-10250.ls.wellscoped.dev', search: '', dev: false, seeds: false },
  { host: 'pr-1025.ls.wellscoped.dev.evil.example', search: '', dev: false, seeds: false },
  { host: 'c-0123456789ab.ls.wellscoped.dev', search: '', dev: false, seeds: false },
  { host: 'localhost', search: '', dev: true, seeds: false },
  { host: 'localhost', search: ASK, dev: true, seeds: true },
];

/** The test the hosts are judged by: the game's, or the canary's, which takes any PR's preview. */
type HostTest = (host: string, search: string, dev: boolean) => boolean;
const ANY_PREVIEW: HostTest = (host, search, dev) => host.startsWith('pr-') || pr1025Here(host, search, dev);

/** The hosts each judged: a problem for each that seeds where it mustn't or doesn't where it must. */
function checkHosts(test: HostTest, lines: string[], problems: string[]): void {
  const wrong = HOSTS.filter((c) => test(c.host, c.search, c.dev) !== c.seeds);
  const seeding = HOSTS.filter((c) => c.seeds).map((c) => `${c.host}${c.search}${c.dev ? ' (dev)' : ''}`);
  lines.push(`PR 1025's gear: seeded on ${seeding.join(', ')} alone of ${HOSTS.length} hosts`
    + (wrong.length ? `, wrong on ${wrong.length}` : ''));
  for (const c of wrong) {
    const said = c.seeds ? 'not seeded' : 'seeded';
    problems.push(`PR 1025's gear ${said} on ${c.host}${c.search}${c.dev ? ' (dev)' : ''}`);
  }
}

/** A hero of `classId` as a new save makes him, in memory alone: nothing in his inventory or stash, no wave reached. */
function bareHero(classId: string): Profile {
  return {
    classId,
    equipped: {},
    inventory: [],
    stash: [],
    records: { bestWave: 0, bestBanked: {}, bestReached: {}, runs: 0, banked: 0, bestScore: 0, kills: 0, time: 0 },
  };
}

/** Whether `item` stands as honest play could roll it (`legal.ts` cuts nothing off a copy, at no margin). */
function honest(item: Item, classId: string): boolean {
  return !legalItem(structuredClone(item), CLASSES[classId], { margin: 1, ilvlMost: 1000 });
}

/** One class's hero given the gear: what's wrong with it, if anything. */
function heroWrongs(classId: string): string[] {
  const p = bareHero(classId);
  givePr1025Gear(p);
  const wrongs: string[] = [];
  for (const { rarity, count } of STASHED) {
    const held = p.inventory.filter((it) => it.rarity === rarity).length;
    if (held !== Math.min(count, RUN.stores.inventory)) wrongs.push(`${held} ${rarity}, not ${count}`);
  }
  if (p.inventory.some(it => !takes(it))) wrongs.push('a piece Odo will not take');
  if (p.inventory.some(it => !honest(it, classId))) wrongs.push('a piece past what play could roll');
  if ((p.records.bestReached.crypt ?? 0) < STOCKED_FROM.legendary)
    wrongs.push('no wave reached where he sells a legendary');
  const legendary = stockOf(p).find(it => it.rarity === 'legendary');
  if (!legendary) return [...wrongs, 'no legendary in his stock'];
  const withEpics = fewestFor(p, legendary);
  if (!offer(p, legendary, withEpics).enough) wrongs.push('his legendary not bought with the lesser gear');
  const ascendant = p.inventory.find(it => it.rarity === 'ascendant');
  if (!ascendant || !offer(p, legendary, [ascendant.id]).enough)
    wrongs.push('his legendary not bought with an ascendant');
  return wrongs;
}

/** What the page's storage holds now, to be put back as it was (`stockOf` saves the heroes it's given). */
function keptStorage(): Map<string, string> {
  const kept = new Map<string, string>();
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    kept.set(key, localStorage.getItem(key)!);
  }
  return kept;
}

function putBack(kept: Map<string, string>): void {
  localStorage.clear();
  for (const [key, value] of kept) localStorage.setItem(key, value);
}

/** The whole check: the hosts, the lab's own page (a dev build not asked: dormant), and every class's hero. */
export function previewGear(canary: boolean, lines: string[], problems: string[]): void {
  checkHosts(canary ? ANY_PREVIEW : pr1025Here, lines, problems);
  const kept = keptStorage();
  try {
    const seededHere = seedPr1025Gear(bareHero(CLASS_IDS[0]), true);
    lines.push(`PR 1025's gear on the lab's page (${location.hostname}): ${seededHere ? 'seeded' : 'dormant'}`);
    if (seededHere) problems.push('PR 1025\'s gear seeded on the lab\'s page, unasked');
    for (const classId of CLASS_IDS) {
      const wrongs = heroWrongs(classId);
      lines.push(
        `PR 1025's gear, the ${classId}: ${wrongs.length ? wrongs.join('; ') : 'a trade each way within reach'}`
      );
      for (const wrong of wrongs) problems.push(`PR 1025's gear, the ${classId}: ${wrong}`);
    }
  } finally {
    putBack(kept);
  }
}
