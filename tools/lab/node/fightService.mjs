// `lab fightservice`: the dedicated server end to end (the dedicated server's step 2), two games against a co-op relay
// and the fight service of the lab's own (server/relay with its fight token, server/fight/service.mjs on the server's
// build), every step of Play together the page's own clicks. The command's page hosts and a partner's page joins:
//   admitted: a private room for two opened with Dedicated server ticked; the service's yes said in the room's view and
//     its server in the room; a player's own socket saying it's the server, passed over; the guest let into the room
//     for two with the server in it (the server is no player); a run started, its fight the server's on both games
//     (the host's game its guest, every foe a copy), then both gone and the room's worker ended by itself;
//   lost: a run fought on the server, then the service replaced as a deploy replaces it (a new one started beside it,
//     the old one stopped): the run goes on, the host's game taking the fight over, its foes the server's as they
//     stood, the guest's fight the host's, nobody's run ended (in a room for three: the canary's relay counts the
//     server as a player);
//   finished: a run fought on the server, then the service stopped as a deploy stops it now (a new one started beside
//     it, the old one told to finish): the run stays the old server's to its end, then that server leaves the room and
//     the host's game gets the new one for its next run;
//   refused: the service started again with its memory full by its headroom: the host told why, its game running the
//     fights, a run's fight its own.
// Each step also reads the room events the games counted for the dashboard's Players section (src/stats/roomEvents.ts):
// the host's are the step's own, in order, and the guest counts none (each event is its deciding game's alone).
// `--canary` starts the relay counting the server among a room's players and the service taking every room whatever
// its headroom and leaving its rooms at once when stopped, and ends the run on both games as the server goes: the
// guest turned away from the room for two, the busy room given a server, the run handed over mid-fight and the run
// ended must all be caught; and drops the host's `took-over` event, which must be caught too.
import { buildFight } from './fightRooms.mjs';
import { labError } from './errors.mjs';
import { Findings, Game, STEP_MS, settle, until } from './roomGames.mjs';

/** the token the lab's relay and service share (the deploy's is Dokci's configuration) */
const TOKEN = 'the-labs-fight-token';
/** how long the service keeps a room with no player in it here (s): the deploy's is 30 */
const EMPTY_S = 2;
const TAGS = { host: 'Brannoch', guest: 'Ysolde' };
const ROOM = { kind: 'private', name: 'Fought on the server', password: '', max: 2 };
/** the id of the player's socket that says it's the server */
const FORGER = 'forger01';
/** how long the forger's word is given to reach the host (ms) */
const SETTLE_MS = 1500;
/** how long the run is watched after the server is gone (ms): past the relay's word of the server's going, and
 *  several of the host's snapshots */
const AFTER_LOST_MS = 6000;

/** how long a run is watched while the service that holds it finishes (ms): past the worker's once-a-second check,
 *  several times over */
const WHILE_FINISHING_MS = 6000;

/** how often the service's own state is read (ms) */
const SERVICE_READ_MS = 150;

/** One of the two games of `fightservice`, read by `fightServiceState`. */
const gameOf = (page, name) => new Game('fightservice', page, name, 'fightService', 'fightServiceState');

/** Waits for `done()` of the service (Node's own), at most `STEP_MS`. */
async function untilService(done) {
  const start = Date.now();
  while (!done() && Date.now() - start < STEP_MS) {
    await new Promise((resolve) => setTimeout(resolve, SERVICE_READ_MS));
  }
  return done();
}

/** The room events counted forgotten on both games, the canary's dropped event set (`drop`, '' none). */
async function eventsFrom(games, drop = '') {
  for (const game of games) await game.call('fightServiceEvents', { drop });
}

/**
 * The room events the step counted: the host's `expected`, in order, the guest's none. Waits for the last (an answer
 * comes as it comes). `fault` the canary whose flow counts others.
 */
async function eventsCounted(games, found, step, expected, fault) {
  const read = await until(games, (h) => h.events.length >= expected.length);
  const [host, guest] = read.states;
  const said = (events) => events.join(', ') || 'nothing';
  found.say(`${step}: the host counted ${said(host.events)}; the guest ${said(guest.events)}`);
  found.expect(host.events.join() === expected.join(),
    `${step}: the host counted ${said(host.events)}, not ${expected.join(', ')}`, fault);
  found.expect(guest.events.length === 0, `${step}: the guest counted ${guest.events.join(', ')}`);
}

/** Both games out of their room. */
async function bothLeave(games) {
  for (const game of games) await game.call('fightServiceLeave');
  await until(games, (host, guest) => host.session === 'off' && guest.session === 'off');
}

/** A room for two opened with Dedicated server ticked, the guest let in by its code and the run started: the
 *  states once the run's foes are on both games (null where the service never took it or the guest was turned away). */
async function fightOnServer(games, found) {
  const [host, guest] = games;
  await host.call('fightServiceCreate', { tag: TAGS.host, ...ROOM, max: 3, server: true });
  const asked = await until(games, (h) => h.session === 'hosting' && h.server !== '' && h.answer === 'yes');
  if (!asked.met) {
    found.expect(false, `the service never took the room (${asked.states[0].answer || 'no answer'})`);
    return null;
  }
  await guest.rooms('roomsJoinCode', { tag: TAGS.guest, code: asked.states[0].code });
  const joined = await until(games, (h, g) => (g.session === 'joined' && h.partners === 1) || g.session === 'failed');
  if (joined.states[1].session !== 'joined') return null;
  await host.call('fightServiceStart');
  const fought = await until(games, (h, g) => h.mode === 'run' && g.mode === 'run' && h.foes > 0 && g.foes > 0);
  found.expect(fought.met, 'the run\'s foes never came on both games');
  return fought.met ? fought.states : null;
}

/** A game's run, its part in the fight and its foes, as the lost step says them. */
function showsLost(state, name) {
  const where = state.mode === 'run' ? `in wave ${state.wave} (${state.phase})` : `in the ${state.mode}`;
  const out = state.out ? `, out (${state.out})` : '';
  const server = state.onServer ? 'on' : 'off';
  return `${name} ${where}${out}, the fight's ${state.role} (${server} the server), `
    + `${state.foes} foes, ${state.copies} of them copies`;
}

/** The service replaced mid-fight as a deploy replaces it (a new one started beside it, the old one stopped): the
 *  run goes on, its fight the host's game's. Returns the service now running. */
async function lost(games, found, startNew, service) {
  await eventsFrom(games, found.canary ? 'took-over' : '');
  const states = await fightOnServer(games, found);
  if (!states) {
    await bothLeave(games);
    return service;
  }
  const [before] = states;
  for (const game of games) await game.call('fightServiceOldLoss', { on: found.canary });
  found.say(`a run on the server: wave ${before.wave}, ${before.foes} foes on the host's screen`);
  const onServer = states.map((state) => state.onServer);
  found.expect(onServer.every(Boolean), `the run never went to the server (${onServer.join(', ')})`);
  const newer = await startNew();
  await service.close();
  await settle(games, AFTER_LOST_MS);
  const [host, guest] = await Promise.all(games.map((game) => game.state()));
  const seen = `${showsLost(host, 'the host')}; ${showsLost(guest, 'the guest')}`;
  found.say(`the service replaced mid-fight, ${AFTER_LOST_MS / 1000} s on: ${seen}`);
  for (const [state, name] of [[host, 'host'], [guest, 'guest']]) {
    found.expect(state.mode === 'run' && state.phase !== 'over' && !state.out,
      `the ${name}'s run ended as the server went (${state.mode}, ${state.phase}, out ${state.out || 'no'})`, 'endRun');
    found.expect(!state.onServer, `the ${name}'s game still waits on the server gone`);
  }
  found.expect(host.role === 'host', `the host's game isn't the fight's host (${host.role})`);
  found.expect(guest.role === 'guest', `the guest's game isn't the fight's guest (${guest.role})`);
  found.expect(host.copies === 0, `the host's game still has ${host.copies} copies of the server's foes`);
  found.expect(host.foes > 0 || host.phase !== 'fighting', 'the host\'s game lost the server\'s foes');
  // (the guest's copies the host's foes now: one may come or go between the two games' reads)
  const followed = Math.abs(guest.copies - host.foes) <= 1;
  found.expect(followed, `the guest shows ${guest.copies} foes of the host's ${host.foes}`);
  for (const game of games) await game.call('fightServiceOldLoss', { on: false });
  // (the host asks the new service once its server left: taken again)
  await eventsCounted(games, found, 'lost', ['asked', 'taken', 'run-server', 'took-over', 'retaken'], 'dropEvent');
  await eventsFrom(games);
  await bothLeave(games);
  return newer;
}

/** The service stopped as a deploy stops it (a new one started beside it, the old one told to finish, `finish`):
 *  the run under way stays the old server's, and once it's over that server leaves the room and the host's game asks
 *  the new one, which takes the room. Returns the service now running. */
async function finished(games, found, startNew, service) {
  await eventsFrom(games);
  const states = await fightOnServer(games, found);
  if (!states) {
    await bothLeave(games);
    return service;
  }
  const [before] = states;
  found.say(`a run on the server: wave ${before.wave}, ${before.foes} foes on the host's screen`);
  const newer = await startNew();
  let done = false;
  const finishing = service.finish().then(() => { done = true; });
  await settle(games, WHILE_FINISHING_MS);
  const during = await Promise.all(games.map((game) => game.state()));
  const held = service.state().rooms;
  found.say(`the service stopping mid-run, ${WHILE_FINISHING_MS / 1000} s on: it holds ${held} room(s); `
    + `${showsLost(during[0], 'the host')}; ${showsLost(during[1], 'the guest')}`);
  for (const [state, name] of [[during[0], 'host'], [during[1], 'guest']]) {
    found.expect(state.mode === 'run' && state.onServer && state.role === 'guest',
      `the ${name}'s run was handed over mid-fight as its server stopped (${state.mode}, the fight's ${state.role})`,
      'finishNow');
  }
  found.expect(!done && held === 1, `the stopping service let its room go mid-run (${held} rooms)`, 'finishNow');
  // (the run over: both heroes out of it, the room kept)
  for (const game of games) await game.call('fightServiceAbandon');
  const gone = await untilService(() => done);
  await finishing;
  const next = await until(games, (h) => h.server !== '' && h.server !== before.server && h.answer === 'yes');
  const [after] = next.states;
  found.say(`the run over: the stopping service ${gone ? 'left its room and ended' : 'still holds it'}; `
    + `the host's game ${next.met ? 'got the new server' : `has ${after.server || 'no server'} (${after.answer})`}`);
  found.expect(gone, 'the stopping service held its room after the run was over');
  found.expect(next.met, 'the host\'s game never got the new server for its next run');
  await eventsCounted(games, found, 'finished', ['asked', 'taken', 'run-server', 'left', 'retaken'], 'finishNow');
  await bothLeave(games);
  return newer;
}

/** The service taking the room: its yes, its server in the room, a forger passed over, the guest let in, a run's
 *  fight the server's on both games, and its worker ended once both are gone. */
async function admitted(games, found, relay, service) {
  const [host, guest] = games;
  await eventsFrom(games);
  await host.call('fightServiceCreate', { tag: TAGS.host, ...ROOM, server: true });
  const asked = await until(games, (h) => h.session === 'hosting' && h.server !== '' && h.answer === 'yes');
  const [opened] = asked.states;
  found.say(`a room for two with Dedicated server ticked: the service ${opened.answer === 'yes' ? 'took it' : `said "${opened.answer}"`}, `
    + `its server ${opened.server ? 'in the room' : 'never came'}; the room's view: "${opened.kindLine}"`);
  if (!asked.met) throw labError(`fightservice: the service never took the room (${opened.answer || 'no answer'})`);
  found.expect(opened.kindLine.includes('Fights run on our server'), `the room's view says "${opened.kindLine}"`);
  await host.call('fightServiceForge', { server: relay.ws, code: opened.code, id: FORGER, on: true });
  await settle(games, SETTLE_MS);
  const forged = await host.state();
  found.say(`a player's socket saying it's the server: the host's game holds ${forged.server === FORGER ? 'it' : 'the real one'}`);
  found.expect(forged.server !== FORGER, 'the host took a player\'s socket for the fight server');
  await host.call('fightServiceForge', { on: false });
  await guest.rooms('roomsJoinCode', { tag: TAGS.guest, code: opened.code });
  const joined = await until(games, (h, g) => (g.session === 'joined' && h.partners === 1) || g.session === 'failed');
  const [, guestIn] = joined.states;
  found.say(`the guest into the room for two with the server in it: ${guestIn.session}`);
  found.expect(guestIn.session === 'joined', 'the guest was turned away from a room for two holding its server', 'counted');
  if (guestIn.session !== 'joined') {
    await bothLeave(games);
    return;
  }
  await host.call('fightServiceStart');
  const fought = await until(games, (h, g) => h.mode === 'run' && g.mode === 'run' && h.foes > 0 && g.foes > 0);
  const [hostRun, guestRun] = fought.states;
  const shows = (state, name) => `${name} a ${state.role} of the server's fight (${state.onServer ? 'on' : 'off'} it), `
    + `${state.foes} foes, ${state.copies} of them copies${state.own.length ? ` (own: ${state.own.join(', ')})` : ''}`;
  found.say(`a run started: ${shows(hostRun, 'the host')}; ${shows(guestRun, 'the guest')}`);
  found.expect(fought.met, 'the run\'s foes never came on both games');
  for (const [state, name] of [[hostRun, 'host'], [guestRun, 'guest']]) {
    found.expect(state.onServer && state.role === 'guest', `the ${name}'s game isn't the server fight's guest (${state.role})`);
    found.expect(state.copies === state.foes, `the ${name}'s game has ${state.foes - state.copies} foes of its own`);
  }
  await eventsCounted(games, found, 'admitted', ['asked', 'taken', 'run-server']);
  await bothLeave(games);
  const ended = await untilService(() => service.state().rooms === 0);
  found.say(`both gone: the service's room ${ended ? 'ended by itself' : 'still held'}`);
  found.expect(ended, 'the service held its room after everyone had gone');
}

/** The service's memory full by its headroom: the host told why, its game running the fights. */
async function refused(games, found) {
  const [host] = games;
  await eventsFrom(games);
  await host.call('fightServiceCreate', { tag: TAGS.host, ...ROOM, server: true });
  const told = await until(games, (h) => h.session === 'hosting' && h.answer !== '' && h.answer !== 'asking');
  const [opened] = told.states;
  found.say(`the service busy: its answer "${opened.answer}"; the room's view: "${opened.kindLine}"`);
  found.expect(opened.answer.startsWith('busy'), `the busy service took the room ("${opened.answer}")`, 'admitAll');
  if (!opened.answer.startsWith('busy')) {
    await bothLeave(games);
    return;
  }
  found.expect(opened.kindLine.includes('Your game runs the fights'), `the room's view says "${opened.kindLine}"`);
  await host.call('fightServiceStart');
  const fought = await until(games, (h) => h.mode === 'run' && h.foes > 0);
  const [run] = fought.states;
  found.say(`a run started: the host's game the fight's ${run.role}, ${run.foes} foes, ${run.copies} of them copies`);
  found.expect(run.role === 'host' && !run.onServer, `the refused room's fight isn't the host's own (${run.role})`);
  await eventsCounted(games, found, 'refused', ['asked', 'busy', 'run-self'], 'admitAll');
  await bothLeave(games);
}

/** Runs `lab fightservice` on `side`: its page the host, a partner's page the guest. Returns the report. */
export async function runFightService(side, { canary = false } = {}) {
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const { startService } = await import('../../../server/fight/service.mjs');
  const found = new Findings('fightservice', canary);
  const built = await buildFight(false);
  found.say(`the server's fight built in ${built.toFixed(1)} s`);
  const origin = new URL(side.url).origin;
  const quiet = () => {};
  const faults = canary ? { counted: true } : {};
  const server = await startRelay({ port: 0, origins: origin, log: quiet, fightToken: TOKEN, faults });
  const ws = `ws://127.0.0.1:${server.address().port}`;
  const relay = { ws };
  const serviceFaults = canary ? { admitAll: true, finishNow: true } : {};
  const startNew = () => startService({ relay: ws, token: TOKEN, log: quiet, emptyS: EMPTY_S, faults: serviceFaults });
  let service = await startNew();
  const partner = await side.openPartner(side.heroClass);
  const games = [gameOf(side.page, 'host'), gameOf(partner, 'guest')];
  try {
    for (const game of games) {
      await game.rooms('roomsUse', { server: ws });
      await game.rooms('roomsOpen');
    }
    await admitted(games, found, relay, service);
    service = await lost(games, found, startNew, service);
    service = await finished(games, found, startNew, service);
    await service.close();
    // (the same machine, its memory all but used: its headroom refuses every room)
    service = await startService({ relay: ws, token: TOKEN, log: quiet, memoryMb: 1, faults: serviceFaults });
    await refused(games, found);
    found.judgeCanary(['counted', 'admitAll', 'endRun', 'finishNow', 'dropEvent']);
    return found.report();
  } finally {
    await side.closePartner();
    await service.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
