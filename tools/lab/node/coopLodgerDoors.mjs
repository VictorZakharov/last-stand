// `lab coop --scenarios lodger-doors`: the Ember & Oak's upstairs doors shared (from a review of 1 Jan 2027: "should
// be able to close and open door"). The second door is shut and opened by each player, and with the host in its way:
// both games must have it alike, and it goes through nobody. Then all five are read in both games after the guest
// comes in late: by walking in after doors were moved, by joining a party whose host is upstairs already, and by
// joining it from inside the tavern, where he stays as he stands. `--canary` has the guest never ask how the
// doors stand and join from inside, which must read as doors that stand apart (walking in shows nothing of it: a guest
// is told each door as it's moved, wherever he is).

/** frames for the tavern to be gone into, and for what one game says to be heard */
const ENTER_FRAMES = 240;
const HEARD_FRAMES = 60;
/** the most frames a party takes to form */
const JOIN_WAIT = 900;
/** frames a door is given to be asked for, told and swung, and those between two looks at how near it comes to anyone
 *  */
const SWING_FRAMES = 160;
const LOOK_FRAMES = 8;
/** how near its stop a leaf is there (rad), and how near a hero's middle it may come (m; he's 0.45 round, and a
 *  partner is drawn a little behind where he is) */
const THERE = 0.02;
const NEAREST = 0.38;

/** Door 2 shut by the guest, opened by the host, and shut by the guest with the host stood in its way: both games
 *  must have it alike each time, and it must go through neither hero. */
async function doorsShared(pair, callPage, lines, pictures) {
  const problems = [];
  const [host, guest] = pair.pages;
  const turns = [
    { says: 'shut by the guest', uses: guest, inside: [false, false], open: false },
    { says: 'opened by the host', uses: host, inside: [false, false], open: true },
    { says: 'shut by the guest, the host in its way', uses: guest, inside: [true, false], open: false },
    { says: 'opened by the guest, the host in its way', uses: guest, inside: [true, false], open: true },
  ];
  for (const { says, uses, inside, open } of turns) {
    await Promise.all([host, guest].map((page, k) => (
      callPage(page, 'coopLodgersDoor', { inside: inside[k], uses: false }))));
    await pair.run(HEARD_FRAMES);
    await callPage(uses, 'coopLodgersDoor', { inside: inside[uses === host ? 0 : 1], uses: true });
    let nearest = Infinity;
    for (let frame = 0; frame < SWING_FRAMES; frame += LOOK_FRAMES) {
      await pair.run(LOOK_FRAMES);
      const looks = await Promise.all([host, guest].map((page) => callPage(page, 'coopLodgersDoorSeen')));
      nearest = Math.min(nearest, ...looks.map((look) => look.nearest));
    }
    const [hosts, guests] = await Promise.all([host, guest].map((page) => callPage(page, 'coopLodgersDoorSeen')));
    lines.push(`door 2 ${says}: ${hosts.at.toFixed(2)} open to the host, ${guests.at.toFixed(2)} to the guest,`
      + ` ${nearest.toFixed(2)} m from a hero at the nearest`);
    for (const [who, seen] of [['host', hosts], ['guest', guests]]) {
      if (seen.open !== open || (open ? seen.at < 1 : seen.at > THERE)) {
        problems.push(`lodgers: door 2 ${says} stands ${seen.at.toFixed(2)} open in the ${who}'s game`);
      }
    }
    if (Math.abs(hosts.at - guests.at) > THERE) problems.push(`lodgers: door 2 ${says} stands apart in the two games`);
    if (nearest < NEAREST) problems.push(`lodgers: door 2 ${says} comes ${nearest.toFixed(2)} m from a hero's middle`);
    if (pictures && !inside[0]) {
      lines.push(...await doorPictured(pair, callPage, open ? 'open' : 'shut'));
    }
  }
  return problems;
}

/** Door 2 pictured on both screens, each hero stood to a side of it in the corridor, seen over his shoulder. */
async function doorPictured(pair, callPage, name) {
  await Promise.all(pair.pages.map((page, k) => callPage(page, 'coopLodgersLook', { side: k ? 1 : -1 })));
  await pair.run(HEARD_FRAMES * 2);
  const files = await pair.picture(`lodger-door-${name}`);
  await Promise.all(pair.pages.map((page) => callPage(page, 'coopLodgersLook', { side: 0 })));
  return [`pictured ${files.join(', ')}`];
}

/** Doors `shut` (by number from 0) shut on `page`'s game and the others opened, as a player asks for each. */
async function leaveShut(pair, callPage, page, shut) {
  await callPage(page, 'coopLodgersAsk', { shut });
  await pair.run(SWING_FRAMES);
}

/** All five doors as both games have them now: a problem for each that stands apart, or otherwise than `shut` says. */
async function allAlike(pair, callPage, lines, { says, shut }) {
  const [hosts, guests] = await Promise.all(pair.pages.map((page) => callPage(page, 'coopLodgersDoorsSeen')));
  const named = (at) => (at > 1 ? 'open' : at < THERE ? 'shut' : at.toFixed(2));
  const drawn = (seen) => seen.map(({ at }, k) => `${k + 1} ${named(at)}`).join(', ');
  lines.push(`${says}: to the host ${drawn(hosts)}; to the guest ${drawn(guests)}`);
  return hosts.flatMap((host, k) => {
    const open = !shut.includes(k), stands = ({ at, open: has }) => has === open && (open ? at > 1 : at < THERE);
    return [['host', host], ['guest', guests[k]]].filter(([, seen]) => !stands(seen))
      .map(([who, { at }]) => `lodger doors: ${says}, door ${k + 1} stands ${at.toFixed(2)} open to the ${who}`);
  });
}

/** The party left and formed again by the host where he stands, the guest joining from where he does. */
async function partyAgain(pair, callPage, tags) {
  const [host, guest] = pair.pages;
  const code = await callPage(host, 'coopPartyHost', { tag: tags[0] });
  await callPage(guest, 'coopPartyJoin', { code, tag: tags[1] });
  await pair.until((h, g) => g.status === 'joined' && h.partners === 1 && g.partners === 1, JOIN_WAIT,
    'the guest never joined the host upstairs');
  await pair.run(ENTER_FRAMES);
}

/** The guest coming in after doors were moved, each way he can. */
async function comesInLate(pair, callPage, lines, tags) {
  const problems = [], [host, guest] = pair.pages;
  await callPage(host, 'coopLodgersDoor', { inside: false, uses: false });
  await callPage(guest, 'coopLeaveHouse');
  await pair.run(HEARD_FRAMES);
  await leaveShut(pair, callPage, host, [2]);
  await callPage(guest, 'coopEnterHouse', { id: 'tavern' });
  await pair.run(ENTER_FRAMES);
  problems.push(...await allAlike(pair, callPage, lines, { says: 'walked in after door 3 was shut', shut: [2] }));

  for (const page of pair.pages) await callPage(page, 'coopPartyLeave');
  await callPage(guest, 'coopLeaveHouse');
  await pair.run(HEARD_FRAMES);
  await callPage(host, 'coopLodgersDoor', { inside: false, uses: false });
  await leaveShut(pair, callPage, host, [0, 3]);
  await partyAgain(pair, callPage, tags);
  problems.push(...await allAlike(pair, callPage, lines,
    { says: 'joined from outside, the host upstairs with doors 1 and 4 shut', shut: [0, 3] }));
  problems.push(...await joinsInside(pair, callPage, lines, tags));
  return problems;
}

/** The guest joining from inside the tavern, where he stays, each having moved doors of his own. */
async function joinsInside(pair, callPage, lines, tags) {
  const [host, guest] = pair.pages;
  for (const page of pair.pages) await callPage(page, 'coopPartyLeave');
  await pair.run(HEARD_FRAMES);
  await callPage(host, 'coopLodgersDoor', { inside: false, uses: false });
  await leaveShut(pair, callPage, host, [4]);
  await leaveShut(pair, callPage, guest, [1, 2]);
  await partyAgain(pair, callPage, tags);
  return allAlike(pair, callPage, lines,
    { says: 'joined from inside the tavern, door 5 shut to the host, 2 and 3 to the guest before', shut: [4] });
}

/** Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`. */
export async function lodgerDoorsShared(pair, callPage, lines, { tags, canary = false, pictures = false }) {
  await Promise.all(pair.pages.map((page) => callPage(page, 'coopEnterHouse', { id: 'tavern' })));
  await pair.run(ENTER_FRAMES);
  if (!canary) {
    return [...await doorsShared(pair, callPage, lines, pictures), ...await comesInLate(pair, callPage, lines, tags)];
  }
  await callPage(pair.pages[1], 'coopLodgersDeaf');
  const caught = (await joinsInside(pair, callPage, lines, tags)).length > 0;
  lines.push(`canary: a guest who never asks for the doors ${caught ? 'caught' : 'went unseen'}`);
  return caught ? [] : ['lodger doors: canary: a guest who never asks for the doors went unseen'];
}
