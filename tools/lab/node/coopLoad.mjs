// `lab coop --scenarios load --party 2..8` (#1521's review): what a room's size costs. The room filled (a room past
// a party's four opened for them all, as its create dialog does), every hero walks the village, then fights: a room
// of four or fewer as one party (the host's Start), a bigger one in portal groups of four (`takePortal`, each group
// led by its lowest slot), each fight given a crowd of husks round its arena and every hero walking and striking
// through it. Over each phase:
//   each game's link, as the relay carries it: the messages and bytes it sends the relay and those the relay sends
//     it (a message to one game a copy to that game, any other a copy to each of the room's others: relay.mjs),
//     its busiest second's sends against the relay's limit a socket (`RELAY_RATE`, past which the relay drops them),
//     and the room's traffic by kind;
//   each game's frames, by the browser's clock (nothing drawn: the game's step, its hero and its partners' copies,
//     the fight it simulates and the link);
//   the fight's messages played again through the real relay (relayLoad.mjs): its CPU and what each socket got.
// A fight's report that reaches a game outside its group is a problem (the relay carries it for nothing); the canary
// sends one group's fight to the whole room (its messages' recipient dropped), which must be caught.
// `load-servers`: the room wants its fights on our server, two of the lab's (coopLoadServers.mjs), and each portal
// group must fight on one of its own, its reports to the group alone.
import { callPage, PARTY_MOST, PARTY_TAGS } from './coop.mjs';
import { labError } from './errors.mjs';
import { relayReplay } from './relayLoad.mjs';
import { FightServers } from './coopLoadServers.mjs';
import { keepProfile, profiled as profiledOver, scriptsIn, summarize } from './profile.mjs';

/** the frames each phase is measured over (10 s of the lab's clock) */
const PHASE_FRAMES = 600;
/** a fast display's rate (Hz): the fight is measured at it too, as its reports go out each frame with news */
const FAST_HZ = 144;
/** the frames the heroes walk before a phase is counted (their copies arrived, the fight's crowd come in) */
const SETTLE_FRAMES = 120;
/** the frames every game has to be in its fight */
const START_FRAMES = 3600;
/** the husks stood round each fight's arena (a later wave's crowd) */
const CROWD = 40;
/** the battleground and wave of a portal group */
const PORTAL = { biome: 'crypt', wave: 10 };
/** a socket's most a second before the relay drops its messages (server/relay/relay.mjs `RATE`) */
const RELAY_RATE = { msgs: 400, bytes: 1 << 20 };
/** a kind of message the relay carries named by its channel, a control message by its kind too */
const kindOf = (packet) => (packet.ch === 'ctl' ? `ctl:${packet.data?.t ?? '?'}` : packet.ch);

/** KB, to a tenth */
const kb = (bytes) => (bytes / 1024).toFixed(1);

/** One game's side of the link over a phase. */
class Link {
  constructor() {
    this.up = { msgs: 0, bytes: 0 };
    this.down = { msgs: 0, bytes: 0 };
    /** each second's sends, by the second */
    this.seconds = new Map();
  }

  sent(at, bytes) {
    this.up.msgs++;
    this.up.bytes += bytes;
    const second = Math.floor(at / 1000);
    const tally = this.seconds.get(second) ?? { msgs: 0, bytes: 0 };
    tally.msgs++;
    tally.bytes += bytes;
    this.seconds.set(second, tally);
  }

  got(bytes) {
    this.down.msgs++;
    this.down.bytes += bytes;
  }

  /** The busiest second's sends (its messages, and the most bytes of any second). */
  busiest() {
    const seconds = [...this.seconds.values()];
    return {
      msgs: Math.max(0, ...seconds.map((second) => second.msgs)),
      bytes: Math.max(0, ...seconds.map((second) => second.bytes)),
    };
  }
}

/**
 * The room's traffic over a phase as the relay carries it, counted from what each page sent (`Pair.onSent`), with
 * the messages kept for the relay's replay.
 */
export class Traffic {
  /** `ids` each party's link id, `groups` each party's group (parties of one fight share one; null: none),
   *  `servers` the fight servers' ids among them (their `w` a group's fight too). */
  constructor(ids, groups, servers = new Set()) {
    this.ids = ids;
    this.groups = groups;
    this.servers = servers;
    this.links = ids.map(() => new Link());
    this.kinds = new Map();
    /** a fight's reports sent to a game outside its group: messages and bytes */
    this.astray = { msgs: 0, bytes: 0 };
    /** @type {import('./relayLoad.mjs').Sent[]} */
    this.replay = [];
    this.start = null;
  }

  /** What page `from` sent in a turn (each `{ at, data }`, `data` the local link's packet). */
  add(from, sent) {
    for (const message of sent) {
      const packet = message.data;
      if (!packet?.ch || packet.sys) continue;
      this.start ??= message.at;
      const at = message.at - this.start;
      const out = packet.to ? { ch: packet.ch, d: packet.data, to: packet.to } : { ch: packet.ch, d: packet.data };
      const text = JSON.stringify(out);
      const relayed = JSON.stringify({ ch: packet.ch, d: packet.data, from: packet.from }).length;
      this.links[from].sent(at, text.length);
      this.replay.push({ from, at, text });
      for (const index of this.recipients(packet.to, from)) {
        if (index < 0) continue;
        this.links[index].got(relayed);
        this.countKind(packet, relayed);
        if (this.strays(packet, from, index)) {
          this.astray.msgs++;
          this.astray.bytes += relayed;
        }
      }
    }
  }

  /** The places of the games a packet's `to` names (one id, a list of them, or none: every other game). */
  recipients(to, from) {
    if (!to) return this.ids.map((_, index) => index).filter((index) => index !== from);
    const named = new Set(typeof to === 'string' ? [to] : to);
    return [...named].map((id) => this.ids.indexOf(id)).filter((index) => index >= 0 && index !== from);
  }

  countKind(packet, bytes) {
    const kind = packet.data?.expedition
      ? `${kindOf({ ch: packet.ch, data: packet.data.packet })} (group)`
      : kindOf(packet);
    const tally = this.kinds.get(kind) ?? { msgs: 0, bytes: 0 };
    tally.msgs++;
    tally.bytes += bytes;
    this.kinds.set(kind, tally);
  }

  /** Whether `packet`, a fight's report, went to a game outside the sender's group. */
  strays(packet, from, to) {
    const fromServer = this.servers.has(packet.from) && packet.ch === 'w';
    if (!packet.data?.expedition && !fromServer) return false;
    return this.groups[from] !== null && this.groups[from] !== this.groups[to];
  }
}

/** Every page's link id, village slot and room size, the host's first. */
function whoIsWho(pair) {
  return Promise.all(pair.pages.map((page) => callPage(page, 'coopLoadWho')));
}

/** Each page's hero walks (and strikes in a run), its frames' times cleared. */
function moveEveryone(pair, moving) {
  const pages = pair.pageParties();
  return Promise.all(pages.map((page, index) => callPage(page, 'coopLoadBegin', { moving, offset: index * 45 })));
}

/** The groups of a room past a party: pages by village slot, four a group, a page's group by its index. */
function portalGroups(who) {
  const bySlot = who.map((each, index) => ({ ...each, index })).sort((a, b) => a.slot - b.slot);
  const groups = [];
  for (let first = 0; first < bySlot.length; first += PARTY_MOST) groups.push(bySlot.slice(first, first + PARTY_MOST));
  return groups;
}

/** The fight started: the host's Start for a party, each group's leader through the portal past one. */
async function startFights(pair, who, lines) {
  const inFight = (host, guest, states) => states.every((state) => state.mode === 'run' && state.phase === 'fighting');
  if (who.length <= PARTY_MOST) {
    await callPage(pair.host, 'coopStart');
    await pair.until(inFight, START_FRAMES, 'the party\'s fight never started on every game');
    lines.push(`fight: one party of ${who.length}, started by the host (every game in one run)`);
    return who.map(() => 0);
  }
  const groups = portalGroups(who);
  for (const group of groups) {
    const party = group.map((each) => each.id);
    await callPage(pair.pages[group[0].index], 'coopLoadPortal', { party, ...PORTAL });
    // (the room's host arranges each departure: the next group's ask waits on its answer)
    await pair.run(30);
  }
  await pair.until(inFight, START_FRAMES, 'the portal groups\' fights never started on every game');
  const said = groups.map((group) => group.map((each) => PARTY_TAGS[each.index]).join(', '));
  lines.push(`fight: ${groups.length} portal groups (${said.join('; ')}), ${PORTAL.biome} wave ${PORTAL.wave}`);
  const groupOf = who.map(() => null);
  groups.forEach((group, number) => group.forEach((each) => (groupOf[each.index] = number)));
  return groupOf;
}

/**
 * The host's page profiled over `run`, its summary a line of `lines` (`name` the phase's) and the profile kept
 * whole: where a frame's time goes (only the host's own steps: the pages are stepped one at a time).
 */
async function hostProfiled(pair, side, name, lines, run) {
  const { result, profile } = await profiledOver(pair.host, run);
  const sourceOf = await side.sourceLocator(scriptsIn(profile));
  lines.push(`${name}: the host's profile: ${summarize(profile, sourceOf)}`);
  lines.push(`${name}: the profile whole: ${keepProfile('coop-load', name, profile)}`);
  return result;
}

/**
 * Runs a phase's frames with every hero moving, counting the link; returns the traffic and each page's frames.
 * `profile` (`{ side, name, lines }`) profiles the host's page over them.
 */
async function measurePhase(pair, ids, groups, frames = PHASE_FRAMES, servers = new Set(), profile = null) {
  await moveEveryone(pair, true);
  await pair.run(SETTLE_FRAMES);
  await moveEveryone(pair, true);
  const traffic = new Traffic(ids, groups, servers);
  pair.onSent = (from, sent) => traffic.add(from, sent);
  pair.oneByOne = true;
  try {
    const run = () => pair.run(frames);
    await (profile ? hostProfiled(pair, profile.side, profile.name, profile.lines, run) : run());
  } finally {
    pair.oneByOne = false;
    pair.onSent = null;
  }
  const times = await Promise.all(pair.pageParties().map((page) => callPage(page, 'coopLoadTimes')));
  return { traffic, times };
}

/** Times the steps of a run by the wall clock, said in a line at its end (`steps: village 41 s, ...`), and each as it
 *  ends: a run of ten minutes and more said nothing till then, and one hung looked like one slow. */
class StepTimes {
  constructor(room) {
    this.steps = [];
    this.last = Date.now();
    process.stderr.write(`load: ${room} up\n`);
  }

  /** The step since the last one ended, named. */
  done(name) {
    const now = Date.now();
    this.steps.push(`${name} ${Math.round((now - this.last) / 1000)} s`);
    process.stderr.write(`load: ${this.steps.at(-1)}\n`);
    this.last = now;
  }

  /** The line saying them. */
  line() {
    return `steps: ${this.steps.join(', ')}`;
  }
}

/** A phase's lines (`place` the frames' place, `seconds` its length), and its problems. */
function phaseLines(name, place, { traffic, times }, seconds, lines) {
  const problems = [];
  const rate = (count) => Math.round(count / seconds);
  traffic.links.forEach((link, index) => {
    const busiest = link.busiest();
    const server = traffic.servers.has(traffic.ids[index]);
    const tag = server ? `the server ${traffic.ids[index]}` : PARTY_TAGS[index];
    lines.push(`${name}: ${tag} sends ${rate(link.up.msgs)} msgs/s ${kb(link.up.bytes / seconds)} KB/s, `
      + `gets ${rate(link.down.msgs)} msgs/s ${kb(link.down.bytes / seconds)} KB/s; busiest second `
      + `${busiest.msgs} msgs ${kb(busiest.bytes)} KB`);
    if (busiest.msgs > RELAY_RATE.msgs) {
      problems.push(`${name}: ${tag} sent ${busiest.msgs} messages in a second, past the relay's ${RELAY_RATE.msgs}`);
    }
    if (server) return;
    const frames = times[index][place];
    lines.push(`${name}: ${tag}'s frames ${frames.mean.toFixed(2)} ms mean, ${frames.p95.toFixed(2)} p95, `
      + `${frames.most.toFixed(1)} most (${frames.frames} frames)`);
    if (busiest.bytes > RELAY_RATE.bytes) problems.push(`${name}: ${tag} sent ${kb(busiest.bytes)} KB in a second`);
    if (!frames.frames) problems.push(`${name}: ${tag}'s frames were never timed (nothing measured)`);
  });
  const sum = (key) => traffic.links.reduce((total, link) => total + link[key].bytes, 0);
  lines.push(`${name}: the relay takes ${kb(sum('up') / seconds)} KB/s and sends ${kb(sum('down') / seconds)} KB/s`);
  const kinds = [...traffic.kinds].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 6);
  const said = kinds.map(([kind, tally]) => `${kind} ${kb(tally.bytes / seconds)} KB/s (${rate(tally.msgs)}/s)`);
  lines.push(`${name}: the relay's sends by kind: ${said.join(', ')}`);
  if (!sum('down')) problems.push(`${name}: the relay carried nothing (nothing measured)`);
  if (traffic.astray.msgs) {
    problems.push(`${name}: ${rate(traffic.astray.msgs)} fight reports a second (${kb(traffic.astray.bytes / seconds)} `
      + 'KB/s) reached games outside their group');
  }
  return problems;
}

/** The phase's messages played through the real relay: its lines and problems. */
async function relayLines(name, traffic, seconds, lines) {
  // (a room's sockets are its players': the servers' are the fight service's own, which the replay has no token for)
  if (traffic.servers.size) {
    lines.push(`${name}: (not replayed through the relay: its fight servers' sockets are the service's)`);
    return [];
  }
  const played = await relayReplay({ ids: traffic.ids, sent: traffic.replay });
  const core = (played.cpuShare * 100).toFixed(1);
  lines.push(`${name}: the relay replayed it in ${played.seconds.toFixed(1)} s at ${core}% of a core, `
    + `${Math.round(played.rss / 2 ** 20)} MB`);
  const problems = [];
  played.got.forEach((got, index) => {
    const expected = traffic.links[index].down.msgs;
    if (got.msgs < expected * 0.98) {
      problems.push(`${name}: through the relay ${PARTY_TAGS[index]} got ${got.msgs} of ${expected} messages`);
    }
  });
  const ratio = played.seconds / seconds;
  lines.push(`${name}: (the replay ran ${ratio.toFixed(2)} times the phase's own time)`);
  return problems;
}

/** The fight again with every game's frames at `FAST_HZ`, over as long: its lines and problems. */
async function fastFight(pair, ids, groups, seconds, lines, servers) {
  const fast = 1000 / FAST_HZ;
  const pages = pair.pageParties();
  const before = await Promise.all(pages.map((page) => callPage(page, 'coopLoadFrame', { ms: fast })));
  try {
    const fight = await measurePhase(pair, ids, groups, Math.round((seconds * 1000) / fast), servers);
    const name = `fight at ${FAST_HZ} Hz`;
    const problems = phaseLines(name, 'run', fight, seconds, lines);
    problems.push(...await relayLines(name, fight.traffic, seconds, lines));
    return problems;
  } finally {
    await Promise.all(pages.map((page, index) => callPage(page, 'coopLoadFrame', { ms: before[index] })));
  }
}

/**
 * Measures a filled room's village and its fights (the module's header). `canary`: the last group's leader sends
 * its fight to the whole room; `pictures` the host's and the guest's screens in each; `profiled` the phase whose
 * frames the host's page is profiled over (`side` finds its sources). Returns the problems.
 */
export async function measureLoad(pair, lines, { canary, pictures, servers: onServers = false, profiled, side }) {
  const profileOf = (name) => (profiled === name ? { side, name, lines } : null);
  const who = await whoIsWho(pair);
  const ids = who.map((each) => each.id);
  if (canary && who.length <= PARTY_MOST) throw labError('coop: load\'s canary needs a room past four (--party 5+)');
  lines.push(`a room of ${who.length} (it holds ${who[0].max}), each game stepped ${PHASE_FRAMES} frames a phase`);
  const steps = new StepTimes(`a room of ${who.length}`);
  const seconds = (PHASE_FRAMES * pair.frameMs) / 1000;
  const problems = [];
  /** the room's fight servers, with `servers` */
  let fleet = null;
  try {
    const alone = ids.map(() => null);
    const village = await measurePhase(pair, ids, alone, PHASE_FRAMES, new Set(), profileOf('village'));
    problems.push(...phaseLines('village', 'village', village, seconds, lines));
    problems.push(...await relayLines('village', village.traffic, seconds, lines));
    if (pictures) lines.push(`pictures: ${(await pair.picture('load-village')).join(', ')}`);
    await moveEveryone(pair, false);
    steps.done('village');
    fleet = onServers ? await FightServers.open(pair, lines) : null;
    if (fleet) steps.done('the servers met');
    const pageGroups = await startFights(pair, who, lines);
    steps.done('the fights started');
    const { groups, servers } = fleet ? await fleet.assign(pair, ids, pageGroups) : { groups: pageGroups };
    const fightIds = fleet ? [...ids, ...fleet.ids] : ids;
    const pages = pair.pageParties();
    const foes = await Promise.all(pages.map((page) => callPage(page, 'coopLoadCrowd', { count: CROWD })));
    lines.push(`fight: the foes each game holds: ${foes.join(', ')}`);
    if (canary) {
      const last = Math.max(...groups);
      const leader = groups.indexOf(last);
      await callPage(pair.pages[leader], 'coopLoadUnscoped', { on: true });
      lines.push(`canary: ${PARTY_TAGS[leader]} sends its group's fight to the whole room`);
    }
    const fight = await measurePhase(pair, fightIds, groups, PHASE_FRAMES, servers, profileOf('fight'));
    if (fleet) problems.push(...await fleet.judge(pair, lines));
    if (pictures) lines.push(`pictures: ${(await pair.picture('load-fight')).join(', ')}`);
    const fightProblems = phaseLines('fight', 'run', fight, seconds, lines);
    if (canary) {
      const caught = fightProblems.some((problem) => problem.includes('outside their group'));
      lines.push(`canary: ${caught ? 'caught' : 'went unseen'}`);
      problems.push(...(caught ? [] : ['coop: load\'s canary (a group\'s fight sent to the whole room) went unseen']));
    } else problems.push(...fightProblems);
    problems.push(...await relayLines('fight', fight.traffic, seconds, lines));
    steps.done('fight');
    if (!canary) problems.push(...await fastFight(pair, fightIds, groups, seconds, lines, servers));
    if (!canary) steps.done(`fight at ${FAST_HZ} Hz`);
    lines.push(steps.line());
  } finally {
    const pages = pair.pageParties();
    await Promise.all(pages.map((page) => callPage(page, 'coopLoadEnd')));
    await Promise.all(pages.map((page) => callPage(page, 'coopLoadUnscoped', { on: false })));
    await fleet?.close();
  }
  return problems;
}
