// The traces service (server/traces/AGENTS.md): games that ran slowly send their performance traces here, with their
// player's consent (src/perf), and agents read them back (`npm run lab -- trace`). A process of its own beside the
// co-op relay, on the same host under /traces, so an upload never holds a room's messages up.
//   POST /traces                  a trace, gzipped (1 MB at most), from the game's own pages  -> 201 { code }
//   GET  /traces/health           200 "ok"
//   GET  /traces?build=&q=&limit=&offset=  the traces kept, newest first (read)         -> { traces: [...], total }
//   GET  /traces, /traces/reports  (Accept: text/html)  the dashboard (web/, an Angular app, built; page.mjs),
//                                 signed in by a Dokci link
//   GET  /traces/<file>.js|.css   the dashboard's built scripts and styles, named by their content's hash (cached for good)
//   GET  /traces?dokci_link=v1.<exp>.<sig>  a Dokci link: one use, sets the session cookie, moves on to /traces
//   GET  /traces/summary          how many are kept, their size, builds, scenes, the disk's budget (read)
//   GET  /traces/latest           the newest trace's gzip (read), its code in X-Trace-Code
//   GET  /traces/<code>           a trace's gzip (read)
//   POST /traces/reports, GET /traces/reports[/<code>[.jpg]]  the pause menu's bug reports (reports.mjs)
//   POST /traces/beat, POST /traces/room, GET /traces/stats?days=  the games' heartbeats, their co-op rooms' events and
//     the players' sums (stats.mjs)
// Reading takes the secret token (`Authorization: Bearer <TRACES_TOKEN>`) or the session cookie a Dokci link set (a
// browser never sees the token), or a reader's own token (readers.mjs: a collaborator's, made and revoked by the
// owner's token; never a Dokci link's key or a session's): a report's code alone reads nothing. Kept for KEEP_DAYS, the oldest dropped first
// past DISK_MAX (100 MB: the traces and the lines beside them); each address may send PER_DAY in any 24 hours from
// each site (10: what a game holds itself to, src/perf/consent.ts, whose count is the site's own too): a PR's preview
// or a commit build is a site of its own, so trying a new one isn't held up by the reports sent from the last; and
// PER_DAY_ALL (40) over every site, as the Origin is the sender's to say and pr-* matches any number of them. A
// preview (PREVIEW_ORIGINS: a PR's, a commit build's) is a tester's: PER_DAY_PREVIEW (100) from each, and
// PER_DAY_ALL_PREVIEW (200) over every preview, counted apart from the game's own sites.
// TRUSTED_ADDRESSES (a comma-separated list, a Dokci setting: never in the repo) are never held to it: the owner's
// own, testing.
import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { asset, notePage, PAGES, pageBuilt, viewerPage } from './page.mjs';
import { readersService } from './readers.mjs';
import { reportsService } from './reports.mjs';
import {
  BEAT_MAX_BYTES, ROOM_EVENT_MAX_BYTES, checkBeat, checkRoomEvent, statsLimits, statsService,
} from './stats.mjs';
import { openStore, write } from './store.mjs';
import { trustedService } from './trusted.mjs';

const env = process.env;
/** Origins from a comma-separated list, a `*` standing for one DNS label's worth (`https://pr-*.ls.wellscoped.dev`:
 *  each PR's preview, at a host of its own), as something with `has(origin)` (the relay has its own copy: each
 *  service is a Docker build of its own folder). */
export function originsFrom(list) {
  const exact = new Set();
  const patterns = [];
  for (const origin of list.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (!origin.includes('*')) {
      exact.add(origin);
      continue;
    }
    const parts = origin.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
    patterns.push(new RegExp(`^${parts.join('[a-z0-9-]+')}$`));
  }
  return { has: (origin) => exact.has(origin) || patterns.some((pattern) => pattern.test(origin)) };
}
/** The service's settings, from the environment (`start` may give others: the lab's local one, its tests'). */
export function settingsFrom(vars) {
  return {
    port: Number(vars.PORT ?? 8080),
    data: vars.DATA ?? '/data',
    /** pages allowed to send (the relay's: the game's own domain, the github.io address it moved from, the dev
     *  server) */
    origins: originsFrom(vars.ORIGINS
      ?? 'https://last-stand.cc,https://www.last-stand.cc,https://victorzakharov.github.io,https://pr-*.ls.wellscoped.dev,https://c-*.ls.wellscoped.dev,http://localhost:5173'),
    token: vars.TRACES_TOKEN ?? '',
    maxBytes: Number(vars.MAX_BYTES ?? 1 << 20),
    keepDays: Number(vars.KEEP_DAYS ?? 30),
    diskMax: Number(vars.DISK_MAX ?? 100 << 20),
    perDay: Number(vars.PER_DAY ?? 10),
    /** the most from one address over every site: the Origin is the sender's to say, and pr-* matches any number */
    perDayAll: Number(vars.PER_DAY_ALL ?? 40),
    /** the sites that are previews (a PR's, a commit build's), where a tester sends many a day; the most from one
     *  address from each, and over every one of them (the Origin is the sender's to say here too) */
    previews: originsFrom(vars.PREVIEW_ORIGINS ?? 'https://pr-*.ls.wellscoped.dev,https://c-*.ls.wellscoped.dev'),
    perDayPreview: Number(vars.PER_DAY_PREVIEW ?? 100),
    perDayAllPreview: Number(vars.PER_DAY_ALL_PREVIEW ?? 200),
    /** addresses never held to `perDay` (the owner's, testing) */
    trusted: new Set(String(vars.TRUSTED_ADDRESSES ?? '').split(',').map((a) => a.trim()).filter(Boolean)),
    // the bug reports' (reports.mjs: each limit and what happens past it in the AGENTS.md)
    /** a report's body at most (its JSON: the text, the facts and the picture as base64) */
    reportMaxBytes: Number(vars.REPORT_MAX_BYTES ?? 1 << 20),
    /** its picture at most, decoded (a JPEG), and its longest side (the game shrinks it to 1280 px) */
    reportPictureMax: Number(vars.REPORT_PICTURE_MAX ?? 600 << 10),
    reportPictureSide: Number(vars.REPORT_PICTURE_SIDE ?? 1280),
    /** what happened and what was expected, in characters at most (the form's own limits) */
    reportMostText: Number(vars.REPORT_MOST_TEXT ?? 1200),
    reportMostExpected: Number(vars.REPORT_MOST_EXPECTED ?? 400),
    /** from one address, an hour and a day; from every address together, a day */
    reportPerHour: Number(vars.REPORT_PER_HOUR ?? 5),
    reportPerDay: Number(vars.REPORT_PER_DAY ?? 20),
    reportPerDayAll: Number(vars.REPORT_PER_DAY_ALL ?? 200),
    reportKeepDays: Number(vars.REPORT_KEEP_DAYS ?? 90),
    reportDiskMax: Number(vars.REPORT_DISK_MAX ?? 100 << 20),
    // the player stats' (stats.mjs: each limit and what happens past it in the AGENTS.md)
    stats: statsLimits(vars),
  };
}
let settings = settingsFrom(env);
/** the most a trace may unpack to (its header checked): a gzip that unpacks without end is turned away */
const MAX_UNPACKED = 16 << 20;
/** uploads being read at once: more wait their turn with a 503 */
const AT_ONCE = 4;
const PRUNE_EVERY = 60 * 60_000;
/** a report's code: 8 letters of Crockford's base32 (no I, L, O, U), shown as ABCD-EFGH */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE = /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;

const log = (...a) => console.log(new Date().toISOString(), ...a);

/** the traces' lines, the reports' and the player stats (store.mjs), opened at each start */
let db = null;
let uploading = 0;
/** `address site` (and `address *`, every site's) -> its uploads' times (ms) in the last day */
const sent = new Map();
/** the bug reports' part (reports.mjs), made afresh at each start */
let reports = null;
/** the player stats' part (stats.mjs), made afresh at each start */
let stats = null;
/** the collaborators who read with tokens of their own (readers.mjs), opened at each start */
let readers = null;
/** the addresses never held to an address's own limits (trusted.mjs): the setting's and the dashboard's */
let trusted = null;

function newCode() {
  const bytes = randomBytes(8);
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[bytes[i] & 31];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

/** The trace's header, read from its unpacked bytes (src/perf/traceFormat.ts): "LSPT", a version, its JSON. */
function headerOf(raw) {
  if (raw.length < 10 || raw.toString('latin1', 0, 4) !== 'LSPT') throw new Error('not a trace');
  const version = raw.readUInt16LE(4), length = raw.readUInt32LE(6);
  if (version !== 1) throw new Error(`trace version ${version}`);
  if (10 + length > raw.length) throw new Error('header runs past the end');
  const header = JSON.parse(raw.toString('utf8', 10, 10 + length));
  if (typeof header?.frames !== 'number' || !Array.isArray(header.columns)) throw new Error('header without frames');
  return header;
}

/** What the list says of a trace: when, which build, where and why it was slow, on what. */
function metaOf(code, header, bytes) {
  const s = (v, n = 120) => String(v ?? '').slice(0, n);
  return {
    code, at: new Date().toISOString(), bytes,
    commit: s(header.build?.commit, 40), pr: Number(header.build?.pr) || null, bundle: s(header.build?.bundle, 80),
    scene: s(header.reason?.scene, 20), why: s(header.reason?.why, 20), frames: header.frames,
    gpu: s(header.device?.gpu), ua: s(header.device?.ua, 200), quality: s(header.settings?.quality, 20),
  };
}

const fileOf = (code) => join(settings.data, `${code}.lspt.gz`);

/** The address an upload came from: the proxy's last hop says (Traefik sets it), else the socket's. */
function addressOf(req) {
  const hops = String(req.headers['x-forwarded-for'] ?? '').split(',').map((h) => h.trim()).filter(Boolean);
  return hops[hops.length - 1] ?? req.socket.remoteAddress ?? '?';
}

/** Whether `address` may send one more now from the site `origin` (and counts it). */
function allowed(address, origin, now = Date.now()) {
  if (settings.trusted.has(address)) return true;
  const preview = settings.previews.has(origin);
  const site = recent(`${address} ${origin}`, now);
  const all = recent(`${address} ${preview ? 'previews' : '*'}`, now);
  const [most, mostAll] = preview ? [settings.perDayPreview, settings.perDayAllPreview] : [settings.perDay, settings.perDayAll];
  if (site.length >= most || all.length >= mostAll) return false;
  site.push(now);
  all.push(now);
  return true;
}

/** The times `sender` sent in the last day, kept as its count (so pushing to it counts one more). */
function recent(sender, now) {
  const times = (sent.get(sender) ?? []).filter((t) => now - t < 86_400_000);
  sent.set(sender, times);
  return times;
}

/** Whether two strings are the same, in constant time (their digests compared, so their lengths don't show). */
function same(a, b) {
  const digest = (v) => createHash('sha256').update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** base64url HMAC-SHA256 of `text` keyed by the token: a Dokci link's and the session's signature. */
const sign = (text) => createHmac('sha256', settings.token).update(text, 'utf8').digest('base64url');

/** How far ahead a Dokci link may expire (Dokci makes them 300 s), with 30 s of the clocks' skew. */
const LINK_AHEAD = 330;
const SESSION_S = 12 * 60 * 60;
const COOKIE = 'ls_traces';
/** a Dokci link's signature -> its expiry (s): each link signs in once, kept till it would have expired */
const usedLinks = new Map();

/** The host a link was signed for: the request's Host, lower-cased, without its port. */
function hostOf(req) {
  const host = String(req.headers.host ?? '').toLowerCase();
  return host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.replace(/:\d+$/, '');
}

/** Whether `link` (`v1.<exp>.<sig>`) is a Dokci link for this host and path, unexpired and unused: it's then used. */
function linkHolds(req, path, link, now = Date.now() / 1000) {
  const match = /^v1\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(link);
  if (!match) return false;
  const exp = Number(match[1]), sig = match[2];
  if (!(exp > now && exp <= now + LINK_AHEAD)) return false;
  if (!same(sig, sign(`dokci-link/v1\n${hostOf(req)}\n${path}\n${exp}`))) return false;
  for (const [used, until] of usedLinks) if (until <= now) usedLinks.delete(used);
  if (usedLinks.has(sig)) return false;
  usedLinks.set(sig, exp);
  return true;
}

/** A session's cookie, for 12 hours: its expiry signed by the token, so a new token ends every session. */
function sessionCookie(now = Date.now() / 1000) {
  const exp = Math.floor(now) + SESSION_S;
  return `${COOKIE}=${exp}.${sign(`ls-traces-session/v1\n${exp}`)}; HttpOnly; Secure; SameSite=Strict; Path=/traces; `
    + `Max-Age=${SESSION_S}`;
}

/** Whether the request carries a session cookie the token signed, unexpired. */
function inSession(req, now = Date.now() / 1000) {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [name, value = ''] = part.trim().split('=');
    const match = name === COOKIE && /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(value);
    if (match && Number(match[1]) > now && same(match[2], sign(`ls-traces-session/v1\n${match[1]}`))) return true;
  }
  return false;
}

/** Whether anything may read: the owner's token set, or a reader kept. */
const readingOn = () => settings.token !== '' || readers.any();

/** The request's Bearer token ('' with none). */
const bearer = (req) => String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');

/** The header the dashboard adds to its calls that manage readers: another site's page can't send it without a
 *  preflight, which the service never answers, so a session's cookie alone never adds or revokes a reader. */
export const OWNER_HEADER = 'x-traces-dashboard';

/** Whether the request is the owner's: their token by Bearer, or their Dokci session from the dashboard's own page. */
function owner(req) {
  if (same(bearer(req), settings.token)) return true;
  return req.headers[OWNER_HEADER] === '1' && inSession(req);
}

/** Who reads as the owner: by their token, or by a session their Dokci link began. Every other name is a reader's. */
const OWNERS = new Set(['owner', 'session']);

/** What a reader's token reads: the traces and the bug reports, never the dashboard's pages or the player stats. */
const readerMayRead = (path) => path === '/traces' || path === '/traces/summary' || path === '/traces/latest'
  || path === '/traces/reports' || path.startsWith('/traces/reports/') || CODE_PATH.test(path);
/** a trace's own path, `/traces/<code>` (its code read as `read` reads it, upper-cased) */
const CODE_PATH = /^\/traces\/[0-9A-Za-z]{4}-[0-9A-Za-z]{4}$/;

/** Who the request reads as: `owner` by the token (constant time), a reader's name by theirs (readers.mjs),
 *  `session` by a cookie the owner's token signed; else null. */
function reader(req) {
  const given = bearer(req);
  if (given !== '') {
    if (settings.token && same(given, settings.token)) return 'owner';
    const name = readers.whoIs(given);
    if (name) return name;
  }
  return settings.token && inSession(req) ? 'session' : null;
}

/** Whether a browser is asking for a page (its navigations say text/html; the lab's fetches don't). */
const wantsPage = (req) => String(req.headers.accept ?? '').includes('text/html');

/** The page's own files and nothing else: the build inlines nothing, and the only inline elements, the <style>s
 *  Angular's components add, carry this response's nonce. No frames, no referrer (a Dokci link in the address must
 *  never leak); the base is the dashboard's own (`<base href="/traces/">`). */
const csp = (nonce) => `default-src 'none'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'nonce-${nonce}'; `
  + "connect-src 'self'; img-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'";
const PAGE_HEADERS = { 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };

/** An HTML page, never cached (it names the hashed files of the build it came with), under a CSP of its own nonce. */
function page(res, status, html, headers = {}, nonce = randomBytes(16).toString('base64')) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...PAGE_HEADERS,
    'content-security-policy': csp(nonce), ...headers });
  res.end(html);
}
const note = (res, status, heading, text) => page(res, status, notePage(heading, text));

/** The dashboard, its nonce written where Angular and the CSP read it. */
function dashboard(res) {
  const nonce = randomBytes(16).toString('base64');
  page(res, 200, viewerPage(nonce), {}, nonce);
}

/** A built script or style: named by its content's hash, so cached for good (the note's own style, unhashed, is
 *  asked again each time). Public: it holds no trace. */
function serveAsset(res, name) {
  const file = asset(name);
  if (!file) return answer(res, 404, 'no such file');
  const cache = file.hashed ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'content-type': file.type, 'cache-control': cache, 'x-content-type-options': 'nosniff' });
  res.end(file.body);
}

/** The body, up to `most` bytes (null past it). */
function bodyOf(req, most) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > most) { resolve(null); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function cors(req) {
  const origin = req.headers.origin ?? '';
  return settings.origins.has(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};
}

function answer(res, status, body, headers = {}) {
  const json = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'content-type': json ? 'application/json' : Buffer.isBuffer(body) ? 'application/gzip' : 'text/plain',
    'cache-control': 'no-store', ...headers,
  });
  res.end(json ? JSON.stringify(body) : body);
}

async function upload(req, res) {
  const headers = cors(req);
  if (!settings.origins.has(req.headers.origin ?? '')) return answer(res, 403, 'not from the game', headers);
  if (Number(req.headers['content-length'] ?? 0) > settings.maxBytes) return answer(res, 413, 'over its most', headers);
  if (uploading >= AT_ONCE) return answer(res, 503, 'busy', { ...headers, 'retry-after': '5' });
  if (!allowed(addressOf(req), req.headers.origin)) return answer(res, 429, 'too many', headers);
  uploading++;
  try {
    const body = await bodyOf(req, settings.maxBytes);
    if (!body) return answer(res, 413, 'over its most', headers);
    let header;
    try { header = headerOf(gunzipSync(body, { maxOutputLength: MAX_UNPACKED })); } catch (e) {
      return answer(res, 400, `not a trace: ${e.message}`, headers);
    }
    const code = newCode();
    const meta = metaOf(code, header, body.length);
    // (the gzip first, its line after: a line is never without its file, unless pruned under a reader)
    await writeFile(fileOf(code), body);
    write(db, () => keepLine(meta));
    log('trace', code, `${body.length} B`, meta.commit, meta.scene, meta.why);
    if (diskUsed() > settings.diskMax) await prune();
    trusted.sent(addressOf(req), 'trace');
    return answer(res, 201, { code }, headers);
  } finally {
    uploading--;
  }
}

/** A bug report (reports.mjs): its JSON from the game's own pages, checked against every limit, then kept. */
async function reportUpload(req, res) {
  const headers = cors(req);
  if (!settings.origins.has(req.headers.origin ?? '')) return answer(res, 403, 'not from the game', headers);
  if (Number(req.headers['content-length'] ?? 0) > settings.reportMaxBytes) {
    return answer(res, 413, 'over its most', headers);
  }
  if (uploading >= AT_ONCE) return answer(res, 503, 'busy', { ...headers, 'retry-after': '5' });
  const allowed = reports.allowed(addressOf(req));
  if (!allowed.ok) {
    const retry = String(Math.ceil(allowed.retryMs / 1000));
    // (the browser lets the page read retry-after only if it's exposed)
    return answer(res, 429, allowed.why, { ...headers, 'retry-after': retry, 'access-control-expose-headers': 'retry-after' });
  }
  uploading++;
  try {
    const body = await bodyOf(req, settings.reportMaxBytes);
    if (!body) return answer(res, 413, 'over its most', headers);
    let json;
    try { json = JSON.parse(body.toString('utf8')); } catch { return answer(res, 400, 'not JSON', headers); }
    const checked = reports.check(json);
    if (checked.error) return answer(res, 400, checked.error, headers);
    const code = await reports.keep(checked.report, checked.picture);
    trusted.sent(addressOf(req), 'report');
    return answer(res, 201, { code }, headers);
  } finally {
    uploading--;
  }
}

/** A heartbeat (stats.mjs): its JSON from the game's own pages, a plain request (no preflight), counted. */
async function beat(req, res) {
  const headers = cors(req);
  const origin = req.headers.origin ?? '';
  if (!settings.origins.has(origin)) return answer(res, 403, 'not from the game', headers);
  if (Number(req.headers['content-length'] ?? 0) > BEAT_MAX_BYTES) return answer(res, 413, 'over its most', headers);
  const address = addressOf(req);
  const allowed = stats.allowed(address);
  if (!allowed.ok) return answer(res, 429, allowed.why, headers);
  const body = await bodyOf(req, BEAT_MAX_BYTES);
  if (!body) return answer(res, 413, 'over its most', headers);
  let json;
  try { json = JSON.parse(body.toString('utf8')); } catch { return answer(res, 400, 'not JSON', headers); }
  const checked = checkBeat(json);
  if (checked.error) return answer(res, 400, checked.error, headers);
  if (!stats.take(checked.beat, origin, address)) return answer(res, 429, 'too many players from here', headers);
  return answer(res, 204, '', headers);
}

/** A co-op room's event (stats.mjs ROOM_EVENTS) from its host's game: a plain request as a beat is, counted. */
async function roomEvent(req, res) {
  const headers = cors(req);
  const origin = req.headers.origin ?? '';
  if (!settings.origins.has(origin)) return answer(res, 403, 'not from the game', headers);
  const length = Number(req.headers['content-length'] ?? 0);
  if (length > ROOM_EVENT_MAX_BYTES) return answer(res, 413, 'over its most', headers);
  const allowed = stats.roomAllowed(addressOf(req));
  if (!allowed.ok) return answer(res, 429, allowed.why, headers);
  const body = await bodyOf(req, ROOM_EVENT_MAX_BYTES);
  if (!body) return answer(res, 413, 'over its most', headers);
  let json;
  try { json = JSON.parse(body.toString('utf8')); } catch { return answer(res, 400, 'not JSON', headers); }
  const checked = checkRoomEvent(json);
  if (checked.error) return answer(res, 400, checked.error, headers);
  stats.takeRoom(checked.event, origin);
  return answer(res, 204, '', headers);
}

/** The players' sums over the last `days` days (1 to the days kept; 30 by default). */
function statsRead(res, url) {
  const asked = Number(url.searchParams.get('days') ?? 30);
  const days = Math.min(settings.stats.keepDays, Math.max(1, Math.floor(asked) || 30));
  return answer(res, 200, stats.read(days));
}

/** What reading asks of the reports: the list, a report whole, its picture. */
async function reportRead(res, url, path) {
  if (path === '/traces/reports') return answer(res, 200, reports.list(url));
  const name = decodeURIComponent(path.slice('/traces/reports/'.length)).toUpperCase();
  const pictured = name.endsWith('.JPG');
  const code = pictured ? name.slice(0, -4) : name;
  if (!CODE.test(code)) return answer(res, 404, 'not a code');
  if (!pictured) {
    const report = reports.whole(code);
    return report ? answer(res, 200, report) : answer(res, 404, 'no such report');
  }
  const picture = await reports.picture(code);
  if (!picture) return answer(res, 404, 'no such picture');
  res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
    'content-disposition': `inline; filename="${code}.jpg"` });
  res.end(picture);
}

/** Whether a trace's line holds `q` (the page's filter: any of its build, scene, why, GPU, quality or code). */
function holds(meta, q) {
  const fields = [meta.code, meta.commit, meta.pr ? `#${meta.pr}` : '', meta.bundle, meta.scene, meta.why, meta.gpu,
    meta.quality];
  return fields.some((field) => String(field).toLowerCase().includes(q));
}

/** The list, newest first: `build` keeps a commit's (or a bundle's, or a PR's) alone, `q` those whose line holds it,
 *  `limit` so many from the `offset`th newest (the page asks for them a page at a time). */
function list(url) {
  const build = url.searchParams.get('build') ?? '';
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  const limit = Math.min(500, Number(url.searchParams.get('limit')) || 50);
  const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
  const all = lines().reverse()
    .filter((m) => !build || m.commit.startsWith(build) || m.bundle === build || String(m.pr) === build.replace(/^#/, ''))
    .filter((m) => !q || holds(m, q));
  return { traces: all.slice(offset, offset + limit), total: all.length };
}

/** What's kept, all of it (the list is a page at a time): counts, sizes, ages, builds, and the disk's budget. */
function summary() {
  const metas = lines();
  const diskBytes = diskUsed();
  const tally = (key) => metas.reduce((counts, m) => ({ ...counts, [m[key]]: (counts[m[key]] ?? 0) + 1 }), {});
  return {
    count: metas.length,
    bytes: metas.reduce((sum, m) => sum + m.bytes, 0),
    diskBytes,
    oldest: metas[0]?.at ?? null,
    newest: metas[metas.length - 1]?.at ?? null,
    builds: new Set(metas.map((m) => m.commit || m.bundle).filter(Boolean)).size,
    prs: new Set(metas.map((m) => m.pr).filter(Boolean)).size,
    scenes: tally('scene'),
    whys: tally('why'),
    keepDays: settings.keepDays,
    diskMax: settings.diskMax,
    diskFull: settings.diskMax ? diskBytes / settings.diskMax : 0,
  };
}

async function read(res, code) {
  if (!db.prepare('SELECT 1 FROM traces WHERE code = ?').get(code)) return answer(res, 404, 'no such trace');
  let gzip;
  try {
    gzip = await readFile(fileOf(code));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // (the other copy pruned it between the line read and the file)
    return answer(res, 404, 'no such trace');
  }
  return answer(res, 200, gzip, {
    'x-trace-code': code, 'content-disposition': `attachment; filename="${code}.lspt.gz"`,
  });
}

/** A Dokci link (`?dokci_link=`): signs the browser in for a session and drops the link from the address. A page
 *  that moves on to /traces, not a 303: the link is opened from Dokci, another site, and a browser sends no
 *  SameSite=Strict cookie on a redirect that navigation began (Chrome showed "Not signed in"); the page's own
 *  refresh is a navigation from this site, which does. */
function signIn(req, res, path, link) {
  if (!linkHolds(req, path, link)) {
    return note(res, 401, 'Link expired', 'This sign-in link has expired, was already used or is invalid. Open the traces again from Dokci.');
  }
  log('signed in', addressOf(req));
  page(res, 200, notePage('Signed in', 'Opening the traces...', '/traces'), { 'set-cookie': sessionCookie() });
}

async function handle(req, res) {
  const url = new URL(req.url ?? '/', 'http://x');
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/traces/health') return answer(res, 200, 'ok', cors(req));
  if (req.method === 'GET' && path === '/traces/online') {
    return answer(res, 200, { online: stats.onlineNow().live }, cors(req));
  }
  if (req.method === 'OPTIONS' && path === '/traces') {
    return answer(res, 204, '', { ...cors(req), 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' });
  }
  if (req.method === 'POST' && path === '/traces') return upload(req, res);
  if (req.method === 'OPTIONS' && path === '/traces/reports') {
    return answer(res, 204, '', { ...cors(req), 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' });
  }
  if (req.method === 'POST' && path === '/traces/reports') return reportUpload(req, res);
  if (req.method === 'POST' && path === '/traces/beat') return beat(req, res);
  if (req.method === 'POST' && path === '/traces/room') return roomEvent(req, res);
  const readersPath = path === '/traces/readers' || path.startsWith('/traces/readers/');
  const trustedPath = path === '/traces/trusted' || path.startsWith('/traces/trusted/');
  if ((readersPath || trustedPath) && !(req.method === 'GET' && PAGES.has(path) && wantsPage(req) && pageBuilt())) {
    // (the owner's alone: never a reader's token)
    if (!settings.token) return answer(res, 503, 'no TRACES_TOKEN set: no one manages readers or addresses');
    if (!owner(req)) return answer(res, 401, "the owner's token or session, please");
    return readersPath ? readers.route(req, res, path, answer) : trusted.route(req, res, path, url, answer);
  }
  if (req.method !== 'GET' || !path.startsWith('/traces')) return answer(res, 404, 'not here');
  const file = /^\/traces\/([^/]+\.(?:js|css))$/.exec(path);
  if (file) return serveAsset(res, file[1]);
  const browsing = PAGES.has(path) && wantsPage(req) && pageBuilt();
  if (!readingOn()) {
    return browsing ? note(res, 503, 'Reading is off', 'The traces service has no token set, so nothing can read them.')
      : answer(res, 503, 'reading is off: no TRACES_TOKEN set');
  }
  const link = url.searchParams.get('dokci_link');
  if (path === '/traces' && link !== null) {
    // (signed by the owner's token alone: with none set there is no key, and a reader's never signs one)
    if (!settings.token) {
      return pageBuilt() ? note(res, 503, 'Sign-in is off', 'The traces service has no token set, so Dokci can\'t sign in.')
        : answer(res, 503, 'sign-in is off: no TRACES_TOKEN set');
    }
    return pageBuilt() ? signIn(req, res, path, link) : answer(res, 503, 'the page was not built');
  }
  const who = reader(req);
  if (!who) {
    return browsing ? note(res, 401, 'Not signed in', 'Open the traces from Dokci: its link signs this browser in.')
      : answer(res, 401, 'the token, please');
  }
  // (by the reader's name, never the token: who read what, for a reader's token to be revoked on)
  log('read', who, path);
  if (!OWNERS.has(who) && (browsing || !readerMayRead(path))) {
    return answer(res, 403, "a reader's token reads the traces and the bug reports alone");
  }
  if (browsing) return dashboard(res);
  if (path === '/traces') return answer(res, 200, list(url));
  if (path === '/traces/summary') return answer(res, 200, summary());
  if (path === '/traces/stats') return statsRead(res, url);
  if (path === '/traces/reports' || path.startsWith('/traces/reports/')) return reportRead(res, url, path);
  if (path === '/traces/latest') {
    const newest = db.prepare('SELECT code FROM traces ORDER BY at DESC, code DESC LIMIT 1').get()?.code;
    return newest ? read(res, newest) : answer(res, 404, 'none kept');
  }
  const code = decodeURIComponent(path.slice('/traces/'.length)).toUpperCase();
  return CODE.test(code) ? read(res, code) : answer(res, 404, 'not a code');
}

/** What a trace takes on the disk: its gzip and its line. */
const onDisk = (meta) => meta.bytes + Buffer.byteLength(JSON.stringify(meta));

/** A trace's line kept (in a write transaction); one already kept stays as it is. */
function keepLine(meta) {
  db.prepare('INSERT OR IGNORE INTO traces (code, at, disk, meta) VALUES (?, ?, ?, ?)')
    .run(meta.code, meta.at, onDisk(meta), JSON.stringify(meta));
}

/** Every trace's line, oldest first (2,500 at most: what DISK_MAX holds). */
const lines = () => db.prepare('SELECT meta FROM traces ORDER BY at, code').all().map((row) => JSON.parse(row.meta));

/** What the traces take on the disk, by their lines. */
const diskUsed = () => Number(db.prepare('SELECT COALESCE(SUM(disk), 0) AS sum FROM traces').get().sum);

/** Drops what's older than KEEP_DAYS, then the oldest till the disk holds under DISK_MAX: the lines in one write
 *  (so two copies pruning at once drop each once), their files after. */
async function prune() {
  const oldest = new Date(Date.now() - settings.keepDays * 86_400_000).toISOString();
  const dropped = write(db, () => {
    let disk = diskUsed();
    const codes = [];
    for (const row of db.prepare('SELECT code, at, disk FROM traces ORDER BY at, code').all()) {
      if (row.at >= oldest && disk <= settings.diskMax) break;
      codes.push(row.code);
      disk -= Number(row.disk);
    }
    const drop = db.prepare('DELETE FROM traces WHERE code = ?');
    for (const code of codes) drop.run(code);
    return codes;
  });
  for (const code of dropped) {
    await rm(fileOf(code), { force: true });
    log('dropped', code);
  }
  for (const [address, times] of sent) if (!times.some((t) => Date.now() - t < 86_400_000)) sent.delete(address);
}

/** The lines kept as files beside their gzips before the database (`<code>.json`), and any an older copy of the
 *  service still wrote while this one started beside it: taken in once, their files then removed. */
async function takeInLineFiles() {
  for (const name of await readdir(settings.data)) {
    if (!/^[0-9A-Z]{4}-[0-9A-Z]{4}\.json$/.test(name)) continue;
    try {
      const meta = JSON.parse(await readFile(join(settings.data, name), 'utf8'));
      meta.bytes = (await stat(fileOf(meta.code))).size;
      write(db, () => keepLine(meta));
    } catch { /* half written, or its gzip gone: its line left out */ }
    await rm(join(settings.data, name), { force: true });
  }
}

/** The database opened (made the first time), the old line files taken in, then pruned. */
async function load() {
  await mkdir(settings.data, { recursive: true });
  db = openStore(settings.data);
  await takeInLineFiles();
  await prune();
}

/** The service on `port` (0: any; its PORT by default), `overrides` over the environment's settings (`DATA`,
 *  `ORIGINS`... as named there); resolves to its server once it listens. */
export async function start(port, overrides = {}) {
  settings = settingsFrom({ ...env, ...overrides });
  sent.clear();
  usedLinks.clear();
  await load();
  reports = reportsService(settings, { log, newCode, db });
  await reports.load();
  readers = readersService({ log, db });
  // (every limit asks settings.trusted as it counts: the setting's addresses, and the database's)
  trusted = trustedService({ log, db, fromSetting: settings.trusted, addressOf });
  settings.trusted = trusted;
  stats = statsService(settings, { log, db });
  await stats.load();
  const http = createServer((req, res) => {
    handle(req, res).catch((e) => { log('error', e); if (!res.headersSent) answer(res, 500, 'error'); else res.end(); });
  });
  http.requestTimeout = 30_000;
  const timer = setInterval(() => { void prune(); void reports.prune(); void stats.prune(); trusted.prune(); }, PRUNE_EVERY);
  timer.unref();
  const store = db;
  http.on('close', () => {
    clearInterval(timer);
    store.close();
  });
  await new Promise((resolve) => http.listen(port ?? settings.port, resolve));
  const count = db.prepare('SELECT COUNT(*) AS n FROM traces').get().n;
  log(`traces on :${http.address().port}, ${count} kept (${Math.round(diskUsed() / 1024)} KB), reading ${readingOn() ? 'on' : 'off'}, `
    + `${readers.list().length} reader(s)`);
  return http;
}
