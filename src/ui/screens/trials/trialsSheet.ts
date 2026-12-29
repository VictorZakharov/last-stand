// The Waking Stone's card. The page and engine share panelStyles.ts.
import { paintIcon } from '../skillEarned/skillEarnedSheet';
import { mirrored } from '../../kit/mirrored';
import { drawModal } from '../../modalSheet';
import { trials } from '../../panelStyles';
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
  ...TRIAL_SEAL,
  ...mirrored(trials),
  { at: '.tr-art', paint: paintIcon },
  { at: '.tr-crest', paint: crest },
  { at: '.tr-icon', paint: paintIcon },
];

/** The Trials' card drawn by the engine from now on, the page's own out of sight. */
export function drawTrials(): void {
  drawModal('trials', CARD);
}
