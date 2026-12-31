// Run the owner controls from the lectern. Read the actual hourglass and both actions after a cross-room drag.
import { HOUSE_OBJECTS } from '../../../../src/data/houses';
import { HOURGLASS } from '../../../../src/data/houses/records';
import { offset, problem, readLayout } from '../../../../src/furniture/game/furniture';
import { arrangementOf, keepArrangement, plansOf, turnsOf } from '../../../../src/loot/decor';
import { writeHome } from '../../../../src/game/rooms';
import { peekProfile, saveProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { builtRoom } from '../roomFrame';
import { holdShopClock } from '../../../../src/game/decorShop';
import { loftThinned } from '../../../../src/world/homeLoftLive';
import { Mesh, Vec3 } from '../../../../src/engine/api/index.ts';
import { FLAME_NAMES } from '../../../../src/world/candleFlames';
import { seatSpot, seatSpotAt } from '../../../../src/world/seats';
import { HERO_RADIUS } from '../../../../src/data/balance';
import { onStorey } from '../../../../src/world/ground';
import { AHEAD } from '../../../../src/engine/pipelinesAside';
import { furnitureNode, placedSpot } from '../../../../src/furniture/world/furniture';
import { chessSpot, selectTable } from '../../../../src/world/chessTable';
import { outlinedLook } from '../../../../src/ui/overlay/outline';
import { boxOf, type Pictured } from '../lab';
import { caught, type Steps } from '../uiKit';
import { closeCuriosState, openCuriosState, SCREEN_CANARY, screenShown } from '../uiScreens';

const item = (id: string) => document.querySelector<HTMLButtonElement>(`#arrange [data-action="${id}"]`)!;
const table = () => HOUSE_OBJECTS.find(o => o.id === 'warTable')!;
const status = () => document.querySelector('#arrange [role=status]')!.textContent;
const pictures: Pictured[] = [];
/** The card table put away: the pieces below are dragged over the floor it stands on by default. */
const CARDS_AWAY = { wordwatch: { x: 0, z: 4, turn: 0, stored: true } };
let kept: typeof G.profile.furniture;
const aim = (x: number, z: number, height = .8) => {
  const p = new Vec3(x, height, z).project(G.camera);
  return { x: (1 + p.x) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 };
};

// Read the shared flame geometry, not just the candle holder's transform.
/** how far round a seat tried the floor is open (m): the seat itself, and where he stands to sit on it */
const OPEN_ROUND = 1.6;

/** A point of the living room's floor with nothing within `OPEN_ROUND` of it, for a seat to be tried on: the seats
 *  were tried at (1, 1), where a table of the room's (0.75 m round) has stood since, and none had a place to sit on. */
function openFloor(): [number, number] {
  for (let z = 2; z >= -3; z -= 0.25) {
    for (let x = 2; x >= -3; x -= 0.25) {
      if (G.arena.wall.roomOut(x, z, OPEN_ROUND) <= 0) continue;
      const clear = G.arena.obstacles.every((o) => o.aloft || Math.hypot(x - o.x, z - o.z) >= o.r + OPEN_ROUND);
      if (clear) return [x, z];
    }
  }
  throw new Error('lab: arrange: no open floor in the living room to try a seat on');
}

function litDesk(): boolean {
  const wick = new Vec3(4.18, .93, 1.78).applyMatrix4(furnitureNode('reading').matrixWorld);
  const point = new Vec3();
  return Object.values(FLAME_NAMES).every(name => {
    const fire = builtRoom('home').group.getObjectByName(name);
    if (!(fire instanceof Mesh)) return false;
    const pos = fire.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      point.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(fire.matrixWorld);
      if (point.distanceTo(wick) < .06) return true;
    }
    return false;
  });
}

const STATE: Steps = {
  order: 282,
  async open(lab) {
    pictures.length = 0;
    await openCuriosState(lab, false, async () => {
      pictures.push(await lab.screen('homestead-menu'));
    });
    kept = G.profile.furniture;
    G.profile.furniture = { at: Date.now(), layout: CARDS_AWAY };
    await lab.clickOn(document.querySelector('#curios .cu-arrange')!);
    const draw = lab.drawing;
    lab.drawing = true;
    await lab.step(8);
    lab.drawing = draw;
  },
  async check(canary, lab) {
    const controls = {
      named: 'Arrange Home', root: '#arrange', box: '#arrange .ar-tools',
      controls: '#arrange footer button, #arrange nav button',
    };
    const found = await screenShown('arrange', { ...controls, least: 5 }, canary, lab);
    if (canary || found.problems.length) return found;
    const cards = HOUSE_OBJECTS.find(o => o.id === 'homeWordwatch')!;
    const cardSeats = () => builtRoom('home').seats.filter(s => s.wordwatch !== undefined).length;
    writeHome({});
    if (cards.away?.() || cardSeats() !== 4) found.problems.push('No card table out by default');
    await lab.step(4);
    pictures.push(await lab.screen('cards-default'));
    writeHome(CARDS_AWAY);
    if (!cards.away?.() || cardSeats()) found.problems.push('Stored Wordwatch still interactive');
    writeHome({ wordwatch: { x: 0, z: 4, turn: 1 } });
    if (
      cards.away?.() ||
      cards.at[1] !== 4 ||
      builtRoom('home').seats.filter(s => s.wordwatch !== undefined).length !== 4
    )
      found.problems.push('Wordwatch did not bring its four seats');
    // Test a backed seat and low ottoman through the ordinary sit solver,
    // then restore the draft before the pointer checks.
    writeHome(CARDS_AWAY);
    const [openX, openZ] = openFloor();
    for (const id of ['sofa', 'bench', 'chaise', 'coral', 'footstool'] as const) {
      writeHome({ ...CARDS_AWAY, [id]: { x: openX, z: openZ, turn: 2 } });
      const seat = builtRoom('home').seats.find(s => s.outline.some(o => o.root === furnitureNode(id)));
      if (!seat || !seatSpot(seat, openX + 1, openZ, HERO_RADIUS)) found.problems.push('No place to sit on ' + id);
    }
    writeHome();
    const rug = problem({ nightWeave: { x: 1, z: -2.12, turn: 0, loft: true } });
    if (rug) found.problems.push('Rug against the loft railing: ' + rug);
    const grid = () => G.scene.getObjectByName('Homestead snap grid');
    if (!grid() || grid()!.position.y > .02) found.problems.push('Missing ground grid');
    await lab.clickOn(item('more'));
    if (boxOf(item('shipment')).width || boxOf(item('snap')).width)
      found.problems.push('Empty shortcut or open options');
    await lab.clickOn(item('options'));
    await lab.clickOn(item('snap'));
    if (grid()) found.problems.push('Grid stayed visible with snapping off');
    await lab.clickOn(item('more'));
    await lab.step(3);
    pictures.push(await lab.screen('grid-off'));
    await lab.clickOn(item('more'));
    await lab.clickOn(item('options'));
    await lab.clickOn(item('snap'));
    await lab.clickOn(item('options'));
    if (innerWidth === 1152 && innerHeight === 648) {
      await lab.reduceMotion(false);
      await lab.clickOn(item('placed'));
      await lab.clickOn(item('next'));
      const art = item('drawers').querySelector<HTMLElement>('.ar-art')!;
      const drawing = lab.drawing;
      lab.drawing = true;
      const cards = [...document.querySelectorAll('.ar-piece:not(.hidden)')];
      for (let i = 0; i < 120 && !cards.every(card => card.querySelector('img')?.naturalWidth); i++) {
        await lab.step(2);
        await window.__labClock.realFrame();
      }
      await lab.step(5);
      pictures.push(await lab.screen('shelf-front'));
      const bounds = boxOf(item('drawers'));
      await lab.mouseTo({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 3 });
      for (let i = 0; i < 36; i++) {
        await lab.step(3);
        await window.__labClock.realFrame();
      }
      if (!(Number(art?.dataset.frame) > 1)) found.problems.push('Hover did not turn the drawers');
      pictures.push(await lab.screen('shelf-turn'));
      await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 2 });
      await lab.step(3);
      if (art?.dataset.frame) found.problems.push('Turntable kept drawing on leave');
      lab.drawing = drawing;
      await lab.reduceMotion(true);
    }
    await lab.clickOn(item('more'));
    await lab.step(4);
    pictures.push(await lab.screen('grid-on'));
    if (boxOf(item('rotate')).width || boxOf(item('undo')).width || status()) {
      found.problems.push('Idle controls showed a selection, hint or empty undo');
    }
    if (problem({})) found.problems.push('The original furniture layout failed: ' + problem({}));
    if (innerWidth === 1152 && innerHeight === 688) {
      await lab.reduceMotion(false);
      const board = HOUSE_OBJECTS.find(o => o.id === 'homeChess')!;
      const target = aim(...board.at), drop = aim(1, 1.25);
      await lab.mouseTo(target);
      await lab.step(3);
      const set = furnitureNode('chess');
      if (outlinedLook()?.root !== set) found.problems.push('Chess hover missed the set');
      pictures.push(await lab.screen('chess-hover'));
      await lab.mouseDown(target);
      await lab.mouseTo(drop);
      await lab.mouseUp(drop);
      await lab.step(4);
      if (board.at[0] !== 1) throw new Error('Chess drag: ' + board.at + ' ' + status());
      await lab.wheel(drop, 100);
      await lab.step(3);
      if (!(set.rotation.y > 0 && set.rotation.y < Math.PI / 4))
        found.problems.push('No intermediate turn ' + set.rotation.y);
      await lab.step(16);
      selectTable('home');
      if (!chessSpot('b') || !chessSpot('w') || set.rotation.y !== Math.PI / 4)
        found.problems.push('Rotated chair or set missed ' + status());
      pictures.push(await lab.screen('chess-moved'));
      await lab.reduceMotion(true);
      await lab.clickOn(item('undo'));
      await lab.clickOn(item('undo'));
    }
    const before = table().at;
    await lab.mouseDown(aim(...before));
    await lab.mouseTo(aim(0.75, 2.75));
    await lab.wheel(aim(0.75, 2.75), 100);
    await lab.step(3);
    if (table().at[1] !== before[1]) found.problems.push('A preview moved the action before release');
    pictures.push(await lab.screen('arrange-drag'));
    const lifted = AHEAD.propsRev;
    await lab.mouseUp(aim(0.75, 2.75));
    if (AHEAD.propsRev === lifted) found.problems.push('Lamp shadows kept the old layout');
    await lab.step(4);
    if (table().at[1] !== 2.75) found.problems.push('Table did not reach the living room: ' + status());
    await lab.wheel(aim(0.75, 2.75), -100);
    await lab.step(3);
    if (furnitureNode('war').rotation.y !== 0) found.problems.push('Wheel did not reverse the turn');
    await lab.clickOn(item('rotate'));
    await lab.step(4);
    const expected = offset({ x: 0.75, z: 2.75, turn: 1 }, HOURGLASS.x, HOURGLASS.z);
    const glass = HOUSE_OBJECTS.find(o => o.id === 'hourglass')!;
    const pivot = builtRoom('records').hourglass!.pivot.getWorldPosition(new Vec3());
    for (const [x, z] of [glass.at, [pivot.x, pivot.z]]) {
      if (Math.hypot(x - expected[0], z - expected[1]) > 0.002) {
        found.problems.push(`Hourglass at ${x}, ${z} instead of ${expected.join(', ')}. ${status()}`);
      }
    }
    await lab.clickOn(item('undo'));
    await lab.clickOn(item('more'));
    await lab.clickOn(item('options'));
    await lab.clickOn(item('redo'));
    await lab.mouseDown(aim(0.75, 2.75));
    await lab.mouseTo(aim(-1.4, 0));
    await lab.step(3);
    if (!item('save').disabled) found.problems.push('Allowed saving a blocked preview');
    await lab.mouseUp(aim(-1.4, 0));
    await lab.step(3);
    if (item('save').disabled || table().at[1] !== 0 || !status().includes('blocked')) {
      found.problems.push('Red drop did not stay on the stairs until save: ' + status());
    }
    // The reading desk used to leave its silhouette under the portrait after a cross-room move.
    await lab.touchDown(aim(3.95, 2.2, .76));
    await lab.touchMove(aim(1, 6.75, .76));
    await lab.touchUp();
    await lab.step(6);
    if (furnitureNode('reading').position.z !== 6.75 - 2.2)
      found.problems.push('Desk did not follow touch: ' + status());
    if (!litDesk()) found.problems.push('The reading desk left a flame behind');
    const rotate = boxOf(item('rotate'));
    await lab.tap({ x: rotate.x + rotate.width / 2, y: rotate.y + rotate.height / 2 });
    await lab.step(16);
    if (!litDesk()) found.problems.push('The reading desk turned without its flame');
    const hud = document.querySelector('#hud')!;
    if (!hud.classList.contains('arranging')) found.problems.push('Touch HUD still over the floor switch');
    const touch = await screenShown('arrange-touch', { ...controls, least: 7 }, false, lab);
    found.lines.push(...touch.lines);
    found.problems.push(...touch.problems);
    for (const key of ['more', 'undo', 'rotate', 'cancel', 'save']) {
      const box = boxOf(item(key));
      if (Math.min(box.width, box.height) < 40) found.problems.push('Small touch target for ' + key);
    }
    pictures.push(await lab.screen('arrange-touch'));
    // Check the desk under the Hall's records, including both the lift and drop shadow updates.
    const beforeDesk = AHEAD.propsRev;
    await lab.mouseDown(aim(3.95, 7.8, .76));
    await lab.mouseTo(aim(-1, 6.25, .76));
    await lab.step(3);
    const liftedDesk = AHEAD.propsRev;
    await lab.mouseUp(aim(-1, 6.25, .76));
    await lab.step(6);
    if (beforeDesk === liftedDesk || liftedDesk === AHEAD.propsRev || furnitureNode('writing').position.z === 0) {
      found.problems.push('Records desk or its shadows stayed at the wall: ' + status());
    }
    pictures.push(await lab.screen('arrange-desk'));
    const camera = G.camera.position.clone(), empty = aim(0, 9, 0);
    await lab.mouseDown(empty);
    await lab.mouseTo({ ...empty, x: empty.x + innerWidth * .15 });
    await lab.mouseUp({ ...empty, x: empty.x + innerWidth * .15 });
    await lab.step(4);
    if (camera.distanceTo(G.camera.position) < 1) found.problems.push('Dragging empty floor did not turn the view');
    await lab.clickOn(item('cancel'));
    await lab.step(4);
    if (!boxOf(item('resume')).width) found.problems.push('Cancel did not offer to keep arranging');
    pictures.push(await lab.screen('arrange-confirm'));
    await lab.clickOn(item('resume'));
    await lab.press('Escape');
    await lab.step(4);
    await lab.clickOn(item('discard'));
    await lab.step(3);
    if (hud.classList.contains('arranging')) found.problems.push('Cancel kept the touch HUD hidden');
    if (grid()) found.problems.push('Cancel left a placement grid');
    if (table().at[1] !== before[1] || furnitureNode('reading').position.z !== 0)
      found.problems.push('Cancel kept a draft');
    await lab.press('KeyH');
    await lab.step(4);
    if (boxOf(item('save')).width < 1) found.problems.push('H did not reopen the editor');
    const original = G.profile.furniture;
    const initialOrders = G.profile.furnitureOrders;
    const { homePlans, decorShown } = G.profile;
    try {
      await lab.click(aim(4.34, -2.3));
      await lab.clickOn(item('more'));
      await lab.clickOn(item('store'));
      await lab.mouseDown(aim(...before));
      await lab.mouseTo(aim(0.75, 2.75));
      await lab.mouseUp(aim(0.75, 2.75));
      await lab.step(4);
      await lab.clickOn(item('save'));
      await lab.step(4);
      const saved = peekProfile(G.profile.classId, saveSlot())?.furniture?.layout;
      if (saved?.war?.z !== 2.75 || !saved.drawers?.stored) found.problems.push('Save lost a move or storage');
      await lab.press('KeyH');
      await lab.step(4);
      await lab.clickOn(item('more'));
      await lab.clickOn(item('options'));
      await lab.clickOn(item('reset'));
      if (table().at[1] !== before[1]) found.problems.push('Reset did not restore the original layout');
      await lab.clickOn(item('undo'));
      if (table().at[1] !== 2.75) found.problems.push('Undo after reset lost the saved layout');
      // Red pieces must never replace the last valid placement on disk.
      await lab.mouseDown(aim(.75, 2.75));
      await lab.mouseTo(aim(-1.4, 0));
      await lab.mouseUp(aim(-1.4, 0));
      await lab.step(3);
      await lab.clickOn(item('rotate'));
      await lab.step(4);
      if (!status().includes('blocked') || !furnitureNode('war').rotation.y)
        found.problems.push('Blocked turn rejected');
      await lab.clickOn(item('cancel'));
      await lab.step(4);
      await lab.clickOn(item('saveExit'));
      await lab.step(4);
      if (table().at[1] !== 2.75 || furnitureNode('war').rotation.y) found.problems.push('Saved an invalid turn');
      await lab.press('KeyH');
      await lab.step(5);
      await lab.click(aim(3.25, 2.2, 0.5));
      if (item('loft').textContent !== '↑ To loft')
        found.problems.push('Could not lift the reading stool: ' + status());
      const arrow = () => G.scene.getObjectByName('Stool facing');
      function checkSeat(x: number, z: number, loft: boolean) {
        const seat = G.arena.seats.find(s => s.ax === x && s.az === z && !!s.floor === loft);
        const spot = seat && onStorey(loft, () => seatSpotAt(seat, x, z, G.player.pos, G.player.radius));
        const marker = arrow()?.position;
        if (!spot || !marker || Math.hypot(spot.fx - marker.x, spot.fz - marker.z) > .001) {
          found.problems.push('Stool marker missed a usable seat at ' + [x, z] + ' ' + status());
        }
      }
      await lab.step(3);
      checkSeat(3.25, 2.2, false);
      pictures.push(await lab.screen('stool-aisle'));
      for (let i = 0; i < 4; i++) await lab.clickOn(item('rotate'));
      await lab.step(3);
      if (item('save').disabled || !status()?.includes('Reading stool'))
        found.problems.push('Facing the desk: ' + status());
      pictures.push(await lab.screen('stool-blocked'));
      for (let i = 0; i < 4; i++) await lab.clickOn(item('rotate'));
      await lab.step(3);
      if (item('save').disabled) found.problems.push('Could not turn away from desk');
      // (the glide is a cut under reduced motion, which the lab's pages ask for)
      await lab.reduceMotion(false);
      const start = G.camera.position.clone();
      await lab.clickOn(item('loft'));
      await lab.step(14);
      const mid = G.camera.position.clone();
      const blend = loftThinned().kind?.whole.value;
      if (!blend || blend >= .59) found.problems.push('Loft did not fade during the glide');
      pictures.push(await lab.screen('arrange-fading'));
      await lab.tap(aim(1, -2.75, 2.4));
      if (furnitureNode('stool').position.y) found.problems.push('Placed the stool during the camera move');
      await lab.step(35);
      if (mid.distanceTo(start) < .1 || mid.distanceTo(G.camera.position) < .1) {
        found.problems.push('Floor switch skipped the camera glide');
      }
      await lab.reduceMotion(true);
      await lab.tap(aim(1, -2.25, 2.4));
      await lab.step(4);
      checkSeat(1, -2.25, true);
      if (furnitureNode('stool').position.y !== 2.4) found.problems.push('Reading stool stayed below: ' + status());
      pictures.push(await lab.screen('arrange-loft'));
      if (Math.abs((grid()?.position.y ?? 0) - 2.4) > .02) found.problems.push('Grid missed the loft');
      const stand = HOUSE_OBJECTS.find(o => o.id === 'curioSpot-loft-stand')!;
      await lab.click(aim(4.2, -2.05, 2.98));
      await lab.step(3);
      if (item('ground').textContent !== '↓ To ground')
        found.problems.push('Could not pick the bedside stand: ' + status());
      await lab.clickOn(item('ground'));
      await lab.step(48);
      await lab.tap(aim(-1, 6.25, 0));
      await lab.step(4);
      if (arrow()) found.problems.push('Stool arrow stayed after selection changed');
      if (stand.floor !== 0 || stand.at[1] !== 6.25 || Math.abs(placedSpot('loft-stand').at[1] - .58) > .001) {
        found.problems.push('Stand or curio stayed in the loft: ' + status());
      }
      await lab.clickOn(item('loft'));
      await lab.step(48);
      await lab.tap(aim(-1.25, -2.25, 2.4));
      await lab.step(3);
      if (item('save').disabled || !status().includes('blocked')) found.problems.push('Landing not flagged');
      await lab.clickOn(item('undo'));
      await lab.clickOn(item('ground'));
      await lab.step(48);
      await lab.click(aim(-1, 6.25, .58));
      await lab.clickOn(item('loft'));
      await lab.step(48);
      await lab.tap(aim(4.25, -2, 2.4));
      await lab.step(4);
      if (Number(stand.floor) !== 2.4 || stand.at[0] !== 4.25)
        found.problems.push('Stand did not go upstairs: ' + status());
      await lab.clickOn(item('save'));
      await lab.step(4);
      const kept = readLayout(peekProfile(G.profile.classId, saveSlot())?.furniture?.layout);
      if (!kept?.bedside?.loft || !kept.stool?.loft || !kept.drawers?.stored)
        found.problems.push('Save lost the upper floor');
      if ((innerWidth === 1152 && innerHeight === 648) || (innerWidth === 390 && innerHeight === 844)) {
        const now = Date.now();
        holdShopClock(now);
        G.profile.furnitureOrders = { trestle: now - 10, wing: now + 61500, telescope: now + 220000 };
        await lab.press('KeyH');
        await lab.step(4);
        if (!boxOf(item('shipment')).width) found.problems.push('Missing delivery shortcut');
        pictures.push(await lab.screen('orders-quick'));
        await lab.clickOn(item('more'));
        if (item('deliveries').getAttribute('aria-expanded') !== 'false')
          found.problems.push('Orders opened by default');
        await lab.step(5);
        pictures.push(await lab.screen('orders-folded'));
        await lab.clickOn(item('options'));
        await lab.step(3);
        pictures.push(await lab.screen('orders-options'));
        await lab.clickOn(item('deliveries'));
        const drawing = lab.drawing;
        lab.drawing = true;
        const images = [...document.querySelectorAll<HTMLImageElement>('.ar-orders img')];
        for (let i = 0; i < 90 && images.some(img => !img.naturalWidth); i++) {
          await lab.step(2);
          await window.__labClock.realFrame();
        }
        lab.drawing = drawing;
        if (images.length !== 3 || images.some(img => !img.naturalWidth)) found.problems.push('Missing order pictures');
        await lab.step(5);
        const times = () => [...document.querySelectorAll('.ar-orders b')].map(b => b.textContent).join(',');
        if (times() !== 'Ready,1:02,3:40') found.problems.push('Delivery list ' + times());
        pictures.push(await lab.screen('orders'));
        holdShopClock(now + 62000);
        await lab.step(4);
        if (times() !== 'Ready,Ready,2:38') found.problems.push('Delivery update ' + times());
        await lab.clickOn(item('more'));
        await lab.clickOn(item('shipment'));
        if (item('deliveries').getAttribute('aria-expanded') !== 'true') found.problems.push('Shortcut failed');
        await lab.clickOn(item('more'));
        await lab.clickOn(item('more'));
        if (item('deliveries').getAttribute('aria-expanded') !== 'false' || boxOf(item('snap')).width) {
          found.problems.push('Orders or options stayed expanded');
        }
        await lab.clickOn(item('cancel'));
        if (boxOf(item('discard')).width) await lab.clickOn(item('discard'));
        holdShopClock(null);
      }
      await lab.press('KeyH');
      await lab.step(4);
      // Save the actual two-floor draft, together with the turned curio and finishes.
      const press = async (key: string) => {
        await lab.clickOn(item(key));
        await lab.step(4);
      };
      const shown = arrangementOf(G.profile);
      const first = [...shown.keys()][0];
      if (!first) throw new Error('Missing display curio for layout test');
      keepArrangement(G.profile, shown, new Map([[first, 37]]));
      await press('more');
      await press('finish');
      await press('colour');
      const peacock = [...document.querySelectorAll<HTMLButtonElement>('#arrange .ar-chip')].find(
        b => b.textContent === 'Peacock'
      );
      if (!peacock) throw Error('Missing Peacock swatch');
      await lab.clickOn(peacock);
      await lab.step(4);
      await press('plans');
      const names = ['Dawn room', 'Reading nook', 'Market day'];
      for (const [i, name] of names.entries()) {
        const choice = document.querySelectorAll<HTMLButtonElement>('#arrange .ar-list button')[i];
        await lab.clickOn(choice);
        await lab.step(3);
        const field = document.querySelector<HTMLInputElement>('#arrange input')!;
        field.value = name;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await press('record');
      }
      const savedPlans = plansOf(peekProfile(G.profile.classId, saveSlot())!);
      if (savedPlans.some((p, i) => p?.name !== names[i])) found.problems.push('Lost named home plans');
      pictures.push(await lab.screen('arrange-layouts'));
      await press('plans');
      await press('options');
      await press('reset');
      keepArrangement(G.profile, new Map());
      await press('more');
      await press('plans');
      await press('load');
      await press('load');
      const restored = peekProfile(G.profile.classId, saveSlot())!;
      if (restored.furniture?.layout.palette?.colour !== 1 || !restored.furniture.layout.stool?.loft
        || turnsOf(restored).get(first) !== 37 || arrangementOf(restored).size !== shown.size) {
        found.problems.push('Lost furniture, colours or turned curios on reload');
      }
      await lab.press('KeyH');
      await lab.step(5);
      // Keep the square review strip. The landscape film also shows the ground
      // guide before the click and the settled view on each floor at 30 fps.
      const film = innerWidth === 1280 && innerHeight === 720 && devicePixelRatio === 1;
      if ((film || innerWidth === innerHeight) && lab.captureScreens) {
        await lab.reduceMotion(false);
        try {
          for (const floor of ['loft', 'ground']) {
            const click = film && floor === 'loft' ? 30 : 0;
            for (let i = 0; i < click + (film ? 60 : 30); i++) {
              if (i === click) await lab.clickOn(item(floor));
              await lab.step(2);
              pictures.push(await lab.screenNow('glide-' + floor + '-' + String(i).padStart(2, '0')));
            }
          }
        } finally {
          await lab.reduceMotion(true);
        }
      }
    } finally {
      Object.assign(G.profile, { furniture: original, homePlans, decorShown });
      G.profile.furnitureOrders = initialOrders;
      holdShopClock(null);
      saveProfile(G.profile);
      writeHome();
    }
    return found;
  },
  async pictures() { return pictures; },
  async close(lab) {
    G.profile.furniture = kept;
    saveProfile(G.profile);
    await closeCuriosState(lab);
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
