// Bram's real offer on a short delivery day. Turn both pages and close the
// book using the same controls as a player, with the camera inside the keep.
import { heldHour, holdHour } from '../../../../src/game/clock';
import { enterRoom, leaveRoom } from '../../../../src/game/rooms';
import { objectNear, villageObject } from '../../../../src/game/village';
import { G } from '../../../../src/state';
import { idOpen } from '../../../../src/ui/domCache';
import { closeLedger } from '../../../../src/ui/screens/ledger/ledger';
import { closeTalk, talkOffered, talkOpen } from '../../../../src/ui/screens/talk/talk';
import { aloftAt, setAloft } from '../../../../src/world/ground';
import { stand, useByE, viewAs } from '../houses';
import { boxOf, type Lab, type Pictured } from '../lab';
import { builtFirst } from '../roomsEntered';
import { caught, type Steps } from '../uiKit';
import { SCREEN_CANARY, screenShown } from '../uiScreens';

/** Open Bram's ledger, verify both pages and optionally capture the interaction. */
export function ledgerState(film: boolean): Omit<Steps, 'order'> {
  let previous: number | null;
  const pictures: Pictured[] = [];
  const requirePage = (selector: string, n: number) => {
    if (!idOpen('castle-ledger') || document.querySelectorAll('#castle-ledger ' + selector).length !== n)
      throw Error('Expected ' + n + ' visible ledger rows for ' + selector);
  };
  async function watch(lab: Lab, count: number) {
    if (!film) return lab.step(12);
    for (let i = 0; i < count; ++i) {
      await lab.step(3);
      pictures.push(await lab.screenNow('ledger-' + String(pictures.length).padStart(3, '0')));
    }
  }
  return {
    async open(lab) {
      previous = heldHour();
      holdHour(10.15);
      pictures.length = 0;
      await viewAs(lab, 'third');
      await builtFirst(lab, 'castleKeep');
      enterRoom('castleKeep');
      await lab.until(() => G.arena.room === 'castleKeep', 600, 'Keep did not open');
      await lab.step(30);
      const bram = villageObject('quartermaster')!;
      setAloft(aloftAt(bram.floor ?? 0));
      await lab.step(120);
      // His mark follows his work and can fall on the bench. Approach the open
      // side of the station, checking the game's E prompt before speaking.
      for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
        await stand(lab, [bram.at[0] + 1.5 * Math.sin(a), bram.at[1] + 1.5 * Math.cos(a)], a + Math.PI);
        if (objectNear() === bram) break;
      }
      const problems: string[] = [];
      await useByE(lab, bram, problems);
      if (problems.length || !talkOpen() || talkOffered()[0]?.act !== 'ledger')
        throw Error('No ledger at Bram’s station. ' + problems.join(' ') + JSON.stringify({
          mode: G.mode, menu: G.menuOpen, room: G.arena.room, at: bram.at, floor: bram.floor, away: bram.away?.(),
          hero: [G.player.pos.x, G.player.pos.y, G.player.pos.z], talk: talkOpen(), action: talkOffered()[0]?.act,
        }));
      await watch(lab, 50);
      if (!film) {
        await lab.step(65);
        pictures.push(await lab.screen('bram-offer'));
      }
      await lab.clickOn(document.querySelector('#talk [data-reply="0"]')!);
      await watch(lab, 50);
      requirePage('.qm-row:not(.qm-key)', 7);
    },
    async check(canary, lab) {
      const result = await screenShown('ledger', {
        named: 'Bram’s ledger', root: '#castle-ledger', box: '.qm-book', controls: '#castle-ledger button',
        least: 4, also: ['#qm-title', '.qm-paper', '.qm-task'],
      }, canary, lab);
      for (const control of document.querySelectorAll('#castle-ledger button')) {
        if (boxOf(control).height < 30) result.problems.push('Small button ' + control.textContent);
      }
      if (!document.querySelector('.qm-warn')) result.problems.push('Missing reserve alert');
      if (!film) pictures.push(await lab.screen('bram-stores'));
      await lab.clickOn(document.querySelector('#castle-ledger [data-page="1"]')!);
      await watch(lab, 50);
      requirePage('.qm-line', 3);
      if (!film) pictures.push(await lab.screen('bram-orders'));
      await lab.step(1, () => ({ keys: ['arrowright'] }));
      await watch(lab, 50);
      requirePage('.qm-line', 8);
      if (!film) {
        pictures.push(await lab.screen('bram-journal'));
        await lab.step(1, () => ({ keys: ['1'] }));
        await lab.step(4);
        requirePage('.qm-row:not(.qm-key)', 7);
      }
      return result;
    },
    pictures: async () => pictures,
    async close(lab) {
      await lab.step(1, () => ({ keys: ['escape'] }));
      await watch(lab, 25);
      const stayed = idOpen('castle-ledger') || talkOpen();
      closeLedger();
      closeTalk();
      leaveRoom(true, true);
      holdHour(previous);
      if (stayed) throw Error('Escape failed to leave Bram’s ledger');
    },
    canary: caught(SCREEN_CANARY),
  };
}

const STATE: Steps = {
  ...ledgerState(false),
  order: 191,
};
export default STATE;
