// `lab coop --scenarios server`: a run's fight on our server (the dedicated server's step 2), the room's host keeping
// the room. The server's build of the fight (server/fight) is the room's third party, in a worker of its own
// (`coopServer.worker.mjs`), on the pages' link as the lab carries it, stepped on the lab's clock with them
// (`ServerPeer`). The host wants its fight on the server; the run is started, its wave fought with both heroes
// striking the foe nearest them, cleared on the server, and both players bank.
//
// Judged: every game meets the server, the host's game plays the fight as a guest (its part `guest`, the foes it shows
// copies), the run is the server's (one begun there), each game shows the foes the server has, the heroes' hits reach
// it and its foes walk to them, the guest's hero falls and the host's raises him (the server ruling the raise: from
// play, "Revive in a party not working", #1140), the wave's clear comes to the choice on both, and the banks end the
// run on the server and bring both games back to the lobby. `--canary`: the host never wants the server, so its
// own game runs the fight, which must be caught.
import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
import { buildFight, FIGHT_BUNDLE } from './fightRooms.mjs';
import { waitFor } from './coopEnd.mjs';
import { STEP_FRAMES, leaveForLobby, pressTogether } from './coopChoiceKit.mjs';
import { labError } from './errors.mjs';

const WORKER = join(import.meta.dirname, 'coopServer.worker.mjs');
/** how often the server steps its fight (Hz), as the service will */
export const SERVER_STEP_HZ = 30;
/** the server's id on the link (a page's is a random one of eight characters) */
const SERVER_ID = 'fightsrv';
/** the frames the heroes strike for, once the wave's foes stand: 8 s */
const STRIKE_FRAMES = 480;
/** the most the foes either game shows may differ from the server's, as their reports come a ping late */
const FOES_APART = 3;
/** the frames every game has to meet the server */
const MEET_FRAMES = 240;
/** the frames a fallen hero has to be down on both games, and his partner to raise him (2.3 s a raise, a ping each
 *  way, the server's steps) */
const DOWN_FRAMES = 240;
const RAISE_FRAMES = 480;

/**
 * The server as the lab's `Pair` takes it: a party of the link with no page (`labPeer`), its calls those `callPage`
 * makes of a page (`coopFrames`, `coopLinkTime`), answered by its worker.
 */
export class ServerPeer {
  constructor(worker, start) {
    this.worker = worker;
    this.now = start;
    this.labPeer = this;
    this.last = null;
  }

  /** The server's worker started on the pair's link at the host's time, met by the pages as it says it's here
   *  (`self` its id on the link: a room of two portal groups has two, `coopLoadServers.mjs`). */
  static async open(pair, self = SERVER_ID) {
    if (!pair.channel) throw labError('coop: server: the pages have said nothing on the link yet');
    const [start] = await Promise.all([pair.host].map((page) => pair.call(page, 'coopLinkTime')));
    const workerData = { bundle: FIGHT_BUNDLE, self, channel: pair.channel, start, stepHz: SERVER_STEP_HZ };
    const server = new ServerPeer(new Worker(WORKER, { workerData }), start);
    server.self = self;
    await pair.add(server);
    return server;
  }

  url() {
    return 'the fight server';
  }

  /** The worker's answer to one message of ours. */
  ask(message) {
    return new Promise((resolve, reject) => {
      const answered = (answer) => {
        this.worker.off('error', reject);
        resolve(answer);
      };
      this.worker.once('message', answered);
      this.worker.once('error', reject);
      this.worker.postMessage(message);
    });
  }

  /** What `callPage` asks of a page, asked of the server. */
  async call(fn, args) {
    if (fn === 'coopLinkTime') return this.now;
    if (fn !== 'coopFrames') throw labError(`coop: server: no ${fn} on the server`);
    const frameMs = this.frameMs;
    const result = await this.ask({ type: 'frames', arriving: args.arriving, frames: args.frames, frameMs });
    this.now += args.frames * frameMs;
    this.last = result.state;
    return result;
  }

  clearWave() {
    return this.ask({ type: 'clearWave' });
  }

  close() {
    return this.worker.terminate();
  }
}

/** Every page's word on the server (page/coopServer.ts `ServerSeen`), the host's first. */
function seenAll(pair, call) {
  return Promise.all(pair.pageParties().map((page) => call(page, 'coopServerSeen')));
}

/** Steps the pair a turn at a time until `done(seen, server)` holds, at most `limit` frames. */
async function untilServer(pair, call, server, done, limit) {
  let seen = await seenAll(pair, call);
  for (let frames = 0; !done(seen, server.last) && frames < limit; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    seen = await seenAll(pair, call);
  }
  return { seen, met: done(seen, server.last) };
}

/** The foes a game shows that the server hasn't, or the other way round, by count (ids are the server's). */
const apart = (shown, server) => Math.abs(shown.foes.length - server.foes);

/** The run begun on every game and fought: lines of what each showed. Returns the problems. */
async function fightTheWave(pair, call, server, lines, tags) {
  const problems = [];
  await call(pair.host, 'coopStart');
  const started = await waitFor(pair, (states) => states.every((state) => state.mode === 'run'), STEP_FRAMES);
  if (!started.met) return ['server: the run never started on every game'];
  const standing = (seen, state) => state?.phase === 'fighting' && state.foes > 0;
  const came = await untilServer(pair, call, server, standing, STEP_FRAMES * 2);
  if (!came.met)
    return [`server: no wave of foes came on the server (${server.last?.phase}, ${server.last?.foes} foes)`];
  const [hostSeen] = came.seen;
  lines.push(
    `the run begun: the server's ${server.last.runs} run, its wave ${server.last.wave} of ` +
      `${server.last.foes} foes; the host's game a ${hostSeen.role} of the fight`
  );
  if (hostSeen.role !== 'guest')
    problems.push(`server: the host's game is the fight's ${hostSeen.role}, not its guest`);
  for (const page of pair.pageParties()) await call(page, 'coopServerStrike', { on: true });
  await pair.run(STRIKE_FRAMES);
  for (const page of pair.pageParties()) await call(page, 'coopServerStrike', { on: false });
  const seen = await seenAll(pair, call);
  const state = server.last;
  seen.forEach((shown, index) => {
    const copies = `${shown.copies} of them copies`;
    lines.push(`${tags[index]}'s game shows ${shown.foes.length} foes (${copies}), the server has ${state.foes}; `
      + `its hero dealt ${shown.dealt} at ${shown.at.join(', ')}`);
    if (apart(shown, state) > FOES_APART) {
      problems.push(`server: ${tags[index]}'s game shows ${shown.foes.length} foes, the server ${state.foes}`);
    }
    if (shown.copies !== shown.foes.length) {
      problems.push(`server: ${tags[index]}'s game has ${shown.foes.length - shown.copies} foes of its own`);
    }
  });
  lines.push(`the heroes' hits dealt on the server: ${state.hits} rows, ${state.kills} kills`);
  if (state.hits === 0) problems.push('server: no hero\'s hit reached the server');
  return problems;
}

/** The guest's hero falls and the host's raises him, the server's fight ruling it. Returns the problems. */
async function raiseOnServer(pair, call, server, lines) {
  const [host, guest] = pair.pageParties();
  await call(guest, 'coopServerFall');
  const bothSee = (want) => (seen) => seen[1].self === want && seen[0].partner === want;
  const down = await untilServer(pair, call, server, bothSee('down'), DOWN_FRAMES);
  if (!down.met) {
    const [hostSeen, guestSeen] = down.seen;
    return [`server: the guest's fall never showed down on both games (its own ${guestSeen.self}, the host's `
      + `${hostSeen.partner})`];
  }
  await call(host, 'coopServerRaise', { on: true });
  const raised = await untilServer(pair, call, server, bothSee('up'), RAISE_FRAMES);
  await call(host, 'coopServerRaise', { on: false });
  const [hostSeen, guestSeen] = raised.seen;
  lines.push(`the guest down on both games, the host raising it: ${raised.met ? 'up' : 'still down'} on both `
    + `(its own ${guestSeen.self}, the host's ${hostSeen.partner})`);
  return raised.met ? [] : ['server: the host never raised the fallen guest with the fight on the server'];
}

/** The wave cleared on the server, both players banking, the run over everywhere. Returns the problems. */
async function bankTogether(pair, call, server, lines) {
  await server.clearWave();
  const cleared = await waitFor(pair, (states) => states.every((state) => state.phase === 'cleared'), STEP_FRAMES);
  if (!cleared.met) return ['server: the server\'s wave cleared never came to the choice on every game'];
  const everyone = pair.pageParties().map((_, index) => index);
  await pressTogether(pair, call, everyone, 'b');
  const over = (seen, state) => state?.phase === 'over' || state?.phase === '';
  const ended = await untilServer(pair, call, server, over, STEP_FRAMES);
  lines.push(`both banked at the choice: the server's run ${ended.met ? 'over' : `still ${server.last?.phase}`}`);
  await leaveForLobby(pair, call);
  const home = await waitFor(pair, (states) => states.every((state) => state.mode === 'menu'), STEP_FRAMES);
  lines.push(`every game back in the lobby: ${home.met ? 'yes' : 'no'}`);
  const problems = [];
  if (!ended.met) problems.push('server: the banks never ended the run on the server');
  if (!home.met) problems.push('server: not every game came back to the lobby');
  return problems;
}

/** The canary's verdict, its line pushed onto `lines`: the host's own fight must have been caught. */
function canaryLines(problems, lines) {
  const caught = problems.some((problem) => problem.includes('not its guest') || problem.includes('no wave'));
  lines.push(`canary: the host never wanting the server ${caught ? 'caught' : 'went unseen'}`);
  return caught ? [] : ['server: the canary\'s fight on the host went unseen'];
}

/**
 * The run's fight on the server, the room already open on `pair` (the host and a guest). Returns the problems; its
 * lines pushed onto `lines`.
 */
export async function fightOnServer(pair, call, lines, { tags, canary, pvp }) {
  const built = await buildFight(false);
  lines.push(`the server's fight built in ${built.toFixed(1)} s, stepped at ${SERVER_STEP_HZ} Hz`);
  await call(pair.host, 'coopWantServer', { on: !canary });
  const server = await ServerPeer.open(pair);
  server.frameMs = pair.frameMs;
  try {
    const met = await untilServer(pair, call, server, (seen) => seen[0].server !== '', MEET_FRAMES);
    lines.push(`the host's game met the server: ${met.met ? 'yes' : 'no'}`);
    if (!met.met) return ['server: the host\'s game never met the server'];
    if (pvp) {
      const problems = await pvp(pair, call, lines, { tags, dedicated: true });
      const runs = server.last?.runs ?? 0;
      lines.push(`the server ran ${runs} PvP match(es)`);
      if (canary ? runs !== 0 : runs !== 1) problems.push('server: the wrong peer ran the PvP match');
      return problems;
    }
    const problems = await fightTheWave(pair, call, server, lines, tags);
    if (!problems.some((problem) => problem.includes('never started'))) {
      if (!canary) problems.push(...await raiseOnServer(pair, call, server, lines));
      problems.push(...await bankTogether(pair, call, server, lines));
    }
    return canary ? canaryLines(problems, lines) : problems;
  } finally {
    await server.close();
  }
}
