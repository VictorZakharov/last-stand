// A Trial skill earned, drawn by the engine (ui/kit's sheet; #973), rule for rule from `_skillEarned.scss`: the
// modals' frame, gold for a reward as the artifact's card, the skill's painted icon in a gold ring (its glyph in its
// colour where it has no painting), its name, its words, where it went on the bar and what stays his; then how to
// change skills; each step's button a finger's height on touch. The page's `#skill-earned` is `skillEarned.ts`'s
// markup, written and listened to there. Sizes are px of the lobby's scale.
import { SHORT, TOUCH } from '../../controlsSheet';
import { TRIAL_SEAL } from '../trials/trialSeal';
import { drawModal, finger, windowShare } from '../../modalSheet';
import { INK } from '../../kit/theme';
import { artLoaded } from '../../slotFace';
import type { Sheet } from '../../kit/sheet';

/** the icon's side (px), and on a short screen */
const ICON = 92;
const ICON_SHORT = 56;
/** the ring round it (px) */
const RING = 2;

/** The icon's side now. */
const iconSide = (): number => (SHORT() ? ICON_SHORT : ICON);

/** The skill's icon in its ring: its painting fetched (drawn again once it's come), else its glyph in its colour. */
export function paintIcon(element: Element, w: number, h: number) {
  const holder = element as HTMLElement;
  const url = holder.dataset.art ?? '';
  const glyph = holder.dataset.glyph ?? '';
  const colour = holder.dataset.color ?? '#ffc85a';
  const image = url ? artLoaded(url, () => undefined) : null;
  return {
    key: `${url}|${glyph}|${w}x${h}|${!!image}`,
    paint: (c: CanvasRenderingContext2D) => {
      const r = Math.min(w, h) / 2;
      c.save();
      c.beginPath();
      c.arc(w / 2, h / 2, r - RING, 0, Math.PI * 2);
      c.fillStyle = '#120e0c';
      c.fill();
      c.clip();
      if (image) c.drawImage(image, w / 2 - r, h / 2 - r, r * 2, r * 2);
      else if (glyph) {
        c.fillStyle = colour;
        c.font = `${Math.round(r)}px serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(glyph, w / 2, h / 2);
      }
      c.restore();
      c.beginPath();
      c.arc(w / 2, h / 2, r - RING / 2, 0, Math.PI * 2);
      c.lineWidth = RING;
      const gold = c.createLinearGradient(0, 0, 0, h);
      for (const [i, tone] of ['#fff1b0', '#ad6f26', '#ffe498', '#815329', '#ffd885'].entries()) gold.addColorStop(i / 4, tone);
      c.strokeStyle = gold;
      c.stroke();
      c.beginPath();
      c.strokeStyle = '#fff1bd99';
      c.lineWidth = 0.8;
      c.arc(w / 2, h / 2, r - 4, 0, Math.PI * 2);
      c.stroke();
    },
  };
}

const CARD: Sheet = [
  { at: '#skill-earned .se-box', box: () => ({ width: Math.min(520, windowShare(1).w - 24), padding: SHORT() ? [12, 24] : [22, 26] }) },
  ...TRIAL_SEAL,
  { at: '.se-step', flex: true, box: () => ({ direction: 'column', alignItems: 'center', gap: SHORT() ? 4 : 8 }) },
  { at: '.se-kicker', text: { face: 'display', weight: 700, size: 13, line: 1.2, spacing: 2, upper: true,
    color: '#8fe4ff' } },
  { at: '.se-icon', box: () => ({ width: iconSide(), height: iconSide() }), paint: paintIcon },
  { at: '.se-icon i', box: { display: 'none' } },
  { at: '.se-name', text: { face: 'display', weight: 900, size: 24, line: 1.15, color: '#ffe0a3',
    align: 'center' } },
  { at: '.se-stats', text: { weight: 700, size: 13, line: 1.3, color: '#9fe8ff', align: 'center' } },
  { at: '.se-desc', text: { size: 15, line: 1.35, color: INK, align: 'center' } },
  { at: '.se-bar', box: { padding: [5, 10], border: 1 },
    look: { fill: '#382b19', border: '#815f2c', radius: 3 }, text: { size: 14, line: 1.4, color: '#ffe6b0', align: 'center' } },
  { at: ':is(.se-kept, .se-how2)', text: { size: 14, line: 1.35, color: '#aec1ce', align: 'center' } },
  { at: '.se-row', flex: true, box: () => ({ direction: 'row', alignItems: 'center', alignSelf: 'stretch',
    padding: SHORT() ? [5, 12] : [10, 14], gap: 14, border: 1 }),
    look: { fill: '#142b39', border: '#345666', radius: 3 } },
  { at: '.se-number', box: { width: 28, height: 28, border: 1, shrink: 0, justify: 'center' },
    look: { fill: '#0a1822', border: '#ad8951', radius: 14 },
    text: { face: 'display', weight: 700, size: 16, color: '#ffe0a3', align: 'center' } },
  { at: ':is(.se-how, .se-slot, .se-pick)', box: { shrink: 1 }, text: { size: 16, line: 1.3, color: INK, align: 'start' } },
  { at: ':is(.se-next, .se-ok)', box: () => ({ margin: [6, 0, 0, 0], minWidth: 210,
    minHeight: TOUCH() ? finger(44) : undefined }) },
];

/** The card drawn by the engine from now on, the page's own out of sight. */
export function drawSkillEarned(): void {
  drawModal('skill-earned', CARD);
}
