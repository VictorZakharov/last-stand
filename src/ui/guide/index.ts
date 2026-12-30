// The guide (#guide in index.html): every foe, boss and hero, and the tips, browsed by section and entry. Opened by
// G anywhere, the pause menu's Guide tab, and the notice board's How to play. Each page is made as it opens, from
// the game's data as it is then (ui/guide/foes.ts, heroes.ts, tips.ts): nothing in it is typed in by hand, so a
// tuning change shows at once. The foes' pictures are their own models drawn by `portraits.ts`.
import { CLASSES, CLASS_IDS } from '../../data/classes/index';
import { BIOMES, BIOME_IDS } from '../../data/biomes';
import { G } from '../../state';
import { sfx } from '../../core/audio';
import { foePage, foes, type Foe } from './foes';
import { artOf, glowOf, heroPage, heroParts, missingNotes, pickCard, pickWay } from './heroes';
import { heroStacked } from './guideHeroSheet';
import { TIPS_PAGES } from './tips';
import { holdPortraitsAFrame, hurryPortrait, hurryPortraits, portrait, portraitMade, startPortraits,
  stopGuidePortraits, type Who } from './portraits';
import { pic } from './parts';
import { reveal, scrollToTop } from '../kit/drawn';
import { idOpen, showId } from '../domCache';

export type GuideSection = 'foes' | 'bosses' | 'heroes' | 'tips';
const SECTIONS: { id: GuideSection; label: string }[] = [
  { id: 'foes', label: 'Foes' }, { id: 'bosses', label: 'Bosses' }, { id: 'heroes', label: 'Heroes' }, { id: 'tips', label: 'Tips' },
];

/** An entry of a section: its id, its name in the list (and the group it's listed under), a small picture, its page. */
interface Entry { id: string; label: string; group?: string; foe?: Who; glyph?: string; colour?: string; page: () => string }

/** where the guide was left, for the next opening (this visit or the next) */
const KEPT = 'last-stand.guide-page';

const $ = (sel: string): HTMLElement => document.querySelector<HTMLElement>(sel)!;
let section: GuideSection = 'foes';
let entry = '';
let bound = false;

function foeEntry(f: Foe): Entry {
  return { id: f.id, label: f.def.name, group: BIOMES[f.biome].title, foe: f.id, page: () => foePage(f) };
}

/** A section's entries, as the game's data has them now. */
function entries(of: GuideSection): Entry[] {
  if (of === 'foes' || of === 'bosses') {
    const { common, bosses } = foes();
    const list = of === 'foes' ? common : bosses;
    // (by biome, then by the wave each comes in)
    return list.sort((a, b) => BIOME_IDS.indexOf(a.biome) - BIOME_IDS.indexOf(b.biome) || a.from - b.from).map(foeEntry);
  }
  if (of === 'heroes') {
    // (the hero played first)
    const mine = G.player?.cls.id;
    const ids = [...CLASS_IDS].sort((a, b) => (a === mine ? -1 : b === mine ? 1 : 0));
    return ids.map((id) => ({ id, label: CLASSES[id].name, foe: `hero:${id}` as Who, page: () => heroPage(CLASSES[id]) }));
  }
  return TIPS_PAGES.map((t) => ({ id: t.id, label: t.title, glyph: '✦', page: t.html }));
}

/** The list's picture of an entry: a foe's portrait, else its glyph. */
function badge(e: Entry): string {
  if (e.foe) return pic(e.foe, 'gd-mini');
  return `<span class="gd-glyph" style="${e.colour ? `color:${e.colour}` : ''}">${e.glyph ?? ''}</span>`;
}

function renderNav(list: Entry[]): void {
  $('#guide .gd-sections').innerHTML = SECTIONS.map((s) =>
    `<button class="tab${s.id === section ? ' active' : ''}" data-gs="${s.id}" role="tab" aria-selected="${s.id === section}">${s.label}</button>`).join('');
  let html = '', group = '';
  for (const e of list) {
    if (e.group && e.group !== group) { group = e.group; html += `<div class="gd-group">${group}</div>`; }
    html += `<button class="gd-entry${e.id === entry ? ' active' : ''}" data-ge="${e.id}">${badge(e)}<span>${e.label}</span></button>`;
  }
  const index = $('#guide .gd-entries');
  index.classList.toggle('long', list.length > 8);
  index.innerHTML = html;
}

/** Every picture laid in the guide filled in: at once if it's made, else as it's made, its place showing it's on its
 *  way till then (`.waiting`). */
function fillPortraits(): void {
  document.querySelectorAll<HTMLElement>('#guide .gd-pic.waiting').forEach((place) => {
    const id = place.dataset.foe as Who;
    const fill = (made: HTMLCanvasElement | null): void => {
      place.classList.remove('waiting');
      // (the kit draws the picture itself, from the one made: `guidePaint.ts`)
      if (!made) place.classList.add('none');
    };
    // (one made already drawn now, before the page is painted: no spinner shown for it)
    const made = portraitMade(id);
    if (made) fill(made);
    else void portrait(id, true).then(fill);
  });
}

/** The entry shown marked in the list as it stands: another entry of the same section changes nothing else of it. */
function markEntry(): void {
  for (const button of document.querySelectorAll<HTMLElement>('#guide .gd-entry[data-ge]')) {
    const on = button.dataset.ge === entry;
    if (button.classList.contains('active') !== on) button.classList.toggle('active', on);
  }
}

/** The guide's list and page laid out as a hero's (his page one screen, his list over his scene: `guideHeroSheet.ts`) or
 *  as the other sections', in boxes of their own each time: the kit keeps what was there drawn whole till the new is
 *  ready, where the same two boxes laid out anew moved round the old page for a frame (`lab ui --states guideSwitch`).
 *  What's later in the markup is drawn over and painted after: a hero's list comes after his page, to lie over his
 *  scene, and the others' before theirs, or a name marked in it waits for its words behind all of the page's. */
function layOut(asHeroes: boolean): void {
  const body = $('#guide .gd-body');
  if (body.classList.contains('heroes') === asHeroes) return;
  const boxes = [...body.children].map((box) => box.cloneNode(false)).reverse();
  body.classList.toggle('heroes', asHeroes);
  body.replaceChildren(...boxes);
}

/** The guide drawn for its section and entry; `navToo` the sections and the list made again (a section opened, the
 *  guide opened), else the list kept and its mark moved: made again for each entry, every one of its rows and
 *  pictures was made, followed and painted again, 10 to 20 ms of each click (`lab guidewalk`). */
function render(navToo = true): void {
  const list = entries(section);
  if (!list.some((e) => e.id === entry)) entry = list[0]?.id ?? '';
  layOut(section === 'heroes');
  // Reset the old page before changing the navigation. Reading layout after rewriting it forces a reflow.
  const page = $('#guide .gd-page');
  page.scrollTop = 0;
  if (navToo) renderNav(list);
  else markEntry();
  const e = list.find((x) => x.id === entry);
  // (put in whole: changed in place, only what differs, its changes were all followed in the first frame where a new
  // page is made in steps, and the lent laptop's walk had 12 to 15 of 36 pages over a 144th of a second against 4,
  // `lab guidewalk`; guide/AGENTS.md)
  page.innerHTML = e ? e.page() : '';
  shown = section === 'heroes' && e ? heroParts(CLASSES[entry]) : null;
  // (where the kit draws it too: its panel kept the last page's scroll)
  scrollToTop(page);
  // (the list's pictures first, the page's own before them)
  if (navToo) hurryPortraits(list.flatMap((x) => (x.foe ? [x.foe] : [])));
  if (e?.foe) hurryPortrait(section === 'heroes' ? artOf(CLASSES[entry]) : e.foe);
  fillPortraits();
  try { localStorage.setItem(KEPT, JSON.stringify({ section, entry })); } catch { /* storage off: not kept */ }
}

/** a hero's page's parts as they were last written, by where they go; none while another page shows */
let shown: Record<string, string> | null = null;

/** what says a control is the one picked, taken off a part's markup */
const unmarked = (html: string): string => html.replace(/ active(?=")|aria-selected="\w+"/g, '');

/** A hero's page brought to what's picked on it: each part whose words changed written again, and one that differs
 *  only in which of its controls is picked marked where it stands (written again, the wall's eight paintings were
 *  made again for a gilt edge). */
function showPicked(): void {
  const cls = CLASSES[entry];
  if (!shown || !cls) return;
  const now = heroParts(cls);
  for (const [at, html] of Object.entries(now)) {
    if (html === shown[at]) continue;
    const part = $(`#guide ${at}`);
    if (unmarked(html) === unmarked(shown[at])) {
      const next = document.createElement('template');
      next.innerHTML = html;
      const buttons = part.querySelectorAll('button');
      next.content.querySelectorAll('button').forEach((as, i) => {
        if (buttons[i].className !== as.className) buttons[i].className = as.className;
        const picked = as.getAttribute('aria-selected');
        if (picked) buttons[i].setAttribute('aria-selected', picked);
      });
    } else part.innerHTML = html;
  }
  if (now['.gh-card'] !== shown['.gh-card']) scrollToTop($('#guide .gh-told'));
  if (now['.gh-scene'] !== shown['.gh-scene']) {
    $('#guide .gh').style.setProperty('--c', glowOf(cls));
    hurryPortrait(artOf(cls));
    fillPortraits();
  }
  shown = now;
}

function bind(): void {
  if (bound) return;
  bound = true;
  const box = $('#guide');
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    const s = t.closest<HTMLElement>('[data-gs]');
    if (s) { sfx.click(); section = s.dataset.gs as GuideSection; entry = ''; render(); return; }
    const e = t.closest<HTMLElement>('[data-ge]');
    if (e) {
      sfx.click(); entry = e.dataset.ge!; render(false);
      // (on a screen where the list stands over the page, the page is what the tap was for: scrolled to where the kit
      // draws it, as the page's own `scrollIntoView` moved nothing drawn and made the browser restyle and lay out the
      // whole page in the click, 8 to 15 ms of it, `lab guidewalk`)
      reveal($('#guide .gd-page'), 'start');
      return;
    }
    const way = t.closest<HTMLElement>('[data-gw]');
    if (way) { sfx.click(); pickWay(CLASSES[entry], way.dataset.gw!); showPicked(); return; }
    const card = t.closest<HTMLElement>('[data-gp]');
    if (card) {
      sfx.click(); pickCard(CLASSES[entry], card.dataset.gp!); showPicked();
      // (where the card stands under the wall, a tap on a skill is to read it)
      if (heroStacked()) reveal($('#guide .gh-card'), 'start');
      return;
    }
    if (t === box) closeGuide();
  });
  $('#btn-guide-close').onclick = () => { sfx.click(); closeGuide(); };
}

let onClose: (() => void) | null = null;

/** The guide opened, on `at` if given (a section, and an entry of it), else where it was left. `closed` runs as it's
 *  put away. */
export function openGuide(at?: { section: GuideSection; entry?: string }, closed?: () => void): void {
  bind();
  if (at) { section = at.section; entry = at.entry ?? ''; } else {
    try {
      const kept = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as { section?: GuideSection; entry?: string } | null;
      if (kept?.section && SECTIONS.some((s) => s.id === kept.section)) { section = kept.section; entry = kept.entry ?? ''; }
    } catch { /* nothing kept */ }
  }
  onClose = closed ?? null;
  // (the pause menu under it gives its hidden tabs' texts back: ui/pauseSheet.ts)
  document.getElementById('pause')?.classList.add('covered');
  holdPortraitsAFrame();
  render();
  showId('guide', true);
  // (its pictures queued if they aren't yet, whatever the level: ui/guide/portraits.ts; nothing is made here)
  startPortraits();
  if (import.meta.env.DEV) warnMissing();
}

export const guideOpen = (): boolean => idOpen('guide');

export function closeGuide(): void {
  if (!guideOpen()) return;
  showId('guide', false);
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
