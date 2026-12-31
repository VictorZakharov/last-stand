// `lab recorder`'s check of the pause menu's Send last minute (src/ui/recordingTab.ts): the last minute as the
// recorder holds it, sent at the player's press with nothing found slow. From the owner: "we need a new PR to send
// report, even if no slowdowns were found (but something weird like blank screen happened), from the pause menu,
// because we captured the loading sequence, there is value in that". The real button is pressed with the automatic
// reports Off and the day's client quota spent, its first post refused and its second sent to the lab's own traces
// service, and the body it sent is read: asked for, with frames, the boot's steps and a note planted among the
// engine's (what a blank screen's stretch would be). No test upload reaches production: every trace POST is
// redirected, and the page's own fetch put back after.
import { realWait, type Lab, type Report } from './lab';
import { recorder } from '../../../src/perf/recorder';
import { MOST_A_DAY, setTraceConsent, traceConsent } from '../../../src/perf/consent';
import { decodeTrace, type Trace } from '../../../src/perf/traceFormat';
import { traceReport } from '../../../src/perf/traceReport';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { pauseTab } from '../../../src/ui/menus';
import { G } from '../../../src/state';

/** the note planted among the engine's boot notes, which the sent trace must carry */
const PLANTED = '(lab: a note planted among the boot\'s, as a stretch shown with draws left out is)';
/** where the automatic reports' choice and counts are kept */
const POLICY_KEY = 'last-stand-perf-traces';
/** the most turns a send is waited for: compression and HTTP run on the browser's own time */
const WAIT_TURNS = 1000;

const button = (id: string): HTMLButtonElement => document.getElementById(id)! as HTMLButtonElement;
const note = (): string => document.getElementById('recording-note')!.textContent ?? '';
const shown = (id: string): boolean => !button(id).classList.contains('hidden');

/** What a trace sent by Send last minute must be: asked for, with frames and the boot's steps, the planted note
 *  among them, and read by `lab trace` as sent from the pause menu. */
export function askedProblems(trace: Trace): string[] {
  const problems: string[] = [];
  const { reason, game, frames } = trace.header;
  if (reason.why !== 'asked') problems.push(`the sent trace's reason is "${reason.why}", not "asked"`);
  if (!reason.found) problems.push('the sent trace doesn\'t say what the detector had found');
  if (frames < 1) problems.push('the sent trace has no frames');
  const steps = String(game.bootSteps ?? '');
  const others = steps.split(' | ').filter((step) => step && !step.includes(PLANTED));
  if (!steps.includes(PLANTED)) problems.push('the sent trace lost the engine\'s boot note');
  if (!others.length) problems.push('the sent trace has none of the boot\'s own steps');
  const said = traceReport(trace).find((line) => line.startsWith('Sent because:')) ?? '';
  if (!said.includes('sent the last minute from the pause menu')) {
    problems.push(`the report doesn't say it was asked for: "${said}"`);
  }
  return problems;
}

/** The recording row as it stands: its buttons shown, its note, and whether the recorder records. */
function tabSaid(): string {
  const ids = ['btn-recording', 'btn-recording-send', 'btn-recording-discard', 'btn-report-now'];
  const buttons = ids.filter(shown).map((id) => `${button(id).textContent}${button(id).disabled ? ' (disabled)' : ''}`);
  const recording = recorder.recordingSince() === null ? 'not recording' : 'recording';
  return `shown: ${buttons.join(', ') || 'no button'}; the tab says: ${note()}; ${recording}`;
}

/** Steps and lets the browser go until `done`: compression and HTTP use real tasks, not the lab's parked clock. */
async function waited(lab: Lab, done: () => boolean, what: string): Promise<void> {
  for (let turn = 0; turn < WAIT_TURNS && !done(); turn++) {
    await lab.step(1);
    await realWait(5);
  }
  if (!done()) throw new Error(`lab: send last minute: ${what} (${tabSaid()})`);
}

/** A gzipped body as its trace. */
async function traceIn(body: Uint8Array): Promise<Trace> {
  const stream = new Blob([body as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return decodeTrace(new Uint8Array(await new Response(stream).arrayBuffer()));
}

/** Whether Send last minute gives way to a recording: hidden from Start through Stop, and back once it's
 *  discarded, by the tab's own buttons. */
async function hiddenWhileRecording(lab: Lab): Promise<boolean> {
  await lab.clickOn(button('btn-recording'));
  const hidden = !shown('btn-report-now');
  await lab.step(3);
  await lab.clickOn(button('btn-recording'));
  await waited(lab, () => shown('btn-recording-discard'), 'Stop never showed Discard');
  const hiddenInReview = !shown('btn-report-now');
  await lab.clickOn(button('btn-recording-discard'));
  return hidden && hiddenInReview && shown('btn-report-now');
}

/** Check what Send last minute submitted from the pause menu. */
export async function reportNowSent(lab: Lab, server: string, canary: boolean): Promise<Report> {
  const problems: string[] = [];
  const lines: string[] = [];
  const preference = traceConsent();
  const savedPolicy = localStorage.getItem(POLICY_KEY);
  const pageFetch = window.fetch;
  const bodies: Uint8Array[] = [];
  const planted: [number, string] = [Math.round(performance.now()), PLANTED];
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (init?.method !== 'POST' || !url.endsWith('/traces')) return pageFetch.call(window, input, init);
    bodies.push(new Uint8Array(init.body as Uint8Array));
    if (bodies.length === 1) return new Response('', { status: 503 });
    return pageFetch.call(window, `${server}/traces`, init);
  };
  PIPELINES.notes.push(planted);
  try {
    // (the press alone is the consent: the automatic reports Off, and their day's count spent)
    setTraceConsent('off');
    const policy = JSON.parse(localStorage.getItem(POLICY_KEY)!);
    localStorage.setItem(POLICY_KEY, JSON.stringify({ ...policy, sent: Array(MOST_A_DAY).fill(Date.now()) }));
    // (a frame with no key first: the check before this one closed the menu by Escape in its last frame, and a
    // key held on from it is no new press)
    await lab.step(2);
    if (!G.paused) await lab.step(1, () => ({ keys: ['escape'] }));
    if (!G.paused) throw new Error('lab: send last minute: Escape did not open the pause menu');
    pauseTab('performance');
    await lab.step(2);
    // (first, so the tab's buttons are as its own presses leave them, whatever a check before this one did)
    if (!await hiddenWhileRecording(lab)) problems.push('Send last minute stayed shown while a recording ran');
    await lab.step(2);
    if (!shown('btn-report-now') || button('btn-report-now').disabled) {
      throw new Error(`lab: send last minute: its button is not shown and ready (${tabSaid()})`);
    }
    await lab.clickOn(button('btn-report-now'));
    await waited(lab, () => note().startsWith('Could not send'), 'the refused send was not reported');
    if (button('btn-report-now').disabled || !shown('btn-report-now'))
      problems.push('a refused send could not be tried again');
    await lab.clickOn(button('btn-report-now'));
    await waited(lab, () => note().startsWith('Report sent.'), 'the second press never sent the report');
    const code = /Code: ([A-Z0-9-]+)/.exec(note())?.[1];
    if (!code) problems.push('the send returned no report code');
    if (bodies.length !== 2) problems.push(`${bodies.length} traces were posted for two presses`);
    const trace = await traceIn(bodies[bodies.length - 1]);
    problems.push(...askedProblems(trace));
    if (traceConsent() !== 'off' || recorder.automaticSuppressed() || recorder.pending()) {
      problems.push('sending the last minute changed the saved choice or held the automatic reports');
    }
    const size = (bodies[bodies.length - 1].length / 1024).toFixed(1);
    lines.push(`Send last minute, the automatic reports Off and their day's count spent: ${trace.header.frames} `
      + `frames, ${size} KB, the detector had found ${trace.header.reason.found}; the boot's steps and the engine's `
      + `note in it; a refused send tried again; sent to the traces service: ${code}`);
    if (canary) lines.push(...canaries(trace, problems));
  } finally {
    window.fetch = pageFetch;
    const at = PIPELINES.notes.indexOf(planted);
    if (at >= 0) PIPELINES.notes.splice(at, 1);
    setTraceConsent(preference);
    if (savedPolicy === null) localStorage.removeItem(POLICY_KEY);
    else localStorage.setItem(POLICY_KEY, savedPolicy);
    recorder.releaseRecording();
    if (G.paused) await lab.step(1, () => ({ keys: ['escape'] }));
  }
  return { text: lines.join('\n'), problems };
}

/** The canaries: a recording's trace, and a trace without the engine's note, must each fail `askedProblems`. */
function canaries(trace: Trace, problems: string[]): string[] {
  const { header } = trace;
  const recorded = { ...trace, header: { ...header, reason: { ...header.reason, why: 'manual' } } };
  const steps = String(header.game.bootSteps).split(' | ').filter((step) => !step.includes(PLANTED)).join(' | ');
  const noteless = { ...trace, header: { ...header, game: { ...header.game, bootSteps: steps } } };
  if (!askedProblems(recorded).length) problems.push('canary: a recording passed as the last minute asked for');
  if (!askedProblems(noteless).length) problems.push('canary: a trace without the engine\'s boot note passed');
  return ['  canary: a recording\'s trace, and one without the engine\'s boot note, cannot pass as it'];
}
