// The pause menu drawn by the engine (ui/kit's sheet; #973): its forged title between Abandon run and Resume, the
// diamond rule, its tabs and their pages in one cell (Controls, Settings, Performance, Guide), the Install link and
// the build's lines at its foot, rule for rule from `styles/_modals.scss` (and the rows' `_controls.scss`, the guide's
// doors' `_guide.scss`, the build's line `_bugReport.scss`). The page's `#pause` stays, out of sight, written and
// listened to by `menus.ts` and the tabs' modules as before; How to play (`#help`) shares the controls' help, and the
// install dialog opens over it. Sizes are px of the lobby's scale.
import { drawModal, finger, windowShare } from './modalSheet';
import { holdShare } from './holdButton';
import { mediaQuery, SHORT, TOUCH } from './controlsSheet';
import { CONTROLS_HELP } from './controlsHelpSheet';
import { KEYCAPS } from './dialogArt';
import { COLOUR_PICKER } from './colourPickerSheet';
import { WHATS_NEW_SHEET } from './whatsNewSheet';
import { bevel, bindingMarks, boundTabs, cabochon, costMeter, diagramRule, guideDoor, guideSeal,
  mouseInlay, ruleLine, spine, sprigs, switchKey, switchTrack, warmEdge } from './pauseArt';
import { colourPreview } from './pausePortrait';
import { bindSwitches } from './pauseSwitch';
import { engraving, statHeading } from './gearTrim';
import { TABS } from './lobbySheet';
import { accent } from './diagFrame';
import { cut } from './bookArt';
import { FRAME, HIGHLIGHT, INK, INK_DIM, WELL, WELL_LIT, alpha } from './kit/theme';
import { measure } from './overlay/paint';
import { SCROLL_BAR_LOOK } from './kit/scrollBar';
import { drawnAt } from './kit/press';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';
import type { Painted, Sheet, SheetTree } from './kit/sheet';
import type { PanelStyle } from '../engine/ui';

/** CSS's `(max-width: 720px)`: the settings in one column, the title over the two buttons */
export const NARROW = mediaQuery('(max-width: 720px)');
// The controls lay out in UI units. A small window with a low UI scale
// can have more room for the two columns than a portrait tablet.
const stacked = () => windowShare(.94).w < 800;
const roomy = () => !stacked() && !SHORT() && windowShare(.94).h > 710;
/** the menu's height where the window has it, and its title's row where that stands over the two buttons */
const MENU_H = 826;
const TITLE_ROW = 68;
/** A desktop window whose menu is well short of its full height (one wider than 16:9, a laptop's 1536x730 with the
 *  browser's bars): the options' rows stand closer, or the Performance tab ran past its foot. */
const tight = () => roomy() && Math.min(windowShare(.94).h, MENU_H) - (NARROW() ? TITLE_ROW : 0) < 780;
/** a co-op partner's text (`$ally-text`) */
const ALLY_TEXT = '#9ccfff';
/** the build's quiet lines */
const BUILD = '#7d7466';
// Keep the text on the two sides of each setting optically identical.
const settingText = () => ({ size: roomy() ? 15 : 13, weight: 600 });

// Keep the Auto label anchored even when the reading vanishes. Measure
// both type sizes with the kit's fonts, before any preference is changed.
const readingText = { size: 12, weight: 400 };
function autoBox(button: Element) {
  const longest = button.hasAttribute('data-hdr') ? ' (not in this browser)'
    : button.hasAttribute('data-q') ? ' (Very low)' : ' (100%)';
  const label = measure('Auto', { face: 'body', color: INK, ...settingText() }).w;
  const reading = measure(longest, { face: 'body', color: INK, ...readingText }).w;
  return { width: Math.ceil(label + reading) + (roomy() ? 24 : 18) + 4,
    gap: 3, justify: 'start' as const, shrink: 0 };
}

/** The title's width (`min(300px, 34vw / var(--ui))`, 200 on a short screen) and its height (600 by 120). */
function titleWidth(): number {
  return SHORT() ? 200 : Math.min(300, (innerWidth * 0.34) / uiScales.ui);
}

/** The diamond rule (`@mixin diamond-rule`): a line fading in from the left to a small gem, and out to the right. */
export function diamondRule(_element: Element, w: number, h: number): Painted {
  const colour = accent();
  return {
    key: `${w}x${h} ${colour}`,
    paint: (c) => {
      const middle = { x: w / 2, y: h / 2 };
      const half = 3.5;
      const gap = 10;
      const line = (from: number, to: number, fadeFromLeft: boolean): void => {
        const fade = c.createLinearGradient(from, 0, to, 0);
        fade.addColorStop(fadeFromLeft ? 0 : 1, alpha(FRAME, 0));
        fade.addColorStop(fadeFromLeft ? 1 : 0, FRAME);
        c.fillStyle = fade;
        c.fillRect(from, middle.y - 0.5, to - from, 1);
      };
      line(0, middle.x - half - gap, true);
      line(middle.x + half + gap, w, false);
      c.save();
      c.translate(middle.x, middle.y);
      c.rotate(Math.PI / 4);
      c.shadowBlur = 8;
      c.shadowColor = 'rgba(230,70,40,.7)';
      c.fillStyle = '#3a0c08';
      c.fillRect(-half, -half, half * 2, half * 2);
      c.shadowBlur = 0;
      c.strokeStyle = colour;
      c.lineWidth = 1;
      c.strokeRect(-half + 0.5, -half + 0.5, half * 2 - 1, half * 2 - 1);
      c.restore();
    },
  };
}

/** a hold's fill is painted again at this many steps across */
const HOLD_STEPS = 60;
/** px kept either side of a held button's hint, inside its border */
const HINT_SIDES = 12;

/** A held button's hint: the words in place of its label once it's let go early. */
const hintOf = (element: Element): string => (element as HTMLElement).dataset.hint ?? '';

/** The hint measured in the button's own font (`.btn`'s, larger where the menu is roomy), which it's said in as its
 *  label is (from the owner: "there are two labels, one by default and one on hold, they have different fonts"). */
const hintSize = (element: Element) =>
  measure(hintOf(element), { face: 'display', weight: 700, size: roomy() ? 17 : 15, spacing: 1, color: INK });

/** A button's box while it says to hold: the one it has, the hint's words in its middle. Sized to the hint's words, it
 *  changed its size as it was let go and again as it was pressed. */
function hintBox(element: Element): PanelStyle {
  const box = drawnAt(element);
  if (!box) return {};
  const width = box.w / uiScales.ui, height = box.h / uiScales.ui;
  const above = Math.max(0, (height - 2 - hintSize(element).h) / 2);
  // (its basis too: in a narrow window the buttons share their row from none, and it was drawn with no width at all)
  return { width, height, basis: width, minWidth: 0, grow: 0, padding: [above, 0] };
}

/** A held button's fill running across it as it's held and back once let go (`.hold-btn::before`), within the
 *  button's own rim. */
function holdFill(element: Element, w: number, h: number): Painted {
  const share = holdShare(element);
  const step = Math.round(share * HOLD_STEPS);
  // (none of it yet as it's pressed: still to run)
  if (share > 0 ? share < 1 : element.classList.contains('holding')) runsOnTheClock();
  const rim = bevel(element, w, h);
  if (!step) return rim;
  return {
    key: `hold ${step} ${w}x${h}`,
    paint: (c, scale) => {
      rim.paint(c, scale);
      const across = (w * step) / HOLD_STEPS;
      const fill = c.createLinearGradient(0, 0, across || 1, 0);
      fill.addColorStop(0, 'rgba(255,140,90,.25)');
      fill.addColorStop(1, 'rgba(255,170,110,.55)');
      c.fillStyle = fill;
      c.save();
      c.clip(cut(w, h, 1, Math.min(5, h * 0.17)));
      c.fillRect(0, 0, across, h);
      c.restore();
    },
  };
}

// Keep long names and uncertain readings verbatim. On a wide page a measured
// row has a label, a meter and a numeric reading, all on the same baseline.
const compactNames = new Map([
  ["what's cut out: leaves, grass", 'Leaves & grass'],
  ["half the scene's pixels", 'Half-resolution pixels'],
  ["what's blended: smoke, glows, effects", 'Blended effects'],
  ['on screen: the panels (HUD, lobby, overlays)', 'Panels'],
  ['on screen: the pause menu and its blur', 'Pause menu & blur'],
]);

/** The numbers of the profiler's list's items (an `ol`'s `1.`, `2.`...). */
const NUMBERED: Sheet = Array.from({ length: 12 }, (_, at) => ({
  at: `.profile-parts li:nth-child(${at + 1})`,
  before: { says: `${at + 1}. ` },
}));

/** Send the report beside Profile this spot, as the grid stands them (`.profile-row`'s second row): placed after
 *  Profile this spot's drawn box. */
function besideProfile(element: Element): { inset: [number, 'auto', 'auto', number] } {
  const row = element.parentElement;
  const profile = row?.querySelector('#btn-profile');
  const rowBox = row ? drawnAt(row) : null;
  const at = profile ? drawnAt(profile) : null;
  if (!rowBox || !at) return { inset: [0, 'auto', 'auto', 0] };
  return { inset: [(at.y - rowBox.y) / uiScales.ui, 'auto', 'auto', (at.x - rowBox.x + at.w) / uiScales.ui + 6] };
}

const pageBar = { ...SCROLL_BAR_LOOK, shows: 'always', thumb: '#dfac57', track: '#392713' } as const;

/** The mode label and Controls shortcuts only exist in preview and dev builds. */
const DEVELOPER: Sheet = [
  { at: '.dv-mode-label', box: { alignSelf: 'center', padding: [1, 13], margin: [-3, 0, 0, 0], border: 1 },
    look: () => ({ fill: alpha(hexAccent(), 0.12), border: accent() }),
    text: { face: 'display', weight: 700, size: 12, spacing: 2, upper: true, color: HIGHLIGHT, whole: true } },
  // (none on a short screen, the build line's DEV MODE and the screen's DEV tab saying it there: its row was what
  // the Performance tab lacked on a phone before full screen, which scrolled with a recording and a profile shown,
  // lab ui --states pausePerformanceTouch --screen 751x298@3.75)
  { at: '.dv-mode-label', when: SHORT, box: { display: 'none' } },
  { at: 'body:has(.dv-help) #pause .build-info', before: { says: 'DEV MODE · ', text: { color: HIGHLIGHT, weight: 700 } } },
  { at: '.dv-help', inSteps: true, flex: true, box: { direction: 'column', margin: [14, 0, 6, 0] }, text: { size: 14 } },
  { at: '.dv-help h3', paint: statHeading, box: { padding: [6, 8, 6, 32], margin: [0, 0, 6, 0] },
    text: { face: 'display', weight: 700, size: 15, spacing: .65, color: '#ffdc91' } },
  { at: '.dv-help dl + h3', box: { margin: [14, 0, 4, 0] } },
  { at: '.dv-help p', box: { margin: [5, 6, 9, 6] }, text: { color: '#cfbda1', size: 13 } },
  { at: '.dv-help dl', flex: true, box: { direction: 'row', wrap: true, gap: [14, 3] } },
  { at: '.dv-help dl > div', flex: true, box: () => ({ direction: 'row', gap: 10, alignItems: 'center',
    padding: [3, 6], basis: NARROW() ? '100%' : '47%', grow: 1, minWidth: 0 }),
    look: { fill: '#261d1388', radius: 3 } },
  { at: '.dv-help dt', box: { width: 105, shrink: 0, padding: [6, 3] }, hits: true,
    paint: bevel, marks: warmEdge, look: { fill: ['#382511', '#110a04'], radius: 6 },
    text: { size: 13, weight: 700, color: '#ffe2a0', align: 'center' } },
  { at: '.dv-help dd', text: { size: 14 }, box: { grow: 1, basis: 0, minWidth: 0 } },
];

/** the accent as `#rrggbb` for a share of it */
const hexAccent = (): string => (/^#[0-9a-f]{6}$/i.test(accent()) ? accent() : '#e2c07e');

const SHEET: Sheet = [
  // (out of sight under the bug report opened over it, kept as it is to come back to: two boxes one over another
  // read as a muddle)
  { at: '#pause', when: () => !!document.querySelector('#bug-report:not(.hidden)'), box: { display: 'none' } },
  ...TABS,
  ...boundTabs,
  ...CONTROLS_HELP,
  { at: '.pb-diagram', box: { alignSelf: 'stretch', padding: [1, 0, 2, 0] }, paint: diagramRule,
    text: { size: 16, face: 'display', weight: 600, spacing: 1, color: '#ffda91', align: 'start' } },
  { at: '.pb-diagram', when: SHORT, box: { display: 'none' } },
  { at: '.kb-key', hits: true, marks: warmEdge },
  ...KEYCAPS,
  { at: '.kb-key.on i', when: () => !SHORT(), box: { inset: [13, 0, 'auto', 0] } },
  { at: '.kb-key.on:not(.art) small', when: roomy, text: { size: 10, line: 1 } },
  { at: '.kb-key.on b', when: roomy, text: { size: 12 } },
  { at: '.ms svg', box: { display: 'none' } },
  { at: '.ms', paint: mouseInlay },
  { at: '.ms-what', text: () => ({ color: '#ffdb9a', size: SHORT() ? 8 : 14, upper: false }) },
  ...COLOUR_PICKER,
  { at: '.pause-note', text: { size: 14, color: ALLY_TEXT } },
  // The frame uses small pieces so the label atlas never holds a dialog-sized picture.
  {
    at: '.pause-box',
    box: () => ({ position: 'relative', width: 910,
      padding: SHORT() ? [6, 18] : [stacked() ? 11 : 16, 25],
      gap: SHORT() ? 2 : 10, maxWidth: windowShare(0.94).w,
      // (in one column the settings are taller, and an upright screen has the room)
      height: Math.min(windowShare(0.94).h, stacked() ? 1040 : MENU_H) }),
    look: { fill: ['#1d1109', '#0a0705'], radial: { y: 0, stop: 0.55 }, border: '#090604', radius: 16 },
    ring: () => '', marks: bindingMarks,
  },
  // the title between the buttons, the title over them where it's narrow
  { at: '#pause :is(button, .link, summary, label, .cc-disc):not(.pbg-door)', marks: warmEdge },
  { at: '.pause-box .btn', ring: () => '', paint: bevel, look: { radius: 6 } },
  { at: '.pause-box .btn:not(.primary, .danger)', look: { fill: ['#241b10', '#0c0906'] } },
  { at: '.pb-top .primary', look: { fill: ['#78450a', '#210f02'] } },
  { at: '.pb-top .danger', look: { fill: ['#54190c', '#210603'] } },
  { at: '.pb-top', flex: true, paint: sprigs, box: () => {
    const title = titleWidth() / 5;
    return NARROW()
      ? { position: 'relative', direction: 'row', gap: [12, 8], padding: [title + 8, 0, 0, 0], alignItems: 'center' }
      : { position: 'relative', direction: 'row', justify: 'between', alignItems: 'center', minHeight: title };
  } },
  { at: '.pb-top .btn', box: () => ({ maxWidth: '100%', padding: SHORT() ? [7, 18] : [10, 18] }) },
  { at: '.pb-top .btn', when: roomy, box: { minWidth: 150, padding: [12, 24] }, text: { size: 17 } },
  { at: '.pb-top .btn', when: NARROW, box: { grow: 1, basis: 0 } },
  // (wide enough for its hint too, whichever of the two it says in its middle)
  { at: '.pb-top .hold-btn', text: { align: 'center' } },
  { at: '.pb-top .hold-btn', when: () => !NARROW(), box: (element) =>
    ({ minWidth: Math.max(roomy() ? 150 : 0, Math.ceil(hintSize(element).w) + 2 * HINT_SIDES + 2) }) },
  // (its grid's third column, `justify-self: end`: alone in the lobby, where Abandon run isn't shown, the row's
  // spread stood it at the start)
  { at: '.pb-top #btn-resume', when: () => !NARROW(), box: { margin: [0, 0, 0, 'auto'] } },
  { at: '.pb-title', flex: true, box: () => {
    const w = titleWidth();
    return NARROW()
      ? { position: 'absolute', width: w, height: w / 5, inset: [0, 'auto', 'auto', '50%'], margin: [0, 0, 0, -w / 2] }
      : { position: 'absolute', width: w, height: w / 5, inset: ['50%', 'auto', 'auto', '50%'],
        margin: [-w / 10, 0, 0, -w / 2] };
  } },
  { at: '.pb-title svg', box: { position: 'absolute', inset: 0 }, picture: () => [titleWidth(), titleWidth() / 5] },
  { at: '.pb-title .logo-glow', look: { opacity: 0.28 } },
  { at: '.hold-btn:is(.holding, .hinting)', paint: holdFill },
  { at: '.hold-btn.hinting', says: hintOf, box: hintBox },
  { at: '.pb-rule', box: () => ({ width: 420, maxWidth: '80%', height: 7, alignSelf: 'center',
    margin: SHORT() ? [-4, 0, 0, 0] : [-4, 0, 2, 0] }),
    paint: ruleLine },
  { at: '.pb-rule i', box: { display: 'none' } },
  { at: '.pb-tabs', box: () => ({ width: '100%', maxWidth: '100%', alignSelf: 'center',
    margin: [0, 0, SHORT() ? 2 : 4, 0] }) },
  { at: '.pb-tabs .tab', box: () => ({ padding: SHORT() ? [6, 3] : [10, 5], minWidth: 0 }),
    text: () => ({ size: SHORT() || NARROW() || stacked() ? 13 : 15 }) },
  // Reserve the page cell on opening. Hidden pages can then be built
  // incrementally without moving the title or footer as their rows arrive.
  // Only the page moves. A visible thumb advertises off-screen rows even without a pointer.
  { at: '.pb-pages', flex: true, scrolls: true,
    box: { direction: 'row', alignItems: 'start', minHeight: 0, grow: 1, shrink: 1 },
    look: { bar: pageBar },
    text: { align: 'start' } },
  // (on a short screen no room over and under it: a phone held sideways scrolled every tab by 4 to 6 px)
  { at: '.pb-page', flex: true, box: () => ({ direction: 'column', width: '100%', shrink: 0, minWidth: 0,
    padding: SHORT() ? [0, 12] : [2, 12] }) },
  { at: '.pb-page + .pb-page', box: { margin: [0, 0, 0, '-100%'] } },
  // (its texts kept painted: shown again it's whole from its first frame, `keepsTexts`; at opacity 0 it takes no
  // hits, so it says nothing of them: said, its children were followed again as a tab was chosen, each told the page's
  // hits. The pages are a keyed list, `data-kit-keyed`, so a page shown or hidden follows itself alone, not its
  // siblings, #1557)
  { at: '.pb-page.off', inSteps: true, look: { opacity: 0, keepsTexts: true } },
  // Prepare just the opening tab and What's new. The other pages already build in steps while the menu is open; What's
  // new is laid out unseen whatever the tab, its columns and dates worked out before its tab is chosen (built in steps
  // as the menu opened, on a loaded PC it wasn't by a click 1 s after Esc, and its dates came 260 ms after it, #1557).
  { at: '.pb-page.off:not(.pb-news)', under: 'hidden', box: { display: 'none' } },
  // (but while the guide covers the menu, `covered`: kept, every hidden tab's texts held the label atlas with the
  // guide's pages, and the words the guide showed next found no room and weren't drawn)
  { at: '.pb-page.off', under: 'covered', look: { opacity: 0, keepsTexts: false } },
  // the settings in two columns (one where it's narrow), the colours across both
  { at: '.pb-opts', box: () => ({ direction: stacked() ? 'column' : 'row', wrap: true, gap: [36, 0],
    alignItems: 'start' }) },
  // A wrapping column sizes itself to the full recording note on portrait tablets,
  // pushing the hour and weather values past the visible edge of the page.
  { at: '[data-pause-page="performance"]', when: stacked, box: { wrap: false } },
  { at: '[data-pause-page="performance"] .pb-opt-col', when: stacked, box: { width: '100%' } },
  { at: '.pb-opts', when: roomy, marks: (element) => element.getAttribute('data-pause-page') === 'settings'
    ? [{ ...spine, inset: [64, 'auto', 4, '50%'] }] : [spine] },
  { at: '.pb-opts #hero-colour-settings', box: { basis: '100%', margin: [0, 0, 8, 0] } },
  { at: '.pb-opts #hero-colour-settings', when: () => SHORT() && TOUCH(), box: { margin: 0 } },
  { at: '#hero-colour-settings .coop-colour', when: () => SHORT() && TOUCH(), box: { gap: [6, 3] } },
  // (one under the other, each as tall as its rows: from a basis of 0 the page counted none of them and never scrolled,
  // so on an upright screen the display and the beta features lay cut off past its foot)
  { at: '.pb-opt-col', flex: true, box: () => ({ direction: 'column', minWidth: 0,
    ...(stacked() ? { grow: 0, shrink: 0, basis: 'auto', alignSelf: 'stretch' }
      : { grow: 1, basis: 0, alignSelf: 'start' }) }) },
  // a row of settings: its name over its choice
  { at: '.opt-row', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', justify: 'center', gap: 8,
    margin: [14, 0, 4, 0] }, text: { size: 14, color: INK } },
  { at: '.opt-row input', box: { width: 16, height: 16, margin: [3, 3, 3, 4], shrink: 0 } },
  // (closer in one column too: on an upright tablet the time of day in the village ran 22 px past the menu)
  { at: '.pb-opts .opt-row', box: () => ({ justify: 'start',
    margin: SHORT() ? [0, 0, 4, 0] : stacked() ? [4, 0, 9, 0] : [4, 0, 14, 0], gap: SHORT() ? 4 : 8 }) },
  // (closer on a short screen: a phone's Performance tab before full screen ran a px past its menu)
  { at: '.pb-opts .quality-row', box: () => ({ direction: 'column', alignItems: 'start', gap: SHORT() ? 4 : 6 }) },
  { at: '.pb-opts .quality-row > span', text: { size: 13, color: INK_DIM } },
  // (a choice at its row's start, as CSS's `inline-flex` stands it: the shared controls centre it, as the card's)
  { at: '.pb-opts .quality-row > .seg', box: { alignSelf: 'start' } },
  { at: '.pb-opts .opt-advanced', flex: true,
    box: () => ({ direction: 'column', margin: [4, 0, stacked() ? 4 : 14, 0] }) },
  { at: '.pb-opts .opt-advanced summary', hits: true, box: { margin: [0, 0, 8, 0] }, text: { size: 14, color: INK },
    before: { says: '▶  ', text: { size: 9 } } },
  { at: '.pb-opts .opt-advanced[open] summary', before: { says: '▼  ', text: { size: 9 } } },
  { at: '.opt-advanced:not([open]) > :not(summary)', box: { display: 'none' } },
  { at: '.pb-opts .opt-advanced .quality-row', box: { direction: 'row', alignItems: 'center', justify: 'between',
    margin: [0, 0, 6, 0] } },
  { at: '.pb-opts .opt-advanced .quality-row > .seg', box: { alignSelf: 'center' } },
  { at: '.pb-opts .opt-pair', flex: true, box: { direction: 'row', wrap: true, alignItems: 'center', gap: [14, 6] } },
  { at: '.pb-opts .opt-inline', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', gap: 8 },
    text: { size: 13, color: INK } },
  { at: '.pb-opts .seg-row', box: { direction: 'row', alignItems: 'center', gap: 10 } },
  { at: '.pb-opts .seg-row .btn', box: { padding: [3, 10] }, text: { size: 13 } },
  // The picker is lifted above both columns. The palette and the rows
  // below it keep the same positions even as the wheel opens.
  { at: '#hero-colour-settings .cc-wheel', lift: true, hits: true, box: (el) => {
    const row = drawnAt(el.parentElement!);
    const menu = drawnAt(el.closest('.pause-box')!);
    const k = uiScales.ui;
    const top = row && menu ? Math.min(row.h / k + 6, (menu.y + menu.h - row.y) / k - 180) : 40;
    return { position: 'absolute', inset: [top, 'auto', 'auto', 0], width: 358, maxWidth: '100%',
      padding: 10, gap: 9, border: 1, justify: 'center' };
  }, look: { fill: ['#291b11', '#100b08'], border: '#cc9850', radius: 8,
    shadow: { blur: 18, y: 6, color: '#000b' } } },
  { at: '#hero-colour-settings .cc-light', box: { minWidth: 74, grow: 1 } },
  { at: '.cc-swatch:not(.cc-any, .cc-wheel-open)', paint: cabochon },
  { at: '.pb-opts .seg', box: { border: 0, padding: 2 }, paint: switchTrack },
  { at: '.pb-opts .seg button', box: { border: 0, padding: [4, 9] }, look: { fill: 'transparent' },
    text: { color: '#c6b59b', weight: 600 }, hover: { text: { color: '#fff4d7' } }, ring: () => '', paint: switchKey },
  { at: '.pb-opts .seg button.active', text: { color: '#ffefc2' } },
  // (a beta feature's, in a party: its host's choice, shown and not to be changed)
  { at: '.pb-opts [id^="opt-beta-"] button:disabled', look: { opacity: 0.45 } },
  { at: '.pb-opts .seg button[data-g]', box: () => ({ width: SHORT() ? 42 : 57, shrink: 0 }) },
  { at: '.pb-opts .pb-heading', paint: statHeading, box: { padding: [5, 8, 5, 31], alignSelf: 'stretch' },
    text: { face: 'display', size: 16, weight: 700, spacing: .5, color: '#ffde9c' } },
  { at: '.pb-opts .pb-heading', when: roomy,
    box: { padding: [7, 5, 7, 39] }, text: { size: 17, weight: 600, spacing: .9 } },
  { at: '.pb-opts .pb-heading', when: SHORT, box: { padding: 0 }, paint: () => null,
    text: { size: 13, spacing: 0 } },
  // (all but the beta features': what's said of one at its way in sends the player to this heading, ui/screens/betaNotice)
  { at: 'div.pb-heading:not(#beta-heading)', when: SHORT, box: { display: 'none' } },
  { at: '.opt-buttons + div.pb-heading', when: () => !SHORT(), box: () => ({ margin: [roomy() ? 22 : 12, 0, 0, 0] }) },
  { at: '.pb-opts .opt-levels', box: () => ({ gap: SHORT() ? 4 : roomy() ? 16 : stacked() ? 10 : 12 }) },
  { at: '.pb-opts .seg button', when: roomy, box: { padding: [6, 12] } },
  // Separate the label and the reading so the latter never wraps against
  // the previous value's text width, even for a single frame.
  { at: '.pb-opts .seg button:has(small)', flex: true, box: autoBox, text: { align: 'start' } },
  { at: '.pb-opts .seg button small', box: { grow: 1, basis: 0 }, text: { ...readingText, whole: true } },
  { at: '.pb-opts .opt-row', when: roomy, box: () => ({ margin: tight() ? [7, 0, 12, 0] : [10, 0, 17, 0] }) },
  { at: '.pb-opts #hero-colour-settings', when: roomy, box: { margin: [6, 0, 23, 0] } },
  { at: '.pb-opts .opt-advanced', when: roomy, box: { margin: [14, 0, 8, 0] } },
  { at: '.pb-opts .opt-advanced summary', when: roomy, box: { padding: [6, 9] }, look: { fill: ['#342614', '#181009'] } },
  { at: '.pb-opts .opt-buttons', when: roomy, box: { margin: [13, 0, 0, 0] } },
  { at: '.pb-opts :is(.seg button, .opt-inline, label.opt-row, .seg-row .btn)', text: settingText },
  { at: '.pb-opts .quality-row > span:not(.pb-heading)', text: settingText },
  { at: '[data-pause-page="settings"] .pb-opt-col > .quality-row:not(.volume-row)',
    box: () => ({ direction: 'row', alignItems: 'center', justify: 'between', wrap: true,
      margin: SHORT() ? [0, 0, 4, 0] : roomy() ? [6, 0] : [3, 0], padding: SHORT() ? 0 : [2, 8] }) },
  { at: '[data-pause-page="settings"] .pb-opt-col > .quality-row:not(.volume-row) > span',
    text: { color: INK } },
  // (whose choice it is, beside the switch, which stays where it stands out of a party)
  { at: '[data-pause-page="settings"] .pb-opt-col > .quality-row:not(.volume-row) > #beta-held',
    box: { grow: 1, margin: [0, 2, 0, 0] }, text: { color: INK_DIM, align: 'end' } },
  { at: '[data-pause-page="settings"] .pb-opt-col > .quality-row:nth-child(even)', look: { fill: '#17100a' } },
  { at: '.pb-opts .opt-advanced summary', text: { face: 'display', weight: 700, color: '#ffda93' } },
  { at: '.pb-opts .opt-buttons', box: { wrap: true } },
  // Reserve the icon column and the longer Exit label in both modes.
  { at: '.opt-buttons .btn', box: () => ({ grow: 1, basis: 0, minWidth: 176,
    padding: [roomy() ? 12 : 10, 5, roomy() ? 12 : 10, 40], justify: 'start' }),
    text: () => ({ size: roomy() ? 14 : 13, spacing: .35, align: 'start' }) },
  { at: '.pb-opts .volume-row', box: () => ({ gap: SHORT() ? 4 : 12,
    margin: SHORT() ? [0, 0, 4, 0] : [0, 0, stacked() ? 14 : 22, 0] }) },
  // the levels: a slider each, its name before it and its value after
  { at: '.opt-levels', flex: true, box: { direction: 'column', gap: 4, width: '100%' } },
  { at: '.opt-level', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', gap: 8 },
    text: () => ({ ...settingText(), color: INK }) },
  { at: '.opt-level > span', box: { width: 76, shrink: 0 } },
  { at: '.opt-row .opt-level input', box: () => ({ grow: 1, width: 'auto', minWidth: 0,
    height: TOUCH() ? finger(28) : 20, margin: 2 }) },
  { at: '.opt-level output', box: { width: 40, shrink: 0 }, text: { color: INK, align: 'end', whole: true } },
  { at: '.hour-row .opt-level', box: { width: '100%' } },
  { at: '.hour-row .opt-level output', box: { width: 82 } },
  // the profiler and the recording
  { at: ':is(.profile-note, .recording-note)', text: { size: 12, color: INK_DIM } },
  { at: '.recording-controls', flex: true, box: { direction: 'row', wrap: true, gap: 6 } },
  { at: ':is(.recording-controls, .profile-row) .btn', box: { padding: [6, 10] }, text: { size: 14 } },
  { at: '.recording-controls .btn', when: TOUCH, box: () => ({ minHeight: 36 / uiScales.ui }) },
  { at: '.pb-opts .profile-row', box: { position: 'relative' } },
  { at: '.profile-row > #btn-profile-send', box: (element) => ({ position: 'absolute', ...besideProfile(element) }) },
  { at: '.profile-parts', flex: true, box: { direction: 'column', margin: 0, padding: [0, 0, 0, 18] },
    text: { size: 12 } },
  { at: '.profile-parts', when: roomy, text: { size: 14 } },
  { at: '.profile-parts li', box: () => ({ margin: [1, 0], padding: SHORT() ? 0 : [4, 4, 7, 4] }),
    marks: (element) => {
      const cost = Number(element.getAttribute('data-share'));
      if (SHORT() || !(cost > 0) || (roomy() && element.hasAttribute('data-reading'))) return [];
      return [
        { inset: ['auto', 0, 1, 0], bar: { height: 3, fill: '#402a17' } },
        { inset: ['auto', 'auto', 1, 0], bar: { width: `${Math.min(100, cost)}%`, height: 3, fill: '#f6b84e' } },
      ];
    } },
  ...NUMBERED,
  { at: '.pb-opts .profile-row', when: roomy, box: { alignSelf: 'stretch', alignItems: 'start' } },
  { at: '.profile-parts', when: roomy, box: { padding: 0, alignSelf: 'stretch' } },
  { at: '.profile-parts li[data-reading]', when: roomy,
    box: () => (tight() ? { padding: [6, 214, 6, 5], minHeight: 28 } : { padding: [9, 214, 9, 5], minHeight: 34 }),
    before: { says: '' },
    says: (element) => {
      const name = element.getAttribute('data-part')!;
      return compactNames.get(name) ?? name;
    },
    marks: (element) => [
      costMeter(Number(element.getAttribute('data-share')), tight() ? 9 : 12),
      { inset: [tight() ? 6 : 9, 3, 'auto', 'auto'], says: element.getAttribute('data-reading')!,
        text: { color: '#ffe3ac', size: 13 } },
    ] },
  { at: '.profile-parts li:nth-child(even)', when: roomy, look: { fill: '#191009' } },
  // the guide's doors (`_guide.scss`)
  { at: '.pbg-intro', box: () => ({ margin: SHORT() ? [3, 0] : [8, 0, 18, 0] }), text: { color: INK, align: 'center' } },
  { at: '.pbg-key', text: { color: INK_DIM } },
  { at: '.pbg-key', when: TOUCH, box: { display: 'none' } },
  { at: '.pbg-key kbd', box: { padding: [0, 5], border: 1 }, look: { border: alpha(FRAME, 0.55) },
    text: () => ({ face: 'display', weight: 700, size: 12, color: accent() }) },
  { at: '.pbg-doors', flex: true, box: { direction: 'row', wrap: true, gap: 8 } },
  { at: '.pbg-door', flex: true, box: () => ({ direction: 'column', alignItems: 'start', gap: 2,
    padding: SHORT() ? [8, 24, 8, 64] : [19, 25, 19, 68], border: 1, basis: 0, grow: 1, minWidth: '40%' }),
  paint: (el, w, h) => guideDoor(el, w, h, roomy()), marks: (el) => guideSeal(el, roomy()),
  look: { fill: WELL, border: 'transparent', radius: 8 }, text: { size: 14, color: INK, align: 'start' },
  hover: { look: { fill: WELL_LIT } } },
  { at: '.pbg-door b', text: () => ({ face: 'display', weight: 700, size: SHORT() ? 15 : 17, color: accent() }) },
  { at: '.pbg-door span', text: { color: '#d6c5ac' } },
  { at: '.pbg-door', when: stacked, box: { minWidth: '100%', padding: [9, 24, 9, 64] } },
  { at: '.pbg-doors', when: roomy, box: { gap: 16 } },
  { at: '.pbg-door', when: roomy, box: { padding: [24, 32, 24, 115], minHeight: 150, justify: 'center', gap: 6 },
    look: { border: 'transparent', fill: ['#241911', '#120e0a'], radius: 9 },
    hover: { look: { fill: ['#442a11', '#21160b'], shadow: { color: '#ea900036', blur: 10 } } } },
  { at: '.pbg-door b', when: roomy, text: { size: 21 } },
  { at: '.pbg-door span', when: roomy, text: { size: 16 } },
  // its foot: the build and its status, the way to report a bug, the source and Install, in one row where it fits (a
  // row each, they took 60 px of the pages' cell, and the tabs ran past it on a window wider than 16:9)
  { at: '.pb-build', flex: true, box: () => ({ direction: 'row', wrap: true, justify: 'center', alignItems: 'center',
    gap: SHORT() ? [12, 0] : [14, 4] }) },
  // (in one column the build has a row of its own whatever the status says: there "Latest version" coming in as the
  // menu opened took the second row, and the page over it moved up 20 px)
  { at: '.pb-build', when: stacked, box: { direction: 'column', wrap: false } },
  { at: '.pb-links', flex: true, box: { direction: 'row', alignItems: 'baseline' } },
  { at: '#pause :is(.build-info, .build-status)', text: { size: 12, color: BUILD, align: 'center' } },
  { at: '#pause .build-status[data-status="latest"]', text: { color: '#8fae7c' } },
  { at: '#pause .build-status[data-status="newer"]', text: { color: HIGHLIGHT } },
  { at: '.pb-build-line', flex: true, box: { direction: 'row', alignItems: 'baseline', justify: 'center', wrap: true,
    gap: [14, 0] } },
  { at: '.pb-build-line .link', box: { padding: [0, 4] }, text: { size: 13 } },
  { at: '.pb-build-line .link', when: TOUCH, box: () => ({ padding: [8 / uiScales.ui, 10 / uiScales.ui] }) },
  { at: '.pb-build', when: roomy, box: { padding: [11, 0, 0, 0] },
    marks: [{ inset: [0, 0, 'auto', 0], picture: { key: 'pause-foot', size: [640, 9], shared: true,
      paint: (c) => engraving(c, 640, 4.5) } }] },
  ...WHATS_NEW_SHEET,
  { at: '.wn-list', look: { bar: pageBar, cutsTexts: true } },
  ...DEVELOPER,
  // (a row made taller by its inline style: the lab's canary, a page too tall for the window)
  { at: '#pause [style*="min-height"]', box: (element) =>
    ({ minHeight: parseFloat((element as HTMLElement).style.minHeight) || 0, shrink: 0 }) },
];

/** the pause menu's tree, once it's drawn by the engine */
let tree: SheetTree | null = null;

/** The closed menu still has rows to lay out in a later frame. */
export const pauseLayoutPending = (): boolean => !!tree?.unfinishedLayout;

/** The menu's markup is ready under the loading screen. Keep it closed while the kit lays it out. */
export function preparePause(): void {
  tree?.prepareHidden();
}

/** A run replaces the village controls. Give their atlas slots back for combat labels even
 *  if the player entered a portal before ever pressing Escape. */
export function releaseVillagePause(): void {
  tree?.panel.paintedUnshown(false);
}

/** `rules` laid over the pause menu's own until the call it returns takes them out (a lab canary's fault, drawn where
 *  the engine draws the menu); none before it's drawn. */
export const plantInPause = (rules: Sheet): (() => void) | null => tree?.plant(rules) ?? null;

/** The pause menu drawn by the engine from now on. */
export function drawPause(): void {
  tree = drawModal('pause', SHEET);
  const menu = document.getElementById('pause');
  if (menu && tree) {
    bindSwitches(menu);
    colourPreview(menu, tree.panel.parent!);
  }
}
