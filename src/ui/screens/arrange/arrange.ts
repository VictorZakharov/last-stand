// Undo and redo hold immutable drafts. Only Save writes the profile and publishes to guests.
import { wasPressed } from '../../../core/input';
import {
  CATALOGUE, designs, CUSTOM, finishRGB, FINISHES, TABLETOPS, isDesign, type Finish, type Orders,
} from '../../../furniture/data/joinery';
import { COLLECTIONS, isFrame, tintable } from '../../../furniture/data/gallery';
import { furnishing, furnitureIds, type FurnitureId, type Layout, type Placement } from '../../../furniture/data/furniture';
import { inOwnHouseRoom, visiting } from '../../../game/home';
import { checkDrop, fitsLoft, level, position, problem, settleRug } from '../../../furniture/game/furniture';
import { roomHere, writeHome } from '../../../game/rooms';
import { onClaimPress } from '../../kit/scroll';
import { closedFrom } from '../../../game/village';
import { plansOf, rememberPlan, restorePlan, planSlots } from '../../../loot/decor';
import { furnitureOf, homeOrdersOf, keepFurniture, ordersOf } from '../../../loot/decor';
import { saveSlot } from '../../../loot/saveSlots';
import { tradeLocked } from '../../../loot/trade';
import { onTradeChange } from '../../../net/trade';
import { G } from '../../../state';
import { floatText } from '../../floaters';
import { furnitureNode } from '../../../furniture/world/furniture';
import { holdFurnitureApart } from '../../../furniture/world/furnitureAsOne';
import { AHEAD } from '../../../engine/pipelinesAside';
import { dialog } from '../../dialogs';
import { outline } from '../../overlay/outline';
import { forgetRoomShot } from '../../roomShot';
import { screen } from '../../screenKit';
import { markWhileShown } from '../../shownMark';
import { reducedMotion } from '../../kit/motion';
import { shelfCard, stepShelf, stopShelf } from './shelf';
import { showGrid, showStoolFront, SNAP } from './grid';
import { deliveries, deliveryTick, showOrders, showShortcut } from './deliveries';
import { drawArrange, pageSize } from './arrangeSheet';
import { carry, crossingFloors, frameHouse, glideHouse, hit, metres, stageHouse, upstairs } from './plan';

const root = () => document.querySelector<HTMLElement>('#arrange')!;
const button = (name: string) => root().querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const more = () => root().querySelector('aside')!;
// The visible draft can contain blocked drops. Only the checked layout is
// saved. Keeping both in history also restores loose pieces on undo/redo.
interface Draft { legal: Layout; loose: Map<FurnitureId, Placement> }
const history: Draft[] = [];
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
let carriedTurn: number | undefined;
let checked: Layout | null = null;
/** what the piece moved leaves unusable, said but never refused */
let hint = '';
let drag: { pointer: number; x: number; y: number; height: number; dx: number; dz: number; moved: boolean } | null = null;
let held: ReturnType<typeof carry> | null = null;
let hover: FurnitureId | null = null, pointer: PointerEvent | null = null;
let spin: { from: number; to: number; turn: number; t: number } | null = null;
const layout = () => history[step].legal;
const loose = () => history[step].loose;
const displayed = (id: FurnitureId) => loose().get(id) ?? position(layout(), id);
const here = () => displayed(selected!);
const crossing = () => !!selected && !here().stored && !!here().loft !== upstairs();
const placing = () => !!selected && (here().stored || crossing());
const canTransfer = () => selected && !crossing() && fitsLoft(selected);
export const arranging = () => history.length > 0;
/** The wheel turns a piece once a notch, a notch `WHEEL_NOTCH` px of `deltaY`, at most once per `WHEEL_GAP` ms:
 * a touchpad's swipe sends dozens of small deltas and its momentum, and each one turned it 45 degrees and saved an
 * undo step. `notched` off is the lab's canary (`uiStates/arrangeWheel.ts`): a turn for every event. */
export const ARRANGE_WHEEL = { notched: true };
const WHEEL_NOTCH = 100, WHEEL_GAP = 120;
/** `deltaY` in px whatever the wheel's mode: lines and pages as Chrome sizes them */
const wheelPixels = (e: WheelEvent) => e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1);
let wheelSum = 0, wheelTurned = -Infinity;

/** How many turns a wheel event makes: whole notches summed, one a gap at most, a change of way starting afresh. */
function wheelTurns(e: WheelEvent): number {
  if (!ARRANGE_WHEEL.notched) return Math.sign(e.deltaY);
  const px = wheelPixels(e);
  if (Math.sign(px) !== Math.sign(wheelSum)) wheelSum = 0;
  wheelSum += px;
  const now = performance.now();
  if (Math.abs(wheelSum) < WHEEL_NOTCH || now - wheelTurned < WHEEL_GAP) return 0;
  const way = Math.sign(wheelSum);
  wheelSum = 0;
  wheelTurned = now;
  return way;
}

function allowed(): boolean {
  const room = roomHere();
  return G.mode === 'menu' && !!room && inOwnHouseRoom(room) && !visiting;
}

export function arrangeHome(section?: 'furniture' | 'finishes' | 'plans'): void {
  if (arranging() || !allowed()) return;
  slot = saveSlot();
  // (each piece drawn on its own while arranged: any is outlined and dragged)
  holdFurnitureApart(true);
  G.player.walkTo = null;
  history.push({ legal: furnitureOf(G.profile), loose: new Map() });
  deliveries(ordersOf(G.profile));
  showSection('furniture');
  angle = 0;
  leaveView = stageHouse();
  root().classList.remove('hidden');
  show(0, null);
  if (section) openShelf(section);
}

function release(): void {
  spin = pointer = hover = null;
  held?.release();
  orbit = null;
  held = drag = ghost = null;
  carriedTurn = undefined;
  checked = null;
  warning = hint = '';
}

const leaveDialog = () => root().querySelector('.ar-leave')!;
const leaving = () => !leaveDialog().classList.contains('hidden');

function promptExit(): void {
  if (!step) return close();
  select(null);
  leaveDialog().querySelector('span')!.textContent = loose().size
    ? 'Pieces in red will return to their last valid spots or storage when you save.'
    : 'Save this Homestead layout before leaving?';
  leaveDialog().classList.remove('hidden');
}

function close(save = false): void {
  leaveDialog().classList.add('hidden');
  if (!arranging()) return;
  release();
  outline(null);
  showGrid(false);
  showStoolFront();
  stopShelf();
  leaveView();
  if (allowed()) {
    if (save && slot === saveSlot()) keepFurniture(G.profile, layout());
    forgetRoomShot();
  }
  // (closed from anywhere, a run's start or a slot's switch too: the room is drawn as saved, never left as the draft)
  holdFurnitureApart(false);
  writeHome();
  history.length = 0;
  root().classList.add('hidden');
  closedFrom();
}

function paint(): void {
  const status = root().querySelector<HTMLElement>('[role=status]')!;
  status.toggleAttribute('data-blocked', !!warning || (!hint && loose().size > 0));
  const name = selected ? furnishing(selected).name : '';
  const where = upstairs() ? 'in the loft' : 'downstairs';
  const n = loose().size;
  const fallback = n === 1 ? '1 blocked piece will return on save' : n + ' blocked pieces will return on save';
  const message = warning || hint || (placing() && !drag ? 'Tap to place ' + name + ' ' + where : n ? fallback : '');
  if (status.textContent !== message) status.textContent = message;
  status.classList.toggle('hidden', !status.textContent);
  const turn = button('rotate');
  const degrees = selected ? (ghost ?? here()).turn * 45 + '°' : '';
  const angleLabel = turn.querySelector('.ar-angle')!;
  if (angleLabel.textContent !== degrees) angleLabel.textContent = degrees;
  button('save').disabled = !!ghost || !!placing();
  button('record').disabled = button('save').disabled || n > 0;
  turn.disabled = !selected || (!!placing() && !ghost);
  turn.classList.toggle('hidden', turn.disabled);
  button('undo').disabled = !step && !ghost && !placing();
  button('undo').classList.toggle('hidden', button('undo').disabled);
}

function switchFloor(up: boolean): void {
  if (upstairs() === up || drag || orbit) return;
  const transfer = canTransfer();
  const turn = ghost?.turn ?? carriedTurn;
  G.arena.roomOf('home').arranging = up ? 'loft' : 'ground';
  angle = 0;
  frameHouse(angle, true);
  AHEAD.propsRev++;
  select(transfer ? selected : null);
  if (transfer) carriedTurn = turn;
}

const beds: FurnitureId[] = ['bed', ...designs.filter(id => id.endsWith('Bed'))];
const swaps = (id: FurnitureId) => selected && !loose().has(selected) && !placing() && beds.includes(selected) && beds.includes(id);

function refresh(): void {
  // (read again each time: a trade made while Arrange is open takes a design away, or brings one)
  orders = homeOrdersOf(G.profile);
  const transfer = canTransfer() && !placing();
  button('rotate').querySelector('.ar-name')!.textContent = selected ? furnishing(selected).name : '';
  button('ground').textContent = upstairs() && transfer ? '↓ To ground' : 'Ground';
  button('loft').textContent = !upstairs() && transfer ? '↑ To loft' : 'Loft';
  button('ground').setAttribute('aria-pressed', String(!upstairs()));
  button('loft').setAttribute('aria-pressed', String(upstairs()));
  let stored = 0, placed = 0;
  const visible: FurnitureId[] = [];
  const opened = !more().classList.contains('hidden');
  for (const id of furnitureIds) {
    const owned = !isDesign(id) || orders[id] === 0;
    const p = displayed(id);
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
  button('put').classList.toggle('hidden', button('store').classList.contains('hidden') || opened);
  if (!finishes().classList.contains('hidden')) samples();
  const table = selected && isDesign(selected) && CATALOGUE[selected].top && !placing() && !loose().has(selected);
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
  plans().querySelector('.ar-note')!.textContent = loose().size ? 'Move the red pieces before saving a slot.'
    : all[i] ? 'Save slot replaces the saved layout.' : 'Name this room and save a copy.';
}

function planAction(action: 'load' | 'record'): void {
  if (!allowed() || slot !== saveSlot() || !arranging()) return;
  if (action === 'record' && button('record').disabled) return;
  const note = plans().querySelector('.ar-note')!;
  if (confirming !== action && plansOf(G.profile)[chosen]) {
    confirming = action;
    note.textContent = action === 'load' ? 'Load again to replace the current home and close.' : 'Press Save slot again to overwrite.';
    return;
  }
  confirming = '';
  if (action === 'load') {
    const { error, leftOut } = restorePlan(G.profile, chosen);
    if (error) note.textContent = error;
    else {
      close();
      // (restored without them: said over the hero as the room shows again)
      if (leftOut.length) {
        const words = 'Loaded without ' + leftOut.join(', ') + ': no longer yours';
        floatText(G.player.pos.x, 2.6, G.player.pos.z, words, 'info', '#ffcf70');
      }
    }
  } else if (rememberPlan(G.profile, chosen, title().value, layout())) {
    pickPlan(chosen);
    note.textContent = 'Saved to slot ' + (chosen + 1) + '.';
  } else note.textContent = 'Finish placing furniture first.';
}

let surface: Finish = 'floor';
function samples(browse?: number): void {
  const key = surface, value = layout().palette?.[key] ?? 0;
  const tray = finishes().querySelector<HTMLElement>('.ar-samples')!;
  const token = key + ':' + value;
  if (tray.dataset.token === token && browse === undefined) return;
  tray.dataset.token = token;
  tray.replaceChildren();
  for (const k of keys) button(k).setAttribute('aria-pressed', String(key === k));
  finishes().querySelector('.ar-frames')!.classList.toggle('hidden', !isFrame(key));
  const collections = finishes().querySelector<HTMLElement>('.ar-collections')!;
  collections.classList.toggle('hidden', !isFrame(key));
  button('pictures').setAttribute('aria-pressed', String(isFrame(key)));
  const choose = (index: number) => {
    if (arranging() && index !== value) {
      commit({ ...layout(), palette: { ...layout().palette, [key]: index } }, null);
      openShelf('finishes');
    }
  };
  const add = (name: string, index: number, custom = false) => {
    const chip = document.createElement('button'), dot = document.createElement('span');
    const hex = isFrame(key) ? '' : '#' + finishRGB(key, index).toString(16).padStart(6, '0');
    chip.className = 'btn ar-chip';
    chip.setAttribute('aria-label', custom ? name + ' ' + hex : name);
    chip.setAttribute('aria-pressed', String(custom ? value >= CUSTOM : value === index));
    if (isFrame(key)) {
      dot.className = 'ar-picture';
      dot.dataset.frame = key;
      dot.dataset.choice = String(index);
    } else {
      dot.className = 'ar-swatch';
      dot.dataset.hex = hex;
    }
    chip.append(dot, Object.assign(document.createElement('span'), { textContent: name }));
    chip.onclick = () => {
      if (!custom) return choose(index);
      const picker = finishes().querySelector<HTMLInputElement>('.ar-colour')!;
      picker.value = hex;
      picker.onchange = () => choose(CUSTOM + parseInt(picker.value.slice(1), 16));
      picker.click();
    };
    tray.append(chip);
  };
  if (isFrame(key)) {
    // Reopen on the saved work. Browsing another collection leaves the draft untouched.
    const names = FINISHES[key];
    const current = browse ?? COLLECTIONS.findIndex(group => group.works.includes(names[value]));
    collections.replaceChildren();
    COLLECTIONS.forEach(({ name, works }, i) => {
      const tab = document.createElement('button');
      tab.className = 'btn';
      tab.textContent = name;
      tab.dataset.action = name;
      tab.setAttribute('aria-pressed', String(i === current));
      tab.onclick = () => samples(i);
      collections.append(tab);
      if (i === current) for (const work of works) add(work, names.indexOf(work));
    });
    return;
  }
  if (tintable(key)) add('Custom colour', value, true);
  FINISHES[key].forEach((name, i) => add(name, i));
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

function openShelf(section: 'furniture' | 'deliveries' | 'finishes' | 'plans'): void {
  // A shelf takes pointer movement away from the floor. Return any preview first.
  if (drag || ghost || placing() || orbit) select(null);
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
  if (on) samples();
  actions().classList.toggle('hidden', section !== 'furniture');
  root().querySelector('.ar-heading')!.textContent = naming ? 'Layouts' : on ? 'Finishes' : 'Furniture';
  button('finish').textContent = on ? 'Furniture' : 'Finishes';
}

function select(id: FurnitureId | null): void {
  if (held) held.move(here());
  release();
  if (id !== selected || !id) {
    wheelSum = 0;
    wheelTurned = -Infinity;
  }
  selected = id;
  panel(false);
  refresh();
}

function show(index: number, id = selected): void {
  release();
  step = index;
  writeHome({ ...layout(), ...Object.fromEntries(loose()) });
  select(id);
}

function commit(next: Layout, id = selected, blocked?: Placement): void {
  const pending = new Map(loose());
  if (blocked && id) pending.set(id, blocked);
  else {
    for (const [piece, at] of pending) {
      if (next[piece] !== layout()[piece] || !Object.keys(next).length) {
        pending.delete(piece);
        continue;
      }
      // Moving a neighbour may have freed a red spot. A later promotion
      // must also respect the spots already accepted in this pass.
      const candidate = { ...next, [piece]: at };
      if (!problem(candidate)) {
        next = candidate;
        pending.delete(piece);
      }
    }
  }
  history.splice(step + 1, Infinity, { legal: next, loose: pending });
  show(step + 1, id);
}

// Check the whole visible arrangement first when a move closes a cycle. If another red piece
// still clashes, a pair may be able to trade places on its own.
function drop(id: FurnitureId, at: Placement) {
  const next = { ...layout(), [id]: at };
  const result = checkDrop(next, layout(), id);
  if (result.warning && loose().size) {
    if (loose().size > 1) {
      const all = { ...next, ...Object.fromEntries(loose()), [id]: at };
      const group = checkDrop(all, layout(), id);
      if (!group.warning) return { next: all, ...group };
    }
    for (const [other, pending] of loose()) {
      if (other === id) continue;
      const together = { ...next, [other]: pending };
      const pair = checkDrop(together, layout(), id);
      if (!pair.warning) return { next: together, ...pair };
    }
  }
  return { next, ...result };
}

function preview(p: Placement): void {
  if (!selected) return;
  held ??= carry(selected, here());
  held.move(spin ? { ...p, turn: spin.turn } : p);
  ghost = p;
  const result = drop(selected, p);
  checked = result.next;
  warning = result.warning;
  hint = result.hint;
  paint();
}

function place(): void {
  if (!selected || !ghost || !checked) return;
  const finish = spin, said = hint;
  if (warning) commit(layout(), selected, ghost);
  else commit(checked);
  // (still said once it's down: a tap places a piece with no drag to read it in)
  hint = said;
  paint();
  spin = finish;
  if (spin) turnFrame(0);
}

function rotate(by = 1): void {
  if (!selected || button('rotate').disabled) return;
  const p = ghost ?? here();
  const from = spin?.turn ?? p.turn;
  const to = (spin?.to ?? p.turn) + by;
  spin = reducedMotion() ? null : { from, to, turn: from, t: 0 };
  const turned = { ...p, turn: (p.turn + by + 8) % 8 };
  if (furnishing(selected).rug) settleRug(selected, turned);
  preview(turned);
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
  const p = { top: here().top, x: round(x), z: round(z), loft: upstairs(), turn: ghost?.turn ?? carriedTurn ?? here().turn };
  if (selected && furnishing(selected).rug) settleRug(selected, p);
  if (selected === 'chess' && !p.turn) {
    const nook = furnishing('chess');
    if (Math.hypot(x - nook.x, z - nook.z) < .32) { p.x = nook.x; p.z = nook.z; }
  }
  if (ghost && ghost.x === p.x && ghost.z === p.z) return;
  preview(p);
}

function press(e: PointerEvent): void {
  if (leaving() || crossingFloors()) return;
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

function resetLayout(): void {
  // A legacy save can spell out the default Wordwatch spot. Resetting that room must not
  // truncate the redo stack or create an unsaved edit.
  const plan = layout();
  const changed = loose().size || keys.some(key => plan.palette?.[key]) || furnitureIds.some(id => {
    const p = plan[id];
    if (!p) return false;
    const original = position({}, id);
    return p.x !== original.x || p.z !== original.z || p.turn || p.top ||
      !!p.stored !== !!original.stored || !!p.loft !== !!original.loft;
  });
  if (changed) commit({}, null);
  else select(null);
}

export function arrangeKeys(): void {
  if (document.activeElement === title()) return;
  if (leaving()) {
    if (wasPressed('escape')) button('resume').click();
    return;
  }
  if (wasPressed('escape')) {
    if (drag || placing() || selected) select(null);
    else if (!more().classList.contains('hidden')) panel(false);
    else if (step) promptExit();
    else close();
  } else if (wasPressed('pageup')) switchFloor(true);
  else if (wasPressed('pagedown')) switchFloor(false);
  else if (wasPressed('r')) rotate();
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
    button('cancel').onclick = promptExit;
    button('resume').onclick = () => leaveDialog().classList.add('hidden');
    button('discard').onclick = () => close();
    button('saveExit').onclick = () => close(true);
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
    button('pictures').onclick = () => {
      if (drag || placing() || isFrame(surface)) return;
      surface = upstairs() ? 'loftArt' : 'tableArt';
      samples();
    };
    for (const key of keys) button(key).onclick = () => {
      if (drag || placing()) return;
      surface = key;
      if (isFrame(key) && upstairs() !== (key === 'loftArt')) {
        switchFloor(key === 'loftArt');
        openShelf('finishes');
      }
      samples();
    };
    button('top').onclick = () => {
      if (!selected || placing() || loose().has(selected)) return;
      const top = ((here().top ?? 0) + 1) % TABLETOPS.length;
      commit({ ...layout(), [selected]: { ...here(), top } });
      panel(true);
    };
    button('reset').onclick = resetLayout;
    button('undo').onclick = () => ghost || placing() ? select(null) : show(step - 1, null);
    button('redo').onclick = () => show(step + 1, null);
    button('put').onclick = button('store').onclick = () => {
      if (selected && furnishing(selected).store && !placing()) {
        commit({ ...layout(), [selected]: { ...position(layout(), selected), stored: true } }, null);
      }
    };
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
    floor.onpointercancel = e => {
      if (drag?.pointer === e.pointerId || orbit?.pointer === e.pointerId) select(null);
    };
    addEventListener('blur', () => { stopShelf(); pointer = hover = null; if (drag || orbit) select(null); });
    addEventListener('resize', () => { if (arranging()) { frameHouse(angle); refresh(); } });
    onTradeChange(() => { if (arranging()) refresh(); });
    let nextWheel = 0;
    // (the wheel over the open shelf pages it alone: told to the engine as well, it scrolled the aside under it)
    onClaimPress(e => e instanceof WheelEvent && arranging() && !more().classList.contains('hidden')
      && !actions().classList.contains('hidden'));
    addEventListener('wheel', e => {
      if (!arranging() || leaving() || !e.deltaY || e.ctrlKey) return;
      if (!more().classList.contains('hidden')) {
        if (actions().classList.contains('hidden')) return;
        if (e.timeStamp < nextWheel) return;
        page += Math.sign(e.deltaY);
        nextWheel = e.timeStamp + 210;
        refresh();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (!selected || button('rotate').disabled) return;
      const turns = wheelTurns(e);
      if (turns) rotate(turns);
    }, { capture: true, passive: false });
  },
  frame() {
    if (!arranging()) return;
    if (!allowed() || saveSlot() !== slot) return close();
    turnFrame(G.dt);
    // (here, not with the keys: those aren't read while a trade or the guide is up, and the glide stood still)
    glideHouse(G.dt);
    stepShelf(G.dt);
    deliveryTick();
    if (leaving()) { outline(null); return; }
    if (drag || orbit || placing() || crossingFloors() || !more().classList.contains('hidden')) {
      pointer = hover = null;
    } else if (pointer) {
      hover = hit(pointer)?.id ?? null;
      pointer = null;
    }
    const id = hover ?? (ghost || !placing() ? selected : null);
    const colour = ghost ? warning ? 0xff3030 : 0x44ff88 : hover && hover !== selected ? 0xffecaa : 0xffce62;
    const blocked = id && !ghost && loose().has(id);
    if (!id && loose().size) outline([...loose().keys()].map(furnitureNode), 0xff3030);
    else outline(id ? furnitureNode(id) : null, blocked ? 0xff3030 : colour);
    const stool = selected && furnishing(selected).stool && !crossingFloors() && (ghost || !placing());
    showStoolFront(stool ? ghost ?? here() : undefined, !!warning || !!blocked);
  },
});
