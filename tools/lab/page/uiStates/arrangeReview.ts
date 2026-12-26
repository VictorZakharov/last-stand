// Review the same drops on two revisions with lab ui --states arrangeReview.
import { Vec3 } from '../../../../src/engine/api/index.ts';
import type { FurnitureId, Layout, Placement } from '../../../../src/furniture/data/furniture';
import { fourSeatsFit, hints, level, position, problem, readLayout } from '../../../../src/furniture/game/furniture';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { everyRoomReady, readyEveryRoom, writeHome } from '../../../../src/game/rooms';
import { saveProfile } from '../../../../src/loot/profile';
import { G } from '../../../../src/state';
import { arrangeHome, arranging, ARRANGE_WHEEL } from '../../../../src/ui/screens/arrange/arrange';
import { upstairs } from '../../../../src/ui/screens/arrange/plan';
import type { Lab, Pictured } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import { backOutside, intoHouse } from '../uiScreens';

const pictures: Pictured[] = [];
const root = () => document.querySelector<HTMLElement>('#arrange')!;
const button = (name: string) => root().querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
const status = () => root().querySelector('[role=status]')!.textContent ?? '';
const at = (x: number, z: number, turn = 0, loft = false): Placement => ({ x, z, turn, loft });
const stored = (turn = 0) => ({ ...at(0, 0, turn), stored: true });
const label = (number: number) => 'case-' + String(number).padStart(2, '0');
let restore: () => void;

function start(layout: Layout): void {
  if (arranging()) button('discard').click();
  G.profile.furniture = { at: Date.now(), layout };
  arrangeHome();
  if (!arranging()) throw new Error('Arrange did not open');
  if (button('snap').getAttribute('aria-pressed') === 'true') button('snap').click();
}

function point(type: string, p: Placement, pointerId = 1, pointerType = 'mouse'): void {
  const pos = new Vec3(p.x, level(p), p.z).project(G.camera);
  root().dispatchEvent(new PointerEvent('pointer' + type, {
    pointerType, pointerId, bubbles: true,
    clientX: (1 + pos.x) * innerWidth / 2, clientY: (1 - pos.y) * innerHeight / 2,
  }));
}

// Select through the same cards as a tap, including pieces on another shelf page.
function choose(id: FurnitureId, placed = false): void {
  button('more').click();
  if (placed) button('placed').click();
  while (button(id).classList.contains('hidden') && !button('next').disabled) button('next').click();
  if (button(id).classList.contains('hidden')) throw new Error('Missing furniture card for ' + id);
  button(id).click();
}

async function show(lab: Lab, number: number, found: Found, ok: boolean, detail: string): Promise<void> {
  const line = label(number) + ' ' + detail;
  found.lines.push(line);
  if (!ok) found.problems.push(line);
  await lab.step(3);
  await lab.madeWhole();
  pictures.push(await lab.screenNow(label(number)));
}

interface Drop {
  number: number;
  id: FurnitureId;
  to: Placement;
  expect: string;
  layout?: Layout;
  fromRoom?: boolean;
  blocked?: boolean;
}

const drops: Drop[] = [
  { number: 1, id: 'beacon', to: at(-.925, 8.78), expect: 'fixtures', blocked: true },
  { number: 2, id: 'beacon', to: at(1.6, 6), layout: { chest: at(1.6, 7) }, expect: 'overlaps', blocked: true },
  { number: 3, id: 'chest', to: at(.15, -2.25, 0, true), fromRoom: true, expect: 'Stash' },
  { number: 4, id: 'kettle', to: at(4.27, 6, 2), expect: 'copper still' },
  { number: 5, id: 'hallCase', to: at(-1.64, 7.95, 2), expect: 'ledger' },
  { number: 6, id: 'beacon', to: at(-1.46, 5.7), layout: { war: at(0, 6.5) }, expect: 'hourglass' },
  { number: 7, id: 'chess', to: at(2.2, 10.7), expect: 'chess chairs' },
  { number: 8, id: 'kettle', to: at(2.5, 10.7), layout: { kettle: at(2, -1.82, 0, true) },
    fromRoom: true, expect: 'copper still' },
  { number: 11, id: 'spinet', to: at(2.2, 10.7), expect: 'spinet' },
  { number: 12, id: 'press', to: at(1.53, -3.27, 0, true), layout: { blanket: stored() },
    expect: 'pegs', blocked: true },
  { number: 13, id: 'beacon', to: at(1.25, -1.82), expect: 'fixtures', blocked: true },
  { number: 14, id: 'blanket', to: at(3.4, -1.96, 0, true), expect: 'sit at the Bed' },
  { number: 15, id: 'wing', to: at(2.25, 10.85), expect: 'Regent' },
];

async function tryDrop(lab: Lab, found: Found, drop: Drop): Promise<void> {
  const { number, id, to, expect, fromRoom, blocked } = drop;
  const layout: Layout = { ...drop.layout };
  if (!fromRoom) layout[id] = stored(to.turn);
  start(layout);
  if (fromRoom ? position(layout, id).loft : to.loft) button('loft').click();
  choose(id, fromRoom);
  if (fromRoom) button(to.loft ? 'loft' : 'ground').click();
  await lab.step(3);
  if (upstairs() !== to.loft) throw new Error('Wrong floor for ' + id);
  // Keep two full approaches for film, including the transition into the blocked area.
  if (number === 2 || number === 14) {
    for (let frame = 0; frame < 12; frame++) {
      const x = to.x - (12 - frame) * (number === 2 ? .13 : .085);
      point('move', { ...to, x });
      await lab.step(5);
      pictures.push(await lab.screenNow(label(number) + '-move-' + String(frame).padStart(2, '0')));
    }
  }
  point('move', to);
  const next = { ...layout, [id]: to };
  const count = hints(next).filter(line => line.includes(expect)).length;
  const text = status();
  const ok = text.includes(expect) && (blocked ? !!problem(next) : !problem(next) && count === 1);
  await show(lab, number, found, ok, id + ' ' + text + ' (' + count + ' matching hints)');
}

async function recovery(lab: Lab, found: Found): Promise<void> {
  start({ war: at(-1.4, 0), round: at(2, 6, 1) });
  const kept = !furnitureNode('round').userData.stored;
  await show(lab, 9, found, kept, 'round table kept ' + kept);
  const legacy: Layout = {};
  legacy.reading = { ...readLayout(legacy)!.wordwatch! };
  const resolved = readLayout(legacy, 'exact')!;
  start({});
  writeHome(resolved);
  await show(lab, 10, found, !problem(resolved), 'legacy ' + (problem(resolved) || 'clear'));
}

async function editing(lab: Lab, found: Found): Promise<void> {
  const above = at(1.85, -3, 0, true);
  const below = at(2, 6);
  start({ blanket: above, round: below });
  button('loft').click();
  choose('blanket', true);
  button('ground').click();
  await lab.step(3);
  point('down', below);
  point('up', below);
  if (!status().includes('blocked')) throw new Error('First half of swap never blocked');
  choose('round', true);
  button('loft').click();
  await lab.step(3);
  point('down', above);
  point('up', above);
  await show(lab, 16, found, !status().includes('blocked'), 'swap ' + status());

  start({ round: stored() });
  choose('reading', true);
  button('put').click();
  choose('round');
  await lab.step(3);
  point('move', below);
  if (furnitureNode('round').userData.stored) throw new Error('No preview to cancel');
  button('cancel').click();
  button('resume').click();
  const returned = furnitureNode('round').userData.stored;
  await show(lab, 17, found, returned, 'preview returned ' + returned);

  start({ round: stored() });
  choose('round');
  await lab.step(3);
  point('down', position({}, 'war'));
  point('up', position({}, 'war'));
  if (!status().includes('blocked')) throw new Error('Missing blocked drop for Save slot');
  button('more').click();
  button('plans').click();
  button('record').click();
  const note = root().querySelector('.ar-note')!.textContent ?? '';
  await show(lab, 18, found, button('record').disabled && !G.profile.homePlans?.length, 'slot ' + note);

  start({});
  choose('reading', true);
  const wheel = (deltaY: number) => root().dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true }));
  wheel(70);
  choose('war', true);
  wheel(40);
  const angle = () => button('rotate').querySelector('.ar-angle')!.textContent;
  await show(lab, 19, found, angle() === '0°', 'partial wheel ' + angle());
  button('rotate').click();
  await lab.press('Escape');
  await lab.step(3);
  const prompt = !root().querySelector('.ar-leave')!.classList.contains('hidden');
  await show(lab, 20, found, arranging() && !prompt && !button('undo').disabled, 'Escape prompted ' + prompt);
}

async function transfer(lab: Lab, id: FurnitureId, to: Placement): Promise<void> {
  choose(id, true);
  button(to.loft ? 'loft' : 'ground').click();
  await lab.step(3);
  point('down', to);
  point('up', to);
}

async function freePlacement(lab: Lab, found: Found): Promise<void> {
  const angle = () => button('rotate').querySelector('.ar-angle')!.textContent;
  // A round top and an eight-chair set have the same outside dimensions after an eighth turn.
  for (const [number, id, x, z] of [[21, 'round', 4.15, 6], [22, 'wordwatch', 2.75, 5.7]] as const) {
    if (problem({ [id]: at(x, z) })) throw new Error(id + ' did not fit before turning');
    start({ [id]: stored(1) });
    choose(id);
    await lab.step(3);
    for (let frame = 0; frame < 12; frame++) {
      point('move', at(x - (12 - frame) * .035, z));
      await lab.step(5);
      pictures.push(await lab.screenNow(label(number) + '-move-' + String(frame).padStart(2, '0')));
    }
    point('move', at(x, z));
    const reason = problem({ [id]: at(x, z, 1) });
    await show(lab, number, found, angle() === '45°' && !reason && !root().querySelector('[data-blocked]'),
      id + ' turned ' + angle() + ' ' + status());
    if (!problem({ [id]: at(4.55, 6, 1) })) found.problems.push(id + ' allowed through the wall');
  }

  start({ runner: at(2, 10.75) });
  choose('runner', true);
  button('rotate').click();
  await show(lab, 23, found, angle() === '45°' && !status().includes('blocked'), 'rug turn ' + status());

  const chess = at(1.5, 6.85);
  const lamp = at(1.5, 8.42);
  const four = { chess, beacon: lamp };
  start({ chess: stored(), beacon: lamp });
  choose('chess');
  await lab.step(3);
  point('move', chess);
  const ready = fourSeatsFit(four);
  await show(lab, 24, found, ready && !problem(four) && !status().includes('chess chairs'),
    'four seats ' + ready + ' ' + status());

  await tryDrop(lab, found, { number: 25, id: 'lantern', to: at(2, 10.6), expect: 'Firefly lantern' });

  start({ stool: stored() });
  choose('stool');
  await lab.step(3);
  const war = position({}, 'war');
  point('down', war);
  point('up', war);
  await show(lab, 26, found, !button('save').disabled && status().includes('blocked'),
    'blocked stool, Save disabled ' + button('save').disabled + ' ' + status());
  button('undo').click();
  if (!furnitureNode('stool').userData.stored) found.problems.push('Stool did not return on undo');

  const below = at(2, 6);
  const above = at(.08, -2.15, 0, true);
  start({ round: stored() });
  choose('round');
  await lab.step(3);
  point('move', below);
  button('rotate').click();
  button('loft').click();
  await lab.step(3);
  point('move', above);
  await show(lab, 27, found, upstairs() && angle() === '45°', 'preview after floor change ' + angle());

  start({ round: stored() });
  choose('round');
  await lab.step(3);
  point('down', below, 1, 'touch');
  point('cancel', below, 2, 'touch');
  point('up', below, 1, 'touch');
  await show(lab, 28, found, !furnitureNode('round').userData.stored && !button('undo').disabled,
    'second pointer interrupted drop ' + !!furnitureNode('round').userData.stored);

  const chest = at(1.85, -3, 0, true);
  const desk = at(-2, 6.3);
  const cycle = { blanket: below, round: above, wash: desk, reading: chest };
  if (problem(cycle)) throw new Error('Cycle does not fit: ' + problem(cycle));
  start({ blanket: chest, round: below, wash: above, reading: desk });
  button('loft').click();
  await transfer(lab, 'blanket', below);
  await transfer(lab, 'round', above);
  await transfer(lab, 'wash', desk);
  if (!status().includes('blocked')) throw new Error('No pending moves before closing the cycle');
  await transfer(lab, 'reading', chest);
  await show(lab, 29, found, !status().includes('blocked'), 'four-piece swap ' + status());

  start({});
  choose('reading', true);
  button('put').click();
  button('undo').click();
  if (button('redo').disabled) throw new Error('No history before reset');
  button('more').click();
  button('options').click();
  button('reset').click();
  button('more').click();
  button('options').click();
  await show(lab, 30, found, !button('redo').disabled && button('undo').disabled,
    'reset unchanged room, Redo disabled ' + button('redo').disabled);
  button('redo').click();
  if (!furnitureNode('reading').userData.stored) found.problems.push('Redo lost the desk change');
}

const STATE: Steps = {
  order: 198,
  screen: '960x600@1',
  async open(lab) {
    pictures.length = 0;
    // On --cold only the Homestead needs building. Let its worker finish before the door timer starts.
    if (!everyRoomReady(['home'])) {
      const until = window.__labClock.realNow() + 60000;
      void readyEveryRoom(['home']);
      while (!everyRoomReady(['home'])) {
        if (window.__labClock.realNow() > until) throw new Error('Homestead build timed out');
        await lab.step(1);
        await window.__labClock.realFrame();
      }
    }
    const { furniture, furnitureOrders, homePlans } = G.profile;
    restore = () => Object.assign(G.profile, { furniture, furnitureOrders, homePlans });
    await intoHouse(lab, 'home');
    G.profile.furnitureOrders = { beacon: 0, kettle: 0, spinet: 0, wing: 0, lantern: 0 };
    G.profile.homePlans = [];
    arrangeHome();
    await lab.step(5);
  },
  async check(canary, lab) {
    const found: Found = { problems: [], lines: [] };
    const drawing = lab.drawing;
    lab.drawing = true;
    ARRANGE_WHEEL.notched = !canary;
    try {
      if (!canary) {
        for (const drop of drops) await tryDrop(lab, found, drop);
        await recovery(lab, found);
      }
      await editing(lab, found);
      if (!canary) await freePlacement(lab, found);
    } finally {
      ARRANGE_WHEEL.notched = true;
      lab.drawing = drawing;
    }
    return found;
  },
  async pictures() { return pictures; },
  async close(lab) {
    if (arranging()) button('discard').click();
    restore();
    writeHome();
    await backOutside(lab);
    saveProfile(G.profile);
  },
  canary: caught({ name: 'partial wheel', what: 'turning on a fraction of a notch' }),
};
export default STATE;
