// The Waking Stone's card. Keep the page mirror in _trials.scss at the same sizes.
import { paintIcon } from '../skillEarned/skillEarnedSheet';
import { SHORT, TOUCH } from '../../controlsSheet';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { INK } from '../../kit/theme';
import type { Sheet } from '../../kit/sheet';
import { TRIAL_SEAL } from './trialSeal';

/** A small setting for each reward. Only the current hero wears the four bright points. */
function crest(element: Element, w: number, h: number) {
  const current = element.parentElement!.classList.contains('current');
  return {
    key: 'trial-crest-' + current,
    paint(c: CanvasRenderingContext2D) {
      c.save();
      c.translate(w / 2, h / 2);
      const r = h * 0.41;
      const ink = current ? '#92eeff' : '#b09362';
      if (current) {
        c.save();
        c.scale(1, h / w);
        const light = c.createRadialGradient(0, 0, r * 0.55, 0, 0, w / 2);
        light.addColorStop(0, '#48dfff70');
        light.addColorStop(1, '#48dfff00');
        c.fillStyle = light;
        c.fillRect(-w / 2, -w / 2, w, w);
        c.restore();
      }
      c.strokeStyle = c.fillStyle = ink;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        if (i % 2) c.fillRect(r + 4, -0.5, w * 0.36 - r, 1);
        if (!current && !(i % 2)) continue;
        c.beginPath();
        c.moveTo(r - 2, 0);
        c.lineTo(r + 1, -2.4);
        c.lineTo(r + h * 0.09, 0);
        c.lineTo(r + 1, 2.4);
        c.fill();
      }
      c.restore();
    },
  };
}

const CARD: Sheet = [
  { at: '#trials .tr-box', box: () => ({ width: Math.min(564, windowShare(1).w - 24), alignItems: 'center',
    gap: SHORT() ? 3 : 7, padding: SHORT() ? [9, 18] : [22, 24] }) },
  { at: '.tr-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#8fe4ff' } },
  { at: '.tr-name', text: () => ({ face: 'display', weight: 900, size: SHORT() ? 22 : 25, line: 1.2,
    color: '#ffe0a3', align: 'center' }) },
  { at: '.tr-who', text: { size: 16, line: 1.3, color: INK, align: 'center' } },
  ...TRIAL_SEAL,
  { at: '.tr-art', paint: paintIcon, box: () => SHORT() ? { width: 56, height: 56 } : { width: 92, height: 92 } },
  { at: '.tr-earn', text: { face: 'display', weight: 700, size: 17, line: 1.2, color: '#97f1e4', align: 'center' } },
  { at: '.tr-says', text: { size: 15, line: 1.3, color: '#cfdfeb', align: 'center' } },
  { at: '.tr-record', flex: true, box: () => ({ direction: 'row', alignSelf: 'stretch', alignItems: 'center',
    gap: 12, margin: [SHORT() ? 4 : 12, 0, 0, 0] }),
    text: { size: 13, weight: 700, line: 1.25, upper: true, spacing: 1, color: '#a7dcea' } },
  { at: '.tr-rule', box: { grow: 1, height: 1 }, look: { fill: '#47616c' } },
  { at: '.tr-roster', flex: true, box: { direction: 'row', alignSelf: 'stretch', gap: 6 } },
  { at: '.tr-slot', flex: true, box: () => ({ direction: 'column', alignItems: 'center', gap: SHORT() ? 1 : 3,
    grow: 1, basis: 0, minWidth: 0 }), text: { align: 'center', size: 14, line: 1.2, color: '#cfdfeb' } },
  { at: '.tr-crest', flex: true, paint: crest, box: () => ({ alignSelf: 'stretch', justify: 'center',
    alignItems: 'center', height: SHORT() ? 44 : 68 }) },
  { at: '.tr-icon', paint: paintIcon, box: () => ({ width: SHORT() ? 32 : 50, height: SHORT() ? 32 : 50 }) },
  { at: '.tr-class', text: { face: 'display', size: 16, weight: 700, color: '#ffe0a3' } },
  { at: '.tr-slot.current .tr-class', text: { color: '#9bebff' } },
  { at: '.tr-result', text: { size: 13, color: '#a0b5c5' } },
  { at: '.tr-slot .won', text: { color: '#9fffe8' } },
  { at: '.tr-shut', box: { margin: [2, 0, 0, 0], padding: [6, 10], border: 1 },
    look: { fill: 'rgba(20,40,52,.6)', border: 'rgba(111,216,255,.4)', radius: 3 },
    text: { size: 13, line: 1.35, color: '#cfefff', align: 'center' } },
  { at: '.tr-buttons', flex: true, box: { direction: 'row', gap: 10, justify: 'center', margin: [6, 0, 0, 0],
    shrink: 0 } },
  { at: '.tr-buttons .btn', box: () => ({ minWidth: 140, minHeight: TOUCH() ? finger(44) : undefined }) },
  { at: '.tr-begin', box: { minWidth: 230 }, look: { fill: ['#88602a', '#472d10'] } },
  { at: '.tr-leave', look: { fill: ['#263643', '#111c27'] } },
];

/** The Trials' card drawn by the engine from now on, the page's own out of sight. */
export function drawTrials(): void {
  drawModal('trials', CARD);
}
