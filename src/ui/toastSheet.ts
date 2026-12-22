// The page's small cards at the top's middle of the screen drawn by the engine (ui/kit's sheet; #973): the prompt to
// send a performance report (`styles/_perfAsk.scss`) and a partner's ask for the local player's place in a duel
// (`#duel-ask`, `_lobby.scss`), the prompt back to the window and a new version's (`_pwa.scss`). Those two may show
// over the loading screen, which covers the engine's canvas: while it's up the page paints them (the loading screen's
// own exception, from the owner: "Leave loading for now"), and the engine once it's gone. Each was `position: fixed;
// top: N; left: 50%; translate: -50% 0`, zoomed by the UI's scale: here a room over the screen in its layer, the card
// stood at its top's middle, in the look every pop-up shares (`popupLook.ts`). Its page element stays, out of sight, written and listened to by its module as before.
import { Panel, layer, onFrame } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { CONTROLS, TOUCH } from './controlsSheet';
import { INK, INK_DIM } from './kit/theme';
import { popup, POPUP_TITLE } from './popupLook';
import { accent } from './diagFrame';
import { uiScales } from './scale';
import { loadingLeft } from './loading';
import { followClass, idOpen } from './domCache';

/** whether the loading screen has gone (the cards that show over it are the page's till then) */
let loadingGone = false;
void loadingLeft.then(() => {
  loadingGone = true;
});

/** A card's width held within the window (`calc((100vw - room) / var(--ui))`), px of the lobby's scale. */
export const inWindow = (room: number): number => (innerWidth - room) / uiScales.ui;

/** a finger's height for a card's button on touch (css px, the zoom taken out) */
const FINGER = 40;

/** The rules every card shares: a line of buttons, and theirs (`.btn { padding: 5px 12px; font-size: 13px }`). */
const TOAST: Sheet = [
  ...CONTROLS,
  { at: ':is(#perf-ask, #duel-ask, #update-toast, #full-prompt, #cloud-toast) .btn', box: { padding: [5, 12] }, text: { size: 13 } },
];

/** One card: its element's id, its rules, its layer and how far from the top it stands (px of the UI's scale). */
export interface Toast {
  id: string;
  sheet: Sheet;
  z: number;
  /** px of the UI's scale, or read from its element each frame */
  top: number | ((element: HTMLElement) => number);
  /** whether it's drawn here now (the duel's ask is drawn by the rack's card while it stands in it) */
  here?: (element: Element) => boolean;
  /** whether it can show over the loading screen: the page's to paint till that's gone */
  overLoading?: boolean;
}

/** `toast` drawn by the engine from now on, its page element out of sight. */
export function drawToast(toast: Toast): void {
  const page = document.getElementById(toast.id);
  if (!page) return;
  followClass(page, 'kit-mirror', !toast.overLoading);
  const room = new Panel(layer(toast.z), { position: 'absolute', inset: 0, direction: 'column', alignItems: 'center' },
    {}, 'ui');
  const sheet = [...TOAST, ...toast.sheet];
  let tree: SheetTree | null = null;
  let stands = -1;
  onFrame(() => {
    const top = typeof toast.top === 'number' ? toast.top : toast.top(page);
    if (top !== stands) room.style({ padding: [top, 0, 0, 0] });
    stands = top;
    if (toast.overLoading) followClass(page, 'kit-mirror', loadingGone);
    const here = (toast.here?.(page) ?? true) && (!toast.overLoading || loadingGone);
    // (made afresh each time it comes back: its panels stand in for its elements again, `standIn`)
    if (here && !tree) tree = new SheetTree(page, sheet, 'ui', room);
    if (!here && tree) {
      tree.remove();
      tree = null;
    }
  });
}

/** The performance report's prompt (`_perfAsk.scss`). */
const PERF_ASK: Sheet = [
  // (the card takes the pointer, as the page's did: without it every tap went to the world under it, from play "on
  // mobile cannot tap on send perf report... nothing happens, it clicks under it instead")
  { at: '#perf-ask', flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'start', gap: 12, border: 1,
    width: Math.min(440, inWindow(24)), padding: [12, 14, 13, 14] }),
    text: { size: 13, line: 1.35, color: INK } },
  // (its note one line beside the badge: both on one middle)
  { at: '#perf-ask:is(.sending, .sent)', box: { alignItems: 'center' } },
  { at: '#perf-ask .pa-body', box: { grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '#perf-ask .pa-title', box: { margin: [0, 0, 4, 0] }, ...POPUP_TITLE },
  { at: '#perf-ask .pa-text', text: { color: INK_DIM } },
  { at: '#perf-ask .pa-note b', text: { face: 'display', weight: 700, color: '#ffda91' } },
  { at: '#perf-ask .pa-buttons', flex: true, box: { direction: 'row', wrap: true, gap: 8, margin: [9, 0, 0, 0] } },
  { at: '#perf-ask .pa-done', box: { display: 'none' } },
  { at: '#perf-ask:is(.sending, .sent) .pa-done', flex: true, box: { display: 'flex', direction: 'row',
    alignItems: 'center', gap: 10 } },
  { at: '#perf-ask .pa-close', box: { margin: [0, 0, 0, 'auto'], padding: [2, 9] }, text: { size: 16, line: 1 } },
  { at: '#perf-ask:not(.asking) .pa-ask', box: { display: 'none' } },
  { at: '#perf-ask.sending .pa-close', box: { display: 'none' } },
  { at: '#perf-ask .btn', when: TOUCH, box: () => ({ minHeight: Math.max(32 * uiScales.touch, 34) / uiScales.ui,
    padding: [5, 14] }) },
  ...popup('#perf-ask'),
];

/** A partner's ask for the local player's place in a duel, while it isn't in the rack's card (`_lobby.scss`). */
const DUEL_ASK: Sheet = [
  { at: '#duel-ask', flex: true, hits: true, box: () => ({ direction: 'row', wrap: true, alignItems: 'center', justify: 'center',
    gap: [6, 10], maxWidth: inWindow(16), padding: [9, 12, 9, 12], border: 1 }),
  text: { size: 14, color: INK } },
  // (kept together: on an upright phone the second button wrapped alone under the words)
  { at: '#duel-ask .da-buttons', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10 } },
  { at: '#duel-ask .btn', when: TOUCH, box: () => ({ minHeight: FINGER / uiScales.ui }) },
  ...popup('#duel-ask'),
];

/** A line of words and buttons on a card (`_pwa.scss`'s new version and back to the window): `id`'s, its buttons `least`
 *  css px tall at least, a finger's on touch. */
function lineCard(id: string, least: number): Sheet {
  return [
    { at: `#${id}`, flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 10,
      padding: [9, 12, 9, 12], border: 1, maxWidth: inWindow(16) }),
    text: { size: 14, color: INK, whole: true } },
    { at: `#${id}.hidden`, box: { display: 'none' } },
    { at: `#${id} .btn`, box: () => ({ minHeight: least / uiScales.ui, shrink: 0 }) },
    { at: `#${id} .btn`, when: TOUCH, box: () => ({ minHeight: FINGER / uiScales.ui }) },
    ...popup(`#${id}`),
  ];
}

/** The cloud save's trouble (`#cloud-toast`, ui/cloudToast.ts): a line card whose words wrap, its reasons a sentence
 *  long ("Offline: slot 1 plays as a local save..."), held to 520 px and the window, its buttons whole beside them. */
const CLOUD_CARD: Sheet = [
  { at: '#cloud-toast', flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'center', gap: 10,
    padding: [9, 12, 9, 12], border: 1, width: Math.min(520, inWindow(16)) }),
  text: { size: 14, line: 1.35, color: INK } },
  { at: '#cloud-toast.hidden', box: { display: 'none' } },
  // (the room the buttons leave it: sized by its words, a long reason pushed Later out of the card)
  { at: '#cloud-toast .ct-text', box: { grow: 1, shrink: 1, basis: 0, minWidth: 0 } },
  { at: '#cloud-toast .btn', box: { shrink: 0 }, text: { whole: true } },
  { at: '#cloud-toast .btn', when: TOUCH, box: () => ({ minHeight: FINGER / uiScales.ui }) },
  ...popup('#cloud-toast'),
];

/** the profiler's card's layer (`z-index: 47`): left shown while the profiler hides the kit's other layers */
export const PROFILING_LAYER = 47;

/** how many lines the part being timed has room for */
const PART_LINES = 2;

/** The profiler's card while it times the frame (`#profiling`, `_perfAsk.scss`): its title, the part being timed,
 *  a bar filling as it goes (the page's fill grown by its `scaleX`, read off its style here) and Cancel. */
const PROFILING: Sheet = [
  { at: '#profiling', hits: true, box: () => ({ border: 1, width: Math.min(360, inWindow(24)),
    padding: [12, 14, 13, 14] }), text: { size: 13, line: 1.35, color: INK } },
  { at: '#profiling .prof-head', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10 } },
  { at: '#profiling .prof-title', ...POPUP_TITLE },
  // (two lines high whatever it says: kept to one, a long part's name ran past the pane, and a box sized by its words
  // moved the bar under it each time the part changed; from play, "layout shift on the profiling pane status")
  { at: '#profiling .prof-part', box: { margin: [2, 0, 7, 0], height: PART_LINES * 13 * 1.35, overflow: 'hidden' },
    text: { color: INK_DIM } },
  { at: '#profiling .prof-bar', flex: true, box: { direction: 'row', height: 6, overflow: 'hidden' },
    look: { fill: 'rgba(255,255,255,.08)' } },
  { at: '#profiling .prof-fill', box: (element) => ({ width: `${fillShare(element) * 100}%`, height: '100%' }),
    look: () => ({ fill: accent() }) },
  { at: '#profiling .prof-foot', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10,
    margin: [8, 0, 0, 0] }, text: { color: INK_DIM } },
  { at: '#profiling .btn', box: { margin: [0, 0, 0, 'auto'], padding: [4, 12] }, text: { size: 13 } },
  { at: '#profiling .btn', when: TOUCH, box: () => ({ minHeight: Math.max(32 * uiScales.touch, 34) / uiScales.ui,
    padding: [4, 14] }) },
  ...popup('#profiling'),
];

/** How far the profiler's fill has grown (its `scaleX`, 0 to 1). */
function fillShare(element: Element): number {
  const scale = /scaleX\(([-\d.]+)\)/.exec((element as HTMLElement).style.transform)?.[1];
  return Math.min(1, Math.max(0, scale === undefined ? 0 : parseFloat(scale)));
}

/** the performance report's prompt's top: under the choice after a wave while it shows (`perf/consent.ts` writes it as
 *  `calc(Npx / var(--ui, 1))`, css px), else 12 */
function perfAskTop(element: HTMLElement): number {
  const under = /calc\((\d+(?:\.\d+)?)px/.exec(element.style.top);
  return under ? parseFloat(under[1]) / uiScales.ui : 12;
}

/** The cards drawn by the engine from now on (the page's z-indices their layers). */
export function drawToasts(): void {
  // Keep the save title and sign-in controls clear. A pending question returns on Back.
  drawToast({ id: 'perf-ask', sheet: PERF_ASK, z: 46, top: perfAskTop, here: () => !idOpen('saves') });
  drawToast({ id: 'profiling', sheet: PROFILING, z: PROFILING_LAYER, top: 12 });
  drawToast({ id: 'duel-ask', sheet: DUEL_ASK, z: 102, top: 64,
    here: (element) => element.parentElement === document.body });
  drawToast({ id: 'update-toast', sheet: lineCard('update-toast', 0), z: 45, top: 12, overLoading: true });
  // (the cloud save's trouble, ui/cloudToast.ts: under the village's title, and the new version's card)
  drawToast({ id: 'cloud-toast', sheet: CLOUD_CARD, z: 44, top: 100 });
  // (20 css px at least whatever the UI's scale: a desktop window 628 px wide had its buttons 19 px tall)
  drawToast({ id: 'full-prompt', sheet: lineCard('full-prompt', 20), z: 101, top: 12, overLoading: true });
}
