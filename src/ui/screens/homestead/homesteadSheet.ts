import { SHORT, TOUCH, mediaQuery } from '../../controlsSheet';
import { finger, windowShare } from '../../modalSheet';
import { HIGHLIGHT, INK } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';
import { bevel, warmEdge } from '../../pauseArt';
import { PARTY_FRAME, place } from '../../coopArt';
import { hearth, sceneLight } from '../../coopScenes';

const LOW = mediaQuery('(max-height: 360px)');

export const HOME_SHEET: Sheet = [
  ...PARTY_FRAME,
  { at: '#homestead .home-box', box: () => ({ width: Math.min(590, windowShare(.94).w), maxHeight: windowShare(.96).h,
    gap: SHORT() ? 4 : 10, padding: SHORT() ? [9, 18] : [18, 24, 20, 24] }) },
  sceneLight,
  { at: '.home-scene', flex: true, paint: hearth, box: () => {
    const width = Math.min(SHORT() ? 288 : 540, windowShare(.94).w - 54);
    return { width, height: width * 104 / 560, alignSelf: 'center', display: LOW() ? 'none' : 'flex' };
  } },
  { at: '#home-title', flex: true, box: { direction: 'row', justify: 'center' } },
  { at: '#home-title svg', picture: () => SHORT() ? [224, 33] : [300, 44] },
  { at: '#home-rows', flex: true, scrolls: true, box: () => ({ direction: 'column', gap: SHORT() ? 3 : 6,
    minHeight: 0, shrink: 1, overflow: 'scroll' }) },
  { at: '.home-row', flex: true, hits: true, paint: place, marks: warmEdge,
    box: () => ({ direction: 'row', alignItems: 'center', minHeight: Math.max(SHORT() ? 44 : 72, TOUCH() ? finger(42) : 0),
      padding: SHORT() ? [3, 10] : [6, 16], gap: SHORT() ? 10 : 14 }),
    enters: { time: .18, opacity: .3, shift: [0, 4] } },
  { at: '.home-row:disabled', look: { opacity: .48 } },
  { at: '.home-key', paint: bevel, box: { width: 30, height: 30, justify: 'center', shrink: 0 },
    look: { fill: '#110b07', radius: 4 }, text: { size: 18, face: 'display', color: HIGHLIGHT, align: 'center' } },
  { at: '.home-who', flex: true, box: { direction: 'column', grow: 1, basis: 0, minWidth: 0, overflow: 'hidden' } },
  { at: '.home-name', text: () => ({ size: SHORT() ? 18 : 21, weight: 700, align: 'start', color: INK, whole: true }) },
  { at: '.home-class', text: () => ({ size: SHORT() ? 13 : 15, color: '#d3b994', align: 'start', whole: true }) },
  { at: '.invited .home-class', text: { color: '#a8e4bf' } },
  { at: '.home-action', paint: bevel, box: () => ({ width: SHORT() ? 80 : 100, height: SHORT() ? 32 : 38,
    shrink: 0, justify: 'center' }), look: { fill: ['#704217', '#281304'], radius: 6 },
    text: { size: 15, face: 'display', weight: 700, color: HIGHLIGHT, align: 'center', whole: true } },
  { at: '.invited .home-action', look: { fill: ['#471e12', '#1c0c07'] }, text: { color: '#ffc5a9' } },
  { at: '#home-help', text: () => ({ size: SHORT() ? 15 : 16, line: 1.25, align: 'center', color: '#ddccb3' }) },
  { at: '.home-close', box: () => ({ minHeight: TOUCH() ? finger(38) : 36, width: 170, alignSelf: 'center',
    padding: [4, 12], justify: 'center' }), text: { size: 16, color: INK, align: 'center' } },
];
