// tools/lab `quest`: Hollis's lost-parchment hunt end to end (issue #929), as a player
// plays it. The wave-10 gate, the marked quest option, the briefing's title, objective
// and reward, every page taken by E where it lies (seven outdoors, three in rooms),
// the side-panel count ticking to 10 of 10, progress kept across a reload, a different
// word once done, the circlet on the records' shelf and +2% pace on the hero.
// The hunt's own modules are new to this branch: where the hunt has it (branch only) its API rides `G.hollisQuest`;
// on main's side of an A/B the field is missing, and the measure stays green reporting "not in this tree".
import { boundsOf, Vec3 } from './sceneApi.ts';
import { type Lab, type Pictured, type Report } from './lab';
import type { HollisQuestApi } from '../../../src/game/hollisQuest';
import { G } from '../../../src/state';
import { saveProfile } from '../../../src/loot/profile';
import { villageObject } from '../../../src/game/village';
import { talkAnswerable, talkNode, talkOpen } from '../../../src/ui/screens/talk/talk';
import { enterRoom } from '../../../src/game/rooms';
import { toVillage } from './village';
import { stand, useByE, viewAs } from './houses';
import { holdThroughDoor } from './housesDoor';
import { throughDoorway } from './housesDoorway';
import { HOUSES } from '../../../src/data/houses';
import { restLine, restOf, restProblems, surfacesOf } from './questRests';
import { cardIndoors, cardOutOfRuns, circletOnItsCushion, handIn, notCompleteYet, type Found } from './questHandIn';
import { cardLine, cardOnScreen, cardProblems } from './questCard';
import { cardFolds, cardLaidOut, cardOpened, cardSteady, pictureFolded } from './questCardLayout';
import { questCardDrawn } from '../../../src/ui/questPanel';

export interface QuestOptions {
  canary: boolean;
  /** the quest panel alone, at this screen: taken up, laid out, folded and opened, and out of doors after a page */
  card?: boolean;
}

/** where the notice board's page is pictured from as the player comes on it: the road beside the board (x, z) */
const NOTICE_SEEN_FROM: [number, number] = [-6.8, -2.6];
/** the most frames a talk's lines may take to show before its replies are offered */
const REVEAL_MOST = 600;
/** the quest's card and count, as the tracker shows them */
const trackerCount = (): string =>
  document.querySelector('#quest .q-count')?.textContent ?? '';
const trackerShown = (): boolean =>
  !(document.querySelector('#quest')?.classList.contains('hidden') ?? true);
/** the replies offered now, and whether the quest's own carries its mark */
const replyButtons = (): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];
const saysText = (): string => document.querySelector('#talk .tk-says')?.textContent ?? '';

async function finishReveal(lab: Lab): Promise<boolean> {
  for (let i = 0; i < REVEAL_MOST && !talkAnswerable(); i++) await lab.step(1);
  return talkAnswerable();
}

export async function quest(lab: Lab, options: QuestOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  // (the hunt's own modules are new to this branch: `G.hollisQuest` is set where the game has it, and missing
  // on main's side of an A/B, which stays green reporting "not in this tree")
  const hq = (G as unknown as { hollisQuest?: HollisQuestApi }).hollisQuest ?? null;
  if (!hq) return { text: 'not in this tree', problems };
  await toVillage(lab);
  lab.drawing = true;
  await viewAs(lab, 'third');
  // (a hunt of its own every run: nothing of an earlier run in this browser's storage)
  delete (G.profile as { questHollis?: unknown }).questHollis;
  cardOpened();
  Object.assign(G.profile.records, { runs: 0, bestWave: 0, banked: 0, bestReached: {} });
  saveProfile(G.profile);

  /** inside house `id` (rooms entered straight, as `talk` goes from the library to the shop) */
  async function enterHouse(id: 'library' | 'records' | 'tavern'): Promise<void> {
    if (G.arena.room !== id) enterRoom(id);
    await lab.until(() => G.arena.room === id, 600, `never got into the ${id}`);
    await lab.step(15);
  }

  // --- the gate: no wave 10 anywhere, no quest option ---
  await enterHouse('library');
  {
    const him = villageObject('scholar')!;
    await stand(lab, him.stand, 0);
    await useByE(lab, him, problems);
    if (!talkOpen()) return { text: 'E at his table opened no talk', problems: [...problems, 'quest: no talk opened'] };
    if (!await finishReveal(lab)) problems.push('quest: the first talk never offered its replies');
    const offered = replyButtons().map((b) => b.querySelector('.tx')?.textContent ?? '');
    lines.push(`gated: offered [${offered.join(' | ')}]`);
    if (offered.some((t) => t.includes('Quest'))) problems.push('quest: the quest offered before any wave 10');
    // (unstarted, every page stays hidden: nowhere to take, nothing to see)
    const hidden = hq.spots.every((s) => !hq.parchmentShown(`parchment-${s.id}`));
    lines.push(`unstarted: pages ${hidden ? 'hidden' : 'SHOWN'}`);
    if (!hidden) problems.push('quest: pages show before the hunt starts');
    moments.push(await lab.screen('quest-gated', ['gated: no quest option before wave 10']));
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(5);
  }

  // --- wave 10 banked in the crypt: the marked option, the briefing, taken up ---
  Object.assign(G.profile.records, { bestReached: { crypt: 10 } });
  saveProfile(G.profile);
  if (!hq.questAvailable()) problems.push('quest: not available with wave 10 banked in the crypt');
  await enterHouse('library');
  {
    const him = villageObject('scholar')!;
    await stand(lab, him.stand, 0);
    await useByE(lab, him, problems);
    if (!await finishReveal(lab)) problems.push('quest: the briefing never offered its replies');
    const quested = replyButtons().find((b) => (b.querySelector('.tx')?.textContent ?? '').includes('Quest'));
    if (!quested) {
      problems.push('quest: no quest option past wave 10');
    } else {
      if (!quested.classList.contains('quest')) problems.push('quest: the quest option carries no quest mark');
      lines.push(`offered: "${quested.querySelector('.tx')?.textContent}"${quested.classList.contains('quest') ? ', marked' : ', UNMARKED'}`);
      // (the canary: the mark taken off, which the check above must catch)
      if (options.canary) quested.classList.remove('quest');
      if (!quested.classList.contains('quest')) problems.push('quest: the quest option carries no quest mark (canary)');
    }
    moments.push(await lab.screen('quest-offer', ['past wave 10: the quest option, marked, and its briefing']));
    const n = replyButtons().findIndex((b) => (b.querySelector('.tx')?.textContent ?? '').includes('Quest'));
    if (n >= 0 && n < 9) {
      await lab.step(1, () => ({ keys: [String(n + 1)] }));
      if (!await finishReveal(lab)) problems.push('quest: the briefing never showed');
      const says = saysText();
      for (const want of ['Hollis’s Lost Parchments', '10', 'Hollis’s Circlet', '+2%']) {
        if (!says.includes(want)) problems.push(`quest: the briefing never says "${want}"`);
      }
      lines.push(`briefing: title, objective and reward shown (${says.length} chars)`);
      // (take it up: the reply with the quest's act ends the node at questTake)
      const take = replyButtons().findIndex((b) => (b.querySelector('.tx')?.textContent ?? '').includes('find them'));
      if (take >= 0) await lab.step(1, () => ({ keys: [String(take + 1)] }));
      await lab.step(5);
    }
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(5);
  }
  if (!hq.questStarted()) problems.push('quest: the hunt never started');
  const speedBefore = G.player.stats.moveSpeed;
  lines.push(`tracker: ${trackerShown() ? 'shown' : 'HIDDEN'} ("${trackerCount()}")`);
  if (!trackerShown()) problems.push('quest: no side-panel tracker once taken up');
  if (!trackerCount().includes('0 of 10')) problems.push(`quest: the tracker counts "${trackerCount()}", not "0 of 10"`);
  {
    // (read off the frame: the page's card is out of sight, and read there it passed while no player saw it)
    const card = await cardOnScreen(lab, options.canary);
    lines.push(cardLine('taken up', card));
    problems.push(...cardProblems('once taken up', card, options.canary));
  }
  moments.push(await lab.screen('quest-tracker', ['taken up: the side-panel count at 0 of 10']));
  /** a step of the hunt's end taken into the report */
  const take = (step: Found): void => {
    lines.push(...step.lines);
    problems.push(...step.problems);
    moments.push(...step.moments);
  };
  // (the quest panel: every part inside it and inside the screen, folded by its arrow and opened again)
  const openAtFirst = questCardDrawn();
  take(await cardLaidOut(lab, 'taken up', options.canary));
  take(await cardFolds(lab, options.canary));
  // (still in the library: the card shown inside a house as out of doors)
  take(await cardIndoors(lab, options.canary));

  // --- every page where it lies, taken by E ---
  let taken = 0;
  for (const spot of hq.spots) {
    // (rooms entered straight, as `talk` goes from the library to the shop; the village by its rooms' own doors)
    if (spot.room) {
      if (G.arena.room !== spot.room) enterRoom(spot.room);
    } else if (G.arena.room) {
      // (a room within another walks out through its open doorway first: it has no door of its own)
      const within = HOUSES[G.arena.room].within;
      if (within) problems.push(...(await throughDoorway(lab, G.arena.room, within)).problems);
      const out = villageObject(`${G.arena.room}Out`)!;
      await stand(lab, out.stand, 0);
      problems.push(...await holdThroughDoor(lab, out, moments, null));
      await lab.until(() => !G.arena.room, 600, 'a room’s door never let him out');
    }
    await lab.step(10);
    const o = villageObject(`parchment-${spot.id}`);
    if (!o) { problems.push(`quest: no village object for the ${spot.id} page`); continue; }
    // (stood by it facing it, as a player comes up to take it)
    await stand(lab, o.stand, Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]));
    await lab.step(5);
    // (on what it lies on: its lowest point touching, nothing of it sunk; the canary lifts the first page 3 cm)
    const page = G.arena.shownGroup().getObjectByName(`parchment-${spot.id}`);
    if (!page?.visible) problems.push(`quest: the ${spot.id} page is not shown where it lies`);
    if (page) {
      const lifted = options.canary && spot === hq.spots[0];
      if (lifted) page.position.y += 0.03;
      const rest = restOf(page, surfacesOf(G.arena.shownGroup(), page));
      const wrong = restProblems(`${spot.id} page`, rest);
      lines.push(`rests ${spot.id}: ${restLine(rest)}${lifted ? ' (canary: lifted 3 cm)' : ''}`);
      problems.push(...(lifted ? wrong.map((p) => `${p} (canary)`) : wrong));
      if (lifted && !wrong.length) problems.push('quest: the lifted page went unseen (canary missed)');
      // (close up, lit, from his side and from over it)
      const ground = boundsOf(page.getObjectByName('parchment-sheet')!).getCenter(new Vec3());
      moments.push(lab.picture(`quest-close-${spot.id}`, ['above', 'plan'], [`the ${spot.id} page close up`],
        { at: ground, distance: 1.1 }));
      if (lifted) page.position.y -= 0.03;
    }
    // (pictured where it lies, before E takes it: after, its hunt hides it)
    moments.push(lab.picture(`quest-page-${spot.id}`, ['third'], [`page at ${spot.hint}: ${taken + 1} of ${hq.spots.length}`],
      { at: new Vec3(spot.at[0], 1, spot.at[1]), distance: 2.2 }));
    if (spot.id === 'notice') {
      // (as the player comes on it from the road beside the board, where the page lay hidden in the grass before)
      const [x, z] = NOTICE_SEEN_FROM;
      await stand(lab, [x, z], Math.atan2(o.at[0] - x, o.at[1] - z));
      await lab.step(10);
      moments.push(await lab.screen('quest-notice-page', ['the notice board’s page on the bare ground behind it']));
      await stand(lab, o.stand, Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]));
      await lab.step(5);
    }
    if (spot.id === 'fountain') {
      // (its canary here too: out of doors the grass and the fountain move behind it)
      const card = await cardOnScreen(lab, options.canary);
      lines.push(cardLine('out of doors', card));
      problems.push(...cardProblems('out of doors', card, options.canary));
      moments.push(await lab.screen('quest-tracker-village', ['outdoors: the side-panel count ticking on']));
    }
    await useByE(lab, o, problems);
    await lab.step(5);
    taken = hq.questCount();
    lines.push(`page ${spot.id}: ${taken} of ${hq.spots.length}${spot.room ? ` (in the ${spot.room})` : ''}`);
    if (taken !== hq.spots.indexOf(spot) + 1) problems.push(`quest: the count after the ${spot.id} page is ${taken}`);
    if (spot === hq.spots[0]) {
      // (the count changed, nothing else: the card as large as it was)
      await lab.step(5);
      take(cardSteady(openAtFirst, questCardDrawn(), 'from 0 to 1 of 10'));
      take(await cardLaidOut(lab, 'out of doors', false));
      moments.push(await lab.screen('quest-card-open', ['out of doors, open: 1 of 10']));
      take(await pictureFolded(lab, 'quest-card-folded-village', 'out of doors, folded by its arrow: 1 of 10'));
      if (options.card) return { text: lines.join('\n'), problems, moments };
      // (the hunt under way and the hero out of doors: the card in a run, and in the training grounds)
      take(await cardOutOfRuns(lab, options.canary));
    }
  }
  // (every page found: nothing complete yet, the card sending him back to Hollis)
  take(await notCompleteYet(lab, hq, options.canary));

  // --- progress kept: a reload still knows the pages ---
  {
    const kept = JSON.parse(localStorage.getItem(`last-stand.profile.${G.profile.classId}.v1`) ?? '{}');
    const n = kept?.questHollis?.collected?.length ?? 0;
    lines.push(`kept: ${n} of 10 pages in storage`);
    if (n !== hq.spots.length) problems.push(`quest: storage kept ${n} of 10 pages`);
  }

  // --- the hand-in: Hollis gives the circlet, the artifact's card, and only then done ---
  take(await handIn(lab, hq, options.canary));
  if (G.arena.room !== 'records') enterRoom('records');
  await lab.step(15);
  take(await circletOnItsCushion(lab));
  if (G.arena.room !== 'library') enterRoom('library');
  await lab.step(15);
  {
    const him = villageObject('scholar')!;
    await stand(lab, him.stand, 0);
    await useByE(lab, him, problems);
    if (await finishReveal(lab)) {
      const offered = replyButtons().map((b) => b.querySelector('.tx')?.textContent ?? '');
      if (!offered.some((t) => t.includes('circlet'))) problems.push('quest: no done dialogue option once complete');
      const n = replyButtons().findIndex((b) => (b.querySelector('.tx')?.textContent ?? '').includes('circlet'));
      if (n >= 0) {
        await lab.step(1, () => ({ keys: [String(n + 1)] }));
        if (!await finishReveal(lab)) problems.push('quest: the done word never showed');
      }
      const says = saysText();
      if (!says.includes('circlet')) problems.push('quest: done, but Hollis never names the circlet');
      lines.push(`done: "${says.slice(0, 80)}…"`);
      moments.push(await lab.screen('quest-done', ['done: a different word, naming the circlet']));
    } else problems.push('quest: the done talk never offered its replies');
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(5);
  }
  const speedAfter = G.player.stats.moveSpeed;
  const pace = speedAfter / speedBefore;
  lines.push(`pace: ${speedBefore.toFixed(3)} -> ${speedAfter.toFixed(3)} (x${pace.toFixed(3)})`);
  if (Math.abs(pace - 1.02) > 0.005) problems.push(`quest: pace x${pace.toFixed(3)}, not x1.02`);

  return { text: lines.join('\n'), problems, moments };
}
