// A single, disposable showroom model. The small cached shop portraits stay front-facing.
import { sceneApart } from '../../../core/renderer';
import type { FurnitureId } from '../../../data/furniture';
import { disposeGeometries } from '../../../entities/models/rig';
import { furnitureKey, furnitureModel, furnitureView } from '../../furnitureView';
import { drawnNow } from '../../guide/portraitDraw';
import { handedOver } from '../../guide/portraits';
import { drawnAt } from '../../kit/press';
import { curioPicture } from '../../curioPictureSheet';
import type { Painted } from '../../kit/sheet';

function build(id: FurnitureId, shelf?: HTMLElement) {
  const root = furnitureModel(id);
  const { scene, camera, pose, pitch } = furnitureView(id, root);
  const frame = { scene, camera, fov: camera.fov, center: false, preview: !shelf };
  return { id, root, frame, pose, prepare: handedOver(`curio:${furnitureKey(id)}`, root),
    yaw: 0, pitch, shelf, elapsed: 0,
    busy: false, changed: true, ready: false, retries: 0 };
}

let active: ReturnType<typeof build> | undefined;
let image: HTMLCanvasElement | undefined;
let serial = 0;
let drag: { pointer: number; x: number; y: number; width: number } | undefined;
const holder = () => document.querySelector<HTMLElement>('#decor-buy .db-pic')!;

export function inspectPicture(element: Element, w: number, h: number): Painted | null {
  const card = curioPicture(element, w, h);
  const shot = image;
  if (!shot || !active || active.shelf) return card;
  return {
    key: 'showroom-' + serial + '-' + w + '-' + h,
    paint(c) {
      const glow = c.createRadialGradient(w / 2, h * .45, 0, w / 2, h * .45, w * .64);
      glow.addColorStop(0, '#493422');
      glow.addColorStop(1, '#100d0b');
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      c.drawImage(shot, 0, 0, w, h);
    },
  };
}

function clear() {
  if (sceneApart.take === render) sceneApart.take = null;
  if (active) disposeGeometries(active.root);
  if (active) delete (active.shelf ?? holder()).dataset.frame;
  active = image = drag = undefined;
}

const render: NonNullable<typeof sceneApart.take> = (w, h, grade) => {
  const part = active;
  if (!part) return;
  part.pose(part.yaw, part.pitch);
  const shot = drawnNow(part.frame, w, h, grade);
  if (!shot) {
    if (++part.retries > 60) part.changed = false;
    return;
  }
  part.busy = true;
  part.changed = false;
  shot.then(canvas => {
    if (part !== active) return;
    image = canvas;
    part.busy = false;
    part.retries = 0;
    (part.shelf ?? holder()).dataset.frame = String(++serial);
  }, () => { part.busy = false; });
};

export function shelfFrame(element: Element) {
  return active?.shelf === element ? image : undefined;
}

// The two screens share one turntable. An idle screen never clears the other's model.
export function stepTurntable(id?: FurnitureId, shelf?: HTMLElement, dt = 0) {
  if (!id && !!active?.shelf !== !!shelf) return;
  if (active?.id !== id || active?.shelf !== shelf) {
    clear();
    if (id) active = build(id, shelf);
  }
  if (active?.shelf && active.ready && active.retries <= 60) {
    active.elapsed += dt;
    if (active.elapsed >= 1 / 24 && !active.busy) {
      active.yaw += active.elapsed * Math.PI / 7;
      active.elapsed = 0;
      active.changed = true;
    }
  }
  if (!active || active.busy || !active.changed) return;
  if (!active.ready) active.ready = !!active.prepare.next().done;
  if (active.ready && !sceneApart.take) sceneApart.take = render;
}

export function bindTurntable() {
  const target = holder();
  target.addEventListener('pointerdown', e => {
    if (!active || active.shelf || drag || e.button) return;
    const rect = drawnAt(target);
    if (!rect?.w) return;
    drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, width: rect.w };
    e.preventDefault();
  }, true);
  window.addEventListener('pointermove', e => {
    if (!e.isTrusted || !active || !drag || e.pointerId !== drag.pointer) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { drag = undefined; return; }
    active.yaw += (e.clientX - drag.x) * Math.PI * 2 / drag.width;
    active.pitch = Math.max(.04, Math.min(1.51, active.pitch + (e.clientY - drag.y) * 2 / drag.width));
    active.changed = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
  }, true);
  const release = (e: PointerEvent) => { if (drag?.pointer === e.pointerId) drag = undefined; };
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);
  window.addEventListener('blur', () => { drag = undefined; });
}
