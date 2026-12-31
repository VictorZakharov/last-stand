// `lab trace`: a performance trace a slow game sent, fetched from the traces service (server/traces) and read as the
// perf overlay's report reads (src/perf/traceReport.ts). The token comes from `tools/lab/traces.env` (never in the
// repo; the owner keeps it, as Dokci's LS_TRACES_TOKEN), or TRACES_TOKEN in the environment. Each trace fetched is
// kept in tools/lab/out/traces/<code>.lspt.gz, read again from there without the server.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { decodeTrace, traceParts } from '../../../src/perf/traceFormat.ts';
import { traceReport } from '../../../src/perf/traceReport.ts';
import { labError } from './errors.mjs';
import { packingsCompared } from './tracePacking.mjs';
import { OUT } from './paths.mjs';

const ENV_FILE = resolve(import.meta.dirname, '../traces.env');
const DEFAULT_SERVER = 'https://ls.wellscoped.dev';
const KEPT = join(OUT, 'traces');

/** `KEY=value` lines of the env file (none: an empty object). */
export function readEnvFile(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trimStart().startsWith('#')) values[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return values;
}

function settings(options) {
  const file = existsSync(ENV_FILE) ? readEnvFile(readFileSync(ENV_FILE, 'utf8')) : {};
  const server = (options.server ?? process.env.TRACES_SERVER ?? file.TRACES_SERVER ?? DEFAULT_SERVER).replace(
    /\/+$/,
    ''
  );
  const token = process.env.TRACES_TOKEN ?? file.TRACES_TOKEN ?? '';
  return { server, token };
}

/** A GET of the service with the token; the response, or a lab error that says what to do. */
async function get(path, { server, token }) {
  if (!token) throw labError(`lab trace needs the token: TRACES_TOKEN=... in ${ENV_FILE} (ask the owner)`);
  const response = await fetch(`${server}${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (response.status === 401) throw labError('the traces service turned the token away');
  if (!response.ok) throw labError(`the traces service answered ${response.status}: ${await response.text()}`);
  return response;
}

/** A trace's bytes unpacked: gzipped (as sent) or not (as packed). */
export function unpacked(bytes) {
  return bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
}

/** A trace saved as a file: as sent (.lspt.gz), as packed (.lspt), or as the stalls tool reads it off a page
 *  (`--read "window.__traceNow()"`: a JSON string of its packed bytes in base64). */
export function bytesOfFile(path) {
  const bytes = readFileSync(path);
  if (!path.endsWith('.json')) return bytes;
  return Buffer.from(JSON.parse(bytes.toString('utf8')), 'base64');
}

/** What each part of a trace weighs, gzipped alone and in all: the header, and each column by kind, heaviest first. */
export function sizesOf(bytes, code = '') {
  const raw = unpacked(bytes);
  const { header, columns } = traceParts(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  const whole = gzipSync(raw).length;
  const rows = [
    { name: 'header (JSON)', kind: '', bytes: header },
    ...columns,
  ].map(({ name, kind, bytes: part }) => ({ name, kind, raw: part.length, gz: gzipSync(part).length }));
  const frames = columns.length ? columns[0].bytes.length / (columns[0].kind === 'ms' ? 2 : 1) : 0;
  const lines = [
    `${code || 'trace'}: ${frames} frames, ${kb(raw.length)} packed, ${kb(whole)} gzipped in all `
      + `(${(whole / Math.max(1, frames)).toFixed(2)} B a frame)`,
    'each part gzipped alone (raw -> gzipped, its share of their sum):',
  ];
  const sum = rows.reduce((total, row) => total + row.gz, 0);
  for (const row of rows.sort((a, b) => b.gz - a.gz)) {
    const share = `${((100 * row.gz) / sum).toFixed(1)}%`;
    const sizes = `${kb(row.raw).padStart(9)} -> ${kb(row.gz).padStart(8)}`;
    lines.push(`  ${row.name.padEnd(16)} ${row.kind.padEnd(4)} ${sizes}  ${share}`);
  }
  lines.push(...packingsCompared(decodeTrace(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength))));
  return lines.join('\n');
}

/** The trace's report, from its bytes as sent. */
export function reportOf(bytes, code = '') {
  const raw = unpacked(bytes);
  return traceReport(decodeTrace(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)), code).join('\n');
}

const listLine = (t) =>
  `${t.code}  ${t.at}  ${t.commit}${t.pr ? ` PR #${t.pr}` : ''}  ${t.scene}/${t.why}  ${t.frames} frames  `
  + `${Math.round(t.bytes / 1024)} KB  ${t.quality}  ${t.gpu}`;

/** Runs `lab trace`; its exit code. */
export async function runTrace(options) {
  if (options.file) {
    const bytes = bytesOfFile(resolve(options.file));
    console.log(options.sizes ? sizesOf(bytes) : reportOf(bytes));
    return 0;
  }
  const where = settings(options);
  if (options.list) {
    const query = new URLSearchParams({
      // (a search reads every trace kept, as many as the service gives at once)
      limit: options.find ? '500' : '100',
      ...(options.build ? { build: options.build } : {}),
      ...(options.find ? { q: options.find } : {}),
    });
    const { traces, total } = await (await get(`/traces?${query}`, where)).json();
    const asked = `${options.build ? ` from ${options.build}` : ''}${options.find ? ` with "${options.find}"` : ''}`;
    console.log(`${total} traces kept${asked}, newest first:`);
    for (const t of traces) console.log(`  ${listLine(t)}`);
    return 0;
  }
  let code = options._[0]?.toUpperCase();
  if (!code && options.build) {
    const { traces } = await (
      await get(`/traces?${new URLSearchParams({ build: options.build, limit: '1' })}`, where)
    ).json();
    if (!traces.length) throw labError(`no trace kept from ${options.build}`);
    code = traces[0].code;
  }
  if (!code && !options.latest) throw labError('lab trace needs a code, --latest, --build <sha>, --list or --file');
  const cached = code && join(KEPT, `${code}.lspt.gz`);
  let bytes;
  if (cached && existsSync(cached)) bytes = readFileSync(cached);
  else {
    const response = await get(code ? `/traces/${encodeURIComponent(code)}` : '/traces/latest', where);
    code ??= response.headers.get('x-trace-code') ?? 'latest';
    bytes = Buffer.from(await response.arrayBuffer());
    mkdirSync(KEPT, { recursive: true });
    writeFileSync(join(KEPT, `${code}.lspt.gz`), bytes);
  }
  console.log(options.sizes ? sizesOf(bytes, code) : reportOf(bytes, code));
  console.log(`(kept in ${join(KEPT, `${code}.lspt.gz`)}: --file reads it again without the server)`);
  return 0;
}
