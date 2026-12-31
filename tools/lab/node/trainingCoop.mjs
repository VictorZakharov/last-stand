// A focused co-op regression using the permanent lab's paired clocks and delayed transport.
import { Pair, PARTY_TAGS, callPage } from './coop.mjs';

/** Play Training grounds as host and guest with deliberately different unlocks. */
export async function runTrainingCoop(side, options) {
  const party = options.party ?? 2;
  if (party !== 2 && !(options.visits && party === 4)) throw new Error('Use --visits --party 4 for a full house.');
  const pages = [side.page];
  const problems = [];
  const lines = [];
  const checkPages = async (step) => {
    const reports = await Promise.all(pages.map((page, index) => (
      callPage(page, 'coopTraining', { step, host: index === 0 })
    )));
    reports.forEach((report, index) => {
      problems.push(...report.problems.map((problem) => `${PARTY_TAGS[index]}: ${problem}`));
    });
  };
  try {
    while (pages.length < party) pages.push(await side.openPartner(side.heroClass));
    const frameMs = await side.page.evaluate(() => window.__labClock.frame);
    const link = { ping: 100, jitter: 20 };
    const pair = new Pair({ pages, frameMs, ...link });
    await checkPages('prepare');
    const code = await callPage(side.page, 'coopOpen', { role: 'host', ...link });
    for (let i = 1; i < party; i++) {
      await callPage(pages[i], 'coopOpen', {
        role: 'guest',
        code,
        tag: PARTY_TAGS[i],
        extra: i > 1 ? i - 2 : null,
        ...link,
      });
      // Every new member starts their link clock at zero.
      if (i > 1) await pair.resync();
      await pair.until((_, __, states) => states[i].status === 'joined' &&
        states.slice(0, i + 1).every(s => s.partners === i), 600, 'training room');
    }
    await pair.run(30);
    if (party === 4) {
      for (const phase of ['start', 'all', 'menu', 'third', 'return', 'menu', 'fourth', 'party', 'left']) {
        await checkPages('visit-' + phase);
        await pair.run(24);
        if (phase === 'menu' || phase === 'fourth') await pair.picture('visit-' + phase);
      }
      return {
        text: 'Homestead: four owners, three invitations each, visiting a guest and owner disconnect.',
        problems,
      };
    }
    if (options.visits) {
      for (const phase of ['start', 'roster', 'guests', 'invite', 'door', 'own', 'back', 'again', 'other', 'together',
        'plan', 'restore', 'revoke', 'ended']) {
        await checkPages('visit-' + phase);
        await pair.run(phase === 'plan' ? 165 : 30);
        if (['roster', 'guests', 'door', 'other'].includes(phase)) await pair.picture('visit-' + phase);
      }
      return {
        text: 'Homestead: invitations, E, own and shared homes, records, displays, War Table and revocation.',
        problems,
      };
    }
    if (options.map) {
      for (const phase of ['home', 'host-plan', 'guest-plan', 'host-close', 'guest-close', 'restored']) {
        await checkPages(phase);
        await pair.run(phase.endsWith('-close') ? 165 : 30);
      }
      await checkPages('plan-solo');
      await pair.run(165);
      await pair.picture('war-plan');
      await checkPages('start-guest');
      await pair.until((h, g) => h.mode === 'menu' && g.mode === 'run', 600, 'guest solo challenge');
      await pair.run(60);
      await checkPages('start-host');
      await pair.until((h, g) => h.mode === 'run' && g.mode === 'run', 600, 'concurrent solo battle');
      await pair.run(120);
      await checkPages('separate');
      await pair.picture('war-solo');
      await Promise.all(pages.map(page => callPage(page, 'coopLeaveRun')));
      await pair.until((h, g) => h.mode === 'menu' && g.mode === 'menu', 600, 'leave solo battles');
      await pair.run(150);
      await checkPages('reunited');
      return {
        text: 'War Table: private homes, independent plans, guest solo challenge, host solo battle and return.',
        problems,
      };
    }
    await checkPages('lobby');
    await callPage(side.page, 'coopStart');
    await pair.until((host, other) => host.mode === 'run' && other.mode === 'run', 600, 'training starts');
    await checkPages('fight');
    if (options.canary) await checkPages('canary');
    const spawned = await callPage(side.page, 'coopTraining', { step: 'spawn', host: true });
    problems.push(...spawned.problems);
    await pair.run(120);
    await checkPages('fight');
    await Promise.all(pages.map((page) => callPage(page, 'coopClearWave')));
    await pair.until((host, other) => host.phase === 'cleared' && other.phase === 'cleared', 600, 'training clear');
    await checkPages('repeat');
    await pair.run(40);
    await checkPages('fight');
    await Promise.all(pages.map((page) => callPage(page, 'coopClearWave')));
    await pair.until((host, other) => host.phase === 'cleared' && other.phase === 'cleared', 600, 'repeat clear');
    await checkPages('leave');
    await pair.until((host, other) => host.mode === 'menu' && other.mode === 'menu', 600, 'training return');
    await checkPages('finished');
    await checkPages('choose');
    await pair.run(40);
    await callPage(side.page, 'coopStart');
    await pair.until((host, other) => host.mode === 'run' && other.mode === 'run', 600, 'challenge starts');
    await checkPages('finish');
    await Promise.all(pages.map((page) => callPage(page, 'coopClearWave')));
    await pair.run(50);
    await checkPages('result');
    await checkPages('retry');
    await pair.run(40);
    await checkPages('again');
    lines.push('War Table: both games start Armoured Foes, earn the first stone and retry together');
    lines.push(
      '100 ms link: guest with wave 1 follows host training at reached wave 4, harmless and real-looking by its choice'
    );
    lines.push(
      'both peers: harmless real-looking foes, no loot, score or profile changes; repeat and leave checked'
    );
    return { text: lines.join('\n'), problems };
  } finally {
    await side.closePartner();
  }
}
