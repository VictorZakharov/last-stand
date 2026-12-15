// A single, disposable showroom model. The small cached shop portraits stay front-facing.
import { sceneApart } from '../../../core/renderer';
import { CATALOGUE, type Design } from '../../../data/joinery';
import { Vec3 } from '../../../engine/api/index.ts';
import { disposeGeometries } from '../../../entities/models/rig';
import { showroomPiece } from '../../../world/joinery';
import { drawnNow, shownBox, staged } from '../../guide/portraitDraw';
import { handedOver } from '../../guide/portraits';
import { drawnAt } from '../../kit/press';
import { curioPicture } from '../../curioPictureSheet';
import type { Painted } from '../../kit/sheet';

function build(id: Design) {
  const root = showroomPiece(id);
  root.rotation.x = 0;
  const { scene, camera } = staged({ root, animate() {} }, 0);
  const box = shownBox(root), middle = box.getCenter(new Vec3()), size = box.getSize(new Vec3());
  const frame = { scene, camera, fov: camera.fov, center: false, preview: true };
  // A cylinder around the horizontal footprint keeps the scale constant through a full turn.
  const r = Math.hypot(size.x, size.z) / 2, h = size.y / 2;
  const half = frame.fov * Math.PI / 360;
  function pose(yaw: number, pitch: number) {
    root.rotation.y = yaw;
    root.position.copy(middle).sub(middle.clone().applyQuaternion(root.quaternion));
    const fit = Math.max(r / Math.sin(half) + h * Math.sin(pitch),
      (h * Math.cos(pitch - half) + r * Math.sin(pitch + half)) / Math.sin(half));
    camera.position.set(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(fit * 1.05).add(middle);
    camera.lookAt(middle);
  }
  return { id, root, frame, pose, prepare: handedOver(`curio:${id}`, root),
    yaw: 0, pitch: CATALOGUE[id].rug ? 1.38 : h < r * .58 ? .56 : .28,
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
  if (!shot || !active) return card;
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
  active = image = drag = undefined;
  delete holder().dataset.frame;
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
    holder().dataset.frame = String(++serial);
  }, () => { part.busy = false; });
};

export function stepTurntable(id?: Design) {
  if (active?.id !== id) {
    clear();
    if (id) active = build(id);
  }
  if (!active || active.busy || !active.changed) return;
  if (!active.ready) active.ready = !!active.prepare.next().done;
  if (active.ready && !sceneApart.take) sceneApart.take = render;
}

export function bindTurntable() {
  const target = holder();
  target.addEventListener('pointerdown', e => {
    if (!active || drag || e.button) return;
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
