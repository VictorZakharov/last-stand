// The Waking Stone's seal behind the skill, repeated when the hero earns it. The kit caches the
// painting by size. Draw the runes from the chamber's carvings so both sides of the trial speak the same script.
import { RUNE_SHAPES } from '../../../world/trials/runes';
import { SHORT } from '../../controlsSheet';
import { binding, BRASS_BUTTONS } from '../../coopArt';
import type { Sheet } from '../../kit/sheet';

function seal(_: Element, w: number, h: number) {
  return {
    key: 'trial-seal',
    paint(c: CanvasRenderingContext2D) {
      c.save();
      c.translate(w / 2, h / 2);
      const r = h / 2;
      c.scale(1, h / w);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      glow.addColorStop(0, '#56e4ff9c');
      glow.addColorStop(0.45, '#1782a251');
      glow.addColorStop(1, '#12446100');
      c.fillStyle = glow;
      c.fillRect(-w / 2, -w / 2, w, w);
      c.restore();
      c.save();
      c.translate(w / 2, r);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        const ray = c.createLinearGradient(r, 0, w / 2, 0);
        ray.addColorStop(0, '#ffe0a1');
        ray.addColorStop(1, '#dbab5600');
        c.fillStyle = ray;
        c.fillRect(r, -0.6, w / 2 - r, 1.2);
        for (let i = 0; i < 5; i++) {
          const x = r + (w / 2 - r) * (i + 0.7) / 6;
          const size = Math.min(15, r / 3);
          c.strokeStyle = '#98eaff';
          c.globalAlpha = 1 - i * 0.16;
          c.lineWidth = 1.4;
          c.beginPath();
          for (const stroke of RUNE_SHAPES[i + (side === 1 ? 5 : 0)]) {
            for (const [j, [u, v]] of stroke.entries()) {
              const y = -(v + 1.12) * size;
              if (j === 0) c.moveTo(x + u * size, y);
              else c.lineTo(x + u * size, y);
            }
          }
          c.stroke();
          c.fillRect(x - 1, size * 0.68, 2, 2);
        }
        c.restore();
      }
      // Gold filigree and four points around the skill's own bezel.
      c.strokeStyle = '#d8b56e';
      c.beginPath();
      c.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.beginPath();
        c.arc(0, 0, r * 0.91, 0.18, Math.PI / 2 - 0.18);
        c.stroke();
        c.beginPath();
        c.moveTo(r * 0.78, 0);
        c.lineTo(r * 0.9, -r * 0.075);
        c.lineTo(r, 0);
        c.lineTo(r * 0.9, r * 0.075);
        c.closePath();
        c.fillStyle = '#ffe2a4';
        c.fill();
      }
      c.restore();
    },
  };
}

export const TRIAL_SEAL: Sheet = [
  { ...binding, look: { ...binding.look, fill: ['#14354a', '#090e16'] } },
  ...BRASS_BUTTONS,
  { at: '.tr-vault', flex: true, box: () => ({ alignSelf: 'stretch', alignItems: 'center', justify: 'center',
    height: SHORT() ? 74 : 122 }), paint: seal },
];
