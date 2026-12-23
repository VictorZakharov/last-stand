// `lab hostleaves`: the room's host leaving, three games in one room against a co-op relay and fight service of the
// lab's own (server/relay, server/fight/service.mjs on the server's build), every step of Play together the page's own
// clicks. The command's page hosts, two partners' pages join, and the host leaves (who takes the room is the relay's
// choice, server/relay/heirs.mjs: each game's machine as it says it, `MACHINE.sayInstead`, set by the step):
//   village: the first guest's machine five times slower than the others', so the room goes to the second (the room's
//     host now, the other following it, one host's badge on every screen), and the old host back in by its code, a
//     guest of the new host's in the free slot;
//   run: the machines alike, so the room goes to the guest in it longest; in a run whose fight the host's game ran,
//     the new host's game takes the fight on (its foes its own), the other guest's follows it, nobody's run ended;
//   server: in a run fought on our server, the first guest's machine slower again, which counts for nothing there:
//     the fight stays the server's on both games, the room the guest's in it longest.
// `--canary` has the relay hand the room by the order joined in the village (`faults.heirByJoin`) and the games break
// the room up as its host leaves in the runs, as it was before (`handoverFaults.breakUp`): each must be caught.
import { buildFight } from './fightRooms.mjs';
import { Findings, Game, settle, until } from './roomGames.mjs';

const COMMAND = 'hostleaves';
/** the token the lab's relay and service share (the deploy's is Dokci's configuration) */
const TOKEN = 'the-labs-fight-token';
/** how long the service keeps a room with no player in it here (s): the deploy's is 30 */
const EMPTY_S = 2;
const TAGS = ['Brannoch', 'Ysolde', 'Corvin'];
const ROOM = { kind: 'private', name: 'Handed on', password: '', max: 4 };
/** how long the run is watched after the host is gone (ms): past the relay's word, and several of the new host's
 *  snapshots */
const AFTER_LEFT_MS = 6000;
/** a machine as each game says it (ms of the workload, net/machinePower.ts): alike, and five times slower */
const FAST_MS = 10;
const SLOW_MS = 50;

/** A game of the room, read by `hostLeavesState`. */
const gameOf = (page, name) => new Game(COMMAND, page, name, 'hostLeaves', 'hostLeavesState');

/** A game's room and fight, as a line says them. */
function shows(state, name) {
  const run = state.mode === 'run' ? `, in the run (${state.phase}${state.out ? `, out ${state.out}` : ''})` : '';
  const fight = state.mode === 'run'
    ? `, the fight's ${state.fightRole} (${state.onServer ? 'on' : 'off'} the server), ${state.foes} foes, `
      + `${state.copies} of them copies`
    : '';
  const partners = state.partners.join(', ') || 'none';
  return `${name}: ${state.session}, the room's ${state.roomRole}, host ${state.hostTag || 'none'}, `
    + `${state.badges} host's badges, slot ${state.slot}, partners ${partners}${run}${fight}`;
}

/** The three in one room, opened by the first (with Dedicated server ticked: `server`) and joined by code by the
 *  others one by one. Whether all three are in it. */
async function together(games, found, server) {
  const [host, ...guests] = games;
  await host.callOf('fightService', 'fightServiceCreate', { tag: TAGS[0], ...ROOM, server });
  // (with the box ticked, the server in the room before the run starts: its fight is the server's only then)
  const opened = await until(games, (h) => h.session === 'hosting' && (!server || h.serverIn));
  found.expect(opened.met, `the room never opened${server ? ' with the server in it' : ''}`);
  const code = opened.states[0].code;
  for (const [index, guest] of guests.entries()) {
    await guest.rooms('roomsJoinCode', { tag: TAGS[index + 1], code });
    const joined = await until(games, (...states) => states[index + 1].session === 'joined'
      && states[0].partners.length === index + 1);
    if (!joined.met) {
      found.expect(false, `${guest.name} never joined the room (${joined.states[index + 1].session})`);
      return false;
    }
  }
  const all = await until(games, (...states) => states.every((state) => state.partners.length === 2));
  found.expect(all.met, 'the three never all knew each other');
  return all.met;
}

/** Each game saying its machine as `machines` (ms, in the games' order) as it next joins a room. */
async function sayMachines(games, machines) {
  for (const [index, game] of games.entries()) await game.call('hostLeavesMachine', { ms: machines[index] });
}

/** Every game in the room has told the relay its machine (`machines` as set; null its own measure, said unnumbered:
 *  a report's lines are the same on every run). */
async function machinesTold(games, found, machines) {
  const told = await until(games, (...states) => states.every((state) => state.machineSaid !== null));
  found.expect(told.met, 'a game never told the relay its machine');
  const said = machines.map((ms, index) => `${TAGS[index]} ${ms === null ? 'its own measure' : `${ms} ms`}`);
  found.say(`the machines told the relay: ${said.join(', ')}`);
}

/** Every game out of its room and run. */
async function allLeave(games) {
  for (const game of games) await game.call('hostLeavesLeave');
  await until(games, (...states) => states.every((state) => state.session === 'off' && state.mode === 'menu'));
}

/** The guests' states as the heir's (the guest at `heirAt`, 1 or 2) and the other's. */
const heirAndOther = (states, heirAt) => [states[heirAt], states[3 - heirAt]];

/** The guest at `heirAt` the room's host and the other following it, each showing one host's badge (`fault`: the
 *  canary's that would leave it otherwise). */
function judgeHandedOn(found, states, heirAt, step, fault) {
  const [heir, other] = heirAndOther(states, heirAt);
  found.expect(heir.roomRole === 'host' && heir.session === 'hosting',
    `${step}: ${TAGS[heirAt]} isn't the room's host (${heir.session}, ${heir.roomRole}; `
      + `${TAGS[3 - heirAt]}'s ${other.roomRole})`, fault);
  const followed = `${other.session}, host ${other.hostTag || 'none'}`;
  found.expect(other.session === 'joined' && other.hostTag === TAGS[heirAt],
    `${step}: the other guest doesn't follow ${TAGS[heirAt]} (${followed})`, fault);
  found.expect(heir.partners.length === 1 && other.partners.length === 1,
    `${step}: the two left don't know each other (${heir.partners.length}, ${other.partners.length})`, fault);
  for (const [state, name] of [[heir, 'the new host'], [other, 'the other guest']]) {
    if (state.session === 'off') continue;
    found.expect(state.badges === 1, `${step}: ${name} shows ${state.badges} host's badges`);
  }
}

/** The host leaving the room in the village, the first guest's machine too slow to host it: the room handed to the
 *  second, and the old host back in by its code. */
async function inVillage(games, found) {
  const heirAt = 2;
  const machines = [FAST_MS, SLOW_MS, FAST_MS];
  await sayMachines(games, machines);
  if (!await together(games, found, false)) return;
  await machinesTold(games, found, machines);
  const [host] = games;
  await host.call('hostLeavesLeave');
  const handed = await until(games, (h, ...guests) => h.session === 'off'
    && guests.some((guest) => guest.roomRole === 'host')
    && guests.every((guest) => guest.roomRole === 'host' || guest.hostTag !== TAGS[0]));
  const [, first, second] = handed.states;
  found.say(`the host gone from the village, the first guest's machine ${SLOW_MS / FAST_MS} times slower: `
    + `${shows(first, 'the first guest')}; ${shows(second, 'the second')}`);
  judgeHandedOn(found, handed.states, heirAt, 'village', 'heirByJoin');
  const [heir] = heirAndOther(handed.states, heirAt);
  if (heir.roomRole === 'host') {
    // (the old host back by its code: a guest of the new host's, given the slot it freed)
    await host.rooms('roomsJoinCode', { tag: TAGS[0], code: heir.code });
    const back = await until(games, (...states) => states[0].session === 'joined'
      && states[heirAt].partners.length === 2);
    const [again, newHost] = [back.states[0], back.states[heirAt]];
    found.say(`the old host back in: ${shows(again, 'the old host')}; ${shows(newHost, 'the new host')}`);
    found.expect(back.met && again.hostTag === TAGS[heirAt],
      `the old host back in isn't the new host's guest (${again.hostTag})`);
    found.expect(again.slot === 0, `the old host back in took slot ${again.slot}, not the one it freed`);
    found.expect(again.coloursApart && newHost.coloursApart, 'two heroes in the room wear one colour');
  }
  await allLeave(games);
}

/** The host leaving a run (its fight on our server: `server`, where the first guest's machine is slower, which counts
 *  for nothing there): the room the first guest's, and the run going on for the two left. */
async function inRun(games, found, server) {
  const step = server ? 'a run on the server' : 'a run';
  const heirAt = 1;
  // (on the server the others say their own measures, which count for nothing there: the measure itself checked)
  const machines = server ? [null, SLOW_MS, null] : [FAST_MS, FAST_MS, FAST_MS];
  await sayMachines(games, machines);
  if (!await together(games, found, server)) return;
  await machinesTold(games, found, machines);
  const [host] = games;
  await host.call('hostLeavesStart');
  const fought = await until(games, (...states) => states.every((state) => state.mode === 'run' && state.foes > 0));
  found.expect(fought.met, `${step}: its foes never came on every game`);
  if (!fought.met) {
    await allLeave(games);
    return;
  }
  const onServer = fought.states.map((state) => state.onServer);
  found.expect(onServer.every((on) => on === server), `${step}: the fight on the server? ${onServer.join(', ')}`);
  await host.call('hostLeavesLeave');
  await settle(games, AFTER_LEFT_MS);
  const states = await Promise.all(games.map((game) => game.state()));
  const [heir, other] = heirAndOther(states, heirAt);
  const seen = `${shows(heir, 'the new host')}; ${shows(other, 'the other')}`;
  found.say(`${step}, the host gone ${AFTER_LEFT_MS / 1000} s: ${seen}`);
  judgeHandedOn(found, states, heirAt, step, 'breakUp');
  for (const [state, name] of [[heir, 'the new host'], [other, 'the other guest']]) {
    const where = `${state.mode}, ${state.phase}, out ${state.out || 'no'}`;
    found.expect(state.mode === 'run' && state.phase !== 'over' && !state.out,
      `${step}: ${name}'s run ended as the host left (${where})`, 'breakUp');
  }
  if (server) {
    for (const [state, name] of [[heir, 'the new host'], [other, 'the other guest']]) {
      const part = `${state.fightRole}, ${state.copies} of ${state.foes} copies`;
      found.expect(state.onServer && state.fightRole === 'guest' && state.copies === state.foes,
        `${step}: ${name}'s fight is no longer the server's (${part})`, 'breakUp');
    }
  } else {
    found.expect(heir.fightRole === 'host' && heir.copies === 0,
      `${step}: the new host's game doesn't run the fight (${heir.fightRole}, ${heir.copies} copies)`, 'breakUp');
    found.expect(other.fightRole === 'guest' && Math.abs(other.copies - heir.foes) <= 1,
      `${step}: the other guest shows ${other.copies} copies of the new host's ${heir.foes} foes`, 'breakUp');
  }
  await allLeave(games);
}

/** Runs `lab hostleaves` on `side`: its page the room's first host, two partners' pages its guests. */
export async function runHostLeaves(side, { canary = false } = {}) {
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const { startService } = await import('../../../server/fight/service.mjs');
  const found = new Findings(COMMAND, canary);
  const built = await buildFight(false);
  found.say(`the server's fight built in ${built.toFixed(1)} s`);
  const quiet = () => {};
  // (the canary's relay fault, read as each room is handed on: set for the village's step alone. The round trips held
  // alike, as three pages of one PC are: on a lent PC busy with other jobs two of them came out over 15 ms apart, and
  // the room rightly went to the nearer, not to the one in it longest)
  const faults = { heirByJoin: false, tripsAlike: true };
  const origins = new URL(side.url).origin;
  const relay = await startRelay({ port: 0, origins, log: quiet, fightToken: TOKEN, faults });
  const ws = `ws://127.0.0.1:${relay.address().port}`;
  const service = await startService({ relay: ws, token: TOKEN, log: quiet, emptyS: EMPTY_S });
  const pages = [side.page, await side.openPartner(side.heroClass), await side.openPartner(side.heroClass)];
  const games = pages.map((page, index) => gameOf(page, ['host', 'first guest', 'second guest'][index]));
  try {
    for (const game of games) {
      await game.rooms('roomsUse', { server: ws });
      await game.rooms('roomsOpen');
    }
    faults.heirByJoin = canary;
    await inVillage(games, found);
    faults.heirByJoin = false;
    for (const game of games) await game.call('hostLeavesBreakUp', { on: canary });
    await inRun(games, found, false);
    await inRun(games, found, true);
    found.judgeCanary(['heirByJoin', 'breakUp']);
    return found.report();
  } finally {
    for (const game of games) {
      await game.call('hostLeavesBreakUp', { on: false }).catch(() => {});
      await game.call('hostLeavesMachine', { ms: null }).catch(() => {});
    }
    await side.closePartner();
    await service.close();
    await new Promise((resolve) => relay.close(resolve));
  }
}
