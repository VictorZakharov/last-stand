// Undo and redo hold immutable drafts. Only Save writes the profile and publishes to guests.
import { wasPressed } from '../../../core/input';
import { CATALOGUE, FINISHES, TABLETOPS, isDesign, type Finish, type Orders } from '../../../data/joinery';
import { furnishing, furnitureIds, type FurnitureId, type Layout, type Placement } from '../../../data/furniture';
import { inOwnHouseRoom, visiting } from '../../../game/home';
import { fitsLoft, level, position, problem } from '../../../game/furniture';
import { roomHere, writeHome } from '../../../game/rooms';
import { closedFrom } from '../../../game/village';
import { furnitureOf, keepFurniture, ordersOf } from '../../../loot/decor';
import { saveSlot } from '../../../loot/saveSlots';
import { G } from '../../../state';
import { furnitureNode } from '../../../world/furniture';
import { AHEAD } from '../../../engine/pipelinesAside';
import { dialog } from '../../dialogs';
import { outline } from '../../overlay/outline';
import { forgetRoomShot } from '../../roomShot';
import { screen } from '../../screenKit';
import { markWhileShown } from '../../shownMark';
import { scrollToTop } from '../../kit/drawn';
import { drawArrange } from './arrangeSheet';
import { carry, crossingFloors, frameHouse, glideHouse, hit, metres, stageHouse, upstairs } from './plan';

const root = () => document.querySelector<HTMLElement>('#arrange')!;
const button = (name: string) => root().querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const more = () => root().querySelector('aside')!;
const history: Layout[] = [];
const finishes = () => root().querySelector('.ar-finishes')!;
const actions = () => root().querySelector('.ar-actions')!;
const keys = Object.keys(FINISHES) as Finish[];
let orders: Orders = {};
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
  orders = ordersOf(G.profile);
  showFinishes(false);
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
  const message = warning || (placing() && !drag ? 'Tap to place ' + name + ' ' + where : '');
  if (status.textContent !== message) status.textContent = message;
  status.classList.toggle('hidden', !status.textContent);
  const turn = button('rotate');
  const degrees = selected ? (ghost ?? here()).turn * 45 + '°' : '';
  const angleLabel = turn.querySelector('.ar-angle')!;
  if (angleLabel.textContent !== degrees) angleLabel.textContent = degrees;
  button('save').disabled = !!ghost || !!placing();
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

const beds: FurnitureId[] = ['bed', 'briarBed', 'willowBed', 'moonBed'];
const swaps = (id: FurnitureId) => selected && !placing() && beds.includes(selected) && beds.includes(id);

function refresh(): void {
  const transfer = canTransfer() && !placing();
  button('rotate').querySelector('.ar-name')!.textContent = selected ? furnishing(selected).name : '';
  button('ground').textContent = upstairs() && transfer ? 'Move down' : 'Ground';
  button('loft').textContent = !upstairs() && transfer ? 'Move up' : 'Loft';
  button('ground').setAttribute('aria-pressed', String(!upstairs()));
  button('loft').setAttribute('aria-pressed', String(upstairs()));
  for (const id of furnitureIds) {
    const owned = !isDesign(id) || orders[id] === 0;
    if (beds.includes(id)) {
      const verb = swaps(id) ? 'Swap for ' : isDesign(id) ? 'Place ' : 'Restore ';
      button(id).textContent = verb + furnishing(id).name;
    }
    button(id).classList.toggle('hidden', !owned || !position(layout(), id).stored || (upstairs() && !fitsLoft(id)));
  }
  button('store').classList.toggle('hidden', !selected || !furnishing(selected).store || !!placing());
  for (const key of keys) {
    const label = key[0].toUpperCase() + key.slice(1);
    button(key).textContent = label + ' · ' + FINISHES[key][layout().palette?.[key] ?? 0];
  }
  const table = selected && isDesign(selected) && CATALOGUE[selected].top && !placing();
  button('top').classList.toggle('hidden', !table);
  if (table) button('top').textContent = 'Top · ' + TABLETOPS[here().top ?? 0];
  button('redo').disabled = step === history.length - 1;
  button('snap').textContent = snap ? 'Grid on' : 'Grid off';
  button('snap').setAttribute('aria-pressed', String(snap));
  paint();
}

function showFinishes(on: boolean): void {
  finishes().classList.toggle('hidden', !on);
  actions().classList.toggle('hidden', on);
  button('finish').textContent = on ? 'Back to furniture' : 'Finishes';
  scrollToTop(more());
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
  const p = { top: here().top, x: round(x), z: round(z), loft: upstairs(), turn: (ghost ?? here()).turn };
  if (ghost && ghost.x === p.x && ghost.z === p.z) return;
  preview(p);
}

function press(e: PointerEvent): void {
  if (crossingFloors()) return;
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
  if (!drag || drag.pointer !== e.pointerId) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return;
  drag.moved = true;
  const { x, z } = metres(e, drag.height);
  aim(x - drag.dx, z - drag.dz);
}

export function arrangeKeys(): void {
  glideHouse(G.dt);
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
      item.textContent = (isDesign(id) ? 'Place ' : 'Restore ') + furnishing(id).name;
      item.onclick = () => {
        if (!selected || !swaps(id)) return select(id);
        const at = here();
        commit({ ...layout(), [selected]: { ...at, stored: true }, [id]: { ...at, stored: false } }, id);
      };
      stored.append(item);
    }
    for (const b of root().querySelectorAll('aside button')) b.classList.add('btn');
    markWhileShown(root(), 'arranging', document.getElementById('hud')!);
    drawArrange();
    button('ground').onclick = () => switchFloor(false);
    button('loft').onclick = () => switchFloor(true);
    button('cancel').onclick = () => close();
    button('save').onclick = () => close(true);
    button('more').onclick = () => {
      if (!more().classList.toggle('hidden')) showFinishes(false);
    };
    button('finish').onclick = () => showFinishes(finishes().classList.contains('hidden'));
    for (const key of keys) button(key).onclick = () => {
      if (drag || placing()) return;
      const palette = { ...layout().palette };
      palette[key] = ((palette[key] ?? 0) + 1) % FINISHES[key].length;
      commit({ ...layout(), palette });
      more().classList.remove('hidden');
    };
    button('top').onclick = () => {
      if (!selected || placing()) return;
      const top = ((here().top ?? 0) + 1) % TABLETOPS.length;
      commit({ ...layout(), [selected]: { ...here(), top } });
      more().classList.remove('hidden');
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
