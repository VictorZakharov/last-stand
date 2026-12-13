// Reach each game through the speaker's replies. Check a legal worker reply and the return to work, too.
import { PLAYERS, offDuty, type Villager } from '../../../src/chess/villagers';
import { squareAt } from '../../../src/chess/rules';
import { useOf } from '../../../src/game/villageUses';
import { pieceOn } from '../../../src/world/chessTable';
import { chessMatch, moveMatch, myRating } from '../../../src/net/chessMatch';
import { openTalk } from '../../../src/ui/screens/talk/talk';
import { visiting } from '../../../src/world/chessVisit';
import { chessSkin } from '../../../src/world/chessSkins';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { goInto, goOut, SETTLE, standAt } from './decorStand';
import { SCREEN_CANARY, screenShown } from './uiScreens';
import { caught, type Steps } from './uiKit';
import { realWait } from './lab';

export function villagerGame(id: Villager, direct = false): Omit<Steps, 'order'> {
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
      const board = villageObject(p.home === 'tavern' ? 'chessTable' : p.home + 'Chess')!;
      if (!board || !pieceOn(squareAt('e2')) || (chessSkin()?.owner ?? 'bertram') !== id) throw new Error('Board missing before game');
      if (direct) {
        await standAt(lab, ...board.stand, Math.PI);
        useOf(board.use).use(board);
        if (id === 'bertram') {
          if (document.querySelector('#chess .ch-stops')?.textContent?.includes('Wisp')) throw new Error('Wisp offered at the tavern');
          const ask = [...document.querySelectorAll<HTMLElement>('#chess .ch-name')].find(n => n.textContent === 'Bertram');
          if (!ask) throw new Error('No Bertram at the tavern table');
          ask.click();
        }
      } else {
        const speaker = villageObject(p.speaker)!;
        await standAt(lab, ...speaker.stand, Math.PI);
        openTalk(p.speaker);
        answer('Chess');
        if (document.querySelector('#talk')!.textContent?.includes('Meet at the tavern')) throw new Error('Away game offered');
        answer(id === 'bertram' ? 'Play Bertram' : id === 'odo' ? 'Play Odo' : 'Play Hollis');
      }
      if (!offDuty(id)) throw new Error(p.name + ' is still on duty');
      if (id === 'hollis') {
        const rounds = G.arena.rooms.library.rounds!()!;
        for (const beat of ['drawing his chair out', 'drawing his chair in']) {
          await lab.until(() => rounds.doing === beat, 2200, 'Missed ' + beat);
        }
      }
      await lab.until(() => chessMatch()?.visitor?.id === id, 1700, p.name + ' never started');
      const m = chessMatch()!;
      if (!visiting()?.seated || m.ghost !== p.level || (chessSkin()?.owner ?? 'bertram') !== id) {
        throw new Error(p.name + ' has the wrong seat, board or strength');
      }
      await lab.until(() => G.player.sitting.sat, 150, 'Could not sit opposite ' + p.name);
      if (direct) {
        document.querySelector<HTMLElement>('#chess [data-view="seat"]')!.click();
        await lab.step(SETTLE * 6);
      }
      if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Could not play e4 against ' + p.name);
      // Yield the browser thread to the worker's message between runs of simulated frames.
      for (let i = 0; i < 90 && m.game.moves.length < 2; i++) {
        await lab.step(6);
        await realWait(25);
      }
      if (m.game.moves.length !== 2) throw new Error(p.name + ' never answered e4');
      const hand = visiting()!.reach;
      if (!hand.holding || hand.distance > 0.032) throw new Error(p.name + ' grip at pickup: ' + hand.distance);
      await lab.step(10);
      if (!hand.holding || hand.distance > 0.032) throw new Error(p.name + ' grip in motion: ' + hand.distance);
      if (!direct) {
        await lab.step(SETTLE * 8);
        document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
        await lab.step(SETTLE * 6);
      }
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

export function homeGame(): Omit<Steps, 'order'> {
  let before = 0;
  return {
    async open(lab) {
      await goInto(lab, 'home');
      const board = villageObject('homeChess')!;
      await standAt(lab, ...board.stand, Math.PI);
      before = myRating().rating;
      useOf('chess').use(board);
      await lab.until(() => G.player.sitting.sat, 180, 'Practice chair was never taken');
      const m = chessMatch();
      if (!m?.practice || m.ghost !== 'wisp' || chessSkin()?.owner !== 'home' || !G.player.sitting.sat) {
        throw new Error(`Expected Wisp practice: ${m?.practice} ${m?.ghost} ${chessSkin()?.owner} ${G.arena.room}`);
      }
      if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Practice move rejected');
      for (let i = 0; i < 90 && m.game.moves.length < 2; i++) { await lab.step(6); await realWait(25); }
      if (m.game.moves.length !== 2) throw new Error('Wisp never answered');
      await lab.step(SETTLE * 6);
      document.querySelector<HTMLElement>('#chess [data-view="seat"]')!.click();
      await lab.step(SETTLE * 6);
    },
    async close(lab) {
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      resign.click();
      resign.click();
      if (myRating().rating !== before || chessMatch()?.settled !== '') throw new Error('Practice settled as rated or paid');
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await goOut(lab);
    },
    check: (canary, lab) => screenShown('chess', {
      named: 'Wisp practice', root: '#chess', box: '#chess .ch-box',
      controls: '#chess .ch-view, #chess .btn', least: 7, also: ['#chess .ch-them', '#chess .ch-us'],
    }, canary, lab),
    canary: caught(SCREEN_CANARY),
  };
}
