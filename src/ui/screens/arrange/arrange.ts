// Undo and redo hold immutable drafts. Only Save writes the profile and publishes to guests.
import { wasPressed } from '../../../core/input';
import { furnishing, furnitureIds, type FurnitureId, type Layout, type Placement } from '../../../data/furniture';
import { inOwnHouseRoom, visiting } from '../../../game/home';
import { fitsLoft, level, position, problem } from '../../../game/furniture';
import { roomHere, writeHome } from '../../../game/rooms';
import { closedFrom } from '../../../game/village';
import { furnitureOf, keepFurniture } from '../../../loot/decor';
import { saveSlot } from '../../../loot/saveSlots';
import { G } from '../../../state';
import { furnitureNode } from '../../../world/furniture';
import { AHEAD } from '../../../engine/pipelinesAside';
import { dialog } from '../../dialogs';
import { TOUCH } from '../../controlsSheet';
import { outline } from '../../overlay/outline';
import { forgetRoomShot } from '../../roomShot';
import { screen } from '../../screenKit';
import { drawArrange } from './arrangeSheet';
import { carry, frameHouse, hit, metres, stageHouse, upstairs } from './plan';

const root = () => document.querySelector<HTMLElement>('#arrange')!;
const button = (name: string) => root().querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const more = () => root().querySelector('aside')!;
const history: Layout[] = [];
let leaveView: () => void;
let angle = 0, orbit: { pointer: number; x: number; start: number } | null = null;
let step = 0, slot = 0, snap = true;
let selected: FurnitureId | null = null, ghost: Placement | null = null, warning = '';
let drag: { pointer: number; x: number; y: number; height: number; dx: number; dz: number; moved: boolean } | null = null;
let held: ReturnType<typeof carry> | null = null;
const layout = () => history[step];
const here = () => position(layout(), selected!);
const crossing = () => !!selected && !here().stored && !!here().loft !== upstairs();
const placing = () => !!selected && (here().stored || crossing());
const canTransfer = () => selected && !crossing() && fitsLoft(selected);
export const arranging = () => history.length > 0;

function allowed(): boolean {
  const room = roomHere();
  return G.mode === 'menu' && !!room && inOwnHouseRoom(room) && !visiting;
}

export function arrangeHome(): void {
  if (arranging() || !allowed()) return;
  slot = saveSlot();
  G.player.walkTo = null;
  history.push(furnitureOf(G.profile));
  angle = 0;
  leaveView = stageHouse();
  root().classList.remove('hidden');
  show(0, null);
}

function release(): void {
  held?.release();
  orbit = null;
  held = drag = ghost = null;
  warning = '';
}

function close(save = false): void {
  if (!arranging()) return;
  release();
  outline(null);
  leaveView();
  if (allowed()) {
    if (save && slot === saveSlot()) keepFurniture(G.profile, layout());
    writeHome();
    forgetRoomShot();
  }
  history.length = 0;
  root().classList.add('hidden');
  closedFrom();
}

function paint(): void {
  const status = root().querySelector<HTMLElement>('[role=status]')!;
  status.toggleAttribute('data-blocked', !!warning);
  const name = selected ? furnishing(selected).name : '';
  const where = upstairs() ? 'in the loft' : 'downstairs';
  status.textContent = warning || (placing() && !drag ? 'Tap to place ' + name + ' ' + where : selected
    ? name + ' · ' + ((ghost ?? here()).turn * 45) + '°' + (TOUCH() ? '' : ' · Scroll to rotate')
    : 'Drag furniture · Drag the floor to turn the view');
  button('save').disabled = !!ghost || !!placing();
  button('rotate').disabled = !selected || (!!placing() && !ghost);
  button('undo').disabled = !step && !ghost && !placing();
}

function switchFloor(up: boolean): void {
  if (upstairs() === up || drag) return;
  const transfer = canTransfer();
  G.arena.rooms.home.arranging = up ? 'loft' : 'ground';
  angle = 0;
  frameHouse(angle);
  AHEAD.propsRev++;
  select(transfer ? selected : null);
}

function refresh(): void {
  const transfer = canTransfer() && !placing();
  button('ground').textContent = upstairs() && transfer ? 'Move down' : 'Ground';
  button('loft').textContent = !upstairs() && transfer ? 'Move up' : 'Loft';
  button('ground').setAttribute('aria-pressed', String(!upstairs()));
  button('loft').setAttribute('aria-pressed', String(upstairs()));
  for (const id of furnitureIds) {
    button(id).classList.toggle('hidden', !position(layout(), id).stored || (upstairs() && !fitsLoft(id)));
  }
  button('store').classList.toggle('hidden', !selected || !furnishing(selected).store || !!placing());
  button('redo').disabled = step === history.length - 1;
  button('snap').textContent = snap ? 'Grid on' : 'Grid off';
  button('snap').setAttribute('aria-pressed', String(snap));
  paint();
}

function select(id: FurnitureId | null): void {
  if (held) held.move(here());
  release();
  selected = id;
  more().classList.add('hidden');
  refresh();
}

function show(index: number, id = selected): void {
  release();
  step = index;
  writeHome(layout());
  select(id);
}

function commit(next: Layout, id = selected): void {
  history.splice(step + 1, Infinity, next);
  show(step + 1, id);
}

function preview(p: Placement): void {
  if (!selected) return;
  held ??= carry(selected, here());
  held.move(p);
  ghost = p;
  warning = problem({ ...layout(), [selected]: p });
  paint();
}

function place(): void {
  if (!selected || !ghost) return;
  if (!warning) commit({ ...layout(), [selected]: ghost });
  else {
    const why = warning;
    select(selected);
    warning = why;
    paint();
  }
}

function rotate(by = 1): void {
  if (!selected || button('rotate').disabled) return;
  const p = ghost ?? here();
  preview({ ...p, turn: (p.turn + by + 8) % 8 });
  if (!drag && !placing()) place();
}

function aim(x: number, z: number): void {
  const round = (v: number) => snap ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100;
  const p = { x: round(x), z: round(z), loft: upstairs(), turn: (ghost ?? here()).turn };
  if (ghost && ghost.x === p.x && ghost.z === p.z) return;
  preview(p);
}

function press(e: PointerEvent): void {
  if (orbit || drag || e.button !== 0 || e.target !== root()) return;
  more().classList.add('hidden');
  if (placing()) {
    const height = level({ loft: upstairs() });
    const { x, z } = metres(e, height);
    drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, height, dx: 0, dz: 0, moved: true };
    aim(x, z);
    return;
  }
  const picked = hit(e);
  select(picked?.id ?? null);
  if (!picked) {
    orbit = { pointer: e.pointerId, x: e.clientX, start: angle };
    return;
  }
  const { x, y, z } = picked.point;
  drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, height: y, dx: x - here().x, dz: z - here().z, moved: false };
}

function move(e: PointerEvent): void {
  if (orbit?.pointer === e.pointerId) {
    angle = orbit.start - (e.clientX - orbit.x) * Math.PI / innerWidth;
    frameHouse(angle);
    return;
  }
  if (!drag && placing() && e.pointerType === 'mouse' && e.target === root() && more().classList.contains('hidden')) {
    const { x, z } = metres(e, level({ loft: upstairs() }));
    aim(x, z);
    return;
  }
  if (!drag || drag.pointer !== e.pointerId) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return;
  drag.moved = true;
  const { x, z } = metres(e, drag.height);
  aim(x - drag.dx, z - drag.dz);
}

export function arrangeKeys(): void {
  if (wasPressed('escape')) {
    if (drag || placing()) select(null);
    else if (!more().classList.contains('hidden')) more().classList.add('hidden');
    else close();
  } else if (wasPressed('r')) rotate();
  else if (wasPressed('z')) button('undo').click();
  else if (wasPressed('y')) button('redo').click();
}

dialog({ open: arranging, close: () => close() });
screen({
  init() {
    const stored = root().querySelector('.ar-stored')!;
    for (const id of furnitureIds) {
      const item = document.createElement('button');
      item.dataset.action = id;
      item.textContent = 'Restore ' + furnishing(id).name;
      item.onclick = () => select(id);
      stored.append(item);
    }
    for (const b of root().querySelectorAll('button')) b.classList.add('btn');
    drawArrange();
    button('ground').onclick = () => switchFloor(false);
    button('loft').onclick = () => switchFloor(true);
    button('cancel').onclick = () => close();
    button('save').onclick = () => close(true);
    button('more').onclick = () => more().classList.toggle('hidden');
    button('reset').onclick = () => commit({}, null);
    button('undo').onclick = () => ghost || placing() ? select(null) : show(step - 1, null);
    button('redo').onclick = () => show(step + 1, null);
    button('store').onclick = () => commit({ ...layout(), [selected!]: { ...here(), stored: true } }, null);
    button('rotate').onclick = () => rotate();
    button('snap').onclick = () => { snap = !snap; refresh(); };
    const floor = root();
    floor.onpointerdown = press;
    floor.onpointermove = move;
    floor.onpointerup = e => {
      if (orbit?.pointer === e.pointerId) { move(e); orbit = null; return; }
      if (drag?.pointer !== e.pointerId) return;
      move(e);
      drag = null;
      place();
    };
    floor.onpointercancel = () => { if (arranging()) select(null); };
    addEventListener('blur', () => { if (drag || orbit) select(null); });
    addEventListener('resize', () => { if (arranging()) frameHouse(angle); });
    addEventListener('wheel', e => {
      if (!arranging() || !e.deltaY || e.ctrlKey || !more().classList.contains('hidden')) return;
      e.preventDefault();
      e.stopPropagation();
      rotate(Math.sign(e.deltaY));
    }, { capture: true, passive: false });
  },
  frame() {
    if (!arranging()) return;
    if (!allowed() || saveSlot() !== slot) return close();
    outline(selected && (ghost || !placing()) ? furnitureNode(selected) : null,
      warning && ghost ? 0xff3030 : ghost ? 0x44ff88 : 0xffce62);
  },
});
