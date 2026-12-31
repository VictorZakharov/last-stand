// `lab ui`'s states of a friend's invite (src/ui/screens/invite/: from Kenneth, a toast sliding down from the top when
// someone invites you to their party, Accept and Decline by a key or a tap, fading after a while, never over the
// run's HUD). Over the village and over a run, each by the mouse and by touch: the toast inside the window, slid in,
// naming who invites, its buttons on one line each and a finger's height on touch, its keys said with a mouse alone,
// and over none of what stands round it (in a run the wave's badge, the band of the foe's frame under the aim, two
// partners' frames, the minimap, the touch buttons). What it does is checked too: hidden while the pause menu is up
// and back after, N declining it (gone, no join), Y in a run saying the join waits for the run's end (a room kept to
// join then), and left alone, fading once its time is up. In the village it stands under the crest (the village's
// name, the room's badge shown under it): over the name it hid it while it showed. Its canary moves it up onto the
// wave's badge in a run, and onto the village's name in the village.
//
// A friend come online is the same toast in a smaller look (from Kenneth: "notification in game if a friend is
// online, and option to invite"), checked the same way, by its own words: Invite and Not now, N letting it go, Y in a
// solo run keeping the invite for the run's end, and left alone, fading after its 8 s.
import { G } from '../../../src/state';
import { showPause } from '../../../src/ui/menus';
import type { Friend, FriendInvite } from '../../../src/loot/cloudApi';
import {
  INVITE_MS, inviteHeldBy, inviteShown, inviteWaiting, joinWaiting, ONLINE_MS, putInviteAway, showInvite, showOnline,
} from '../../../src/ui/screens/invite/invite';
import { settleAnimations, TOUCH_FRAMES, type Found, type Planted } from './uiKit';
import { buttonRead } from './uiButtonRead';
import { uiScales } from '../../../src/ui/scale';
import { targetTop } from '../../../src/ui/targetFrame';
import { boxOf as drawnBoxOf, type Lab } from './lab';

/** what the toast may not lie over (each where it shows) */
const AROUND = ['#wavebadge', '#party', '#minimap-wrap', '#spectate', '#bottombar', '#buffs', '#btn-pause',
  '#btn-full', '#btn-view', '#btn-scores', '#touch-village', '#touch-skills', '#lobby-rail', '.menu-crest .logo',
  '#coop-bar'];
/** the room's badge as the village shows it in a room (`renderBar` in src/ui/coop.ts): the lab's page plays solo */
const BADGE = '<span class="cb-room">Room <b>LABRM</b></span><span class="cb-who">With Brannoch, Pell</span>';
/** the least height of its buttons on touch (css px): a finger's */
const FINGER_PX = 44;
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of every control) */
const TAP_AT = { x: 0.5, y: 0.62 };
/** frames for it to be laid out and slid in (its first frame places it, its second slides it) */
const SHOW_FRAMES = 3;
/** the partners whose frames stand in a run's top left (as `uiPerfParty.ts` lays them) */
const PARTNERS = ['Brannoch', 'Pell'];
/** an invite as the saves service hands one over, with a long name and a room in a run */
const INVITE: FriendInvite = {
  id: 'lab-friend', name: 'Aldwyn Thorncastle', cls: 'warrior', when: 1,
  room: {
    code: 'LABRM', name: 'Aldwyn\'s room', map: 'crypt', wave: 12, players: 3, size: 4, kind: 'private', friends: true,
    locked: false,
  },
};
/** a friend come online as the saves service hands one over, with a long name and in no room */
const FRIEND: Friend = {
  id: 'lab-friend-online', name: 'Aldwyn Thorncastle', cls: 'warrior', since: 1, online: true, busy: false, seen: 1,
  room: null,
};
/** What the toast shows in a state: a friend's invite, or a friend come online. */
export type ToastKind = 'invite' | 'online';
/** frames past its time it's given to have faded */
const FADE_FRAMES = 60;
/** the problem its canary must raise in the village */
export const VILLAGE_CANARY: Planted = {
  name: 'lies over .menu-crest .logo',
  what: 'the toast moved up onto the village name',
};
/** the problem its canary must raise in a run */
export const INVITE_CANARY: Planted = {
  name: 'lies over #wavebadge',
  what: "the toast moved up onto the wave's badge",
};

/** `selector`'s box where it shows, none where it doesn't: where the engine draws it for a page's element it draws in
 *  its place (the wave's badge since #973: its page's element, out of sight, was read and never met the toast). */
function boxOf(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) return null;
  const drawn = element.closest('.kit-mirror') !== null;
  if (!drawn && !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
  const box = drawnBoxOf(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const frameMs = (): number => window.__labClock.frame;

/** The toast shown, in touch mode where `touch` (a finger's tap on the world first); in a run with two partners'
 *  frames and the foe's frame under the aim shown, so it's judged against everything that stands at the top. */
export async function openInvite(lab: Lab, { touch, kind = 'invite' }: { touch: boolean; kind?: ToastKind }):
  Promise<void> {
  if (touch && !document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(TOUCH_FRAMES);
  }
  // (a mouse's state after a touch one: two moves of it, as touch mode ends on a move with movement in it)
  if (!touch && document.body.classList.contains('touch')) {
    await lab.mouseTo({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.mouseTo({ x: innerWidth * TAP_AT.x + 10, y: innerHeight * TAP_AT.y });
    if (document.body.classList.contains('touch')) throw new Error('lab: ui: invite: the mouse left touch mode on');
  }
  if (G.run) {
    const party = document.getElementById('party')!;
    for (const name of PARTNERS) {
      const frame = document.createElement('div');
      frame.className = 'pf lab-invite-party';
      frame.innerHTML = `<div class="pf-name">${
        name
      }</div><div class="pf-bar"><div class="pf-fill" style="width:70%"></div></div><div class="pf-state"></div>`;
      party.appendChild(frame);
    }
    // (the run's banner ended, as its 2.8 s would have: drawn by the engine since #973, its page's element is hidden by
    // a timer on the browser's own clock, which the lab's frames outrun, and the toast waited behind it unseen)
    document.getElementById('banner')?.classList.add('hidden');
  }
  const badge = document.getElementById('coop-bar');
  if (!G.run && badge?.classList.contains('hidden')) {
    badge.innerHTML = BADGE;
    badge.classList.add('lab-invite-badge');
    badge.classList.remove('hidden');
  }
  if (kind === 'online') showOnline(FRIEND);
  else showInvite(INVITE);
  await lab.step(SHOW_FRAMES);
  settleAnimations();
  // (a frame for the toast to be placed against the HUD as it settled: the run's minimap and party frames fade in by
  // the browser's clock, which the lab's frames outrun, so they were unseen as it was placed, and it lay over them)
  await lab.step(1);
}

/** The toast put away, and the run's frames taken off. */
export function closeInvite(): void {
  putInviteAway();
  for (const frame of document.querySelectorAll('.lab-invite-party')) frame.remove();
  const badge = document.querySelector('#coop-bar.lab-invite-badge');
  badge?.classList.add('hidden');
  badge?.classList.remove('lab-invite-badge');
  const toast = document.getElementById('invite-toast');
  toast?.style.removeProperty('top');
}

/** The toast as it shows: its box, its buttons and what's round it, as `state`'s. */
function toastFound(state: string): Found {
  const box = boxOf('#invite-toast .it-box');
  const seen = inviteShown();
  if (!box || !seen.shown) {
    const held = inviteHeldBy();
    return { lines: [], problems: [`${state}: the toast isn't shown${held ? `, held unseen behind ${held}` : ''}`] };
  }
  const touch = document.body.classList.contains('touch');
  const lines = [`  the toast: "${seen.text}", ${box.width.toFixed(0)}x${box.height.toFixed(0)} px from `
    + `${box.left.toFixed(0)}, ${box.top.toFixed(0)}`];
  const problems: string[] = [];
  if (!seen.text.includes(INVITE.name)) problems.push(`${state}: the toast doesn't name the friend`);
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the toast reaches past the window`);
  }
  for (const button of document.querySelectorAll<HTMLElement>('#invite-toast .it-buttons .btn')) {
    const label = button.textContent?.trim() ?? '';
    // (as the engine draws it: the page's copy is out of sight, `inviteSheet.ts`)
    const { lines: count, box: drawn } = buttonRead(button);
    const height = drawn.height;
    const key = boxOf(`#invite-toast .${button.classList.contains('it-accept') ? 'it-accept' : 'it-decline'} .k`);
    lines.push(
      `  ${label}: ${count} line${count === 1 ? '' : 's'}, ${height.toFixed(1)} px tall, key ` +
      `${key ? 'shown' : 'hidden'}`
    );
    if (count > 1) problems.push(`${state}: the button "${label}" runs onto ${count} lines`);
    if (touch && height < FINGER_PX - 0.5)
      problems.push(`${state}: "${label}" is ${height.toFixed(1)} px tall (${FINGER_PX} at least)`);
    if (!touch && !key) problems.push(`${state}: "${label}" says no key with a mouse`);
    if (touch && key) problems.push(`${state}: "${label}" shows a key on touch`);
  }
  for (const selector of AROUND) {
    const other = boxOf(selector);
    if (other && overlap(box, other)) problems.push(`${state}: the toast lies over ${selector}`);
  }
  if (G.run && overlap(box, targetBand())) problems.push(`${state}: the toast lies over the foe's frame's band`);
  return { lines, problems };
}

/** a boss's frame under the aim as the engine draws it (px of the HUD's reference layout): as wide as its 520 px bar,
 *  as tall as a foe's 41 (`lab ui --states target`: 52 css px at 1920x1080) and a boss's larger name and bar */
const BOSS_FRAME = { width: 520, height: 56 };

/** Where a boss's frame under the aim stands in a run (css px), aimed at or not: the toast keeps clear of it, so it
 *  never moves as a foe is aimed at. (The frame is the engine's, `src/ui/targetFrame.ts`: the page's `#target` this
 *  checked against is gone with its move, and the toast's place kept no band for it then.) */
function targetBand(): DOMRect {
  const hud = uiScales.hud;
  const width = BOSS_FRAME.width * hud;
  return new DOMRect(innerWidth / 2 - width / 2, targetTop() * hud, width, BOSS_FRAME.height * hud);
}

/** The words on the toast's buttons, keys left out, as "Accept, Decline". */
function buttonWords(): string {
  const buttons = [...document.querySelectorAll<HTMLElement>('#invite-toast .it-buttons .btn')];
  return buttons.map((button) => [...button.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? '').join('').trim()).join(', ');
}

/** The toast hidden under the pause menu and back after it (its time stood still meanwhile). */
async function waitsUnderPause(lab: Lab, state: string): Promise<Found> {
  showPause(true);
  await lab.step(SHOW_FRAMES);
  const under = inviteShown().shown;
  showPause(false);
  await lab.step(SHOW_FRAMES);
  const back = inviteShown().shown;
  const lines = [`  under the pause menu: ${under ? 'shown' : 'hidden'}; after it: ${back ? 'shown' : 'gone'}`];
  const problems: string[] = [];
  if (under) problems.push(`${state}: the toast showed over the pause menu`);
  if (!back) problems.push(`${state}: the toast didn't come back after the pause menu`);
  return { lines, problems };
}

/** A key pressed on the toast (`KeyY` or `KeyN`), heard at the next frame. */
async function pressed(lab: Lab, code: string): Promise<void> {
  await lab.press(code);
  await lab.step(SHOW_FRAMES);
}

/** How far the time's line has filled, its drawn width over its track's (0 to 1). */
function lineFilled(): number {
  const track = boxOf('#invite-toast .it-time');
  const fill = boxOf('#invite-toast .it-time i');
  return track ? (fill?.width ?? 0) / track.width : 0;
}

/** The toast checked as `state`'s; with the canary, again moved up to the screen's top: onto the wave's badge in a run,
 *  the village's name in the village. Then what it
 *  does: `act` 'decline' (N in the village), 'accept' (Y in a run: the join kept for the run's end) or 'fade' (left
 *  alone past its time). */
export async function inviteChecked(lab: Lab, state: string, canary: boolean, act: 'decline' | 'accept' | 'fade',
  kind: ToastKind = 'invite'): Promise<Found> {
  const found = toastFound(state);
  const words = buttonWords();
  const meant = kind === 'online' ? 'Invite, Not now' : 'Accept, Decline';
  const shows = inviteShown().kind;
  const said = shows === 'online' ? 'a friend come online' : 'an invite';
  found.lines.push(`  says it's ${said}, its buttons ${words}`);
  if (shows !== kind) found.problems.push(`${state}: the toast shows ${shows || 'nothing'}, not ${kind}`);
  if (words !== meant) found.problems.push(`${state}: its buttons say ${words}, not ${meant}`);
  if (canary) {
    const toast = document.getElementById('invite-toast')!;
    const top = toast.style.top;
    // (the engine draws it a frame or more after its page's top is written: read at once, the drawn toast still
    // stood in its place)
    toast.style.top = '0px';
    await lab.step(SHOW_FRAMES);
    found.problems.push(...toastFound(state).problems);
    toast.style.top = top;
    await lab.step(SHOW_FRAMES);
  }
  const paused = await waitsUnderPause(lab, state);
  found.lines.push(...paused.lines);
  found.problems.push(...paused.problems);
  if (act === 'decline') {
    await pressed(lab, 'KeyN');
    const after = inviteShown();
    found.lines.push(`  N: ${after.shown ? 'still shown' : 'declined'}, a join ${joinWaiting() ? 'kept' : 'none'}`);
    if (after.shown) found.problems.push(`${state}: N didn't decline the invite`);
    if (joinWaiting()) found.problems.push(`${state}: N kept a join`);
  } else if (act === 'accept' && kind === 'online') {
    await pressed(lab, 'KeyY');
    const after = inviteShown();
    const kept = inviteWaiting() === FRIEND.id;
    found.lines.push(`  Y in a run: "${after.text}", the invite ${kept ? 'kept for the run\'s end' : 'not kept'}`);
    if (!after.afterRun) found.problems.push(`${state}: Y in a run didn't say the invite waits for the run's end`);
    if (!kept) found.problems.push(`${state}: Y in a run kept no invite for its end`);
    if (G.mode !== 'run') found.problems.push(`${state}: Y in a run left the run`);
  } else if (act === 'accept') {
    await pressed(lab, 'KeyY');
    const after = inviteShown();
    found.lines.push(
      `  Y in a run: "${after.text}", the join ` +
      `${joinWaiting() === INVITE.room.code ? "kept for the run's end" : 'not kept'}`
    );
    if (!after.afterRun) found.problems.push(`${state}: Y in a run didn't say the join waits for the run's end`);
    if (joinWaiting() !== INVITE.room.code) found.problems.push(`${state}: Y in a run kept no join for its end`);
    if (G.mode !== 'run') found.problems.push(`${state}: Y in a run left the run`);
  } else {
    // (its time counted from its first frame shown: what's been stepped since is within the margin)
    const lasts = kind === 'online' ? ONLINE_MS : INVITE_MS;
    const frames = Math.ceil(lasts / frameMs());
    const start = lineFilled();
    await lab.step(Math.floor(frames / 2));
    const half = lineFilled();
    found.lines.push(`  its time's line: ${(start * 100).toFixed(0)}% filled as it shows, `
      + `${(half * 100).toFixed(0)}% half way through its time`);
    if (half - start < 0.35) found.problems.push(`${state}: the time's line doesn't fill as the time runs`);
    await lab.step(frames - Math.floor(frames / 2) - FADE_FRAMES);
    const before = inviteShown().shown;
    await lab.step(FADE_FRAMES * 2);
    const after = inviteShown().shown;
    found.lines.push(`  left alone: ${before ? 'shown' : 'gone'} just before its ${lasts / 1000} s, `
      + `${after ? 'still shown' : 'faded'} after`);
    if (!before) found.problems.push(`${state}: the toast went before its time`);
    if (after) found.problems.push(`${state}: the toast stayed past its time`);
  }
  return found;
}
