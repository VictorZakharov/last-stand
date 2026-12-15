// Run the owner controls from the lectern. Read the actual hourglass and both actions after a cross-room drag.
import { HOUSE_OBJECTS } from '../../../../src/data/houses';
import { HOURGLASS } from '../../../../src/data/houses/records';
import { offset, problem } from '../../../../src/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { peekProfile, saveProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { boxOf, middleOf } from '../lab';
import { caught, type Steps } from '../uiKit';
import { closeCuriosState, openCuriosState, SCREEN_CANARY, screenShown } from '../uiScreens';

const item = (id: string) => document.querySelector<HTMLButtonElement>(`#arrange [data-action="${id}"]`)!;
const table = () => HOUSE_OBJECTS.find(o => o.id === 'warTable')!;
const status = () => document.querySelector('#arrange [role=status]')!.textContent;
const aim = (x: number, z: number) => {
  const b = boxOf(document.querySelector('#arrange .ar-plan')!);
  const tall = innerWidth <= 1.2 * innerHeight;
  const scale = Math.min((tall ? b.width : b.height) / 9.9, (tall ? b.height : b.width) / 15.7);
  return {
    x: b.left + b.width / 2 + (tall ? x : z - 3.9) * scale,
    y: b.top + b.height / 2 + (tall ? z - 3.9 : -x) * scale,
  };
};

const STATE: Steps = {
  order: 259,
  async open(lab) {
    await openCuriosState(lab);
    await lab.clickOn(document.querySelector('#curios .cu-arrange')!);
    const draw = lab.drawing;
    lab.drawing = true;
    await lab.step(8);
    lab.drawing = draw;
  },
  async check(canary, lab) {
    const found = await screenShown('arrange', {
      named: 'Arrange Home', root: '#arrange', box: '#arrange .ar-frame',
      controls: '#arrange header button, #arrange footer button, #arrange aside button, #arrange .ar-plan',
      least: 9,
    }, canary, lab);
    if (canary || found.problems.length) return found;
    if (problem({})) found.problems.push('The original furniture layout failed: ' + problem({}));
    const before = table().at;
    await lab.mouseDown(aim(...before));
    await lab.mouseTo(aim(0.75, 2.75));
    await lab.mouseUp(aim(0.75, 2.75));
    await lab.step(4);
    if (table().at[1] !== 2.75) found.problems.push('Table did not reach the living room: ' + status());
    await lab.tap(middleOf(item('rotate')));
    await lab.step(4);
    const expected = offset({ x: 0.75, z: 2.75, turn: 1 }, HOURGLASS.x, HOURGLASS.z);
    const glass = HOUSE_OBJECTS.find(o => o.id === 'hourglass')!;
    const pivot = G.arena.rooms.records.hourglass!.pivot.getWorldPosition(new Vec3());
    for (const [x, z] of [glass.at, [pivot.x, pivot.z]]) {
      if (Math.hypot(x - expected[0], z - expected[1]) > 0.002) {
        found.problems.push(`Hourglass at ${x}, ${z} instead of ${expected.join(', ')}. ${status()}`);
      }
    }
    await lab.clickOn(item('undo'));
    await lab.clickOn(item('redo'));
    await lab.click(aim(-1.4, 0));
    await lab.step(3);
    if (!item('save').disabled || table().at[1] !== 2.75) found.problems.push('Allowed the table on the stairs');
    await lab.clickOn(item('cancel'));
    await lab.step(3);
    if (table().at[1] !== before[1]) found.problems.push('Cancel kept a draft');
    await lab.press('KeyH');
    await lab.step(4);
    if (boxOf(item('save')).width < 1) found.problems.push('H did not reopen the editor');
    const original = G.profile.furniture;
    try {
      await lab.clickOn(item('drawers'));
      await lab.clickOn(item('store'));
      await lab.clickOn(item('war'));
      await lab.tap(aim(0.75, 2.75));
      await lab.step(4);
      await lab.clickOn(item('save'));
      await lab.step(4);
      const saved = peekProfile(G.profile.classId, saveSlot())?.furniture?.layout;
      if (saved?.war?.z !== 2.75 || !saved.drawers?.stored) found.problems.push('Save lost a move or storage');
      await lab.press('KeyH');
      await lab.step(4);
      await lab.clickOn(item('reset'));
      if (table().at[1] !== before[1]) found.problems.push('Reset did not restore the original layout');
      await lab.clickOn(item('undo'));
      if (table().at[1] !== 2.75) found.problems.push('Undo after reset lost the saved layout');
    } finally {
      G.profile.furniture = original;
      saveProfile(G.profile);
      writeHome();
    }
    return found;
  },
  close: closeCuriosState,
  canary: caught(SCREEN_CANARY),
};
export default STATE;
