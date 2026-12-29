// Cloud saves on this device (#504; the service is server/saves): who is signed in, whether slot 1 is the cloud
// save here, and the sync. The cloud save is slot 1 (#382): its heroes go up as parts, a hero each (`hero.<class>`:
// his entries, `slotData.ts`) and what they share (`shared`: the class last played, the co-op name tag and colour,
// the volumes, the portraits). Each part's last synced copy is kept here (`base`), so a change on either side is
// told by its content, never by a flag only this build sets (an older build, cached, writes slot 1 too):
//   changed here only -> uploaded over the version it came from;
//   changed in the cloud only -> downloaded (in the lobby: a run's hero is never swapped under the player);
//   changed on both -> a hero's is the player's choice (`conflicts`), never merged, never picked; `shared` takes
//   the cloud's (settings, not progress), but for what's been seen, joined with this device's (`SEEN_LISTS`).
//   Changed on both by bytes is weighed by progress first (cloudSettle.ts):
//   a save's stamps and his gear shared out again between his stores are no change, so a side moved by those
//   alone never asks.
// Offline, slot 1 plays as a local save and syncs once the server answers again. A change still waiting to go up as
// the page hides or closes is sent then, packed ahead (`packChanged`, `sendOnLeave`): it waited `SETTLE_MS`, and a
// page closed meanwhile never sent it (from play, Kenneth's: "opened on PC at home, then closed. After on same account
// opened on laptop, none was saved").
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { BETA_FEATURES, betaEntry, betaToldEntry } from '../core/betaFeatures';
import { readCookie, writeCookie } from '../core/cookies';
import * as api from './cloudApi';
import {
  CLASS_ENTRY, NOT_STORED, SEEN_LISTS, writeSeen, readHero, writeHero, heroIn, heroUnstored, readSlot,
  rearrangeSlots, slotEmpty, type Entries,
} from './slotData';
import { SAVE_SLOTS, saveSlot, setSaveSlot } from './saveSlots';
import { openGoogleWindow, type GoogleReply } from './googleWindow';
import { nextWriteAt, recentWrites } from './cloudPace';
import { settleBoth } from './cloudSettle';
import { hash } from './profileSum';
import type { Profile } from '../types';

const KEY = 'last-stand.cloud.v1';
const HERO = 'hero.';
const SHARED = 'shared';
/** what `shared` carries: the device's own settings worth having everywhere (not quality: a phone's isn't a PC's).
 *  `none`: no entry is a choice of the player's (no colour, no portrait), and comes down as one */
const SHARED_ENTRIES: { name: string; cookie: boolean; none?: boolean }[] = [
  { name: CLASS_ENTRY, cookie: true },
  { name: 'last-stand.name.v1', cookie: false },
  { name: 'last-stand.colour.v1', cookie: false, none: true },
  { name: 'last-stand-volume', cookie: true },
  // (tried on one device, there on every one: from the owner, "it will be saved for their account")
  // (and told of once, not once a device)
  ...BETA_FEATURES.flatMap((feature) => [betaEntry(feature), betaToldEntry(feature)])
    .map((name) => ({ name, cookie: false })),
  ...CLASS_IDS.map((id) => ({ name: `last-stand.portrait.${id}.v1`, cookie: false, none: true })),
  // (slot 1's lists of what it has seen once, joined with the cloud's copy as they come down, never taken over by it:
  // a scene seen on any device is seen on every one, slotData.ts `SEEN_LISTS`)
  ...SEEN_LISTS.map((name) => ({ name, cookie: false })),
];
/** what a choice between two copies says where this browser can't store it */
const NO_ROOM = `${NOT_STORED} Free some of its storage, then choose again.`;
/** what it says where another device wrote the cloud's copy again before the choice went up */
const MOVED_ON = 'The cloud\'s copy changed again on another device: look at both once more.';
/** a sync after a save waits this long for more (a bank saves several times) */
const SETTLE_MS = 3_000;
/** the most sends of a part kept with no answer (one a sync, one as the page leaves: the service took the first alone) */
const SENT_MOST = 4;
/** a quiet check this often while the page is in view and signed in */
const CHECK_MS = 60_000;
/** a write the service refused as too many (429) is tried again this long after (its shortest window) */
const REFUSED_RETRY_MS = 60_000;

interface Kept {
  token: string;
  accountId: string;
  /** slot 1 is the cloud save on this device (chosen at the first sign-in) */
  linked: boolean;
  /** each part as last synced: its version and content */
  base: Record<string, { version: number; value: Entries }>;
  /** what this device sent of each part since it and the cloud last agreed, by content (`hash`): the answer may never
   *  have come, and the cloud's copy is then this device's own (`noteSent`) */
  sent?: Record<string, string[]>;
  lastSync: number;
  /** when this device signed in by a sign-in code: a preview may add its passkey only just after */
  byCodeAt?: number;
  /** Google is linked to the account, as the service last said */
  google?: boolean;
  passkey?: boolean;
  session?: api.CloudAccount['session'];
  /** when this device wrote a part, as the service counts writes against its limits (cloudPace.ts) */
  writes?: number[];
  /** the copies choices left in slots 2 and 3, by slot and class, each as it was left (`hash`): one played since is
   *  the player's own (`onlyCopies`) */
  copies?: Record<string, string>;
  /** the player has been told his passkey is the account's only way in (`backupDue`) */
  backupTold?: boolean;
}

/** One hero changed both here and in the cloud since they last agreed: the player keeps one. */
export interface Conflict {
  classId: string;
  here: Entries;
  cloud: Entries;
  /** the copy both came from (to say how far each moved on) */
  base: Entries;
  cloudVersion: number;
  cloudDevice: string;
  cloudUpdated: number;
}

export type Status = 'signedOut' | 'unlinked' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudHooks {
  /** slot 1 was changed under the game (a download): the hero in play is built again if it's slot 1's. `classes`: the
   *  heroes whose copy came down (the hero in play among them: his copy in memory is the old one, #556) */
  reloaded(classes: string[]): void;
  /** whether a download may be applied now (the lobby, not a run) */
  canApply(): boolean;
  /** heroes changed on both sides: the player chooses (the save slots screen asks) */
  conflicted(conflicts: Conflict[]): void;
  /** anything shown changed (status, account) */
  changed(): void;
  /** resolves once the game has loaded: no sync before it (a download in its loading came down under a hero the game
   *  couldn't build again till its warm-up was over, and his old copy was saved over it meanwhile, #556) */
  loaded: Promise<void>;
}

let kept: Kept | null = load();
let hooks: CloudHooks | null = null;
let status: Status = kept ? (kept.linked ? 'synced' : 'unlinked') : 'signedOut';
let message = '';
let timer = 0;
let running: Promise<void> | null = null;
let again = false;
let pending: Conflict[] = [];
/** A part changed here since it last synced, packed to go up as the page leaves (`sendOnLeave`): its content's canon
 *  and the version it builds on, both as they stood when it was packed. */
interface Packed { name: string; value: Entries; canon: string; base: number; body: ArrayBuffer }
/** the parts `packChanged` last packed, and its count (a pack begun before another is dropped) */
let packed: Packed[] = [];
let packs = 0;
/** resolves once the game has started the cloud's side and loaded (`initCloud`, `CloudHooks.loaded`): a sync asked
 *  for before (a save in the loading touches it) waits for it */
let resolveReady: () => void = () => {};
const ready = new Promise<void>((resolve) => { resolveReady = resolve; });

function load(): Kept | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
    if (value?.token) { api.setToken(value.token); return value; }
  } catch { /* none, or corrupt: signed out */ }
  return null;
}

function keep(): void {
  try {
    if (kept) localStorage.setItem(KEY, JSON.stringify(kept));
    else localStorage.removeItem(KEY);
  } catch { /* storage full: signed in for this visit alone */ }
}

const setStatus = (s: Status, text = ''): void => { status = s; message = text; hooks?.changed(); };

export const cloudStatus = (): { status: Status; message: string; accountId: string; lastSync: number } =>
  ({ status, message, accountId: kept?.accountId ?? '', lastSync: kept?.lastSync ?? 0 });
export const signedIn = (): boolean => kept !== null;
export const linked = (): boolean => !!kept?.linked;
export const cloudIdentity = (): Pick<Kept, 'google' | 'passkey' | 'session'> =>
  ({ google: kept?.google, passkey: kept?.passkey, session: kept?.session });
export const pendingConflicts = (): Conflict[] => pending;

/** This device as the cloud names its writes: its system and browser. */
export function deviceName(): string {
  const ua = navigator.userAgent;
  const system = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const app = matchMedia('(display-mode: standalone)').matches ? ' (app)' : '';
  return `${system} · ${browser}${app}`;
}

// --- parts: slot 1's content as the cloud keeps it ---------------------------------------------------------
const canon = (value: Entries): string => JSON.stringify(Object.keys(value).sort().map((k) => [k, value[k]]));

function readShared(): Entries {
  const out: Entries = {};
  for (const { name, cookie } of SHARED_ENTRIES) {
    let value: string | null = null;
    try { value = cookie ? readCookie(name) : localStorage.getItem(name); } catch { /* unavailable */ }
    if (value !== null) out[name] = value;
  }
  return out;
}

/** A list of what's been seen, as stored ([] if it isn't one). */
function seenList(text: string | null): unknown[] {
  try {
    const list: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

/** The cloud's list of what's been seen joined with this device's: every id either holds, this device's first. */
function seenUnion(name: string, cloud: string): string {
  let here: string | null = null;
  try { here = localStorage.getItem(name); } catch { /* unavailable */ }
  return JSON.stringify([...new Set([...seenList(here), ...seenList(cloud)])]);
}

/** The settings come down written here over those last synced (`base`). Whether the browser took them all. */
function writeShared(entries: Entries, base: Entries): boolean {
  let taken = true;
  for (const { name, cookie, none } of SHARED_ENTRIES) {
    const cloud = entries[name] ?? null;
    // (what's been seen is kept from both sides: a list that differs from the cloud's goes up at the next sync)
    const value = cloud !== null && SEEN_LISTS.includes(name) ? seenUnion(name, cloud) : cloud;
    // a setting the cloud hasn't stays as this device has it, but for one cleared on another device since they last
    // agreed (kept here, it went up again as this device's change, and the player's None never held)
    if (value === null && !(none && base[name] !== undefined)) continue;
    try {
      if (value === null) localStorage.removeItem(name);
      else if (cookie) writeCookie(name, value);
      else if (SEEN_LISTS.includes(name)) writeSeen(name, 1, value);
      else localStorage.setItem(name, value);
    } catch { taken = false; /* unavailable, or full */ }
  }
  return taken;
}

/** Part `name` the same here and in the cloud, at `version`. */
function agreed(state: Kept, name: string, version: number, value: Entries): void {
  state.base[name] = { version, value };
  delete state.sent?.[name];
}

/** Part `name` about to go up as `content` (its canon), kept before it does: a link dropped after the service took it
 *  leaves the cloud a version on, and the player who played on was asked to choose between his hero and that same
 *  hero minutes younger, the copy "another device" played. */
function noteSent(state: Kept, name: string, content: string): void {
  const before = state.sent?.[name] ?? [];
  state.sent = { ...state.sent, [name]: [...before.slice(1 - SENT_MOST), hash(content)] };
  keep();
}

/** Whether the cloud's copy of a part is one this device sent, its answer unheard. */
const sentFromHere = (state: Kept, name: string, cloud: Entries): boolean =>
  Boolean(state.sent?.[name]?.includes(hash(canon(cloud))));

const partOf = (classId: string): string => HERO + classId;
const localPart = (name: string): Entries => (name === SHARED ? readShared() : readHero(name.slice(HERO.length), 1));

/** A part come down written here. Whether the browser took it: only then may it be called synced (`base`), or what
 *  this device holds still would go up over the cloud's as a change made here. */
function applyPart(name: string, value: Entries): boolean {
  if (name === SHARED) return writeShared(value, kept?.base[SHARED]?.value ?? {});
  return writeHero(name.slice(HERO.length), 1, value);
}

/** Whether a part here isn't what was played: its hero's save is refused still (unstored.ts), so it can neither go up
 *  nor be written over. */
const heldBack = (name: string): boolean => name !== SHARED && heroUnstored(name.slice(HERO.length), 1);

/** Slot 1's heroes but part `name`'s, as stored. */
function otherHeroes(name: string): Profile[] {
  return CLASS_IDS.filter((id) => partOf(id) !== name).flatMap((id) => {
    try {
      const other = JSON.parse(readHero(id, 1)[`last-stand.profile.${id}.v1`] ?? 'null') as Profile | null;
      return other ? [other] : [];
    } catch { return []; }
  });
}

const partNames = (): string[] => [...CLASS_IDS.map(partOf), SHARED];

// --- signing in and out ----------------------------------------------------------------------------------
function signedInAs(result: api.SignedIn): void {
  api.setToken(result.token);
  kept = { token: result.token, accountId: result.account.id, linked: false, base: {}, lastSync: 0,
    google: result.account.google, passkey: result.account.passkeys.length > 0, session: result.account.session };
  keep();
  setStatus('unlinked');
}

export async function signUpWithPasskey(): Promise<void> { signedInAs(await api.makePasskey()); }
export async function signInWithPasskey(): Promise<void> { signedInAs(await api.usePasskey()); }
export async function signInWithCode(code: string): Promise<void> {
  signedInAs(await api.signInWithCode(code));
  if (kept) { kept.byCodeAt = Date.now(); keep(); }
}

// --- Google (#503): the page goes to Google and comes home with a code in its address's fragment ----------------
/** How a return from Google went: signed in, Google linked, or why not (the service's reason). */
export type GoogleLanding = { kind: 'signedIn' } | { kind: 'linked' }
  | { kind: 'move'; offer: api.GoogleMoveOffer } | { kind: 'error'; reason: string };

/** Whether the service signs in with Google (its health says; asked once a visit). */
export const googleOn = async (): Promise<boolean> => (await api.serviceHealth()).google;
/** Whether Google is linked to the signed-in account. */
export const hasGoogle = (): boolean => Boolean(kept?.google);

/** Whether to tell the player his passkey is the only way into his account: once a sign-in, his cloud save chosen,
 *  Google there to be the second (its sign-in on). Lost with every device it's on, the passkey takes the cloud save
 *  with it, and nothing said so (#382). */
export async function backupDue(): Promise<boolean> {
  const state = kept;
  const alone = (): boolean => Boolean(state && kept === state && state.linked && state.passkey && !state.google && !state.backupTold);
  return alone() && await googleOn() && alone();
}
export function backupTold(): void {
  if (kept) { kept.backupTold = true; keep(); }
}

/** Keeps the game loaded while Google opens separately; a blocked window uses the existing redirect flow. */
export async function goToGoogle(purpose: 'signin' | 'link', signal: AbortSignal, redirect = false,
  opened?: (focus: () => void) => void): Promise<GoogleLanding | { kind: 'redirect' } | null> {
  const nonce = randomNonce();
  const state = kept;
  const popup = redirect ? null : openGoogleWindow(signal);
  if (popup) opened?.(popup.focus);
  try {
    const address = api.googleAddress(purpose, nonce, popup?.returnPath, signal);
    // A native close must release the waiting UI even if the address request has not answered yet.
    const started = popup ? await Promise.race([address, popup.result.then(() => null)]) : await address;
    if (!started) return null;
    const { url } = started;
    if (signal.aborted || kept !== state) return null;
    if (!popup) {
      // Refuse before navigating if the nonce cannot survive the redirect.
      sessionStorage.setItem(GOOGLE_NONCE, nonce);
      location.assign(url);
      return { kind: 'redirect' };
    }
    popup.navigate(url);
    const reply = await popup.result;
    if (!reply || signal.aborted || kept !== state) return null;
    return await finishGoogle(reply, nonce, () => !signal.aborted && kept === state, signal);
  } catch (error) {
    if (signal.aborted || kept !== state) return null;
    throw error;
  } finally {
    popup?.close();
  }
}

export async function unlinkGoogle(): Promise<void> {
  const state = kept;
  await api.unlinkGoogle();
  if (state && kept === state) { state.google = false; keep(); }
}
export async function moveGoogle(code: string): Promise<void> {
  const state = kept;
  const result = await api.moveGoogle(code);
  if (state && kept === state) { state.google = result.account.google; keep(); }
}

/** where this tab keeps the nonce its Google sign-in is bound to, until it comes home */
const GOOGLE_NONCE = 'last-stand.cloud.google-nonce';
const randomNonce = (): string => [...crypto.getRandomValues(new Uint8Array(24))]
  .map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** This tab's nonce, taken (good once). */
function takeNonce(): string {
  try {
    const nonce = sessionStorage.getItem(GOOGLE_NONCE) ?? '';
    sessionStorage.removeItem(GOOGLE_NONCE);
    return nonce;
  } catch {
    return '';
  }
}

/** The page's return from Google, if this load is one: the fragment the service sent it home with taken off the
 *  address (a reload or a shared link never repeats it), its code traded for a session. */
async function landFromGoogle(): Promise<GoogleLanding | null> {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const code = fragment.get('cloud-google');
  const error = fragment.get('cloud-google-error');
  if (!code && !error) return null;
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  const nonce = takeNonce();
  return finishGoogle({ code: code ?? undefined, error: error ?? undefined }, nonce);
}

/** The nonce and current session stay in the initiating game, including while the other window is open. */
async function finishGoogle(reply: GoogleReply, nonce: string, current = (): boolean => true, signal?: AbortSignal): Promise<GoogleLanding | null> {
  if (reply.error) return { kind: 'error', reason: reply.error };
  try {
    // (a code this tab never asked for, a link someone sent, has no nonce here: refused, as expired; a link is
    // finished with this device's own production session, which the service checks began it)
    const finished = await api.googleFinish(reply.code!, nonce, signal);
    if (!current()) return null;
    if ('token' in finished) {
      signedInAs(finished);
      return { kind: 'signedIn' };
    }
    if ('move' in finished) return { kind: 'move', offer: finished.move };
    if (kept) { kept.google = true; keep(); }
    return { kind: 'linked' };
  } catch (e) {
    if (!current()) return null;
    return { kind: 'error', reason: landingFailure(e) };
  }
}

/** Why a finish failed, as the screen names it: the service's reason (`taken`, `other`, `signed-out`, `too-many`),
 *  offline, or expired (an unknown or used code, another tab's). */
function landingFailure(e: unknown): string {
  if (!(e instanceof api.CloudError)) return 'expired';
  if (e.status === 0) return 'offline';
  return ['taken', 'other', 'signed-out', 'too-many'].includes(e.message) ? e.message : 'expired';
}

/** This load's return from Google, if it was one (traded as the game boots, shown once the lobby is). */
let landing: Promise<GoogleLanding | null> = Promise.resolve(null);
export const googleLanding = (): Promise<GoogleLanding | null> => landing;

/** Whether the server lets this session add a passkey off production: in its first 10 minutes, made by a code. */
export const passkeyWindow = (): boolean => Boolean(kept?.byCodeAt && Date.now() - kept.byCodeAt < 10 * 60_000);

/** the signed-in account's play id, asked once a visit (or again a while after it failed) */
let playId: { accountId: string; id: string | null; at: number; asking: Promise<string | null> | null } | null = null;
const PLAY_ID_RETRY_MS = 10 * 60_000;

/** The play id the stats count this account by (src/stats/AGENTS.md): null signed out, or while the service can't
 *  say (the browser's own id is counted meanwhile). */
export async function accountPlayId(): Promise<string | null> {
  if (!kept) return null;
  const accountId = kept.accountId;
  if (playId?.accountId === accountId) {
    if (playId.asking) return playId.asking;
    if (playId.id || Date.now() - playId.at < PLAY_ID_RETRY_MS) return playId.id;
  }
  const entry: NonNullable<typeof playId> = { accountId, id: null, at: Date.now(), asking: null };
  entry.asking = api.playId().then(({ id }) => (/^[A-Za-z0-9_-]{22}$/.test(id) ? id : null), () => null)
    .then((id) => { entry.id = id; entry.at = Date.now(); entry.asking = null; return id; });
  playId = entry;
  return entry.asking;
}

/** Signed out on this device: slot 1 stays here as a local save. */
export async function signOut(): Promise<void> {
  try { await api.signOut(); } catch { /* offline: the session expires on its own */ }
  forget();
}

function forget(): void {
  kept = null;
  pending = [];
  api.setToken('');
  keep();
  setStatus('signedOut');
}

/** The server's account (its passkeys, its sites' saves). */
export async function fetchAccount(): Promise<api.CloudAccount> {
  const state = kept;
  const account = await api.account();
  rememberAccount(state, account);
  return account;
}

function rememberAccount(state: Kept | null, account: api.CloudAccount): void {
  if (state && kept === state && account.id === state.accountId) {
    const before = JSON.stringify(cloudIdentity());
    state.google = account.google;
    state.passkey = account.passkeys.length > 0;
    state.session = account.session;
    keep();
    if (before !== JSON.stringify(cloudIdentity())) hooks?.changed();
  }
}
/** Refresh when Save Slots opens as well as at boot; offline keeps the last confirmed identity. */
export const refreshAccount = (): void => { if (kept) void fetchAccount().catch(() => { /* sync handles expiry */ }); };
export const makeLinkCode = (): Promise<{ code: string; until: number; previewsOnly?: boolean }> => api.linkCode();
export async function addPasskey(): Promise<void> {
  const state = kept;
  const result = await api.makePasskey();
  rememberAccount(state, result.account);
}

/** The account and every save of it, gone from the server: this device keeps its slots. */
export async function deleteAccount(): Promise<void> {
  await api.deleteAccount();
  forget();
}

/** This site's cloud save, gone from the server: slot 1 stays here, and the account too. */
export async function deleteCloudSave(): Promise<void> {
  await api.deleteSave();
  if (kept) { kept.linked = false; kept.base = {}; kept.sent = {}; keep(); }
  setStatus('unlinked');
}

/** Production's heroes copied into this preview's cloud save, then down into slot 1. */
export const makeCopyCode = (): Promise<{ code: string; until: number }> => api.copyCode();
export async function copyProduction(code: string): Promise<void> {
  const state = kept;
  if (!state?.linked) return;
  clearTimeout(timer);
  if (running) await running;
  await api.copyProduction(code);
  // Copy is an explicit replacement, so take every part from production rather than raising sync conflicts.
  const { parts } = await api.listParts();
  const base: Kept['base'] = {};
  const values: { name: string; value: Entries }[] = [];
  for (const name of partNames()) {
    const theirs = parts[name] ? await api.readPart(name) : null;
    const value = (theirs?.value ?? {}) as Entries;
    values.push({ name, value });
    if (theirs) base[name] = { version: theirs.version, value };
  }
  if (kept !== state) throw new Error('The preview account changed during the copy. Sign in again to sync it.');
  // (one this browser refused isn't synced: it comes down again at the next sync)
  const refused = values.filter(({ name, value }) => !applyPart(name, value)).map(({ name }) => name);
  for (const name of refused) {
    if (state.base[name]) base[name] = state.base[name];
    else delete base[name];
  }
  state.base = base;
  state.sent = {};
  state.lastSync = Date.now();
  keep();
  hooks?.reloaded([...CLASS_IDS]);
  if (refused.length) throw new Error(`${NOT_STORED} Free some of its storage, then sync again.`);
  setStatus('synced');
}

// --- the first sign-in on this device: which slot is the cloud save -------------------------------------------
/** Whether the cloud's copy of a hero's part holds him: deleted with his slot, his part stays, with nothing in it. */
async function heldInCloud(classId: string): Promise<boolean> {
  const { value } = await api.readPart(partOf(classId));
  return (value as Entries)[`last-stand.profile.${classId}.v1`] !== undefined;
}

/** What the first sign-in will do: the heroes the cloud's save holds (none: the player chooses a slot to go up) and
 *  the local slots' state. */
export async function linkPlan(): Promise<{ cloudHeroes: string[]; filled: number[] }> {
  const { parts } = await api.listParts();
  const listed = CLASS_IDS.filter((id) => parts[partOf(id)]);
  const held = await Promise.all(listed.map(heldInCloud));
  const cloudHeroes = listed.filter((_, i) => held[i]);
  return { cloudHeroes, filled: SAVE_SLOTS.filter((n) => !slotEmpty(n)) };
}

/** Where each local slot goes when the cloud's save comes down into slot 1: `order` for `rearrangeSlots` (filled
 *  slots keep their order after it; one is pushed out if all three are filled), and the one pushed out (0: none). */
export function downloadOrder(): { order: number[]; lost: number } {
  const filled = SAVE_SLOTS.filter((n) => !slotEmpty(n));
  const after = filled.slice(0, SAVE_SLOTS.length - 1);
  return { order: [0, ...after, ...Array(SAVE_SLOTS.length - 1 - after.length).fill(0)], lost: filled[SAVE_SLOTS.length - 1] ?? 0 };
}

/** Where each local slot goes when `chosen` becomes the cloud save: it to slot 1, the others after it in order. */
export const uploadOrder = (chosen: number): number[] => [chosen, ...SAVE_SLOTS.filter((n) => n !== chosen)];

/** Slot `chosen`'s heroes become the cloud save (moved to slot 1), the account having none. Slot 1 is played
 *  from then on (its hero built again by the caller, saves.ts `moveSlots`). */
export async function linkByUpload(chosen: number): Promise<void> {
  if (!kept) return;
  moveTo(uploadOrder(chosen));
  await syncNow();
}

/** The account's cloud save comes down into slot 1, the local slots shifted after it (`downloadOrder`), and slot 1
 *  is played from then on. */
export async function linkByDownload(): Promise<void> {
  if (!kept) return;
  moveTo(downloadOrder().order);
  await syncNow();
}

/** The slots rearranged and slot 1 the cloud save, played at once: the slot number changes with the slots, so a
 *  save of the hero in memory never lands on the slot his save just left. */
function moveTo(order: number[]): void {
  if (!kept) return;
  rearrangeSlots(order);
  setSaveSlot(1);
  kept.linked = true;
  kept.base = {};
  kept.sent = {};
  kept.copies = {};
  keep();
}

// --- the sync ---------------------------------------------------------------------------------------------
/** Syncs soon (slot 1, or a setting `shared` carries, was just written: more may follow), and no sooner than the
 *  service allows another write (`cloudPace.ts`), the parts it changed packed meanwhile, ready to go up if the page
 *  leaves first. */
export function cloudTouched(): void {
  if (!kept?.linked) return;
  syncAt(Date.now() + SETTLE_MS);
  void packChanged();
}

/** The next sync set for `at`, or for when the service allows another write if that's later. */
function syncAt(at: number): void {
  clearTimeout(timer);
  const allowed = nextWriteAt(kept?.writes ?? [], Date.now());
  timer = window.setTimeout(() => void syncNow(), Math.max(at, allowed) - Date.now());
}

/** A write of this device's counted (as the service counts it, refused or not), and the count kept. */
function noteWrite(state: Kept): void {
  const now = Date.now();
  state.writes = [...recentWrites(state.writes ?? [], now), now];
}

/** Whether the service allows `count` more writes now. */
const writeAllowed = (state: Kept, count = 1): boolean => nextWriteAt(state.writes ?? [], Date.now(), count) <= Date.now();

/** Each part changed here since it last synced, packed (`packed`): a page closing can't wait for a pack. */
async function packChanged(): Promise<void> {
  const state = kept;
  const count = ++packs;
  if (!state?.linked) return;
  const out: Packed[] = [];
  for (const name of partNames()) {
    const value = localPart(name);
    const base = state.base[name];
    const canonical = canon(value);
    if (canonical === canon(base?.value ?? {}) || (!Object.keys(value).length && !base)) continue;
    out.push({ name, value, canon: canonical, base: base?.version ?? 0, body: await api.packPart(value) });
  }
  if (count === packs && kept === state) packed = out;
}

/** The page hidden or closing: every part packed that still stands as it was packed, and hasn't gone up since, sent
 *  now (`writePartOnLeave`), each kept as synced if the page is still there to hear it went up. */
function sendOnLeave(): void {
  const state = kept;
  if (!state?.linked) return;
  const device = deviceName();
  for (const part of packed) {
    const base = state.base[part.name];
    if ((base?.version ?? 0) !== part.base || canon(localPart(part.name)) !== part.canon) continue;
    // (sent whatever the pace: the page may not be back to send it later)
    noteWrite(state);
    noteSent(state, part.name, part.canon);
    void api.writePartOnLeave(part.name, part.body, part.base, device).then((version) => {
      // (still as it went up, and nothing synced it meanwhile: it's the copy both sides hold)
      if (kept !== state || (state.base[part.name]?.version ?? 0) !== part.base) return;
      agreed(state, part.name, version, part.value);
      keep();
    }, () => { /* refused or cut off: the next sync finds it changed here, as before */ });
  }
  keep();
  packed = [];
}

/** A shop transaction and a sync must never race to advance the same base. */
export const cloudCredit = (hero: string) => kept?.linked && saveSlot() === 1 && kept.base[partOf(hero)]
  && !heldBack(partOf(hero))
  && !pending.length && status !== 'offline' && status !== 'error' && navigator.onLine ? api.bookOf(hero) : undefined;

export async function bankReceipt(hero: string, receipt: unknown): Promise<void> {
  const state = kept;
  if (!state?.linked || saveSlot() !== 1) return;
  while (running) await running;
  if (state !== kept || !state.linked) return;
  running = api.odo(hero, { action: 'bank', receipt }).then(() => noteWrite(state), () => {
    setStatus('error', 'Gear banked. Odo could not verify this run for credit.');
  }).finally(finished);
  await running;
}

export async function shopOrder(hero: string, order: api.Order, current: () => boolean): Promise<string | null> {
  const state = kept, name = partOf(hero);
  if (!state || !cloudCredit(hero)) return null;
  while (running) await running;
  if (state !== kept || !current()) return null;
  // A stock refresh or a recent bank may not have reached the service yet.
  if (canon(localPart(name)) !== canon(state.base[name]?.value ?? {})) await syncNow();
  const base = state.base[name];
  if (!base || state !== kept || running || !current() || !cloudCredit(hero)
    || canon(localPart(name)) !== canon(base.value) || !writeAllowed(state)) return null;
  let result: string | null = null;
  running = api.odo(hero, { ...order, version: base.version }).then(({ version, profile }) => {
    if (kept !== state || !state.linked || !profile || version !== base.version + 1
      || state.base[name] !== base || canon(localPart(name)) !== canon(base.value)) {
      again = true;
      return;
    }
    const value = { ...base.value, ['last-stand.profile.' + hero + '.v1']: profile };
    noteWrite(state);
    // (refused here: the order stands, and comes down with the next sync)
    if (!applyPart(name, value)) {
      again = true;
      return;
    }
    agreed(state, name, version, value);
    keep();
    if (current()) result = profile;
    else hooks?.reloaded([hero]);
  }).catch(() => { again = true; }).finally(finished);
  await running;
  return result;
}

/** whether a sync has been tried this visit, done or failed */
let tried = false;

/** Whether the account has had its say of this device's settings, as far as it will for now: none linked here, or a sync
 *  tried. */
export const accountHeard = (): boolean => !kept?.linked || tried;

function finished(): void {
  running = null;
  tried = true;
  if (again) { again = false; void syncNow(); }
}

/** Syncs now (one at a time: asked again meanwhile, it runs once more after). */
export function syncNow(): Promise<void> {
  if (running) { again = true; return running; }
  running = sync().finally(finished);
  return running;
}

async function sync(): Promise<void> {
  await ready;
  if (!kept?.linked) return;
  setStatus('syncing');
  try {
    const waiting = await syncParts(kept);
    // (the cloud save deleted from another device: `syncParts` said so, and slot 1 is a local save now)
    if (!kept?.linked) {
      keep();
      return;
    }
    kept.lastSync = Date.now();
    keep();
    if (waiting) setStatus('syncing', 'Your latest changes go up in a moment.');
    else setStatus('synced');
  } catch (e) {
    const error = e as api.CloudError;
    if (error.status === 401) {
      forget();
      setStatus('signedOut', 'Signed out: the session ended. Sign in again to sync.');
    } else if (error.status === 429) {
      // (paced under the service's limits, this is another device's writes or another tab's: tried again shortly)
      syncAt(Date.now() + REFUSED_RETRY_MS);
      setStatus('error', 'Too many changes at once: your latest are kept here and go up in a minute');
    } else if (error.status === 0) setStatus('offline', 'Offline: slot 1 plays as a local save and syncs when the server answers.');
    else setStatus('error', error.message);
  }
}

/** What a sync has done so far, part by part. */
interface Round {
  conflicts: Conflict[];
  /** the heroes whose copy came down, and whether any part did */
  heroes: string[];
  downloaded: boolean;
  /** a part changed here left for later: more writes than the service allows now */
  waited: boolean;
  /** the settings come down keep something of this device's, still to go up */
  joined: boolean;
  /** a part this browser wouldn't store */
  refused: boolean;
}

/** Whether a part's failure would be every part's: no answer, the session ended, too many writes, the service down.
 *  Any other is that part's own (past the service's cap, not readable). */
const stopsSync = (e: unknown): boolean => {
  const { status } = e as Partial<api.CloudError>;
  return status === 0 || status === 401 || status === 429 || (status !== undefined && status >= 500);
};

/** The parts that failed, as the player is told: which, and the first one's reason. */
function partsFailed(failed: { name: string; error: Error }[]): Error {
  const names = failed.map(({ name }) => (name === SHARED ? 'your settings' : `the ${CLASSES[name.slice(HERO.length)].name}`));
  return new Error(`${names.join(' and ')} could not sync (${failed[0].error.message})`);
}

/** Each part synced; whether one changed here was left for later (more writes than the service allows now). One that
 *  fails keeps none of the others back, and what came down before a failure is played all the same: told of nothing,
 *  the game kept the hero's old copy in memory, and his next save sent it up over the newer one. */
async function syncParts(state: Kept): Promise<boolean> {
  const { parts: remote } = await api.listParts();
  // the cloud save deleted from another device: slot 1 stays here as a local save
  if (Object.keys(state.base).length && !Object.keys(remote).length) {
    state.linked = false;
    state.base = {};
    state.sent = {};
    setStatus('unlinked', 'The cloud save was deleted from another device: slot 1 stays here as a local save.');
    return false;
  }
  const round: Round = { conflicts: [], heroes: [], downloaded: false, waited: false, joined: false, refused: false };
  const failed: { name: string; error: Error }[] = [];
  let stopped: unknown = null;
  for (const name of partNames()) {
    try {
      await syncPart(state, name, remote[name], round);
    } catch (e) {
      if (stopsSync(e)) {
        stopped = e;
        break;
      }
      failed.push({ name, error: e as Error });
    }
  }
  if (round.downloaded) hooks?.reloaded(round.heroes);
  if (round.waited || round.joined) syncAt(Date.now());
  // (stopped, the heroes after it weren't weighed: what was asked stands till the next sync weighs them all)
  if (!stopped) {
    pending = round.conflicts;
    if (pending.length) hooks?.conflicted(pending);
  }
  if (stopped || failed.length || round.refused) keep();
  if (stopped) throw stopped;
  if (round.refused) throw new Error('this browser is not saving your progress');
  if (failed.length) throw partsFailed(failed);
  return round.waited;
}

/** One part synced (`cloud`: as the service lists it), what became of it noted in `round`. */
async function syncPart(state: Kept, name: string, cloud: api.PartInfo | undefined, round: Round): Promise<void> {
  if (heldBack(name)) {
    round.refused = true;
    return;
  }
  const here = localPart(name);
  const base = state.base[name];
  const changedHere = canon(here) !== canon(base?.value ?? {});
  const changedThere = (cloud?.version ?? 0) !== (base?.version ?? 0);
  if (!changedHere && !changedThere) return;
  if (changedHere && !changedThere) {
    if (!Object.keys(here).length && !cloud) return;
    // (past what the service allows now: it goes up in the sync `syncAt` sets for when it does)
    if (!writeAllowed(state)) {
      round.waited = true;
      return;
    }
    noteWrite(state);
    noteSent(state, name, canon(here));
    try {
      agreed(state, name, await api.writePart(name, here, base?.version ?? 0, deviceName()), here);
      return;
    } catch (e) {
      if ((e as api.CloudError).status !== 409) throw e;
      // written meanwhile from another device: as if both changed
    }
  }
  const theirs = await api.readPart(name);
  const cloudValue = theirs.value as Entries;
  const alike = canon(here) === canon(cloudValue);
  // (a hero changed on both sides by bytes is weighed by progress: a save's stamps alone are no change, cloudSettle.ts)
  // (and the cloud's copy sent from here, its answer unheard, is where this one came from: changed here only)
  const settled = !changedHere || alike ? null : sentFromHere(state, name, cloudValue) ? 'upload'
    : name !== SHARED ? settleBoth(here, base?.value ?? {}, cloudValue, otherHeroes(name)) : null;
  if (settled === 'same' || settled === 'upload') {
    // (the cloud moved on by its stamps alone, or by this device: its copy goes up over that version)
    agreed(state, name, theirs.version, cloudValue);
    if (!writeAllowed(state)) {
      round.waited = true;
      return;
    }
    noteWrite(state);
    noteSent(state, name, canon(here));
    try {
      agreed(state, name, await api.writePart(name, here, theirs.version, deviceName()), here);
    } catch (e) {
      if ((e as api.CloudError).status !== 409) throw e;
      // (written again meanwhile: the next sync weighs it afresh)
      round.waited = true;
    }
    return;
  }
  if (!changedHere || alike || settled === 'download') {
    if (alike || hooks?.canApply() !== false) {
      if (!alike) {
        if (!applyPart(name, cloudValue)) {
          round.refused = true;
          return;
        }
        round.downloaded = true;
        if (name !== SHARED) round.heroes.push(name.slice(HERO.length));
      }
      agreed(state, name, theirs.version, cloudValue);
    }
    return;
  }
  if (name === SHARED) {
    if (!applyPart(name, cloudValue)) {
      round.refused = true;
      return;
    }
    agreed(state, name, theirs.version, cloudValue);
    round.downloaded = true;
    // (what this device keeps over the cloud's, a setting the cloud never had or a scene seen here, goes up in a sync
    // of its own at once: it waited for the minute's check, and a page closed before it never sent it)
    if (canon(localPart(name)) !== canon(cloudValue)) round.joined = true;
    return;
  }
  round.conflicts.push({ classId: name.slice(HERO.length), here, cloud: cloudValue, base: base?.value ?? {},
    cloudVersion: theirs.version, cloudDevice: theirs.device, cloudUpdated: theirs.updated });
}

const copyAt = (slot: number, classId: string): string => `${slot}.${classId}`;
const copyHash = (slot: number, classId: string): string => hash(canon(readHero(classId, slot)));

/** Whether every hero of `slot` but `classId`'s is a copy an earlier choice left there, untouched since. */
const onlyCopies = (slot: number, classId: string): boolean => CLASS_IDS.every((id) =>
  id === classId || !heroIn(id, slot) || kept?.copies?.[copyAt(slot, id)] === copyHash(slot, id));

/** Whether `slot` holds one of the two copies a choice is between, and no hero of the player's own. */
function holdsCopy(slot: number, { classId, cloud }: Conflict): boolean {
  if (!onlyCopies(slot, classId)) return false;
  const held = canon(readHero(classId, slot));
  return held === canon(cloud) || held === canon(readHero(classId, 1));
}

/** The slot (2 or 3) for the copy not kept, or 0: an empty one, but first one that holds either copy already. A choice
 *  whose upload failed leaves its copy there, and each try after it took another slot, till the third said the copy
 *  would be lost. Written over, nothing is lost: the copy kept is in slot 1, the other here. (Never the slot being
 *  played: the hero in memory would be saved back over it.) Then a slot of such copies alone, of other heroes: three
 *  heroes changed at once took a slot each, and the third's copy was lost with both slots all but empty. */
export function slotForCopy(conflict: Conflict): number {
  const spare = SAVE_SLOTS.filter((n) => n !== 1);
  const ours = (n: number): boolean => n !== saveSlot() && !slotEmpty(n) && !heroIn(conflict.classId, n) && onlyCopies(n, conflict.classId);
  return spare.find((n) => n !== saveSlot() && holdsCopy(n, conflict)) ?? spare.find(ours) ?? spare.find(slotEmpty) ?? 0;
}

/** The player's choice for one hero changed on both sides: `keep` 'here' uploads this device's over the cloud's,
 *  'cloud' takes the cloud's. The copy not kept goes to a slot that can take it (`slotForCopy`). Throws, the choice
 *  still to make, where this browser has no room for either, the upload fails, or the cloud's copy changed again.
 *  Resolves to the slot the copy not kept went to (0: none). */
export async function resolve(conflict: Conflict, keepWhich: 'here' | 'cloud'): Promise<number> {
  // (a sync under way weighed him before the choice, and would ask about him again after it)
  while (running) await running;
  const state = kept;
  if (!state) return 0;
  const choice = choose(state, conflict, keepWhich);
  running = choice.then(() => {}, () => {}).finally(finished);
  try {
    return await choice;
  } catch (e) {
    if ((e as Partial<api.CloudError>).status !== 409) throw e;
    // written again meanwhile (another device, or a try of this choice whose answer never came): weighed afresh, and
    // asked about again only if the two copies still differ
    while (running) await running;
    const slot = slotForCopy(conflict);
    await syncNow();
    if (pending.some(({ classId }) => classId === conflict.classId)) throw new Error(MOVED_ON);
    // (this device's copy, kept by the try before, is the cloud's now: the one chosen this time waits in its slot)
    if (keepWhich === 'cloud') throw new Error(`Your earlier choice went through after all. The cloud's old copy is in slot ${slot}.`);
    return slot;
  }
}

async function choose(state: Kept, conflict: Conflict, keepWhich: 'here' | 'cloud'): Promise<number> {
  const { classId, cloud, cloudVersion } = conflict;
  const name = partOf(classId);
  if (heldBack(name)) throw new Error(NO_ROOM);
  // (as he stands now: he may have been played since the sync that asked)
  const here = localPart(name);
  const spare = slotForCopy(conflict);
  const before = spare ? readHero(classId, spare) : {};
  const copiesBefore = state.copies;
  const putBack = (): void => {
    if (spare) writeHero(classId, spare, before);
    state.copies = copiesBefore;
    keep();
  };
  const other = keepWhich === 'here' ? cloud : here;
  // the copy a failed try left there gives way to the other one only while the cloud is known to hold it still: that
  // try may have gone up unheard, and this was then its last
  if (keepWhich === 'cloud' && Object.keys(before).length && canon(before) !== canon(other)) {
    const { parts } = await api.listParts();
    if (parts[name]?.version !== cloudVersion) throw new api.CloudError(409, MOVED_ON);
  }
  if (spare && !writeHero(classId, spare, other)) throw new Error(NO_ROOM);
  // (kept now: a try cut off leaves its copy there too)
  if (spare) state.copies = { ...state.copies, [copyAt(spare, classId)]: copyHash(spare, classId) };
  keep();
  if (keepWhich === 'here') {
    noteWrite(state);
    try {
      agreed(state, name, await api.writePart(name, here, cloudVersion, deviceName()), here);
    } catch (e) {
      // (left in its slot on any other failure: with no answer, it may have gone up over the cloud's)
      if ((e as api.CloudError).status === 409) putBack();
      throw e;
    }
  } else {
    if (!writeHero(classId, 1, cloud)) {
      putBack();
      throw new Error(NO_ROOM);
    }
    agreed(state, name, cloudVersion, cloud);
    hooks?.reloaded([classId]);
  }
  keep();
  pending = pending.filter((c) => c.classId !== classId);
  hooks?.changed();
  return spare;
}

/** Starts the device's side: syncs at boot, after saves, now and then while in view, and when back online. */
export function initCloud(h: CloudHooks): void {
  hooks = h;
  void h.loaded.then(resolveReady);
  landing = landFromGoogle();
  // whether Google is linked, as the service says now (linked or unlinked on another device)
  refreshAccount();
  // (each returns at once while signed out or slot 1 isn't the cloud save here)
  window.setTimeout(() => void syncNow(), 2_000);
  window.setInterval(() => { if (document.visibilityState === 'visible') void syncNow(); }, CHECK_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncNow(); });
  window.addEventListener('online', () => void syncNow());
  // (what's waiting to go up sent as the page hides or closes: `sendOnLeave`)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sendOnLeave(); });
  window.addEventListener('pagehide', sendOnLeave);
}

/** The classes with a hero in `slot`. */
export const slotHeroes = (slot: number): string[] =>
  CLASS_IDS.filter((id) => readSlot(slot)[`last-stand.profile.${id}.v1`] !== undefined);
