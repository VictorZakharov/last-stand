// Co-op sessions: hosting or joining a room, the shared lobby, and the players' own state.
// Every game reports its own player (position, aim, life, casts, the hits it took) to the others,
// in the lobby and in a run, each message stamped with its clock; the host's game also reports the
// fight (net/sync). Each partner's reports are played out on its own timeline (net/timeline), a
// little behind the freshest, so its character moves smoothly and casts in step with its body
// whatever the link's jitter. The host hands out the party slots (0 is the host) and starts the
// runs. Built for up to COOP.maxPlayers.
import { awayToSay, heardFrom } from './afk';
import { readingHeard, readingSaid } from './reading';
import { ROOM_IDS, type RoomId } from '../data/houses';
import { G } from '../state';
import { COOP } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import { BIOME_IDS, type BiomeId } from '../data/biomes';
import { Player, setActionSink, type PlayerAction } from '../entities/player';
import { openLink, RoomRefused, ServerDown, SERVER_DOWN, type Link, type RefusedWhy, type RoomCard } from './transport';
import { netLog, serverPings } from './netlog';
import { mine, freshNumbers, type RunNumbers } from '../game/stats';
import { setTrainingNet } from '../game/run';
import { fairTrainingOpts, readTrainingOpts, type TrainingOpts } from '../types';
import { fight, fightHost, readying, role } from './role';
import { fightPeer, fightServer, forgetFightServer, isServerHello, serverFightNow, serverFightOff, serverFightTold, type FightStart } from './fightServer';
import { serverGoneMidRun } from './fightTakeover';
import { handedOn, handoverNote, runHandedOn } from './hostHandover';
import { reportMachine } from './machinePower';
import { ownOffset, setHostOffset } from '../game/clock';
import { clearPendingRoom, joinInRoom } from '../game/rooms';
import { aloneIn, atTable, followedInto, inOwnHouse, sharesHome, showCarriedGear, visiting } from '../game/home';
import { homePeerLeft } from './homeVisits';
import { hostSync, stopSync, onWorld, onGuestControl, sendWorld, playWorld, onGuestHits, takeHits, foesAsked, foesTold, setToHost, type HitReport, type SpawnEvent, type WorldMessage } from './sync';
import { Playout, Smoother, Timeline, Track, type Pose } from './timeline';
import { portraitOf, receivePortrait } from './portraits';
import { cleanTag, sameTag, saveTag, tagProblem } from './nameTag';
import { changedColour, colourOf, freeColour, ownColour, saveColour, savedColour, setRoomColour, roomColoursOf } from './heroColour';
import type { HeroColourId } from '../data/heroColours';
import { setGroundNet, addDrop, removeDrop, receiveItem, groundDrops, clearGround, type GroundDrop } from '../game/groundItems';
import { setPingNet, clearPings } from '../game/ping';
import { setWardTouchNet } from './wardTouch';
import {
  answerPlace, duelQuit, duelSetup, duelWord, heldHidden, readSetup, setDuelNet, setupNow, takeSetup, wantPlace,
  type AskRefusal, type DuelPart, type DuelSetup,
} from '../game/duel';
import { fireShare, heroFire, setHeroFireNet } from '../game/friendlyFire';
import { foeFire, foeFireShare } from '../combat/foeFire';

import { setChatNet, chatNote, clearChat } from './chat';
import { hearerOf } from './messages';
import { setTradeNet, tradePeerLeft, endRoomTrades, endTrades, updateTrade } from './trade';

import type { Profile } from '../types';
import { ilvlReached, legalFrom, legalGear } from '../loot/legal';
import { LEGAL } from '../data/legal';
import { lookOf as heroLookOf, type HeroLook } from '../data/heroLooks';
import { buildableLook, readyLook } from '../game/looks';

import { PROTOCOL } from './protocol';
import { cleanRecord } from '../chess/rating';
import { setTavernLink } from './tavernLink';
import { partnerWatches, readWatch, runToWatch, watchingRun, type RunWatch } from './watchJoin';
import { stepNow } from '../core/steadySteps';
import { formLeft, formOfPartner } from '../combat/colossusState';
export { PROTOCOL };
/** how often a public room's host sends its card again, besides as it changes (ms: the relay drops one not sent within
 *  75 s, `server/relay/rooms.mjs`) */
const CARD_EVERY = 20_000;

/** What kind of room a host opens: listed for anyone, found by its code alone, or by its code and a password. */
export type RoomKind = 'public' | 'private' | 'password';
/** How a host opens its room (`hostRoom`). */
export interface RoomPlan {
  kind: RoomKind; name: string; max: number; password: string;
  /** whether the players' friends see the room and may join it from their Friends tab (net/friends.ts) */
  friends?: boolean;
  /** whether its runs' fights are asked of our server (net/fightServer.ts) */
  server?: boolean;
  /** the share of a partner's hit a hero takes in its runs (`HERO_FIRE`, game/friendlyFire.ts; 0: none) */
  heroFire?: number;
  /** the share of a foe's hit another foe takes in its runs (`FRIENDLY_FIRE`, combat/foeFire.ts; 0: none) */
  foeFire?: number;
}
/** the most a room's name may be (characters, as the relay keeps it) */
export const ROOM_NAME_MAX = 32;
/** what a player is told when a room turns them away, by why */
const REFUSED: Record<RefusedWhy, string> = {
  'needs-password': 'This room needs a password.',
  password: 'That password isn\'t right. Ask the host for it and try again.',
  tries: 'Too many wrong passwords. Wait a minute, then try again.',
  wait: 'The room is still opening. Try again in a moment.',
  taken: 'That room code is taken. Open the room again for a new one.',
  full: 'That room is full.',
  'old-server': 'The co-op server needs an update before public and password rooms work. Open a private room for now.',
};
/** how long a guest waits for the host before giving up (s) */
const JOIN_TIMEOUT = 25;
/** the most foes a guest may ask about at once (the arena never holds more than this many) */
const ASKED_MOST = 64;
/** room codes: no look-alike letters or digits */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** A player's hero as the room sees him: his class, gear, portrait, and his look and hair colour (data/heroLooks.ts) */
export interface Look {
  cls: string; eq: Profile['equipped']; av?: string | null; hl?: HeroLook;
  /** the player's best wave cleared, any battleground (the save's `records.bestWave`): Play together's party cards
   *  show it beside the gear's level (PROTOCOL 37) */
  best?: number;
  /** the player's chess rating (chess/rating.ts), once a rated game has moved it: the inspect window shows it, and a
   *  rated game with him is weighed against it */
  cr?: number;
}

/** A partner's chess rating as his look says it, made sound (none: not said, or not a rating). */
const cleanRating = (look: Look | null | undefined): void => {
  if (!look || look.cr === undefined) return;
  const r = cleanRecord({ rating: look.cr });
  if (r) look.cr = r.rating;
  else delete look.cr;
};

export type SessionStatus = 'off' | 'hosting' | 'joining' | 'joined' | 'failed';

/** A partner: its slot and character, and its reports as they're played out (its clock, where its character is, what
 *  it did). */
interface Peer {
  id: string; slot: number; player: Player | null; look: Look | null; inRun: boolean;
  /** the village's house it stands in (its room's index in `ROOM_IDS` + 1), 0 the village itself */
  room: number;
  visiting?: string;
  planning?: boolean;
  emptyHands?: Player;
  /** its player's name tag (net/nameTag) */
  tag: string;
  /** the colour its hero wears (net/heroColour: the host gave it) */
  colour: HeroColourId | null;
  /** sent the start of a run and not yet in it: readying it (the host's countdown holds for it) */
  readying: boolean;
  /** how far along its readying is (0 to 1), as its `rdy` reports say (the host's party frames show it) */
  readyShare: number;
  /** its run in numbers and its round trips to the server, as it reports them (the scoreboard) */
  numbers: RunNumbers; rtt: number | null; pings: number[];
  clock: Timeline; track: Track<StateMsg>; smooth: Smoother; actions: Playout<PlayerAction>;
  /** whether its reports have placed its hero yet: made, he stands on the party's spawn by the fountain until his
   *  timeline reaches his first report, and showed there a moment (from play, "heroes on the fountain briefly") */
  placed: boolean;
}

/** What the rest of the game does when the session changes (set by main). */
export interface SessionHooks {
  /** the host started a run: a guest starts its side of it */
  startRun(biome: BiomeId, wave: number, seed: number, training: boolean, topts: TrainingOpts): void;
  /** the host started a duel: a guest starts its side of it */
  startDuel(setup: DuelSetup, seed: number): void;
  /** joined a party in a run: its run to watch (none: a duel, or a run that can't be watched) */
  inProgress(watch: RunWatch | null): void;
  /** the host left, or the room broke up */
  hostGone(): void;
  /** anything the lobby shows changed (status, partner, roster) */
  changed(): void;
}

export const session = {
  status: 'off' as SessionStatus,
  code: '',
  /** why joining failed */
  error: '',
  /** joining failed as the room already has our name tag: we're asked for another */
  renameAsked: false,
  /** joining failed as the room is locked and we gave no password, or a wrong one: the dialog asks for it */
  passwordAsked: false,
  /** the room as its host opened it: listed or not, locked or not, its name and how many it holds (a guest knows the
   *  kind only as `locked`, from a password it gave) */
  kind: 'private' as RoomKind,
  roomName: '',
  max: COOP.maxPlayers,
  /** whether the players' friends see the room and may join it (the host's choice, told to its guests) */
  friends: true,
  /** the local player's name tag in the room (net/nameTag) */
  tag: '',
  /** hosting, the room's link to the co-op server not yet open (the dialog says it's opening) */
  opening: false,
  /** the host's peer id, on a guest */
  hostId: '',
  /** the host's lobby choice, shown on a guest */
  biome: null as BiomeId | null,
  wave: 1,
  training: false,
  /** the host's training options, shown on a guest's ghost card (the host picks) */
  topts: fairTrainingOpts(),
  peers: new Map<string, Peer>(),
};

let link: Link | null = null;
let hooks: SessionHooks;
let joinTimer: ReturnType<typeof setTimeout> | undefined;
let sendT = 0;
/** when the local player's numbers go out next (s) */
let numbersT = 0;
/** the local player's actions since the last send, in order */
let actions: PlayerAction[] = [];
/** Host allocations can arrive before another guest's hello; keep them by slot until its body exists. */
let roomColours = new Map<number, HeroColourId>();
let colourRequest = 0;
let pendingColour: { id: HeroColourId | null; request: number } | null = null;

/** Change solo immediately, or ask the host to reserve an available party colour without leaving the room. */
export function chooseColour(id: HeroColourId | null): void {
  if (id !== null && !colourOf(id)) return;
  if (role.current === 'solo') {
    saveColour(id);
    G.player.setColour(ownColour());
    hooks.changed();
  } else if (role.current === 'host') {
    const current = ownColour()!;
    const next = changedColour([...session.peers.values()].map(p => p.colour), id, current);
    if (id === null || next === id) saveColour(id);
    wearRoomColour(next);
    publishColours();
    hooks.changed();
  } else if (session.status === 'joined') {
    pendingColour = { id, request: ++colourRequest };
    send('ctl', { t: 'colour?', col: id ?? '', request: colourRequest }, session.hostId);
  }
}

function publishColours(ack?: { slot: number; request: number }): void {
  const list = [{ slot: G.player.slot, col: ownColour()! },
    ...[...session.peers.values()].map(p => ({ slot: p.slot, col: p.colour! }))];
  roomColours = new Map(list.map(p => [p.slot, p.col]));
  send('ctl', { t: 'colours', list, ack });
}

function receiveColours(m: Record<string, unknown>): void {
  const next = roomColoursOf(m.list, COOP.maxPlayers);
  const mine = next?.get(G.player.slot);
  if (!next || !mine) return;
  roomColours = next;
  wearRoomColour(mine);
  for (const peer of session.peers.values()) {
    const colour = next.get(peer.slot);
    if (colour) {
      peer.colour = colour;
      if (peer.player) peer.player.setColour(colour);
      else makePlayer(peer);
    }
  }
  const ack = m.ack as { slot?: number; request?: number } | undefined;
  if (pendingColour && ack?.slot === G.player.slot && ack.request === pendingColour.request) {
    if (pendingColour.id === null || pendingColour.id === mine) saveColour(pendingColour.id);
    pendingColour = null;
  }
  hooks.changed();
}

export function initSession(h: SessionHooks): void {
  hooks = h;
  setToHost((m) => sendFight(m));
  setActionSink((a) => { if (link) actions.push(a); });
  window.addEventListener('pagehide', () => leaveRoom());
}

const newCode = (): string => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

/** The invite link: this page with the room in it. */
export const inviteLink = (): string => {
  const u = new URL(location.href);
  u.search = '';
  u.searchParams.set('room', session.code);
  // (how this game links, so the guest's links the same way: `?net=local`, another relay server)
  const own = new URLSearchParams(location.search);
  for (const k of ['net', 'server']) { const v = own.get(k); if (v) u.searchParams.set(k, v); }
  return u.toString();
};

/** This page's address without an invite's room. */
function addressWithoutRoom(): string {
  const address = new URL(location.href);
  address.searchParams.delete('room');
  return `${address.pathname}${address.search}`;
}

/** A room code from the address bar (an invite link), if any. */
export function invitedRoom(): string | null {
  const c = new URLSearchParams(location.search).get('room');
  return c && /^[A-Z0-9]{4,8}$/i.test(c) ? c.toUpperCase() : null;
}

export const myLook = (): Look => ({
  cls: G.profile.classId, eq: G.profile.equipped, av: portraitOf(G.player), hl: G.player.heroLook, best: G.profile.records.bestWave,
  ...(G.profile.chess?.games ? { cr: G.profile.chess.rating } : {}),
});

/** A player's look as this game knows it: the local one's own, a partner's as its hello and look said it. */
export function lookOf(p: Player): Look | null {
  if (p.local) return myLook();
  for (const peer of session.peers.values()) if (peer.player === p) return peer.look;
  return null;
}

/** Takes the local player's name tag for a room, kept for next time; false (the session failed, saying why) if it
 *  can't be used. */
function takeTag(typed: string): boolean {
  const tag = cleanTag(typed);
  const problem = tagProblem(tag);
  if (problem) {
    session.status = 'failed';
    session.error = problem;
    session.renameAsked = false;
    hooks.changed();
    return false;
  }
  session.tag = tag;
  saveTag(tag);
  return true;
}

// --- rooms -------------------------------------------------------------------------------
/** A room's name as a host types it: its spaces one, at most `ROOM_NAME_MAX` characters; the host's tag's room if
 *  none is typed. */
export function roomNameOf(typed: string, tag: string): string {
  const name = [...typed.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, ROOM_NAME_MAX).join('');
  return name || [...`${tag}'s room`].slice(0, ROOM_NAME_MAX).join('');
}

/** A public room's card for the relay's list, as the room stands now. */
function roomCard(): RoomCard {
  return {
    name: session.roomName, tag: session.tag, cls: G.profile.classId, map: G.arena.biome,
    wave: G.run && !G.run.duel ? G.run.wave : session.wave, run: Boolean(G.run && !G.run.training && !G.run.duel),
    v: PROTOCOL,
  };
}
let cardTimer: ReturnType<typeof setInterval> | undefined;
let cardSent = '';
/** A listed room's host (public or locked): its card sent to the relay if it changed, or always (`again`: it's sent every
 *  `CARD_EVERY` so the relay keeps listing it). */
export function sendCard(again = false): void {
  if (!link || role.current !== 'host' || session.kind === 'private' || session.opening) return;
  const card = roomCard();
  const said = JSON.stringify(card);
  if (!again && said === cardSent) return;
  cardSent = said;
  link.card(card);
}

/** Opens a room with the local player as its host, named `tag`; `plan` says what kind (a private room for four
 *  without it). */
export async function hostRoom(tag: string, plan: RoomPlan = { kind: 'private', name: '', max: COOP.maxPlayers, password: '' }): Promise<void> {
  if (link) return;
  if (!takeTag(tag)) return;
  session.code = newCode();
  session.status = 'hosting';
  netLog(`hosting room ${session.code} (${plan.kind}, ${plan.max})`);
  session.error = '';
  session.renameAsked = false;
  session.passwordAsked = false;
  session.kind = plan.kind;
  session.roomName = roomNameOf(plan.name, session.tag);
  session.max = Math.max(2, Math.min(COOP.maxPlayers, Math.round(plan.max)));
  session.friends = plan.friends !== false;
  heroFire.share = fireShare(plan.heroFire);
  foeFire.share = foeFireShare(plan.foeFire);
  cardSent = '';
  role.current = 'host';
  G.player.slot = 0;
  wearRoomColour(freeColour([], savedColour()));
  placeSpawns();
  session.opening = true;
  hooks.changed();
  const code = session.code;
  let opened: Link;
  const opening = { pub: plan.kind !== 'private', max: session.max, password: plan.kind === 'password' ? plan.password : '' };
  try {
    opened = await openLink(code, { host: opening });
  } catch (e) {
    netLog((e as Error).message);
    // (left while it opened: nothing to say)
    if (session.status === 'hosting' && session.code === code) {
      fail(e instanceof ServerDown ? SERVER_DOWN : e instanceof RoomRefused ? REFUSED[e.why]
        : `Couldn't open a room (${(e as Error).message})`);
    }
    return;
  }
  // (left, or another room asked for, while it opened: this link isn't wanted)
  if (session.status !== 'hosting' || session.code !== code) { opened.leave(); return; }
  link = opened;
  session.opening = false;
  wire(link);
  hostSync();
  sendCard(true);
  clearInterval(cardTimer);
  if (session.kind !== 'private') cardTimer = setInterval(() => sendCard(true), CARD_EVERY);
  hooks.changed();
  if (plan.server) void askForServer(link, code);
}

/** The room's host asks the relay for its runs' fights on our server: wanted while the service takes it, else this
 *  game runs them, and the room is told why (net/fightServer.ts). */
async function askForServer(asking: Link, code: string): Promise<void> {
  fightServer.wanted = true;
  fightServer.answer = 'asking';
  hooks.changed();
  const answer = await asking.askFight();
  // (the room left, or another opened, while it was asked)
  if (link !== asking || session.code !== code) return;
  fightServer.wanted = answer.ok;
  fightServer.answer = answer.ok ? 'yes' : answer.why;
  netLog(answer.ok ? 'the fight server takes the room' : `the fight server can't take the room (${answer.why})`);
  if (!answer.ok) chatNote(`The fight server can't take this room (${answer.why}): your game runs its fights.`);
  hooks.changed();
}

/** Joins room `code` as `tag`, with the room's `password` if it's locked (the host refuses a tag the room already
 *  has: `session.renameAsked`; the relay a wrong password: `session.passwordAsked`). */
export async function joinRoom(code: string, tag: string, password = ''): Promise<void> {
  if (link) leaveRoom();
  session.code = code.toUpperCase();
  if (!takeTag(tag)) return;
  session.status = 'joining';
  netLog(`joining room ${session.code}`);
  session.error = '';
  session.renameAsked = false;
  session.passwordAsked = false;
  session.kind = password ? 'password' : 'private';
  session.roomName = '';
  session.friends = false;
  hooks.changed();
  try {
    link = await openLink(session.code, { password: password || undefined });
  } catch (e) {
    netLog((e as Error).message);
    if (e instanceof RoomRefused) {
      fail(REFUSED[e.why]);
      session.passwordAsked = e.why === 'needs-password' || e.why === 'password' || e.why === 'tries';
      hooks.changed();
      return;
    }
    fail(e instanceof ServerDown ? SERVER_DOWN : `Couldn't reach the room (${(e as Error).message})`);
    return;
  }
  wire(link);
  clearTimeout(joinTimer);
  joinTimer = setTimeout(() => {
    if (session.status !== 'joining') return;
    fail('Nobody answered: check the code, or ask the host to open the room again.');
  }, JOIN_TIMEOUT * 1000);
}

/** Leave the room (the partners' characters go with it). */
export function leaveRoom(): void {
  clearTimeout(joinTimer);
  clearInterval(cardTimer);
  clearPendingRoom();
  if (link) { link.send('ctl', { t: 'bye' }); link.leave(); }
  link = null;
  reportMachine(null);
  // the lobby floor is the host's: a guest leaving it leaves what's there (the host keeps it)
  if (session.status === 'joined') clearGround();
  setGroundNet(null);
  setChatNet(null);
  setTradeNet(null);
  setDuelNet(null);
  duelSetup.ready.clear();
  duelSetup.asks = [];
  duelSetup.refused = null;
  clearChat();
  for (const peer of session.peers.values()) dropPlayer(peer);
  session.peers.clear();
  homePeerLeft();
  roomColours.clear();
  pendingColour = null;
  syncReadying();
  session.status = 'off';
  session.opening = false;
  session.hostId = '';
  session.biome = null;
  role.current = 'solo';
  forgetFightServer();
  setPingNet(null);
  setWardTouchNet(null);
  setTrainingNet(null);
  clearPings();
  // (back in the colour picked, or the hero's own)
  wearRoomColour(null);
  // (foes' fire as a solo game has it)
  foeFire.share = foeFireShare(undefined);
  stopSync();
  actions = [];
  G.player.slot = 0;
  placeSpawns();
  // (the village lit by our own clock again)
  setHostOffset(null);
  // an invite link in the address bar would join again on reload (the room alone taken off it: the rest is how
  // this game was opened, the relay tried by `?server=` among it, which the dialog's check of the server reads)
  if (invitedRoom()) history.replaceState(null, '', addressWithoutRoom());
  hooks?.changed();
}

function fail(why: string, rename = false): void {
  netLog(`failed: ${why}`);
  leaveRoom();
  session.status = 'failed';
  session.error = why;
  session.renameAsked = rename;
  session.passwordAsked = false;
  hooks.changed();
}

function wire(l: Link): void {
  l.onJoin((peer) => {
    // a guest introduces itself to everyone it meets; the host answers with a slot
    if (role.current === 'guest' || session.status === 'joining') send('hello', hello(), peer);
  });
  l.onLeave((peer, heir) => peerLeft(peer, heir));
  // (the relay told how fit this machine is to host the room, as its host may leave: net/machinePower.ts)
  reportMachine(l);
  l.onMessage((ch, data, from, at) => {
    const m = data as Record<string, unknown>;
    if (ch === 'hello') onHello(from, m);
    else if (ch === 'look') onLook(from, m as unknown as Look);
    else if (ch === 'pl') onState(from, m as unknown as StateMsg, at);
    else if (ch === 'ev') onActions(from, m as unknown as ActionsMsg, at);
    else if (ch === 'w') onFight(from, m as unknown as WorldMessage, at);
    else if (ch === 'dmg') onHits(from, m as unknown as HitReport[]);
    else if (ch === 'st') onNumbers(from, m as unknown as NumbersMsg);
    else if (ch === 'ctl') onControl(from, m);
  });
  if (session.status === 'joining') role.current = 'guest';
  // items on the lobby floor: every game shows them, the host says who got one first
  setGroundNet({
    dropped: (d) => send('ctl', { t: 'gdrop', d }),
    ask: (id) => {
      if (role.current !== 'guest' || !session.hostId) return false;
      send('ctl', { t: 'gtake', id }, session.hostId);
      return true;
    },
    taken: (id) => send('ctl', { t: 'gtaken', id, to: l.self }),
  });
  // a ping has no gameplay effect: every game sends its own to every other (game/ping.ts)
  setPingNet((m) => send('ctl', { t: 'ping', ...m }));
  // a hero's wall broken in the village by touch: the toucher's game tells every other (net/wardTouch.ts)
  setWardTouchNet((x, z) => send('ctl', { t: 'wardTouch', x, z }));
  // the host's training wave (re)start, told to every other game with the wave (game/run.ts)
  setTrainingNet({ reset: (wave) => send('ctl', { t: 'treset', w: wave }), hostId: () => session.hostId });
  // chat has no gameplay effect: every game sends its own to every other (net/chat.ts)
  setChatNet((text) => send('ctl', { t: 'chat', text }));
  // a trade between two players in the lobby: straight between them, the host ruling it done or off (net/trade.ts)
  setTradeNet({
    self: () => l.self,
    host: () => (role.current === 'host' ? l.self : session.hostId),
    send: (to, m) => send('ctl', m, to),
    partner: (id) => session.peers.get(id)?.player ?? null,
    inRun: (id) => { const peer = session.peers.get(id); return !peer || peer.inRun || peer.readying; },
    best: (id) => session.peers.get(id)?.look?.best ?? 0,
  });
  // a duel (game/duel.ts): the host's word of its turns to everyone, each game's hits to the hero they struck
  setDuelNet({
    round: (n, score) => send('ctl', { t: 'dround', n, score }),
    fight: (n) => send('ctl', { t: 'dfight', n }),
    won: (n, side, score) => send('ctl', { t: 'dwon', n, side, score }),
    end: (side, score) => send('ctl', { t: 'dend', side, score }),
    hits: (to, n, rows) => {
      const peer = [...session.peers.values()].find((p) => p.player === to);
      if (peer) send('ctl', { t: 'pvp', n, rows }, peer.id);
    },
    quit: () => sendControl({ t: 'dquit' }),
  });
  // friendly fire in a run (game/friendlyFire.ts): each game's hits to the partner they struck
  setHeroFireNet({
    hits: (to, rows) => {
      const peer = [...session.peers.values()].find((p) => p.player === to);
      if (peer) send('ctl', { t: 'ffh', rows }, peer.id);
    },
    roots: (to, rows) => {
      const peer = [...session.peers.values()].find((p) => p.player === to);
      if (peer) send('ctl', { t: 'ffr', rows }, peer.id);
    },
  });
}

/** Who we are, to a game we meet: our slot is -1 until the host has given us one (another guest would take our 0 as
 *  the host's slot). */
const hello = () => ({
  v: PROTOCOL, look: myLook(), tag: session.tag, host: role.current === 'host', col: ownColour() ?? '',
  slot: session.status === 'joining' ? -1 : G.player.slot,
});

/** Whether `tag` is already someone else's in the room (the host's own, or a guest's), `from` aside. */
function tagTaken(tag: string, from: string): boolean {
  if (sameTag(tag, session.tag)) return true;
  return [...session.peers.values()].some((p) => p.id !== from && sameTag(tag, p.tag));
}

function send(ch: Parameters<Link['send']>[0], data: unknown, to?: string): void { link?.send(ch, data, to); }

function onHello(from: string, m: Record<string, unknown>): void {
  netLog(`hello from ${from.slice(0, 6)} (protocol ${String(m.v)}${m.host ? ', host' : ''})`);
  if (m.v !== PROTOCOL) {
    if (role.current === 'host') send('ctl', { t: 'refuse', why: 'version' }, from);
    return;
  }
  // (our server, come to simulate the room's fights: no player, no slot; the host's to use, a guest told by the start)
  // (taken only from a peer the relay vouches for: a player's page saying it's the server is passed over)
  // (a guest keeps it too, for a room handed on to it: net/hostHandover.ts)
  if (isServerHello(m)) {
    if (link?.isServer(from)) {
      fightServer.id = from;
      hooks.changed();
    }
    return;
  }
  const look = m.look as Look;
  legalGear(look?.eq, look?.best); // (gear over what honest play makes, cut down: loot/legal.ts, #1058)
  cleanRating(look);
  const tag = cleanTag(typeof m.tag === 'string' ? m.tag : '');
  if (role.current === 'host') {
    // a new guest: a free slot, if the party has room (and no run is on: joining mid-run waits)
    if (session.peers.has(from)) return;
    // its name tag must be one the room hasn't got: the host decides, and the guest is asked for another
    if (tagProblem(tag) || tagTaken(tag, from)) { send('ctl', { t: 'refuse', why: 'name', tag }, from); return; }
    // (the host's own slot: 0, unless the room was handed on to it, net/hostHandover.ts)
    const used = new Set([G.player.slot, ...[...session.peers.values()].map((p) => p.slot)]);
    let slot = 0;
    while (used.has(slot)) slot++;
    if (slot >= COOP.maxPlayers) { send('ctl', { t: 'refuse', why: 'full' }, from); return; }
    // its colour: its pick if no one in the room wears it, else one no one does (the host decides, as for the slots)
    const colour = freeColour([ownColour(), ...[...session.peers.values()].map((p) => p.colour)], colourOf(m.col));
    addPeer(from, slot, look, tag, colour);
    const welcome = {
      t: 'welcome', slot, col: colour, biome: G.arena.biome, wave: session.wave, training: session.training,
      topts: session.topts, inRun: G.mode === 'run', tz: ownOffset(), rm: roomIndex(),
      kind: session.kind, name: session.roomName, max: session.max, fr: session.friends, ff: heroFire.share,
      fff: foeFire.share, rw: runToWatch(),
    };
    send('ctl', welcome, from);
    send('ctl', { t: 'gall', list: groundDrops() }, from);
    G.arena.rooms?.tavern.tavern?.()?.syncMugs(from);
    send('ctl', duelWordNow(), from);
    send('hello', hello(), from);
    publishColours();
    hooks.changed();
    return;
  }
  // a guest meets the host (or another guest)
  const slot = m.slot as number;
  if (m.host) session.hostId = from;
  const known = session.peers.get(from);
  if (!known && slot >= 0) {
    addPeer(from, slot, look, tag, roomColours.get(slot) ?? (m.host ? colourOf(m.col) : null));
    // (greeted back once, as our own hello may have reached it before its link knew us, and been dropped: a guest
    // joining a room of three never knew one of the others)
    if (session.status === 'joined') send('hello', hello(), from);
  } else if (known && slot >= 0 && known.slot !== slot) {
    // (met before the host gave it its slot)
    known.slot = slot;
    if (known.player) known.player.slot = slot;
    placeSpawns();
  }
  // (the colour the host gave it, said once it's in)
  if (known && slot >= 0 && roomColours.has(slot) && roomColours.get(slot) !== known.colour) {
    known.colour = roomColours.get(slot)!;
    known.player?.setColour(known.colour);
  }
  hooks.changed();
}

function onControl(from: string, m: Record<string, unknown>): void {
  // (the fight's server says only what a fight's host says: who the foes a game asked about are)
  if (fightServer.id && from === fightServer.id) {
    if (m.t === 'foes' && fight.server) foesTold(m.list as SpawnEvent[]);
    return;
  }
  if (m.t === 'colours') {
    if (role.current === 'guest' && from === session.hostId) receiveColours(m);
    return;
  }
  if (m.t === 'colour?') {
    const peer = session.peers.get(from);
    const wanted = colourOf(m.col);
    if (role.current !== 'host' || !peer?.colour || (m.col !== '' && !wanted)
      || !Number.isSafeInteger(m.request) || (m.request as number) < 1) return;
    const taken = [ownColour(), ...[...session.peers.values()].filter(p => p !== peer).map(p => p.colour)];
    peer.colour = changedColour(taken, wanted, peer.colour);
    peer.player?.setColour(peer.colour);
    publishColours({ slot: peer.slot, request: m.request as number });
    hooks.changed();
    return;
  }
  // (the host's goodbye: the relay's word of its leaving names who holds the room now, net/hostHandover.ts)
  if (m.t === 'bye') {
    if (from === session.hostId && link?.handsOn()) netLog('the host is leaving the room');
    else peerLeft(from);
    return;
  }
  if (onGround(from, m)) return;
  // (a feature's own messages, each registered by its module: chat, pings, trades, a duel's hits; net/messages.ts)
  const hearer = hearerOf(m.t);
  if (hearer) { hearer(m, from, session.peers.get(from)?.player ?? undefined); return; }
  if (role.current === 'guest') {
    if (m.t === 'welcome') {
      netLog(`welcomed into slot ${String(m.slot)}`);
      clearTimeout(joinTimer);
      session.status = 'joined';
      session.hostId = from;
      G.player.slot = m.slot as number;
      wearRoomColour(colourOf(m.col));
      session.biome = m.biome as BiomeId;
      session.wave = m.wave as number;
      session.training = m.training === true;
      session.topts = readTrainingOpts(m.topts);
      // (the room as its host opened it, for this player's friends: a room friends may not see stays unsaid)
      if (m.kind === 'public' || m.kind === 'private' || m.kind === 'password') session.kind = m.kind;
      if (typeof m.name === 'string') session.roomName = roomNameOf(m.name, '');
      if (typeof m.max === 'number') session.max = Math.max(2, Math.min(COOP.maxPlayers, Math.round(m.max)));
      session.friends = m.fr === true;
      // (the room's friendly fire, as its host set it: game/friendlyFire.ts)
      heroFire.share = fireShare(m.ff);
      foeFire.share = foeFireShare(m.fff);
      if (G.mode === 'menu' && BIOME_IDS.includes(session.biome)) G.arena.setBiome(session.biome);
      // (the village lit by the host's clock: the party stands in the same light)
      if (typeof m.tz === 'number') setHostOffset(m.tz);
      placeSpawns();
      // step over to our side of the spawn (or into the host's house, if the host stands in one)
      if (G.mode === 'menu') {
        const rm = typeof m.rm === 'number' && Number.isInteger(m.rm) ? m.rm : 0;
        const hostRoom: RoomId | null = rm > 0 && rm <= ROOM_IDS.length ? ROOM_IDS[rm - 1] : null;
        const joinedCode = session.code;
        joinInRoom(followedInto(hostRoom), G.player.slot, () => session.status === 'joined' && session.code === joinedCode);
        syncAway();
        // (the party in a run we're not in: said so, with the run to watch: net/watchJoin.ts, #956)
        if (m.inRun === true) hooks.inProgress(readWatch(m.rw));
      }
      send('hello', hello());   // our slot, to everyone
      // what we threw on the floor before joining is on the host's floor now
      for (const d of groundDrops()) send('ctl', { t: 'gdrop', d, still: 1 });
      hooks.changed();
    } else if (m.t === 'refuse') {
      netLog(`refused: ${String(m.why)}`);
      if (m.why === 'name') fail(`Someone in that room is already called ${session.tag}: pick another name tag to join.`, true);
      else fail(m.why === 'full' ? 'That room is full.' : 'That game is on another version: both reload the page to play together.');
    } else if (m.t === 'lobby') {
      session.biome = m.biome as BiomeId;
      session.wave = m.wave as number;
      session.training = m.training === true;
      session.topts = readTrainingOpts(m.topts);
      if (G.mode === 'menu') G.arena.setBiome(session.biome);
      if (typeof m.tz === 'number') setHostOffset(m.tz);
      hooks.changed();
    } else if (m.t === 'duel' && from === session.hostId) {
      // (the duel as the host has set it up at the rack, and who is ready for it)
      takeSetup(m.setup, m.ready, m.asks);
      hooks.changed();
    } else if (m.t === 'dstart' && from === session.hostId && G.mode === 'menu') {
      endTrades('a duel started');
      serverFightOff();
      const setup = readSetup(m.setup);
      if (!setup) return;
      const host = session.peers.get(from);
      if (host) host.inRun = true;
      // (our Ready was for this duel: the next asks it again, as the host's own list does; kept here, the menu after
      // the duel said this game was ready while the host waited for it, and only Not ready then Ready again got it
      // started: from play, "you need to ready and un ready, should automatically unready")
      if (!readyOfOld) duelSetup.ready.clear();
      duelSetup.asks = [];
      hooks.startDuel(setup, m.seed as number);
    } else if (m.t === 'dno' && from === session.hostId) {
      // (our ask for a place came to nothing: its holder kept it, or was asked already)
      if (Number.isInteger(m.holder) && (m.why === 'declined' || m.why === 'busy')) refused(m.holder as number, m.why);
    } else if (typeof m.t === 'string' && ['dround', 'dfight', 'dwon', 'dend'].includes(m.t) && from === session.hostId) {
      duelWord(m);
    } else if (m.t === 'foes' && from === session.hostId) {
      foesTold(m.list as SpawnEvent[]);
    } else if (m.t === 'start' && G.mode === 'menu') {
      endTrades('a run started');
      serverFightTold(typeof m.fs === 'string' && link?.isServer(m.fs) ? m.fs : '');
      const host = session.peers.get(from);
      if (host) host.inRun = true;
      hooks.startRun(m.biome as BiomeId, m.wave as number, m.seed as number, m.training === true, readTrainingOpts(m.topts));
    }
    return;
  }
  // host: a guest asking about foes it has no copy of (it missed their spawns), answered with them
  if (m.t === 'foes?') {
    const list = foesAsked((m.ids as number[]).slice(0, ASKED_MOST));
    if (list.length) send('ctl', { t: 'foes', list }, from);
    return;
  }
  // host: a guest in the run it was sent (its countdown held till then), or its choices in the run
  const peer = session.peers.get(from);
  if (m.t === 'inrun') {
    if (peer) peer.readying = false;
    syncReadying();
    return;
  }
  // host: a guest ready for the duel as set up (or no longer), told to everyone; a guest leaving a duel under way
  if (m.t === 'dready') {
    // (said for the duel at the rack alone: one said in the duel, or on its way as it began, is for no duel)
    if (!peer) return;
    if (G.mode !== 'menu' && !readyOfOld) { send('ctl', duelWordNow(), from); return; }
    if (m.on) duelSetup.ready.add(peer.slot); else duelSetup.ready.delete(peer.slot);
    sendDuelSetup(false);
    hooks.changed();
    return;
  }
  if (m.t === 'dquit') { if (peer?.player) duelQuit(peer.player); return; }
  // host: a guest picking a place at the rack, or answering an ask for its own
  if (m.t === 'dpick') {
    const part = m.part === 0 || m.part === 1 || m.part === 'watch' ? m.part : null;
    if (peer && part !== null && G.mode === 'menu') placeWanted(peer.slot, part, Number.isInteger(m.holder) ? m.holder as number : null);
    return;
  }
  if (m.t === 'danswer') { if (peer && G.mode === 'menu') askAnswered(peer.slot, m.yes === true); return; }
  // (how far along its readying is: its party frame and the countdown's line say so)
  if (m.t === 'rdy') {
    if (peer?.readying && typeof m.p === 'number') peer.readyShare = Math.min(1, Math.max(0, m.p));
    syncReadying();
    return;
  }
  if (peer?.player) onGuestControl(peer.player, m);
}

/** The host's duel as set up at the rack, told to the guests; `changed`: it is another duel now, so everyone who was
 *  ready for the last is asked again. */
export function sendDuelSetup(changed = true): void {
  if (role.current !== 'host') return;
  if (changed) {
    duelSetup.ready.clear();
    // (a refusal said goes once the places have changed since)
    duelSetup.refused = null;
  }
  send('ctl', duelWordNow());
}

/** Back at the rack from a duel: the host says who is ready again (no one, since the duel began), so every game's
 *  menu agrees on it whatever reached it during the duel. */
export function duelOverAtRack(): void {
  if (!readyOfOld) sendDuelSetup(false);
}

/** whether Ready is kept through a duel as it was before (a harness's canary, `holdStaleReady`) */
let readyOfOld = false;

/** For a harness (tools/lab `coop --scenarios duel-spawns`' canary): a guest's Ready kept through the duel and
 *  nothing said of it again, as before: its menu after the duel says it's ready while the host waits for it. */
export function holdStaleReady(on: boolean): void { readyOfOld = on; }

/** The host's word of the duel as set up: the setup, who is ready, and the asks for a place waiting. */
const duelWordNow = (): Record<string, unknown> =>
  ({ t: 'duel', setup: setupNow(), ready: [...duelSetup.ready], asks: duelSetup.asks });

/** The local player picks a place at the rack (ui/pvpMenu.ts): `part`, and on a side the place `holder` holds (null:
 *  a free one). The host rules it (`wantPlace`); a guest's goes to the host. */
export function pickPlace(part: DuelPart, holder: number | null): void {
  duelSetup.refused = null;
  if (role.current === 'guest') sendControl({ t: 'dpick', part, holder });
  else placeWanted(G.player.slot, part, holder);
}

/** Host: a pick ruled and its outcome told: the room told of a move or an ask, the asker of an ask refused at once. */
function placeWanted(by: number, part: DuelPart, holder: number | null): void {
  const outcome = wantPlace(by, part, holder);
  if (outcome === 'moved') sendDuelSetup(true);
  else if (outcome === 'asked') sendDuelSetup(false);
  else if (outcome === 'busy' && holder !== null) tellRefused(by, holder, 'busy');
  hooks.changed();
}

/** The local player answers the ask for his place (ui/pvpMenu.ts's prompt): given up, or kept. */
export function answerAsk(yes: boolean): void {
  if (role.current === 'guest') sendControl({ t: 'danswer', yes });
  else askAnswered(G.player.slot, yes);
}

/** Host: an answer ruled: the two swapped and the room told, or the ask let go and its asker told it was kept. */
function askAnswered(holder: number, yes: boolean): void {
  const answered = answerPlace(holder, yes);
  if (!answered) return;
  sendDuelSetup(answered.swapped);
  if (!answered.swapped) tellRefused(answered.ask.by, holder, 'declined');
  hooks.changed();
}

/** Host: the player in `by` told its ask for the place `holder` holds came to nothing. */
function tellRefused(by: number, holder: number, why: AskRefusal): void {
  if (by === G.player.slot) { refused(holder, why); return; }
  const peer = [...session.peers.values()].find((p) => p.slot === by);
  if (peer) send('ctl', { t: 'dno', holder, why }, peer.id);
}

/** Our ask for a place came to nothing: said in the menu until we pick again. */
function refused(holder: number, why: AskRefusal): void {
  duelSetup.refused = { holder, why };
  hooks.changed();
}

/** A guest: ready for the duel as set up, or not after all. */
export function sendDuelReady(on: boolean): void {
  if (on) duelSetup.ready.add(G.player.slot); else duelSetup.ready.delete(G.player.slot);
  sendControl({ t: 'dready', on });
}

/** The host starts the duel: every guest in the lobby comes along, its props shaped by the same `seed`. */
export function sendDuelStart(setup: DuelSetup, seed: number): void {
  if (role.current !== 'host') return;
  serverFightOff();
  endRoomTrades();
  for (const peer of session.peers.values()) {
    if (peer.inRun) continue;
    send('ctl', { t: 'dstart', setup, seed }, peer.id);
    peer.readying = true;
  }
  for (const peer of session.peers.values()) peer.inRun = true;
  duelSetup.ready.clear();
  duelSetup.asks = [];
  // (and told: a guest who missed its own start, in the duel already, hears no one is ready any more)
  if (!readyOfOld) send('ctl', duelWordNow());
  syncAway();
  syncReadying();
}

/** A drop another game put on the floor, its item cut down to what the party's play could have made (#1058). */
function fairDrop(d: GroundDrop): GroundDrop {
  const bests = [...session.peers.values()].map((p) => (p.look?.best ?? 0) + LEGAL.ilvlAhead);
  if (d?.item) legalFrom(d.item, Math.max(ilvlReached(G.profile), ...bests));
  return d;
}

/** Items on the lobby floor: thrown, asked for (the host decides) and taken. Returns whether `m` was one. */
function onGround(from: string, m: Record<string, unknown>): boolean {
  if (m.t === 'gdrop') addDrop(fairDrop(m.d as GroundDrop), !m.still);
  else if (m.t === 'gall') for (const d of m.list as GroundDrop[]) addDrop(fairDrop(d), false);
  else if (m.t === 'gtake') {
    // first come, first served: whoever asks for a drop still on the floor gets it
    if (role.current === 'host' && removeDrop(m.id as string)) send('ctl', { t: 'gtaken', id: m.id, to: from });
  } else if (m.t === 'gtaken') {
    const d = removeDrop(m.id as string);
    if (d && m.to === link?.self) receiveItem(d.item);
  } else return false;
  return true;
}

function onLook(from: string, look: Look): void {
  const peer = session.peers.get(from);
  if (!peer || !CLASSES[look.cls]) return;
  legalGear(look.eq, look.best);
  cleanRating(look);
  peer.look = look;
  // a new class is a new character, and so is a new look (its head); new gear re-dresses the one there, a new hair
  // colour colours his hair (a uniform's)
  const hl = heroLookOf(CLASSES[look.cls].model, look.hl);
  // (a look not made here yet keeps the copy he has, in the look it's built in, till it's made: `restyleWhenMade`)
  if (peer.player && peer.player.cls.id === look.cls && peer.player.heroLook.preset === buildableLook(look.cls, hl).preset) {
    peer.player.recomputeStats(look.eq);
    if (peer.emptyHands === peer.player) showCarriedGear(peer.player, false);
    receivePortrait(peer.player, look.av ?? null);
    if (peer.player.heroLook.hair !== hl.hair) peer.player.setHair(hl.hair);
    if (peer.player.heroLook.preset !== hl.preset) restyleWhenMade(peer, hl);
  } else {
    const at = peer.player?.pos.clone(), facing = peer.player?.facing ?? Math.PI;
    dropPlayer(peer);
    makePlayer(peer);
    if (at) peer.player!.place(at, facing);
  }
  hooks.changed();
}

/** where this game's hero was at its last report, and when (s, the game's clock) */
const lastSent = { x: 0, z: 0, t: -Infinity };

/** The velocity this game's hero reports: his own walk's, but while something else moves him (seized, thrown,
 *  knocked: placed by what holds him, his own velocity none) how fast he went since his last report, or a partner's
 *  copy of him stood still between reports and caught up at each, up to 47 cm a frame as a Stag of Ash's toss threw
 *  him (`lab coop --scenarios stag`). */
function reportedVelocity(p: Player): [number, number] {
  const since = G.time - lastSent.t;
  const moved = since > 0 && since < 1 ? [(p.pos.x - lastSent.x) / since, (p.pos.z - lastSent.z) / since] : null;
  lastSent.x = p.pos.x;
  lastSent.z = p.pos.z;
  lastSent.t = G.time;
  const carried = p.seized || p.flying || p.knock.lengthSq() > 0.25;
  return carried && moved ? [moved[0], moved[1]] : [p.vel.x, p.vel.z];
}

/** A player's own state: its clock (ms), where it is, the way it goes and faces, its aim, whether it's in the run and
 *  the slot of the partner it raises (`rs`, none: raising nobody), its energy's share and its life, and how far it's sat on a seat (`entities/sitting.ts`: its
 *  share, its hips' height and its feet's way ahead, m). */
interface StateMsg {
  /** Only visitors name the owner. */
  home?: string;
  table?: 1;
  t: number; x: number; z: number; vx: number; vz: number; f: number; ax: number; az: number; run: 0 | 1; rs?: number;
  e: number; l: number; av?: string | null; rm?: number; sw: number; sh: number; sf: number; sb: number; sa: number;
  /** the warrior's Frenzy stacks (combat/frenzy.ts), for its look on the partners' screens; none: 0 */
  fz?: number;
  /** Draw progress for the Warrior's single Sword. Omitted at the belt. */
  sd?: number;
  /** 1 while the player is away from the game (net/afk.ts): its page hidden or no input for a minute */
  afk?: 1;
  /** the library's table he reads at and his beat there (net/reading.ts); none: he isn't reading */
  rd?: number;
  /** the seconds his Colossus Form has left (combat/colossusState.ts), so a game that missed its cast shows it; none: out of it */
  cs?: number;
  /** Remaining temporary Health of his Colossus Form. */
  ch?: number;
  /** how high he's held up or thrown over the ground (m, `Player.lift`: the Stag of Ash's toss, the Bell-Warden's
   *  ghosts), so his partners' copies of him are up there too; none: on the ground */
  hl?: number;
  /** 1 while the player watches a run it joined under way (net/watchJoin.ts): out of it on every game */
  wt?: 1;
}
/** A player's actions since its last frame, stamped with its clock (ms). */
interface ActionsMsg { t: number; a: PlayerAction[] }

/** `at`: when each message arrived (`Link.onMessage`), which its sender's timeline judges the link's lateness by. */
function onState(from: string, m: StateMsg, at: number): void {
  const peer = session.peers.get(from);
  if (!peer?.player) return;
  if (receivePortrait(peer.player, m.av)) {
    if (peer.look) peer.look.av = portraitOf(peer.player);
    hooks.changed();
  }
  peer.clock.heard(m.t, at);
  heardFrom(peer.player, m.afk === 1);
  readingHeard(peer.player, m.rd);
  // (gone into a house or out of one: its place in the other frame, never a slide across from the last)
  const room = m.rm ?? 0;
  const home = inOwnHouse(room) && typeof m.home === 'string' ? m.home : undefined;
  const planning = inOwnHouse(room) && m.table === 1;
  if (room !== peer.room || home !== peer.visiting) {
    peer.visiting = home;
    peer.room = room;
    peer.track = new Track();
    peer.smooth = new Smoother();
    syncAway();
  }
  if (planning !== peer.planning) {
    peer.planning = planning;
    syncTable(peer, peer.player);
  }
  peer.track.add(m.t, { x: m.x, z: m.z, vx: m.vx, vz: m.vz, f: m.f }, m);
  const inRun = m.run === 1;
  const watches = partnerWatches(peer.player, m.wt);
  if (inRun !== peer.inRun || watches) { peer.inRun = inRun; syncAway(); hooks.changed(); }
}

function onActions(from: string, m: ActionsMsg, at: number): void {
  const peer = session.peers.get(from);
  if (!peer?.player) return;
  peer.clock.heard(m.t, at);
  for (const a of m.a) peer.actions.push(m.t, a);
}

function onFight(from: string, m: WorldMessage, at: number): void {
  if (from !== fightPeer(session.hostId)) return;
  const clock = fight.server ? fightServer.clock : session.peers.get(from)?.clock;
  if (!clock) return;
  clock.heard(m.t, at);
  onWorld(m);
}

/** A player's run in numbers ([dealt, taken, mitigated, healed, kills, downs, revives, seconds of the run]) and its
 *  round trip to the server (ms, -1: none), once a second. */
interface NumbersMsg { n: number[]; p: number }
/** how many round trips a partner's graph keeps (one a second) */
const PINGS_KEPT = 60;

function onNumbers(from: string, m: NumbersMsg): void {
  const peer = session.peers.get(from);
  if (!peer) return;
  const [dealt, taken, mitigated, healed, kills, downs, revives, secs] = m.n;
  peer.numbers = { dealt, taken, mitigated, healed, kills, downs, revives, since: G.time - secs };
  peer.rtt = m.p >= 0 ? m.p : null;
  if (peer.rtt !== null) peer.pings.push(peer.rtt);
  if (peer.pings.length > PINGS_KEPT) peer.pings.shift();
}

/** A partner as the scoreboard shows it: its character, its numbers, its round trips to the server, and how far
 *  behind its own game this one shows it (ms: half of both round trips to the server, and the play-out's wait). */
export interface PartnerBoard { player: Player; tag: string; numbers: RunNumbers; rtt: number | null; pings: number[]; behind: number | null }

export function partnerBoards(): PartnerBoard[] {
  const own = serverPings().rtt;
  return [...session.peers.values()].flatMap((peer) => {
    if (!peer.player) return [];
    const wait = peer.clock.started && !Number.isNaN(peer.clock.behind) ? peer.clock.behind : null;
    const behind = wait === null ? null : wait + ((own ?? 0) + (peer.rtt ?? 0)) / 2;
    return [{ player: peer.player, tag: peer.tag, numbers: peer.numbers, rtt: peer.rtt, pings: peer.pings, behind }];
  });
}

function onHits(from: string, hits: HitReport[]): void {
  const p = session.peers.get(from)?.player;
  if (p) onGuestHits(p, hits);
}

const _pose: Pose = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };
const _shown: Pose = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };

/**
 * Every frame (`dt` s), before anything moves: each partner's reports played out to the moment its timeline shows
 * (its character where its reports have it then, its actions whose time has come), and on a guest the host's fight.
 */
export function playSession(dt: number): void {
  if (!link) return;
  for (const peer of session.peers.values()) {
    const p = peer.player;
    if (!p || !peer.clock.started) continue;
    const at = peer.clock.advance(stepNow());
    if (peer.id === session.hostId && !fight.server) playWorld(at, dt);
    if (peer.track.at(at, _pose)) {
      playState(p, peer.smooth.follow(_pose, peer.track, dt, _shown), peer.track.dataAt(at)!);
      // (where his reports have him at last: shown from here, never on the spawn he was made on)
      if (!peer.placed) {
        peer.placed = true;
        syncAway();
      }
    }
    for (const a of peer.actions.due(at)) if (!p.away) p.replay(a);
  }
  // (the server's fight, on its own timeline: it is no player)
  if (fight.server && fightServer.clock.started) playWorld(fightServer.clock.advance(stepNow()), dt);
}

function playState(p: Player, pose: Pose, m: StateMsg): void {
  const r = p.remote;
  r.x = pose.x; r.z = pose.z; r.vx = pose.vx; r.vz = pose.vz; r.f = pose.f; r.ax = m.ax; r.az = m.az;
  r.sit.w = m.sw; r.sit.hip = m.sh; r.sit.foot = m.sf; r.sit.before = m.sb; r.sit.after = m.sa;
  p.raising = m.rs ?? -1;
  p.energy = m.e * p.stats.maxEnergy;
  p.frenzy = m.fz ?? 0;
  if (p.sword) p.sword.drawn = Math.max(0, Math.min(1, m.sd ?? 0));
  formOfPartner(p, m.cs ?? 0);
  if (p.colossus && m.ch !== undefined) p.colossus.health = Math.max(0, Math.min(p.colossus.capacity, m.ch));
  p.lift = m.hl ?? 0;
  if (p.alive) p.life = m.l;
}

// --- players -------------------------------------------------------------------------------
function addPeer(id: string, slot: number, look: Look, tag: string, colour: HeroColourId | null): void {
  const spacing = 1000 / COOP.sendRate;
  const peer: Peer = {
    id, slot, tag, colour, player: null, look, inRun: false, room: 0, readying: false, readyShare: 0, clock: new Timeline(spacing), track: new Track(), smooth: new Smoother(), actions: new Playout(),
    numbers: freshNumbers(), rtt: null, pings: [], placed: false,
  };
  session.peers.set(id, peer);
  makePlayer(peer);
  if (tag) chatNote(`${tag} is in the room`);
}

/** `made`: his look's workers have answered (built in it, made or not). */
function makePlayer(peer: Peer, made = false): void {
  if (!peer.look || !CLASSES[peer.look.cls]) return;
  if (role.current === 'guest' && !peer.colour) return; // wait for the host's allocation, not another guest's claim
  // (in his look where it's made here, else in one that is, and again in his once the workers have made it)
  const look = heroLookOf(CLASSES[peer.look.cls].model, peer.look.hl), built = buildableLook(peer.look.cls, look);
  if (!made && built.preset !== look.preset) restyleWhenMade(peer, look);
  const p = new Player(peer.look.cls, peer.look.eq, false, undefined, made ? look : built);
  p.slot = peer.slot;
  p.tag = peer.tag;
  receivePortrait(p, peer.look.av ?? null);
  p.setColour(peer.colour);
  peer.player = p;
  G.players.push(p);
  placeSpawns();
  p.reset();
  syncAway();
}

/** `peer`'s copy built again in look `look` once the workers have made it here, if he still wants it then (his class
 *  and look unchanged meanwhile; a message of new gear leaves it so). */
function restyleWhenMade(peer: Peer, look: HeroLook): void {
  const cls = peer.look!.cls;
  void readyLook(cls, look).then(() => {
    const now = peer.look, p = peer.player;
    if (!now || now.cls !== cls || !p || !session.peers.has(peer.id)) return;
    if (heroLookOf(CLASSES[cls].model, now.hl).preset !== look.preset || p.heroLook.preset === look.preset) return;
    const at = p.pos.clone(), facing = p.facing;
    dropPlayer(peer);
    makePlayer(peer, true);
    peer.player?.place(at, facing);
    hooks.changed();
  });
}

function dropPlayer(peer: Peer): void {
  const p = peer.player;
  if (!p) return;
  p.dispose();
  G.players.splice(G.players.indexOf(p), 1);
  for (const e of G.enemies) if (e.target === p) e.target = null;
  peer.player = null;
}

function peerLeft(id: string, heir = ''): void {
  // (the fight's server gone: a run it simulated goes on, the host's game taking the fight on, net/fightTakeover.ts;
  // and the host asks for a server again, for the runs after)
  if (id && id === fightServer.id) {
    netLog('the fight server left the room');
    fightServer.id = '';
    if (fight.server && G.mode === 'run') {
      if (serverGoneMidRun()) chatNote(role.current === 'host' ? 'The fight server left: your game runs this fight now.' : 'The fight server left: the host\'s game runs this fight now.');
      else hooks.hostGone();
    }
    if (role.current === 'host' && fightServer.wanted && link) void askForServer(link, session.code);
    return;
  }
  const peer = session.peers.get(id);
  if (!peer) return;
  const wasHost = id === session.hostId;
  if (peer.tag) chatNote(`${peer.tag} left`);
  // (a trade with it off, nothing moved: the host rules every trade of its off)
  tradePeerLeft(id);
  dropPlayer(peer);
  session.peers.delete(id);
  homePeerLeft(id);
  if (role.current === 'host') {
    G.arena.rooms?.tavern.tavern?.()?.guestLeft(id);
    publishColours();
  }
  // (a guest gone while it readied the run isn't waited for)
  syncReadying();
  if (wasHost && handedOn(heir, session.status === 'joined')) {
    handOver(id, heir);
    return;
  }
  if (wasHost) { hooks.hostGone(); leaveRoom(); return; }
  hooks.changed();
}

/** The room's host (`gone`) left and the relay handed the room to `heir`: this game is its host from now on, or
 *  follows the new one (net/hostHandover.ts). */
function handOver(gone: string, heir: string): void {
  const ours = heir === link?.self;
  netLog(ours ? 'the room is handed to this game' : `the room is handed to ${heir.slice(0, 6)}`);
  if (ours) becomeHost(gone);
  else session.hostId = heir;
  chatNote(handoverNote(ours, session.peers.get(heir)?.tag ?? ''));
  runHandedOn(ours, () => hooks.hostGone());
  syncReadying();
  hooks.changed();
}

/** This game the room's host, handed it as its host left: its slots, colours and card, the trades it rules (the old
 *  host's are off), the tavern's keeper, and the room's fight server if one is in it. */
function becomeHost(gone: string): void {
  role.current = 'host';
  session.status = 'hosting';
  session.hostId = '';
  if (fightServer.id && link?.isServer(fightServer.id)) {
    fightServer.wanted = true;
    fightServer.answer = 'yes';
  }
  endRoomTrades();
  G.arena.rooms?.tavern.tavern?.()?.guestLeft(gone);
  publishColours();
  // (its hello says it's the host: a partner who missed the relay's word takes it from this)
  send('hello', hello());
  cardSent = '';
  sendCard(true);
  clearInterval(cardTimer);
  if (session.kind !== 'private') cardTimer = setInterval(() => sendCard(true), CARD_EVERY);
}

/** Whether `p` is the room's host's hero (the room handed on, its host's slot is no longer 0: net/hostHandover.ts). */
export function hostsRoom(p: Player): boolean {
  if (p.local) return role.current === 'host';
  return session.hostId !== '' && session.peers.get(session.hostId)?.player === p;
}

/** The local player's hero in the colour the room gave it (null: out of a room, the pick or his own). */
function wearRoomColour(colour: HeroColourId | null): void {
  setRoomColour(colour);
  G.player.setColour(ownColour());
}

/** how far apart the party's spawn points are (m) */
const SPAWN_APART = 1.6;

/** Spawn points side by side, by slot, the row of every slot the party can have centred (solo: the middle). */
function placeSpawns(): void {
  const n = role.current === 'solo' ? 1 : COOP.maxPlayers;
  for (const p of G.players) p.spawn.set((p.slot - (n - 1) / 2) * SPAWN_APART, 0, 3);
}

/** The village's house this game's hero stands in, as the state says it: its room's index in `ROOM_IDS` + 1, or 0. */
const roomIndex = (): number => (G.mode === 'run' || !G.arena?.room ? 0 : ROOM_IDS.indexOf(G.arena.room) + 1);

/** The partners standing in one of the village's houses, and which (none in a run: theirs or ours). Read from the
 *  room each one's state says (`StateMsg.rm`), so nothing new is sent: the others outside show a marker over its door
 *  and on the maps (ui/houseMarks.ts). */
export function partnersInHouses(): { player: Player; room: RoomId }[] {
  if (G.mode === 'run') return [];
  const inside: { player: Player; room: RoomId }[] = [];
  for (const peer of session.peers.values()) {
    if (!peer.player || peer.inRun || !peer.room || inOwnHouse(peer.room)) continue;
    const room = ROOM_IDS[peer.room - 1];
    if (room) inside.push({ player: peer.player, room });
  }
  return inside;
}

/** whether a harness has partners in other village places taken as here, as if `away` didn't cover a house */
let placesIgnored = false;

/** For a harness (tools/lab): partners in another of the village's places taken as here (`lab coop --scenarios
 *  houses`' canary): each shown, and what he casts played. */
export function holdPlacesIgnored(on: boolean): void {
  placesIgnored = on;
  syncAway();
}

function syncTable(peer: Peer, p: Player): void {
  const planning = !p.away && peer.planning && G.mode === 'menu';
  if (!!planning === (peer.emptyHands === p)) return;
  showCarriedGear(p, !planning);
  peer.emptyHands = planning ? p : undefined;
}

/** A partner in the other place (the lobby while we're in a run, or the other way round) isn't shown, and nothing he
 *  does there is played here (`playSession`: his actions are passed over while he's away, a cast begun, held and
 *  ended among them; what was going as he went away is let go by `game/rooms.ts`'s walk-in). */
export function syncAway(): void {
  for (const peer of session.peers.values()) {
    const p = peer.player;
    if (!p) continue;
    // The hall and living room share a scene, but only within one owner's house.
    const here = roomIndex();
    const together = inOwnHouse(peer.room)
      ? inOwnHouse(here) && sharesHome(selfId(), peer.id, peer.visiting ?? '')
      : peer.room === here && !aloneIn(peer.room);
    p.away = peer.inRun !== (G.mode === 'run')
      || (G.mode !== 'run' && !together && !placesIgnored);
    syncTable(peer, p);
    p.show(!p.away && p.out !== 'banked' && p.out !== 'watching' && peer.placed && !heldHidden(p));
  }
}

/** The local player's class or gear changed: show the others. */
export function sendLook(): void { send('look', myLook()); }

/** The host's lobby choices (battleground, starting wave, the ghost's options), shown to the guests. */
export function sendLobby(biome: BiomeId, wave: number, training = false, topts: TrainingOpts = fairTrainingOpts()): void {
  session.wave = wave;
  session.training = training;
  session.topts = topts;
  if (role.current === 'host') send('ctl', { t: 'lobby', biome, wave, training, topts, tz: ownOffset() });
}

/** The host starts a run: the guests in the lobby come along, its props shaped by the same `seed`. */
export function sendStart(biome: BiomeId, wave: number, seed: number, training = false, topts: TrainingOpts = fairTrainingOpts()): void {
  if (role.current !== 'host') return;
  // (every trade in the room off first, so each guest hears that before the start: net/trade.ts)
  endRoomTrades();
  // (its fight the server's, if wanted and there: told the party and the run first, and each guest which peer it is;
  // the guests' readying is then the server's to wait for)
  // A table match needs the chosen rules and the host's Try again. FightStart only carries a training
  // flag and the dedicated server cannot reset a trial, so keep these fights on the host like duels.
  const atTable = training && (topts.trial || topts.knobs);
  if (atTable) serverFightOff();
  const fs = !atTable && serverFightNow() ? fightServer.id : '';
  if (fs) {
    const start: FightStart = { t: 'fight', biome, wave, seed, training, party: fightParty(), ff: foeFire.share };
    send('ctl', start, fs);
  }
  for (const peer of session.peers.values()) {
    if (peer.inRun) continue;
    send('ctl', { t: 'start', biome, wave, seed, training, topts, ...(fs ? { fs } : {}) }, peer.id);
    peer.readying = !fs;
    peer.readyShare = 0;
  }
  // they're in from now on (their reports will say so too)
  for (const peer of session.peers.values()) peer.inRun = true;
  syncAway();
  syncReadying();
}

/** Who in the room plays which slot, for the fight's server: [peer id, slot, class, gear, best wave], this game's first. */
function fightParty(): FightStart['party'] {
  const party: FightStart['party'] = [[link?.self ?? '', G.player.slot, G.player.cls.id, G.profile.equipped, G.profile.records.bestWave]];
  for (const peer of session.peers.values()) if (peer.look) party.push([peer.id, peer.slot, peer.look.cls, peer.look.eq, peer.look.best]);
  return party;
}

/** A guest (or every game, in a run the server simulates): our run begun as the start asked (its fight's programs
 *  warm): the fight's countdown goes on. */
export function sendInRun(): void { sendFight({ t: 'inrun' }); }

/** the least time between a guest's reports of how far its readying is (ms), and the least change that's sent */
const READY_EVERY_MS = 250;
const READY_STEP = 0.02;
let readySent = { at: -Infinity, share: -1 };

/** A guest readying the run its host started: how far along it is (0 to 1), for the host's party frames, sent a few
 *  times a second as it changes. */
export function sendReadying(share: number): void {
  const now = performance.now();
  const p = Math.round(share * 100) / 100;
  if (now - readySent.at < READY_EVERY_MS || Math.abs(p - readySent.share) < READY_STEP) return;
  readySent = { at: now, share: p };
  sendFight({ t: 'rdy', p });
}
/** A guest's start: its reports of how far it is begin afresh. */
export function readyingAfresh(): void { readySent = { at: -Infinity, share: -1 }; }

/** The guests still readying the run the host started, for its countdown (net/role.ts `readying`). */
function syncReadying(): void {
  readying.guests = [...session.peers.values()]
    .filter((peer) => peer.readying)
    .map((peer) => peer.player?.tag || peer.tag || peer.player?.cls.name || 'a partner');
}

/** How far along `p` is readying the run the host started (0 to 1), or null if it isn't (the host's alone knows). */
export function readyingOf(p: Player): number | null {
  for (const peer of session.peers.values()) if (peer.player === p) return peer.readying ? peer.readyShare : null;
  return null;
}

/** A guest's choice in the run, for the host. */
/** A tavern message sent to `to`, or to every game. */
export function sendTavern(m: Record<string, unknown>, to?: string): void { send('ctl', m, to); }
/** A control message sent straight to partner `to` alone (a feature's own: net/befriend.ts). */
export function sendPeer(m: Record<string, unknown>, to: string): void { send('ctl', m, to); }
/** This game's own id in the room ('' alone), and the host's. */
export const selfId = (): string => link?.self ?? '';
export const hostOf = (): string => session.hostId;
/** The partners' players standing in the tavern now, by id. */
export function partnersInTavern(): { id: string; player: Player }[] {
  const tavern = ROOM_IDS.indexOf('tavern') + 1, out: { id: string; player: Player }[] = [];
  for (const peer of session.peers.values()) if (peer.player && !peer.inRun && peer.room === tavern) out.push({ id: peer.id, player: peer.player });
  return out;
}
/** A partner's player by id. */
export const partnerPlayer = (id: string): Player | null => session.peers.get(id)?.player ?? null;
// (the keeper's way to the party: net/tavernLink.ts)
setTavernLink({ send: sendTavern, self: selfId, host: hostOf, inTavern: partnersInTavern, partner: partnerPlayer });

export function sendControl(m: Record<string, unknown>): void { if (session.hostId) send('ctl', m, session.hostId); }
/** A message of the fight's (a choice in the run, readying it, a foe asked about) to whoever simulates it: the room's
 *  host, or our server (net/fightServer.ts). */
export function sendFight(m: Record<string, unknown>): void {
  const to = fightPeer(session.hostId);
  if (to) send('ctl', m, to);
}

/** The partners in the room, whether or not they're in the arena with us. */
export const partners = (): Player[] => [...session.peers.values()].flatMap((p) => (p.player ? [p.player] : []));

/** A partner's peer id on the link (null: not one of the room's). */
export const peerIdOf = (p: Player): string | null => [...session.peers.values()].find((peer) => peer.player === p)?.id ?? null;

/** A partner still in a run (finishing one, or one we're not in). */
export const partnerInRun = (): boolean => [...session.peers.values()].some((p) => p.inRun);


/** Every frame: report the local player (and the fight, on the host) at the send rate. */
export function updateSession(dt: number, raising: number): void {
  if (!link) return;
  updateTrade();
  const t = Math.round(stepNow() * 10) / 10;
  if (actions.length) { send('ev', { t, a: actions } satisfies ActionsMsg); actions = []; }
  const hits = takeHits();
  if (hits && fightPeer(session.hostId)) send('dmg', hits, fightPeer(session.hostId));
  numbersT -= dt;
  if (numbersT <= 0) {
    numbersT = 1;
    // (a public room's card, as its map, wave or hero changes: checked once a second, sent only when changed)
    sendCard();
    const n = mine;
    const run = [n.dealt, n.taken, n.mitigated, n.healed].map(Math.round);
    send('st', { n: [...run, n.kills, n.downs, n.revives, Math.round(G.time - n.since)], p: Math.round(serverPings().rtt ?? -1) } satisfies NumbersMsg);
  }
  sendT -= dt;
  const due = sendT <= 0;
  if (due) {
    sendT = 1 / COOP.sendRate;
    const p = G.player, s = p.stats, sat = p.sitting.pose;
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const [vx, vz] = reportedVelocity(p);
    send('pl', {
      t, x: r2(p.pos.x), z: r2(p.pos.z), vx: r2(vx), vz: r2(vz), f: r2(p.facing), ax: r2(p.aim.x), az: r2(p.aim.z),
      run: G.mode === 'run' ? 1 : 0, ...(raising >= 0 ? { rs: raising } : {}), e: r2(p.energy / s.maxEnergy), l: r2(p.life), av: portraitOf(p), rm: roomIndex(),
      sw: r2(sat?.w ?? 0), sh: r2(sat?.hip ?? 0), sf: r2(sat?.foot ?? 0), sb: r2(sat?.before ?? 0), sa: r2(sat?.after ?? 0),
      ...(p.frenzy ? { fz: p.frenzy } : {}),
      ...(p.sword?.drawn ? { sd: r2(p.sword.drawn) } : {}),
      ...(formLeft(p) > 0 ? { cs: r2(formLeft(p)), ch: r2(p.colossus!.health) } : {}),
      ...(awayToSay() ? { afk: 1 as const } : {}),
      ...(visiting ? { home: visiting } : {}),
      ...(atTable(p) ? { table: 1 as const } : {}),
      ...readingSaid(),
      ...(p.lift > 0.01 ? { hl: r2(p.lift) } : {}),
      ...(watchingRun() ? { wt: 1 as const } : {}),
    } satisfies StateMsg);
  }
  // the fight's events go out every frame, its snapshot at the send rate
  // (a duel has no foes to report: its props' wear alone goes out, with the fight's events)
  if (fightHost() && G.mode === 'run') sendWorld((m) => send('w', m), due && !G.run?.duel);
}
