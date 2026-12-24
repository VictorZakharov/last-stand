// The saves service's calls (server/saves, cloud saves #504): passkeys through the browser's own prompt, the sign-in
// code, the account, and this site's save in parts. Its host is baked into the build, not a co-op `?server=` override;
// the session is a bearer token kept on this device (`cloud.ts`). Every call fails as a `CloudError`, its
// HTTP status 0 when the network didn't answer (offline: the game plays on and syncs later).
import type { Build } from '../net/version';
import { patchBuild } from '../platform';
import { cloudServerHttp } from './cloudServer';
import { shortId } from './itemId';

const SAVES_SERVER: string = import.meta.env.VITE_COOP_SERVER ?? 'wss://ls.wellscoped.dev';
const savesHost = (): string => cloudServerHttp(SAVES_SERVER,
  // (the lab may run the saves apart from the co-op relay: `?saves=` before `?server=`, dev builds alone)
  import.meta.env.DEV ? new URLSearchParams(location.search).get('saves') ?? new URLSearchParams(location.search).get('server') : null);

export class CloudError extends Error {
  constructor(readonly status: number, message: string, readonly body: unknown = null) { super(message); }
}

/** What the service shows of an account. */
export interface CloudAccount {
  id: string;
  created: number;
  passkeys: { id: string; rpId: string; created: number; used: number }[];
  google: boolean;
  /** This session's actual authentication, independent of the account's linked methods. */
  session?: { via: 'google' | 'passkey' | 'code'; email?: string };
  sites: { site: string; updated: number; bytes: number }[];
}

/** A part as kept: its version, the device that wrote it and when. */
export interface PartInfo { version: number; device: string; updated: number; bytes: number }

export interface Book {
  nonce: string;
  balance: number;
  /** by the item's short id (`shortBook`) */
  rewards: Record<string, { rarity: string; ilvl: number }>;
  /** the furthest wave banked in each battleground by a verified run: where a run may start and earn credit */
  reached?: Record<string, number>;
}
export type Order = { action: 'gear' | 'curio' | 'furniture' | 'deposit'; target?: string; ids: string[]; expected: number };
type Books = Record<string, Book>;
// For display only. Never serialize books into the session or a save part.
let books: Books = {};
let token = '';
export const setToken = (t: string): void => { token = t; books = {}; };
/** A book as the service tells it (each reward by the id the stored hero has, long in a save from before), its rewards
 *  by their items' short ids, as the hero in play knows them. */
const shortBook = (book: Book): Book => ({ ...book,
  rewards: Object.fromEntries(Object.entries(book.rewards).map(([id, reward]) => [shortId(id), reward])) });
const shortBooks = (told: Books = {}): Books =>
  Object.fromEntries(Object.entries(told).map(([hero, book]) => [hero, shortBook(book)]));
export const bookOf = (hero: string): Book | undefined => books[hero];

const TIMEOUT_MS = 15_000;

async function call(method: string, path: string, init: { json?: unknown; body?: BodyInit; headers?: Record<string, string>; public?: boolean; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<Response> {
  if (patchBuild) throw new CloudError(0, 'Patch saves stay on this device.');
  const headers: Record<string, string> = { ...init.headers };
  if (token && !init.public) headers.authorization = `Bearer ${token}`;
  if (init.json !== undefined) headers['content-type'] = 'application/json';
  let answer: Response;
  try {
    answer = await fetch(`${savesHost()}/saves${path}`, {
      method, headers, cache: 'no-store', signal: init.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(TIMEOUT_MS)]) : AbortSignal.timeout(TIMEOUT_MS),
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      // (a write sent as the page closes goes on after it: `writePartOnLeave`)
      keepalive: init.keepalive,
    });
  } catch {
    throw new CloudError(0, 'The cloud saves server could not be reached.');
  }
  if (answer.ok) return answer;
  const type = answer.headers.get('content-type') ?? '';
  const body = type.includes('json') ? await answer.json().catch(() => null) : await answer.text().catch(() => '');
  throw new CloudError(answer.status, typeof body === 'string' && body ? body : `HTTP ${answer.status}`, body);
}

/** An answer's body read whole. A link dropped half way through it is no answer, as one dropped before it is: read as
 *  it came, it failed as that part's own fault, and the lobby said the hero could not sync, not that he was offline. */
async function whole(answer: Response): Promise<ArrayBuffer> {
  try { return await answer.arrayBuffer(); } catch { throw new CloudError(0, 'The cloud saves server could not be reached.'); }
}

const json = async <T>(r: Promise<Response>): Promise<T> =>
  JSON.parse(new TextDecoder().decode(await whole(await r))) as T;

export interface ChessLink {
  linked: { username: string; playerId: number } | null;
  pending: { username: string; code: string; until: number } | null;
}

export type ChessAction = { action: 'start'; username: string } | { action: 'verify'; code: string } | 'remove';
export const chessLink = (action?: ChessAction): Promise<ChessLink> =>
  json(call(action === 'remove' ? 'DELETE' : action ? 'POST' : 'GET', '/chess',
    action && action !== 'remove' ? { json: action } : {}));

// --- passkeys: the options as JSON to the browser's ArrayBuffers and back ------------------------------------
const toBytes = (b64url: string): ArrayBuffer => {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
};
const toB64url = (buffer: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

type Json = Record<string, unknown>;
interface WithIds { id: string }

function creationOptions(o: Json): CredentialCreationOptions {
  const user = o.user as Json;
  return { publicKey: {
    ...(o as unknown as PublicKeyCredentialCreationOptions),
    challenge: toBytes(o.challenge as string),
    user: { ...(user as unknown as PublicKeyCredentialUserEntity), id: toBytes(user.id as string) },
    excludeCredentials: ((o.excludeCredentials ?? []) as WithIds[]).map((c) => ({ ...c, type: 'public-key' as const, id: toBytes(c.id) })),
  } };
}

function requestOptions(o: Json): CredentialRequestOptions {
  return { publicKey: {
    ...(o as unknown as PublicKeyCredentialRequestOptions),
    challenge: toBytes(o.challenge as string),
    allowCredentials: ((o.allowCredentials ?? []) as WithIds[]).map((c) => ({ ...c, type: 'public-key' as const, id: toBytes(c.id) })),
  } };
}

/** The browser's answer as the service reads it (WebAuthn's JSON form). */
function answerJson(credential: PublicKeyCredential): Json {
  const r = credential.response as AuthenticatorAttestationResponse & AuthenticatorAssertionResponse;
  const response: Json = { clientDataJSON: toB64url(r.clientDataJSON) };
  if ('attestationObject' in r && r.attestationObject) {
    response.attestationObject = toB64url(r.attestationObject);
    response.transports = r.getTransports?.() ?? [];
  } else {
    response.authenticatorData = toB64url(r.authenticatorData);
    response.signature = toB64url(r.signature);
    if (r.userHandle) response.userHandle = toB64url(r.userHandle);
  }
  return { id: credential.id, rawId: toB64url(credential.rawId), type: credential.type, response,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {} };
}

/** Whether this browser can make and use passkeys at all. */
export const passkeysHere = (): boolean => typeof PublicKeyCredential !== 'undefined' && !!navigator.credentials;

export interface SignedIn { token: string; account: CloudAccount }

/** A passkey made on this device: a new account's first, or (signed in) another for this account. */
export async function makePasskey(): Promise<SignedIn> {
  const options = await json<Json>(call('POST', '/passkey/options', { json: { purpose: 'register' } }));
  const credential = await navigator.credentials.create(creationOptions(options)) as PublicKeyCredential | null;
  if (!credential) throw new CloudError(0, 'No passkey was made.');
  return json<SignedIn>(call('POST', '/passkey/verify', { json: { purpose: 'register', response: answerJson(credential) } }));
}

/** Signs in with a passkey this device (or a phone it asks) has. */
export async function usePasskey(): Promise<SignedIn> {
  const options = await json<Json>(call('POST', '/passkey/options', { json: { purpose: 'login' } }));
  const credential = await navigator.credentials.get(requestOptions(options)) as PublicKeyCredential | null;
  if (!credential) throw new CloudError(0, 'No passkey was chosen.');
  return json<SignedIn>(call('POST', '/passkey/verify', { json: { purpose: 'login', response: answerJson(credential) } }));
}

// --- the account ---------------------------------------------------------------------------------------------
export const linkCode = (): Promise<{ code: string; until: number; previewsOnly?: boolean }> => json(call('POST', '/link-code'));
export const signInWithCode = (code: string): Promise<SignedIn> => json(call('POST', '/link', { json: { code } }));
export const account = (): Promise<CloudAccount> => json(call('GET', '/account'));
export const signOut = async (): Promise<void> => { await call('POST', '/signout'); };
/** The account's play id: what the play stats count it by on every device (src/stats), never the account's own. */
export const playId = (): Promise<{ id: string }> => json(call('GET', '/play-id'));
export const deleteAccount = async (): Promise<void> => { await call('DELETE', '/account'); };

// --- Google, by redirect (#503): the page goes to Google and comes home with a one-time code ----------------
/** What the service has on: Google's sign-in among them (asked once a visit). */
let health: Promise<{ google: boolean }> | null = null;
export function serviceHealth(): Promise<{ google: boolean }> {
  // Health is public. Sending a session would preflight this GET and could hide Google on CORS failure.
  health ??= json<{ google: boolean }>(call('GET', '/health', { public: true })).catch(() => { health = null; return { google: false }; });
  return health;
}
/** The service's health asked again at its next use (a harness's: `lab ui`'s states each answer it their own way). */
export const forgetServiceHealth = (): void => { health = null; };
/** The address to send this page to for Google's sign-in (`signin`) or to link Google (`link`, production's alone);
 *  Google sends it home to this path and query. `nonce` binds it to this tab: the code it comes home with is traded
 *  with it alone. */
export const googleAddress = (purpose: 'signin' | 'link', nonce: string, returnPath = `${location.pathname}${location.search}`, signal?: AbortSignal): Promise<{ url: string }> =>
  json(call('POST', '/auth/google', { json: { purpose, nonce, returnPath }, signal }));
/** The code Google's answer brought home, finished: a session (a sign-in), or Google linked to the signed-in
 *  account (a link, sent with that account's production session). */
export interface GoogleMoveOffer { code: string; previewSaves: number; hasProductionSave: boolean; hasPasskey: boolean }
export const googleFinish = (code: string, nonce: string, signal?: AbortSignal): Promise<SignedIn | { linked: true; account: CloudAccount } | { move: GoogleMoveOffer }> =>
  json(call('POST', '/auth/google/finish', { json: { code, nonce }, signal }));
export const moveGoogle = (code: string): Promise<{ linked: true; account: CloudAccount }> =>
  json(call('POST', '/google/move', { json: { code } }));
export const unlinkGoogle = async (): Promise<void> => { await call('DELETE', '/google'); };

// --- this site's save ----------------------------------------------------------------------------------------
export async function listParts() {
  const session = token;
  const list = await json<{ site: string; updated: number; parts: Record<string, PartInfo>; odo?: Books }>(call('GET', '/save'));
  if (session === token) books = shortBooks(list.odo);
  return list;
}

export async function odo(hero: string, request: (Order & { version: number }) | { action: 'bank'; receipt: unknown }) {
  const session = token;
  const result = await json<{ book: Book; version?: number; profile?: string }>(
    call('POST', '/odo', { json: { hero, ...request } }));
  if (session === token) books[hero] = shortBook(result.book);
  return result;
}

/** A part's content and version. */
export async function readPart(name: string): Promise<{ value: unknown; version: number; device: string; updated: number }> {
  const answer = await call('GET', `/save/${name}`);
  const unpacked = new Response(new Blob([await whole(answer)]).stream().pipeThrough(new DecompressionStream('gzip')));
  return {
    value: await unpacked.json(), version: Number(answer.headers.get('x-save-version')),
    device: decodeURIComponent(answer.headers.get('x-save-device') ?? ''), updated: Number(answer.headers.get('x-save-updated')),
  };
}

/** Writes a part over the version `base` (0: new). A stale base fails with 409, its body the version kept. */
export async function writePart(name: string, value: unknown, base: number, device: string): Promise<number> {
  return writePacked(name, await packPart(value), base, device, false);
}

/** A part as it goes up: its JSON, gzipped. */
export const packPart = async (value: unknown): Promise<ArrayBuffer> =>
  new Response(new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();

/** A part packed before (`packPart`) written over version `base` as the page closes or hides: sent at once, with
 *  nothing to await first, and carried on by the browser after the page is gone (`keepalive`); its new version, if
 *  the page is still there to hear it. */
export const writePartOnLeave = (name: string, packed: ArrayBuffer, base: number, device: string): Promise<number> =>
  writePacked(name, packed, base, device, true);

async function writePacked(name: string, packed: ArrayBuffer, base: number, device: string, keepalive: boolean): Promise<number> {
  const headers = { 'x-save-base': String(base), 'x-save-device': device };
  const session = token;
  const answer = await call('PUT', `/save/${name}`, { body: packed, headers, keepalive });
  const result = await json<{ version: number; odo?: Books }>(Promise.resolve(answer));
  if (session === token && result.odo) books = shortBooks(result.odo);
  return result.version;
}

export const deleteSave = async (): Promise<void> => { await call('DELETE', '/save'); };
export const copyCode = (): Promise<{ code: string; until: number }> => json(call('POST', '/copy-code'));
export const copyProduction = async (code: string): Promise<void> => { await call('POST', '/copy-production', { json: { code } }); };

// --- friends (#676, server/saves/friends.mjs): this site's friends, who of them is online, invites ------------
/** A room as a friend's presence or an invite says it. */
export interface FriendRoom {
  code: string; name: string; map: string; wave: number; players: number; size: number;
  kind: 'public' | 'private' | 'password'; friends: boolean; locked: boolean;
}
/** A friend as the service shows them: online or not, their room if they let friends see it, when last seen. */
export interface Friend {
  id: string; name: string; cls: string; since: number; online: boolean; room: FriendRoom | null; busy: boolean; seen: number;
  /** their page's build (null: it said none; absent: a service from before it passed them on) */
  build?: Build | null;
}
/** Someone asking (or asked) to be friends. */
export interface FriendAsk { id: string; name: string; cls: string; when: number }
/** A friend's invite into their room. */
export interface FriendInvite extends FriendAsk { room: FriendRoom }
/** This account's friends on this site, as the service last said. */
export interface FriendsView {
  id: string; code: string; name: string; friends: Friend[]; incoming: FriendAsk[]; outgoing: FriendAsk[]; invites: FriendInvite[];
}
/** What a page says of itself every half minute. */
export interface Presence { name: string; cls: string; room: Omit<FriendRoom, 'locked'> | null; hidden: boolean; build: Build }

export const friends = (): Promise<FriendsView> => json(call('GET', '/friends'));
export const sayPresence = (p: Presence): Promise<FriendsView> => json(call('POST', '/friends/presence', { json: p }));
export const newFriendCode = (): Promise<FriendsView> => json(call('POST', '/friends/code'));
export const askFriend = (code: string): Promise<FriendsView> => json(call('POST', '/friends/request', { json: { code } }));
export const acceptFriend = (id: string): Promise<FriendsView> => json(call('POST', '/friends/accept', { json: { id } }));
export const declineFriend = (id: string): Promise<FriendsView> => json(call('POST', '/friends/decline', { json: { id } }));
export const removeFriend = (id: string): Promise<FriendsView> => json(call('DELETE', `/friends/${encodeURIComponent(id)}`));
export const inviteFriend = async (id: string, room: Presence['room']): Promise<void> => {
  await call('POST', '/friends/invite', { json: { id, room } });
};
export const dismissInvite = (id: string): Promise<FriendsView> => json(call('POST', '/friends/invite/dismiss', { json: { id } }));
