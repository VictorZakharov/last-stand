// A friend's invite to play (net/friends.ts hears it from the saves service; from Kenneth: a notification that slides
// down from the top when someone invites you to their party, who invited you, Accept and Decline with a key or a tap
// for each, fading after a while, on every screen and by touch, and never over the run's HUD). It replaces #700's
// toast, which showed in the village alone with Join and Later.
//
// Accept (Y) joins the friend's room from the village at once (`joinInvited`); a room already in a run then says so
// itself (Game in progress, `screens/inProgress/`, #956). Accepted in a run, the join waits for the run's end, so no
// run's unbanked spoils are thrown away by a press: it's said, and done once the hero is back in the village. Decline
// (N) tells the service, so the invite leaves the Friends tab too; let fade, it waits there. It waits unseen, its time
// stood still, while something is over the screen it mustn't lie on (Play together, whose own invites it goes with
// once one is answered there; a dialog, the pause menu, the hall of heroes, a
// loading bar; in a run the wave's banner, the choice after a wave, the down note, the summary); in the village it
// stands under the crest (the village's name, a room's badge), and in a run it stands
// under the HUD's top (the wave's badge, the band of the foe's frame under the aim, the watching bar) between the
// party's frames and the minimap's column.
//
// The same toast, smaller and shorter, says a friend has come online (from Kenneth: "should have notification in game
// if a friend is online, and option to invite"): Invite (Y) asks them into this room, or opens a private room for
// friends and asks them once it's open (`inviteFromAfar`); in a run with no room, once the run is over. Not now (N), or
// let fade, it goes. An invite comes over it, never it over an invite.
import { G } from '../../../state';
import * as cloudApi from '../../../loot/cloudApi';
import { changeFriends, friendsView, olderVersion, onFriendInvite, onFriendOnline, onFriends } from '../../../net/friends';
import { signedIn } from '../../../loot/cloud';
import { session } from '../../../net/session';
import { wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { coopOpen, inviteFromAfar, joinInvited, roomLine } from '../../coop';
import { dialogOpen } from '../../dialogs';
import { heroSelectOpen } from '../../heroSelect';
import { drawnSeen, shownBox } from '../../kit/press';
import { isJoining } from '../../readying';
import { targetTop } from '../../targetFrame';
import { screen } from '../../screenKit';
import { drawInvite } from './inviteSheet';

/** how long an invite stays shown (ms of being seen), then fades: it waits in the Friends tab after */
export const INVITE_MS = 20_000;
/** how long a friend come online stays shown (ms of being seen): a word in passing, Invite on it */
export const ONLINE_MS = 8_000;
/** how long a word said after a press stays (ms): the join or the invite waiting for the run's end, an invite sent */
const SAID_MS = 3_500;
/** how long its fade takes before it's hidden (ms: `.leaving`'s transition) */
const FADE_MS = 600;
/** the most of its time one frame counts (ms): none of the time its page was hidden */
const FRAME_MOST = 250;
/** the space it keeps from what's round it and from the window's edges (css px) */
const GAP = 8;
/** what stands above it in a run, its top put under the lowest shown */
const OVER_IT = ['#wavebadge', '#spectate', '#duel-score'];
/** the band the foe's frame under the aim takes in a run, under its top, at the HUD's scale (css px of the reference
 *  layout): kept whether a foe is aimed at or not, so the toast never moves as one is; a foe's is 41 (`lab ui --states
 *  target`: 52 css px at 1920x1080), a boss's taller by its name and bar */
const TARGET_BAND = 60;
/** what stands either side of it at its height: its width kept between them */
const BESIDE_IT = ['#party', '#minimap-wrap', '#btn-view', '#btn-scores', '#btn-pause', '#btn-full', '#touch-village'];
/** what stands above it in the village, its top put under the lowest shown: the crest (the village's name, a room's
 *  badge under it), a co-op watcher's Spectate button under the badge (#956) and a beta feature's card */
const UNDER_IN_VILLAGE = ['.menu-crest', '#watch-run', '#beta-notice'];
/** its top with none of those shown (css px) */
const NO_CREST_TOP = 14;
/** the least width it keeps on the screen's middle (css px): narrower, it stands in the middle of the gap instead */
const LEAST_ROOM = 360;
/** what it waits behind in a run (each shown over the screen's middle or top for a while) */
const WAITS_IN_RUN = ['#banner', '#decision', '#down-note', '#duel-result'];

/** What it shows: a friend's invite, or a friend come online. */
type Toast = { kind: 'invite'; invite: cloudApi.FriendInvite } | { kind: 'online'; friend: cloudApi.Friend };
/** What it says now: the invite or the friend come online with their buttons, or (after a press) a word alone. */
type Saying = 'invite' | 'online' | 'said';

let outer: HTMLElement | null = null;
/** what's shown (null: none) */
let shown: Toast | null = null;
let saying: Saying = 'invite';
/** how long it's been seen (ms), its time running only while it is */
let seenFor = 0;
let lastAt = 0;
/** shown and not waiting: slid in */
let isIn = false;
let fadeTimer: ReturnType<typeof setTimeout> | undefined;
/** a room to join once this run is over (an invite accepted in a run) */
let joinAfterRun = '';
/** a friend to invite once this run is over (Invite pressed in a run with no room) */
let inviteAfterRun = '';
/** its place as last written, so it's written only as it changes */
let placed = '';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Where `selector`'s element shows (css px), or null where it doesn't: where the engine draws it for a page's element
 *  it draws in its place (`.kit-mirror`: the run's minimap column, the banner, the watching bar... since #973), whose
 *  own box, out of sight at the page's corner, met nothing, so the toast lay over the minimap on an upright tablet. */
function shownAt(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) return null;
  if (element.closest('.kit-mirror')) return drawnSeen(element) ? shownBox(element) : null;
  if (element.classList.contains('hidden')) return null;
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ? element.getBoundingClientRect() : null;
}

/** What it must wait unseen behind now ('' nothing; the lab says it where the toast should show). */
export function inviteHeldBy(): string {
  if (dialogOpen()) return 'a dialog';
  if (coopOpen()) return 'Play together';
  if (G.menuOpen) return 'the menu';
  if (heroSelectOpen()) return 'the hall of heroes';
  if (isJoining()) return 'a loading bar';
  // (any modal up: the pause menu, the summary, the guide, How to play, a joiner's Game in progress)
  const modal = [...document.querySelectorAll<HTMLElement>('.modal:not(.hidden)')].find((m) => m.checkVisibility());
  if (modal) return `#${modal.id}`;
  return G.mode === 'run' ? WAITS_IN_RUN.find((selector) => shownAt(selector) !== null) ?? '' : '';
}

/** Whether it must wait unseen now. */
const waits = (): boolean => inviteHeldBy() !== '';

/** The HUD's scale (`--hud`, src/ui/scale.ts). */
function hudScale(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud')) || 1;
}

/** Where its top stands in a run (css px): under the lowest of what stands above it, and the aimed foe's band. */
function runTop(): number {
  let top = 0;
  for (const selector of OVER_IT) {
    const shown = shownAt(selector);
    if (shown) top = Math.max(top, shown.bottom);
  }
  // (the foe's frame is the engine's, `ui/targetFrame.ts`: its top read from there, its band kept under it shown or
  // not; it read the page's `#target`, gone with the frame's move to the engine, and kept no band at all)
  if (G.run && !G.run.duel) top = Math.max(top, (targetTop() + TARGET_BAND) * hudScale());
  return top + GAP;
}

/** Where its top stands in the village (css px): under the crest, the village's name and a room's badge under it (from
 *  review: over the crest it hid the name while it showed), and under the Spectate button where one stands there. */
function villageTop(): number {
  let top = 0;
  for (const selector of UNDER_IN_VILLAGE) {
    const shown = shownAt(selector);
    if (shown) top = Math.max(top, shown.bottom);
  }
  return top > 0 ? top + GAP : NO_CREST_TOP;
}

/** What stands either side of it from `top` to `bottom` (css px): the room it leaves between, and the lowest bottom of
 *  what hems it in. */
function besideAt(top: number, bottom: number): { left: number; right: number; lowest: number } {
  let left = GAP;
  let right = innerWidth - GAP;
  let lowest = top;
  for (const selector of BESIDE_IT) {
    const r = shownAt(selector);
    if (!r || r.width < 1 || r.bottom <= top || r.top >= bottom) continue;
    if (r.left + r.right < innerWidth) left = Math.max(left, r.right + GAP);
    else right = Math.min(right, r.left - GAP);
    lowest = Math.max(lowest, r.bottom);
  }
  return { left, right, lowest };
}

/** Safe space for brief notices under the crest or between the run HUD and the minimap. */
export function noticeSpace(height: number) {
  let top = G.mode === 'run' ? runTop() : villageTop();
  let span = besideAt(top, top + height);
  // (too little room between them for it: it stands lower, under the lowest of what hems it in, as an upright
  // tablet's party frames and minimap left a run's toast 354 px)
  for (let tries = 0; span.right - span.left < LEAST_ROOM && span.lowest > top && tries < 3; tries++) {
    top = span.lowest + GAP;
    span = besideAt(top, top + height);
  }
  const { left, right } = span;
  // (on the screen's middle, as wide as the nearer side leaves it; off it, between them, only where that's too narrow)
  const half = Math.min(innerWidth / 2 - left, right - innerWidth / 2);
  const middle = half * 2 >= LEAST_ROOM ? innerWidth / 2 : (left + right) / 2;
  const room = half * 2 >= LEAST_ROOM ? half * 2 : right - left;
  return { top, middle, room };
}

function place(box: HTMLElement): void {
  const card = box.querySelector<HTMLElement>('.it-box')!;
  const { top, middle, room } = noticeSpace(drawnSeen(card) ? shownBox(card).height : 0);
  const at = `${Math.round(top)} ${Math.round(middle)} ${Math.round(room)}`;
  if (at === placed) return;
  placed = at;
  box.style.top = `${Math.round(top)}px`;
  box.style.left = `${Math.round(middle)}px`;
  box.style.setProperty('--it-room', `${Math.max(0, Math.round(room))}px`);
}

/** How long what it says now stays (ms of being seen). */
const timeOf = (): number => saying === 'said' ? SAID_MS : saying === 'online' ? ONLINE_MS : INVITE_MS;

/** How much of its time is left, 1 to 0 (its line fills as this runs out), its time standing while it waits. */
export const inviteTimeLeft = (): number => Math.max(0, 1 - seenFor / timeOf());
/** Whether something is shown whose time runs: the engine then follows its line frame by frame. */
export const inviteTimeRunning = (): boolean => shown !== null && isIn;

/** A button's face: its key and its word. */
const face = (key: string, word: string): string => `<span class="k">${key}</span>${word}`;

/** What it says, for what's shown; a word said after a press is `who` and `line`. */
function write(box: HTMLElement, toast: Toast, who = '', line = ''): void {
  const whoAt = box.querySelector('.it-who')!;
  const lineAt = box.querySelector('.it-room')!;
  if (saying === 'said') {
    whoAt.innerHTML = who;
    lineAt.textContent = line;
  } else if (toast.kind === 'online') {
    whoAt.innerHTML = `<b>${esc(toast.friend.name)}</b> is online`;
    lineAt.textContent = toast.friend.room ? roomLine(toast.friend.room) : 'Invite them to play with you';
  } else {
    whoAt.innerHTML = `<b>${esc(toast.invite.name)}</b> invites you to play`;
    lineAt.textContent = roomLine(toast.invite.room);
  }
  const online = toast.kind === 'online';
  box.querySelector('.it-accept')!.innerHTML = face('Y', online ? 'Invite' : 'Accept');
  box.querySelector('.it-decline')!.innerHTML = face('N', online ? 'Not now' : 'Decline');
  box.querySelector('.it-buttons')!.classList.toggle('hidden', saying === 'said');
  box.classList.toggle('online', online);
  box.style.setProperty('--it-ms', `${timeOf()}ms`);
}

/** `toast` shown, in place of what showed before. */
function show(toast: Toast): void {
  if (!outer) return;
  clearTimeout(fadeTimer);
  shown = toast;
  listed = false;
  saying = toast.kind;
  seenFor = 0;
  lastAt = performance.now();
  isIn = false;
  placed = '';
  outer.classList.remove('in', 'leaving', 'held');
  write(outer, toast);
  outer.classList.remove('hidden');
}

/** `invite` shown, in place of any before it (none for this game's own room). Heard while Play together is open it
 *  waits and shows once that closes: let go then, it was never seen (from Kenneth: a friend doesn't always get it). */
export function showInvite(invite: cloudApi.FriendInvite): void {
  if (invite.room.code === session.code) return;
  show({ kind: 'invite', invite });
}

/** whether the service has listed the invite shown (the lab's states show ones it never has) */
let listed = false;

/** The invite shown put away once it's answered elsewhere (Join or Later in the Friends tab) or has run out. */
function answeredElsewhere(): void {
  if (shown?.kind !== 'invite' || saying !== 'invite') return;
  const from = shown.invite.id;
  const here = friendsView()?.invites.some((i) => i.id === from) ?? false;
  if (listed && !here) putInviteAway();
  listed = here;
}

/** `friend` said to have come online, with Invite: never over an invite (which says more), nor over Play together,
 *  whose Friends tab shows them, nor for one already in this game's room. */
export function showOnline(friend: cloudApi.Friend): void {
  if (coopOpen() || shown?.kind === 'invite' || (friend.room && friend.room.code === session.code)) return;
  show({ kind: 'online', friend });
}

/** What's shown (slid in, not waiting), and what it says, for the lab. */
export function inviteShown(): { shown: boolean; text: string; afterRun: boolean; kind: Toast['kind'] | '' } {
  const text = (outer?.querySelector('.it-text')?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const seen = !!shown && isIn && !outer?.classList.contains('held');
  return { shown: seen, text, afterRun: saying === 'said' && !!(joinAfterRun || inviteAfterRun), kind: shown?.kind ?? '' };
}

/** A room waiting for the run's end to be joined ('' none), for the lab. */
export const joinWaiting = (): string => joinAfterRun;
/** A friend waiting for the run's end to be invited ('' none), for the lab. */
export const inviteWaiting = (): string => inviteAfterRun;

/** The service told the invite is answered (an invite only comes signed in: none to tell signed out). */
function dismiss(invite: cloudApi.FriendInvite): void {
  if (signedIn()) void changeFriends(() => cloudApi.dismissInvite(invite.id));
}

/** Put away at once, a join or an invite waiting for the run's end let go too (the lab's states, as they close). */
export function putInviteAway(): void {
  clearTimeout(fadeTimer);
  shown = null;
  isIn = false;
  joinAfterRun = '';
  inviteAfterRun = '';
  outer?.classList.add('hidden');
  outer?.classList.remove('in', 'leaving', 'held');
}

/** It fades and goes. */
function leave(): void {
  if (!outer || !shown) return;
  shown = null;
  isIn = false;
  outer.classList.add('leaving');
  const box = outer;
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => { if (!shown) box.classList.add('hidden'); box.classList.remove('in', 'leaving', 'held'); }, FADE_MS);
}

/** A word said in its place after a press (its buttons gone, its time's bar started again for the shorter word). */
function say(who: string, line: string): void {
  if (!outer || !shown) return;
  saying = 'said';
  seenFor = 0;
  write(outer, shown, who, line);
  outer.classList.remove('in');
  isIn = false;
}

/** The friend come online invited, and what came of it said. */
function inviteNow(friend: cloudApi.Friend): void {
  const name = `<b>${esc(friend.name)}</b>`;
  void inviteFromAfar(friend.id).then((fail) => {
    if (shown?.kind !== 'online' || shown.friend.id !== friend.id) return;
    if (fail === 'opening') say(`Opening a room for you and ${name}`, 'They are invited as soon as it is open.');
    else if (fail) say(`${name} wasn't invited`, fail);
    else say(`${name} is invited`, 'They join you when they accept.');
  });
}

/** Accept (Y): an invite's room joined now, or (in a run) once it's over; a friend come online invited. */
export function acceptInvite(): void {
  const toast = shown;
  if (!toast || saying === 'said' || !outer) return;
  sfx.click();
  // (a friend on another version can't be played with: said, the invite left waiting for a reload)
  const older = olderVersion(toast.kind === 'online' ? toast.friend.id : toast.invite.id);
  if (older) {
    say(toast.kind === 'online' ? `<b>${esc(toast.friend.name)}</b> wasn't invited`
      : `You can't join <b>${esc(toast.invite.name)}</b> yet`, older);
    return;
  }
  if (toast.kind === 'online') {
    // (solo in a run, no room can be opened: invited once the hero is back in the village)
    const inRoom = session.status === 'hosting' || session.status === 'joined';
    if (G.mode === 'run' && !inRoom) {
      inviteAfterRun = toast.friend.id;
      say(`You'll invite <b>${esc(toast.friend.name)}</b> once this run is over`, 'A room for friends opens then.');
    } else inviteNow(toast.friend);
    return;
  }
  dismiss(toast.invite);
  if (G.mode === 'run') {
    joinAfterRun = toast.invite.room.code;
    say(`You'll join <b>${esc(toast.invite.name)}</b> once this run is over`,
      'Bank or finish the run: your spoils are yours to keep.');
    return;
  }
  leave();
  joinInvited(toast.invite.room.code);
}

/** Decline (N): an invite's service told, so it leaves the Friends tab too; a friend come online let be. */
export function declineInvite(): void {
  const toast = shown;
  if (!toast || saying === 'said') return;
  sfx.click();
  if (toast.kind === 'invite') dismiss(toast.invite);
  leave();
}

/** What waited for the run's end, done once the hero is back in the village (unless it's done already). */
function afterRun(): void {
  if (G.mode !== 'menu' || isJoining()) return;
  if (joinAfterRun) {
    const code = joinAfterRun;
    joinAfterRun = '';
    if (session.code !== code) joinInvited(code);
  }
  if (inviteAfterRun) {
    const id = inviteAfterRun;
    inviteAfterRun = '';
    void inviteFromAfar(id);
  }
}

screen({
  init() {
    outer = document.getElementById('invite-toast');
    if (!outer) return;
    drawInvite();
    onFriendInvite(showInvite);
    onFriends(answeredElsewhere);
    onFriendOnline(showOnline);
    const press = (selector: string, act: () => void): void => {
      const button = outer!.querySelector<HTMLButtonElement>(selector)!;
      button.addEventListener('click', (e) => { e.stopPropagation(); act(); button.blur(); });
      // (a press on it is its own, never the game's beneath it)
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
    };
    press('.it-accept', acceptInvite);
    press('.it-decline', declineInvite);
    outer.addEventListener('pointerdown', (e) => e.stopPropagation());
  },
  frame() {
    afterRun();
    const now = performance.now();
    const dt = Math.min(now - lastAt, FRAME_MOST);
    lastAt = now;
    if (!outer || !shown) return;
    // (joined by another way: nothing left to accept)
    if (shown.kind === 'invite' && saying === 'invite' && shown.invite.room.code === session.code) { leave(); return; }
    // (waiting, it's unseen by its opacity, its time's bar paused with its clock: `.held`)
    const wait = waits();
    outer.classList.toggle('held', wait);
    if (wait) return;
    place(outer);
    // (slid in the frame after it's laid out where it shows, so its slide starts from above its place)
    if (!isIn) { outer.classList.add('in'); isIn = true; return; }
    seenFor += dt;
    if (seenFor >= timeOf()) { leave(); return; }
    if (saying !== 'said' && wasPressed('y')) acceptInvite();
    else if (saying !== 'said' && wasPressed('n')) declineInvite();
  },
});
