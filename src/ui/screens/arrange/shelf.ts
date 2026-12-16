// Use the same portraits and fixed gear prices as Odo's order book.
import { furnishing, type FurnitureId } from '../../../data/furniture';
import { CATALOGUE, isDesign } from '../../../data/joinery';
import { rarityOf } from '../../../loot/items';
import { picture } from '../../curioPicture';
import { furnitureKey } from '../../furnitureView';
import { reducedMotion } from '../../kit/motion';
import { shelfFrame, stepTurntable } from '../decor/turntable';
import { curioPicture } from '../../curioPictureSheet';
import type { Painted } from '../../kit/sheet';

export function shelfCard(button: HTMLButtonElement, id: FurnitureId, placed: boolean, swap: boolean) {
  const bought = isDesign(id);
  const action = placed ? 'Select' : swap ? 'Swap for' : bought ? 'Place' : 'Restore';
  if (button.dataset.verb === action) return;
  button.dataset.verb = action;
  const name = furnishing(id).name;
  button.setAttribute('aria-label', action + ' ' + name);
  button.innerHTML = '<span class="ar-art"></span><span class="ar-title"></span><span class="ar-cost"></span>';
  button.querySelector('.ar-title')!.textContent = (swap && !placed ? 'Swap for ' : '') + name;
  const cost = button.querySelector<HTMLElement>('.ar-cost')!;
  if (bought) {
    const [count, tier] = CATALOGUE[id].cost;
    cost.textContent = 'Cost  ·  ' + count + ' ' + tier + (count === 1 ? ' item' : ' items');
    cost.style.color = tier === 'epic' ? '#80c8ff' : rarityOf(tier).color;
  } else cost.textContent = 'Homestead';
  picture(button.querySelector<HTMLElement>('.ar-art')!, furnitureKey(id));
  button.onpointerenter = () => { target = { button, id, time: 0 }; };
  button.onpointerleave = () => { if (target?.button === button) stopShelf(); };
  button.onpointercancel = button.onpointerleave;
}

let target: { button: HTMLElement; id: FurnitureId; time: number } | undefined;
export function stopShelf() {
  if (target) stepTurntable(undefined, target.button);
  target = undefined;
}

export function stepShelf(dt: number) {
  if (!target) return;
  const { button, id } = target;
  if (reducedMotion() || button.closest('.hidden')) return stopShelf();
  // Don't build a model when the cursor only passes across the card.
  target.time += dt;
  const art = button.querySelector<HTMLElement>('.ar-art')!;
  if (target.time >= .24 && art.querySelector('img')?.naturalWidth) stepTurntable(id, art, dt);
}

// Give the model a broad pool of warm light without stretching a square portrait.
export function shelfArt(el: Element, w: number, h: number): Painted | null {
  const image = el.querySelector('img');
  if (!image?.naturalWidth) return curioPicture(el, w, h);
  const native = image.dataset.curio?.startsWith('home-');
  const frame = shelfFrame(el) ?? image;
  return {
    key: 'shelf ' + image.src + w + 'x' + h + '-' + el.getAttribute('data-frame'),
    paint(c) {
      const wash = c.createRadialGradient(w / 2, h * .66, 0, w / 2, h * .58, w * .6);
      wash.addColorStop(0, '#704729');
      wash.addColorStop(.64, '#322419');
      wash.addColorStop(1, '#1d1713');
      c.fillStyle = wash;
      c.fillRect(0, 0, w, h);
      // Inlaid corners and a narrow gilt ledge over the caption.
      c.save();
      c.strokeStyle = '#b0854d99';
      c.lineWidth = 1;
      for (const s of [1, -1]) {
        c.save();
        c.translate(s === 1 ? 0 : w, 0);
        c.scale(s, 1);
        c.stroke(new Path2D('M5 24V12L12 5H32M5 9V5H9M8 19V14L14 8H19'));
        c.restore();
      }
      const gilt = c.createLinearGradient(0, 0, w, 0);
      gilt.addColorStop(0, '#75553500');
      gilt.addColorStop(.5, '#cda05f');
      gilt.addColorStop(1, '#75553500');
      c.fillStyle = gilt;
      c.fillRect(0, h - 1, w, 1);
      c.restore();
      const size = Math.min(w, h);
      c.drawImage(frame, (w - size) / 2, 0, size, size);
      if (native) {
        c.save();
        // Recover solid wood in the two-backdrop matte before adding the bounce.
        c.drawImage(frame, (w - size) / 2, 0, size, size);
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = .66;
        c.drawImage(frame, (w - size) / 2, 0, size, size);
        c.restore();
      }
    },
  };
}
