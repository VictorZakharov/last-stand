// `lab saverefused`: a browser that stores no hero (its storage full, or closed to the page), and what the player is
// told. A wave is banked with every hero's save refused: the summary must say the spoils weren't saved, the lobby's
// card that this browser isn't saving (whole, and though the cloud's status is told again while it waits for the lobby,
// as a player signed in hears it), and the hero, asked for again, must still have them while storage hasn't. Try
// again with storage as full leaves the card up; with room, it stores him and the card goes. `--canary` leaves the card
// untold of the refusal, as every regular visit was before: the check must catch it.
import { G } from '../../../src/state';
import { gainLoot, startRun } from '../../../src/game/run';
import { loadProfile, peekProfile, profileKey } from '../../../src/loot/profile';
import { saveSlot } from '../../../src/loot/saveSlots';
import { onUnstored, SPOILS_UNSTORED } from '../../../src/loot/unstored';
import { clearWave, click, itemsOf, WAIT } from './bankFull';
import { saySaveTrouble } from '../../../src/ui/cloudToast';
import { cardFault, cardFaultMissed } from './toastCard';
import { screenClear } from './uiPerfAsk';
import type { Fixture, Lab, Pictured, Report } from './lab';
import type { Profile } from '../../../src/types';

/** Storage failure to simulate when saving the hero. */
export interface SaveRefusedOptions {
  fixture: Fixture;
  /** The card never told of a refusal, which the check must catch. */
  canary: boolean;
}

/** the spoils banked, few enough that the stores keep every one */
const SPOILS = 3;
/** frames for the card to be laid out and drawn once it's told */
const CARD_FRAMES = 30;
/** how long the card is waited for by the browser's own clock (ms): told in a run, it looks for the lobby every 2 s */
const CARD_WAIT_MS = 3000;

/** Every write of a hero's save refused as a full storage refuses it, until `allow`; every other write as ever. */
function refuseSaves(): { allow: () => void; restore: () => void; tries: () => number } {
  const write = Storage.prototype.setItem;
  let refusing = true;
  let tries = 0;
  Storage.prototype.setItem = function (this: Storage, key: string, value: string): void {
    if (refusing && /^last-stand(\.s\d)?\.profile\./.test(key)) {
      tries++;
      throw new DOMException('full', 'QuotaExceededError');
    }
    write.call(this, key, value);
  };
  return {
    allow: () => { refusing = false; },
    restore: () => { Storage.prototype.setItem = write; },
    tries: () => tries,
  };
}

const card = (): HTMLElement => document.getElementById('cloud-toast')!;
/** the lobby's card as shown: its words and its first button's, or '' with none up */
const cardSays = (): string => (card().classList.contains('hidden') ? ''
  : `${card().querySelector('.ct-text')?.textContent} [${card().querySelector('.ct-open')?.textContent}]`);

/** The lobby's card waited for, on the browser's clock as its own timer is, and drawn; whether it came. */
async function cardShown(lab: Lab): Promise<boolean> {
  for (let waited = 0; waited < CARD_WAIT_MS && cardSays() === ''; waited += 100) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await lab.step(CARD_FRAMES);
  return cardSays() !== '';
}

/** How many of `ids` hero `profile` carries or has in his chest. */
const heldBy = (profile: Profile | null, ids: string[]): number =>
  [...profile?.inventory ?? [], ...profile?.stash ?? []].filter((item) => ids.includes(item.id)).length;

/** A wave banked with `SPOILS` found in it; what the summary said of it, and the spoils' ids. */
async function bankAWave(lab: Lab): Promise<{ note: string; ids: string[] }> {
  if (!G.run) startRun(1);
  lab.letWavesCome();
  await lab.until(() => G.mode === 'run' && G.run?.phase === 'countdown', WAIT, 'saverefused: the run never started');
  const spoils = itemsOf(SPOILS, 90, 'ultimate');
  for (const item of spoils) gainLoot(item);
  await clearWave(lab);
  await click(lab, '#decision .bank');
  await lab.until(() => !!document.querySelector<HTMLElement>('#btn-summary')?.checkVisibility(), WAIT,
    'saverefused: the summary never showed');
  return {
    note: document.querySelector('#summary .sm-note')?.textContent ?? '',
    ids: spoils.map((item) => item.id),
  };
}

/** The hero's save refused through a bank, then taken. */
export async function saveRefused(lab: Lab, options: SaveRefusedOptions): Promise<Report> {
  await lab.setup(options.fixture);
  const { classId } = G.profile;
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const check = (held: boolean, problem: string): void => { if (!held) problems.push(problem); };
  const inStorage = (ids: string[]): number =>
    heldBy(JSON.parse(localStorage.getItem(profileKey(classId)) ?? 'null') as Profile | null, ids);

  const storage = refuseSaves();
  if (options.canary) onUnstored(() => undefined);
  try {
    const { note, ids } = await bankAWave(lab);
    lines.push(`banked ${ids.length} with the save refused: the summary says "${note}"`);
    check(storage.tries() > 0, 'no save was tried, so none was refused');
    check(note === SPOILS_UNSTORED, `the summary said "${note}" of spoils this browser refused`);
    // (a slow boot's report prompt put away first: `ui --states cardsTogether` reads the two together)
    moments.push(await screenClear(lab, 'summary'));
    // (a sync's status told in the run, while the card waits for the lobby: it once ended that wait, and the card never
    // came for a player signed in)
    if (!options.canary) saySaveTrouble();
    await click(lab, '#btn-summary');
    await lab.until(() => G.mode === 'menu' && !G.run, WAIT, 'saverefused: never back in the village');
    await cardShown(lab);

    const told = cardSays();
    lines.push(`the lobby's card: "${told}"`);
    check(/not saving your progress.*\[Try again\]/.test(told), 'the lobby never said this browser is not saving');
    if (told) check(cardFault(card()) === '', `the lobby's card: ${cardFault(card())}`);
    moments.push(await screenClear(lab, 'card'));
    if (told) {
      const missed = await cardFaultMissed(lab, card());
      check(missed === '', missed);
    }
    const held = heldBy(loadProfile(classId), ids);
    const seen = heldBy(peekProfile(classId, saveSlot()), ids);
    lines.push(`storage has ${inStorage(ids)} of the ${ids.length}; the hero asked for again has ${held}`);
    check(inStorage(ids) === 0, 'storage held spoils it was to refuse: the measure refused nothing');
    check(held === ids.length && seen === ids.length, `the hero asked for again had ${held} and ${seen} of his spoils`);
    if (options.canary) return caught(lines, problems);

    await click(lab, '#cloud-toast .ct-open');
    await lab.step(CARD_FRAMES);
    check(cardSays() !== '', 'the card went though the save was refused again');
    storage.allow();
    await click(lab, '#cloud-toast .ct-open');
    await lab.step(CARD_FRAMES);
    lines.push(`tried again with room: storage has ${inStorage(ids)}, the card "${cardSays()}"`);
    check(inStorage(ids) === ids.length, 'the save tried again never reached storage');
    check(cardSays() === '', 'the card stayed though the save was stored');
    return { text: lines.join('\n'), problems, moments };
  } finally {
    storage.restore();
  }
}

/** The canary's report: its card, never told of the refusal, must be the one fault found. */
function caught(lines: string[], problems: string[]): Report {
  const [first, ...rest] = problems;
  const seen = first?.startsWith('the lobby never said') && !rest.length;
  const text = [...lines, `canary: ${problems.join(', ')}`].join('\n');
  return { text, problems: seen ? [] : ['canary: missed', ...problems] };
}
