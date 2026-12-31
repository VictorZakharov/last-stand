// tools/lab `folktalk`: every one of the village's folk talked to, as the player sees each card open. Each is stood by
// in his own room and talked to by E, in each state his card has (Hollis before and after wave 10, Bertram's beers,
// Odo at his counter and asked of a curio on his stand). The report lists what each says and offers, and the frames
// from E to the card whole: its replies must come with it (`AT_ONCE`), what he says short (`MOST_CHARS`), the card and
// replies within the window and none under the ×, on touch (`--touch`) each reply and the × a finger's size. Under
// what's got, each offers things to ask about; no part of the screen may lie over another; ask a story question
// and check that only its follow-up label changes.
// It reads the page alone past opening the talk, so it runs on a tree whose lines still come one by one, for its
// pictures beside this one's. `--canary` holds the replies back, which must be found.
import { boxOf, middleOf, realWait, type Lab, type Pictured, type Report } from './lab';
import { G } from '../../../src/state';
import { heldHour, holdHour } from '../../../src/game/clock';
import { weather, WeatherState } from '../../../src/game/weatherState';
import { questOf, questRemaining } from '../../../src/game/hollisQuest';
import { aloftAt, setAloft } from '../../../src/world/ground';
import { shopDecor } from '../../../src/world/shopDecor';
import { SPEAKERS } from '../../../src/data/talk';
import { dilemmas } from '../../../src/data/neighbourDilemmas';
import { goTo, objectNear, spotToUse, villageObject } from '../../../src/game/village';
import { followSpeaker } from '../../../src/game/followSpeaker';
import { goInto } from './decorStand';
import { askAbout, shopShows } from '../../../src/game/decorShop';
import { talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { leaveLeftOut } from '../../../src/ui/screens/talk/talkLayout';
import { toVillage } from './village';
import { stand, useByE, viewAs } from './houses';
import { builtFirst } from './roomsEntered';
import { canvasOf, readOpaque } from './pixels';
import { undrawn } from './unposed';
import { touchMode } from './uiTouch';
import type { RoomId } from '../../../src/data/houses';

/** Conversation setup for checking the village speakers. */
export interface FolkTalkOptions { canary: boolean; touch: boolean; resident?: string; film?: boolean }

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
    // On short touch screens the close button above replaces just this row.
    if (!r.height && b.classList.contains('leave') && leaveLeftOut() && close.height >= FINGER_PX) continue;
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

async function residentAdvice(lab: Lab, f: Folk, { film, touch }: FolkTalkOptions,
  moments: Pictured[], problems: string[]) {
  const issue = dilemmas[f.id];
  const select = (b: Element) => touch ? lab.tap(middleOf(b)) : lab.clickOn(b);
  const rect = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let frame = 0, visit = 1;
  async function hold(n: number) {
    if (!film) {
      await undrawn(() => lab.step(n - 3));
      return lab.step(3);
    }
    for (let i = 0; i < n; i += 3) {
      await lab.step(3);
      const c = canvasOf(readOpaque(rect));
      const tile = { view: 'screen', width: c.width, height: c.height, png: c.toDataURL('image/jpeg', 0.93) };
      moments.push({ label: f.id + visit + '-' + frame++, notes: [], tiles: [tile] });
    }
  }
  async function check(node: string, line?: string) {
    if (node !== talkNode()) throw Error('Expected ' + node + ', got ' + talkNode() + ': ' + offered());
    if (line && !says().join(' ').includes(line)) problems.push(node + ': wrong reply ' + says().join(' '));
    if (touch && !document.body.classList.contains('touch')) problems.push(node + ': lost touch controls');
    for (const issue of apartProblems()) problems.push(node + ': ' + issue);
    for (const b of replies()) {
      const r = boxOf(b);
      if (!r.height && b.classList.contains('leave') && leaveLeftOut()) continue;
      if (touch && r.height < FINGER_PX) problems.push(node + ': small touch target ' + words(b));
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        problems.push(node + ': reply outside the screen: ' + words(b));
      }
    }
    if (!film) moments.push(await lab.screen(f.id + '-' + node));
  }
  for (visit = 1; visit <= 2; visit++) {
    const him = villageObject(f.id)!;
    if (visit === 2) {
      await stand(lab, spotToUse(him), Math.PI);
      await hold(45);
    }
    await useByE(lab, him, problems);
    if (!talkOpen()) {
      moments.push(await lab.screen(f.id + '-miss'));
      problems.push('Could not speak to ' + f.name + ' on visit ' + visit + ' at ' + him.at.join(',') +
        ' from ' + G.player.obj.position.toArray().join(',') + ' in ' + G.arena.room);
      return;
    }
    await hold(film ? (visit === 1 ? 396 : 234) : 108);
    await check(visit === 1 ? 'hello' : 'returnVisit');
    const label = visit === 1 ? 'Something on your mind?' : 'How did it go?';
    const button = replies().find(b => words(b) === label);
    if (!button) throw Error(label + ' missing from ' + offered());
    await select(button);
    if (visit === 1) {
      await hold(film ? Math.max(240, issue.ask.length * 3.5) : 60);
      await check('concern', issue.ask);
      const suggestion = replies().find(b => words(b) === issue.answers[1].label);
      if (!suggestion) throw Error('The second suggestion is missing: ' + offered());
      await select(suggestion);
    }
    const line = visit === 1 ? issue.answers[1].reply : issue.answers[1].recall;
    await hold(film ? Math.max(240, line.length * 3.5) : 60);
    await check(visit === 1 ? 'suggestRight' : 'outcome', line);
    if (touch) await select(document.querySelector('#talk .tk-close')!);
    else await lab.step(1, () => ({ keys: ['escape'] }));
    await hold(105);
    if (talkOpen()) problems.push('The card stayed open after Escape');
  }
}

/** Talk to the villagers and check their presentation. */
export async function folkTalk(lab: Lab, options: FolkTalkOptions): Promise<Report> {
  // A cold run follows the local clock. At four in the morning Bram
  // is asleep, and the player cannot ask for the ledger at his bench.
  const was = heldHour();
  const savedWeather = { ...weather };
  try {
    holdHour(12);
    await toVillage(lab);
    holdHour(12);
    return await visitResidents(lab, options);
  } finally {
    holdHour(was);
    Object.assign(weather, savedWeather);
  }
}

async function visitResidents(lab: Lab, options: FolkTalkOptions): Promise<Report> {
  lab.drawing = true;
  const lines: string[] = [];
  const out = { text: '', problems: [] as string[], moments: [] as Pictured[] };
  await viewAs(lab, 'third');
  if (options.touch) {
    await touchMode(lab);
    goTo(G.player.pos.x, G.player.pos.z);
  }
  const list = options.resident ? FOLK.filter(f => f.name === options.resident && dilemmas[f.id]) : FOLK;
  if (!list.length) throw Error('Unknown resident: ' + options.resident);
  for (const f of list) {
    // Exercise the final stop on the rotunda approach every full visit.
    // On a short single-resident film leave the outdoor routine alone.
    if (f.id === 'gardener' && !options.resident) Object.assign(weather, new WeatherState());
    // Reset each conversation to its first ordinary card.
    delete G.profile.talk;
    // Time the ordinary card here. The first conversation and the transition to it are in keeperwelcome.
    if (f.id === 'keeper') G.profile.talk = { keeper: { visits: 1, heard: ['start'] } };
    Object.assign(G.profile.records, { runs: 3, bestWave: f.wave, banked: 1, bestReached: {} });
    if (G.arena.room !== f.room) {
      G.player.walkTo = null;
      await builtFirst(lab, f.room);
      // The library now waits on work from the room builder. Let the
      // browser deliver its messages as the other house checks do.
      await goInto(lab, f.room);
    }
    await lab.step(30);
    const rounds = G.arena.rooms.library?.rounds?.();
    if (rounds && f.room === 'library') rounds.hold = true;
    const him = villageObject(f.id)!;
    // Choose a route from the floor the hero is actually on. Only switch floors at placement.
    // Starting upstairs at the chronicler's coordinates can put the hero in the guests' furniture.
    const at = f.room === 'castleKeep' || f.room === 'castle' ? spotToUse(him) : him.stand;
    setAloft(aloftAt(him.floor ?? 0));
    if (f.room === 'castleKeep') {
      const { breaches, measureBody } = await import('../../../src/entities/models/anatomy');
      const hero = G.player, model = hero.model, animate = model.animate;
      let checked = 0, worst = '', peak = 0;
      model.animate = function(state) {
        animate.call(this, state);
        if (!model.joints || state.dead >= 0) return;
        model.root.updateMatrixWorld(true);
        const angles = measureBody(model.joints);
        checked++;
        for (const b of breaches(angles, 5)) {
          if (!/^(hip|knee|ankle)/.test(b.name) || b.by <= peak) continue;
          peak = b.by;
          worst = b.name + ' ' + b.value.toFixed(1) + '° at tick ' + checked;
        }
      };
      try { await stand(lab, at, Math.PI); }
      finally { model.animate = animate; }
      const shift = Math.hypot(hero.pos.x - at[0], hero.pos.z - at[1]);
      const label = f.name + ' at ' + at.map(v => v.toFixed(2)).join(',');
      lines.push(label + ': ' + checked + ' standing poses, shifted ' + (shift * 100).toFixed(1) + ' cm');
      if (!checked) out.problems.push(label + ': no poses after changing floor');
      if (worst) out.problems.push(label + ': ' + worst);
      if (shift > 0.05) out.problems.push(label + ': pushed ' + shift.toFixed(2) + ' m while standing');
    } else await stand(lab, at, Math.PI);
    if (f.id === 'gardener' && !options.resident) weather.restore({ time: 161, wet: 0.3, next: 180 });
    await undrawn(() => lab.step(162));
    await lab.step(18);
    await realWait(50);
    // Alder can cross the garden for shelter. Odo can be taking the
    // duster from the far end of his counter, beyond reach from the centre.
    // Follow the speaker just as goUse does, then press E.
    if (f.id === 'gardener' || f.id === 'shopCounter') {
      let from: [number, number] | undefined, steps = 0;
      await undrawn(async () => {
        while (steps < 60 * 14 && objectNear() !== him) {
          const p = G.player;
          if (!from || !p.walkTo || followSpeaker(p.pos, p.walkTo, from, him.at, him.reach)) {
            from = [...him.at];
            goTo(...spotToUse(him));
          }
          await lab.step(3);
          steps += 3;
        }
      });
      G.player.walkTo = null;
      const goal = G.player.pos;
      lines.push(f.name + ' approach: ' + steps + ' ticks, target ' + him.at.map(v => v.toFixed(1)).join(', ') +
        ', distance ' + Math.hypot(him.at[0] - goal.x, him.at[1] - goal.z).toFixed(3));
    }
    const quest = questOf();
    Object.assign(quest, { started: !!f.pages, done: !!f.done, collected: [] });
    if (f.pages) quest.collected = questRemaining().slice(f.pages === 'some' ? 6 : 0);
    if (f.soldOut) shopShows().forEach((_, i) => shopDecor()?.show(i, null));
    if (f.curio) askAbout(shopShows().findIndex((d) => d !== null));
    if (options.resident) {
      await residentAdvice(lab, f, options, out.moments, out.problems);
      if (!out.problems.length) lines.push(f.name + ': offered advice, heard the answer and recalled it on returning');
      continue;
    }
    await useByE(lab, him, out.problems);
    if (!talkOpen()) {
      out.problems.push(`folktalk: E at ${f.name} (${him.at}) from ${G.player.pos.toArray()} opened no talk`);
      out.moments.push(await lab.screen(f.name + '-miss'));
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
    await undrawn(() => lab.step(FLOWN - 12));
    await lab.step(12);
    await shown(lab, f.name, waited, options.touch, out, lines);
    await lab.step(1, () => ({ keys: ['escape'] }));
    await undrawn(() => lab.step(FLOWN - 6));
    await lab.step(6);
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
