// The host's launch buttons share the same space as a guest's single action.
// Check the kit's drawn boxes, since the markup alone won't reveal a stretched gap.
import { backToWarTable, leaveRoom } from '../../../../src/game/rooms';
import { chooseWarTable, setWarMode, warMode } from '../../../../src/game/warTable';
import { role, type Role } from '../../../../src/net/role';
import { G } from '../../../../src/state';
import { selectTraining } from '../../../../src/ui/menus';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf } from '../lab';
import { caught, type Steps } from '../uiKit';
import { mouseBack, touchMode } from '../uiTouch';
import { cardChecked, closeCard, openCard } from '../uiVillageCard';

let previous: Role;
let mode: ReturnType<typeof warMode>;
const separated = 'War Table launch buttons separated';

const STATE: Steps = {
  order: 178,
  async open(lab) {
    previous = role.current;
    mode = warMode();
    backToWarTable(G.player.slot);
    await lab.until(() => G.arena.room === 'records', 900, 'War Table room did not open');
    role.current = 'host';
    chooseWarTable(true);
    setWarMode('custom');
    selectTraining(true);
    await openCard(lab, 'warTable');
    await lab.step(12);
  },
  async check(canary, lab) {
    const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
    const solo = document.getElementById('war-solo')!;
    const party = document.getElementById('btn-start')!;
    const found = await cardChecked(lab, 'warTable', false);
    const group = solo.parentElement!;
    if (canary) group.before(solo);
    try {
      for (const [width, height] of [[1024, 700], [1920, 1080], [628, 545], [844, 390], [1180, 820], [820, 1180]]) {
        await lab.showOn({ width, height, ratio: 1 });
        if (width === 844) await touchMode(lab);
        await lab.step(4);
        const left = boxOf(solo);
        const right = boxOf(party);
        const gap = right.left - left.right;
        const label = `${width}x${height} gap ${gap.toFixed(1)} px`;
        found.lines.push(label);
        if (!left.width || !right.width || Math.abs(left.width - right.width) > 1 ||
            Math.abs(left.top - right.top) > 1 || gap < 1 || gap > 12 * uiScales.ui) {
          found.problems.push(`${separated} at ${label}`);
        }
        const card = await cardChecked(lab, 'warTable', false);
        found.problems.push(...card.problems.map(problem => `${label} ${problem}`));
      }
    } finally {
      if (canary) group.prepend(solo);
      await mouseBack(lab);
      await lab.showOn(original);
      await lab.step(4);
    }
    return found;
  },
  canary: caught({ name: separated, what: 'solo placed outside the button row' }),
  close() {
    role.current = previous;
    setWarMode(mode);
    chooseWarTable(false);
    closeCard();
    leaveRoom(true);
  },
};
export default STATE;
