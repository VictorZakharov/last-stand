// Co-op UI: the "Play together" room dialog, the lobby's room bar, and in a run the partners'
// frames and nameplates, the downed state and the revive prompt.
import { patchBuild } from '../platform';
import { dialog } from './dialogs';
import { G } from '../state';
import { COOP, FRIENDLY_FIRE, HERO_FIRE } from '../data/balance';
import {
  session, unavailable, hostRoom, joinRoom, leaveRoom, inviteLink, roomInvite, partners, peerIdOf, readyingOf, lookOf, PROTOCOL, ROOM_NAME_MAX, type Look,
  type RoomKind,
  type RoomPlan,
  hostsRoom,
} from '../net/session';
import { askProblem, askTrade } from '../net/trade';
import { fightLine } from '../net/fightServer';
import { whenWarm } from '../game/warm';
import { READYING } from './readying';
import { listRooms, roomMost, serverUp, SERVER_DOWN, type RoomListing } from '../net/transport';
import { BIOMES, BIOME_IDS, type BiomeId } from '../data/biomes';
import { CLASSES } from '../data/classes/index';
import { showHomestead } from './screens/homestead/homestead';
import { isCoop } from '../net/role';
import { cleanTag, sameTag, savedTag, tagProblem, TAG_MAX } from '../net/nameTag';
import { anchorLabel, removeLabel, onLayout, onScreenOrEdge } from './floaters';
import { Label, ORDER } from './overlay/layer';
import { outline, outlinedLook } from './overlay/outline';
import { ALLY_BAR, ALLY_NAME, AWAY_WORD, createBarParts, updateBarShare, type ComposedBar } from './overlay/bars';
import { isAway } from '../net/afk';
import { drawText, measure, OUTLINE, type TextStyle } from './overlay/paint';
import { renderLobbyOptions } from './menus';
import { openSaves } from './saves';
import { isTouch } from './touch';
import { accent } from './diagFrame';
import { bindTooltip, hideTooltip } from './tooltip';
import { aboveKeyboard } from './aboveKeyboard';
import { focusAtEnd } from './kit/field';
import { cachedId, followClass, idOpen, showId, wordsKept } from './domCache';
import { voiceNow, voiceShown } from './voiceControls';
import { sfx } from '../core/audio';
import { lookFacing, viewSettled } from '../core/renderer';
import { reportLinks, bindReportLinks } from './netHud';
import { bindColourPicker, colourPickerHtml } from './colourPicker';
import { portraitPickerHtml, bindPortraitPicker, syncPortrait } from './portraitPicker';
import { faceHtml, steelTitle } from './coopArt';
import { heroColour } from '../data/heroColours';
import type { Player } from '../entities/player';
import { pointedDowned, raisedBy, raises } from '../game/revive';
import { flyingFree, toggleFree, watchedPlayer, watchNext } from '../game/spectate';
import { signedIn } from '../loot/cloud';
import * as cloudApi from '../loot/cloudApi';
import {
  appearOffline, changeFriends, friendsProblem, friendsView, initFriends, invite, onFriends,
  refreshFriends, setAppearOffline, watchFriends, olderVersionNow } from '../net/friends';
import { storeyApart } from '../world/ground';
import { mobTeam, onMobSide, pickSide, playsMobs, sideOf, versusOn, VERSUS, versusRoom } from '../net/versus';
import { FOES_SIDE, foesStateOf, playsFoes, roleAccent, roleOf } from './versusRoles';
import { AI_HERO, AI_LEVEL_ORDER, AI_LEVELS, type AiLevelId } from '../data/aiHeroes';

const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** What a player is called in co-op: its name tag (the hero's class where it has none, solo). */
export function nameOf(p: Player): string {
  if (p.local) return isCoop() && session.tag ? session.tag : p.cls.name;
  return p.tag || p.cls.name;
}

/** a partner's dot in the room's list, in its hero's colour */
const dotColour = (p: Player): string => {
  const c = heroColour(p.colour);
  return c ? ` style="--dot:${c.swatch}"` : '';
};

const who = (p: Player): string => `${nameOf(p)} · ${hostsRoom(p) ? 'host' : 'partner'} · ${roleOf(p)}`;

let touchRevive = false;
/** Join waits for the party's pipelines. The button and the dialog's choices wait with it. */
let joining = false;
/** What's typed in the dialog's fields (null: untouched), kept through its renders: a colour or portrait picked, the
 *  server's check answered and the session's changes render it again, and each rebuilt the name tag from the one
 *  kept, so a name typed was gone by the time the code was (#555). `for`: the form it was typed in (`formFor`), so a
 *  fresh refusal or invite shows its own tag and code. */
let typed: { for: string; tag: string | null; code: string | null } = { for: '', tag: null, code: null };
/** The press answered: the room asked for, and what was typed for it done with (the session says what came of it). */
function asked(): void {
  joining = false;
  invited = '';
  typed = { for: '', tag: null, code: null };
}
/** what was last asked of a room, a join or a host: a join that failed keeps its room's code (`session.code`) in Join's
 *  field, to try again (from play: a second tab's join failed, "it cleared the room code... it should not") */
let lastAsked: 'host' | 'join' | '' = '';
/** Open the link immediately. Joining an existing party still waits for its heroes. */
function host(tag: string, plan: RoomPlan): void {
  asked();
  lastAsked = 'host';
  void hostRoom(tag, plan);
}
const join = whenWarm(['partners'], (code: string, tag: string, password: string) => {
  asked();
  lastAsked = 'join';
  void joinRoom(code, tag, password);
}, READYING.coop);

/** The dialog's page out of a room: the public rooms, a room of one's own to open, or (on a small screen, where it
 *  has no column beside them) the player's hero: name tag, colour, portrait. */
type Pane = 'browse' | 'create' | 'friends' | 'hero';
let pane: Pane = patchBuild ? 'create' : 'browse';
/** what the dialog's own fields hold, kept through its renders as `typed` is (the browser's filters, the room to
 *  create, a password; a room is private until its host picks otherwise: from the owner, "games should be private by
 *  default, not public") */
const form = {
  search: '', map: '' as BiomeId | '', notFull: false,
  kind: 'private' as RoomKind, name: '', password: '', max: COOP.maxPlayers, friends: true,
  /** Follow the room size until the host explicitly picks either setting. */
  server: undefined as boolean | undefined,
  /** the share of a partner's hit a hero takes in the room's runs (game/friendlyFire.ts; 0: off) */
  heroFire: HERO_FIRE.share,
  /** the share of a foe's hit another foe takes in the room's runs (combat/foeFire.ts; 0: off) */
  foeFire: FRIENDLY_FIRE.share,
  /** a Versus room (net/versus.ts: up to four heroes, the rest play the foes); off, PvE */
  versus: false,
  /** a Versus room's heroes the game plays (game/aiHeroes.ts: 0 to 4), and how well they play */
  ai: 0, aiLevel: AI_HERO.level as AiLevelId,
  /** the room picked in the list, and the password typed for it or for the room that asked for one */
  picked: '', joinPassword: '',
};
/** the public rooms as last read (null: they couldn't be read; 'loading' before the first answer) */
let rooms: RoomListing[] | null | 'loading' = 'loading';
let roomsNo = 0;
/** how often the list is read again while it's shown (ms) */
const ROOMS_EVERY = 10_000;
let roomsTimer: ReturnType<typeof setInterval> | undefined;
async function readRooms(): Promise<void> {
  const n = ++roomsNo;
  const read = await listRooms();
  if (n !== roomsNo) return;
  rooms = read;
  // (the create page too as the server's most changes: the sizes it offers are the server's)
  const sizes = roomSizes().join();
  const offered = sizes !== sizesShown;
  sizesShown = sizes;
  const shown = pane === 'browse' || (pane === 'create' && offered);
  if (coopOpen() && shown && (session.status === 'off' || session.status === 'failed')) renderCoop();
}
/** The list read now and every `ROOMS_EVERY` while the dialog is up and the server answers; stopped otherwise. */
function watchRooms(on: boolean): void {
  clearInterval(roomsTimer);
  roomsTimer = undefined;
  if (!on) return;
  void readRooms();
  roomsTimer = setInterval(() => {
    if (!coopOpen() || (session.status !== 'off' && session.status !== 'failed')) { watchRooms(false); return; }
    if (pane === 'browse') void readRooms();
  }, ROOMS_EVERY);
}

/** the rooms this game can join and the filters let through, as the list shows them */
function shownRooms(): RoomListing[] {
  if (!Array.isArray(rooms)) return [];
  const q = form.search.trim().toLowerCase();
  return rooms.filter((r) => r.v === PROTOCOL
    && (!form.map || r.map === form.map)
    && (!form.notFull || r.players < r.max)
    && (!q || `${r.tag} ${r.name} ${biomeLabel(r.map)}`.toLowerCase().includes(q)));
}
/** a room Quick join may take: open, unlocked; the fullest first, as the relay lists them */
const quickRoom = (): RoomListing | undefined => (Array.isArray(rooms) ? rooms : [])
  .find((r) => r.v === PROTOCOL && !r.locked && r.players < r.max);

const biomeLabel = (id: string): string => (BIOMES as Record<string, { title: string } | undefined>)[id]?.title ?? id;
const classOf = (id: string): { name: string; accent: string } | null => CLASSES[id] ?? null;
/** a room code from an invite link, waiting in the dialog for a name tag */
let invited = '';
/** what's wrong with the name tag as last tried, said under it */
let tagNote = '';
/** Whether the touch revive button is held. */
export const touchReviving = (): boolean => touchRevive;
/** The touch revive button held or let go (where the engine draws it, `ui/downedPanels.ts`). */
export function holdRevive(on: boolean): void {
  touchRevive = on;
}

export function initCoop(): void {
  $('#btn-coop-close').onclick = () => { sfx.click(); openCoop(false); };
  $('#coop').onclick = (e) => { if (e.target === $('#coop')) openCoop(false); };
  const rv = cachedId('btn-revive')!;
  const hold = (on: boolean) => (e: Event) => { e.preventDefault(); touchRevive = on; };
  rv.addEventListener('pointerdown', hold(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) rv.addEventListener(ev, hold(false));
  bindSpectate();
  if (!patchBuild) initFriends();
  onFriends(() => { if (friendsShown()) renderFriendsNews(); });
}

/** the friends' news held while a field is typed in that a rewrite would take away, shown as it's let go */
let newsHeld = false;

/** The friends as they're now told shown: at once, or, where the browser can't keep a field typed in across the
 *  rewrite (`typingWouldBeLost`), once it's let go (a refresh every 8 s closed a phone's keyboard). */
function renderFriendsNews(): void {
  if (!typingWouldBeLost()) {
    renderCoop();
    return;
  }
  if (newsHeld) return;
  newsHeld = true;
  document.activeElement!.addEventListener('focusout', () => {
    newsHeld = false;
    if (friendsShown()) renderCoop();
  }, { once: true });
}

/** The watching bar's buttons (`game/spectate.ts`), each a key's touch path: the next and previous partner and free
 *  flight (the camera turns by two fingers twisted, `ui/touch.ts`, as it does everywhere on touch). */
function bindSpectate(): void {
  const bar = $('#spectate');
  $('.sp-prev', bar).onclick = () => watchNext(-1);
  $('.sp-next', bar).onclick = () => watchNext(1);
  $('.sp-free', bar).onclick = () => toggleFree();
}

/** what the watching bar last said: its words changed only as they do */
let barSaid = '';
/** The watching bar: who is watched (or the free camera), and the keys for each of its buttons. */
function sayWatching(bar: HTMLElement): void {
  const free = flyingFree();
  const p = watchedPlayer();
  const name = free ? 'Free camera' : p ? `Watching ${nameOf(p)}` : 'Watching';
  const keys = free
    ? 'WASD fly · Space up · Ctrl down · Q / E turn · F follow'
    : 'LMB next · RMB previous · Q / E turn · F free camera';
  const said = `${name}|${keys}|${free}`;
  if (said === barSaid) return;
  barSaid = said;
  $('.sp-name', bar).textContent = name;
  $('.sp-keys', bar).textContent = keys;
  $('.sp-free', bar).textContent = free ? 'Follow' : 'Free camera';
}

/** the co-op server as last checked: asked each time the dialog opens with no room */
let server: 'checking' | 'up' | 'down' = 'checking';
let checkNo = 0;
async function checkServer(): Promise<void> {
  const n = ++checkNo;
  // (a server found up stays so while it's asked again: drawn as checking, every pane dimmed and lit again)
  if (server !== 'up' || !COOP_STILL.on) server = 'checking';
  // (nothing was drawn while it was closed: left till the answer, it opened on the room left before)
  renderCoop();
  const up = await serverUp();
  if (n !== checkNo) return;
  server = up ? 'up' : 'down';
  watchRooms(up);
  renderCoop();
}

/** an invite's join asked without the dialog (a name tag was kept) and not yet answered: refused, the dialog opens
 *  to say why, with the way on (another name tag) */
let invitedJoin = false;

/** An invite's own join answered: joined, nothing to say; refused (the name tag taken, the room
 *  gone or full), the dialog opened on it, where it went unsaid before: the game just stood in its lobby. Returns
 *  whether it opened the dialog (which renders it). */
function invitedRefused(): boolean {
  // (off: still readying, the join not yet asked)
  if (!invitedJoin || session.status === 'joining' || session.status === 'off') return false;
  invitedJoin = false;
  if (session.status !== 'failed' || coopOpen()) return false;
  openCoop(true);
  return true;
}

/**
 * An invite link: straight into the friend's room as the name tag kept from last time, or with none kept, the room
 * dialog asking for one, the room's code filled in.
 */
export function joinInvited(code: string): void {
  const tag = savedTag();
  if (!tagProblem(tag)) {
    invitedJoin = true;
    join(code, tag, '');
    return;
  }
  invited = code;
  typed = { for: '', tag: null, code: null };
  openCoop(true);
}

/** The name tag typed in the dialog, or null (said under it, and the field focused) if it can't be used. */
function typedTag(body: HTMLElement): string | null {
  const field = $<HTMLInputElement>('#coop-tag', body);
  const tag = cleanTag(field.value);
  const problem = tagProblem(tag);
  if (problem) {
    tagNote = problem;
    const note = $('.coop-tag-note', body);
    note.textContent = problem;
    note.classList.remove('hidden');
    field.focus();
    return null;
  }
  tagNote = '';
  return tag;
}

/** Which form the dialog shows, for what's typed in it: asked to rename (for which room and tag), an invite's, or
 *  a fresh one. */
const formFor = (rename: boolean): string =>
  rename ? `rename ${session.code} ${session.tag}` : invited ? `invite ${invited}` : 'fresh';

/** The dialog's field being typed in and its caret, to put back once the dialog is rendered again (null: none). */
function fieldTypedIn(body: HTMLElement): { id: string; from: number | null; to: number | null } | null {
  const field = document.activeElement;
  if (!(field instanceof HTMLInputElement) || !field.id || !body.contains(field)) return null;
  return { id: field.id, from: field.selectionStart, to: field.selectionEnd };
}

/** Whether the room dialog is up. */
export const coopOpen = (): boolean => idOpen('coop');
dialog({ open: () => coopOpen(), close: () => openCoop(false) });

export function openCoop(open: boolean, tab?: Pane): void {
  if (open && tab) pane = tab;
  if (patchBuild && pane !== 'hero') pane = 'create';
  showId('coop', open);
  if (!patchBuild) watchFriends(open);
  // (kept above a phone's keyboard till it closes: opened again, it stands where a dialog does)
  if (!open) $('#coop').classList.remove('typing');
  if (!open) {
    // The tick changes in place. Its old checked property can differ from the cached HTML on reopen.
    if (form.server !== undefined) written = '';
    form.server = undefined; // A fresh dialog follows its size again.
    hideTooltip();
    watchRooms(false);
    return;
  }
  if (session.status === 'off' || session.status === 'failed') void checkServer();
  else renderCoop();
}

/** The room dialog and the lobby's room bar, for the session as it stands. */
export function renderCoop(): void {
  if (invitedRefused()) return;
  renderLobbyOptions();
  renderBar();
  // Session changes still update the village bar and deliver a pending invitation
  // while the dialog is closed. Only an actual opening needs its contents.
  if (!coopOpen()) {
    inviteOnceOpen();
    return;
  }
  const body = $('#coop .coop-body');
  renderBody(body);
  const typing = typingOut;
  typingOut = null;
  if (typing) putTypingBack(body, typing);
  const close = $('#btn-coop-close');
  const slot = body.querySelector('.coop-close-slot');
  if (slot && close.parentElement !== slot) slot.append(close);
}

/** Whether the dialog is left as it is when nothing in it changed (off: `lab ui --canary`'s fault, it written
 *  afresh at every render and dimmed while the server is asked again, `tools/lab/page/uiCoopStill.ts`). */
export const COOP_STILL = { on: true };

/** the markup the dialog's body was last written with */
let written = '';
/** the field typed in, set aside by the last write till the render is done (`putTypingBack`) */
let typingOut: Typing | null = null;

/**
 * The dialog's body written with `html`, unless it holds it already: false then, and nothing is touched. Each write
 * is a new tree for the engine's kit, drawn afresh, so one with nothing new flickered the dialog (from play, as a
 * room opened and as the tab came back: the friends' views, as the room changes and as the page is looked at
 * again, rendered it each time). Close lives in its foot: taken out before the write, put back in its slot after.
 */
function writeBody(body: HTMLElement, html: string): boolean {
  if (html === written && body.childElementCount && COOP_STILL.on) return false;
  body.parentElement!.append($('#btn-coop-close'));
  typingOut = setTypingAside(body);
  body.innerHTML = html;
  written = html;
  return true;
}

/** Whether this browser moves an element without it leaving the page (`moveBefore`): its focus, its caret and a
 *  phone keyboard's word in the making kept. */
const movesKeeping = typeof (Element.prototype as { moveBefore?: unknown }).moveBefore === 'function';

/** Whether the field typed in is kept across the dialog's rewrites (off: `lab friends --canary`'s fault, the field
 *  rewritten with the dialog as it was before). */
export const TYPING_KEPT = { on: true };

/** Whether a phone's keyboard (an IME) is making a word in the field that has the focus: its caret isn't set then,
 *  which would end the word. */
let composing = false;
document.addEventListener('compositionstart', () => { composing = true; }, true);
document.addEventListener('compositionend', () => { composing = false; }, true);

/** A field set aside from the rewrite, and its caret as it was. */
interface Typing {
  field: HTMLInputElement;
  from: number | null;
  to: number | null;
}

/** `node` moved before `before` in `parent` without leaving the page (`moveBefore`). */
const moveKeeping = (parent: Node, node: Element, before: Node | null): void =>
  (parent as Node & { moveBefore(node: Node, before: Node | null): void }).moveBefore(node, before);

/** The dialog's field being typed in, set aside out of the dialog (out of the rewrite) where it can be moved without
 *  leaving the page; null where none is, or where it can't. Rewritten with the body, a phone's field was a new
 *  element at every refresh of the friends (every 8 s with the Friends tab open) and every letter of the rooms'
 *  search: the old one's blur closed the phone's keyboard and lost the word it was making, and the new one's focus
 *  given by the page opens none (from play: a friend's code couldn't be typed on a phone). */
function setTypingAside(body: HTMLElement): Typing | null {
  const field = document.activeElement;
  if (!TYPING_KEPT.on || !movesKeeping) return null;
  if (!(field instanceof HTMLInputElement) || !field.id || !body.contains(field)) return null;
  // (out of the dialog, at the page's end: beside its body it stood in the box the kit draws, which followed it there)
  const typing = { field, from: field.selectionStart, to: field.selectionEnd };
  moveKeeping(document.body, field, null);
  return typing;
}

/** The field set aside put in the place of its rewritten self (its attributes taken from it: disabled, a new
 *  placeholder), still focused, its value and caret its own; let go where the rewrite has no field of its id. */
function putTypingBack(body: HTMLElement, { field, from, to }: Typing): void {
  const fresh = body.querySelector<HTMLInputElement>(`#${field.id}`);
  if (!fresh || fresh.tagName !== field.tagName || fresh.type !== field.type) {
    field.remove();
    return;
  }
  for (const name of field.getAttributeNames()) if (!fresh.hasAttribute(name)) field.removeAttribute(name);
  // (`value` is the field's start, not what's in it: what's typed stays)
  for (const name of fresh.getAttributeNames()) if (name !== 'value') field.setAttribute(name, fresh.getAttribute(name)!);
  // (what's typed is kept as it is, a phone's word in the making with it; a value the game wrote differently, the
  // code emptied as its request is sent, is the game's)
  if (fresh.value !== field.value) field.value = fresh.value;
  moveKeeping(fresh.parentNode!, field, fresh);
  fresh.remove();
  // (moved, a field's caret went to its start, and the next letter typed before the code: put back where it was, but
  // in a word a phone's keyboard is making, whose caret stays its own)
  const moved = field.selectionStart !== from || field.selectionEnd !== to;
  if (!composing && moved && from !== null && to !== null && field.type !== 'search') field.setSelectionRange(from, to);
}

/** Whether a field of the dialog is being typed in that a rewrite would take away (no `moveBefore` to keep it). */
export const typingWouldBeLost = (): boolean => {
  const field = document.activeElement;
  if (!TYPING_KEPT.on || movesKeeping) return false;
  return field instanceof HTMLInputElement && Boolean(field.closest('#coop .coop-body'));
};

/** The dialog's title and, beside it, its tabs or its room (one row: the owner's "more compact... a single line"). */
const headHtml = (beside: string): string => `<div class="coop-head"><h2 class="coop-title" aria-label="Play together">
  <span class="coop-crest" aria-hidden="true"></span>${steelTitle('Play together')}</h2>${beside}</div>`;
/** The dialog's foot in one row: its own controls first, the network log's line, then `after` and Close. */
const footHtml = (first: string, after = '', cls = '', attrs = ''): string =>
  `<div class="coop-foot coop-choice${cls}"${attrs}>${first}${reportLinks()}${after}<span class="coop-close-slot"></span></div>`;

/** What kind of room it is, as its room view says it. */
function roomKindLine(s: string): string {
  const kind = session.kind === 'public' ? 'Public: listed for anyone'
    : session.kind === 'password' ? 'Locked with a password' : 'Private: joined by its code';
  const fights = patchBuild ? 'Fights run on Patch.' : fightLine();
  const size = `up to ${session.max}${experimental(session.max) ? ' (experimental)' : ''}`;
  if (s === 'hosting') return `${esc(session.roomName)} · ${kind} · ${size}${fights ? `<br>${esc(fights)}` : ''}`;
  return session.kind === 'password' ? 'Locked with a password' : '';
}

/** A player's card in the room: portrait, colour, name tag, class in its accent, the host's mark; an empty place. */
/** The level of a player's gear: the mean of what it wears' item levels, 0 with nothing worn. */
export function gearLevel(look: Look | null): number {
  const levels = Object.values(look?.eq ?? {}).map((item) => item?.ilvl).filter((l): l is number => Number.isFinite(l));
  return levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 0;
}
/** a partner's best wave as its look says it, held to a whole number a wave could be (none: unsaid) */
export const bestOf = (look: Look | null): number | null =>
  Number.isInteger(look?.best) && look!.best! >= 0 && look!.best! < 10000 ? look!.best! : null;
/** one figure of a card: its number over its name */
const statHtml = (value: string, name: string, short: string): string => `<span class="coop-stat"><b>${value}</b><small><span class="long">${name}</span><span class="short">${short}</span></small></span>`;

/** A player's card in the room: portrait, colour, name tag, class in its accent, the gear's level and best wave, the
 *  host's mark; an empty place. Every card is one size (from Victor's review of #682: "Card need to be same size,
 *  host or guest"): the host's mark has its column on every card, empty but for the host's. */
/** The room's open places as one card: a card each, seven of eight were empty rows under one player. */
function openPlacesHtml(open: number): string {
  const says = open === 1 ? ['Open place', 'Waiting for a friend to join…']
    : [`${open} open places`, 'Waiting for friends to join…'];
  return `<li class="coop-card empty"><span class="coop-card-face"></span><span class="coop-card-who"><b>${says[0]}</b>
      <small>${says[1]}</small></span><span class="coop-card-stats"></span><span class="coop-card-mark"></span></li>`;
}

function partyCardHtml(p: Player): string {
  const busy = !p.local && unavailable(peerIdOf(p) ?? '');
  const accent = busy ? '#ffad86' : playsFoes(p) ? FOES_SIDE.accent : CLASSES[p.cls.id]?.accent;
  const look = lookOf(p);
  const best = bestOf(look);
  const host = hostsRoom(p) ? '<span class="coop-card-host" title="Host">Host</span>' : '';
  const home = p.local && session.peers.size && G.mode === 'menu'
    ? '<button class="btn primary coop-guests" title="Invite players to your Homestead">Guests</button>' : '';
  return `<li class="coop-card${p.local ? ' own' : ''}">${faceHtml(p, true)}
    <span class="coop-card-who"><b><span class="coop-dot"${dotColour(p)}></span><span class="coop-card-name">${esc(nameOf(p))}</span></b>
      <small${accent ? ` style="color:${accent}"` : ''}>${busy ? 'In battle' : esc(roleOf(p))}</small></span>
    <span class="coop-card-stats">${statHtml(String(gearLevel(look)), 'Gear level', 'Gear')}${statHtml(best === null ? '–' : String(best), 'Best wave', 'Best')}</span>
    <span class="coop-card-mark">${host}${home}${tradeButton(p)}</span></li>`;
}

/** past how many cards the party list is compact (`.coop-list.compact`): its cards shorter, its faces smaller */
const COMPACT_FROM = 4;


function renderBody(body: HTMLElement): void {
  const others = partners();
  const s = session.status;
  if (s === 'off' || s === 'failed') {
    renderOutOfRoom(body, s);
    return;
  }
  if (s === 'joining') {
    const joining = `${headHtml('')}
      <div class="coop-main coop-in-room joining"><section class="coop-pane coop-party">
        <p class="coop-wait">Joining room <b class="coop-code">${esc(session.code)}</b>…</p>
        <p class="coop-intro">Finding the host on the co-op server.</p></section></div>
      ${footHtml('<button class="btn" id="btn-coop-leave">Cancel</button>')}`;
    if (!writeBody(body, joining)) return;
  } else {
    // (a guest's room as big as its host opened it, its welcome saying so: counted by its players, a guest saw no open
    // place, so no Invite, and a guest may invite as the host does)
    // (its open places one card under the players, however many: 63 cards of a room of 64 ran off the dialog)
    const players: Player[] = [G.player, ...others];
    const open = Math.max(0, session.max - players.length);
    const cards = players.map(partyCardHtml).join('') + (open ? openPlacesHtml(open) : '');
    const compact = players.length + (open ? 1 : 0) > COMPACT_FROM ? ' compact' : '';
    // Keep the same row while the relay answers. A paragraph here resized the entire centred dialog.
    const link = s === 'hosting' ? `<div class="coop-link">
      <input readonly aria-label="${patchBuild ? 'Room code or invite link' : 'Invite link'}">
      <button class="btn" id="btn-coop-copy">Copy link</button></div>` : '';
    const line = roomKindLine(s);
    const room = `${headHtml(`<div class="coop-room">Room <b class="coop-code">${esc(session.code)}</b></div>`)}
      ${line ? `<p class="coop-room-kind">${line}</p>` : ''}
      <div class="coop-main coop-in-room">
        <section class="coop-pane coop-party">
          ${link}
          <ul class="coop-list${compact}">${cards}</ul>
          <p class="coop-intro">At either portal, choose up to three companions or enter solo. ${patchBuild ? 'Two groups can be out fighting at once.' : 'Others can start their own battle.'}</p>
          <div class="coop-camp" aria-hidden="true"><span class="scene-light"></span></div>
        </section>
        <aside class="coop-pane coop-hero">${sideHtml()}${colourPickerHtml(true)}${portraitPickerHtml()}${patchBuild ? '' : roomFriendsHtml()}</aside>
      </div>
      ${footHtml('<button class="btn danger" id="btn-coop-leave">Leave room</button>')}`;
    // (the room's cards, art and controls kept whenever its markup is: the link coming open among them)
    const fresh = writeBody(body, room);
    if (s === 'hosting') {
      $<HTMLInputElement>('.coop-link input', body).value = session.opening ? 'Opening the room…' : patchBuild ? session.code : inviteLink();
      $<HTMLButtonElement>('#btn-coop-copy', body).disabled = session.opening;
      for (const invite of body.querySelectorAll<HTMLButtonElement>('[data-act="invite"].primary')) {
        invite.disabled = session.opening;
      }
    }
    if (!fresh) { inviteOnceOpen(); return; }
    const copy = $('#btn-coop-copy', body) as HTMLElement | null;
    if (copy) copy.onclick = () => {
      if (session.opening) return;
      sfx.click();
      if (patchBuild) {
        const field = $<HTMLInputElement>('.coop-link input', body);
        void roomInvite()?.then(({ link, copied }) => {
          field.value = link;
          if (copied) copy.textContent = 'Copied';
          else field.select();
        }, () => { field.value = session.code; field.select(); });
        return;
      }
      navigator.clipboard?.writeText(inviteLink()).then(() => { copy.textContent = 'Copied'; }, () => $<HTMLInputElement>('.coop-link input', body).select());
    };
  }
  bindSides(body);
  bindColourPicker(body);
  bindPortraitPicker(body, renderCoop);
  bindReportLinks(body);
  bindFriends(body);
  $('#btn-coop-leave', body).onclick = () => { sfx.click(); leaveRoom(); };
  const home = body.querySelector<HTMLButtonElement>('.coop-guests');
  if (home) home.onclick = () => { sfx.click(); openCoop(false); showHomestead('guests'); };
  body.querySelectorAll<HTMLButtonElement>('.coop-trade').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.peer!;
      if (askProblem(id)) return;
      sfx.click();
      askTrade(id);
      openCoop(false);
    };
  });
}

/** A partner's Trade button in the room's list (ui/trade.ts): in the lobby alone, off with why where it can't be
 *  asked now (in a run, a trade under way). */
function tradeButton(p: Player): string {
  const id = p.local ? null : peerIdOf(p);
  if (!id || G.mode !== 'menu') return '';
  const why = askProblem(id);
  return `<button class="btn coop-trade" data-peer="${esc(id)}"${why ? ` disabled title="${esc(why)}"` : ''}>Trade</button>`;
}


// --- out of a room: the rooms browser, a room of one's own, the hero -------------------------------------------
/** what each kind of room is, as the create page's choices say it (`says` the line under them) */
const KINDS: { kind: RoomKind; label: string; says: string }[] = [
  { kind: 'public', label: 'Public', says: 'Listed in Browse rooms: anyone can join.' },
  { kind: 'private', label: 'Private', says: 'Hidden: only someone with its code or invite link can join.' },
  { kind: 'password', label: 'Password', says: 'Listed for anyone, but only those with the password can join.' },
];
/** A Versus room's side picked at the campfire (net/versus.ts): a hero, at most `VERSUS.heroes` of the room, or the
 *  foes (from the owner: "4 players against mobs... but mobs can be possessed by human players on the other team"). */
function sideHtml(): string {
  if (!versusOn()) return '';
  const mine = sideOf(), full = heroesFull();
  const side = (id: 'hero' | 'mob', label: string, says: string): string => `<button class="tab coop-kind coop-side${
    mine === id ? ' on active' : ''}" data-side="${id}" role="radio" aria-checked="${mine === id}"${
    id === 'hero' && mine !== 'hero' && full ? ' disabled' : ''}><b>${label}</b><small>${says}</small></button>`;
  return `<div class="coop-kinds coop-modes coop-sides tabs" role="radiogroup" aria-label="Your side">${
    side('hero', 'Hero', full && mine !== 'hero' ? 'Four heroes already' : 'Fight the waves')}${
    side('mob', 'Foes', 'Possess the foes')}</div>${aiSaid()}`;
}
/** The room's AI heroes said under its sides: how many the game plays, beside the human heroes, and how well. */
function aiSaid(): string {
  if (!versusRoom.ai) return '';
  const level = AI_LEVELS[versusRoom.level];
  return `<p class="coop-intro coop-ai-said">${versusRoom.ai} AI hero${versusRoom.ai === 1 ? '' : 'es'}, ${level.label}: they fill the
    heroes' places the room's players leave, and a foe player can start the fight with them.</p>`;
}
/** Whether the room has its most heroes already, this player aside. */
function heroesFull(): boolean {
  const heroes = [...session.peers.values()].filter((p) => !onMobSide(p.id)).length;
  return heroes >= VERSUS.heroes;
}
function bindSides(body: HTMLElement): void {
  for (const side of body.querySelectorAll<HTMLButtonElement>('.coop-side')) {
    side.onclick = () => {
      const id = side.dataset.side === 'mob' ? 'mob' : 'hero';
      if (id === 'hero' && sideOf() !== 'hero' && heroesFull()) return;
      sfx.click();
      pickSide(id);
      renderCoop();
    };
  }
}
/** the create page's modes: every player a hero, or Versus (from the owner: "games will ask how they would like to be
 *  created, if they were PvE, then no versus") */
const MODES: { versus: boolean; label: string; says: string }[] = [
  { versus: false, label: 'PvE', says: 'Every player a hero' },
  { versus: true, label: 'Versus', says: 'Up to 4 heroes, the rest play the foes' },
];
const PANES: { pane: Pane; label: string }[] = [
  { pane: 'browse', label: 'Browse rooms' }, { pane: 'create', label: 'Create room' }, { pane: 'friends', label: 'Friends' },
  { pane: 'hero', label: 'Your hero' },
];

/** a room's players as pips, filled for each one in it; a room of more than the steady size said in words alone (64
 *  pips ran off its row) */
const pipsHtml = (r: RoomListing): string => experimental(r.max)
  ? '<span class="coop-exp-tag">Experimental</span>'
  : `<span class="coop-pips" aria-hidden="true">${
    Array.from({ length: r.max }, (_, i) => `<i${i < r.players ? ' class="on"' : ''}></i>`).join('')}</span>`;

/** A room's row in the list: its host and hero, its name, map and wave, how full, locked or not, and its Join; the
 *  room picked opens under its row, with a password field where it's locked. */
function roomRowHtml(r: RoomListing, open: boolean): string {
  const cls = classOf(r.cls);
  const picked = form.picked === r.code;
  const full = r.players >= r.max;
  const where = r.run ? `Wave ${r.wave}` : 'In the lobby';
  const dot = cls ? ` style="--dot:${cls.accent}"` : '';
  const join = `<button class="btn primary coop-room-join" data-code="${esc(r.code)}"${open && !full ? '' : ' disabled'}>${
    full ? 'Full' : 'Join'}</button>`;
  const detail = !picked ? '' : `<div class="coop-room-more">
      <span>${esc(cls ? `${cls.name} host` : 'Host')} · ${r.locked ? 'Password room' : 'Public room'}</span>
      ${r.locked ? `<input id="coop-room-pass" type="password" maxlength="64" placeholder="Password" autocomplete="off"
        aria-label="The room's password" value="${esc(form.joinPassword)}"${open ? '' : ' disabled'}>` : ''}
    </div>`;
  return `<li class="coop-room-row${picked ? ' picked' : ''}${full ? ' full' : ''}" data-code="${esc(r.code)}">
    <button class="coop-room-pick" data-code="${esc(r.code)}" aria-expanded="${picked}">
      <span class="coop-room-host"><span class="coop-cls"${dot}>${esc((cls?.name ?? '?').slice(0, 1))}</span>
        <span class="coop-room-names"><b>${esc(r.tag)}</b><small>${esc(r.name)}</small></span>${
        r.locked ? '<span class="coop-lock" title="Needs a password" aria-label="Needs a password">&#128274;</span>' : ''}</span>
      <span class="coop-room-map">${esc(biomeLabel(r.map))}<small>${esc(where)}</small></span>
      <span class="coop-room-size">${pipsHtml(r)}<span>${r.players}/${r.max}</span></span>
    </button>${join}${detail}</li>`;
}

/** The browser's page: its filters and the public rooms, or why there are none. */
function browseHtml(open: boolean): string {
  const shown = shownRooms();
  const maps = [['', 'All maps'], ...BIOME_IDS.map((id) => [id, BIOMES[id].label])]
    .map(([id, label]) => `<button class="coop-chip${form.map === id ? ' on' : ''}" data-map="${id}" aria-pressed="${form.map === id}">${esc(label)}</button>`)
    .join('');
  const empty = server === 'checking' ? 'Checking the co-op server…' : rooms === 'loading' ? 'Looking for rooms…'
    : rooms === null ? 'The list of rooms couldn\'t be read. Join a friend by their code below.'
    : Array.isArray(rooms) && rooms.length && !shown.length ? 'No rooms match. Clear the search or the filters.'
    : 'No public rooms right now. Create one, and it shows here for anyone.';
  return `<div class="coop-tools">
      <input id="coop-search" type="search" placeholder="Search host, room or map" value="${esc(form.search)}" aria-label="Search the rooms" autocomplete="off" spellcheck="false">
      <div class="coop-chips">${maps}<button class="coop-chip${form.notFull ? ' on' : ''}" data-notfull aria-pressed="${form.notFull}">Not full</button>
      <button class="coop-chip coop-refresh" aria-label="Refresh the list" title="Refresh">&#8635;</button></div>
    </div>
    <div class="coop-rooms-head" aria-hidden="true"><span>Host</span><span>Map</span><span>Players</span><span></span></div>
    <ul class="coop-rooms">${shown.length ? shown.map((r) => roomRowHtml(r, open)).join('') : `<li class="coop-rooms-empty">${esc(empty)}</li>`}</ul>`;
}

/** A friendly fire share as the create page says it: Off, or a percentage. */
const fireWords = (share: number): string => (share > 0 ? `${Math.round(share * 100)}%` : 'Off');

/** A friendly fire slider `id` of the create page kept in the form as it's slid, its share said beside it. */
function onFireSlid(body: HTMLElement, id: string, keep: (share: number) => void): void {
  const slider = body.querySelector<HTMLInputElement>(`#${id}`);
  if (!slider) return;
  slider.oninput = () => {
    const share = Number(slider.value);
    keep(share);
    const said = body.querySelector<HTMLElement>(`#${id}-value`);
    if (said) said.textContent = fireWords(share);
  };
}

/** A friendly fire slider of the create page: its name and what it means over it, its share beside them. */
function fireSliderHtml(id: string, name: string, means: string, range: { least: number; most: number; step: number },
  share: number, open: boolean): string {
  return `<label class="coop-fire"><span>${name}<small>${means}</small></span>
        <output id="${id}-value">${fireWords(share)}</output>
        <input type="range" id="${id}" min="${range.least}" max="${range.most}" step="${range.step}" value="${share}"${open ? '' : ' disabled'}></label>`;
}

/** the sizes a room may be opened for: past `COOP.steadyPlayers` experimental */
const ROOM_SIZES = [2, 3, 4, 5, 6, 7, 8, 16, 32, 64];
/** The sizes the co-op server takes (`roomMost`: a relay before rooms of 64 takes 8). */
const roomSizes = (): number[] => ROOM_SIZES.filter((n) => n <= roomMost());
/** the sizes the create page was last written with */
let sizesShown = '';

/** Whether a room of `max` is experimental: more than has been played and measured. */
const experimental = (max: number): boolean => max > COOP.steadyPlayers;
const largeRoom = (): boolean => experimental(Math.min(form.max, roomMost()));
const useServer = (): boolean => patchBuild || (form.server ?? largeRoom());

/** A setting requests a worker. A run with AI heroes still needs a player's game, but on Patch. */
function serverReason(): string {
  const auto = form.server === undefined && largeRoom();
  const why = auto ? `Checked automatically for more than ${COOP.steadyPlayers} slots. ` : '';
  const ai = form.versus && form.ai && !patchBuild ? ' A player still hosts fights with AI heroes.' : '';
  return why + 'A server runs the fight when available, reducing the load on the host’s device and connection.' + ai;
}

/** The footer stays visible even when the room settings scroll. */
function largeRoomAdvice(): string {
  if (form.versus && form.ai && !patchBuild) return 'With AI heroes, a player hosts the fight.';
  return useServer()
    ? `Over ${COOP.steadyPlayers} may still lag. Try fewer players.`
    : `Over ${COOP.steadyPlayers} players? Try a dedicated server.`;
}

/** The size chosen shown on the create page in place: its button lit, the experimental note shown or not (written
 *  afresh, the whole dialog flickered as a size was chosen). */
function sizeShown(body: HTMLElement): void {
  // (the room's sizes alone: the AI heroes' counts and levels are sized buttons too, and lost their light here)
  for (const size of body.querySelectorAll<HTMLElement>('.coop-size[data-max]')) {
    const on = Number(size.dataset.max) === Math.min(form.max, roomMost());
    size.classList.toggle('on', on);
    size.classList.toggle('active', on);
    size.setAttribute('aria-checked', String(on));
  }
  const players = body.querySelector('.coop-summary-players');
  if (players) players.textContent = playersWords();
  const server = body.querySelector<HTMLInputElement>('#coop-room-server');
  if (server) {
    server.checked = useServer();
    server.setAttribute('aria-description', serverReason());
  }
  const advice = body.querySelector('.coop-exp');
  if (advice) {
    const large = largeRoom();
    advice.classList.toggle('off', !large);
    advice.setAttribute('aria-hidden', String(!large));
    advice.textContent = largeRoomAdvice();
  }
}

/** A Versus room's AI heroes on the create page: how many the game plays and how well (from the owner: "choose how
 *  many AI characters are playing, should be possible to put 4 human mob players against 1 AI controlled character",
 *  "choose difficulty level of how smart/accurate AI plays... Easy, Medium, Hard, Expert"). */
function aiHtml(): string {
  const counts = Array.from({ length: AI_HERO.most + 1 }, (_, n) => `<button class="tab coop-size coop-ai${
    form.ai === n ? ' on active' : ''}" data-ai="${n}" role="radio" aria-checked="${form.ai === n}">${n}</button>`).join('');
  const levels = AI_LEVEL_ORDER.map((id) => `<button class="tab coop-size coop-ai-level${form.aiLevel === id ? ' on active' : ''}"
    data-level="${id}" role="radio" aria-checked="${form.aiLevel === id}" title="${esc(AI_LEVELS[id].says)}"${
    form.ai ? '' : ' disabled'}>${AI_LEVELS[id].label}</button>`).join('');
  // (one row, the count and the skill side by side, wrapped where it can't fit: as two rows they pushed Open the room
  // under the page's foot on a 1080p screen, from play: "where is open room button? lol")
  return `<div class="coop-ai-row"><span>AI heroes</span>
      <div class="coop-sizes coop-ai-counts tabs" role="radiogroup" aria-label="AI heroes">${counts}</div>
      <div class="coop-sizes coop-levels tabs" role="radiogroup" aria-label="AI skill">${levels}</div></div>`;
}

/** The room's size as the create page's summary says it. */
const playersWords = (): string => `up to ${Math.min(form.max, roomMost())} players`;

/** A row of the create page's choices (`radio` buttons): a mode, a kind of room or its sizes. */
const choicesHtml = (label: string, extra: string, buttons: string): string =>
  `<div class="${extra} tabs" role="radiogroup" aria-label="${label}">${buttons}</div>`;

/** A size of room as a button: lit where it's the size chosen, in the highlight where it's experimental. */
function sizeHtml(n: number): string {
  const on = Math.min(form.max, roomMost()) === n;
  const exp = experimental(n);
  return `<button class="tab coop-size${on ? ' on active' : ''}${exp ? ' exp' : ''}" data-max="${n}" role="radio"
    aria-checked="${on}"${exp ? ' title="Experimental"' : ''}>${n}</button>`;
}

/** The create page's sizes: those played and measured, and beside them the larger ones, experimental, where the
 *  co-op server takes them. */
function sizesHtml(): string {
  const steady = roomSizes().filter((n) => !experimental(n));
  const large = roomSizes().filter(experimental);
  const steadyField = `<div class="coop-field coop-size-field"><span>Players</span>${
    choicesHtml('Players', 'coop-sizes', steady.map(sizeHtml).join(''))}</div>`;
  if (!large.length) return `<div class="coop-pair">${steadyField}</div>`;
  const largeField = `<div class="coop-field coop-size-field coop-large"><span>Large rooms
    <em class="coop-exp-tag">experimental</em></span>${choicesHtml('Large rooms', 'coop-sizes', large.map(sizeHtml).join(''))}</div>`;
  return `<div class="coop-pair">${steadyField}${largeField}</div>`;
}

/** A section of the create page under its heading (`data-part` names it to `lab ui`'s `coopCreate`). */
const groupHtml = (part: string, head: string, inside: string): string =>
  `<div class="coop-group" data-part="${part}"><p class="coop-group-head">${head}</p>${inside}</div>`;

/** A tick of the create page with its whole label clickable. */
function tickHtml(id: string, on: boolean, open: boolean, words: string): string {
  return `<label class="coop-check"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${open ? '' : ' disabled'}>
    <span>${words}</span></label>`;
}

/** The create page (from the owner, of the page before: "this UI is total crap, lets redesign it and make
 *  professional"): three sections under their headings, Game, Room and Rules, and a bar along its foot saying what
 *  room it opens beside Open the room. */
function createHtml(open: boolean, tag: string): string {
  const disabled = open ? '' : ' disabled';
  const modes = MODES.map((m) => `<button class="tab coop-kind coop-mode${form.versus === m.versus ? ' on active' : ''}"
    data-versus="${m.versus ? 1 : 0}" role="radio" aria-checked="${form.versus === m.versus}">
      <b>${m.label}</b><small>${m.says}</small></button>`).join('');
  const kinds = KINDS.map((k) => `<button class="tab coop-kind coop-who-kind${form.kind === k.kind ? ' on active' : ''}"
    data-kind="${k.kind}" role="radio" aria-checked="${form.kind === k.kind}"><b>${k.label}</b></button>`).join('');
  const kind = KINDS.find((k) => k.kind === form.kind)!;
  const name = `<label class="coop-field"><span>Name</span>
      <input id="coop-room-name" maxlength="${ROOM_NAME_MAX}" placeholder="${esc(tag ? `${tag}'s room` : 'Your room')}"
        value="${esc(form.name)}" autocomplete="off" spellcheck="false"${disabled}></label>`;
  const who = `<div class="coop-field"><span>Who can join</span>${choicesHtml('Kind of room', 'coop-kinds', kinds)}</div>`;
  const password = form.kind === 'password' ? `<label class="coop-field"><span>Password</span>
      <input id="coop-room-password" type="password" maxlength="64" placeholder="What your friends type to join"
        value="${esc(form.password)}" autocomplete="new-password"${disabled}></label>
      <p class="coop-pass-note hidden" role="alert"></p>` : '';
  const room = patchBuild ? `<p class="coop-hint">Private room on Patch. Share the code or invite link to play together.</p>${sizesHtml()}`
    : `<div class="coop-pair">${name}${who}</div><p class="coop-hint">${kind.says}</p>${password}${sizesHtml()}`;
  const rules = `<div class="coop-fires">
      ${fireSliderHtml('coop-room-fire', 'Friendly fire', 'How much of a partner\'s hit you take', HERO_FIRE, form.heroFire, open)}
      ${fireSliderHtml('coop-room-foe-fire', 'Foes\' friendly fire', 'How much of a foe\'s hit other foes take', FRIENDLY_FIRE, form.foeFire, open)}
    </div>
    ${patchBuild ? '' : `<div class="coop-checks">${tickHtml('coop-room-friends', form.friends, open, 'Friends can see and join it')}</div>`}`;
  const large = largeRoom();
  const summary = `<p class="coop-summary"><span>${form.versus ? 'Versus' : 'PvE'} · ${kind.label} · <span
    class="coop-summary-players">${playersWords()}</span></span><span class="coop-exp${large ? '' : ' off'}"
    role="status" aria-hidden="${!large}">${largeRoomAdvice()}</span></p>`;
  // Keep the action below the scrolling controls even when a password and AI settings are both shown.
  const game = choicesHtml('Mode', 'coop-kinds coop-modes', modes) + (form.versus ? aiHtml() : '');
  return `<div class="coop-create-body">${groupHtml('game', 'Game', game)}
    ${groupHtml('room', 'Room', room)}
    ${groupHtml('rules', 'Rules', rules)}
    <div class="coop-camp" data-part="camp" aria-hidden="true"><span class="scene-light"></span></div>
    </div><div class="coop-act" data-part="open">${summary}
      ${patchBuild ? '' : tickHtml('coop-room-server', useServer(), open, 'Dedicated server')}
      <button class="btn primary" id="btn-coop-host"${disabled}>Open the room</button></div>`;
}

/** The dialog's status line over its pages: the server's state, the press waiting, or what went wrong (a password
 *  asked for, with its field). */
function statusHtml(s: string, code: string): string {
  if (server === 'down') return `<div class="coop-offline" role="status"><p>${esc(SERVER_DOWN)}</p><button class="btn" id="btn-coop-retry">Try again</button></div>`;
  // (the check said where the rooms are listed, `browseHtml`: a line here over the pages went as it answered, and
  // every page under it jumped up)
  if (server === 'checking') return '';
  if (joining) {
    return `<p class="coop-checking" role="status">Getting co-op ready, then joining room <b>${esc(code.trim().toUpperCase())}</b>…</p>`;
  }
  if (s !== 'failed') return '';
  const pass = session.passwordAsked ? `<form class="coop-pass-ask"><input id="coop-pass" type="password" maxlength="64"
      placeholder="Room ${esc(session.code)}'s password" aria-label="The room's password" autocomplete="off">
      <button class="btn primary" type="submit">Join</button></form>` : '';
  return `<p class="coop-error" role="alert">${esc(session.error)}</p>${pass}`;
}

/** The dialog out of a room: tabs over the rooms browser and the create page, the player's hero beside them (a tab
 *  of its own on a small screen), and Quick join and Join by code along its foot. */
function renderOutOfRoom(body: HTMLElement, s: string): void {
  const up = server === 'up';
  const open = up && !joining;
  // (asked to rename: the tag that was taken, picked for retyping, and the room's code kept to join again)
  const rename = s === 'failed' && session.renameAsked;
  const formKey = formFor(rename);
  if (typed.for !== formKey) {
    typed = { for: formKey, tag: null, code: null };
    // (asked to rename: the hero's page is where the tag is retyped, shown once as the refusal comes, then left to
    // the player's tabs)
    if (rename && window.matchMedia(SMALL).matches) pane = 'hero';
  }
  // (a failed join keeps its room's code, whatever turned it away: a name tag taken, a password, a full room)
  const failedJoin = s === 'failed' && (lastAsked === 'join' || rename || session.passwordAsked);
  const code = typed.code ?? (invited || (failedJoin ? session.code : ''));
  const tagValue = typed.tag ?? (rename ? session.tag : savedTag());
  // (the field typed in as the rewrite will leave it: set aside where the browser can move it, `writeBody`)
  const typingIn = TYPING_KEPT.on && movesKeeping ? null : fieldTypedIn(body);
  const panes = patchBuild ? PANES.filter(p => p.pane === 'create' || p.pane === 'hero') : PANES;
  const tabs = panes.map((p) => `<button class="coop-tab coop-tab-${p.pane}${pane === p.pane ? ' on' : ''}" data-pane="${p.pane}" role="tab" aria-selected="${pane === p.pane}">${p.label}${p.pane === 'friends' ? friendsBadge() : ''}</button>`).join('');
  const quick = quickRoom();
  const page = `
    ${headHtml(`<div class="coop-tabs" role="tablist">${tabs}</div>`)}
    ${statusHtml(s, code)}
    <div class="coop-main" data-pane="${pane}">
      <section class="coop-pane coop-browse${up ? '' : ' off'}">${browseHtml(open)}</section>
      <section class="coop-pane coop-create${up ? '' : ' off'}">${createHtml(open, cleanTag(tagValue))}</section>
      <section class="coop-pane coop-friends${up ? '' : ' off'}">${pane === 'friends' ? friendsHtml(open) : ''}</section>
      <aside class="coop-pane coop-hero">
        <label class="coop-tag${rename ? ' taken' : ''}${up ? '' : ' off'}"><span>Your name tag</span>
          <input id="coop-tag" maxlength="${TAG_MAX}" value="${esc(tagValue)}" placeholder="Name" autocomplete="nickname" spellcheck="false" enterkeyhint="done"${open ? '' : ' disabled'}></label>
        <p class="coop-tag-note${tagNote ? '' : ' hidden'}" role="alert">${esc(tagNote)}</p>
        ${colourPickerHtml(true)}
        ${portraitPickerHtml()}
        <p class="coop-intro">Up to ${COOP.steadyPlayers} in the village${roomMost() > COOP.steadyPlayers ? ` (${roomMost()} experimental)` : ''} and ${COOP.maxPlayers} heroes per fight. Starting over together? <button class="link coop-saves">Pick an empty save slot</button> first.</p>
      </aside>
    </div>
    ${footHtml(patchBuild ? '' : `<button class="btn coop-quick"${open && quick ? '' : ' disabled'} title="${quick ? 'Join the fullest open public room' : 'No open public room to join'}">Quick join</button>`,
      `<form class="coop-join"><input id="coop-code" maxlength="8" placeholder="ROOM CODE" value="${esc(code)}" autocomplete="off" spellcheck="false" aria-label="Room code"${open ? '' : ' disabled'}><button class="btn${joining ? ' pressed' : ''}" type="submit"${open ? '' : ' disabled'}>${joining ? 'Joining…' : 'Join'}</button></form>`,
      `${up ? '' : ' off'}${joining ? ' busy' : ''}`, joining ? ' aria-busy="true"' : '')}`;
  if (!writeBody(body, page)) return;
  bindOutOfRoom(body, { open, rename, typingIn });
  // (a field tapped on a phone keeps the dialog where its keyboard leaves it in sight: the room code, in its foot,
  // lay under the keyboard held sideways; `lab phonetype --canary keyboard`)
  for (const field of body.querySelectorAll<HTMLInputElement>('input:not([type=checkbox], [type=radio])')) {
    aboveKeyboard($('#coop'), field);
  }
  bindFriends(body);
}

/** the screens where the hero has a tab of its own, not a column beside the rooms (as `_coop.scss` lays it out) */
const SMALL = '(max-width: 760px), (max-height: 520px)';

/** The room asked for by name tag (said under it and its page shown if it can't be used): hosted with `plan`, or
 *  joined at `code` with `password`. */
function ask(body: HTMLElement, which: 'host' | 'join', go: (tag: string) => void): void {
  if (server !== 'up' || joining) return;
  const tag = typedTag(body);
  if (tag === null) {
    // (the tag's field is on the hero's page on a small screen: shown, so the note under it is seen)
    if (window.matchMedia(SMALL).matches && pane !== 'hero') { pane = 'hero'; renderCoop(); typedTag($('#coop .coop-body')); }
    return;
  }
  sfx.click();
  joining = which === 'join';
  go(tag);
  // (still cold: the room is asked for once the heroes are warm, and the dialog says it's waiting meanwhile)
  if (joining) renderCoop();
}

function bindOutOfRoom(body: HTMLElement, { open, rename, typingIn }: {
  open: boolean; rename: boolean; typingIn: ReturnType<typeof fieldTypedIn>;
}): void {
  bindReportLinks(body);
  bindColourPicker(body);
  bindPortraitPicker(body, renderCoop);
  const field = <T extends HTMLElement = HTMLInputElement>(id: string): T | null => body.querySelector<T>(`#${id}`);
  for (const tab of body.querySelectorAll<HTMLElement>('.coop-tab')) {
    tab.onclick = () => {
      sfx.click();
      pane = tab.dataset.pane as Pane;
      if (pane === 'friends') void refreshFriends(true);
      renderCoop();
    };
  }
  // the browser: its filters, a room picked, its Join
  const search = field('coop-search');
  if (search) search.oninput = () => { form.search = search.value; renderCoop(); };
  for (const chip of body.querySelectorAll<HTMLElement>('.coop-chip[data-map]')) {
    chip.onclick = () => { sfx.click(); form.map = chip.dataset.map as BiomeId | ''; renderCoop(); };
  }
  const notFull = body.querySelector<HTMLElement>('.coop-chip[data-notfull]');
  if (notFull) notFull.onclick = () => { sfx.click(); form.notFull = !form.notFull; renderCoop(); };
  const refresh = body.querySelector<HTMLElement>('.coop-refresh');
  if (refresh) refresh.onclick = () => { sfx.click(); void readRooms(); };
  for (const row of body.querySelectorAll<HTMLElement>('.coop-room-pick')) {
    row.onclick = () => {
      sfx.click();
      const code = row.dataset.code!;
      if (form.picked !== code) form.joinPassword = '';
      form.picked = form.picked === code ? '' : code;
      renderCoop();
      body.querySelector<HTMLInputElement>('#coop-room-pass')?.focus();
    };
  }
  const roomPass = field('coop-room-pass');
  if (roomPass) {
    roomPass.oninput = () => { form.joinPassword = roomPass.value; };
    roomPass.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); joinListed(body, form.picked); } };
  }
  for (const button of body.querySelectorAll<HTMLElement>('.coop-room-join')) {
    button.onclick = () => joinListed(body, button.dataset.code!);
  }
  const quick = body.querySelector<HTMLElement>('.coop-quick');
  if (quick) quick.onclick = () => { const r = quickRoom(); if (r) ask(body, 'join', (tag) => join(r.code, tag, '')); };
  // the create page
  for (const mode of body.querySelectorAll<HTMLElement>('.coop-mode')) {
    mode.onclick = () => { sfx.click(); form.versus = mode.dataset.versus === '1'; renderCoop(); };
  }
  for (const count of body.querySelectorAll<HTMLElement>('.coop-ai')) {
    count.onclick = () => { sfx.click(); form.ai = Number(count.dataset.ai); renderCoop(); };
  }
  for (const level of body.querySelectorAll<HTMLButtonElement>('.coop-ai-level')) {
    level.onclick = () => { if (level.disabled) return; sfx.click(); form.aiLevel = level.dataset.level as AiLevelId; renderCoop(); };
  }
  for (const kind of body.querySelectorAll<HTMLElement>('.coop-kind:not(.coop-mode):not(.coop-side)')) {
    kind.onclick = () => { sfx.click(); form.kind = kind.dataset.kind as RoomKind; renderCoop(); };
  }
  // (the room's sizes alone: the AI heroes' buttons are sized too, and this took their clicks for a size of NaN)
  for (const size of body.querySelectorAll<HTMLElement>('.coop-size[data-max]')) {
    size.onclick = () => {
      sfx.click();
      form.max = Number(size.dataset.max);
      sizeShown(body);
    };
  }
  const roomFriends = field('coop-room-friends');
  if (roomFriends) roomFriends.onchange = () => { form.friends = roomFriends.checked; };
  const roomServer = field('coop-room-server');
  if (roomServer) {
    roomServer.setAttribute('aria-description', serverReason());
    roomServer.dataset.pulseOnCheck = '';
    bindTooltip(roomServer.closest('label')!, () => {
      const color = accent();
      return { color, html: `<div class="tt-card" style="--c:${color}"><div class="tt-name" style="color:${color}">Dedicated server</div>
        <div class="tt-desc">${serverReason()}</div></div>` };
    });
    roomServer.onchange = () => {
      form.server = roomServer.checked;
      if (!isTouch()) hideTooltip();
      sizeShown(body);
    };
  }
  onFireSlid(body, 'coop-room-fire', (share) => { form.heroFire = share; });
  onFireSlid(body, 'coop-room-foe-fire', (share) => { form.foeFire = share; });
  const name = field('coop-room-name');
  if (name) name.oninput = () => { form.name = name.value; };
  const password = field('coop-room-password');
  if (password) password.oninput = () => { form.password = password.value; };
  const hostButton = field<HTMLElement>('btn-coop-host');
  if (hostButton) hostButton.onclick = () => {
    if (form.kind === 'password' && !form.password) {
      const note = body.querySelector<HTMLElement>('.coop-pass-note');
      if (note) { note.textContent = 'Type a password for the room.'; note.classList.remove('hidden'); }
      password?.focus();
      return;
    }
    ask(body, 'host', (tag) => host(tag, {
      kind: form.kind, name: form.name, max: form.max, password: form.password, friends: form.friends,
      server: useServer(), heroFire: form.heroFire, foeFire: form.foeFire, versus: form.versus,
      ai: form.versus ? form.ai : 0, aiLevel: form.aiLevel,
    }));
  };
  // the hero: the name tag
  const tagField = field('coop-tag');
  const codeField = field('coop-code')!;
  if (tagField) {
    // (what's typed kept for the dialog's next render)
    tagField.oninput = () => { typed.tag = tagField.value; };
    // (Enter in the name tag: join with the code if there is one, else just done typing)
    tagField.onkeydown = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (codeField.value.trim().length >= 4) $<HTMLFormElement>('.coop-join', body).requestSubmit();
      else tagField.blur();
    };
  }
  codeField.oninput = () => { typed.code = codeField.value; };
  // the field typed in still typed in, its caret where it was; else asked to rename, its taken tag focused with its
  // caret at its end, so what's typed adds to it (picked whole, the first letter typed replaced it: from the owner,
  // "trying to fix it, reenters the whole thing, it should append by default... unless user selects whole value
  // first"; `lab phonetype --canary append`)
  const typingBack = typingIn && body.querySelector<HTMLInputElement>(`#${typingIn.id}`);
  if (typingBack && !typingBack.disabled) {
    typingBack.focus();
    if (typingIn.from !== null && typingBack.type !== 'search') typingBack.setSelectionRange(typingIn.from, typingIn.to);
  } else if (rename && open && typed.tag === null && tagField) {
    focusAtEnd(tagField);
  } else if (session.passwordAsked && open) field('coop-pass')?.focus();
  const retry = field<HTMLElement>('btn-coop-retry');
  if (retry) retry.onclick = () => { sfx.click(); void checkServer(); };
  const saves = body.querySelector<HTMLElement>('.coop-saves');
  if (saves) saves.onclick = () => { sfx.click(); openCoop(false); openSaves(true); };
  $<HTMLFormElement>('.coop-join', body).onsubmit = (e) => {
    e.preventDefault();
    const room = codeField.value.trim();
    if (room.length < 4) return;
    ask(body, 'join', (tag) => join(room, tag, ''));
  };
  const passAsk = body.querySelector<HTMLFormElement>('.coop-pass-ask');
  if (passAsk) passAsk.onsubmit = (e) => {
    e.preventDefault();
    const pw = field('coop-pass')!.value;
    if (!pw) return;
    ask(body, 'join', (tag) => join(session.code, tag, pw));
  };
}

/** A listed room joined from its row, with the password typed under it where it's locked (asked for if none is). */
function joinListed(body: HTMLElement, code: string): void {
  const room = Array.isArray(rooms) ? rooms.find((r) => r.code === code) : undefined;
  if (!room) return;
  if (room.locked && form.picked === code && !form.joinPassword) {
    body.querySelector<HTMLInputElement>('#coop-room-pass')?.focus();
    return;
  }
  if (room.locked && form.picked !== code) {
    form.picked = code;
    form.joinPassword = '';
    renderCoop();
    body.querySelector<HTMLInputElement>('#coop-room-pass')?.focus();
    return;
  }
  ask(body, 'join', (tag) => join(code, tag, room.locked ? form.joinPassword : ''));
}

// --- friends (#676, part 2; net/friends.ts) --------------------------------------------------------------------
/** what the Friends tab last said of a change (a request sent, a code refused), and whether it went wrong */
let friendNote: { text: string; bad: boolean } = { text: '', bad: false };
/** the friend's code typed in the Friends tab, kept for its next render: the dialog is written afresh as the friends
 *  are read again (every 8 s with the tab open) and as rooms and partners change, and the field, written empty each
 *  time, lost what was typed in it (from play: what's typed "deletes itself"). Cleared once a request is sent. */
let friendTyped = '';
/** the friend whose Remove was pressed once, asked to confirm */
let removing = '';
/** the friends invited from this room (their Invite says so) */
const invitedFriends = new Set<string>();
/** how long a friend's Invite says Invited before it can be pressed again (ms): one who missed it can be asked again
 *  without the room being left */
const INVITE_AGAIN_MS = 20_000;
const invitedTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** `id` said to be invited, for `INVITE_AGAIN_MS`. */
function markInvited(id: string): void {
  invitedFriends.add(id);
  clearTimeout(invitedTimers.get(id));
  invitedTimers.set(id, setTimeout(() => {
    invitedFriends.delete(id);
    if (coopOpen()) renderCoop();
  }, INVITE_AGAIN_MS));
}
/** a friend to invite once the room opened for them is open (Invite pressed out of a room) */
let inviteWhenOpen = '';

/** Whether the friends are on the dialog's screen now (the Friends tab, or a room's invite list). */
const friendsShown = (): boolean => coopOpen()
  && (pane === 'friends' || session.status === 'hosting' || session.status === 'joined');

/** a friend code as it's shown: two groups of four */
const codeShown = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

/** How long ago `at` was, in words. */
function agoOf(at: number): string {
  if (!at) return 'Not seen yet';
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (minutes < 2) return 'Last seen just now';
  if (minutes < 60) return `Last seen ${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Last seen ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `Last seen ${days} day${days === 1 ? '' : 's'} ago`;
}

/** A friend's room in a line: its map, wave, players, and a lock where it needs a password. */
export function roomLine(room: cloudApi.FriendRoom): string {
  const where = room.wave > 1 ? `${biomeLabel(room.map)} · Wave ${room.wave}` : biomeLabel(room.map);
  return `In a room · ${where} · ${room.players}/${room.size}${room.locked ? ' · needs a password' : ''}`;
}

/** The number of things waiting in the Friends tab (requests and invites), as a badge on its tab. */
function friendsBadge(): string {
  const view = friendsView();
  const waiting = view ? view.incoming.length + view.invites.length : 0;
  // (its room kept with nothing waiting, so the tabs don't move as a request comes: Victor, "avoiding layout shift is
  // one of key concepts behind good UX")
  return waiting ? ` <span class="coop-badge" aria-label="${waiting} waiting">${waiting}</span>`
    : ' <span class="coop-badge blank" aria-hidden="true">0</span>';
}

/** A person's row in the Friends tab: their class's mark, their name, a line under it, and their buttons in three
 *  slots of fixed width, the first (Join, Accept), the middle (Invite) and the second (Remove, Decline, Later, Cancel),
 *  kept whether a row has a button there or not, so every list's buttons stand in one column whatever a row holds
 *  (from Victor: "all grid looking UI elements should be aligned well, regardless of content"). */
function personHtml(who: Pick<cloudApi.FriendAsk, 'id' | 'name' | 'cls'>, line: string, first: string, second: string,
  on = false, mid = ''): string {
  const cls = classOf(who.cls);
  const dot = cls ? ` style="--dot:${cls.accent}"` : '';
  return `<li class="coop-friend"><span class="coop-cls"${dot}>${esc((cls?.name ?? who.name).slice(0, 1))}</span>
    <span class="coop-friend-who"><b>${esc(who.name)}</b><small class="${on ? 'on' : 'off'}">${esc(line)}</small></span>
    <span class="coop-friend-acts"><span class="coop-act-slot first">${first}</span><span class="coop-act-slot mid">${mid}</span><span class="coop-act-slot second">${second}</span></span></li>`;
}

/** A row's button, acting on the person `id`. */
const actHtml = (act: string, id: string, label: string, cls = '', off = false): string =>
  `<button class="btn${cls ? ` ${cls}` : ''} coop-friend-act" data-act="${act}" data-id="${esc(id)}"${off ? ' disabled' : ''}>${label}</button>`;

/** A section of the Friends tab: its heading with its count, and its rows. */
const sectionHtml = (title: string, rows: string[]): string => rows.length
  ? `<h3 class="coop-friends-head">${title} · ${rows.length}</h3><ul class="coop-friends-list">${rows.join('')}</ul>` : '';

/** The invites to a party, a box of their own at the top of the Friends tab, edged in gold: in a list like the
 *  friends', David inviting and David online read as one thing twice (from Kenneth: "Invites should be more obvious,
 *  more separate from online and offline"). Its rows' buttons stand in the lists' columns below it. */
const invitesHtml = (rows: string[]): string => rows.length
  ? `<section class="coop-invites" aria-label="Invites to a party"><h3 class="coop-invites-head">Invited to a party · ${
    rows.length}</h3><ul class="coop-friends-list">${rows.join('')}</ul></section>` : '';

/** Signed out: why there are no friends, and the way to sign in. */
const FRIENDS_OUT = `<div class="coop-friends-out"><p><b>Friends follow your cloud save account.</b> Sign in on the
  save slots screen, with Google or a passkey, to add friends by their friend code, see who is online and join their
  games.</p><button class="btn primary coop-friends-signin">Sign in to cloud saves</button></div>`;

/** The Friends tab: signed out, why there are none and the way to sign in; signed in, the code to give and the one
 *  to add, the invites, the requests, the friends online (their room and Join, or Invite) and offline. */
function friendsHtml(open: boolean): string {
  if (!signedIn()) return FRIENDS_OUT;
  const view = friendsView();
  if (!view) {
    const problem = friendsProblem();
    return `<p class="coop-friends-empty" role="status">${esc(problem || 'Reading your friends…')}</p>`;
  }
  // Later beside Join (the middle slot, Invite's on an Online row), not the far one, where it stood apart from Join
  const invites = view.invites.map((i) => personHtml(i, roomLine(i.room),
    actHtml('join-invite', i.id, 'Join', 'primary', !open), '', true, actHtml('dismiss', i.id, 'Later')));
  const incoming = view.incoming.map((f) => personHtml(f, 'Wants to be friends',
    actHtml('accept', f.id, 'Accept', 'primary'), actHtml('decline', f.id, 'Decline')));
  const online = view.friends.filter((f) => f.online).map((f) => {
    const join = f.room && f.room.code !== session.code ? actHtml('join', f.id, 'Join', 'primary', !open) : '';
    // (Invite on every friend online who isn't with us and can be asked, in a slot of its own beside Join: from
    // Kenneth, "option to invite"; a friend in a room is asked too, and comes over if they like)
    const asks = f.room?.code !== session.code && !f.busy ? actHtml('invite', f.id,
      invitedFriends.has(f.id) ? 'Invited' : 'Invite', '', !open || invitedFriends.has(f.id)) : '';
    const line = f.room ? roomLine(f.room) : f.busy ? 'In a room friends can\'t join' : 'Online, in no room';
    return personHtml(f, line, join, removeHtml(f.id), true, asks);
  });
  const offline = view.friends.filter((f) => !f.online).map((f) => personHtml(f, agoOf(f.seen), '', removeHtml(f.id)));
  const sent = view.outgoing.map((f) => personHtml(f, 'Asked to be friends', '', actHtml('remove', f.id, 'Cancel')));
  const none = !view.friends.length && !incoming.length && !sent.length && !invites.length
    ? '<p class="coop-friends-empty">No friends yet. Give your friend code to a friend, or type theirs above.</p>' : '';
  return `${friendAddHtml(view)}
    <div class="coop-friends-sections">${invitesHtml(invites)}${sectionHtml('Requests', incoming)}${
      sectionHtml('Online', online)}${sectionHtml('Offline', offline)}${sectionHtml('Sent', sent)}${none}</div>
`;
}

/** The friend's code to add and the player's own to give, with what the last change said under them. */
function friendAddHtml(view: cloudApi.FriendsView): string {
  return `<form class="coop-friend-add">
      <input id="coop-friend-code" maxlength="12" value="${esc(friendTyped)}" placeholder="Add a friend by their friend code: e.g. K7QM-2XRA" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="send" aria-label="A friend's code">
      <button class="btn" type="submit">Send request</button></form>
    <p class="coop-friend-note${friendNote.bad ? ' bad' : ''}${friendNote.text ? '' : ' blank'}" role="status">${esc(friendNote.text) || '&nbsp;'}</p>
    <div class="coop-friend-me"><span>Your friend code</span><b class="coop-friend-code">${esc(codeShown(view.code))}</b>
      <button class="btn coop-copy-code">Copy</button><button class="link coop-new-code" title="A new code: the old one stops working">New code</button>
      <label class="coop-check"><input type="checkbox" id="coop-offline"${appearOffline() ? ' checked' : ''}> Appear offline</label></div>`;
}

/** A friend's Remove, asking once more before it removes. */
const removeHtml = (id: string): string => removing === id
  ? actHtml('remove', id, 'Remove?', 'danger') : actHtml('ask-remove', id, 'Remove', 'quiet');

/** A room's friends, in the hero's column under the colour and the portrait (from Victor's review of #1117: "I would
 *  put a list of friends on the right instead, with one click invite for each. No moving between screens"): those
 *  online to invite (Invite, then Invited), those with us, those away greyed. Its list is one fixed height whatever it
 *  holds, scrolling inside, so the room never moves as friends come and go. A guest invites as the host does, unless
 *  the host keeps the room from friends (`invite` in `net/friends.ts`). */
function roomFriendsHtml(): string {
  return `<section class="coop-room-friends" aria-label="Friends"><h3 class="coop-room-friends-title">Friends</h3>
    <div class="coop-friends-sections">${roomFriendsListHtml()}</div></section>`;
}

/** What a room's list of friends holds: why there's none (signed out, none yet, still reading), or its sections. */
function roomFriendsListHtml(): string {
  const none = (words: string): string => `<p class="coop-room-friends-none" role="status">${words}</p>`;
  if (!signedIn()) {
    return none('Friends follow your cloud save account: sign in on the save slots screen, then add a friend by'
      + ' their code in Play together\'s Friends tab.');
  }
  const view = friendsView();
  if (!view) return none(esc(friendsProblem() || 'Reading your friends…'));
  if (!view.friends.length) {
    return none('No friends yet. Add one by their friend code in Play together\'s Friends tab, out of a room.');
  }
  const kept = session.status === 'joined' && !session.friends;
  // (a friend just come in is named by the room's own word too: their own word of it comes within seconds)
  const here = partners().map(nameOf);
  const withUs = (f: cloudApi.Friend): boolean => f.room?.code === session.code || here.some((t) => sameTag(t, f.name));
  const online = view.friends.filter((f) => f.online && !withUs(f)).map((f) => {
    if (f.busy) return personHtml(f, 'In a room you can\'t invite to', '', '', true);
    const sent = invitedFriends.has(f.id);
    const asks = actHtml('invite', f.id, sent ? 'Invited' : 'Invite', sent ? '' : 'primary',
      kept || sent);
    return personHtml(f, f.room ? 'In another room' : 'Online', asks, '', true);
  });
  const inRoom = view.friends.filter(withUs).map((f) => personHtml(f, 'In this room', '', '', true));
  const away = view.friends.filter((f) => !f.online && !withUs(f))
    .map((f) => personHtml(f, agoOf(f.seen), '', '').replace('class="coop-friend"', 'class="coop-friend away"'));
  // (an invite refused says why where it was pressed: the Friends tab's note isn't on the room's screen)
  const problem = kept ? 'The host keeps this room from friends: only they can invite.'
    : friendNote.bad ? esc(friendNote.text) : '';
  const why = problem ? `<p class="coop-room-friends-why" role="status">${problem}</p>` : '';
  return `${why}${sectionHtml('Online', online)}${sectionHtml('In this room', inRoom)}${
    sectionHtml('Offline', away)}`;
}

/** The friend `id` as the view has them. */
const friendOf = (id: string): cloudApi.Friend | undefined => friendsView()?.friends.find((f) => f.id === id);

/** What the Friends tab says of a change's answer: `fail` if it went wrong, `done` otherwise. */
function said(fail: string, done: string): void {
  friendNote = fail ? { text: fail, bad: true } : { text: done, bad: false };
  renderCoop();
}

/** A friend's room joined from their row or their invite: the relay asks for its password where it's locked. */
function joinFriend(body: HTMLElement, code: string): void {
  ask(body, 'join', (tag) => join(code, tag, ''));
}

/** Invites `id` into this room; out of a room, opens a private room for friends first and invites them once it's open. */
function inviteFriend(body: HTMLElement, id: string): void {
  if (session.status === 'hosting' || session.status === 'joined') {
    void invite(id).then((fail) => {
      if (!fail) markInvited(id);
      said(fail, fail ? '' : `Invited ${friendOf(id)?.name ?? 'your friend'}.`);
    });
    return;
  }
  // (said before a room is opened for them)
  void olderVersionNow(id).then((older) => {
    if (older) return said(older, '');
    inviteWhenOpen = id;
    ask(body, 'host', (tag) => host(tag, { kind: 'private', name: '', max: COOP.maxPlayers, password: '', friends: true }));
  });
}

/** Invites `id` from outside the dialog (a friend come online's toast, `screens/invite/`): into this room, or out of
 *  one, into a private room for friends opened for them as the name tag kept from last time, the invite sent once it's
 *  open (with no tag kept, the dialog's Friends tab opened, where Invite asks for one). Resolves to what went wrong
 *  ('' when nothing did); `'opening'` when a room is being opened for them. */
export async function inviteFromAfar(id: string): Promise<string> {
  if (session.status === 'hosting' || session.status === 'joined') {
    const fail = await invite(id);
    if (!fail) markInvited(id);
    renderCoop();
    return fail;
  }
  const older = await olderVersionNow(id);
  if (older) return older;
  if (session.status === 'joining' || joining) return 'Joining a room: invite them once you are in.';
  const tag = savedTag();
  if (tagProblem(tag)) {
    pane = 'friends';
    openCoop(true);
    return 'Choose a name tag, then press Invite.';
  }
  inviteWhenOpen = id;
  host(tag, { kind: 'private', name: '', max: COOP.maxPlayers, password: '', friends: true });
  return 'opening';
}

/** The room opened for an Invite pressed out of a room: the friend invited now it's open. */
function inviteOnceOpen(): void {
  if (!inviteWhenOpen || session.status !== 'hosting' || session.opening) return;
  const id = inviteWhenOpen;
  inviteWhenOpen = '';
  void invite(id).then((fail) => { if (!fail) { markInvited(id); renderCoop(); } });
}

/** The Friends tab's controls and a room's Invite buttons. */
function bindFriends(body: HTMLElement): void {
  inviteOnceOpen();
  if (session.status === 'off' || session.status === 'failed') {
    invitedFriends.clear();
  }
  const signIn = body.querySelector<HTMLElement>('.coop-friends-signin');
  if (signIn) signIn.onclick = () => { sfx.click(); openCoop(false); openSaves(true); };
  const add = body.querySelector<HTMLFormElement>('.coop-friend-add');
  const codeField = body.querySelector<HTMLInputElement>('#coop-friend-code');
  if (codeField) codeField.oninput = () => { friendTyped = codeField.value; };
  if (add) add.onsubmit = (e) => {
    e.preventDefault();
    const typed = friendTyped.trim();
    if (!typed) return;
    sfx.click();
    void changeFriends(() => cloudApi.askFriend(typed)).then((fail) => {
      // (sent, the field is emptied for the next; refused, the code stays to be put right)
      if (!fail && friendTyped.trim() === typed) friendTyped = '';
      said(fail, 'Request sent. You are friends once they accept.');
    });
  };
  const copy = body.querySelector<HTMLElement>('.coop-copy-code');
  if (copy) copy.onclick = () => {
    sfx.click();
    const code = friendsView()?.code;
    if (code) void navigator.clipboard?.writeText(codeShown(code)).then(() => { copy.textContent = 'Copied'; }, () => {});
  };
  const renew = body.querySelector<HTMLElement>('.coop-new-code');
  if (renew) renew.onclick = () => {
    sfx.click();
    void changeFriends(() => cloudApi.newFriendCode()).then((fail) => said(fail, 'A new friend code: the old one works no more.'));
  };
  const offline = body.querySelector<HTMLInputElement>('#coop-offline');
  if (offline) offline.onchange = () => setAppearOffline(offline.checked);
  for (const button of body.querySelectorAll<HTMLButtonElement>('.coop-friend-act')) {
    button.onclick = () => {
      const id = button.dataset.id!;
      const act = button.dataset.act!;
      sfx.click();
      if (act === 'accept') void changeFriends(() => cloudApi.acceptFriend(id)).then((fail) => said(fail, ''));
      else if (act === 'decline') void changeFriends(() => cloudApi.declineFriend(id)).then((fail) => said(fail, ''));
      else if (act === 'ask-remove') { removing = id; renderCoop(); }
      else if (act === 'remove') {
        removing = '';
        void changeFriends(() => cloudApi.removeFriend(id)).then((fail) => said(fail, ''));
      } else if (act === 'join') {
        const room = friendOf(id)?.room;
        if (room) joinFriend(body, room.code);
      } else if (act === 'join-invite') {
        const room = friendsView()?.invites.find((i) => i.id === id)?.room;
        if (room) {
          void changeFriends(() => cloudApi.dismissInvite(id));
          joinFriend(body, room.code);
        }
      } else if (act === 'dismiss') void changeFriends(() => cloudApi.dismissInvite(id)).then((fail) => said(fail, ''));
      else if (act === 'invite') inviteFriend(body, id);
    };
  }
}

/** The lobby's line about the room (hidden solo). */
function renderBar(): void {
  const bar = $('#coop-bar');
  const hidden = session.status === 'off' || session.status === 'failed';
  bar.classList.toggle('hidden', hidden);
  if (hidden) return;
  const others = partners();
  const text = session.status === 'joining' ? `Joining room ${session.code}…`
    : session.opening ? 'Opening the room…'
    : others.length ? `With ${others.map(nameOf).join(', ')}` : 'Waiting for a friend…';
  bar.innerHTML = `<span class="cb-room">Room <b>${esc(session.code)}</b></span><span class="cb-who">${esc(text)}</span>`;
  bar.onclick = () => { sfx.click(); openCoop(true); };
}

// --- name tags over the heroes ----------------------------------------------------------------
/** A player's name tag over their head (their life under it), and the static header key it was built for. */
interface NameTag { label: Label; key: string; bar: ComposedBar | null }
const nameTags = new Map<Player, NameTag>();

/**
 * Whether a player's tag shows: in a room, in the lobby and in a run, every player's, our own too ("name tags should
 * be visible above other players in lobby, and above me as well"); not over one away in the other place, hidden (the
 * hall of heroes hides them), fallen, on the other floor of a house whose floors are closed off, or our own through our eyes once the camera is there (as it glides in, the
 * hero is still in sight: hidden from the glide's start, its tag was gone over him for 16 frames, `lab coop`'s `ping`).
 */
const tagShows = (p: Player): boolean => isCoop() && G.players.includes(p) && !p.away && p.obj.visible && p.alive
  && (p.local || !storeyApart(!!p.remote.upper))
  && !(p.local && lookFacing() !== null && viewSettled());

function nameTagFor(p: Player): NameTag {
  let t = nameTags.get(p);
  if (t) return t;
  const label = anchorLabel(ORDER.tag, () => (tagShows(p)
    ? { x: p.pos.x, y: p.obj.position.y + p.model.height + 0.45, z: p.pos.z } : null));
  t = { label, key: '', bar: null };
  nameTags.set(p, t);
  return t;
}

/** Every frame: each player's name tag in a room, static header painted once and fill scaled in place. */
export function updateNameTags(): void {
  for (const [p, t] of nameTags) {
    if (isCoop() && G.players.includes(p)) continue;
    removeLabel(t.label);
    nameTags.delete(p);
  }
  if (!isCoop()) return;
  for (const p of G.players) {
    const t = nameTagFor(p);
    const share = Math.max(0, p.healthNow / p.healthCap);
    const away = isAway(p);
    const name = nameOf(p);
    const key = `${name}|${away ? 1 : 0}`;
    if (key !== t.key || !t.bar) {
      t.key = key;
      const look = { ...ALLY_BAR, name, nameStyle: ALLY_NAME, ...(away ? { over: 'Idle', overStyle: AWAY_WORD } : {}) };
      t.bar = createBarParts(look, share);
      t.label.showParts(t.bar.parts);
    } else {
      updateBarShare(t.bar, share);
    }
  }
}

/** The players' name tags as drawn this frame (`lab coop` holds them to every hero shown). */
export function nameTagLabels(): { player: Player; label: Label }[] {
  return [...nameTags].map(([player, t]) => ({ player, label: t.label }));
}

// --- in a run ------------------------------------------------------------------------------
/** A partner's frame in the corner. */
interface Tag {
  frame: HTMLElement; frameFill: HTMLElement; bar: HTMLElement; role: HTMLElement; state: HTMLElement; portrait: HTMLElement;
  /** the player's Health at the last sample and when (game time), and until when the frame shows them healed */
  life: number; lifeAt: number; healedUntil: number;
}
/** A player is shown being healed (a green + over their portrait, or their frame's corner with none, and their bar
 *  lit) once their Health has risen by this share of their most within `over` s, for `shown` s after: a draught's
 *  jump and a healing beam's flow both pass it, their own regeneration never does (from play: "overlay + on the
 *  portrait and some healing animation while they are healed, should apply to both potion heal and mage staff
 *  heal"). Read off the Health each game is told, so it needs nothing sent. */
const HEALED = { share: 0.02, over: 0.5, shown: 1.2 };
const tags = new Map<Player, Tag>();
/** the marker on a downed partner (over them, or at the screen's edge pointing the way to them), and in reach of
 *  them, the prompt to raise them */
let downMark: Label | null = null;
let raisePrompt: HTMLElement | null = null;
/** the downed partner the marker is placed for this frame, and whether we're in reach of them */
let marked: { downed: Player; near: boolean } | null = null;
/** the whole seconds the marker last showed, so it beats as each one goes */
let shownSecond = -1;
/** how high over a downed body its marker floats, m (lower, it hid the body from the top-down view) */
const MARK_HEIGHT = 2.1;
/** the seconds left from which the marker beats harder */
const HURRY = 8;

/** how far in from the screen's edges a downed partner's marker's ring stays (px, at the HUD's scale): its arrow clear
 *  of the hotbar and the wave's badge */
const EDGE = { side: 80, top: 120, bottom: 185 };
/** the ring's radius (px, at the HUD's scale): the marker is placed by its ring's middle */
const RING = 38;

function markFor(): Label {
  if (downMark) return downMark;
  downMark = new Label(ORDER.marker);
  downMark.shown = false;
  // (placed after the camera has moved, with the rest of the labels)
  onLayout(placeMark);
  return downMark;
}

function promptFor(): HTMLElement {
  if (raisePrompt) return raisePrompt;
  const el = document.createElement('div');
  el.className = 'rvprompt hidden';
  el.innerHTML = '<div class="rp-line"><kbd>E</kbd><span>Hold to revive</span></div><div class="rp-bar"><div></div></div>';
  $('#hud').appendChild(el);
  raisePrompt = el;
  return el;
}

/** Whether the prompt to hold E to revive a partner is shown (the hint to sit gives way to it). */
export function raisePromptShown(): boolean {
  return !!raisePrompt && !raisePrompt.classList.contains('hidden');
}

/** In reach of a downed partner (keyboard and mouse: touch has its button), the prompt to hold E, and the revive. */
function promptRaise(downed: Player | undefined, near: boolean): void {
  const el = promptFor();
  const shown = !!downed && near && !isTouch();
  followClass(el, 'hidden', !shown);
  if (!shown) return;
  $('span', el).textContent = downed.revive > 0 ? `Reviving ${nameOf(downed)}…` : `Hold to revive ${nameOf(downed)}`;
  $('.rp-bar div', el).style.width = `${(downed.revive * 100).toFixed(0)}%`;
}

/** when the marker last beat (s, the page's clock: CSS's animation ran on it), and whether that beat was a hurried one */
let beatAt = -Infinity, hurried = false;
/** a beat's length (s) */
const BEAT = 0.8;
const reduceMotion = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** The marker beats once as each second of a downed partner's clock goes, harder near its end (a heartbeat). */
function beat(second: number): void {
  if (second === shownSecond) return;
  const first = shownSecond < 0;
  shownSecond = second;
  if (first) return;
  beatAt = performance.now() / 1000;
  hurried = second <= HURRY;
}

/** A heartbeat's swell at `k` (0 to 1) through it, peaking at `big`: two pulses, the second smaller. */
function heartbeat(k: number, big: number): number {
  const keys: [number, number][] = [[0, 1], [0.12, big], [0.26, 1], [0.4, 1 + (big - 1) * 0.6], [0.6, 1], [1, 1]];
  for (let i = 1; i < keys.length; i++) {
    const [k0, s0] = keys[i - 1], [k1, s1] = keys[i];
    if (k <= k1) {
      const t = (k - k0) / (k1 - k0), eased = 1 - (1 - t) * (1 - t);
      return s0 + (s1 - s0) * eased;
    }
  }
  return 1;
}

/** Which partner is down for the marker, and whether we're in reach (its look and place are set with the labels). */
function markDowned(downed: Player | undefined, near: boolean): void {
  markFor();
  marked = downed ? { downed, near } : null;
  if (!downed) shownSecond = -1;
}

const DOWN_RED = '#ff2a1e';
const WHAT: TextStyle = { face: 'display', size: 18, color: '#ff6a5a', spacing: 0.5, shadows: OUTLINE };
const FAR: TextStyle = { face: 'body', size: 15, color: '#ffd8d0', shadows: OUTLINE };
const SECONDS: TextStyle = { face: 'display', size: 32, color: '#fff0ec', shadows: OUTLINE };

/**
 * A downed partner's marker, every frame: over them where the view shows them, else at the screen's edge on the way to
 * them with an arrow pointing there; their clock running out round its ring, the revive filling it, how far they are.
 * (A small ring over the body alone was lost from sight as soon as the body was off screen.)
 */
function placeMark(): void {
  const mark = downMark!;
  mark.shown = !!marked;
  if (!marked) return;
  const { downed, near } = marked;
  const me = G.player;
  const { x, y, inView, turn, bottom } = onScreenOrEdge(downed.pos.x, downed.obj.position.y + MARK_HEIGHT, downed.pos.z, EDGE);
  // (pointing down, its words go above the ring, out of the arrow's way)
  const above = !inView && Math.abs(y - bottom) < 1;
  const trial = G.run?.topts.trial;
  const bleedLeft = trial ? COOP.bleedOut : Math.max(0, downed.bleed);
  const second = Math.ceil(bleedLeft);
  // (while someone raises them their clock stops, and so does the beat)
  if (!trial && downed.revive <= 0) beat(second);
  const what = near ? (isTouch() ? 'Hold Revive' : 'Hold E') : downed.revive > 0 ? 'Being raised' : `${nameOf(downed)} is down`;
  const far = `${Math.round(Math.hypot(downed.pos.x - me.pos.x, downed.pos.z - me.pos.z))} m`;
  const since = performance.now() / 1000 - beatAt;
  const beating = downed.revive <= 0 && since < BEAT;
  const big = hurried ? 1.3 : 1.16, swell = beating ? heartbeat(since / BEAT, big) : 1;
  const art = markArt({
    left: bleedLeft / COOP.bleedOut, raised: downed.revive, second: trial ? '∞' : second, what, far, above, edge: !inView, turn,
    // (with reduced motion, the glow alone beats)
    scale: reduceMotion?.matches ? 1 : swell, glow: (swell - 1) / (big - 1),
  });
  mark.show(art);
  mark.x = x;
  mark.y = y;
  mark.ax = 0.5;
  mark.ay = art.ringY / art.h;
}

/** What the marker shows: the share of the clock left and of the revive done, its words, and how it's placed
 *  (`above`: its words over the ring; `edge`: the arrow turned `turn` towards them), its beat's swell. */
interface MarkLook {
  left: number; raised: number; second: number | '∞'; what: string; far: string;
  above: boolean; edge: boolean; turn: number; scale: number; glow: number;
}

/** The marker's art, and where its ring's middle is down it (px of the UI's reference layout: the labels are drawn
 *  at the HUD's scale). */
function markArt(m: MarkLook): { w: number; h: number; ringY: number; paint(c: CanvasRenderingContext2D, s: number): void } {
  const R = RING, reach = 68 + 8;
  const what = measure(m.what, WHAT), far = measure(m.far, FAR);
  const gap = 2, words = what.h + far.h + gap, pad = 8;
  const box = reach * 2, w = Math.max(box, what.w + pad * 2, far.w + pad * 2);
  const h = box + words + pad;
  const ringY = m.above ? h - box / 2 : box / 2;
  return {
    w, h, ringY,
    paint(c, s) {
      const cx = w / 2, cy = ringY;
      if (m.edge) {
        // the arrow: out past the ring towards them
        c.save();
        c.translate(cx, cy);
        c.rotate(m.turn);
        c.shadowColor = 'rgba(0,0,0,.85)';
        c.shadowBlur = 5 * s;
        c.fillStyle = DOWN_RED;
        c.beginPath();
        c.moveTo(46, -14);
        c.lineTo(68, 0);
        c.lineTo(46, 14);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.save();
      c.translate(cx, cy);
      c.scale(m.scale, m.scale);
      // its glow, stronger at the beat's peak, and a dark rim round it
      c.fillStyle = 'rgba(40,0,0,.6)';
      c.shadowColor = `rgba(255,42,30,${0.7 + 0.3 * m.glow})`;
      c.shadowBlur = (18 + 12 * m.glow) * s;
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.fill();
      c.shadowColor = '#000';
      c.shadowBlur = 4 * s;
      c.fill();
      c.shadowColor = 'transparent';
      c.shadowBlur = 0;
      // the clock: red from the top round as much as is left
      if (m.left > 0) {
        c.fillStyle = DOWN_RED;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, m.left));
        c.closePath();
        c.fill();
      }
      // the dark face inside it
      const r = R - 7, face = c.createRadialGradient(0, 0, 0, 0, 0, r * Math.SQRT2);
      face.addColorStop(0, '#5a0a06');
      face.addColorStop(0.75, '#1c0403');
      c.fillStyle = face;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fill();
      // the revive filling a gold band round the face's edge
      if (m.raised > 0) {
        const inner = r * 0.86;
        c.strokeStyle = '#ffe6a0';
        c.lineWidth = r - inner;
        c.beginPath();
        c.arc(0, 0, (r + inner) / 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, m.raised));
        c.stroke();
      }
      c.restore();
      // the seconds in the middle, and the words under the ring (over it at the bottom edge)
      const sec = measure(String(m.second), SECONDS);
      drawText(c, sec, cx - sec.w / 2, cy - sec.h / 2, SECONDS, s);
      // (over it, the column turned round as the page's was: the distance on top, the words next to the ring)
      const top = m.above ? cy - R - gap - words : cy + R + gap;
      const whatY = m.above ? top + far.h + gap : top, farY = m.above ? top : top + what.h + gap;
      drawText(c, what, cx - what.w / 2, whatY, WHAT, s);
      drawText(c, far, cx - far.w / 2, farY, FAR, s);
    },
  };
}

function tagFor(p: Player): Tag {
  let t = tags.get(p);
  if (t) return t;
  const frame = document.createElement('div');
  frame.className = p.local ? 'pf self' : 'pf';
  frame.setAttribute('aria-label', who(p));
  frame.style.setProperty('--class-colour', p.cls.accent);
  frame.dataset.cls = p.cls.id;
  const peer = peerIdOf(p);
  if (peer) frame.dataset.peer = peer;
  frame.innerHTML = `<span class="pf-portrait${hostsRoom(p) ? ' host' : ''}"${hostsRoom(p) ? ' role="img" aria-label="Host" title="Host"' : ''} hidden></span><div class="pf-content"><div class="pf-heading"><span class="pf-name">${esc(nameOf(p))}</span><span class="pf-class">${esc(roleOf(p))}</span></div><div class="pf-bar"><div class="pf-fill"></div><div class="pf-mend"></div></div><div class="pf-state"></div></div><div class="pf-plus">+</div>`;
  if (p.local) $('#party').prepend(frame);
  else $('#party').appendChild(frame);
  t = { frame, frameFill: $('.pf-fill', frame), bar: $('.pf-bar', frame), role: $('.pf-class', frame), state: $('.pf-state', frame), portrait: $('.pf-portrait', frame), life: p.life, lifeAt: G.time, healedUntil: -1 };
  tags.set(p, t);
  return t;
}

/** A Versus run's foe players whose heroes aren't in it (every game but each one's own drops them from `G.players`
 *  as the run starts: net/session.ts), so the heroes' games list them too, under the heroes (from play: "can you
 *  analyze how we can consistently display versus teams and update all relavant places ?"). */
function foePlayersOut(): Player[] {
  const out: Player[] = [];
  for (const id of mobTeam()) {
    const p = session.peers.get(id)?.player;
    if (p && !G.players.includes(p)) out.push(p);
  }
  return out;
}

/** `p`'s card as he stands: his picture and class, his Health, how he is (in the `village`, his class alone). */
function followFrame(p: Player, village = false): void {
  const t = tagFor(p);
  syncPortrait(t.portrait, p);
  const share = Math.max(0, p.healthNow / p.healthCap);
  t.frameFill.style.width = `${(share * 100).toFixed(1)}%`;
  // (a Versus foe player's frame: his side for his class, the foe he plays for a hero's state, no hero's Health)
  const foes = playsFoes(p);
  if (wordsKept(t.role, true) !== roleOf(p)) t.role.textContent = roleOf(p);
  followClass(t.bar, 'hidden', foes || village);
  followClass(t.frame, 'foes', foes || village);
  // (his mark and colour on the card: the foes' horned head for a foe player, his class's for a hero)
  const mark = foes ? 'foes' : p.cls.id;
  if (t.frame.dataset.cls !== mark) t.frame.dataset.cls = mark;
  const accent = roleAccent(p);
  if (t.frame.style.getPropertyValue('--class-colour') !== accent) t.frame.style.setProperty('--class-colour', accent);
  // (on the host, a guest still readying the run it started: how far along, from its `rdy` reports)
  const ready = readyingOf(p);
  const state = village ? roleOf(p) : ready !== null ? `Readying ${Math.round(ready * 100)}%` : p.away ? 'In the lobby' : foes ? foesStateOf(p) : p.out === 'watching' ? 'Watching' : p.out === 'banked' ? (G.run?.duel ? 'Watching' : G.run?.training ? 'Left training' : 'Banked') : p.out === 'dead' ? 'Fallen'
    : p.downed ? (p.revive > 0 ? 'Being revived…' : G.run?.topts.trial ? 'Down' : `Down · ${Math.ceil(p.bleed)}s`) : '';
  if (wordsKept(t.state, true) !== state) t.state.textContent = state;
  followClass(t.frame, 'down', p.downed && !village);
  followClass(t.frame, 'out', !village && ((!!p.out && !foes) || p.away || ready !== null));
  followClass(t.frame, 'readying', ready !== null && !village);
  if (p.life - t.life > p.stats.maxLife * HEALED.share) t.healedUntil = G.time + HEALED.shown;
  if (G.time - t.lifeAt > HEALED.over || p.life < t.life) { t.life = p.life; t.lifeAt = G.time; }
  followClass(t.frame, 'healed', G.time < t.healedUntil && p.inRun && !p.downed);
}

/** The room's players in voice whose heroes aren't in this run (in the village, or in another fight), so whoever
 *  hears the player has a card to be seen and muted by. */
function voicesOut(): Player[] {
  if (!voiceShown()) return [];
  const out: Player[] = [];
  for (const partner of voiceNow().partners) {
    const p = partner.state === 'out' ? null : session.peers.get(partner.id)?.player;
    if (p && !G.players.includes(p)) out.push(p);
  }
  return out;
}

/** The village's frame of a room with voice: the party's cards where a run has them, for their voice (`clear`: with
 *  no menu, bag or hall over the village). */
export function updateVillageParty(clear: boolean): void {
  const shows = clear && voiceShown();
  const party = cachedId('party')!;
  followClass(party, 'voiced', shows);
  if (!shows) return;
  const room = [G.player];
  for (const peer of session.peers.values()) if (peer.player) room.push(peer.player);
  for (const [p, t] of tags) if (!room.includes(p)) { t.frame.remove(); tags.delete(p); }
  for (const p of room) followFrame(p, true);
}

/** Every frame of a co-op run: the party frame, nameplates, the downed note and the revive prompt. */
export function updateCoopHud(): void {
  // partners gone from the room take their nameplate and frame with them
  const foePlayers = foePlayersOut();
  for (const p of voicesOut()) if (!foePlayers.includes(p)) foePlayers.push(p);
  for (const [p, t] of tags) if (!G.players.includes(p) && !foePlayers.includes(p)) { t.frame.remove(); tags.delete(p); }
  if (!isCoop()) {
    // (a Versus fight against AI heroes has no room, but has heroes: their cards alone, from the owner: "lets draw
    // heroes health state in top left", "basically take from coop cards")
    const heroes = playsMobs() ? G.players.filter((p) => !p.local) : [];
    for (const [p, tag] of tags) if (!heroes.includes(p)) { tag.frame.remove(); tags.delete(p); }
    for (const p of heroes) followFrame(p);
    hideRunBits();
    return;
  }
  // out of the run and watching: our bars, skills and spoils have nothing more to show
  followClass(cachedId('hud')!, 'watching', !!G.player.out);
  const others = G.players.filter((p) => !p.local);
  for (const p of [G.player, ...others, ...foePlayers]) followFrame(p);

  // down: how long is left, and that a teammate can help
  const me = G.player;
  const note = cachedId('down-note')!;
  const down = me.downed && !me.out && !G.run?.trialEnd;
  followClass(note, 'hidden', !down);
  if (down) {
    const raisers = others.filter((p) => raises(p, me));
    const raiser = raisers[0];
    const raising = me.revive > 0
      ? raisers.length > 1
        ? `${raisers.length} teammates are raising you…`
        : `${esc(raiser ? nameOf(raiser) : 'A teammate')} is raising you…`
      : G.run?.topts.trial ? 'A teammate can revive you.'
      : `Bleeding out in ${Math.ceil(me.bleed)}s. A teammate can revive you.`;
    // (written only as it changes: set each frame, every frame down rebuilt the note, #1568)
    const said = `<b>You are down</b><span>${raising}</span>
      <div class="dn-bar"><div style="width:${(me.revive * 100).toFixed(0)}%"></div></div>`;
    if (said !== downSaid) note.innerHTML = said;
    downSaid = said;
  }

  // watching the rest of the run: who, and the controls (game/spectate.ts)
  // (a Versus mob player is out of the run too, but plays its foes: his own bar, ui/screens/versus)
  const watching = !!me.out && !!G.run && G.run.phase !== 'over' && others.some((p) => p.inRun) && !playsMobs();
  const spec = cachedId('spectate')!;
  followClass(spec, 'hidden', !watching || idOpen('summary'));
  if (watching) sayWatching(spec);

  // a downed partner: the marker on the one he raises, else the one he points at in reach, else the nearest (or at
  // the screen's edge), and on touch the button to hold
  const downed = me.active ? raisedBy(me) ?? pointedDowned(me) ?? nearestDowned(others) : undefined;
  const near = !!downed && Math.hypot(downed.pos.x - me.pos.x, downed.pos.z - me.pos.z) < COOP.reviveRange;
  markDowned(downed, near);
  promptRaise(downed, near);
  outlineDowned(G.players.filter((p) => p.downed && p.inRun && !p.out));
  const rv = cachedId('btn-revive')!;
  followClass(rv, 'hidden', !(near && isTouch()));
  if (!near) touchRevive = false;
}

/** the downed note's markup as last written (`updateCoopHud`) */
let downSaid = '';

/** the outline round a hero down in the run (as Quarry Mark's round a foe: red reads as "down" on any ground) */
const DOWN_OUTLINE = 0xff3030;
/** the bodies outlined as down, kept as one list while the same heroes are down (`outline` makes nothing again then) */
let downOutlined: Player['obj'][] = [];

/** Whether the outline shown now is the downed heroes'. */
const outliningDowned = (): boolean => downOutlined.length > 0 && outlinedLook()?.root === downOutlined[0];

/**
 * Every hero down in the run outlined in red, in front of everything (a body on the ground was lost among the
 * partners standing over it and the floor's stones, from play: "I dont see a 3rd player on the ground"), the downed
 * player's own too. One outline shows at a time (`ui/overlay/outline.ts`): another's (a ping's foe, Quarry Mark's)
 * goes first, and the downed come back as it's let go.
 */
function outlineDowned(down: Player[]): void {
  const other = outlinedLook() && !outliningDowned();
  if (other) return;
  const same = down.length === downOutlined.length && down.every((p, i) => p.obj === downOutlined[i]);
  if (!same) downOutlined = down.map((p) => p.obj);
  outline(downOutlined.length ? downOutlined : null, DOWN_OUTLINE);
}

/** The nearest partner down in the run (a party of four may have more than one). */
function nearestDowned(others: Player[]): Player | undefined {
  const me = G.player;
  const far = (p: Player): number => Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z);
  return others.filter((p) => p.downed && p.inRun).sort((a, b) => far(a) - far(b))[0];
}

/** The run's co-op bits taken off as the lobby is entered: `updateCoopHud` runs in a run alone, and the HUD kept its
 *  watching look (its bars and skills hidden) through the lobby's practice after a run the player left. */
/** what `hideRunBits` leaves each of the run's co-op bits: by its root's id, the class and whether it's on */
const RUN_BITS: readonly (readonly [string, string, boolean])[] = [
  ['hud', 'watching', false], ['down-note', 'hidden', true], ['spectate', 'hidden', true], ['btn-revive', 'hidden', true],
];

export function hideRunBits(): void {
  // (written only as they change: run every frame, `add` and `remove` dirtied the page's styles each frame, and a
  // toggle that changed nothing still crossed into the page, #1568)
  for (const [id, name, on] of RUN_BITS) {
    const el = cachedId(id);
    if (el) followClass(el, name, on);
  }
  marked = null;
  if (raisePrompt) followClass(raisePrompt, 'hidden', true);
  shownSecond = -1;
  if (outliningDowned()) outline(null);
  downOutlined = [];
}

/** The decision panel's line about the partners: who is still deciding, who continues, who left. */
export function partyDecision(): string {
  if (!isCoop() || !G.run) return '';
  const r = G.run;
  const rows = G.players.filter((p) => !p.local && !p.away).map((p) => {
    const s = playsFoes(p) ? 'plays the foes' : p.out === 'watching' ? 'is watching' : p.out === 'banked' ? (r.training ? 'left training' : 'banked and left') : p.out === 'dead' ? 'fell' : r.votes.has(p.slot) ? 'continues' : 'is deciding…';
    return `${nameOf(p)} (${hostsRoom(p) ? 'host, ' : ''}${roleOf(p)}) ${s}`;
  });
  return rows.join(' · ');
}

/** Waiting on the others after choosing Continue. */
export const waitingForParty = (): boolean => !!G.run && isCoop() && G.run.votes.has(G.player.slot);

