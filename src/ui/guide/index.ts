// The guide (#guide in index.html): every foe, boss and hero, and the tips, browsed by section and entry. Opened by
// G anywhere, the pause menu's Guide tab, and the notice board's How to play. Each page is made from the game's data
// as it is when the guide opens (`entries.ts`, `foes.ts`, `heroes.ts`, `tips.ts`): nothing in it is typed in by hand, so
// a tuning change shows at once. A click turns to a page kept ready (`turning.ts`). The foes' and heroes' pictures are
// their own models drawn by `portraits.ts`.
import { CLASSES, CLASS_IDS } from '../../data/classes/index';
import { sfx } from '../../core/audio';
import { missingNotes, withWay } from './heroes';
import { heroStacked } from './guideHeroSheet';
import { holdPortraits, startPortraits, stopGuidePortraits } from './portraits';
import { SECTIONS, readAgain, spotOf, type GuideSection, type Spot } from './entries';
import { askedSpot, beginAt, endPages, readySoon, shownSpot, turnTo } from './turning';
import { reveal } from '../kit/drawn';
import { idOpen, showId } from '../domCache';

export type { GuideSection } from './entries';

/** where the guide was left, for the next opening (this visit or the next) */
const KEPT = 'last-stand.guide-page';

const $ = (sel: string): HTMLElement => document.querySelector<HTMLElement>(sel)!;
/** where it was left on this visit */
let left: { section: GuideSection; entry: string } | null = null;
let bound = false;

/** The place the control round `target` turns to, if it's in one: a section's tab, an entry, a hero's way or card. */
function spotAt(target: Element): Spot | null {
  const at = target.closest<HTMLElement>('[data-gs], [data-ge], [data-gw], [data-gp]');
  const asked = askedSpot();
  if (!at || !asked) return null;
  // (none yet as the guide opens: its list is up a few frames before its page)
  const shown = shownSpot() ?? asked;
  const { gs, ge, gw, gp } = at.dataset;
  if (gs) return spotOf(gs as GuideSection);
  // (its own list's: clicked right after another section's tab, the list may still be the last one's)
  if (ge) return spotOf(at.closest<HTMLElement>('.gd-body')?.dataset.section as GuideSection ?? shown.section, ge);
  if (!shown.pick) return null;
  // (clicked one after the other, a way and a card of it, before the way's page is up: both are kept)
  const pick = (asked.entry === shown.entry && asked.pick) || shown.pick;
  const cls = CLASSES[shown.entry];
  return { ...shown, pick: gw ? withWay(cls, gw, pick) : withWay(cls, pick.way, { way: shown.pick.way, card: gp! }) };
}

function bind(): void {
  if (bound) return;
  bound = true;
  const box = $('#guide');
  box.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement;
    const spot = spotAt(target);
    if (spot) {
      sfx.click();
      turnTo(spot);
      // (where the card stands under the wall, a tap on a skill is to read it)
      if (target.closest('[data-gp]') && heroStacked()) reveal(target.closest('.gh')!.querySelector('.gh-cards')!, 'start');
      return;
    }
    if (target === box) closeGuide();
  });
  // (what the mouse comes over, or a finger presses, is made before it's clicked)
  box.addEventListener('pointerover', (ev) => readySoon(spotAt(ev.target as Element)));
  box.addEventListener('pointerdown', (ev) => readySoon(spotAt(ev.target as Element), true));
  $('#btn-guide-close').onclick = () => { sfx.click(); closeGuide(); };
}

let onClose: (() => void) | null = null;

/** Where the guide opens: `at` if given, else where it was left. */
function openingAt(at?: { section: GuideSection; entry?: string }): Spot {
  if (at) return spotOf(at.section, at.entry);
  let kept = left;
  try { kept ??= JSON.parse(localStorage.getItem(KEPT) ?? 'null') as typeof left; } catch { /* nothing kept */ }
  return kept && SECTIONS.some((each) => each.id === kept.section) ? spotOf(kept.section, kept.entry) : spotOf('foes');
}

/** The guide opened, on `at` if given (a section, and an entry of it), else where it was left. `closed` runs as it's
 *  put away. */
export function openGuide(at?: { section: GuideSection; entry?: string }, closed?: () => void): void {
  bind();
  onClose = closed ?? null;
  // (the pause menu under it gives its hidden tabs' texts back: ui/pauseSheet.ts)
  document.getElementById('pause')?.classList.add('covered');
  const guide = $('#guide');
  guide.classList.toggle('alone', !!closed);
  guide.classList.add('coming');
  holdPortraits(true);
  readAgain();
  beginAt(openingAt(at), () => {
    guide.classList.remove('coming');
    holdPortraits(false);
  });
  showId('guide', true);
  // (its pictures queued if they aren't yet, whatever the level: ui/guide/portraits.ts; nothing is made here)
  startPortraits();
  if (import.meta.env.DEV) warnMissing();
}

export const guideOpen = (): boolean => idOpen('guide');

export function closeGuide(): void {
  if (!guideOpen()) return;
  showId('guide', false);
  const asked = askedSpot();
  if (asked) {
    left = { section: asked.section, entry: asked.entry };
    // (as it closes, not at each click: a write to the browser's store there was a tenth of a millisecond and more)
    try { localStorage.setItem(KEPT, JSON.stringify(left)); } catch { /* storage off: not kept */ }
  }
  endPages();
  stopGuidePortraits();
  document.getElementById('pause')?.classList.remove('covered');
  const fn = onClose;
  onClose = null;
  fn?.();
}

/** A dev build's warning of what the guide has no words for yet (a skill or a class with no note): its page shows it
 *  from its data alone till its note is written (data/guide.ts). */
let warned = false;
function warnMissing(): void {
  if (warned) return;
  warned = true;
  const missing = CLASS_IDS.flatMap((id) => missingNotes(CLASSES[id]));
  if (missing.length) console.warn(`guide: no notes in data/guide.ts for ${missing.join(', ')}`);
}
