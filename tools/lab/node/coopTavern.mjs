// `lab coop --scenarios tavern`: the tavern's keeper and his mugs as two games share them (src/world/tavern.ts,
// src/game/mugs.ts): the host's game runs the keeper and rules the mugs, a guest's asks of it and takes its word.
// Both heroes go into the tavern and stand at the bar. The guest asks for ale: the host's keeper must serve it, the
// mug wait on the bar until the guest takes it up by E and drinks it, and
// the host see him drink. Then both ask at once:
// each must take up and drink a mug of his own, never the same one. Then a mug served to the guest is pressed for by
// both, the host beside him: one alone has it, on both games (the host rules who took it first; any hero may take up
// any mug, from Kenneth's round 3: "make it possible for another player to drink it too"). Every look both
// games' mugs must add up to their count, and once settled (the guest's drink done, and at the
// end) agree mug for mug (between, the guest hears the host a ping late); in the end every mug must be back on the
// back counter on both. `--canary`: the host stops telling its guest of the mugs, so the guest's
// mug never reaches it, which must be found.

/** frames run between looks, and the most a serving, both servings and the clearing are given (two servings one after
 *  the other, about 10 s each, and the second drunk: 30 s was cut fine; each mug taken up and drunk in turn, the last
 *  of 50 s of clearing still in his hand) */
const STEP = 30, SERVED_IN = 900, BOTH_IN = 2700, CLEARED_IN = 4200;

/** the guest's stand by the small table to put his mug down, the host's a step along it to take it up (room m) */
const BY_TABLE = { guest: { x: 1.25, z: 0, facing: -Math.PI / 2 }, host: { x: 1.2, z: -0.5, facing: -Math.PI / 2 } };

/**
 * A new guest joins without disturbing a mug already in the first guest's hand. When that first guest disconnects,
 * the exact mug must be reclaimable at its original bar spot and both remaining games must agree.
 */
export async function tavernRecovery(pair, callPage, lines, { code, late, canary }) {
  const [host, guest] = pair.pages;
  const ledger = (page) => callPage(page, 'coopTavernLedger');
  const problems = [];
  const waitFor = async (read, frames) => {
    for (let elapsed = 0; elapsed <= frames; elapsed += STEP) {
      if (await read()) return true;
      await pair.run(STEP);
    }
    return false;
  };
  await callPage(host, 'coopEnterHouse', { id: 'tavern' });
  await callPage(guest, 'coopEnterHouse', { id: 'tavern' });
  await callPage(host, 'coopTavernStand', { side: -0.9 });
  await callPage(guest, 'coopTavernStand', { side: 0.9 });
  await pair.run(STEP * 2);
  await callPage(guest, 'coopTavernAsk');
  const guestSeen = () => callPage(guest, 'coopTavernSeen');
  if (!(await waitFor(async () => (await guestSeen()).waiting >= 0, SERVED_IN))) {
    return ['tavern recovery: the guest was never served'];
  }
  const { waiting: id } = await guestSeen();
  const from = (await ledger(host))[id];
  if (from?.place.at !== 'bar' || from.full <= 0.5) return ['tavern recovery: the host had no full mug on the bar'];
  await callPage(guest, 'coopTavernTake', { id });
  if (
    !(await waitFor(async () => (await ledger(host))[id]?.place.at === 'hero' && (await guestSeen()).choosing, 240))
  ) {
    return ['tavern recovery: the first guest did not hold the full mug'];
  }
  const before = await ledger(host);
  if (canary) await callPage(host, 'coopTavernMute');
  const joiner = await late.open();
  await callPage(joiner, 'coopOpen', { ...late.opening, code });
  await pair.add(joiner);
  await pair.until((_, __, states) => states[2]?.status === 'joined' && states.every((s) => s.partners === 2),
    900, 'the late tavern guest never joined the party');
  const matches = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const synced = await waitFor(async () => matches(await ledger(joiner), before), 180);
  if (!matches(await ledger(host), before)) problems.push('late join: the host changed the ledger as the guest joined');
  if (canary) {
    lines.push(`late join canary: missing ledger snapshot ${synced ? 'went unseen' : 'caught'}`);
    if (synced) problems.push('late join canary: the guest got the snapshot despite the muted host');
    return problems;
  }
  if (!synced) problems.push('late join: the new guest never received the live ledger while a mug was held');
  else lines.push(`late join: the new guest received the unchanged ledger while mug ${id} was held`);

  await callPage(guest, 'coopTavernDisconnect');
  await pair.until((state, _, states) => state.partners === 1 && states[2]?.partners === 1,
    600, 'the remaining games never registered the guest disconnecting');
  const released = await waitFor(async () => {
    const hostMugs = await ledger(host);
    const mug = hostMugs[id];
    return mug?.place.at === 'bar' && matches(mug.place, from.place) && mug.full === from.full
      && !mug.dirty && !mug.held && matches(hostMugs, await ledger(joiner));
  }, 180);
  if (!released) return [...problems, 'disconnect: both games did not return the same full mug to its original spot'];
  await callPage(joiner, 'coopTavernStand', { side: 0.9 });
  await callPage(joiner, 'coopTavernTake', { id });
  const retaken = await waitFor(async () => (await callPage(joiner, 'coopTavernSeen')).myMug === id
    && matches(await ledger(host), await ledger(joiner)), 240);
  if (!retaken) problems.push('disconnect: the remaining guest could not pick up the released mug');
  else lines.push(`disconnect: the same full mug ${id} was returned and picked up by the remaining guest`);
  return problems;
}

/**
 * The guest takes a mug up and puts it down (F) by the small table (Kenneth's round 5: on the nearest top, his side):
 * both games must agree where it stands, on that table, and the host, come round to it, must take it up. Its problems.
 */
async function putDownShared(pair, callPage, host, guest, seen, until, lines) {
  const found = [];
  // (back in: he left with his last mug)
  await callPage(guest, 'coopEnterHouse', { id: 'tavern' });
  await pair.run(STEP);
  await callPage(guest, 'coopTavernStand', { side: 0 });
  await callPage(guest, 'coopTavernAsk');
  if (await until((h, g) => g.waiting >= 0, SERVED_IN) < 0) return ['the guest\'s mug to put down never waited'];
  const [, g] = await seen();
  const id = g.waiting;
  await callPage(guest, 'coopTavernTake', { id });
  if (await until((h, g2) => g2.choosing, 240) < 0) return ['the guest never held the mug to put down'];
  await callPage(guest, 'coopTavernStandAt', BY_TABLE.guest);
  await pair.run(STEP);
  await callPage(guest, 'coopTavernPutDown');
  // (until both games have it on a top, and in one place: the guest's choice closes a ping before the host's word)
  let at = [];
  let down = -1;
  for (let f = 0; f <= 300 && down < 0; f += STEP) {
    at = [await callPage(host, 'coopTavernMug', { id }), await callPage(guest, 'coopTavernMug', { id })];
    if (at[0] === at[1] && at[0] !== 'hero') down = f;
    else await pair.run(STEP);
  }
  if (down < 0) {
    const [h, g2] = await seen();
    lines.push(`  as each game had it: host "${h.downSaid}" | guest "${g2.downSaid}"`);
  }
  lines.push(`put down by the guest: ${down < 0 ? 'NOT agreed' : 'agreed'} (host: ${at[0]} | guest: ${at[1]})`);
  if (down < 0 || at[0] !== at[1])
    found.push(`the guest put his mug down and the games disagreed where (host: ${at[0]} | guest: ${at[1]})`);
  if (!at[0].startsWith('table'))
    found.push(`the guest put his mug down by the small table and it went to ${at[0]}`);
  // (anyone's to take again: the host, come round the table to it, takes it up)
  await callPage(host, 'coopTavernStandAt', BY_TABLE.host);
  await pair.run(STEP);
  await callPage(host, 'coopTavernTake', { id });
  const taken = await until((h) => h.myMug === id, 240);
  lines.push(`taken up again by the host: ${taken < 0 ? 'NOT' : 'yes'}`);
  if (taken < 0) found.push('the mug the guest put down was never taken up by the host');
  else {
    await callPage(host, 'coopTavernDrink');
    await until((h) => h.drinking < 0, 600);
  }
  return found;
}

/**
 * The guest stands by his partner, within the reach of Inspect (E on a partner), and asks for ale: E on the mug must
 * take it, never open the partner's card (a guest within 2.2 m of his partner had E taken by Inspect first, and never
 * drank). `--canary`: the card is up already, which keeps the press as the one that closes it, so no mug is taken.
 */
export async function aleBesidePartner(pair, callPage, lines, { canary, pictures = false }) {
  const [host, guest] = pair.pages;
  const picture = async (name) => {
    if (pictures) lines.push(`pictured ${(await pair.picture(`tavern-beside-${name}`)).join(', ')}`);
  };
  for (const page of pair.pages) await callPage(page, 'coopEnterHouse', { id: 'tavern' });
  await pair.run(STEP);
  await callPage(host, 'coopTavernStand', { side: -0.9 });
  await callPage(guest, 'coopTavernStand', { side: 0.9 });
  await pair.run(STEP * 2);
  if (canary) await callPage(guest, 'coopTavernInspect', { plant: true });
  await callPage(guest, 'coopTavernAsk');
  let waited = false;
  for (let f = 0; f <= SERVED_IN && !waited; f += STEP) {
    waited = (await callPage(guest, 'coopTavernSeen')).waiting >= 0;
    if (!waited) await pair.run(STEP);
  }
  if (!waited) return ['beside his partner: the guest was never served'];
  if (pictures) {
    await callPage(guest, 'coopTavernAim');
    // (its frames stepped on the guest's page alone: the link's clock put back in step)
    await pair.resync();
    await picture('take-prompt');
  }
  await callPage(guest, 'coopTavernTake');
  let held = false;
  for (let f = 0; f <= 120 && !held; f += STEP) {
    held = (await callPage(guest, 'coopTavernSeen')).choosing;
    if (!held) await pair.run(STEP);
  }
  const card = await callPage(guest, 'coopTavernInspect', { plant: false });
  if (held) {
    await picture('ale-in-hand');
    await callPage(guest, 'coopTavernDrink');
    await pair.run(STEP);
    await picture('drinking');
    for (let f = 0; f <= SERVED_IN; f += STEP) {
      if ((await callPage(guest, 'coopTavernSeen')).drinking < 0 && f > 0) break;
      await pair.run(STEP);
    }
  }
  lines.push(
    `beside his partner: E on the mug ${held ? 'took it' : 'took no mug'}${card ? ', his partner card up' : ''}`
  );
  if (canary) {
    lines.push(`canary: E taken by an open Inspect card ${held ? 'went unseen' : 'caught'}`);
    return held ? ['tavern: canary: E taken by Inspect went unseen'] : [];
  }
  return held
    ? []
    : ['tavern: the guest beside his partner pressed E on his mug and took none (Inspect took the press)'];
}

/**
 * Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`.
 */
export async function drinkTogether(pair, callPage, lines, { canary = false, pictures = false }) {
  const problems = [];
  const [host, guest] = pair.pages;
  const picture = async name => {
    if (pictures) lines.push(`pictured ${(await pair.picture(`tavern-${name}`)).join(', ')}`);
  };
  const seen = async () => [await callPage(host, 'coopTavernSeen'), await callPage(guest, 'coopTavernSeen')];
  /** frames run until `done(host, guest)` or `most` frames, each look's ledgers compared; the frames it took, or -1 */
  let disagreed = '', badSum = '';
  /** both games' mugs compared once settled (a second on) */
  const agree = async (when) => {
    await pair.run(60);
    const [h, g] = await seen();
    if (h.places !== g.places && !disagreed) disagreed = `${when}: host ${h.places} | guest ${g.places}`;
  };
  const until = async (done, most) => {
    for (let f = 0; f <= most; f += STEP) {
      const [h, g] = await seen();
      if (h.sum !== h.count || g.sum !== g.count) badSum ||= `host ${h.sum}/${h.count}, guest ${g.sum}/${g.count}`;
      if (done(h, g)) return f;
      await pair.run(STEP);
    }
    return -1;
  };
  for (const page of pair.pages) await callPage(page, 'coopEnterHouse', { id: 'tavern' });
  await pair.run(STEP);
  await callPage(host, 'coopTavernStand', { side: -0.9 });
  await callPage(guest, 'coopTavernStand', { side: 0.9 });
  if (canary) await callPage(host, 'coopTavernMute');
  await pair.run(STEP * 2);

  /** the mug waiting by `page`'s hero taken up by E and drunk by E, once it waits and once its choice shows: the mug
   *  he took (-1: none) */
  const takeAndDrink = async (page, which) => {
    const his = (h, g) => (which === 'host' ? h : g);
    if (await until((h, g) => his(h, g).waiting >= 0, SERVED_IN) < 0) return -1;
    await callPage(page, 'coopTavernTake');
    if (await until((h, g) => his(h, g).choosing, 120) < 0) return -1;
    const [h, g] = await seen();
    await callPage(page, 'coopTavernDrink');
    return his(h, g).myMug;
  };
  // --- the guest asks: the host's keeper serves him, the mug waits, he takes it up and drinks, the host sees it ---
  // (a beer that isn't the default, so the one asked for has to reach the host and come back)
  await callPage(guest, 'coopTavernAsk', { brew: 'cider' });
  let hostSaw = false;
  const took = await takeAndDrink(guest, 'guest');
  const poured =
    took >= 0
      ? [
          await callPage(host, 'coopTavernBeer', { id: took }),
          await callPage(guest, 'coopTavernBeer', { id: took }),
        ]
      : null;
  const served =
    took >= 0
      ? await until((h, g) => {
          hostSaw ||= h.partnerDrinking;
          return g.drinking >= 0 && hostSaw;
        }, SERVED_IN)
      : -1;
  lines.push(
    `the guest asked: ` +
    `${served < 0 ? 'never served' : `drinking ${(served / 60).toFixed(1)} s after, seen drinking on the host's game`}`
  );
  const found = [];
  if (served < 0) found.push('the guest asked for ale, and never drank (or the host never saw him drink)');
  await picture('guest-drinking');

  // --- both ask at once: a mug each, never the same one ---
  if (served >= 0) {
    await until((_, g) => g.drinking < 0, 600);
    await agree('after the guest drank');
    const mine = await callPage(guest, 'coopTavernBeer', { id: took }),
      hosts = await callPage(host, 'coopTavernBeer', { id: took });
    lines.push(
      `the guest's cider: host's mug ${poured[0].poured}, guest's mug ${poured[1].poured}; drunk by the guest ` +
      `${mine.drunk}, by the host ${hosts.drunk}`
    );
    if (poured.some(p => p.poured !== 'cider') || mine.drunk !== 'cider')
      found.push('the guest asked for cider and did not get it');
    if (hosts.drunk !== 'none') found.push('the guest drank, and the host has a beer waiting');
    await callPage(host, 'coopTavernAsk');
    await callPage(guest, 'coopTavernAsk');
    const mugs = { host: new Set(), guest: new Set() };
    const hostTook = await takeAndDrink(host, 'host'), guestTook = await takeAndDrink(guest, 'guest');
    if (hostTook >= 0) mugs.host.add(hostTook);
    if (guestTook >= 0) mugs.guest.add(guestTook);
    const both = await until((h, g) => {
      if (h.myMug >= 0) mugs.host.add(h.myMug);
      if (g.myMug >= 0) mugs.guest.add(g.myMug);
      return mugs.host.size > 0 && mugs.guest.size > 0 && h.drinking < 0 && g.drinking < 0;
    }, BOTH_IN);
    const shared = [...mugs.host].filter(id => mugs.guest.has(id));
    lines.push(
      `both asked: the host drank mug ${[...mugs.host].join(',') || 'none'}, the guest mug ` +
      `${[...mugs.guest].join(',') || 'none'}${both < 0 ? ' (not both done)' : ''}`
    );
    if (both < 0) {
      const [h, g] = await seen();
      lines.push(
        `  then: host's mugs ${h.places}, keeper ${h.doing}; guest's ${g.places}, drinking ${g.drinking.toFixed(2)}`
      );
      found.push('both asked at once, and not both drank');
    }
    if (shared.length) found.push(`both heroes drank mug ${shared.join(', ')}`);
    // --- cleared: every mug back on the back counter on both games ---
    const cleared = await until((h, g) => h.clean === h.count && g.clean === g.count, CLEARED_IN);
    if (cleared < 0) {
      const [h, g] = await seen();
      lines.push(`  then: host's mugs ${h.places}, keeper ${h.doing}; guest's ${g.places}`);
    }
    lines.push(
      `cleared: ` +
      `${cleared < 0 ? 'not every mug back' : `every mug back on the shelf on both in ${(cleared / 60).toFixed(1)} s`}`
    );
    if (cleared < 0) found.push('not every mug came back to the shelf on both games');
    await agree('at the end');
    // --- one mug, two takers: the host stood by the guest, both press E on the guest's mug; one alone has it ---
    await callPage(host, 'coopTavernStand', { side: 0.5 });
    await callPage(guest, 'coopTavernAsk');
    if (await until((h, g) => g.waiting >= 0 && h.waiting === g.waiting, SERVED_IN) >= 0) {
      const [, g] = await seen();
      await callPage(guest, 'coopTavernTake', { id: g.waiting });
      await callPage(host, 'coopTavernTake', { id: g.waiting });
      await pair.run(STEP * 2);
      const [h2, g2] = await seen();
      const holders = [h2.myMug === g.waiting ? 'host' : '', g2.myMug === g.waiting ? 'guest' : ''].filter(Boolean);
      lines.push(`one mug, two takers: mug ${g.waiting} taken by ${holders.join(' and ') || 'no one'}`);
      if (holders.length !== 1)
        found.push(`both heroes pressed for mug ${g.waiting}: ${holders.length ? 'both had it' : 'no one had it'}`);
      for (const [page, sawIt] of [
        [host, h2],
        [guest, g2],
      ])
        if (sawIt.choosing) await callPage(page, 'coopTavernDrink');
      await until((h, g) => h.drinking < 0 && g.drinking < 0, 600);
    } else found.push('the mug for the race never waited within both heroes\' reach');
    // --- carried and lost at the door (Kenneth's round 4): the guest
    // takes one up, the host sees him hold it; he leaves
    // the tavern with it, and both games have it back on the bar, every mug counted ---
    await callPage(guest, 'coopTavernAsk');
    if (await until((h, g) => g.waiting >= 0, SERVED_IN) >= 0) {
      await callPage(guest, 'coopTavernTake');
      const held = await until((h, g) => g.choosing && h.partnerHolding, 240);
      lines.push(`carried: the host ${held < 0 ? 'NEVER saw' : 'saw'} the guest holding his mug`);
      if (held < 0) found.push('the host never saw the guest holding his mug');
      await callPage(guest, 'coopTavernLeave');
      const back = await until(
        (h, g) => !g.choosing && !h.partnerHolding && h.places === g.places && h.sum === h.count,
        300
      );
      const [h, g] = await seen();
      lines.push(
        `left with it: ${back < 0 ? `NOT agreed (host ${h.places} | guest ${g.places})` : 'the mug back off his ' +
          'hand on both games, every mug counted'}`
      );
      if (back < 0) found.push("the guest left the tavern with a mug, and the games didn't agree it was put back");
    } else found.push("the guest's mug to carry never waited");
    found.push(...(await putDownShared(pair, callPage, host, guest, seen, until, lines)));
  }
  lines.push(
    `the ledgers: ${disagreed ? `disagreed (${disagreed})` : 'agreed once settled'}, ` +
    `${badSum ? `didn't add up (${badSum})` : 'added up at every look'}`
  );
  if (disagreed) found.push(`the two games' mugs disagreed: ${disagreed}`);
  if (badSum) found.push(`the mugs didn't add up: ${badSum}`);
  if (!canary) return [...problems, ...found.map((p) => `tavern: ${p}`)];
  const caught = found.some((p) => p.includes('never drank'));
  lines.push(`canary: the host's word of the mugs kept from the guest ${caught ? 'caught' : 'went unseen'}`);
  return caught ? problems : [...problems, 'tavern: canary: the host keeping the mugs to itself went unseen'];
}
