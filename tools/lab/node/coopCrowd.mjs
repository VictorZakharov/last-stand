// Keep allocation profiling on both pages outside the timed frames.
import { beginFrameTrace, threadTimes } from './frameThreads.mjs';
import { splitCpu, cpuParts } from './turnCpu.mjs';
import { responses } from './coopResponse.mjs';

/** The same three opt-in scenarios exposed by the page. */
export const crowds = ['crowd72', 'crowd500', 'crowd1000'];
const TAIL = 60;

/** Count V8's estimated allocation bytes once for each stack inside guest world ingestion or playback. */
export function worldBytes(node, sites = new Map(), world = false) {
  const { url, functionName } = node.callFrame;
  const inside = world || (url.includes('/net/sync.ts') && ['playWorld', 'onWorld'].includes(functionName));
  let bytes = inside ? node.selfSize : 0;
  if (bytes) {
    const name = functionName || '(anonymous)';
    sites.set(name, (sites.get(name) ?? 0) + bytes);
  }
  for (const child of node.children) bytes += worldBytes(child, sites, inside);
  return bytes;
}

/** Separate work on Chrome's main thread from time waiting for it. Each mark belongs to the host only. */
export function hostCost({ marks, sections, events }, expected) {
  const frames = threadTimes(marks, [], true);
  const parts = splitCpu([...marks, ...sections]);
  if (frames.length !== expected || parts.size !== expected ||
      frames.some((row, i) => (row.cpu === null && !row.overrun) || row.label !== String(i))) {
    throw new Error('incomplete host frame clocks');
  }
  const time = (row, name) => parts.get(row.label).times.get(name);
  const sent = frames.filter(row => time(row, 'snapshot') !== undefined);
  if (sent.length < expected / 5 || sent.some(row => time(row, 'send') === undefined)) {
    throw new Error('missing host snapshots or handoffs');
  }
  const valid = frames.filter(row => !row.overrun);
  if (!valid.length || !sent.some(row => !row.overrun)) throw new Error('no usable host CPU clocks');
  const stats = values => {
    if (!values.length) return 'unavailable';
    values.sort((a, b) => a - b);
    return [0.5, 0.95, 0.99, 1].map(q => (values[Math.ceil(values.length * q) - 1] / 1000).toFixed(2)).join('/');
  };
  const desc = (name, rows, read) => name + ' ' + stats(rows.filter(r => !r.overrun).map(read));
  const pauses = events.filter(e => (e.name === 'MajorGC' || e.name === 'MinorGC') &&
    e.tdur >= 500 && e.tdur <= e.dur &&
    frames.some(r => r.pid === e.pid && r.tid === e.tid && e.ts >= r.from && e.ts + e.dur <= r.to));
  const gc = kind => pauses.filter(e => e.name === kind);
  const lines = [
    'host ' + expected + ' frames, ' + sent.length + ' snapshots, p50/p95/p99/max ms',
    'elapsed ' + stats(frames.map(r => r.elapsed)), desc('thread', valid, r => r.cpu),
    'invalid CPU clocks ' + (frames.length - valid.length),
    desc('snapshot CPU', sent, r => time(r, 'snapshot')),
    desc('send CPU', sent, r => time(r, 'send')),
  ];
  // splitCpu subtracts nested work. Count the whole pose once and show which path did it.
  const phases = ['display pose', 'pose local', 'pose apply', 'pose matrices', 'pose send'];
  const cost = row => phases.reduce((sum, part) => sum + (time(row, part) ?? 0), 0);
  const posed = frames.filter(row => time(row, 'display pose') !== undefined);
  if (posed.length !== expected) throw new Error('missing partner pose clocks');
  lines.push(desc('partner CPU', posed, cost));
  for (const name of phases.slice(1)) {
    const active = posed.filter(row => time(row, name) !== undefined);
    if (active.length) lines.push(desc(name + ' x' + active.length, active, row => time(row, name)));
  }
  const groups = [
    ['hero', 'player', 'hero solve', 'hero cloth', 'hero legs'],
    ['renderer', 'bridge', 'place', 'draws', 'bodies', 'engine'],
  ];
  for (const [name, ...keys] of groups) {
    lines.push(desc(name, valid, row => keys.reduce((sum, key) => sum + (time(row, key) ?? 0), 0)));
    for (const key of keys) lines.push(desc(key, valid, row => time(row, key) ?? 0));
  }
  lines.push(desc('panels', valid, row => time(row, 'panels') ?? 0));
  const prep = valid.filter(r => time(r, 'prepare') >= 250);
  lines.push('scene preparation CPU >= 0.25 ms ' + (prep.map(r =>
    '#' + r.label + ' ' + (time(r, 'prepare') / 1000).toFixed(2)).join(', ') || 'none'));
  const peaks = key => [...(key === 'cpu' ? valid : frames)].sort((a, b) => b[key] - a[key]).slice(0, 3);
  const slowPose = valid.reduce((a, b) => cost(a) >= cost(b) ? a : b);
  lines.push('GC events >= 0.5 ms CPU, major ' + gc('MajorGC').length + ', minor ' + gc('MinorGC').length +
    ', peak ' + (pauses.reduce((max, e) => Math.max(max, e.tdur), 0) / 1000).toFixed(2) + ' ms');
  const text = [...new Set([...peaks('elapsed'), ...peaks('cpu'), slowPose])].map(frame =>
    '  host #' + frame.label + ' elapsed ' + (frame.elapsed / 1000).toFixed(2) + ', thread ' +
    (frame.overrun ? 'unavailable (clock exceeds elapsed)' :
      (frame.cpu / 1000).toFixed(2) + ' ms, ' + cpuParts(parts.get(frame.label), events)));
  return [lines.join(', '), ...text].join('\n');
}

/** V8 charges a sample to one leaf. Attribute builtins to the closest caller, and
 * stop at lab wrappers so the trace itself is never billed to the interrupted game. */
export function hostBytes(root) {
  const sites = new Map(), paths = new Map();
  let total = 0, game = 0;
  function visit({ callFrame: { url, functionName, lineNumber }, selfSize, children }, owner, caller) {
    const source = url.split('?')[0];
    if (source.includes('/tools/lab/')) owner = caller = '';
    if (source.includes('/src/')) {
      caller = owner;
      owner = source.split('/src/').at(-1) + ':' + (lineNumber + 1) + ' ' + (functionName || '(anonymous)');
    }
    total += selfSize;
    if (owner && selfSize) {
      game += selfSize;
      sites.set(owner, (sites.get(owner) ?? 0) + selfSize);
      const path = owner + (caller ? ' from ' + caller : '');
      paths.set(path, (paths.get(path) ?? 0) + selfSize);
    }
    for (const child of children) visit(child, owner, caller);
  }
  visit(root, '', '');
  return { total, game, sites, paths };
}

function hostReport(root) {
  const { total, game, sites, paths } = hostBytes(root);
  if (!game) throw new Error('missing host game allocation samples');
  const top = map => [...map].sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([site, bytes]) => Math.round(bytes / TAIL) + ' ' + site).join(', ');
  return 'host sampled bytes/frame over ' + TAIL + ' frames, page ' + Math.round(total / TAIL) +
    ', game ' + Math.round(game / TAIL) + '\n  host sites ' + top(sites) + '\n  host callers ' + top(paths);
}

/** Keep the same input sequence throughout and include objects that die during the sample. */
export async function runCrowd(pair, guest, name, total, traced = 0) {
  console.error(`coop ${name}: ${total - TAIL} frames then ${TAIL} allocation frames`);
  const finish = traced && await beginFrameTrace(pair.pages[0], true, { slices: true });
  let trace;
  try { await pair.run(total - TAIL, name); }
  finally { if (finish) trace = await finish(); }
  const report = trace ? hostCost(trace, traced - TAIL) + '\n' : '';
  const pages = traced ? [guest, pair.pages[0]] : [guest];
  const sessions = [];
  try {
    for (const page of pages) sessions.push(await page.context().newCDPSession(page));
    await Promise.all(sessions.map(session => session.send('HeapProfiler.startSampling', {
      samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true,
    })));
    await pair.run(TAIL, name);
    const [{ profile }, host] = await Promise.all(sessions.map(session => session.send('HeapProfiler.stopSampling')));
    const sites = new Map();
    const bytes = worldBytes(profile.head, sites);
    const top = [...sites].sort((a, b) => b[1] - a[1]).slice(0, 6);
    return report + (host ? hostReport(host.profile.head) + '\n' : '') +
      `${name} guest world allocations over ${TAIL} frames (sampled): ${bytes} bytes` +
      top.map(([fn, size]) => `, ${fn} ${size}`).join('');
  } finally {
    await Promise.all(sessions.map(session => session.detach()));
  }
}

function times(values) {
  if (!values.length) return 'no samples';
  values.sort((a, b) => a - b);
  return [0.5, 0.95, 1].map(q => values[Math.ceil(values.length * q) - 1].toFixed(2)).join(' / ');
}

/** Catch an empty, unacknowledged or undrawn fight instead of rewarding a missing workload. */
export function crowdCost(name, host, guest, frameMs) {
  const size = Number(name.slice(5));
  const h = host.slice(0, -TAIL), g = guest.slice(0, -TAIL);
  const rows = g.map(s => s.crowd);
  const updates = rows.filter(r => r.count);
  const replies = [...responses(h, g, frameMs), ...responses(g, h, frameMs)];
  const hits = rows.reduce((n, r) => n + r.hits, 0);
  const pending = Math.max(0, ...updates.map(r => r.pending));
  const failures = [];
  for (const [role, samples] of [['host', h], ['guest', g]]) {
    const sizes = new Set(samples.map(s => s.crowd.size));
    if (sizes.size !== 1 || !sizes.has(size)) failures.push(`${role} saw ${[...sizes]} foes`);
    if (samples.some(s => !s.roots?.partner || !(s.crowd.elapsed > 0))) failures.push(`${role} missed a draw`);
  }
  if (rows.length < 300 || updates.length < 70 || !updates.some(r => r.applied > 0)) {
    failures.push(`${updates.length} updates in ${rows.length} frames`);
  }
  if (replies.length !== 12) failures.push(`${replies.length} of 12 responses`);
  if (!pending || hits < 100) failures.push(`${hits} hits, peak ${pending} pending`);
  console.error([`${name}: ${hits} hits, ${pending} pending, ${replies.length} starts`, ...failures].join(', '));
  return { problems: failures, line: `${size} foes, ${updates.length} guest update frames (median / p95 / max, ms), ` +
    `apply ${times(updates.map(r => r.applied))}, world ${times(updates.map(r => r.work))}, ` +
    `guest frame ${times(rows.map(r => r.elapsed))}, host frame ${times(h.map(s => s.crowd.elapsed))}, ` +
    `input to partner draw ${times(replies)}` };
}
