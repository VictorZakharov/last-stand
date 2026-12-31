// `lab coop --scenarios load-servers` (coopLoad.mjs): a room past four wanting its fights on our server. Two of the
// lab's fight servers (coopServer.mjs's `ServerPeer`, the server's own build of the fight in a worker) join the room
// on its link, one for each portal group a room of eight can have, and the host wants its fights on them. Judged:
// every game met both servers; each group fights on a server of its own (every game in it the fight's guest, its
// leader's too, and its server running one run of that group's heroes alone), but for a player gone alone, whose own
// game runs his fight whatever the room asked for (`arrange` in src/net/session.ts); and no server's reports reach a
// game of another group (counted as astray by `Traffic`). Before #1521's review a group never used the server at all:
// its leader's game ran its fight, whatever the room had asked for.
import { buildFight } from './fightRooms.mjs';
import { ServerPeer } from './coopServer.mjs';
import { callPage, PARTY_TAGS } from './coop.mjs';

/** the servers' ids on the link (a page's is a random one of eight characters) */
const SERVER_IDS = ['fightsrv0', 'fightsrv1'];
/** the frames every game has to meet both servers */
const MEET_FRAMES = 240;

/** Every page's word on itself (page/coopLoad.ts `LoadWho`), the host's first. */
function whoAll(pair) {
  return Promise.all(pair.pageParties().map((page) => callPage(page, 'coopLoadWho')));
}

/** The room's fight servers, open on its link. */
export class FightServers {
  constructor(servers) {
    this.servers = servers;
    this.ids = servers.map((server) => server.self);
    /** the games that never met both, said ('' none) */
    this.unmet = '';
  }

  /** Both servers built, opened on the pair's link and met by every game, the host wanting its fights on them. */
  static async open(pair, lines) {
    const built = await buildFight(false);
    const servers = [];
    for (const id of SERVER_IDS) {
      const server = await ServerPeer.open(pair, id);
      server.frameMs = pair.frameMs;
      servers.push(server);
    }
    await callPage(pair.host, 'coopLoadWantServer');
    const metBoth = (who) => SERVER_IDS.every((id) => who.servers.includes(id));
    let who = await whoAll(pair);
    for (let frames = 0; !who.every(metBoth) && frames < MEET_FRAMES; frames += pair.turnFrames) {
      await pair.run(pair.turnFrames);
      who = await whoAll(pair);
    }
    const fleet = new FightServers(servers);
    const short = who.flatMap((each, index) => (metBoth(each) ? []
      : [`${PARTY_TAGS[index]} met ${each.servers.join(', ') || 'none'}`]));
    const met = `met by ${who.length - short.length} of ${who.length} games`;
    lines.push(`servers: ${SERVER_IDS.length} fight servers built in ${built.toFixed(1)} s, ${met}`);
    if (short.length) fleet.unmet = `servers: ${met} in ${MEET_FRAMES} frames (${short.join('; ')})`;
    process.stderr.write(`load: ${fleet.unmet || met}\n`);
    return fleet;
  }

  /**
   * The groups as the fight runs: each page's (`pageGroups`) and each server's, the group whose games fight on it
   * (null: none). Returns every party's group, the pages' first, and the servers' ids.
   */
  async assign(pair, ids, pageGroups) {
    const who = await whoAll(pair);
    this.who = who;
    this.pageGroups = pageGroups;
    const serverGroups = this.ids.map((id) => {
      const page = who.findIndex((each) => each.fs === id);
      return page < 0 ? null : pageGroups[page];
    });
    return { groups: [...pageGroups, ...serverGroups], servers: new Set(this.ids) };
  }

  /** Each group on a server of its own, every game of it the fight's guest, each server's run its group's: the
   *  lines pushed onto `lines`, the problems returned. */
  async judge(pair, lines) {
    const who = await whoAll(pair);
    const problems = this.unmet ? [this.unmet] : [];
    const groups = [...new Set(this.pageGroups.filter((group) => group !== null))];
    const used = new Set();
    for (const group of groups) {
      const members = who.filter((_, index) => this.pageGroups[index] === group);
      const tags = who.map((_, index) => index).filter((index) => this.pageGroups[index] === group);
      const named = tags.map((index) => PARTY_TAGS[index]).join(', ');
      const on = [...new Set(members.map((each) => each.fs))];
      const roles = [...new Set(members.map((each) => each.role))];
      lines.push(`servers: group ${group + 1} (${named}) fights on ${on.join(', ') || 'no server'}, `
        + `its games the fight's ${roles.join(', ')}`);
      if (members.length === 1) {
        const own = !on[0] && roles[0] === 'solo';
        if (!own) problems.push(`servers: ${named}, gone alone, doesn't fight in his own game`);
        continue;
      }
      if (on.length !== 1 || !on[0]) problems.push(`servers: group ${group + 1}'s games aren't all on one server`);
      else if (used.has(on[0])) problems.push(`servers: two groups fight on ${on[0]}`);
      else used.add(on[0]);
      if (roles.some((role) => role !== 'guest')) {
        problems.push(`servers: group ${group + 1}'s games are its fight's ${roles.join(', ')}, not all its guests`);
      }
      const server = this.servers.find((each) => each.self === on[0]);
      const held = server?.last;
      if (server) {
        lines.push(`servers: ${server.self} runs ${held?.runs ?? 0} run(s), wave ${held?.wave}, `
          + `${held?.heroes.length ?? 0} heroes, ${held?.foes ?? 0} foes, ${held?.hits ?? 0} hit rows`);
        if (held?.heroes.length !== members.length) {
          problems.push(
            `servers: ${server.self} holds ${held?.heroes.length ?? 0} heroes, its group ${members.length}`
          );
        }
      }
    }
    return problems;
  }

  close() {
    return Promise.all(this.servers.map((server) => server.close()));
  }
}
