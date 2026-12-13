// Reach each game through the speaker's replies. Check a legal worker reply and the return to work, too.
import { PLAYERS, offDuty, type Villager } from '../../../src/chess/villagers';
import { squareAt } from '../../../src/chess/rules';
import { chessMatch, moveMatch } from '../../../src/net/chessMatch';
import { openTalk } from '../../../src/ui/screens/talk/talk';
import { visiting } from '../../../src/world/chessVisit';
import { chessSkin } from '../../../src/world/chessSkins';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { goInto, goOut, SETTLE, standAt } from './decorStand';
import { SCREEN_CANARY, screenShown } from './uiScreens';
import { caught, type Steps } from './uiKit';
import { realWait } from './lab';

export function villagerGame(id: Villager, travel = false): Omit<Steps, 'order'> {
  const p = PLAYERS[id];
  let start: [number, number, number];
  function answer(text: string) {
    const button = [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')].find(b => b.textContent?.includes(text));
    if (!button) throw new Error('Missing chess reply ' + text);
    button.click();
  }
  return {
    async open(lab) {
      start = [G.player.pos.x, G.player.pos.z, G.player.facing];
      await goInto(lab, p.home);
      const speaker = villageObject(p.speaker)!;
      await standAt(lab, ...speaker.stand, Math.PI);
      openTalk(p.speaker);
      answer('Chess');
      answer(travel ? 'Meet at the tavern' : id === 'bertram' ? 'Play Bertram' : id === 'odo' ? 'Play here' : 'Grab the chair');
      if (!offDuty(id)) throw new Error(p.name + ' is still on duty');
      if (travel) {
        await goOut(lab);
        const root = id === 'odo' ? G.arena.rooms.merchant.odo!()!.root : G.arena.rooms.library.folk!()!.root;
        await lab.until(() => root.parent === G.scene && root.visible, 650, p.name + ' never came outside');
        const before = root.position.clone();
        await lab.step(60);
        if (root.position.distanceTo(before) < 0.7 || !offDuty(id)) throw new Error(p.name + ' did not walk to the inn');
        await goInto(lab, 'tavern');
      }
      await lab.until(() => chessMatch()?.visitor?.id === id, travel ? 2700 : 650, p.name + ' never started');
      const m = chessMatch()!;
      if (!visiting()?.seated || m.ghost !== p.level || (chessSkin()?.owner ?? 'bertram') !== id) {
        throw new Error(p.name + ' has the wrong seat, board or strength');
      }
      await lab.until(() => G.player.sitting.sat, 150, 'Could not sit opposite ' + p.name);
      if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Could not play e4 against ' + p.name);
      // Yield the browser thread to the worker's message between runs of simulated frames.
      for (let i = 0; i < 90 && m.game.moves.length < 2; i++) {
        await lab.step(6);
        await realWait(25);
      }
      if (m.game.moves.length !== 2) throw new Error(p.name + ' never answered e4');
      // The automatic top view starts as the reply begins to glide, on the next board update.
      await lab.step(SETTLE * 4);
      document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
      await lab.step(SETTLE * 6);
    },
    async close(lab) {
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      resign.click();
      resign.click();
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await lab.step(SETTLE);
      if (offDuty(id) || visiting() || chessMatch()) throw new Error(p.name + ' did not return to work');
      await goOut(lab);
      await standAt(lab, ...start);
    },
    check: (canary, lab) => screenShown('chess', {
      named: p.name + ' playing chess', root: '#chess', box: '#chess .ch-box',
      controls: '#chess .ch-view, #chess .btn', least: 7, also: ['#chess .ch-them', '#chess .ch-us'],
    }, canary, lab),
    canary: caught(SCREEN_CANARY),
  };
}
