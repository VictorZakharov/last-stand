// `lab coop --scenarios ladder`: a partner on a watchtower's ladder is seen climbing it (`partnerClimbs` in
// `src/game/watchtowers.ts`). In the village with no run, the host stands by a tower's foot and the guest climbs it
// and comes down again: on the host's game the guest's copy must go up the ladder with him, its body no further from
// where the guest's own is than a slow link's delay carries him, never jumping, stand on the platform, and be off the
// ladder on the ground after. Then the ladder held (`heldTogether`): the guest stops and turns back half way, the host
// takes hold under him and neither climbs through the other, and the guest leaves the room on it and joins it again.
// `--canary`: the host's game reads nothing of the ladder, which must be caught.

/** the tower climbed (its place in the towers' list) */
const TOWER = 0;
/** frames read at a time, and the most a climb is given (its walk to the ladder with it) */
const READ_EVERY = 6;
const MOST_FRAMES = 1200;
/** frames for the end of a climb to be heard on the host's game */
const HEARD_FRAMES = 60;
/** the furthest the copy's height may be from the guest's own (m: 2.4 m/s over some 0.3 s, and its own easing), and
 *  the furthest it may move between two readings (m) */
const APART = 1.1;
const JUMP = 0.7;

/** One way of the climb, read on both games every few frames till the guest is off the ladder. */
async function followed(pair, callPage) {
  const [host, guest] = pair.pages;
  const seen = { climbed: false, copyClimbed: 0, readings: 0, apart: 0, jump: 0 };
  let last = null;
  for (let frame = 0; frame < MOST_FRAMES; frame += READ_EVERY) {
    await pair.run(READ_EVERY);
    const own = await callPage(guest, 'coopLadderSeen', {});
    const copy = (await callPage(host, 'coopLadderSeen', {})).partner;
    if (!own.climbing && seen.climbed) break;
    if (!own.climbing) continue;
    seen.climbed = true;
    seen.readings++;
    if (copy.onLadder) seen.copyClimbed++;
    seen.apart = Math.max(seen.apart, Math.abs(copy.y - own.y));
    if (last !== null) seen.jump = Math.max(seen.jump, Math.abs(copy.y - last));
    last = copy.y;
  }
  return seen;
}

/** A way's line, and what's wrong with it into `found`. */
function judged(name, seen, lines, found) {
  lines.push(`${name}: the copy on the ladder in ${seen.copyClimbed} of ${seen.readings} readings, at most `
    + `${seen.apart.toFixed(2)} m from the guest's own height, ${seen.jump.toFixed(2)} m between two readings at most`);
  if (seen.copyClimbed < seen.readings * 0.7) found.push(`${name}: the guest's copy wasn't on the ladder with him`);
  if (seen.apart > APART)
    found.push(`${name}: the guest's copy ${seen.apart.toFixed(2)} m from his own height (at most ${APART})`);
  if (seen.jump > JUMP) found.push(`${name}: the guest's copy jumped ${seen.jump.toFixed(2)} m (at most ${JUMP})`);
}

/** frames for a stop to end and be heard, the most a copy may be from the hero once he's still (m), and how near two on
 *  one ladder may come, feet to feet (m: `APART` in `src/game/ladderWay.ts`, less what the link hides) */
const STILL_FRAMES = 90;
const STILL_APART = 0.03;
const TWO_APART = 1.9;
/** frames for a partner's going or coming to show */
const PARTY_FRAMES = 240;

/** The ladder held by both players: `code` is their room's. */
async function heldTogether(pair, callPage, lines, found, code) {
  const [host, guest] = pair.pages;
  const press = (page, keys) => callPage(page, 'coopHold', { frame: { keys } });
  const seen = (page) => callPage(page, 'coopLadderSeen', {});
  /** Both still: each game's copy of the other must stand where he stands himself. */
  const agree = async (where) => {
    await press(host, []);
    await press(guest, []);
    await pair.run(STILL_FRAMES);
    const [byHost, byGuest] = [await seen(host), await seen(guest)];
    const off = Math.max(
      Math.abs(byHost.partner.y - byGuest.y),
      byHost.climbing ? Math.abs(byGuest.partner.y - byHost.y) : 0,
    );
    lines.push(`${where}: the guest ${byGuest.y.toFixed(2)} m up, his copy ${byHost.partner.y.toFixed(2)}`
      + (byHost.climbing ? `; the host ${byHost.y.toFixed(2)}, his copy ${byGuest.partner.y.toFixed(2)}` : ''));
    if (!byHost.partner.onLadder) found.push(`${where}: the guest's copy isn't on the ladder`);
    if (off > STILL_APART) found.push(`${where}: a copy stands ${off.toFixed(2)} m from the hero`);
    return { host: byHost, guest: byGuest };
  };
  await callPage(host, 'coopStandByLadder', { index: TOWER, back: 1.6 });
  await callPage(guest, 'coopStandByLadder', { index: TOWER, back: 1.2 });
  await pair.run(HEARD_FRAMES);
  if (!await callPage(guest, 'coopTakeLadder',
    { index: TOWER })) found.push('the guest can\'t take hold of a free ladder');
  await pair.run(HEARD_FRAMES);
  if (await callPage(host, 'coopTakeLadder',
    { index: TOWER })) found.push('the host takes hold under the guest\'s boots');
  await press(guest, ['w']);
  await pair.run(200);
  const stopped = await agree('stopped half way');
  await press(guest, ['s']);
  await pair.run(45);
  const back = await agree('turned back');
  if (back.guest.y > stopped.guest.y - 0.3) found.push('held down half way, the guest doesn\'t turn back');
  if (!await callPage(host, 'coopTakeLadder',
    { index: TOWER })) found.push('the host can\'t take hold with the guest well up it');
  await pair.run(HEARD_FRAMES);
  await press(host, ['w']);
  await press(guest, ['s']);
  let nearest = Infinity;
  for (let frame = 0; frame < 240; frame += READ_EVERY) {
    await pair.run(READ_EVERY);
    const [byHost, byGuest] = [await seen(host), await seen(guest)];
    if (byHost.climbing && byGuest.climbing) nearest = Math.min(nearest, byGuest.y - byHost.y);
  }
  lines.push(`climbing at each other: ${nearest.toFixed(2)} m apart at the nearest`);
  if (nearest < TWO_APART) found.push(`two on one ladder come ${nearest.toFixed(2)} m from each other`);
  await agree('both on it');
  await callPage(guest, 'coopPartyLeave', {});
  await pair.run(PARTY_FRAMES);
  const alone = await seen(host);
  if (alone.partner) found.push('the guest left the room on the ladder, and his copy hangs there still');
  if (!(await seen(guest)).climbing) found.push('leaving the room, the guest fell off the ladder');
  await callPage(guest, 'coopPartyJoin', { code, tag: 'Guest' });
  await pair.run(PARTY_FRAMES);
  // (joining stands him on the green, as it does wherever he was: neither he nor his copy may be left on the ladder;
  // and he comes to a host who is on it, stopped)
  const [joinedHost, joinedGuest] = [await seen(host), await seen(guest)];
  if (!joinedHost.partner) found.push('the guest joined again and has no copy');
  else if (joinedGuest.climbing !==
    joinedHost.partner.onLadder) found.push('joined again, the guest and his copy differ');
  const met = joinedGuest.partner;
  lines.push(`joined again: the guest ${joinedGuest.climbing ? 'on' : 'off'} the ladder; `
    + `the host ${joinedHost.y.toFixed(2)} m `
    + `up, his copy ${met ? met.y.toFixed(2) : 'none'}`);
  if (!met?.onLadder || Math.abs(met.y - joinedHost.y) > STILL_APART)
    found.push('a guest who joins doesn\'t see the host on the ladder');
  await press(host, ['s']);
  await pair.run(150);
  const hostEnd = await seen(host);
  if (hostEnd.climbing || hostEnd.y > 0.1) found.push('the host never steps off at the foot');
  await callPage(host, 'coopHold', { frame: null });
  await callPage(guest, 'coopHold', { frame: null });
}

/**
 * Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`.
 */
export async function partnerOnLadder(pair, callPage, lines, { canary = false, pictures = false, code = '' }) {
  const problems = [];
  const found = [];
  const [host, guest] = pair.pages;
  if (canary) await callPage(host, 'coopLadderUnheard', {});
  await callPage(host, 'coopStandByLadder', { index: TOWER, back: 5.5 });
  await callPage(guest, 'coopStandByLadder', { index: TOWER, back: 3.2 });
  await pair.run(HEARD_FRAMES);
  await callPage(guest, 'coopUseLadder', { index: TOWER });
  if (pictures) {
    await pair.run(150);
    lines.push(`pictured ${(await pair.picture('ladder-up')).join(', ')}`);
  }
  const up = await followed(pair, callPage);
  if (!up.climbed) return ['ladder: the guest never climbed the ladder'];
  judged('up', up, lines, found);
  await pair.run(HEARD_FRAMES);
  const above = (await callPage(host, 'coopLadderSeen', {})).partner;
  const own = await callPage(guest, 'coopLadderSeen', {});
  lines.push(`up the tower: the guest ${own.y.toFixed(2)} m up, his copy ${above.y.toFixed(2)} m`);
  if (Math.abs(above.y - own.y) > 0.1) found.push('up the tower, the guest\'s copy isn\'t on its platform');
  await callPage(guest, 'coopUseLadder', { index: TOWER, down: true });
  const down = await followed(pair, callPage);
  if (!down.climbed) return [...problems, 'ladder: the guest never climbed down'];
  judged('down', down, lines, found);
  await pair.run(HEARD_FRAMES);
  const after = (await callPage(host, 'coopLadderSeen', {})).partner;
  lines.push(`down again: `
    + `his copy ${after.onLadder ? 'still on the ladder' : 'off the ladder'}, ${after.y.toFixed(2)} m up`);
  if (after.onLadder) found.push('down again, the guest\'s copy stayed on the ladder');
  if (!canary) await heldTogether(pair, callPage, lines, found, code);
  if (!canary) return [...problems, ...found.map((p) => `ladder: ${p}`)];
  lines.push(`canary: the ladder unheard on the host's game ${found.length ? 'caught' : 'went unseen'}`);
  return found.length ? problems : [...problems, 'ladder: canary: the unheard ladder went unseen'];
}
