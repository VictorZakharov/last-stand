// `lab coop --scenarios castle`'s minimap (page/coopCastleMap.ts reads it): both in the keep's hall, then one on the
// bridge over it, then one gone back out to the ward. Each game's map must show the other where he is, dimmer on
// another floor, and at the way to him once he's in another place; and a ping of his there is none of this map's.
// Then the large map in the ward: Tab stays the scoreboard's in a party, and M's says who is in the keep.

/** where each stands: down the hall's middle, and on the bridge over its other end (m) */
const HALL = [0, 0];
const FAR_HALL = [0, 8];
const BRIDGE = 4.5;
/** a spot of the hall nobody stands near, pinged, and what's read there with nothing to see */
const EMPTY = [0, 4];
/** the keep's door on its own map, and on the ward's (`data/castle.ts` says the ward's) */
const INDOORS = [0, 13];
/** the pixels of a colour that make a mark, and what a spot with none may have */
const SEEN = 12;
const STRAY = 4;
/** the frames a move or a ping is given to come over the link and show, a ping to go, and a door to be gone through */
const HEARD = 90;
const PING_SHOWN = 30;
const PING_GONE = 420;
const ROOM_FRAMES = 3600;

/** the frames the large map is given to unfold at a time, and how often it's asked after: painted by a worker, in the
 *  browser's own time */
const UNFOLDS = 60;
const LOOKS = 60;
const LOOK_EVERY_MS = 250;

/** What `seen` shows, in a word: a partner, a partner on another floor, or nothing. */
function shows(seen) {
  if (seen.bright >= SEEN) return 'bright';
  if (seen.dim >= SEEN) return 'dim';
  return seen.bright + seen.dim <= STRAY ? 'nothing' : `${seen.bright} and ${seen.dim} px`;
}

/** The guest gone through a door, `go` his game's way, waited for till he's in `room`. */
async function guestGoes(pair, callPage, go, args, room) {
  await callPage(pair.guest, go, args);
  for (let frames = 0; frames < ROOM_FRAMES; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    if ((await callPage(pair.guest, 'coopHousePartyState')).room === room) break;
  }
  await pair.run(HEARD);
}

/** The guest's large map out in the ward, the host in the keep: by Tab, which must leave it shut, and by M. */
async function largeMapFound(pair, callPage, lines) {
  const { guest } = pair;
  const problems = [];
  await callPage(guest, 'coopMapKey', { code: 'Tab' });
  await pair.run(UNFOLDS);
  if ((await callPage(guest, 'coopLargeMapSeen')).open) problems.push("Tab opened the guest's large map in a party");
  await callPage(guest, 'coopMapKey', { code: 'KeyM' });
  let seen = { open: false, inside: '' };
  for (let look = 0; look < LOOKS && !(seen.open && seen.inside); look++) {
    await pair.run(UNFOLDS);
    await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
    seen = await callPage(guest, 'coopLargeMapSeen');
  }
  lines.push(`the guest's large map in the ward: ${seen.open ? 'open' : 'shut'}, the keep says "${seen.inside}"`);
  if (!seen.open) problems.push("M never opened the guest's large map in the ward");
  else if (!seen.inside) problems.push("the guest's large map: the host in the keep isn't said there");
  await callPage(guest, 'coopVillageMap', { on: false });
  await pair.run(UNFOLDS);
  return problems;
}

/** The partner's arrow, his mark at a way and his pings, on both games' maps of Highwarden. */
export async function castleOnMaps(pair, callPage, lines, { canary }) {
  const problems = [];
  const [host] = pair.pages;
  const { guest } = pair;
  const drawing = (on) => Promise.all(pair.pages.map((page) => callPage(page, 'coopDrawing', { on })));
  const door = await host.evaluate(async () => (await import('/src/data/castle.ts')).KEEP_DOOR.at);
  const expect = async (page, who, what, at, wanted) => {
    const [there, empty] = await callPage(page, 'coopCastleMapSeen', { spots: [at, EMPTY] });
    lines.push(`${who}'s map, ${what}: ${shows(there)} (${there.bright}/${there.dim} px)`);
    if (shows(there) !== wanted) problems.push(`${who}'s map: ${what} shown ${shows(there)}, not ${wanted}`);
    // (a map all of a partner's colour would show him anywhere)
    if (page === host && shows(empty) !== 'nothing') problems.push(`${who}'s map: ${shows(empty)} where nobody is`);
  };
  const guestStands = async (at, floor) => {
    await callPage(host, 'coopCastleMapStand', { at: HALL, floor: 0 });
    await callPage(guest, 'coopCastleMapStand', { at, floor });
    await pair.run(HEARD);
  };
  const pinged = async (what, wanted) => {
    await callPage(host, 'coopCastleMapChanged', { at: EMPTY, keep: true });
    await callPage(guest, 'coopCastleMapPing', { at: EMPTY });
    await pair.run(PING_SHOWN);
    const changed = await callPage(host, 'coopCastleMapChanged', { at: EMPTY, keep: false });
    lines.push(`the host's map, ${what}: ${changed} px changed`);
    if ((changed >= SEEN) !== wanted) problems.push(`the host's map: ${what} ${wanted ? 'not ' : ''}shown`);
    await pair.run(PING_GONE);
  };
  // (the map's picture goes to the card only as frames are drawn)
  await drawing(true);
  await guestStands(FAR_HALL, 0);
  await expect(host, 'the host', 'the guest on his floor', FAR_HALL, 'bright');
  await expect(guest, 'the guest', 'the host on his floor', HALL, 'bright');
  await pinged('a ping of the guest beside him', true);
  await guestStands(FAR_HALL, BRIDGE);
  // (the canary: the guest above looked for as if he stood below)
  await expect(host, 'the host', 'the guest on the bridge over him', FAR_HALL, canary ? 'bright' : 'dim');
  await expect(guest, 'the guest', 'the host in the hall under him', HALL, 'dim');
  // (from the hall's middle its door lies outside the round, as zoomed as the map opens)
  await callPage(host, 'coopCastleMapStand', { at: FAR_HALL, floor: 0 });
  await guestGoes(pair, callPage, 'coopLeaveHouse', undefined, 'castle');
  await expect(host, 'the host', 'the guest gone out to the ward, at its door', INDOORS, 'bright');
  await expect(guest, 'the guest', "the host in the keep, at the keep's door", door, 'bright');
  await pinged('a ping of the guest out in the ward', false);
  problems.push(...await largeMapFound(pair, callPage, lines));
  await drawing(false);
  await guestGoes(pair, callPage, 'coopEnterHouse', { id: 'castleKeep' }, 'castleKeep');
  return problems;
}
