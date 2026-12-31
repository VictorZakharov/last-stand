// Keep the scene, jaw and effects bus on the same clock. The controls trigger every line.
import { addressing, hush, speaking, speechPose } from '../../../src/audio/speech';
import { PLAYERS, type Villager } from '../../../src/chess/villagers';
import { effectsOutput } from '../../../src/core/audio';
import { villageObject } from '../../../src/game/village';
import { chessMatch } from '../../../src/net/chessMatch';
import { G } from '../../../src/state';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import { requestGame } from '../../../src/ui/screens/chess/visit';
import { visiting } from '../../../src/world/chessVisit';
import { goInto, standAt } from './decorStand';
import { realWait, type Lab } from './lab';
import { toVillage } from './village';
import { recordWalk } from './walkClip';

/** Record the end of a chess game with speech and effects in sync. */
export async function filmExit(lab: Lab, id: Villager, canary: boolean) {
  const { name, home } = PLAYERS[id];
  const who = id === 'hollis' ? 'scholar' : id;
  const click = (selector: string) => {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button || button.disabled || button.closest('.hidden')) throw new Error('Missing control ' + selector);
    button.click();
  };
  const clock = window.__labClock;
  const result = await recordWalk(lab, effectsOutput(), async () => {
    if (G.mode !== 'menu') await toVillage(lab);
    await lab.reduceMotion(false);
    await lab.useView('third');
    await goInto(lab, home);
    document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
    const board = villageObject(id === 'bertram' ? 'chessTable' : home + 'Chess')!;
    await standAt(lab, ...board.stand, Math.PI);
    requestGame(id);
    await lab.until(() => chessOpen() && chessMatch()?.visitor?.id === id, 2400, name + ' missed game');
    await lab.step(1, () => ({ keys: ['4'] }));
    await lab.step(70);
    lab.drawing = true;
    await lab.step(6);
    for (let i = 0; i < 160 && speaking(); i++) {
      await lab.step(2);
      await realWait(32);
    }
    if (speaking() || !visiting()?.seated || !G.player.sitting.sat) throw new Error('Opening not settled');
  }, async () => {
    const start = clock.realNow(), time = () => (clock.realNow() - start) / 1000;
    const lines: string[] = [], problems: string[] = [];
    let previous = start;
    const mark = (s: string) => lines.push(name + ' ' + time().toFixed(2) + ' s ' + s);
    async function frame() {
      const now = clock.realNow();
      clock.frame = Math.min(50, Math.max(1, now - previous));
      previous = now;
      await lab.step(1);
      await realWait(Math.max(1, 1000 / 30 - (clock.realNow() - now)));
    }
    async function hold(seconds: number) {
      const end = time() + seconds;
      while (time() < end) await frame();
    }
    async function reply(label: string) {
      mark(label);
      const at = time();
      let mouth = 0, heard = 0;
      while (speaking('chess') && time() < at + 7) {
        if (addressing(who)) {
          mouth = Math.max(mouth, speechPose(who).open);
          heard++;
        }
        await frame();
      }
      const silent = heard < 4 || mouth < .1 || speaking('chess');
      if (silent !== (canary && label === 'resign')) problems.push(label + ' unexpected playback');
      mark(label + ' finished, voiced frames ' + heard + ', jaw ' + mouth.toFixed(2));
      await hold(.45);
    }
    // The greeting can finish between frames. The first drawn frame then starts
    // the opening remark, so let it finish before pressing Resign.
    await hold(1.15);
    while (speaking() && time() < 7) await frame();
    mark('opening settled');
    click('#chess .ch-b2');
    await hold(.95);
    if (chessMatch()?.phase !== 'playing') throw new Error('Missing confirmation');
    click('#chess .ch-b2');
    if (chessMatch()?.game.ending?.why !== 'resigned') throw new Error('No resignation');
    if (canary) hush('chess');
    const chair = G.player.sitting.seat;
    const checkSeat = () => {
      if (!G.player.sitting.sat || G.player.sitting.seat !== chair) throw new Error('Lost chair at ' + time());
    };
    await reply('resign');
    checkSeat();
    click('#chess .ch-close');
    await reply('leave');
    if (!chessOpen() || chessMatch() || !document.querySelector('#chess .ch-card')) problems.push('Lost picker');
    await hold(.8);
    checkSeat();
    if (id === 'bertram') {
      // Open Friends from outside a party, keeping the health check on the local link.
      const url = location.href;
      history.replaceState(history.state, '', location.pathname + '?net=local');
      try {
        mark('Friends');
        click('#chess .ch-list .ch-card:last-child');
        await hold(2.25);
        if (chessOpen() || !document.querySelector('#coop:not(.hidden)')) throw new Error('Missing Friends');
        checkSeat();
        click('#btn-coop-close');
      } finally { history.replaceState(history.state, '', url); }
      await hold(1.2);
      if (!chessOpen()) throw new Error('Friends lost picker');
      mark('four players');
      click('#chess [data-mode="four"]');
      await hold(1.45);
      click('#chess .ch-card');
      await hold(1.75);
      click('#chess .ch-b1');
      await hold(.85);
      click('#chess [data-mode="duel"]');
      await hold(1);
    }
    checkSeat();
    click('#chess .ch-x');
    await hold(1.65);
    if (chessOpen() || G.player.sitting.under) problems.push('Did not leave the table');
    return { text: lines.join('\n'), problems };
  });
  return { text: result.text, problems: result.problems, clips: { [id]: result.clip } };
}
