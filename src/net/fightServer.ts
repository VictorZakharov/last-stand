// A run's fight on our server (the dedicated server: `src/headless/fightPeer.ts`, built by `server/fight`): a peer of
// the room's that is no player, simulating the fight as a host's game does, so a slow or far player's game no longer
// slows everyone's fight. The room's host keeps the room (its slots, colours, tavern, trades and duels) and starts the
// run: it tells the server the party and the run (`fight`), and each guest which peer the fight is (the start's `fs`).
// From then on every game in the room, the host's too, plays the fight as a guest plays the host's (`fightRole` in
// net/role.ts): its hits, its choices and its readying go to the server, and its reports come from it.
import { COOP } from '../data/balance';
import type { BiomeId } from '../data/biomes';
import type { Profile } from '../types';
import type { AiHeroSpec } from '../game/aiHeroes';
import type { DuelSetup } from '../game/duel';
import { fight } from './role';
import { Timeline } from './timeline';
import { netLog } from './netlog';

/** A server peer's hello: `fs` 1, and its protocol (it has no look, tag nor slot). */
export interface FightServerHello { v: number; fs: 1 }

/** What the room's host tells the server as it starts a run: the run, and who in the room plays which slot (peer id,
 *  slot, class), itself among them. */
export interface FightStart {
  t: 'fight';
  biome: BiomeId;
  wave: number;
  seed: number;
  training: boolean;
  /** A weapons rack duel, with the agreed sides and watchers. */
  duel?: DuelSetup;
  /** Players controlling the foes, kept separate from the four hero slots. */
  versus?: { key: string; mobs: [string, string][] };
  /** each player: [peer id, slot, class, worn gear, best wave reached] (the gear his hits are held to: combat/hitMost.ts) */
  party: [string, number, string, Profile['equipped']?, number?][];
  /** a Versus run's AI heroes, in the slots after the party's, and how well they play: a Patch room's server alone
   *  plays them (server/patch/aiParty.ts) */
  ai?: AiHeroSpec[];
  aiLevel?: string;
  /** foes' friendly fire in the room (combat/foeFire.ts; none said: the default) */
  ff?: number;
}

export const fightServer = {
  /** the server's peer id in the room: met by its hello on the host, told by the start on a guest ('' none) */
  id: '',
  /** every server met in the room by its hello: a room of two portal groups has two, one a group's fight */
  all: new Set<string>(),
  /** the server this game's portal group fights on ('' none: the room's server, or no server) */
  group: '',
  /** whether the room's host wants its runs' fights on the server (the create-room dialog's choice; a harness's) */
  wanted: false,
  /** the server's reports' timeline, as a host's is kept on its peer (`Peer.clock` in net/session.ts) */
  clock: new Timeline(1000 / COOP.sendRate),
  /** the name the server gave the run it fights (a Patch room's: what a bank of it is known by; '' none) */
  run: '',
  /** the fight service's answer to the host's ask: '' none asked, 'asking', 'yes', or why not */
  answer: '',
};

/** What the room's view says of its fights, on its host ('' nothing asked). */
export function fightLine(): string {
  const answer = fightServer.answer;
  if (!answer) return '';
  if (answer === 'asking') return 'Asking our server to run the fights…';
  if (answer !== 'yes') return `Your game runs the fights: the server can't take this room (${answer}).`;
  return fightServer.id ? 'Fights run on our server.' : 'Fights run on our server once it\'s in the room…';
}

/** Whether a hello is a fight server's. */
export const isServerHello = (m: Record<string, unknown>): boolean => m.fs === 1;

/** The peer this game's fight messages go to and come from: the server in a run it simulates, else the room's host. */
export function fightPeer(hostId: string): string {
  const server = fightServer.group || fightServer.id;
  return fight.server && server ? server : hostId;
}

/** Whether `peer` is a fight server of the room's (the room's own, or this game's group's). */
export const isFightServer = (peer: string): boolean =>
  peer !== '' && (peer === fightServer.id || peer === fightServer.group || fightServer.all.has(peer));

/** A portal group's fight on server `fs` (net/session.ts `depart`): every game of the group its guest, its leader's too. */
export function groupFightOn(fs: string): void {
  fight.server = true;
  fightServer.group = fs;
  fightServer.clock = new Timeline(1000 / COOP.sendRate);
}

/** The room's host, starting a run: whether its fight is the server's (wanted, and a server is in the room). */
export function serverFightNow(): boolean {
  fight.server = fightServer.wanted && fightServer.id !== '';
  fightServer.clock = new Timeline(1000 / COOP.sendRate);
  if (fightServer.wanted && !fightServer.id) netLog('no fight server in the room: this game hosts the fight');
  return fight.server;
}

/** A guest, told of a run started: its fight the server's (`fs`, its peer id) or the host's (none). */
export function serverFightTold(fs: unknown): void {
  fight.server = typeof fs === 'string' && fs !== '';
  if (fight.server) fightServer.id = fs as string;
  fightServer.clock = new Timeline(1000 / COOP.sendRate);
}

/** A portal group with no server, or the room left. */
export function serverFightOff(): void {
  fight.server = false;
  fightServer.group = '';
  fightServer.run = '';
}

/** The room left: no server known. */
export function forgetFightServer(): void {
  fight.server = false;
  fightServer.id = '';
  fightServer.all.clear();
  fightServer.group = '';
  fightServer.run = '';
  fightServer.wanted = false;
  fightServer.answer = '';
}
