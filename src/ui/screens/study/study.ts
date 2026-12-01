// The library's study (#964; game/study.ts): the scroll shelf's list of foes to study (`#study`: every foe with an
// Insight in one grid, those not yet met or beaten greyed with why, each with its bonus, how long it lasts and how long
// its study takes; Study begins it), the tracker while a study is under way (`#study-track`: the foe, the book he's on,
// what the book he reads tells, and Stop), and the leave prompt at the screen's foot while he reads (`#study-leave`:
// shown by any input, gone with none for a moment; F or a click or a tap leaves). Every row is the same height and its
// columns line up, whatever the foe's name or the numbers (from Victor: no layout shift).
import { closedFrom, villageObject } from '../../../game/village';
import { screen } from '../../screenKit';
import { sfx } from '../../../core/audio';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { on } from '../../../events';
import { ENEMIES, type EnemyId } from '../../../data/enemies';
import { INSIGHT_DEFS } from '../../../data/insights';
import { known, markShelfSeen, studiedBefore, studyLength, studyList } from '../../../game/insights';
import { beginStudy, leaveStudy, studyFact, studyFrame, studyPrompt, studying } from '../../../game/study';
import { cardOnRow, hideFoeCard } from './foeCard';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the foe picked in the list */
let picked: EnemyId | null = null;

/** Whether the list is up. */
export const studyOpen = (): boolean => !$('#study').classList.contains('hidden');

/** The list shown, or put away. */
export function showStudy(on: boolean): void {
  $('#study').classList.toggle('hidden', !on);
  if (!on) { hideFoeCard(); return; }
  picked = null;
  $('#study .sd-said').textContent = '';
  render();
}

/** a foe's name as the list shows it (the Twins as a pair) */
export const foeName = (id: EnemyId): string => ENEMIES[id].pair ?? ENEMIES[id].name;
const pct = (share: number): string => `+${Math.round(share * 100)}%`;

/** Why `id` can't be studied yet. */
const lockedWhy = (id: EnemyId): string => (ENEMIES[id].boss ? 'Beat it first' : 'Meet it in a run first');

/** The list drawn. */
function render(): void {
  const list = $('#study .sd-list');
  list.replaceChildren(...studyList().map(({ id, open }) => {
    const def = INSIGHT_DEFS[id]!, k = known(id), { read, books } = studyLength(id);
    const b = document.createElement('button');
    b.className = 'sd-foe' + (open ? '' : ' locked') + (id === picked ? ' picked' : '');
    b.disabled = !open;
    b.setAttribute('role', 'listitem');
    b.dataset.id = id;
    // (counted in fights, a wave he strikes the foe in: "25 waves left" read as 25 waves of play, from Kenneth's play)
    const lasting = k && k.waves > 0 ? `${k.waves} fights left` : studiedBefore(id) ? 'Run out' : '';
    b.innerHTML = '<span class="sd-name"></span><span class="sd-bonus"></span><span class="sd-waves"></span>'
      + '<span class="sd-time"></span><span class="sd-state"></span>';
    $('.sd-name', b).textContent = foeName(id);
    $('.sd-bonus', b).textContent = `${pct(def.bonus)} damage`;
    $('.sd-waves', b).textContent = `${def.waves} fights`;
    // (why it's shut where its time would be: the one column a phone held sideways keeps beside the waves)
    $('.sd-time', b).textContent = open ? `${books} books, ~${Math.round(read)} s` : lockedWhy(id);
    $('.sd-state', b).textContent = open ? lasting : '';
    b.addEventListener('click', () => { sfx.click(); picked = picked === id ? null : id; render(); });
    cardOnRow(b, id, foeName(id));
    return b;
  }));
  const go = $<HTMLButtonElement>('#study .sd-go');
  go.disabled = !picked;
  go.textContent = picked ? `Study ${foeName(picked)}` : 'Study';
}

/** the tracker's words as last drawn, so it's written only as they change */
let tracked: string | null = null, promptShown = false;

function frame(): void {
  studyFrame();
  const s = studying();
  const track = $('#study-track');
  const said = s ? `${s.foe}|${s.done}|${s.phase === 'walk' ? 'w' : 'r'}` : '';
  if (said !== tracked) {
    tracked = said;
    track.classList.toggle('hidden', !s);
    if (s) {
      $('.st-title', track).textContent = `Studying ${foeName(s.foe)}`;
      $('.st-book', track).textContent = `Book ${Math.min(s.done + 1, s.books)} of ${s.books}`;
      const fact = studyFact();
      $('.st-fact', track).textContent = fact ?? 'Walk to the glowing book.';
      track.classList.toggle('reading', !!fact);
    }
  }
  const up = studyPrompt();
  if (up !== promptShown) {
    promptShown = up;
    $('#study-leave').classList.toggle('hidden', !up);
  }
}

// (the scroll shelf used: the list; Leave or walking off puts it away)
villageUse('study', {
  use() { showVillageCard(null); openPanels(null); showStudy(true); markShelfSeen(); },
  leave() { showStudy(false); },
  shows: () => studyOpen(),
});
dialog({ open: () => studyOpen(), close: () => showStudy(false) });
on('studyChanged', () => { tracked = null; });

screen({
  init() {
    const closed = () => closedFrom(villageObject('studyShelf'));
    $('#study .sd-close').onclick = () => { sfx.click(); showStudy(false); closed(); };
    $('#study .sd-go').onclick = () => {
      if (!picked) return;
      if (!beginStudy(picked)) { $('#study .sd-said').textContent = 'You can study here only in the library, one foe at a time.'; return; }
      sfx.click();
      showStudy(false);
      closed();
    };
    $('#study-track .st-stop').onclick = () => { sfx.click(); leaveStudy(); };
    const leave = $('#study-leave');
    leave.onclick = (e) => { e.stopPropagation(); sfx.click(); leaveStudy(); };
    // (a press on it is its own, never the game's beneath it: the game would read it as more input)
    leave.addEventListener('pointerdown', (e) => e.stopPropagation());
    for (const b of [$('#study-track .st-stop')]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
  },
  frame,
});
