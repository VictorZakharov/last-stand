// A talk with the village's folk drawn by the engine (ui/kit's sheet; #973), over the room itself and in no window, as the
// war table is (`warTableSheet.ts`): the camera on him at his work (game/talkCam.ts), his name in the top corner, what he
// says along the foot, a banner pinned over each thing he offers, what can be asked down the right, and under it the one
// button that takes the banner chosen. An upright screen has the room over the words and the rest in a column under them,
// the banners as rows. `talkCard.ts` writes the markup, `talkLayout.ts` stands the parts, `talkArt.ts` paints them; the
// page's copy is `_talk.scss`. Sizes are px of the lobby's scale. Try a look with `npm run talk` (tools/talk).
import { SHORT, TOUCH } from '../../controlsSheet';
import { easeOut } from '../../kit/motion';
import { finger } from '../../modalSheet';
import { safeInsets } from '../../kit/safeArea';
import { uiScales } from '../../scale';
import { skipMargin } from '../../holdToSkip';
import { headingLine, orderButton, selection } from '../../warTableTrim';
import { FOOT, PIP, banner, footShade, pips, shade } from './talkArt';
import { bannerPlace, leaveLeftOut, margins, orderHigh, pressable, rail, railTop, rowHigh, stacked, tall, tipOf, wide } from './talkLayout';
import type { Sheet } from '../../kit/sheet';

const CREAM = '#ffe7b0';
const NOTE = '#f0c875';
const MUTED = '#d6bd8c';
const WORDS = '#fff6e2';
const CLEAR = 'rgba(0,0,0,0)';
/** words over the room itself stand on their own shadow */
const OVER_ROOM = [{ x: 0, y: 2, blur: 5, color: '#000' }];
const NAME_GLOW = [{ x: 0, y: 0, blur: 20, color: 'rgba(240,150,50,.5)' }, { x: 0, y: 2, blur: 3, color: '#000' }];
const aside = (): boolean => !stacked();
/** the parts come in once the camera is most of the way there */
const late = (from: number) => (t: number): number => easeOut(Math.max(0, (t - from) / (1 - from)));

/** The screen, his name and what he says. */
const SCREEN: Sheet = [
  { at: '#talk', box: () => ({ width: wide(), height: tall(), padding: 0 }), look: { fill: CLEAR } },
  { at: '.tk-box', flex: true, ring: () => '',
    box: () => ({ position: 'relative', width: wide(), height: tall(), direction: 'column', justify: 'end', alignItems: 'stretch',
      gap: stacked() ? 14 : 0, padding: stacked() ? [0, margins().right, margins().bottom, margins().left] : 0 }),
    look: { keepsTexts: true }, enters: { time: 0.5, opacity: 0, curve: easeOut }, text: { align: 'start' } },
  { at: '.tk-plate', flex: true, box: () => ({ position: 'absolute', inset: [SHORT() ? 12 : 22, 'auto', 'auto', margins().left],
    direction: 'column', gap: SHORT() ? 0 : 3 }), enters: { time: 0.6, opacity: 0, shift: [0, -18], curve: late(0.3) } },
  { at: '.tk-name', text: () => ({ face: 'display', weight: 900, size: SHORT() ? 24 : 36, line: 1.15, spacing: 1.6, color: CREAM,
    whole: true, shadows: NAME_GLOW }) },
  { at: '.tk-title', text: () => ({ size: SHORT() ? 14 : 18, line: 1.2, spacing: 0.5, color: MUTED, whole: true, shadows: OVER_ROOM }) },
  { at: '.tk-close', box: () => ({ position: 'absolute', inset: [SHORT() ? 6 : 14, margins().right - 12, 'auto', 'auto'],
    width: pressable(44), height: pressable(44), padding: 0 }),
    text: { size: 36, line: 1, color: CREAM }, hover: { text: { color: '#ffdb79', shadows: [{ x: 0, y: 0, blur: 8, color: '#ff9024' }] } } },
  // (each shade runs past the screen's edges: a small picture stretched is blended with nothing along its own)
  { at: '.tk-dark', hits: false, paint: () => shade(stacked()), box: { position: 'absolute', inset: '-4%' } },
  { at: '.tk-foot', flex: true, box: { direction: 'column', shrink: 0 } },
  { at: '.tk-foot .tk-dark', when: stacked, box: { display: 'none' } },
  { at: '.tk-foot .tk-dark', when: aside, paint: footShade, box: { inset: [0, '-8%', -6, '-8%'] } },
  { at: '.tk-says', flex: true, box: () => ({ position: 'relative', direction: 'column', gap: SHORT() ? 4 : 8, shrink: 0 }),
    enters: { time: 0.6, opacity: 0, shift: [0, 16], curve: late(0.3) } },
  { at: '.tk-foot', when: aside, box: () => ({ position: 'absolute', inset: ['auto', 0, 0, 0],
    padding: [SHORT() ? 44 : 84, rail() + margins().right + (SHORT() ? 24 : 44), margins().bottom, margins().left] }) },
  { at: '.tk-says p', box: { margin: 0, shrink: 0 }, enters: { time: 0.26, opacity: 0, shift: [0, 5], curve: easeOut },
    text: () => ({ size: SHORT() ? 20 : 29, line: 1.3, color: WORDS, shadows: OVER_ROOM }) },
  { at: '.tk-says.long p', text: () => ({ size: SHORT() ? 17 : 23 }) },
  { at: '.tk-says p.fact', text: () => ({ size: SHORT() ? 14.5 : 18, line: 1.3, color: NOTE }),
    before: { says: '◆   ', text: { size: 11, color: NOTE } } },
  { at: '.tk-tally', paint: pips, box: (element) => ({ height: 14, shrink: 0, alignSelf: 'start',
    width: PIP * Number((element as HTMLElement).dataset.need) }) },
];

/** What he offers: a banner over each in the room, or on an upright screen a row each. */
const OFFERS: Sheet = [
  { at: '.tk-replies', flex: true, hits: false, box: { position: 'absolute', inset: 0 },
    enters: { time: 0.95, opacity: 0, curve: late(0.72) } },
  // (a class, never `:empty`: the kit reads an element's rules again only as its classes change, so blank at the boot they
  // were hidden for good)
  { at: '.tk-replies.none', box: { display: 'none' } },
  { at: '.tk-replies .tk-reply', when: aside, flex: true, hits: true, paint: (element, w, h) => banner(element, w, h, tipOf(element)),
    box: (element) => ({ ...bannerPlace(element),
    position: 'absolute', direction: 'column', justify: 'center', alignItems: 'center', padding: [4, 0, FOOT - 3, 0] }),
    hover: { lit: 1.18 } },
  { at: '.tk-reply .tx, .tk-reply .nm', text: { whole: true } },
  { at: '.tk-reply .note', text: { size: 15, line: 1.15, color: '#e0c79a', whole: true, align: 'center' } },
  { at: '.tk-replies .tx', flex: true, box: { direction: 'column', alignItems: 'center' },
    text: { face: 'display', weight: 700, size: 16, line: 1.2, color: CREAM, align: 'center' } },
  { at: '.tk-replies .nm', text: { face: 'display', weight: 700, size: 16, line: 1.2, color: CREAM, align: 'center' } },
  { at: '.tk-replies .note', text: { face: 'body', weight: 400 } },
  { at: '.tk-replies .k, .tk-take .k', box: { display: 'none' } },
  { at: '.tk-replies', when: stacked, box: { position: 'relative', inset: 'auto', direction: 'column', gap: 0, shrink: 0 } },
  { at: '.tk-replies .tk-reply', when: stacked, flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'center',
    height: pressable(58), padding: [0, 16], border: [0, 0, 1, 0], shrink: 0 }), look: { border: 'rgba(195,154,88,.24)' } },
  { at: '.tk-replies .chosen', when: stacked, paint: selection, look: { border: '#f5ce84' } },
  { at: '.tk-replies .tx', when: stacked, box: { direction: 'row', alignItems: 'center', justify: 'between', width: '100%' } },
  { at: '.tk-replies .note', when: stacked, text: { size: 18 } },
  { at: '.tk-replies :is(.nm, .tx)', when: stacked, text: { size: 19 } },
];

/** What can be asked: a quiet list, the row the keys or the pointer are on with a gilt edge. */
const QUESTIONS: Sheet = [
  { at: '.tk-ask', flex: true, box: { direction: 'column', shrink: 0 },
    enters: { time: 0.7, opacity: 0, shift: [28, 0], curve: late(0.4) } },
  { at: '.tk-ask', when: aside, box: () => ({ position: 'absolute', inset: [railTop(), margins().right, 'auto', 'auto'], width: rail() }) },
  { at: '.tk-label', paint: headingLine, box: () => ({ height: 34, padding: [0, 8, 14, 8], shrink: 0 }),
    text: () => ({ face: 'display', weight: 700, size: SHORT() ? 14 : 16, line: 1.2, spacing: 1.5, color: NOTE, align: 'center' }) },
  { at: '.tk-chat', flex: true, box: { direction: 'column', shrink: 0 } },
  { at: '.tk-chat .tk-reply', flex: true, box: () => ({ direction: 'row', alignItems: 'center', justify: 'between', height: rowHigh(),
    padding: [0, 14, 0, 16], border: [0, 0, 1, 0], shrink: 0, minWidth: 0 }),
    look: { border: 'rgba(195,154,88,.16)' },
    text: () => ({ size: SHORT() ? 17 : 21, weight: 500, line: 1.1, color: '#f2e8d3', align: 'start', shadows: OVER_ROOM }) },
  { at: '.tk-chat .heard', text: { color: '#b3a58a' } },
  { at: '.tk-chat .leave', text: { color: '#a89a80' } },
  { at: '.tk-chat .leave', when: leaveLeftOut, box: { display: 'none' } },
  { at: '.tk-chat .focus', when: () => !TOUCH(), paint: selection, box: { border: [0, 0, 1, 3], padding: [0, 14, 0, 13] },
    look: { border: '#d7ad6b' }, text: { color: '#fff4d6' } },
  { at: '.tk-chat .k', text: { face: 'display', weight: 700, size: 14, color: '#a88f66', whole: true } },
  { at: '.tk-chat .focus .k', text: { color: CREAM } },
  { at: '.tk-chat .k', when: TOUCH, box: { display: 'none' } },
  // (two to a row on an upright screen, whose column has the offers over them)
  { at: '.tk-chat', when: stacked, box: { direction: 'row', wrap: true, justify: 'between' } },
  { at: '.tk-chat .tk-reply', when: stacked, box: () => ({ width: '100%', maxWidth: (rail() - 16) / 2 }), text: { size: 20 } },
];

/** The one button that takes what's chosen, or a thing offered alone. */
const TAKE: Sheet = [
  { at: '.tk-take', flex: true, box: { direction: 'row', shrink: 0 }, enters: { time: 0.7, opacity: 0, shift: [0, 18], curve: late(0.4) } },
  { at: '.tk-take.none', box: { display: 'none' } },
  { at: '.tk-take', when: aside, box: () => ({ position: 'absolute', inset: ['auto', margins().right, margins().bottom, 'auto'], width: rail() }) },
  { at: '.tk-take button', flex: true, paint: orderButton, hover: { lit: 1.2 }, box: () => ({ direction: 'column', justify: 'center',
    alignItems: 'center', basis: 0, grow: 1, minWidth: 0, height: orderHigh(), padding: [2, 10], border: 0 }),
    text: () => ({ face: 'display', weight: 700, size: SHORT() ? 17 : 20, line: 1.15, spacing: 0.5, color: '#fff0ca', align: 'center' }) },
  { at: '.tk-take .tx', flex: true, box: { direction: 'column', alignItems: 'center' } },
  { at: '.tk-take .note', text: { face: 'body', weight: 400, size: 15, spacing: 0 } },
];

// Match the caption and vignette in Brother Hollis’s medallion scene (#1433).
// Stack the subtitles above the prompt when the screen is too narrow for both.
const stackCaption = () => innerWidth - 2 * skipMargin() < 320;
const size = (portion: number, least: number) => finger(Math.max(least, Math.min(innerWidth, innerHeight) * portion));
const FILM: Sheet = [
  { at: '#talk.welcoming', box: () => ({
    width: finger(innerWidth), height: finger(innerHeight), justify: 'end',
    padding: [0, 0, finger(safeInsets().bottom + (stackCaption() ? 82 * uiScales.hud : innerHeight * (SHORT() ? 0.02 : 0.04))), 0],
  }), look: { fill: 'rgba(0,0,0,0)' } },
  // Extend only the shade past the frame. Filtering a stretched picture at its bounds
  // samples the empty atlas beside it and lets a strip of the scene show through.
  { at: '.tk-shade', hits: false, box: { position: 'absolute', inset: '-10%' },
    paint: () => ({
      key: 'cutscene shade', size: [32, 144], paint: (c) => {
        const fade = c.createLinearGradient(0, 12, 0, 132);
        fade.addColorStop(0.015, '#000');
        fade.addColorStop(0.045, '#000e');
        fade.addColorStop(0.095, '#0007');
        fade.addColorStop(0.15, '#0001');
        fade.addColorStop(0.19, 'transparent');
        fade.addColorStop(0.65, 'transparent');
        fade.addColorStop(0.71, '#0001');
        fade.addColorStop(0.81, '#0008');
        fade.addColorStop(0.90, '#000e');
        fade.addColorStop(0.975, '#000');
        c.fillStyle = fade;
        c.fillRect(0, 0, 32, 144);
      },
    }) },
  { at: '.tk-caption', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 2 : 6,
    width: finger(stackCaption() ? innerWidth - 2 * Math.max(12, safeInsets().left, safeInsets().right) : innerWidth - 2 * skipMargin()),
    maxWidth: 43 * size(0.027, 15) }), text: { align: 'center' } },
  { at: '.tk-caption strong', text: () => ({ face: 'display', size: size(0.0165, 11), weight: 700,
    line: 1.2, upper: true, color: '#ffd28a', spacing: 1.8, align: 'center' }) },
  { at: '.tk-caption div', text: () => ({ size: size(0.027, 15), line: 1.25, weight: 500,
    color: '#fff2d1', align: 'center' }) },
];

export const TALK: Sheet = [...SCREEN, ...OFFERS, ...QUESTIONS, ...TAKE, ...FILM];
