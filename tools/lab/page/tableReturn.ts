// Start through the actual War Table so main remembers where the run began.
// End a Gauntlet with its normal results screen, or hold Abandon over a live Custom Battle.
import { G } from '../../../src/state';
import { trialOver } from '../../../src/game/run';
import { ABANDON_HOLD_MS } from '../../../src/ui/menus';
import { RUN } from '../../../src/data/balance';
import { tableCover } from '../../../src/ui/warTableTransition';
import { openCustomBattle } from './customBattle';
import { middleOf, realWait, type Lab, type Pictured, type Report } from './lab';

/** Start at the War Table and verify the return after the run. */
export async function tableReturn(lab: Lab, canary: boolean, film = false): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const inBattle = () => G.mode === 'run';
  const click = (selector: string) => lab.clickOn(document.querySelector<HTMLElement>(selector)!);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  async function measure(route: 'win' | 'abandon' | 'reduced', target: 'menu' | 'run') {
    const direction = target === 'run' ? 'entry' : 'return', label = route + ' ' + direction;
    const [departure, arrival] = target === 'run' ? ['table-out', 'battle-in'] : ['departing', 'arriving'];
    let before = 0, after = 0, covered = false, largest = 0, last = 0;
    for (let frame = 0; frame < 120; frame++) {
      await lab.step(1);
      const arrived = G.mode === target, alpha = tableCover();
      if (route === 'win' && film && frame % 3 === 0)
        moments.push(await lab.screenNow(direction + '-' + String(frame / 3).padStart(3, '0')));
      largest = Math.max(largest, Math.abs(alpha - last));
      last = alpha;
      if (route === 'reduced') {
        if (!arrived || alpha) problems.push(label + ': reduced motion delayed the switch');
        break;
      }
      if (arrived && !covered) {
        covered = true;
        if (alpha < 0.999) problems.push(label + ': exposed the scene change');
      }
      if (arrived && !alpha) break;
      if (alpha > 0 && alpha < 1) {
        if (arrived) after++; else before++;
        if (route === 'win' && (arrived ? after === 24 : before === 12))
          moments.push(await lab.screenNow(arrived ? arrival : departure));
      }
    }
    lines.push(`${label}: ${before} frames out, ${after} in, largest opacity step ${largest.toFixed(3)}`);
    if (route !== 'reduced' && (!covered || before < 10 || after < 20 || largest > 0.12))
      problems.push(label + ': abrupt or absent fade');
  }

  for (const route of ['win', 'abandon', 'reduced'] as const) {
    // Canary forces an instant cut where the win check expects a fade.
    await lab.reduceMotion(route === 'reduced' || (canary && route === 'win'));
    await openCustomBattle(lab);
    if (route !== 'abandon') await click('.war-mode[data-m="gauntlet"]');
    await lab.step(18);
    if (route === 'win') moments.push(await lab.screenNow('table'));
    await click('#btn-start');
    await measure(route, 'run');
    const battle = G.run;
    if (!inBattle() || !battle?.training || battle.phase !== 'countdown')
      throw new Error(route + ': no War Table countdown');
    if (battle.timer < RUN.countdown - 0.05) problems.push(route + ': countdown lost time during the fade');
    if (route === 'win') moments.push(await lab.screenNow('battle'));
    const remaining = battle.timer;
    await lab.step(24);
    if (battle.timer >= remaining) problems.push(route + ': countdown never resumed');
    if (route === 'abandon') {
      await lab.step(1, () => ({ keys: ['escape'] }));
      await lab.step(20);
      const at = middleOf(document.getElementById('btn-abandon')!);
      await lab.mouseDown(at);
      await realWait(ABANDON_HOLD_MS + 300);
      await lab.mouseUp(at);
    } else {
      trialOver(90, true, 10, 20);
      await lab.step(30);
      if (!G.run?.trialEnd?.won) throw new Error('Gauntlet result missing');
      if (route === 'win') moments.push(await lab.screenNow('result'));
      await click('#btn-summary');
    }
    await measure(route, 'menu');
    if (inBattle() || G.arena.room !== 'records' || G.run || tableCover())
      throw new Error(route + ': no return to the table');
    if (route === 'win') moments.push(await lab.screenNow('homestead'));
  }
  await lab.reduceMotion(reduced);
  return { text: lines.join('\n'), moments, problems };
}
