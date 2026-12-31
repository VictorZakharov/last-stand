// tools/lab `folktalk`: every one of the village's folk talked to, as the player sees each card open. Each is stood by
// in his own room and talked to by E, in each state his card has (Hollis before and after wave 10, Bertram's beers,
// Odo at his counter and asked of a curio on his stand). The report lists what each says and offers, and the frames
// from E to the card whole: its replies must come with it (`AT_ONCE`), what he says short (`MOST_CHARS`), the card and
// replies within the window and none under the ×, on touch (`--touch`) each reply and the × a finger's size. Under
// what's got, each offers things to ask about; no part of the screen may lie over another; ask a story question
// and check that only its follow-up label changes.
// It reads the page alone past opening the talk, so it runs on a tree whose lines still come one by one, for its
// pictures beside this one's. `--canary` holds the replies back, which must be found.
import { boxOf, realWait, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import { questOf, questRemaining } from '../../../src/game/hollisQuest';
import { aloftAt, setAloft } from '../../../src/world/ground';
import { shopDecor } from '../../../src/world/shopDecor';
import { SPEAKERS } from '../../../src/data/talk';
import { villageObject } from '../../../src/game/village';
import { enterRoom } from '../../../src/game/rooms';
import { askAbout, shopShows } from '../../../src/game/decorShop';
import { talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { toVillage } from './village';
import { stand, useByE, viewAs } from './houses';
import { builtFirst } from './roomsEntered';
import { touchMode } from './uiTouch';
import { goTo } from '../../../src/game/village';
import type { RoomId } from '../../../src/data/houses';

/** Conversation setup for checking the village speakers. */
export interface FolkTalkOptions { canary: boolean; touch: boolean }

/** the most frames from E to the replies (the card's own fade) */
const AT_ONCE = 3;
/** the most letters one of his answers runs to (a quest's briefing, with its objective and reward, the longest) */
const MOST_CHARS = 240;
/** the least height of a reply and of the × on touch (css px): a finger's */
const FINGER_PX = 32;
/** the fewest things to ask each about */
const FEWEST_CHAT = 3;
/** the most frames waited for replies that come late */
const LATE_MOST = 900;
/** the frames the talk's camera is given to fly to him, and back */
const FLOWN = 90;

/** A card to see: who, where, how deep the hero has fought, where Hollis's hunt stands (the pages found, and whether
 *  it's done), whether Odo's curios are sold out, and whether one on his stand was asked about. */
interface Folk {
  id: string; room: RoomId; name: string; wave: number;
  pages?: 'some' | 'all'; done?: boolean; soldOut?: boolean; curio?: boolean;
}

const FOLK: readonly Folk[] = [
  { id: 'scholar', room: 'library', name: 'hollis-no-quest-yet', wave: 0 },
  { id: 'scholar', room: 'library', name: 'hollis-quest', wave: 12 },
  { id: 'scholar', room: 'library', name: 'hollis-under-way', wave: 12, pages: 'some' },
  { id: 'scholar', room: 'library', name: 'hollis-hand-in', wave: 12, pages: 'all' },
  { id: 'scholar', room: 'library', name: 'hollis-done', wave: 12, pages: 'all', done: true },
  { id: 'keeper', room: 'tavern', name: 'bertram', wave: 12 },
  { id: 'shopCounter', room: 'merchant', name: 'odo', wave: 12 },
  { id: 'shopCounter', room: 'merchant', name: 'odo-asked-of-a-curio', wave: 12, curio: true },
  { id: 'shopCounter', room: 'merchant', name: 'odo-sold-out', wave: 12, soldOut: true },
  { id: 'castellan', room: 'castle', name: 'castellan', wave: 12 },
  { id: 'falconer', room: 'castle', name: 'falconer', wave: 12 },
  { id: 'gateSergeant', room: 'castle', name: 'gateSergeant', wave: 12 },
  { id: 'smith', room: 'castle', name: 'smith', wave: 12 },
  { id: 'stablehand', room: 'castle', name: 'stablehand', wave: 12 },
  { id: 'chronicler', room: 'castleKeep', name: 'chronicler', wave: 12 },
  { id: 'housekeeper', room: 'castleKeep', name: 'housekeeper', wave: 12 },
  { id: 'quartermaster', room: 'castleKeep', name: 'quartermaster', wave: 12 },
  { id: 'gardener', room: 'castle', name: 'gardener', wave: 12 },
];

const says = (): string[] => [...document.querySelectorAll('#talk .tk-says p')].map((p) => p.textContent ?? '');
const replies = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];
/** a reply's words, a thing to choose its name and what it gives */
const words = (b: Element): string => {
  const parts = [...b.querySelectorAll('.nm, .note')].map((e) => e.textContent ?? '');
  return parts.length ? parts.join(': ') : b.querySelector('.tx')?.textContent ?? '';
};
const offered = (): string => replies().map(words).join(' | ') || 'nothing (the × alone)';

/** The card as it stands, written down and pictured; what's wrong with it. */
async function shown(lab: Lab, name: string, frames: number, touch: boolean, out: Report & { moments: Pictured[] },
  lines: string[]): Promise<void> {
  const text = says();
  lines.push(`${name} ("${talkNode()}", whole after ${frames} frames)`, ...text.map((t) => `  says: ${t}`),
    `  offers: ${offered()}`);
  const long = text.join(' ').length;
  if (long > MOST_CHARS) out.problems.push(`folktalk: ${name} says ${long} letters (at most ${MOST_CHARS})`);
  if (frames > AT_ONCE) out.problems.push(`folktalk: ${name}'s replies came ${frames} frames on (at most ${AT_ONCE})`);
  // (the card's fade in, and the replies')
  await lab.step(30);
  const within = (r: DOMRect) =>
    r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  const close = boxOf(document.querySelector('#talk .tk-close')!);
  if (!within(boxOf(document.querySelector('#talk .tk-box')!)))
    out.problems.push(`folktalk: ${name}'s card leaves the window`);
  if (touch && close.height < FINGER_PX)
    out.problems.push(`folktalk: ${name}'s × is ${close.height.toFixed(0)} css px (a finger's ${FINGER_PX})`);
  for (const b of replies()) {
    const r = boxOf(b);
    if (!within(r)) out.problems.push(`folktalk: ${name}'s reply "${words(b)}" leaves the window`);
    if (r.left < close.right && r.right > close.left && r.top < close.bottom - 0.5 && r.bottom > close.top) {
      out.problems.push(`folktalk: ${name}'s reply "${words(b)}" lies under the ×`);
    }
    if (touch && r.height < FINGER_PX)
      out.problems.push(
        `folktalk: ${name}'s reply "${words(b)}" is ${r.height.toFixed(0)} css px tall (a finger's ${FINGER_PX})`
      );
  }
  out.moments.push(await lab.screen(name));
  for (const problem of apartProblems()) out.problems.push(`folktalk: ${name}'s ${problem}`);
  await asked(lab, name, out, lines);
}

/** What of the screen lies over something else on it: his name, his words, a banner, a question, the order button. */
function apartProblems(): string[] {
  const parts = [...document.querySelectorAll('#talk :is(.tk-plate, .tk-says p, .tk-label, .tk-reply, .tk-order)')]
    .map(element => ({ name: element.textContent?.slice(0, 24) ?? '', at: boxOf(element) }))
    .filter(({ at }) => at.height > 0);
  return parts.flatMap(({ name, at: a }, i) =>
    parts
      .slice(i + 1)
      .filter(
        ({ at: b }) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      )
      .map(other => `"${name}" lies over "${other.name}"`)
  );
}

/** Ask a story question. Chess opens its own menu and Leave closes the card. */
async function asked(
  lab: Lab,
  name: string,
  out: Report & { moments: Pictured[] },
  lines: string[]
): Promise<void> {
  const chat = replies().filter(
    b => b.classList.contains('chat') && !b.classList.contains('leave') && !words(b).startsWith('Chess')
  );
  if (chat.length < FEWEST_CHAT) {
    out.problems.push(`folktalk: ${name} offers ${chat.length} things to ask (at least ${FEWEST_CHAT})`);
    return;
  }
  const expected = name === 'bertram' ? offered().replace('Any advice?', 'Another tip?') : offered();
  const before = { says: says().join(' '), offered: expected, tops: replies().map((b) => boxOf(b).top) };
  chat[chat.length - 1].click();
  await lab.step(30);
  const moved = Math.max(0, ...replies().map((b, i) => Math.abs(boxOf(b).top - (before.tops[i] ?? Infinity))));
  lines.push(
    `  asked "${words(chat[chat.length - 1])}": ${says().join(' ')} (replies moved ${moved.toFixed(0)} css px)`
  );
  if (says().join(' ') === before.says) out.problems.push(`folktalk: ${name} gave no answer`);
  // (a threaded talk's answer offers what carries it on, and Something else back to where it was: round 25, Hollis)
  const back = replies().find((b) => words(b) === 'Something else…');
  if (back && offered() !== before.offered) {
    back.click();
    await lab.step(30);
    const same = offered() === before.offered;
    lines.push(`  a thread: back by "Something else…" to ${same ? 'the same replies' : offered()}`);
    if (!same) out.problems.push(`folktalk: ${name}'s Something else led elsewhere (${offered()})`);
    return;
  }
  if (offered() !== before.offered)
    out.problems.push(`folktalk: ${name}'s replies changed after asking (${offered()})`);
  if (moved > 1) out.problems.push(`folktalk: ${name}'s replies moved ${moved.toFixed(0)} css px after asking`);
  for (const problem of apartProblems()) out.problems.push(`folktalk: ${name}'s ${problem}, asked`);
  out.moments.push(await lab.screen(`${name}-asked`));
}

/** Frames until replies are offered, from what was just pressed; Space pressed past the first second, as a player
 *  impatient with lines still coming would. */
async function untilOffered(lab: Lab): Promise<number> {
  let frames = 0;
  while (!replies().length && frames < LATE_MOST) {
    await lab.step(1, () => (frames === 60 ? { keys: ['space'] } : {}));
    frames++;
  }
  return frames;
}

/** Talk to the villagers and check their presentation. */
export async function folkTalk(lab: Lab, options: FolkTalkOptions): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  const lines: string[] = [];
  const out = { text: '', problems: [] as string[], moments: [] as Pictured[] };
  await viewAs(lab, 'third');
  if (options.touch) {
    await touchMode(lab);
    goTo(G.player.pos.x, G.player.pos.z);
  }
  for (const f of FOLK) {
    // Reset each conversation to its first ordinary card.
    delete G.profile.talk;
    // Time the ordinary card here. The first conversation and the transition to it are in keeperwelcome.
    if (f.id === 'keeper') G.profile.talk = { keeper: { visits: 1, heard: ['start'] } };
    Object.assign(G.profile.records, { runs: 3, bestWave: f.wave, banked: 1, bestReached: {} });
    if (G.arena.room !== f.room) {
      await builtFirst(lab, f.room);
      enterRoom(f.room);
    }
    await lab.until(() => G.arena.room === f.room, 600, `${f.room} never opened`);
    await lab.step(30);
    const rounds = G.arena.rooms.library?.rounds?.();
    if (rounds && f.room === 'library') rounds.hold = true;
    const him = villageObject(f.id)!;
    // (on the floor they're met on: one of the keep's is up its stairs)
    setAloft(aloftAt(him.floor ?? 0));
    await stand(lab, him.stand, Math.PI);
    await lab.step(180);
    await realWait(50);
    const quest = questOf();
    Object.assign(quest, { started: !!f.pages, done: !!f.done, collected: [] });
    if (f.pages) quest.collected = questRemaining().slice(f.pages === 'some' ? 6 : 0);
    if (f.soldOut) shopShows().forEach((_, i) => shopDecor()?.show(i, null));
    if (f.curio) askAbout(shopShows().findIndex((d) => d !== null));
    await useByE(lab, him, out.problems);
    if (!talkOpen()) {
      out.problems.push(`folktalk: E at ${f.name} opened no talk`);
      continue;
    }
    const hold = options.canary ? document.querySelector<HTMLElement>('#talk .tk-replies') : null;
    const held = hold ? [...hold.children] : [];
    if (hold) hold.replaceChildren();
    // (a card with no replies yet, half a second on: what the player first meets on the old way)
    let waited = hold && held.length ? LATE_MOST : 0;
    if (!hold && !replies().length) {
      await lab.step(30);
      if (!replies().length) out.moments.push(await lab.screen(`${f.name}-first-half-second`));
      waited = 30 + await untilOffered(lab);
    }
    if (hold) hold.replaceChildren(...held);
    // (the camera flown to him)
    await lab.step(FLOWN);
    await shown(lab, f.name, waited, options.touch, out, lines);
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(FLOWN);
  }
  const unlisted = Object.keys(SPEAKERS).filter((id) => !FOLK.some((f) => f.id === id));
  if (unlisted.length) out.problems.push(`folktalk: not talked to: ${unlisted.join(', ')}`);
  if (options.canary) {
    const caught = out.problems.some((p) => p.includes('replies came'));
    lines.push(`canary: replies held back ${caught ? 'caught' : 'went unseen'}`);
    return { ...out, text: lines.join('\n'), problems: caught ? [] : ['folktalk: the canary went unseen'] };
  }
  return { ...out, text: lines.join('\n') };
}
