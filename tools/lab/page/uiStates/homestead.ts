// The full door list. The paired training check exercises the invitations over the wire.
import { invitations } from '../../../../src/game/home';
import { ownRecords } from '../../../../src/game/rooms';
import { closeHomestead, homesteadOpen, showHomestead } from '../../../../src/ui/screens/homestead/homestead';
import { middleOf } from '../lab';
import { mouseBack } from '../uiTouch';
import { caught, type Steps } from '../uiKit';
import { SCREEN_CANARY, screenShown } from '../uiScreens';

const guests = ['Rowan', 'Bramblewood', 'Ash'];
const STATE: Steps = {
  order: 257,
  async open(lab) {
    for (const name of guests)
      invitations.set(name, {
        name,
        entry: 1,
        exhibits: { active: 'mage', outfits: [] },
        layout: {},
        records: ownRecords(),
        guests: new Set(),
        pieces: new Map(),
        turns: new Map(),
        circlet: false,
        medallion: false,
        charge: 0,
      });
    showHomestead('door');
    await lab.step(16);
  },
  async close(lab) {
    closeHomestead();
    for (const name of guests) invitations.delete(name);
    await lab.step(2);
  },
  async check(canary, lab) {
    const found = await screenShown('homestead', {
      named: 'Homestead', root: '#homestead', box: '#homestead .home-box', controls: '#homestead button', least: 5,
    }, canary, lab);
    // A withdrawn invitation must never shift someone else under the same key.
    invitations.delete(guests[1]);
    await lab.step(3);
    await lab.press('Digit3');
    await lab.step(2);
    const rows = document.querySelectorAll<HTMLButtonElement>('#home-rows button');
    if (!homesteadOpen() || !rows[2]?.disabled || !rows[3]?.textContent?.includes(guests[2])) {
      found.problems.push('homestead: revoked choice moved or entered another home');
    }
    if (homesteadOpen()) {
      await lab.tap(middleOf(document.querySelector('#homestead .home-close')!));
      await lab.step(3);
      if (homesteadOpen()) found.problems.push('homestead: tap did not cancel');
      await mouseBack(lab);
    }
    return found;
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
