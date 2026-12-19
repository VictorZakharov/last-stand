// Zoom belongs to the relief. The roster, controls, badges and records keep
// the pointer and wheel whenever they are in front of it.
import { isDown } from '../core/input';
import { G } from '../state';
import { elementAt } from './kit/forward';
import { now } from './kit/motion';
import { onFrame } from './kit/panel';
import { wantCursor } from './kit/press';
import { hideTooltip, moveTooltip, showTooltipAt } from './tooltip';
import { canPanTable, header, mapHeight, orbitTable, panTable, stacked, steerTable, zoomTable } from './warTableMotion';
import { uiScales } from './scale';
import { dataKept, hasKept } from './domCache';

const lens = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">'
  + '<path stroke="#201308" stroke-width="7" stroke-linecap="round" d="M18 18L28 28"/>'
  + '<path stroke="#eaba69" stroke-width="4" stroke-linecap="round" d="M18 18L28 28"/>'
  + '<circle cx="12" cy="12" r="9" fill="#183040" fill-opacity=".48" stroke="#241406" stroke-width="5"/>'
  + '<circle cx="12" cy="12" r="9" fill="none" stroke="#f2ce82" stroke-width="2.5"/>'
  + '<path d="M6 12Q6 6 12 6" stroke="#fff8d9" stroke-width="1.8" fill="none"/></svg>';
const glass = 'url("data:image/svg+xml,' + encodeURIComponent(lens) + '") 12 12, zoom-in';

type At = { clientX: number; clientY: number };
export function bindTableZoom(refresh: () => void): void {
  const card = document.getElementById('vcard')!;
  const open = () => dataKept(card, 'war', true) === 'on' && !hasKept(card, 'hidden', true);
  function onMap(at: At): boolean {
    const hit = elementAt(at.clientX, at.clientY);
    if (!hit || !card.contains(hit) || hit.closest('button, .vc-field, .war-host, #war-board, .vc-actions, #war-modes')) return false;
    const y = at.clientY / uiScales.ui;
    return card.classList.contains('war-inspecting') || (y >= header() && (!stacked() || y < header() + mapHeight()));
  }
  let over: At | null = null, since = 0, showing = false, used = false;
  const fingers = new Map<number, At>();
  let dragging: PointerEvent | null = null;
  let rotating = false;
  // Pair releases on the relief itself. The canvas also receives clicks on every HUD button.
  let press: PointerEvent | null = null, last: PointerEvent | null = null;
  const near = (a: PointerEvent, b: PointerEvent) =>
    Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) <= (b.pointerType === 'touch' ? 18 : 6);
  function release(e: PointerEvent): void {
    const start = press;
    press = null;
    if (!start || !open() || !onMap(e) || !near(start, e) || e.timeStamp - start.timeStamp > 400) {
      last = null;
      return;
    }
    if (last && last.pointerType === e.pointerType && e.timeStamp - last.timeStamp <= 400 && near(last, e)) {
      zoom('toggle', e);
    } else last = e;
  }
  function drag(old: At, at: At): void {
    panTable(at.clientX - old.clientX, at.clientY - old.clientY);
    refresh();
  }
  function leave(): void {
    if (over) wantCursor('');
    over = null;
    if (showing) hideTooltip();
    showing = false;
  }
  function zoom(factor: number | 'toggle', at: At): void {
    press = last = null;
    used = true;
    if (showing) hideTooltip();
    showing = false;
    zoomTable(factor, at.clientX, at.clientY);
    // Wake this sheet for the first frame. The projected banners then follow
    // the moving camera until the lens settles.
    refresh();
  }
  window.addEventListener('wheel', e => {
    if (!open() || !e.deltaY || (!dragging && !onMap(e))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    zoom(Math.exp(-Math.max(-240, Math.min(240, pixels)) / 620), e);
  }, { capture: true, passive: false });
  window.addEventListener('contextmenu', e => {
    if (open() && (dragging || card.contains(elementAt(e.clientX, e.clientY)))) e.preventDefault();
  }, true);
  window.addEventListener('pointerdown', e => {
    if (!e.isTrusted || !open()) return;
    leave();
    const map = onMap(e);
    if (map && e.button === 0 && e.isPrimary && !fingers.size && !dragging) press = e;
    else press = last = null;
    if (!map) return;
    if (e.pointerType === 'touch') fingers.set(e.pointerId, e);
    else if (e.button === 2 || (e.button === 0 && canPanTable())) {
      rotating = e.button === 2;
      dragging = e;
      // A gesture belongs to the map until release, including over the HUD.
      if (e.target instanceof Element) e.target.setPointerCapture(e.pointerId);
      wantCursor('grabbing');
    }
  }, true);
  window.addEventListener('pointermove', e => {
    if (!e.isTrusted || !open()) return;
    if (press?.pointerId === e.pointerId && !near(press, e)) press = last = null;
    if (dragging?.pointerId === e.pointerId && (e.buttons & (rotating ? 2 : 1))) {
      if (rotating) {
        orbitTable(e.clientX - dragging.clientX, e.clientY - dragging.clientY);
        refresh();
      } else drag(dragging, e);
      dragging = e;
      wantCursor('grabbing');
    } else if (e.pointerType === 'touch') {
      const old = fingers.get(e.pointerId);
      if (!old) return;
      fingers.set(e.pointerId, e);
      if (fingers.size === 1 && canPanTable()) drag(old, e);
      if (fingers.size !== 2) return;
      const other = [...fingers.values()].find(p => p !== e)!;
      const gap = (p: At) => Math.max(12, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
      zoom(gap(e) / gap(old), { clientX: (e.clientX + other.clientX) / 2, clientY: (e.clientY + other.clientY) / 2 });
    } else if (onMap(e)) {
      if (!over) since = now();
      over = e;
      wantCursor(glass);
      if (showing) moveTooltip(e);
    } else if (over) {
      // The kit already set the hand here if the pointer reached a button.
      over = null;
      leave();
    }
  }, true);
  for (const type of ['pointercancel', 'pointerup', 'lostpointercapture'] as const) {
    window.addEventListener(type, e => {
      if (!e.isTrusted) return;
      if (press?.pointerId === e.pointerId) {
        if (type === 'pointerup') release(e);
        else press = last = null;
      }
      fingers.delete(e.pointerId);
      if (dragging?.pointerId !== e.pointerId) return;
      dragging = null;
      wantCursor(type === 'pointerup' && open() && onMap(e) ? glass : '');
    }, true);
  }
  const clear = () => {
    press = last = null;
    if (dragging) {
      const { target, pointerId } = dragging;
      if (target instanceof Element && target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
      wantCursor('');
    }
    dragging = null;
    leave();
    fingers.clear();
  };
  window.addEventListener('blur', clear);
  // Lifting a finger sends pointerleave even between the two taps.
  document.documentElement.addEventListener('pointerleave', e => { if (!dragging && e.pointerType !== 'touch') clear(); });
  let lastFrame = 0;
  onFrame(() => {
    if (!open()) {
      if (over || fingers.size || dragging || press || last) clear();
      used = false;
      lastFrame = 0;
      return;
    }
    const time = now(), dt = Math.min(0.05, Math.max(0, time - lastFrame));
    lastFrame = time;
    if (canPanTable() && !G.menuOpen && !isDown('controlleft') && !isDown('controlright')) {
      const dx = Number(isDown('a')) - Number(isDown('d')), dy = Number(isDown('w')) - Number(isDown('s'));
      if (dx || dy) {
        const step = 0.8 * Math.min(innerHeight, innerWidth) * dt / Math.hypot(dx, dy);
        panTable(dx * step, dy * step);
        refresh();
      }
    }
    steerTable(dt);
    if (over && !used && !showing && time - since >= 2) {
      if (!onMap(over)) { leave(); return; }
      showing = true;
      showTooltipAt({ color: '#e6c37b', html: '<div class="tt-card" data-kit-keyed="" style="--c:#e6c37b">'
        + '<div class="tt-type">War Table</div><div class="tt-name">Inspect the map</div>'
        + '<div class="tt-desc">Double-click to zoom in or return to the overview. Scroll up to zoom in or down to zoom out. Right-drag to rotate and tilt. While zoomed in, pan with WASD or the left mouse button.</div></div>' }, over);
    }
  });
}
