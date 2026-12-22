// A friend's invite and a friend come online drawn by the engine (ui/kit's sheet; #973), rule for rule from
// `_invite.scss`: a framed box at the place `invite.ts` finds for it (its top under the HUD's or the crest, its middle
// and its room between what stands either side), who and to what, Accept and Decline with their keys, and the time it
// stays as a line filling left to right along its foot. Slid down and faded in as it comes, faded as it goes, unseen while it waits.
// It's `invite.ts`'s markup, written and listened to there as before. Sizes are px of the lobby's scale.
import { CONTROLS, TOUCH } from '../../controlsSheet';
import { accent } from '../../diagFrame';
import { finger } from '../../modalSheet';
import { INK, INK_DIM } from '../../kit/theme';
import { Panel } from '../../kit/panel';
import { layer } from '../../kit/panelLayers';
import { SheetTree, type Sheet } from '../../kit/sheet';
import { runsOnTheClock } from '../../kit/sheetDirty';
import { popup } from '../../popupLook';
import { uiScales } from '../../scale';
import type { PanelStyle } from '../../../engine/ui';
import { inviteTimeLeft, inviteTimeRunning } from './invite';

/** its layer (`z-index: 70`): over the HUD and the lobby, under the modals' backdrops it waits behind */
const LAYER = 70;
/** how far above its place it slides in from (px of the lobby's scale: CSS's `translateY(-140%)` of its height) */
const SLIDE = 90;
/** its slide and fade in (s: `.35s`), and its fade out (`.6s`) */
const COMES = 0.35;
const GOES = 0.6;
/** a co-op partner's blue (`$ally`), the dot of a friend come online */
const ALLY = '#6ab8ff';
/** the steps its time's line fills in: some 25 a second of an 8 s toast, nothing sent between two */
const LINE_STEPS = 200;

/** A length its module wrote on the page (css px), 0 where none is. */
function writtenPx(element: Element, name: string): number {
  const style = (element as HTMLElement).style;
  return parseFloat(style.getPropertyValue(name)) || 0;
}

/** Where it stands: the room its module found (css px), from the place's top, centred on its middle. */
function placed(element: Element): PanelStyle {
  const k = uiScales.ui || 1;
  const room = writtenPx(element, '--it-room') || innerWidth * 0.96;
  const middle = writtenPx(element, 'left') || innerWidth / 2;
  return { position: 'absolute', inset: [writtenPx(element, 'top') / k, 'auto', 'auto', (middle - room / 2) / k],
    width: room / k, direction: 'row', justify: 'center' };
}

/** The time's line, as far across as the time has run. It says it runs on the clock: a tree at rest once the toast
 *  had slid in left the line where it started (from play: no line going). */
function timeLine(): PanelStyle {
  if (inviteTimeRunning()) runsOnTheClock();
  const filled = Math.round((1 - inviteTimeLeft()) * LINE_STEPS) / LINE_STEPS;
  return { width: `${filled * 100}%`, height: '100%' };
}

const TOAST: Sheet = [
  ...CONTROLS,
  // (out of the way while it hasn't come: slid up and unseen, taking nothing)
  { at: '#invite-toast', flex: true, box: placed, look: { opacity: 0 }, shift: [0, -SLIDE], ease: COMES },
  { at: '#invite-toast.in', hits: true, look: { opacity: 1 }, shift: [0, 0] },
  { at: '#invite-toast.held', hits: false, look: { opacity: 0 }, shift: [0, 0] },
  { at: '#invite-toast.leaving', hits: false, look: { opacity: 0 }, shift: [0, 0], ease: GOES },
  {
    at: '#invite-toast .it-box',
    flex: true,
    box: { position: 'relative', direction: 'row', wrap: true, alignItems: 'center', justify: 'center', gap: [12, 8],
      padding: [11, 14, 14, 14], maxWidth: '100%', border: 1, overflow: 'hidden' },
  },
  { at: '#invite-toast .it-text', flex: true, box: { direction: 'column', grow: 1, shrink: 1, basis: 200, minWidth: 0 },
    text: { size: 15, line: 1.3, color: INK } },
  { at: '#invite-toast .it-who b', text: () => ({ color: accent() }) },
  { at: '#invite-toast .it-room', box: { overflow: 'hidden' }, text: { size: 13, color: INK_DIM, whole: true } },
  { at: '#invite-toast .it-buttons', flex: true, box: { direction: 'row', gap: 8, shrink: 0 } },
  { at: '#invite-toast .btn', flex: true, box: { direction: 'row', alignItems: 'center', padding: [6, 14] } },
  { at: '#invite-toast .k', box: { minWidth: 18, margin: [0, 7, 0, 0] } },
  // (a friend come online: smaller than an invite, the friend's dot in the ally's blue)
  { at: '#invite-toast.online .it-box', box: { padding: [8, 12, 11, 12], gap: [10, 6] } },
  { at: '#invite-toast.online .it-text', box: { basis: 160 }, text: { size: 14 } },
  { at: '#invite-toast.online .it-who', before: { says: '●  ', text: { size: 9, color: ALLY } } },
  { at: '#invite-toast.online .it-room', text: { size: 12 } },
  { at: '#invite-toast.online .btn', box: { padding: [4, 12] } },
  ...popup('#invite-toast .it-box'),
  // (the time it stays, filling left to right along its foot, inside the binding)
  { at: '#invite-toast .it-time', flex: true,
    box: { position: 'absolute', inset: ['auto', 16, 5, 16], height: 3, direction: 'row' },
    look: { fill: 'rgba(255,255,255,.08)' } },
  { at: '#invite-toast .it-time i', box: timeLine,
    look: () => ({ fill: accent() }) },
  // (touch: no keys, a finger's height whatever the UI's scale)
  { at: '#invite-toast .k', when: TOUCH, box: { display: 'none' } },
  { at: '#invite-toast .btn', when: TOUCH, box: () => ({ minHeight: finger(44) }) },
];

let tree: SheetTree | null = null;

/** The toast drawn by the engine from now on, its page element out of sight. */
export function drawInvite(): void {
  const page = document.getElementById('invite-toast');
  if (tree || !page) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  tree = new SheetTree(page, TOAST, 'ui', room);
}
