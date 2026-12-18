// The hall's loading bars. Static impressions of the posed character share a plinth.
// The clips and glints move as the model is built. Progress never paints a new atlas tile.
import { CLASSES } from '../data/classes/index';
import { HERO_CONTOURS } from './heroContours';
import { uiScales } from './scale';
import { alpha, mix } from './kit/theme';
import type { Painted, Sheet } from './kit/sheetRules';

const forms = new Map<string, HTMLElement>();
// The plinth's origin in a tile large enough for all three poses. Two metres project to 512 units.
const W = 304, H = 512, FOOT = 476;

/** The hero's projected head and feet follow the camera through swipes, resizes and focus changes. */
export function placeSilhouette(id: string, share: number, at: { x: number; top: number; bottom: number } | null,
  namesAt: number): void {
  let form = forms.get(id);
  const h = at ? at.bottom - at.top : 0;
  if (!at || h <= 0 || at.x < -h || at.x > innerWidth + h) {
    if (form && !form.classList.contains('hidden')) form.classList.add('hidden');
    return;
  }
  if (!form) {
    form = document.createElement('div');
    form.className = 'hs-form kit-mirror';
    form.dataset.c = id;
    form.setAttribute('aria-hidden', 'true');
    form.innerHTML = '<div class="hs-level"><div class="hs-light"></div>'
      + '<div class="hs-band"><div class="hs-edge"></div></div></div><div class="hs-glints"></div>';
    document.querySelector('#heroes .hs-shade')!.after(form);
    forms.set(id, form);
  }
  if (form.classList.contains('hidden')) form.classList.remove('hidden');
  // Keep the boots on the plinth. On upright screens the name buttons occupy part of it.
  const limit = namesAt > at.top ? namesAt - 2 : innerHeight;
  const top = Math.max(at.top - h * 0.02, Math.min(at.top + h * 0.04, limit - h));
  const sx = at.x.toFixed(1), sy = top.toFixed(1), sh = Math.min(h, limit - top).toFixed(1);
  const sf = (Math.round(share * 200) / 200).toFixed(3);
  if (form.style.getPropertyValue('--x') !== sx) form.style.setProperty('--x', sx);
  if (form.style.getPropertyValue('--y') !== sy) form.style.setProperty('--y', sy);
  if (form.style.getPropertyValue('--h') !== sh) form.style.setProperty('--h', sh);
  if (form.style.getPropertyValue('--fill') !== sf) form.style.setProperty('--fill', sf);
}

function bounds(element: Element) {
  const form = element.closest<HTMLElement>('.hs-form')!;
  const value = (name: string) => Number(form.style.getPropertyValue(name));
  const h = value('--h') / uiScales.ui, width = h * W / H;
  return { width, h, left: value('--x') / uiScales.ui - width / 2,
    top: value('--y') / uiScales.ui, share: value('--fill') };
}

/** Deep blue-black metal, then the same relief lit in the class colour. The value bands
 *  follow the model's own studio lighting. A diagonal reflection picks out the raised edges. */
const COLD = ['#0d1018', '#161a25', '#222935', '#313946', '#454c55'];
const GILT = [0.1, 0.29, 0.56, 0.86, 0.4];
const HOT = ['#160e11', '#291c18', '#442815', '#9e5520', '#fff4c9'];
const paths = new Map<string, Path2D[]>();

function impression(element: Element): Painted {
  const id = element.closest<HTMLElement>('.hs-form')!.dataset.c!;
  const lit = element.classList.contains('hs-light'), edge = element.classList.contains('hs-edge');
  const colour = CLASSES[id].accent;
  // Only a thin horizontal slice of this plain mask ever shows. Save 15/16 of its atlas space.
  const scale = edge ? 0.25 : 1;
  return {
    key: `hall relief ${id} ${lit} ${edge}`, size: [W * scale, H * scale], shared: true,
    paint: c => {
      let layers = paths.get(id);
      if (!layers) {
        layers = HERO_CONTOURS[id].map(d => new Path2D(d));
        paths.set(id, layers);
      }
      const outline = layers[0];
      c.save();
      c.scale(scale, scale);
      c.translate(W / 2, FOOT);
      if (edge) {
        c.fillStyle = '#fff7d6';
        c.fill(outline, 'evenodd');
        c.restore();
        return;
      }
      c.save();
      c.clip(outline, 'evenodd');
      for (const [level, path] of layers.entries()) {
        if (level) {
          // Pick out the upper left of each raised surface, as on an engraved plate.
          c.translate(-0.75, -1.1);
          c.fillStyle = alpha('#fff3cc', lit ? 0.35 : 0.14);
          c.fill(path, 'evenodd');
          c.translate(0.75, 1.1);
        }
        c.fillStyle = lit ? mix(colour, GILT[level], HOT[level]) : COLD[level];
        c.fill(path, 'evenodd');
      }
      c.beginPath();
      for (let y = -FOOT; y < H - FOOT + W; y += 3.5) {
        c.moveTo(-W / 2, y);
        c.lineTo(W / 2, y - W * 0.65);
      }
      c.lineWidth = 1;
      c.strokeStyle = lit ? 'rgba(24,6,3,.20)' : 'rgba(5,4,12,.22)';
      c.stroke();
      const sheen = c.createLinearGradient(-104, -FOOT, 116, 30);
      sheen.addColorStop(0, alpha(colour, lit ? 0.48 : 0.2));
      sheen.addColorStop(0.34, 'rgba(0,0,0,0.18)');
      sheen.addColorStop(0.48, alpha('#ffefc4', lit ? 0.24 : 0.08));
      sheen.addColorStop(0.62, 'rgba(0,0,0,0)');
      sheen.addColorStop(0.79, 'rgba(6,4,10,0.45)');
      sheen.addColorStop(1, alpha(colour, lit ? 0.26 : 0.08));
      c.fillStyle = sheen;
      c.fillRect(-W / 2, -FOOT, W, H);
      c.restore();
      c.lineJoin = 'round';
      c.strokeStyle = alpha(colour, lit ? 0.88 : 0.46);
      c.lineWidth = lit ? 2.1 : 1.8;
      c.stroke(outline);
      c.restore();
    },
  };
}

/** One small strip carried with the front of the fill. Its light spills a little past the
 *  metal. The fine bright edge itself is clipped to the contour, even between the legs. */
function glints(element: Element): Painted {
  const id = element.closest<HTMLElement>('.hs-form')!.dataset.c!;
  const colour = CLASSES[id].accent;
  return {
    key: 'hall light ' + id, size: [W, 104], shared: true,
    paint: c => {
      c.save();
      c.translate(W / 2, 72);
      c.scale(1, 0.16);
      const light = c.createRadialGradient(0, 0, 0, 0, 0, 134);
      light.addColorStop(0, alpha('#fff4c8', 0.55));
      light.addColorStop(0.38, alpha(colour, 0.32));
      light.addColorStop(1, alpha(colour, 0));
      c.fillStyle = light;
      c.fillRect(-134, -134, 268, 268);
      c.restore();
      c.save();
      c.fillStyle = '#fff2ca';
      for (let i = 0; i < 46; i++) {
        const rise = (i * 37 % 47) / 47;
        const x = W / 2 + Math.sin(i * 22.61) * (26 + i * 1.85);
        const y = 72 - rise * rise * 68;
        c.globalAlpha = 0.95 - 0.85 * rise;
        c.beginPath();
        c.arc(x, y, i % 7 ? 1 : 1.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    },
  };
}

/** Gilt hairlines and two tiny lozenges set the percentage off from the banners. One
 *  shared ornament for all percentages, with a wider central gap for the queued choice. */
export function loadingWidth(element: Element): number {
  return element.classList.contains('queued') ? 240 : 156;
}

export function loadingRule(element: Element): Painted {
  const w = loadingWidth(element);
  return {
    key: 'hall progress rule ' + w, size: [w * 2, 68], shared: true,
    paint: c => {
      c.save();
      c.scale(2, 2);
      c.translate(0, 17);
      for (let side = 0; side < 2; side++) {
        const line = c.createLinearGradient(0, 0, 46, 0);
        line.addColorStop(0, 'rgba(192,145,75,0)');
        line.addColorStop(1, '#efcf91');
        c.fillStyle = line;
        c.fillRect(0, -0.5, 40, 1);
        c.beginPath();
        c.moveTo(39, 0);
        c.lineTo(44, -2.6);
        c.lineTo(49, 0);
        c.lineTo(44, 2.6);
        c.closePath();
        c.fill();
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      c.restore();
    },
  };
}

export const HERO_PROGRESS: Sheet = [
  { at: '.hs-form', hits: false, box: el => {
    const { top, left, width, h } = bounds(el);
    return { position: 'absolute', inset: [top, 'auto', 'auto', left], width, height: h };
  }, paint: impression },
  { at: '.hs-level', hits: false, box: el => {
    const { width, h, share } = bounds(el);
    return { position: 'absolute', inset: ['auto', 0, 0, 0], overflow: 'hidden', width, height: h * share };
  } },
  { at: '.hs-light', hits: false, box: el => {
    const { width, h } = bounds(el);
    return { position: 'absolute', inset: ['auto', 0, 0, 0], width, height: h };
  }, paint: impression },
  { at: '.hs-band', hits: false, box: el => {
    const { width, h } = bounds(el);
    return { position: 'absolute', inset: [0, 0, 'auto', 0], overflow: 'hidden', width, height: Math.max(1.6, h * 0.006) };
  } },
  { at: '.hs-edge', hits: false, box: el => {
    const { width, h, share } = bounds(el);
    return { position: 'absolute', inset: [h * (share - 1), 0, 'auto', 0], width, height: h };
  }, paint: impression },
  { at: '.hs-glints', hits: false, box: el => {
    const { width, h, share } = bounds(el);
    return { position: 'absolute', inset: [h * (1 - share - 72 / H), 0, 'auto', 0], width,
      height: share > 0 ? h * 104 / H : 0 };
  }, paint: glints },
];
