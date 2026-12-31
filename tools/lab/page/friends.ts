// `lab friends`'s side of a page (tools/lab/node/friends.mjs): Play together's Friends tab driven as a player drives
// it, against a saves service and a co-op relay the Node side starts on localhost: a cloud save account made by the
// page's own passkey (a virtual authenticator the Node side gives the browser), a friend's code typed and sent, a
// request accepted from its row, a friend's room joined from the list, a friend invited from the room and the invite
// joined from its toast. Every press is the browser's own click or typing; what the tab shows is read off the page.
import { openCoop, coopOpen, TYPING_KEPT } from '../../../src/ui/coop';
import { leaveRoom, session } from '../../../src/net/session';
import { BUILD_SAID, forgetToldOnline, refreshFriends, friendsView } from '../../../src/net/friends';
import { signUpWithPasskey, signedIn } from '../../../src/loot/cloud';
import { input } from '../../../src/core/input';
import { villageMapOpen } from '../../../src/ui/villageMap';
import { helpOpen, menuStowed } from '../../../src/ui/menus';
import { boxOf, middleOf, type Lab } from './lab';
import { textOverOtherText } from './textOnScreen';
import { inspectAskShown } from './friendsInspect';
import { plantInCoop } from './coopPlant';
import { inviteShown } from '../../../src/ui/screens/invite/invite';

/** `element`'s box where the engine draws it, none where there's no element. */
const drawnBox = (element: Element | null | undefined): DOMRect | undefined => (element ? boxOf(element) : undefined);

/** A person's row in the Friends tab (or a room's invite list), as it shows. */
export interface FriendRow {
  /** the section it's under: Invited to a party, Requests, Online, Offline, Sent; a room's friends: Online, In this
   *  room, Offline */
  section: string; name: string; line: string; acts: string[];
  /** what each of `acts` says (Invite, Invited...), and whether it can be pressed */
  labels: string[]; enabled: boolean[];
  /** whether it's greyed as away (a room's friends offline) */
  away: boolean;
  /** whether it stands in the invites' box of its own (`.coop-invites`), apart from the friends' lists */
  boxed: boolean;
  /** the slot each of `acts` stands in, by its column: first, mid or second */
  slots: string[];
}

/** The column a row's button stands in: its slot's class past `coop-act-slot`. */
const slotOf = (button: HTMLElement): string => {
  const slot = button.closest('.coop-act-slot');
  return ['first', 'mid', 'second'].find((name) => slot?.classList.contains(name)) ?? '';
};

/** What a page's Friends tab says, and the session under it. */
export interface FriendsState {
  signedIn: boolean;
  /** the code the tab shows ('' where it shows none) */
  code: string;
  /** the number on the Friends tab's badge (0: none) */
  badge: number;
  rows: FriendRow[];
  /** what the tab said of the last change */
  note: string;
  /** the invite's toast as it shows ('' hidden) */
  toast: string;
  /** what the toast shows: an invite, a friend come online ('' none) */
  toastKind: string;
  /** the friends as the service last said them, by name: online, and their room's code */
  service: { name: string; online: boolean; room: string; busy: boolean }[];
  /** the invites the service last said are waiting, by who sent them */
  invites: string[];
  /** a partner's ask to be friends at the top of the screen ('' none: ui/screens/inspect) */
  befriendAsk: string;
  /** whether Play together is open */
  open: boolean;
  session: string; roomCode: string; partners: number;
  status: string;
}

const text = (element: Element | null): string => element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const inDialog = <T extends Element = HTMLElement>(selector: string): T | null =>
  document.querySelector<T>(`#coop ${selector}`);

/** The page's relay and saves service put in its address (`?server=`, `?saves=`), which the game reads at each call;
 *  its name tag kept, and slow-game reports off (their prompt lay over the dialogs on a loaded machine). */
export function friendsUse(_lab: Lab, { server, saves, tag }: { server: string; saves: string; tag: string }): string {
  const address = new URL(location.href);
  address.searchParams.set('server', server);
  address.searchParams.set('saves', saves);
  history.replaceState(history.state, '', `${address.pathname}${address.search}`);
  localStorage.setItem('last-stand.name.v1', tag);
  localStorage.setItem('last-stand-perf-traces', JSON.stringify({ consent: 'off', refusals: 0, sent: [] }));
  return location.search;
}

/** A cloud save account made by this browser's passkey, and the friends read for the first time. */
export async function friendsSignUp(): Promise<string> {
  await signUpWithPasskey();
  await refreshFriends(true);
  return friendsView()?.code ?? '';
}

/** The friends asked for now (as the half minute's call does). */
export async function friendsRefresh(): Promise<void> {
  await refreshFriends(true);
}

/** What the Friends tab and a room's friends to invite show now. */
export function friendsState(): FriendsState {
  const rows: FriendRow[] = [];
  let section = '';
  const heads = '#coop .coop-friends-head, #coop .coop-invites-head';
  for (const element of document.querySelectorAll<HTMLElement>(`${heads}, #coop .coop-friend`)) {
    if (!element.classList.contains('coop-friend')) {
      section = text(element).replace(/\s*·.*$/, '');
      continue;
    }
    const buttons = [...element.querySelectorAll<HTMLElement>('.coop-friend-act')];
    rows.push({
      section,
      name: text(element.querySelector('.coop-friend-who b')),
      line: text(element.querySelector('.coop-friend-who small')),
      acts: buttons.map(b => b.dataset.act ?? ''),
      labels: buttons.map(b => text(b)),
      enabled: buttons.map(b => !(b as HTMLButtonElement).disabled),
      away: element.classList.contains('away'),
      boxed: element.closest('.coop-invites') !== null,
      slots: buttons.map(slotOf),
    });
  }
  const toast = inviteShown();
  const view = friendsView();
  return {
    signedIn: signedIn(),
    code: text(inDialog('.coop-friend-code')).replace(/-/g, ''),
    badge: Number(text(inDialog('.coop-tab-friends .coop-badge')) || 0),
    rows,
    note: text(inDialog('.coop-friend-note:not(.hidden)')),
    toast: toast.shown ? toast.text : '',
    toastKind: toast.shown ? toast.kind : '',
    service: (view?.friends ?? []).map(f => ({
      name: f.name,
      online: f.online,
      room: f.room?.code ?? '',
      busy: f.busy,
    })),
    invites: (view?.invites ?? []).map(i => i.name),
    befriendAsk: inspectAskShown(),
    open: coopOpen(),
    session: session.status, roomCode: session.code, partners: session.peers.size,
    status: text(inDialog('.coop-checking')) || text(inDialog('.coop-error')),
  };
}

/** `element` clicked by the mouse; throws naming `what` where there's none. */
async function click(lab: Lab, element: HTMLElement | null, what: string): Promise<void> {
  if (!element) {
    const rows = friendsState().rows.map((r) => `${r.section}/${r.name}[${r.acts.join(',')}]`).join(' ') || 'none';
    throw new Error(`lab: friends: no ${what} (rows ${rows})`);
  }
  await lab.clickOn(element);
}

/** Play together opened on its Friends tab (out of a room; in one, the room's view). */
export async function friendsOpenTab(lab: Lab): Promise<void> {
  if (!coopOpen()) openCoop(true);
  // (the server checked first: its answer writes the dialog afresh, and a click across it was lost on a phone's screen)
  // (it answers in the browser's own time, not the lab's frames: waited for by real timeouts)
  // (said in the rooms' list now, in a line of its own over the pages before: either is waited out)
  const checking = (): boolean =>
    Boolean(inDialog('.coop-checking')) || text(inDialog('.coop-rooms-empty')).startsWith('Checking');
  for (let waited = 0; checking(); waited += 100) {
    if (waited > 15_000) throw new Error('lab: friends: the dialog never found the server');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  for (let tries = 0; tries < 3; tries++) {
    const tab = inDialog<HTMLElement>('.coop-tab[data-pane="friends"]');
    if (!tab || tab.classList.contains('on')) return;
    await click(lab, tab, 'Friends tab');
  }
  if (!inDialog('.coop-tab[data-pane="friends"].on')) throw new Error('lab: friends: the Friends tab never opened');
}


/** The friend code's field as it stands, and whether the game heard any key typed in it. */
export interface FriendTyping {
  /** what the field holds ('' with no field) */
  value: string;
  /** whether the field has the focus */
  focused: boolean;
  /** the game's keys held or pressed since the frame before (`core/input.ts`): typing must leave them none */
  keysHeard: string[];
  /** what of the village's own the keys opened: the map (M), the bag (I), How to play */
  opened: string[];
}

/** What of the village's own shows now: the map, the bag's panels, How to play. */
function villageShown(): string[] {
  const shown: string[] = [];
  if (villageMapOpen()) shown.push('the map');
  if (!menuStowed()) shown.push('the bag');
  if (helpOpen()) shown.push('How to play');
  return shown;
}

/** what of the village's own showed as the typing began (`friendsTypingFrom`) */
let shownBefore: string[] = [];

/** Play together on its Friends tab and its friend code's field clicked, as a player clicks into it (`select`: what
 *  it holds selected too, so the next typing replaces it), and what of the village's own shows noted. */
export async function friendsClickCode(lab: Lab, { select = false }: { select?: boolean } = {}): Promise<void> {
  await friendsOpenTab(lab);
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  await click(lab, field, 'friend code field');
  if (select) field!.select();
  else field!.setSelectionRange(field!.value.length, field!.value.length);
  shownBefore = villageShown();
}

/** The friend code's field a phone's keyboard types in, as `friendsTapCode` found it: what befell it since. */
interface PhoneTyping {
  field: HTMLInputElement;
  /** times it lost the focus (on a phone, its keyboard closing) */
  focusLost: number;
  /** whether a word of the keyboard's is still being made in it */
  composing: boolean;
}

let phoneTyping: PhoneTyping | null = null;

/** The friend code's field tapped by a finger, once the tab is laid out where the engine draws it, and `word` begun
 *  in it as a phone's keyboard begins a word, not yet committed (`lab.compose`); whether the tap focused it (where it
 *  didn't, the phone's keyboard would type nowhere: it's clicked into instead). */
export async function friendsTapCode(lab: Lab, { word }: { word: string }): Promise<{ focused: boolean }> {
  await friendsOpenTab(lab);
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  if (!field) throw new Error('lab: friends: no friend code field to tap');
  // (tapped as the tab opened, the field had no box drawn yet and the finger fell on the screen's middle)
  await lab.step(KIT_LAYOUT_FRAMES);
  await lab.tap(middleOf(field));
  const focused = document.activeElement === field;
  // (a tap that left it unfocused is said by the Node side; the field clicked into instead, so the rest goes on)
  if (!focused) await click(lab, field, 'friend code field');
  const watched: PhoneTyping = { field, focusLost: 0, composing: false };
  field.addEventListener('focusout', () => { watched.focusLost++; });
  field.addEventListener('compositionstart', () => { watched.composing = true; });
  field.addEventListener('compositionend', () => { watched.composing = false; });
  phoneTyping = watched;
  await lab.compose(word);
  return { focused };
}

/** What befell the field a phone's keyboard types in since it was tapped: whether it's still the field (not one
 *  written afresh in its place), still focused, its word still being made, the times it lost the focus, and what
 *  the dialog's field holds now. */
export function friendsPhoneTyping(): { same: boolean; focused: boolean; composing: boolean; focusLost: number;
  value: string; caret: number | null } {
  if (!phoneTyping) throw new Error('lab: friends: no field tapped to type in');
  const now = inDialog<HTMLInputElement>('#coop-friend-code');
  return {
    same: now === phoneTyping.field, focused: Boolean(now) && document.activeElement === now,
    composing: phoneTyping.composing, focusLost: phoneTyping.focusLost, value: now?.value ?? '',
    caret: now?.selectionStart ?? null,
  };
}

/** The word a phone's keyboard was making committed as `word`, then `rest` put in after it, as its keyboard does. */
export async function friendsPhoneCommit(lab: Lab, { word, rest }: { word: string; rest: string }): Promise<void> {
  await lab.type(word);
  // (the DevTools protocol's commit leaves the caret at the word's start, a field never written afresh too: a
  // phone's keyboard leaves it after the word, so it's put there, as the next letters follow it)
  caretToEnd();
  await lab.type(rest);
  // (the rest typed leaves it at the field's start too, where a phone leaves it after the letters)
  caretToEnd();
}

/** The friend code's field's caret put at its end, where it's focused. */
function caretToEnd(): void {
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  if (field && document.activeElement === field) field.setSelectionRange(field.value.length, field.value.length);
}

/** `text` put in the friend code's field whole, as its input (the canary's run going on: the phone's keyboard's word
 *  cut off as its field was rewritten leaves the browser's composing astray, and keys typed after it went amiss). */
export async function friendsPutCode(lab: Lab, { text: code }: { text: string }): Promise<void> {
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  if (!field) throw new Error('lab: friends: no friend code field to put the code in');
  // (the word left astray ended first: committed as the field let go of the focus, it changed the code sent)
  await lab.compose('');
  field.value = code;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

/** the canary's plant: the field typed in rewritten with the dialog, as it was before (`TYPING_KEPT`) */
export function friendsPlantRewritten(on: boolean): void {
  TYPING_KEPT.on = !on;
}

/** frames for what the kit draws to be laid out where it's drawn before a finger taps it (as `clickOn`'s) */
const KIT_LAYOUT_FRAMES = 3;

/** Send request tapped by a finger. */
export async function friendsTapSend(lab: Lab): Promise<void> {
  const button = inDialog<HTMLElement>('.coop-friend-add button');
  if (!button) throw new Error('lab: friends: no Send request to tap');
  // (laid out where the engine draws it first, as `clickOn` waits for it: the dialog written afresh as the code was
  // put in was drawn a frame later, and the finger found nothing there)
  await lab.step(KIT_LAYOUT_FRAMES);
  await lab.tap(middleOf(button));
}

/** A room's friends in the hero's column, as the engine draws them. */
export interface RoomFriends {
  /** whether the list stands in the column, drawn (at least 10 px each way) */
  shown: boolean;
  /** the list's drawn height (css px), which must not change as its rows do */
  height: number;
  /** what it says where it lists none ('' where it lists friends) */
  none: string;
}

/** The room's friends as the engine draws them, once laid out. */
export async function friendsRoomList(lab: Lab): Promise<RoomFriends> {
  await lab.step(KIT_LAYOUT_FRAMES);
  const list = drawnBox(inDialog('.coop-in-room .coop-hero .coop-room-friends .coop-friends-sections'));
  return {
    shown: list !== undefined && list.width >= 10 && list.height >= 10,
    height: Math.round(list?.height ?? 0),
    none: text(inDialog('.coop-room-friends-none')),
  };
}

/** the canary's room friends taken out, and how to put them back */
let noRoomFriends: (() => void) | null = null;

/** The canary's fault: no friends in the room's column (as main had none: from play, "No way to access
 *  friends/invite them when in party right?"); `on` false puts them back. */
export function friendsPlantNoRoomFriends(_lab: Lab, { on }: { on: boolean }): void {
  noRoomFriends?.();
  noRoomFriends = null;
  if (!on) return;
  const undo = plantInCoop([{ at: '.coop-room-friends', box: { display: 'none' } }]);
  if (undo) {
    noRoomFriends = undo;
    return;
  }
  const style = document.createElement('style');
  style.textContent = '#coop .coop-room-friends { display: none !important; }';
  document.head.append(style);
  noRoomFriends = () => style.remove();
}

/** Somewhere else in the tab clicked (the label of the player's own code), the field let go as a click away does. */
export async function friendsClickAside(lab: Lab): Promise<void> {
  await click(lab, inDialog('.coop-friend-me > span'), 'the own code\'s label');
}

/** The friend code's field now, and what the game heard of what was typed in it. */
export function friendsTyping(): FriendTyping {
  const field = inDialog<HTMLInputElement>('#coop-friend-code');
  const opened = villageShown().filter((what) => !shownBefore.includes(what));
  return {
    value: field?.value ?? '', focused: Boolean(field) && document.activeElement === field,
    keysHeard: [...new Set([...input.down, ...input.pressed])], opened,
  };
}

/** the canary's plant: the friend code's field emptied each time the dialog writes it afresh, as it was written */
let typedLost: MutationObserver | null = null;

/** The canary's fault: the friend code's field written empty by every render, what's typed lost (as before the fix). */
export function friendsPlantTypedLost(): void {
  typedLost = new MutationObserver(() => {
    const field = inDialog<HTMLInputElement>('#coop-friend-code');
    if (!field || field.dataset.labSeen) return;
    field.dataset.labSeen = '1';
    field.value = '';
  });
  typedLost.observe(document.getElementById('coop')!, { childList: true, subtree: true });
}

/** The canary's fault taken out again, so the run goes on to send the request. */
export function friendsUnplantTypedLost(): void {
  typedLost?.disconnect();
  typedLost = null;
}

/** The button `act` on `name`'s row pressed (Accept, Join, Invite...). */
export async function friendsAct(lab: Lab, { name, act }: { name: string; act: string }): Promise<void> {
  const rows = [...document.querySelectorAll<HTMLElement>('#coop .coop-friend')];
  const row = rows.find(r => text(r.querySelector('.coop-friend-who b')) === name);
  await click(
    lab,
    row?.querySelector<HTMLElement>(`.coop-friend-act[data-act="${act}"]`) ?? null,
    `${act} on ${name}'s row`
  );
}

/** The text drawn over other text in a room's cards, the friends' rows and the invite's banner, as `where` says. */
export function friendsTextOver(_lab: Lab, { where }: { where: string }): string[] {
  return ['#coop .coop-card', '#coop .coop-friend', '#invite-toast:not(.hidden):not(.held)']
    .flatMap((selector) => textOverOtherText(selector, where));
}

/** The canary's fault: a room's cards laid out as before Victor's review of #700, each card's name and class let run
 *  on past their column over the stats beside them, as a narrow card showed them. */
export function friendsPlantOverlap(): void {
  // (drawn by the engine: the stats laid back over the name's column, as the page's narrow grid ran the name on)
  if (plantInCoop([{ at: '.coop-list > .coop-card .coop-card-stats', box: { margin: [0, 0, 0, -260] } }])) return;
  const style = document.createElement('style');
  // (the name's column held to 12 px, as a narrow card squeezed it, and its text let run on past it)
  style.textContent =
    '#coop .coop-list > .coop-card { grid-template-columns: 36px 12px auto minmax(48px, auto) !important; } ' +
    '#coop .coop-card-who b, #coop .coop-card-who small { overflow: visible !important; }';
  document.head.append(style);
}

/** Where the Friends tab's parts stand (css px): what moves as a note, a count or a button comes would show here. */
export interface FriendsLayout {
  /** the top of the player's own code's line, under the add box and its note */
  meTop: number;
  /** each tab's left edge */
  tabs: number[];
}

/** Where the Friends tab's parts stand now. */
export function friendsLayout(): FriendsLayout {
  const me = drawnBox(inDialog('.coop-friend-me'))?.top ?? -1;
  const tabs = [...document.querySelectorAll<HTMLElement>('#coop .coop-tab')]
    .map((tab) => Math.round(boxOf(tab).left * 10) / 10);
  return { meTop: Math.round(me * 10) / 10, tabs };
}

/** The columns the Friends tab's rows and a room's cards don't share, said as problems: every row's first, middle and
 *  second buttons' slots at one left edge across all the tab's lists and the invites'
 * box, and every card's stats and mark at one edge. */
export function friendsColumns(_lab: Lab, { where }: { where: string }): string[] {
  const edgesOf = (selector: string, side: 'left' | 'right'): number[] =>
    [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => boxOf(element)[side]);
  const apart = (edges: number[]): number => (edges.length ? Math.max(...edges) - Math.min(...edges) : 0);
  const columns: [string, string, 'left' | 'right'][] = [
    ['the friends\' first buttons', '#coop .coop-friends-sections .coop-act-slot.first', 'left'],
    ['the friends\' Invite buttons', '#coop .coop-friends-sections .coop-act-slot.mid', 'left'],
    ['the friends\' second buttons', '#coop .coop-friends-sections .coop-act-slot.second', 'left'],
    ['the cards\' stats', '#coop .coop-card:not(.empty) .coop-card-stats', 'left'],
    ['the cards\' marks', '#coop .coop-card .coop-card-mark', 'right'],
  ];
  return columns.flatMap(([name, selector, side]) => {
    const off = apart(edgesOf(selector, side));
    return off > 1 ? [`${where}: ${name} aren't in one column (${off.toFixed(1)} px apart)`] : [];
  });
}

/** The canary's fault for the columns and the shifts: the rows' button slots sized by what they hold, and the note's
 *  and the badge's room let go while they're empty, as they were before Victor's rule. */
export function friendsPlantShifts(): void {
  const drawn = plantInCoop([
    { at: '.coop-act-slot.first, .coop-act-slot.mid, .coop-act-slot.second', box: { width: 'auto', minWidth: 0 } },
    { at: '.coop-friend-note.blank, .coop-badge.blank', box: { display: 'none' } },
  ]);
  if (drawn) return;
  const style = document.createElement('style');
  style.textContent = '#coop .coop-act-slot { width: auto !important; min-width: 0 !important; } '
    + '#coop .coop-friend-note.blank, #coop .coop-badge.blank { display: none !important; }';
  document.head.append(style);
}

/** Play together put away, as a player walks off into the village. */
export function friendsClose(): void {
  if (coopOpen()) openCoop(false);
}

/** The invite's toast accepted by its key, Y, as a player presses it (the toast hears it at the next frame). */
export async function friendsToastJoin(lab: Lab): Promise<void> {
  if (!inviteShown().shown) throw new Error('lab: friends: no invite shown to accept');
  await lab.press('KeyY');
}

/** The room left by the session's own call, not Leave room's click: a room opened from the toast with the dialog
 *  shut, then opened for its Leave room, shut the dialog at the click and stayed open (what's checked here is the
 *  toast's invite; leaving by the button is `hiddenRoom`'s, and `lab rooms`'). */
export function friendsLeaveRoom(): void {
  leaveRoom();
}

/** A friend come online's toast answered by Invite's key, Y, as a player presses it. */
export async function friendsToastInvite(lab: Lab): Promise<void> {
  const toast = inviteShown();
  if (!toast.shown || toast.kind !== 'online') throw new Error('lab: friends: no friend come online shown to invite');
  await lab.press('KeyY');
}

/** The Friends tab's Appear offline ticked (`on`) or not, as a player clicks it. */
export async function friendsAppearOffline(lab: Lab, { on }: { on: boolean }): Promise<void> {
  const box = inDialog<HTMLInputElement>('#coop-offline');
  if (!box) throw new Error('lab: friends: no Appear offline on the Friends tab');
  if (box.checked !== on) await click(lab, box, 'Appear offline');
  await refreshFriends(true);
}

/** The canary's fault: the friends told of as come online forgotten, so one who flickers is told of again. */
export function friendsForgetOnline(): void {
  forgetToldOnline();
}

/** this page's own build, kept while it plays an older one */
const ownBuild = { ...BUILD_SAID };

/** This page said to be of an older version than the others (`on`), or itself again; told to the service at once. */
export async function friendsSaysOlder(_lab: Lab, { on }: { on: boolean }): Promise<void> {
  Object.assign(BUILD_SAID, on ? { v: (ownBuild.v + 1) % 1_000_000, at: ownBuild.at - 1 } : ownBuild);
  await refreshFriends(true);
}

/** What the room's friends say went wrong ('' nothing). */
export function friendsRoomWhy(): string {
  return text(document.querySelector('#coop .coop-room-friends-why'));
}

/** The create page's "Friends can see and join it" set, as a player ticks it. */
export async function friendsRoomTick(lab: Lab, { on }: { on: boolean }): Promise<void> {
  if (!coopOpen()) openCoop(true);
  const tab = inDialog<HTMLElement>('.coop-tab[data-pane="create"]');
  if (tab && !tab.classList.contains('on')) await click(lab, tab, 'Create room tab');
  const box = inDialog<HTMLInputElement>('#coop-room-friends');
  if (!box) throw new Error('lab: friends: no "Friends can see and join it" on the create page');
  if (box.checked !== on) await click(lab, box, 'the friends tick');
}

