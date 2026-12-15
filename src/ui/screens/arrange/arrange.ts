// Undo and redo hold immutable drafts. Only Save writes the profile and publishes to guests.
import { wasPressed } from '../../../core/input';
import { CATALOGUE, designs, FINISHES, TABLETOPS, isDesign, type Finish, type Orders } from '../../../data/joinery';
import { furnishing, furnitureIds, type FurnitureId, type Layout, type Placement } from '../../../data/furniture';
import { inOwnHouseRoom, visiting } from '../../../game/home';
import { fitsLoft, level, position, problem } from '../../../game/furniture';
import { roomHere, writeHome } from '../../../game/rooms';
import { closedFrom } from '../../../game/village';
import { plansOf, rememberPlan, restorePlan, planSlots } from '../../../loot/decor';
import { furnitureOf, keepFurniture, ordersOf } from '../../../loot/decor';
import { saveSlot } from '../../../loot/saveSlots';
import { tradeLocked } from '../../../loot/trade';
import { G } from '../../../state';
import { furnitureNode } from '../../../world/furniture';
import { AHEAD } from '../../../engine/pipelinesAside';
import { dialog } from '../../dialogs';
import { outline } from '../../overlay/outline';
import { forgetRoomShot } from '../../roomShot';
import { screen } from '../../screenKit';
import { markWhileShown } from '../../shownMark';
import { reducedMotion } from '../../kit/motion';
import { shelfCard, stepShelf, stopShelf } from './shelf';
import { showGrid, SNAP } from './grid';
import { deliveries, deliveryTick, showOrders, showShortcut } from './deliveries';
import { drawArrange, pageSize } from './arrangeSheet';
import { carry, crossingFloors, frameHouse, glideHouse, hit, metres, stageHouse, upstairs } from './plan';

const root = () => document.querySelector<HTMLElement>('#arrange')!;
const button = (name: string) => root().querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const more = () => root().querySelector('aside')!;
const history: Layout[] = [];
const finishes = () => root().querySelector('.ar-finishes')!;
const plans = () => root().querySelector<HTMLElement>('.ar-plans')!;
const title = () => plans().querySelector('input')!;
let chosen = 0;
let confirming = '';
const actions = () => root().querySelector('.ar-actions')!;
const keys = Object.keys(FINISHES) as Finish[];
let orders: Orders = {};
let inRoom = false;
let page = 0;
let leaveView: () => void;
let angle = 0, orbit: { pointer: number; x: number; start: number } | null = null;
let step = 0, slot = 0, snap = true;
let selected: FurnitureId | null = null, ghost: Placement | null = null, warning = '';
let drag: { pointer: number; x: number; y: number; height: number; dx: number; dz: number; moved: boolean } | null = null;
let held: ReturnType<typeof carry> | null = null;
let hover: FurnitureId | null = null, pointer: PointerEvent | null = null;
let spin: { from: number; to: number; turn: number; t: number } | null = null;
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
  orders = ordersOf(G.profile);
  deliveries(orders);
  showSection('furniture');
  angle = 0;
  leaveView = stageHouse();
  root().classList.remove('hidden');
  show(0, null);
}

function release(): void {
  spin = pointer = hover = null;
  held?.release();
  orbit = null;
  held = drag = ghost = null;
  warning = '';
}

function close(save = false): void {
  if (!arranging()) return;
  release();
  outline(null);
  showGrid(false);
  stopShelf();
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
  const message = warning || (placing() && !drag ? 'Tap to place ' + name + ' ' + where : '');
  if (status.textContent !== message) status.textContent = message;
  status.classList.toggle('hidden', !status.textContent);
  const turn = button('rotate');
  const degrees = selected ? (ghost ?? here()).turn * 45 + '°' : '';
  const angleLabel = turn.querySelector('.ar-angle')!;
  if (angleLabel.textContent !== degrees) angleLabel.textContent = degrees;
  button('save').disabled = !!ghost || !!placing();
  button('record').disabled = button('save').disabled;
  turn.disabled = !selected || (!!placing() && !ghost);
  turn.classList.toggle('hidden', turn.disabled);
  button('undo').disabled = !step && !ghost && !placing();
  button('undo').classList.toggle('hidden', button('undo').disabled);
}

function switchFloor(up: boolean): void {
  if (upstairs() === up || drag || orbit) return;
  const transfer = canTransfer();
  G.arena.rooms.home.arranging = up ? 'loft' : 'ground';
  angle = 0;
  frameHouse(angle, true);
  AHEAD.propsRev++;
  select(transfer ? selected : null);
}

const beds: FurnitureId[] = ['bed', ...designs.filter(id => id.endsWith('Bed'))];
const swaps = (id: FurnitureId) => selected && !placing() && beds.includes(selected) && beds.includes(id);

function refresh(): void {
  const transfer = canTransfer() && !placing();
  button('rotate').querySelector('.ar-name')!.textContent = selected ? furnishing(selected).name : '';
  button('ground').textContent = upstairs() && transfer ? 'Move down' : 'Ground';
  button('loft').textContent = !upstairs() && transfer ? 'Move up' : 'Loft';
  button('ground').setAttribute('aria-pressed', String(!upstairs()));
  button('loft').setAttribute('aria-pressed', String(upstairs()));
  let stored = 0, placed = 0;
  const visible: FurnitureId[] = [];
  const opened = !more().classList.contains('hidden');
  for (const id of furnitureIds) {
    const owned = !isDesign(id) || orders[id] === 0;
    const p = position(layout(), id);
    const available = owned && !!p.stored && !tradeLocked.has('furniture:' + id) && (!upstairs() || fitsLoft(id));
    const standing = owned && !p.stored && !!p.loft === upstairs();
    if (available) stored++;
    if (standing) placed++;
    if (inRoom ? standing : available) visible.push(id);
  }
  const size = pageSize(), pages = Math.ceil(visible.length / size);
  page = Math.max(0, Math.min(page, pages - 1));
  const shown = visible.slice(page * size, (page + 1) * size);
  for (const id of furnitureIds) {
    const item = button(id), show = shown.includes(id);
    item.classList.toggle('hidden', !show);
    if (show && opened) shelfCard(item, id, inRoom, !!swaps(id));
  }
  root().querySelector('.ar-pages')!.classList.toggle('hidden', pages <= 1);
  root().querySelector('.ar-count')!.textContent = (page + 1) + '   /   ' + pages;
  button('previous').disabled = page === 0;
  button('next').disabled = page + 1 >= pages;
  button('stored').textContent = 'Storage  ·  ' + stored;
  button('placed').textContent = 'In room  ·  ' + placed;
  button('stored').setAttribute('aria-pressed', String(!inRoom));
  button('placed').setAttribute('aria-pressed', String(inRoom));
  root().querySelector('.ar-empty')!.classList.toggle('hidden', !!(inRoom ? placed : stored));
  button('store').classList.toggle('hidden', !selected || !furnishing(selected).store || !!placing());
  for (const key of keys) {
    const label = key[0].toUpperCase() + key.slice(1);
    button(key).textContent = label + ' · ' + FINISHES[key][layout().palette?.[key] ?? 0];
  }
  const table = selected && isDesign(selected) && CATALOGUE[selected].top && !placing();
  button('top').classList.toggle('hidden', !table);
  root().querySelector('.ar-context')!.classList.toggle('hidden', !table && button('store').classList.contains('hidden'));
  if (table) button('top').textContent = 'Top · ' + TABLETOPS[here().top ?? 0];
  button('redo').disabled = step === history.length - 1;
  button('snap').textContent = snap ? 'Grid on' : 'Grid off';
  root().querySelector('.ar-grid-state')!.textContent = button('snap').textContent;
  button('snap').setAttribute('aria-pressed', String(snap));
  showGrid(snap, upstairs());
  paint();
}

function pickPlan(i: number): void {
  chosen = i;
  confirming = '';
  const all = plansOf(G.profile);
  const list = plans().querySelector('.ar-list')!;
  list.replaceChildren(...planSlots.map(n => {
    const b = document.createElement('button');
    b.className = 'btn';
    const plan = all[n];
    b.textContent = (n + 1) + '   ·   ' + (plan?.name || 'Empty slot');
    b.setAttribute('aria-pressed', String(n === i));
    b.onclick = () => pickPlan(n);
    return b;
  }));
  title().value = all[i]?.name ?? '';
  title().placeholder = 'Layout ' + (i + 1);
  button('load').disabled = !all[i];
  plans().querySelector('.ar-note')!.textContent = all[i] ? 'Save slot replaces the saved layout.' : 'Name this room and save a copy.';
}

function planAction(action: 'load' | 'record'): void {
  if (!allowed() || slot !== saveSlot() || !arranging()) return;
  const note = plans().querySelector('.ar-note')!;
  if (confirming !== action && plansOf(G.profile)[chosen]) {
    confirming = action;
    note.textContent = action === 'load' ? 'Load again to replace the current home and close.' : 'Press Save slot again to overwrite.';
    return;
  }
  confirming = '';
  if (action === 'load') {
    const error = restorePlan(G.profile, chosen);
    if (error) note.textContent = error;
    else close();
  } else if (rememberPlan(G.profile, chosen, title().value, layout())) {
    pickPlan(chosen);
    note.textContent = 'Saved to slot ' + (chosen + 1) + '.';
  } else note.textContent = 'Finish placing furniture first.';
}

function showOptions(on: boolean): void {
  button('options').setAttribute('aria-expanded', String(on));
  root().querySelector('.ar-options')!.classList.toggle('hidden', !on);
}

function panel(on: boolean): void {
  more().classList.toggle('hidden', !on);
  if (!on && button('deliveries').getAttribute('aria-expanded') === 'true') showSection('furniture');
  showShortcut(!on);
  button('more').setAttribute('aria-expanded', String(on));
}

function openShelf(section: 'furniture' | 'deliveries'): void {
  panel(true);
  inRoom = false;
  page = 0;
  showSection(section);
  refresh();
}

function showSection(section: 'furniture' | 'deliveries' | 'finishes' | 'plans'): void {
  const on = section === 'finishes';
  showOptions(false);
  showOrders(section === 'deliveries');
  const naming = section === 'plans';
  plans().classList.toggle('hidden', !naming);
  button('plans').textContent = naming ? 'Furniture' : 'Layouts';
  if (naming) pickPlan(chosen);
  finishes().classList.toggle('hidden', !on);
  actions().classList.toggle('hidden', section !== 'furniture');
  root().querySelector('.ar-heading')!.textContent = naming ? 'Layouts' : on ? 'Finishes' : 'Furniture';
  button('finish').textContent = on ? 'Furniture' : 'Finishes';
}

function select(id: FurnitureId | null): void {
  if (held) held.move(here());
  release();
  selected = id;
  panel(false);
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
  held.move(spin ? { ...p, turn: spin.turn } : p);
  ghost = p;
  warning = problem({ ...layout(), [selected]: p });
  paint();
}

function place(): void {
  if (!selected || !ghost) return;
  if (!warning) {
    const finish = spin;
    commit({ ...layout(), [selected]: ghost });
    spin = finish;
    if (spin) turnFrame(0);
  }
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
  const from = spin?.turn ?? p.turn;
  const to = (spin?.to ?? p.turn) + by;
  spin = reducedMotion() ? null : { from, to, turn: from, t: 0 };
  preview({ ...p, turn: (p.turn + by + 8) % 8 });
  if (!drag && !placing()) place();
}

// Keep turns integral in the draft. Only the carried model and its curio interpolate.
function turnFrame(dt: number) {
  if (!spin || !selected) return;
  const p = ghost ?? here();
  held ??= carry(selected, here());
  const t = spin.t = Math.min(1, spin.t + dt / .19);
  spin.turn = spin.from + (spin.to - spin.from) * t * t * (3 - 2 * t);
  held.move(t === 1 ? p : { ...p, turn: spin.turn });
  if (t < 1) return;
  spin = null;
  if (!ghost) { held.release(); held = null; }
}

function aim(x: number, z: number): void {
  const round = (v: number) => snap ? Math.round(v / SNAP) * SNAP : Math.round(v * 100) / 100;
  const p = { top: here().top, x: round(x), z: round(z), loft: upstairs(), turn: (ghost ?? here()).turn };
  if (selected === 'chess' && !p.turn) {
    const nook = furnishing('chess');
    if (Math.hypot(x - nook.x, z - nook.z) < .32) { p.x = nook.x; p.z = nook.z; }
  }
  if (ghost && ghost.x === p.x && ghost.z === p.z) return;
  preview(p);
}

function press(e: PointerEvent): void {
  if (crossingFloors()) return;
  if (orbit || drag || e.button !== 0 || e.target !== root()) return;
  panel(false);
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
  if (crossingFloors()) return;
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
  if (!drag) {
    pointer = e.pointerType === 'mouse' && e.target === root() ? e : null;
    if (!pointer) hover = null;
    return;
  }
  if (drag.pointer !== e.pointerId) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return;
  drag.moved = true;
  const { x, z } = metres(e, drag.height);
  aim(x - drag.dx, z - drag.dz);
}

export function arrangeKeys(): void {
  glideHouse(G.dt);
  if (document.activeElement === title()) return;
  if (wasPressed('escape')) {
    if (drag || placing()) select(null);
    else if (!more().classList.contains('hidden')) panel(false);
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
      item.className = 'ar-piece';
      item.onclick = () => {
        if (inRoom || !selected || !swaps(id)) return select(id);
        const at = here();
        commit({ ...layout(), [selected]: { ...at, stored: true }, [id]: { ...at, stored: false } }, id);
      };
      stored.append(item);
    }
    for (const b of root().querySelectorAll('aside button:not(.ar-piece)')) b.classList.add('btn');
    markWhileShown(root(), 'arranging', document.getElementById('hud')!);
    drawArrange();
    button('ground').onclick = () => switchFloor(false);
    button('loft').onclick = () => switchFloor(true);
    button('cancel').onclick = () => close();
    button('save').onclick = () => close(true);
    button('more').onclick = () => more().classList.contains('hidden') ? openShelf('furniture') : panel(false);
    button('shipment').onclick = () => openShelf('deliveries');
    button('deliveries').onclick = () => {
      showSection(button('deliveries').getAttribute('aria-expanded') === 'true' ? 'furniture' : 'deliveries');
    };
    button('options').onclick = () => showOptions(button('options').getAttribute('aria-expanded') !== 'true');
    for (const tab of ['stored', 'placed']) button(tab).onclick = () => {
      inRoom = tab === 'placed';
      page = 0;
      refresh();
    };
    button('previous').onclick = () => { page--; refresh(); };
    button('next').onclick = () => { page++; refresh(); };
    button('finish').onclick = () => showSection(finishes().classList.contains('hidden') ? 'finishes' : 'furniture');
    button('plans').onclick = () => showSection(plans().classList.contains('hidden') ? 'plans' : 'furniture');
    button('record').onclick = () => planAction('record');
    button('load').onclick = () => planAction('load');
    title().oninput = () => { confirming = ''; };
    title().onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') title().blur(); };
    for (const key of keys) button(key).onclick = () => {
      if (drag || placing()) return;
      const palette = { ...layout().palette };
      palette[key] = ((palette[key] ?? 0) + 1) % FINISHES[key].length;
      commit({ ...layout(), palette });
      panel(true);
    };
    button('top').onclick = () => {
      if (!selected || placing()) return;
      const top = ((here().top ?? 0) + 1) % TABLETOPS.length;
      commit({ ...layout(), [selected]: { ...here(), top } });
      panel(true);
    };
    button('reset').onclick = () => commit({}, null);
    button('undo').onclick = () => ghost || placing() ? select(null) : show(step - 1, null);
    button('redo').onclick = () => show(step + 1, null);
    button('store').onclick = () => commit({ ...layout(), [selected!]: { ...here(), stored: true } }, null);
    button('rotate').onclick = () => rotate();
    button('snap').onclick = () => { snap = !snap; refresh(); };
    const floor = root();
    floor.onpointerdown = press;
    floor.onpointermove = move;
    floor.onpointerleave = () => { pointer = hover = null; };
    floor.onpointerup = e => {
      if (orbit?.pointer === e.pointerId) { move(e); orbit = null; return; }
      if (drag?.pointer !== e.pointerId) return;
      move(e);
      drag = null;
      place();
    };
    floor.onpointercancel = () => { if (arranging()) select(null); };
    addEventListener('blur', () => { stopShelf(); pointer = hover = null; if (drag || orbit) select(null); });
    addEventListener('resize', () => { if (arranging()) { frameHouse(angle); refresh(); } });
    let nextWheel = 0;
    addEventListener('wheel', e => {
      if (!arranging() || !e.deltaY || e.ctrlKey) return;
      if (!more().classList.contains('hidden')) {
        if (actions().classList.contains('hidden') || e.timeStamp < nextWheel) return;
        page += Math.sign(e.deltaY);
        nextWheel = e.timeStamp + 210;
        refresh();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      rotate(Math.sign(e.deltaY));
    }, { capture: true, passive: false });
  },
  frame() {
    if (!arranging()) return;
    if (!allowed() || saveSlot() !== slot) return close();
    turnFrame(G.dt);
    stepShelf(G.dt);
    deliveryTick();
    if (drag || orbit || placing() || crossingFloors() || !more().classList.contains('hidden')) {
      pointer = hover = null;
    } else if (pointer) {
      hover = hit(pointer)?.id ?? null;
      pointer = null;
    }
    const id = hover ?? (ghost || !placing() ? selected : null);
    const colour = ghost ? warning ? 0xff3030 : 0x44ff88 : hover && hover !== selected ? 0xffecaa : 0xffce62;
    outline(id ? furnitureNode(id) : null, colour);
  },
});
