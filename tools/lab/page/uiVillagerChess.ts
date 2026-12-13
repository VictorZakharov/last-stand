// Reach each game through the speaker's replies. Check a legal worker reply and the return to work, too.
import { PLAYERS, offDuty, type Villager } from '../../../src/chess/villagers';
import { squareAt } from '../../../src/chess/rules';
import { useOf } from '../../../src/game/villageUses';
import { pieceOn, piecesMoving, chessTable } from '../../../src/world/chessTable';
import { chessMatch, moveMatch, myRating } from '../../../src/net/chessMatch';
import { openTalk } from '../../../src/ui/screens/talk/talk';
import { visiting } from '../../../src/world/chessVisit';
import { chessSkin } from '../../../src/world/chessSkins';
import { G } from '../../../src/state';
import { walkPath } from '../../../src/world/walkPath';
import { Ray, Vec3 } from '../../../src/engine/api/index.ts';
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
        if (id === 'odo') {
          G.player.sits = true; // The lab disables ordinary sitting on boot.
          const seat = chessTable()!.seats.w;
          G.player.sitting.point(G.player, new Ray(new Vec3(seat.ax, 1.4, seat.az), new Vec3(0, -1, 0)), 0.1, true);
          if (!G.player.sitting.ask()) throw new Error('Chair did not accept Sit');
          await lab.until(() => G.player.sitting.sat, 480, 'Manual sit failed');
        }
        useOf(board.use).use(board);
        const names = [...document.querySelectorAll<HTMLElement>('#chess .ch-name')];
        if (names[0]?.textContent !== p.name || names[1]?.textContent !== 'Invite a friend' ||
            document.querySelector('#chess .ch-ghost')) throw new Error('Wrong opponents in ' + p.home);
        names[0].click();
        if (id === 'odo') G.player.sits = false;
      } else {
        const speaker = villageObject(p.speaker)!;
        await standAt(lab, ...speaker.stand, Math.PI);
        openTalk(p.speaker);
        answer('Chess');
        if (document.querySelector('#talk')!.textContent?.includes('Meet at the tavern')) throw new Error('Away game offered');
        answer(id === 'bertram' ? 'Play Bertram' : id === 'odo' ? 'Play Odo' : 'Play Hollis');
      }
      if (!offDuty(id)) throw new Error(p.name + ' is still on duty');
      const entry = chessTable()!.seats.w.entry!;
      const route = walkPath(G.player.pos.x, G.player.pos.z, entry.x, entry.z, G.player.radius);
      if (id === 'hollis') {
        const rounds = G.arena.rooms.library.rounds!()!;
        for (const beat of ['drawing his chair out', 'drawing his chair in']) {
          await lab.until(() => rounds.doing === beat, 2200, 'Missed ' + beat);
        }
      }
      await lab.until(() => !!chessMatch()?.visitor || !visiting() || !!visiting()?.returning, 2100, p.name + ' never started');
      if (!chessMatch()?.visitor) throw new Error(p.name + ' lost seat at ' + G.player.pos.x + ',' + G.player.pos.z
        + ' on ' + JSON.stringify(route) + ' after ' + visiting()?.elapsed + ' s');
      const m = chessMatch()!;
      if (!visiting()?.seated || m.ghost !== p.level || (chessSkin()?.owner ?? 'bertram') !== id) {
        throw new Error(p.name + ' has the wrong seat, board or strength');
      }
      await lab.until(() => G.player.sitting.sat, 150, 'Could not sit opposite ' + p.name);
      if (G.player.sitting.seat !== chessTable()?.seats.w || !G.player.sitting.guided) throw new Error('Wrong chair');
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
      await lab.until(() => hand.holding, 100, 'No pickup');
      if (hand.bend > 0.41 || hand.distance > 0.032) throw new Error(p.name + ' grip at pickup: ' + hand.distance);
      await lab.step(10);
      if (!hand.holding || hand.bend > 0.41 || hand.distance > 0.032) throw new Error(p.name + ' grip in motion: ' + hand.distance);
      if (!direct) {
        await lab.step(SETTLE * 8);
        document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
        await lab.step(SETTLE * 6);
      }
    },
    async close(lab) {
      await lab.until(() => !piecesMoving() && !visiting()?.reach.busy, 240, 'Move never finished');
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      resign.click();
      resign.click();
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await lab.step(6);
      if (!offDuty(id) || !G.player.sitting.under || !piecesMoving()) throw new Error('Skipped return or board reset');
      await lab.until(() => !visiting() && !G.player.sitting.under && !piecesMoving(), 2000, p.name + ' never got back');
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

export function homeGame(picker = false): Omit<Steps, 'order'> {
  let before = 0;
  return {
    async open(lab) {
      await goInto(lab, 'home');
      const board = villageObject('homeChess')!;
      await standAt(lab, ...board.stand, Math.PI);
      before = myRating().rating;
      useOf('chess').use(board);
      const stops = document.querySelectorAll<HTMLElement>('#chess .ch-stop');
      if (stops.length !== 4) throw new Error('Missing Wisp levels');
      for (const [i, score] of [500, 900, 1300, 1800].entries()) {
        stops[i].click();
        if (!stops[i].textContent?.includes(String(score)) ||
            !document.querySelector('#chess .ch-ghost-what')?.textContent?.includes('Est. ' + score)) throw new Error('Missing Wisp score ' + score);
      }
      stops[1].click();
      if (picker) { await lab.step(SETTLE * 6); return; }
      document.querySelector<HTMLElement>('#chess .ch-ghost-play')!.click();
      await lab.until(() => G.player.sitting.sat, 500, 'Practice chair was never taken');
      const m = chessMatch();
      if (!m?.practice || m.ghost !== 'shade' || chessSkin()?.owner !== 'home' || !G.player.sitting.sat) {
        throw new Error(`Expected Wisp practice: ${m?.practice} ${m?.ghost} ${chessSkin()?.owner} ${G.arena.room}`);
      }
      if (!moveMatch(squareAt('e2'), squareAt('e4'))) throw new Error('Practice move rejected');
      for (let i = 0; i < 90 && m.game.moves.length < 2; i++) { await lab.step(6); await realWait(25); }
      if (m.game.moves.length !== 2) throw new Error('Wisp never answered');
      await lab.until(() => !piecesMoving(), 200, 'Practice move held');
      document.querySelector<HTMLElement>('#chess [data-view="top"]')!.click();
      await lab.step(SETTLE * 6);
    },
    async close(lab) {
      if (picker) {
        document.querySelector<HTMLElement>('#chess .ch-close')!.click();
        await goOut(lab);
        return;
      }
      const resign = document.querySelector<HTMLElement>('#chess .ch-b2')!;
      resign.click();
      resign.click();
      if (myRating().rating !== before || chessMatch()?.settled !== '') throw new Error('Practice settled as rated or paid');
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await lab.until(() => !G.player.sitting.under, 300, 'Still seated');
      await goOut(lab);
    },
    check: (canary, lab) => screenShown('chess', {
      named: 'Wisp practice', root: '#chess', box: '#chess .ch-box',
      controls: picker ? '#chess .ch-stop, #chess .ch-ghost-play, #chess .ch-view' : '#chess .ch-view, #chess .btn',
      least: picker ? 9 : 7, also: picker ? ['#chess .ch-level'] : ['#chess .ch-them', '#chess .ch-us'],
    }, canary, lab),
    canary: caught(SCREEN_CANARY),
  };
}
