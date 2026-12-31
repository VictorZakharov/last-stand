// Follow Guests from the real party card. Toggle a key in both directions
// while the invited row and the long partner tag are next to one another.
import { guests } from '../../../../src/game/home';
import { closeHomestead, homesteadOpen } from '../../../../src/ui/screens/homestead/homestead';
import { middleOf } from '../lab';
import { closeCoopRoom, openCoopRoom } from '../uiCoopRoom';
import { mouseBack } from '../uiTouch';
import { caught, type Steps } from '../uiKit';
import { SCREEN_CANARY, screenShown } from '../uiScreens';

const STATE: Steps = {
  order: 258,
  async open(lab) {
    await openCoopRoom(lab, true);
    await lab.tap(middleOf(document.querySelector('#coop .coop-guests')!));
    await lab.step(20);
    await lab.press('Digit1');
    await lab.step(10);
  },
  async close(lab) {
    closeHomestead();
    guests.clear();
    closeCoopRoom();
    await mouseBack(lab);
    await lab.step(2);
  },
  async check(canary, lab) {
    const found = await screenShown('homeGuests', {
      named: 'Invite guests', root: '#homestead', box: '#homestead .home-box', controls: '#homestead button', least: 3,
    }, canary, lab);
    const row = document.querySelector<HTMLButtonElement>('#home-rows .home-row.invited');
    if (!row || !guests.has('lab-peer-0') || row.querySelector('.home-action')?.textContent !== 'Revoke') {
      found.problems.push('homeGuests: first key did not invite the host');
    } else {
      await lab.tap(middleOf(row.querySelector('.home-action')!));
      await lab.step(5);
      if (
        !homesteadOpen() ||
        guests.size ||
        !row.isConnected ||
        row.querySelector('.home-action')?.textContent !== 'Invite'
      ) {
        found.problems.push('homeGuests: tapping Revoke did not release the key in place');
      }
    }
    return found;
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
