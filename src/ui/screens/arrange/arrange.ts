// Owner-only editing. Undo and redo hold immutable drafts. Only Save writes the profile and publishes to guests.
import { wasPressed } from '../../../core/input';
import { furnishing, furnitureIds, type FurnitureId, type Layout, type Placement } from '../../../data/furniture';
import { inOwnHouseRoom, visiting } from '../../../game/home';
import { position, problem } from '../../../game/furniture';
import { roomHere, writeHome } from '../../../game/rooms';
import { closedFrom } from '../../../game/village';
import { furnitureOf, keepFurniture } from '../../../loot/decor';
import { saveSlot } from '../../../loot/saveSlots';
import { G } from '../../../state';
import { dialog } from '../../dialogs';
import { askRoomShot } from '../../roomMinimap';
import { forgetRoomShot, roomShotRevision } from '../../roomShot';
import { screen } from '../../screenKit';
import { drawArrange } from './arrangeSheet';
import { drawPlan, hit, metres } from './plan';

const root = () => document.querySelector<HTMLElement>('#arrange')!;
const canvas = () => root().querySelector<HTMLElement>('.ar-plan')!;
let version = 0;
const button = (name: string) => root().querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const history: Layout[] = [];
let step = 0, slot = 0, revision = -1, snap = true;
let selected: FurnitureId = 'war', ghost: Placement | null = null, warning = '';
let drag: { pointer: number; x: number; z: number; dx: number; dz: number; moving: boolean } | null = null;
const layout = () => history[step];
const here = () => position(layout(), selected);
export const arranging = () => history.length > 0;

function allowed(): boolean {
  const room = roomHere();
  return G.mode === 'menu' && !!room && inOwnHouseRoom(room) && !visiting;
}

export function arrangeHome(): void {
  if (arranging() || !allowed()) return;
  slot = saveSlot();
  selected = 'war';
  G.player.walkTo = null;
  history.push(furnitureOf(G.profile));
  root().classList.remove('hidden');
  show(0);
}

function close(save = false): void {
  if (!arranging()) return;
  if (allowed()) {
    if (save && slot === saveSlot()) keepFurniture(G.profile, layout());
    writeHome();
  }
  history.length = 0;
  drag = ghost = null;
  root().classList.add('hidden');
  closedFrom();
}

function paint(): void {
  revision = roomShotRevision();
  canvas().dataset.version = String(++version);
  const status = root().querySelector<HTMLElement>('[role=status]')!;
  status.toggleAttribute('data-blocked', !!warning);
  status.textContent = warning || (ghost ? 'Release to place' : here().stored ? 'Tap a spot to bring it back'
    : furnishing(selected).name + ' · ' + (here().turn * 45) + '°');
  button('save').disabled = !!warning || !!ghost;
}

function refresh(): void {
  for (const id of furnitureIds) {
    const item = button(id);
    item.setAttribute('aria-pressed', String(id === selected));
    item.toggleAttribute('data-stored', !!position(layout(), id).stored);
    item.textContent = furnishing(id).name + (position(layout(), id).stored ? ' · Stored' : '');
  }
  root().querySelector('strong')!.textContent = furnishing(selected).name;
  button('store').disabled = !furnishing(selected).store || !!here().stored;
  button('rotate').disabled = !!here().stored && !ghost;
  button('undo').disabled = !step && !ghost;
  button('redo').disabled = step === history.length - 1;
  button('snap').textContent = snap ? 'Grid on' : 'Free placement';
  button('snap').setAttribute('aria-pressed', String(snap));
  paint();
}

function select(id: FurnitureId): void {
  selected = id;
  ghost = drag = null;
  warning = '';
  refresh();
}

function show(index: number): void {
  step = index;
  writeHome(layout());
  if (history.length > 1) forgetRoomShot();
  select(selected);
}

function commit(next: Layout): void {
  history.splice(step + 1, Infinity, next);
  show(step + 1);
}

function preview(p: Placement): void {
  ghost = p;
  warning = problem({ ...layout(), [selected]: p });
  button('undo').disabled = false;
  paint();
}

function place(): void {
  if (ghost && !warning) commit({ ...layout(), [selected]: ghost });
}

function rotate(): void {
  if (button('rotate').disabled) return;
  const p = ghost ?? here();
  preview({ ...p, turn: (p.turn + 1) % 8 });
  if (!drag) place();
}

function aim(x: number, z: number): void {
  const round = (v: number) => snap ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100;
  preview({ x: round(x), z: round(z), turn: (ghost ?? here()).turn });
}

function press(e: PointerEvent): void {
  if (drag || e.button !== 0) return;
  const { x, z } = metres(canvas(), e);
  const picked = hit(layout(), x, z);
  // A rug under a table is floor when placing that table. Its own row always selects it.
  const grab = picked && !here().stored && !ghost && (picked === selected || !furnishing(picked).rug);
  if (grab && picked) select(picked);
  const dx = grab ? x - here().x : 0, dz = grab ? z - here().z : 0;
  drag = { pointer: e.pointerId, x, z, dx, dz, moving: !grab };
  if (!grab) aim(x, z);
}

function move(e: PointerEvent): void {
  if (!drag || drag.pointer !== e.pointerId) return;
  const { x, z } = metres(canvas(), e);
  if (!drag.moving && Math.hypot(x - drag.x, z - drag.z) < 0.06) return;
  drag.moving = true;
  aim(x - drag.dx, z - drag.dz);
}

export function arrangeKeys(): void {
  if (wasPressed('escape')) {
    if (ghost) select(selected);
    else close();
  } else if (wasPressed('r')) rotate();
  else if (wasPressed('z')) button('undo').click();
  else if (wasPressed('y')) button('redo').click();
}

dialog({ open: arranging, close: () => close() });
screen({
  init() {
    const list = root().querySelector('nav')!;
    for (const id of furnitureIds) {
      const item = document.createElement('button');
      item.dataset.action = id;
      item.textContent = furnishing(id).name;
      item.onclick = () => select(id);
      list.append(item);
    }
    for (const b of root().querySelectorAll('button')) b.classList.add('btn');
    button('save').classList.add('primary');
    drawArrange((w, h) => ({
      key: 'floor ' + version,
      paint: c => drawPlan(c, w, h, layout() ?? {}, selected, ghost, !!warning, snap),
    }));
    button('cancel').onclick = () => close();
    button('save').onclick = () => close(true);
    button('reset').onclick = () => commit({});
    button('undo').onclick = () => ghost ? select(selected) : show(step - 1);
    button('redo').onclick = () => show(step + 1);
    button('store').onclick = () => commit({ ...layout(), [selected]: { ...here(), stored: true } });
    button('rotate').onclick = rotate;
    button('snap').onclick = () => { snap = !snap; refresh(); };
    canvas().onpointerdown = press;
    canvas().onpointermove = move;
    canvas().onpointerup = e => {
      if (drag?.pointer !== e.pointerId) return;
      move(e);
      drag = null;
      place();
    };
    canvas().onpointercancel = () => { if (arranging()) select(selected); };
    addEventListener('resize', () => { if (arranging()) paint(); });
  },
  frame() {
    if (!arranging()) return;
    if (!allowed() || saveSlot() !== slot) return close();
    askRoomShot('home');
    if (revision !== roomShotRevision()) paint();
  },
});
