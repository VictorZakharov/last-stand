// The library's study (#964; game/study.ts): the scroll shelf's menu, two tabs in one window (from Kenneth's play: the
// list and the Insights "combined into one menu"): Study, opened first (`#sd-study`: every foe with an Insight in one
// grid, those not yet met or beaten greyed with why, each with its bonus, how long it lasts and how long its study
// takes; Study begins it), and Insights (`#sd-insights`, `insightsTab.ts`: what's learnt and its switches). Both
// panels stand in one grid cell, the one not shown hidden but laid out, so the window is the larger's size on either
// tab and nothing moves as they're switched. The tabs by a click, a tap, the arrow keys on them, or 1 and 2. Also the
// tracker while a study is under way (`#study-track`: the foe, the book he's on, how far through the study he is,
// what the book he reads tells, Read, Interrupt or Finish reading as E does there, and Stop), and the leave prompt at the screen's foot while he reads (`#study-leave`: shown by any input, gone with none
// for a moment; F or a click or a tap leaves). Every row is the same height and its columns line up, whatever the
// foe's name or the numbers (from Victor: no layout shift).
import { closedFrom, villageObject } from '../../../game/village';
import { screen } from '../../screenKit';
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { on } from '../../../events';
import { ENEMIES, type EnemyId } from '../../../data/enemies';
import { INSIGHT_DEFS } from '../../../data/insights';
import { insightLasts, known, markShelfSeen, studiedBefore, studyLength, studyList } from '../../../game/insights';
import { barJustTapped, budgetBar, budgetTipFrame, hideBudgetTip } from './budgetBar';
import {
  askPut, askRead, beginStudy, leaveStudy, studyAction, studyActionSaid, studyFact, studyFrame, studyNews,
  studyPrompt, studying,
} from '../../../game/study';
import { isTouch } from '../../touch';
import { cachedId, idOpen, showId } from '../../domCache';
import { cardJustRead, cardOnRow, hideFoeCard, queueStudyPictures } from './foeCard';
import { foes } from '../../guide/foes';
import { BIOMES, BIOME_IDS } from '../../../data/biomes';
import { foeName } from './foeNames';
import { askRoomFor, keepItOff, renderInsights } from './insightsTab';
import { initLearnt, learntFrame } from './learnt';
import { drawStudy } from './studySheet';
import { studyBarPlant } from './studyHudSheet';
import { placeTrack, unplaceTrack } from './trackPlace';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the menu's two tabs, in their order along the top */
export const STUDY_TABS = ['study', 'insights'] as const;
/** one of the menu's tabs */
export type StudyTab = (typeof STUDY_TABS)[number];

/** a harness's planted faults (`lab insights --canary`): the menu opened on its Insights tab, and the tab not shown
 *  taken out of the layout (the window its own tab's size, moving as they're switched) */
export const tabPlant = { opensOnInsights: false, sizeFollows: false };

/** what Study pressed with no foe picked says, in the line over it */
export const NONE_PICKED = 'Select a foe to study';

/** the foe picked in the list */
let picked: EnemyId | null = null;
/** the tab shown */
let tab: StudyTab = 'study';

/** Whether the menu is up. */
export const studyOpen = (): boolean => idOpen('study');
/** The tab shown. */
export const studyTab = (): StudyTab => tab;

/** The menu shown (`on`) on the tab `open` (Study unless asked), asking room for `ask` on the Insights tab; or put
 *  away. */
export function showStudy(on: boolean, open: StudyTab = 'study', ask: EnemyId | null = null): void {
  showId('study', on);
  if (!on) { hideFoeCard(); hideBudgetTip(); askRoomFor(null); return; }
  picked = null;
  $('#study .sd-said').textContent = '';
  askRoomFor(ask);
  render();
  queueStudyPictures(studyColumns().flat().flatMap((group) => group.rows.map((row) => row.id)));
  renderInsights();
  showTab(tabPlant.opensOnInsights ? 'insights' : open);
}

/** `to` shown, the other tab hidden but laid out (it keeps the window its size); `focus` moves the focus to its tab. */
export function showTab(to: StudyTab, focus = false): void {
  tab = to;
  for (const name of STUDY_TABS) {
    const button = $<HTMLButtonElement>(`#sd-tab-${name}`), panel = $(`#sd-${name}`), shown = name === to;
    button.setAttribute('aria-selected', String(shown));
    button.tabIndex = shown ? 0 : -1;
    panel.classList.toggle('off', !shown);
    panel.style.display = tabPlant.sizeFollows && !shown ? 'none' : '';
    panel.setAttribute('aria-hidden', String(!shown));
    if (shown && focus) button.focus();
  }
  if (to !== 'study') hideFoeCard();
  hideBudgetTip();
}

const pct = (share: number): string => `+${Math.round(share * 100)}%`;

/** Why `id` can't be studied yet. */
const lockedWhy = (id: EnemyId): string => (ENEMIES[id].boss ? 'Beat it first' : 'Meet it in a run first');

/** a group of the Study tab's list: its heading and its foes */
interface StudyGroup { head: string; rows: { id: EnemyId; open: boolean }[] }

/**
 * The Study tab's foes in groups, a column of groups a battleground (#1400, from Kenneth: "lets organize Foes by Env
 * and Bosses vs non bosses. Currently its a mix of everything in a pile"): each battleground's foes, then its bosses,
 * in the order the guide gives them (where they're met first, the earlier wave first); a foe the guide meets nowhere
 * last, under its own heading in the last column. Side by side, the columns keep the list as tall as its longest
 * battleground: as groups one under another the headings and the odd card left in a group's last row made a
 * desktop's list scroll.
 */
export function studyColumns(): StudyGroup[][] {
  const rows = new Map(studyList().map((row) => [row.id, row]));
  const { common, bosses } = foes();
  const columns: StudyGroup[][] = [];
  for (const biome of BIOME_IDS) {
    const groups: StudyGroup[] = [];
    for (const [kind, all] of [['foes', common], ['bosses', bosses]] as const) {
      const here = all.filter((foe) => foe.biome === biome && rows.has(foe.id)).map((foe) => rows.get(foe.id)!);
      for (const row of here) rows.delete(row.id);
      if (here.length) groups.push({ head: `${BIOMES[biome].title}: ${kind}`, rows: here });
    }
    if (groups.length) columns.push(groups);
  }
  if (rows.size) {
    const left = { head: 'Elsewhere', rows: [...rows.values()] };
    if (columns.length) columns[columns.length - 1].push(left); else columns.push([left]);
  }
  return columns;
}

/** The Study tab's list drawn. */
function render(): void {
  const list = $('#study .sd-list');
  list.replaceChildren(...studyColumns().map((groups) => column(groups.flatMap(({ head, rows }) => [groupHead(head), ...rows.map(({ id, open }) => {
    const def = INSIGHT_DEFS[id]!, k = known(id), { read, books } = studyLength(id);
    const b = document.createElement('button');
    b.className = 'sd-foe' + (open ? '' : ' locked') + (id === picked ? ' picked' : '');
    b.disabled = !open;
    b.setAttribute('role', 'listitem');
    b.dataset.id = id;
    // (a card: its name and what's left of it over its bonus and its time)
    b.innerHTML = '<span class="sd-line"><span class="sd-name"></span><span class="sd-state"></span></span>'
      + '<span class="sd-line"><span class="sd-bonus"></span><span class="sd-time"></span></span>';
    $('.sd-name', b).textContent = foeName(id);
    $('.sd-bonus', b).textContent = `${pct(def.bonus)} damage`;
    // (why it's shut where its time would be)
    $('.sd-time', b).textContent = open ? `${books} books, ~${Math.round(read)} s` : lockedWhy(id);
    // (yours: what's left of it as a bar, its figure on hover or a tap; run out, said so)
    const state = $('.sd-state', b);
    if (open && k && insightLasts(id)) state.append(budgetBar(id));
    else state.textContent = open && studiedBefore(id) ? 'Run out' : '';
    b.addEventListener('click', () => {
      // (a finger's tap on its bar shows the bar's figure, and one held on the row its card: neither picks)
      if (barJustTapped() || cardJustRead()) return;
      sfx.click();
      picked = picked === id ? null : id;
      if (picked) $('#study .sd-said').textContent = '';
      render();
    });
    cardOnRow(b, id, foeName(id));
    return b;
  })]))));
  const go = $<HTMLButtonElement>('#study .sd-go');
  // (never disabled: pressed with no foe picked it says so in the line over it, whose room is kept; from Kenneth,
  // of a press that did nothing: "It should tell the player, for example 'Select a foe to study'")
  go.setAttribute('aria-disabled', String(!picked));
  go.textContent = picked ? `Study ${foeName(picked)}` : 'Study';
}

/** A battleground's column of the list, holding `parts` (its groups' headings and cards). */
function column(parts: HTMLElement[]): HTMLElement {
  const c = document.createElement('div');
  c.className = 'sd-col';
  c.setAttribute('role', 'presentation');
  c.append(...parts);
  return c;
}

/** A group's heading in its column, the whole of its width. */
function groupHead(head: string): HTMLElement {
  const h = document.createElement('div');
  h.className = 'sd-group';
  h.setAttribute('role', 'heading');
  h.setAttribute('aria-level', '3');
  h.textContent = head;
  return h;
}

/** The tab row's keys on a focused tab: the arrows to the next or the one before (round the end), Home and End. */
function tabKeys(e: KeyboardEvent): void {
  const at = STUDY_TABS.indexOf(tab), last = STUDY_TABS.length - 1;
  const to = e.key === 'ArrowRight' ? (at + 1) % STUDY_TABS.length : e.key === 'ArrowLeft' ? (at + last) % STUDY_TABS.length
    : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
  if (to < 0) return;
  e.preventDefault();
  sfx.click();
  showTab(STUDY_TABS[to], true);
}

/** The tracker's bar as `count` parts, a book each (`studyHudSheet.ts` fills each by `studyPartShare`). */
function barParts(track: Element, count: number): void {
  const bar = $('.st-time', track);
  if (bar.children.length === count) return;
  const parts = Array.from({ length: count }, () => {
    const part = document.createElement('b');
    part.append(document.createElement('i'));
    return part;
  });
  bar.replaceChildren(...parts);
}

/** the tracker's words as last drawn, so it's written only as they change */
let tracked: string | null = null, promptShown = false;

function frame(): void {
  studyFrame();
  learntFrame();
  budgetTipFrame();
  const s = studying();
  const track = cachedId('study-track')!;
  const action = studyAction();
  const said = s ? `${s.foe}|${s.done}|${s.phase === 'walk' ? 'w' : 'r'}|${studyActionSaid()}|${isTouch()}` : '';
  if (said !== tracked) {
    tracked = said;
    track.classList.toggle('hidden', !s);
    if (s) {
      $('.st-title', track).textContent = `Studying ${foeName(s.foe)}`;
      $('.st-book', track).textContent = `Book ${Math.min(s.done + 1, s.books)} of ${s.books}`;
      barParts(track, studyBarPlant.whole ? 1 : s.books);
      const fact = studyFact();
      $('.st-fact', track).textContent = fact ?? (action === 'read'
        ? (isTouch() ? 'Tap Read to take the book up.' : 'Press E to take the book up.') : 'Walk to the outlined book.');
      track.classList.toggle('reading', !!fact);
      // (what E does here, as a button too: a finger has no E)
      const act = $('.st-act', track);
      act.classList.toggle('hidden', !action);
      $('.st-act-say', act).textContent = studyActionSaid() ?? '';
    }
  }
  // (kept clear of the corners' controls and the minimap: trackPlace.ts)
  if (s) placeTrack(track);
  else unplaceTrack(track);
  const up = studyPrompt();
  if (up !== promptShown) {
    promptShown = up;
    cachedId('study-leave')!.classList.toggle('hidden', !up);
  }
}

// (the scroll shelf used: the menu on its Study tab; Leave or walking off puts it away)
villageUse('study', {
  use() { showVillageCard(null); openPanels(null); showStudy(true); markShelfSeen(); },
  leave() { showStudy(false); },
  shows: () => studyOpen(),
});
dialog({
  open: () => studyOpen(),
  // (under the pause menu opened by its button over it: the two windows share a layer, and the study, made later,
  // was drawn over the menu)
  covered: 'study',
  close: () => showStudy(false),
  // (1 and 2 pick a tab, as its number on it says)
  keys() {
    STUDY_TABS.forEach((name, i) => { if (wasPressed(String(i + 1)) && tab !== name) { sfx.click(); showTab(name); } });
  },
});
on('studyChanged', () => {
  tracked = null;
  // (a study ended with five on: the menu on its Insights tab, asking which to switch off for it)
  if (studyNews.askOff) { const ask = studyNews.askOff; studyNews.askOff = null; showStudy(true, 'insights', ask); }
});
on('insightsChanged', () => { if (studyOpen()) renderInsights(); });

screen({
  init() {
    const closed = () => closedFrom(villageObject('studyShelf'));
    $('#study .sd-close').onclick = () => { sfx.click(); showStudy(false); closed(); };
    $('#study .sd-go').onclick = () => {
      if (!picked) {
        sfx.click();
        $('#study .sd-said').textContent = NONE_PICKED;
        return;
      }
      if (!beginStudy(picked)) { $('#study .sd-said').textContent = 'You can study here only in the library, one foe at a time.'; return; }
      sfx.click();
      showStudy(false);
      closed();
    };
    for (const name of STUDY_TABS) {
      const button = $<HTMLButtonElement>(`#sd-tab-${name}`);
      button.onclick = () => { if (tab !== name) sfx.click(); showTab(name); };
      button.addEventListener('keydown', tabKeys);
    }
    initLearnt();
    drawStudy();
    $('#study .in-keep').onclick = () => { sfx.click(); keepItOff(); };
    $('#study-track .st-stop').onclick = () => { sfx.click(); leaveStudy(); };
    $('#study-track .st-act').onclick = () => {
      sfx.click();
      if (studyAction() === 'put') askPut();
      else askRead();
    };
    const leave = $('#study-leave');
    leave.onclick = (e) => { e.stopPropagation(); sfx.click(); leaveStudy(); };
    // (a press on it is its own, never the game's beneath it: the game would read it as more input)
    leave.addEventListener('pointerdown', (e) => e.stopPropagation());
    for (const b of [$('#study-track .st-stop'), $('#study-track .st-act')]) {
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
  },
  frame,
});
