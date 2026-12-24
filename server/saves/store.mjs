// What the saves service keeps (server/saves/AGENTS.md), as files on its volume: an account a file of its own
// (`accounts/<id>.json`: its passkeys, Google's ids by site, its sessions' digests, which sites have a save),
// and each site's save a file (`saves/<id>/<site>.json`: its parts' versions, their JSON and Odo's books packed as one,
// `pack`).
// Every file is written whole to a temporary name and renamed over the old, so a crash never leaves half a save. The
// accounts are read into memory at a start (they're small: a passkey is a public key); the saves are read when asked
// for. Beside them, `play-key`: the key the accounts' play ids are made with (`playIdOf`), made once.
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompress, constants, gunzipSync } from 'node:zlib';

/** id -> account */
const accounts = new Map();
/** a passkey's credential id -> its account's id */
const byCredential = new Map();
/** a site's Google id -> the newest linked account (a transfer survives a restart between its two writes) */
const byGoogle = new Map();
/** a session token's digest -> its account's id */
const bySession = new Map();
/** a site's friend id or friend code -> its account's id (friends.mjs: each site's friends are its own) */
const bySocial = new Map();
/** id -> the promise its last change resolves to (each account's changes wait their turn) */
const queues = new Map();
let root = '/data';
/** the key the play ids are made with: made once, kept on the volume, never sent */
let playKey = '';

const accountFile = (id) => join(root, 'accounts', `${id}.json`);
const savesDir = (id) => join(root, 'saves', id);
const siteFile = (id, site) => join(savesDir(id), `${site}.json`);

export const newId = () => randomBytes(16).toString('base64url');
export const digest = (token) => createHash('sha256').update(token).digest('base64url');

/** Writes `value` as JSON to `file` whole: a temporary file renamed over it. */
async function writeWhole(file, value) {
  const temporary = `${file}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(temporary, JSON.stringify(value));
  await rename(temporary, file);
}

function indexAccount(account) {
  for (const passkey of account.passkeys) byCredential.set(passkey.id, account.id);
  for (const session of account.sessions) bySession.set(session.hash, account.id);
  for (const [site, social] of Object.entries(account.social ?? {})) {
    bySocial.set(socialKey(site, 'id', social.pid), account.id);
    bySocial.set(socialKey(site, 'code', social.code), account.id);
  }
  for (const [site, { sub, linked }] of Object.entries(account.googles ?? {})) {
    const key = googleKey(site, sub);
    const before = byGoogle.get(key);
    if (!before || (linked ?? 0) >= before.linked) byGoogle.set(key, { id: account.id, linked: linked ?? 0 });
  }
}

function unindexAccount(account) {
  for (const passkey of account.passkeys) byCredential.delete(passkey.id);
  for (const session of account.sessions) bySession.delete(session.hash);
  for (const [site, social] of Object.entries(account.social ?? {})) {
    bySocial.delete(socialKey(site, 'id', social.pid));
    bySocial.delete(socialKey(site, 'code', social.code));
  }
  for (const [site, { sub }] of Object.entries(account.googles ?? {})) {
    const key = googleKey(site, sub);
    if (byGoogle.get(key)?.id === account.id) byGoogle.delete(key);
  }
}

const googleKey = (site, sub) => `${site}\0${sub}`;
const socialKey = (site, kind, value) => `${site}\0${kind}\0${value}`;
/** Old accounts had a site-free Google binding. Its first Google session identifies where it was made. */
const legacyGoogleSite = (account) => account.google?.site
  ?? account.sessions.find((session) => session.via === 'google')?.site
  ?? 'last-stand.cc';

/** Reads every account kept under `data` (a start). */
export async function load(data) {
  root = data;
  accounts.clear();
  byCredential.clear();
  bySession.clear();
  byGoogle.clear();
  bySocial.clear();
  queues.clear();
  await mkdir(join(root, 'accounts'), { recursive: true });
  await mkdir(join(root, 'saves'), { recursive: true });
  try {
    playKey = (await readFile(join(root, 'play-key'), 'utf8')).trim();
  } catch {
    playKey = '';
  }
  if (!playKey) {
    playKey = randomBytes(32).toString('base64url');
    await writeFile(join(root, 'play-key'), playKey);
  }
  for (const name of await readdir(join(root, 'accounts'))) {
    if (!name.endsWith('.json')) continue;
    let account;
    try { account = JSON.parse(await readFile(join(root, 'accounts', name), 'utf8')); }
    catch { continue; /* a temporary file left by a crash: ignored */ }
    if (account.google) {
      const site = legacyGoogleSite(account);
      account.googles ??= {};
      account.googles[site] = account.google;
      delete account.google;
      await writeWhole(accountFile(account.id), account);
    }
    accounts.set(account.id, account);
    indexAccount(account);
  }
  return accounts.size;
}

/** Runs `change` once every change to the account `id` before it is done: a check and the write it allows are
 *  never split by another request's. */
export function withAccount(id, change) {
  const before = queues.get(id) ?? Promise.resolve();
  const after = before.then(change, change);
  queues.set(id, after.catch(() => {}));
  return after;
}

export const account = (id) => accounts.get(id) ?? null;
export const accountOfCredential = (credentialId) => account(byCredential.get(credentialId));
export const accountOfGoogle = (site, sub) => account(byGoogle.get(googleKey(site, sub))?.id);
export const accountOfSession = (token) => account(bySession.get(digest(token)));
/** The account whose friend id on `site` is `pid` (friends.mjs). */
export const accountOfFriendId = (site, pid) => account(bySocial.get(socialKey(site, 'id', pid)));
/** The account whose friend code on `site` is `code` (friends.mjs). */
export const accountOfFriendCode = (site, code) => account(bySocial.get(socialKey(site, 'code', code)));
export const allAccounts = () => [...accounts.values()];
/**
 * The account's play id: what the game's heartbeat counts a signed-in player by (server/traces stats.mjs), the same
 * on every device and site, 16 bytes base64url as a browser's own id. An HMAC of the account's id by `playKey`, so
 * nothing in the stats leads back to the account, and kept nowhere: made again when asked.
 */
export const playIdOf = (accountId) => createHmac('sha256', playKey).update(`play-id/v1
${accountId}`).digest()
  .subarray(0, 16).toString('base64url');
/** Where the accounts and saves are kept (a backup's snapshot reads it). */
export const dataRoot = () => root;

/** A new account, with nothing in it yet (kept by `keepAccount`). */
export function freshAccount(id = newId(), now = Date.now()) {
  return { id, created: now, passkeys: [], sessions: [], sites: {}, googles: {} };
}

/** Writes the account and indexes it again (its passkeys and sessions may have changed). */
export async function keepAccount(changed) {
  const old = accounts.get(changed.id);
  if (old) unindexAccount(old);
  accounts.set(changed.id, changed);
  indexAccount(changed);
  await writeWhole(accountFile(changed.id), changed);
}

/** Drops the account, its sessions, its passkeys and every save it has. */
export async function dropAccount(id) {
  const old = accounts.get(id);
  if (!old) return;
  unindexAccount(old);
  accounts.delete(id);
  await rm(accountFile(id), { force: true });
  await rm(savesDir(id), { recursive: true, force: true });
}

/** A new session for the account, made from `site` by `via` (a passkey, a sign-in code, Google): its token (given once;
 *  only its digest is kept). */
export function addSession(changed, site, via = 'passkey', now = Date.now(), email) {
  const token = randomBytes(32).toString('base64url');
  changed.sessions.push({ hash: digest(token), site, via, created: now, used: now,
    ...(via === 'google' && email ? { email } : {}) });
  return token;
}

const compress = promisify(brotliCompress);
const decompress = promisify(brotliDecompress);
/** 11 is 4% smaller, and takes three times as long at every write (0.1 s for a full save at 10) */
const QUALITY = 10;

/** A save as its file has it: what each part is, and every part's JSON and then the heroes' books (`odo`, odo.mjs)
 *  packed as one (`whole`, base64), so what they hold alike is kept once: a book names up to 240 rewards by the ids his
 *  gear has. The name is new with the books in it: a build from before finds no `packed` and answers 500, never writes
 *  the save back without them. */
async function pack({ parts, odo, ...rest }) {
  const texts = Buffer.concat([...Object.values(parts).map(({ text }) => text), Buffer.from(odo ? JSON.stringify(odo) : '')]);
  const params = { [constants.BROTLI_PARAM_QUALITY]: QUALITY, [constants.BROTLI_PARAM_SIZE_HINT]: texts.length };
  const about = Object.entries(parts).map(([name, { text, ...part }]) => [name, { ...part, size: text.length }]);
  return { ...rest, parts: Object.fromEntries(about), whole: (await compress(texts, { params })).toString('base64') };
}

/** A save's file read back: each part with its JSON (`text`), and the books. One written before the books were packed
 *  has them beside its parts (`packed`), one before saves were packed each part's gzip of its own (`data`): either is
 *  packed whole at its next write. */
async function unpack({ whole, packed, ...save }) {
  const blob = whole ?? packed;
  const texts = blob ? await decompress(Buffer.from(blob, 'base64')) : null;
  let at = 0;
  for (const [name, { data, size, ...part }] of Object.entries(save.parts)) {
    if (texts) {
      if (at + size > texts.length) throw new Error('a save cut short');
      save.parts[name] = { ...part, text: texts.subarray(at, at += size) };
    } else {
      const gzip = Buffer.from(data, 'base64');
      save.parts[name] = { ...part, bytes: gzip.length, text: gunzipSync(gzip) };
    }
  }
  if (whole && at < texts.length) save.odo = JSON.parse(texts.toString('utf8', at));
  return save;
}

/** The site's save as kept (`{ parts: { name: { version, device, updated, bytes, text } } }`: `text` the part's JSON,
 *  `bytes` its size gzipped), or null if there is none. A file that can't be read throws: called no save, the player's
 *  devices would take it for deleted. */
export async function readSite(id, site) {
  let file;
  try {
    file = await readFile(siteFile(id, site), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
  return unpack(JSON.parse(file));
}

/** Keeps the site's save and notes its size and time on the account (written by the caller). */
export async function keepSite(changed, site, save, now = Date.now()) {
  await mkdir(savesDir(changed.id), { recursive: true });
  await writeWhole(siteFile(changed.id, site), await pack(save));
  changed.sites[site] = { updated: now, bytes: bytesOf(save) };
}

/** Drops the site's save (the account is written by the caller). */
export async function dropSite(changed, site) {
  delete changed.sites[site];
  await rm(siteFile(changed.id, site), { force: true });
}

/** A save's size as it counts against its cap: its parts' gzipped bytes, as they go up and down (its file is smaller). */
export const bytesOf = (save) => Object.values(save.parts).reduce((sum, { bytes }) => sum + bytes, 0);
