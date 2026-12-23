// Asking the player before a trace is sent (src/perf/AGENTS.md). A slow stretch the recorder found waits for a moment
// that isn't a fight (the choice after a wave, the lobby, the hero selection screen), then the player is
// asked in a small prompt that blocks nothing: Send, Not now or Always. Always is kept and sends from then on without
// asking (the pause menu's Slow-game reports turns it back, or off); Not now asks no more this session, and after
// three the game stops asking. However asked, a game sends at most 10 in any 24 hours, kept across reloads (the
// traces server holds each address to the same). In co-op each game asks its own player about its own frames.
import { idOpen } from '../ui/domCache';
import { drawnAt } from '../ui/kit/press';
import { uiScales } from '../ui/scale';
import { cardsFoot, footOf, trackFoot, UNDER_GAP } from '../ui/topMiddle';
import { G } from '../state';
import { sfx } from '../core/audio';
import { isReadying } from '../game/warm';
import { recorder, type Slow } from './recorder';
import { canSend, packTrace, sendTrace, type Sent } from './upload';

/** what the player chose: asked each time, sent without asking, or never */
export type TraceConsent = 'ask' | 'always' | 'off';
/** what's kept: the choice, the Not nows, and when each send in the last day was tried (ms since 1970) */
interface Kept { consent: TraceConsent; refusals: number; sent: number[] }

const KEY = 'last-stand-perf-traces';
/** after this many Not nows the game stops asking */
const MOST_REFUSALS = 3;
declare const __DEV_TOOLS__: boolean;
/**
 * at most this many sends in any `DAY_MS`, asked or not: 10 in production, 100 from a PR's preview, where a tester
 * chasing a fault sends many in a day (the traces' server holds a preview to the same, server/traces); and sent
 * without asking this long apart (ms)
 */
export const MOST_A_DAY = typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__ ? 100 : 10;
const DAY_MS = 24 * 60 * 60_000;
/**
 * A PR preview's and a dev build's reports sent by a press (a profile, a fault) aren't held to the day's count:
 * a tester's tenth report of a day was refused while chasing a phone's fault. The automatic ones still are, and
 * production holds every one.
 */
const PRESSED_UNCAPPED = import.meta.env.DEV || (typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__);
const SENT_APART_MS = 10 * 60_000;
/** how often a waiting stretch looks for its moment (ms), how long after a moment starts it's shown (ms) */
const LOOK_EVERY_MS = 1000;
const CALM_MS = 1500;
/** how long the sent note stays (ms) */
const NOTE_MS = 9000;

let askedThisSession = false;
let calmSince = 0, packing = false, sending = false, noteTimer = 0;
/** the stretch the player was asked about (shown again after a fight hid it) */
let askedFor: Slow | null = null;
let packed: { slow: Slow; body: Uint8Array } | null = null;

const $ = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;

function kept(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null;
    const consent = k?.consent === 'always' || k?.consent === 'off' ? k.consent : 'ask';
    const sent = Array.isArray(k?.sent) ? k.sent.filter((t) => typeof t === 'number' && Date.now() - t < DAY_MS) : [];
    return { consent, refusals: Number(k?.refusals) || 0, sent };
  } catch { return { consent: 'ask', refusals: 0, sent: [] }; }
}
function keep(k: Kept): void { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* private mode */ } }

export const traceConsent = (): TraceConsent => kept().consent;
/** The pause menu's choice: asking again starts the refusals over. */
export function setTraceConsent(consent: TraceConsent): void { keep({ ...kept(), consent, refusals: 0 }); }

/** Whether a slow stretch found now could go anywhere: the recorder snapshots one only then. */
function wanted(): boolean {
  if (!canSend() || recorder.automaticSuppressed()) return false;
  const k = kept();
  if (k.consent === 'off' || k.sent.length >= MOST_A_DAY) return false;
  if (k.consent === 'always') return Date.now() - Math.max(0, ...k.sent) > SENT_APART_MS;
  return !askedThisSession && k.refusals < MOST_REFUSALS;
}

/** A moment the prompt may show in: no fight, no loading bar, the tab in view, the pause menu and every window
 *  shut (it stood over Play together's name tag on a phone after a slow boot, `lab ui --states coopTouch`, and over
 *  the bank's title and score: the lobby comes next, and it's asked there). */
const calm = (): boolean =>
  !(G.mode === 'run' && G.run?.phase === 'fighting') && !isReadying() && !document.hidden && !windowUp()
  && !document.querySelector('#loading');

/** Whether the pause menu, the save slots or any other window of the game's is up. */
const windowUp = (): boolean =>
  G.menuOpen || idOpen('saves') || document.querySelector('.modal:not(.hidden)') !== null;

export function initTraceConsent(): void {
  recorder.wanted = wanted;
  const box = $('#perf-ask');
  box.querySelector<HTMLElement>('.pa-send')!.onclick = () => { sfx.click(); void send(); };
  box.querySelector<HTMLElement>('.pa-always')!.onclick = () => { sfx.click(); setTraceConsent('always'); void send(); };
  box.querySelector<HTMLElement>('.pa-later')!.onclick = () => {
    sfx.click();
    const k = kept();
    keep({ ...k, refusals: k.refusals + 1 });
    letGo();
  };
  box.querySelector<HTMLElement>('.pa-close')!.onclick = () => { sfx.click(); hide(); };
  setInterval(look, LOOK_EVERY_MS);
}

/** Each second: a waiting stretch shown (or sent) once a calm moment has lasted; hidden again if a fight starts. */
function look(): void {
  if (recorder.automaticSuppressed()) { letGo(); return; }
  const slow = recorder.pending();
  const box = $('#perf-ask');
  if (!slow) return;
  // (turned off in the pause menu while it waited)
  if (kept().consent === 'off') { letGo(); return; }
  if (!calm()) {
    calmSince = 0;
    if (box.classList.contains('asking')) showAs(box, 'hidden');
    return;
  }
  calmSince ||= performance.now();
  if (performance.now() - calmSince < CALM_MS || packing || sending) return;
  if (askedFor === slow) { if (box.classList.contains('hidden')) showAs(box, 'asking'); return; }
  if (!wanted()) { letGo(); return; }
  if (packed?.slow !== slow) { void pack(slow); return; }
  if (kept().consent === 'always') void send();
  else ask(slow, packed.body.length);
}

async function pack(slow: Slow): Promise<void> {
  packing = true;
  try {
    const body = await packTrace(slow);
    if (!recorder.automaticSuppressed() && recorder.pending() === slow) packed = { slow, body };
  } catch { letGo(); } finally { packing = false; }
}

/** what slowed, said to the player */
const WHERE: Record<Slow['scene'], string> = {
  boot: 'took long to load', readying: 'took long to get ready', heroes: 'ran slowly on the hero selection screen',
  lobby: 'ran slowly in the Sanctuary', fight: 'ran slowly in the fight', break: 'ran slowly',
  profile: 'was profiled',
};

function ask(slow: Slow, bytes: number): void {
  const box = $('#perf-ask');
  askedThisSession = true;
  askedFor = slow;
  box.querySelector('.pa-title')!.textContent = `The game ${WHERE[slow.scene]}`;
  box.querySelector('.pa-size')!.textContent = `${Math.max(1, Math.round(bytes / 1024))} KB`;
  showAs(box, 'asking');
}

async function send(): Promise<void> {
  const box = $('#perf-ask');
  const body = packed?.body;
  if (!body || sending || recorder.automaticSuppressed()) return;
  sending = true;
  // (counted as it's tried: a send that fails still counts, so a failing one never repeats past the day's)
  const k = kept();
  keep({ ...k, sent: [...k.sent, Date.now()] });
  showAs(box, 'sending');
  box.querySelector('.pa-note')!.textContent = 'Sending the performance report...';
  const sent = await sendTrace(body);
  sending = false;
  if (recorder.automaticSuppressed()) { letGo(); return; }
  box.querySelector('.pa-note')!.innerHTML = 'code' in sent
    ? `Performance report sent, thank you. Its code: <b class="gold">${sent.code}</b>`
    : `The performance report couldn't be sent (${sent.error}).`;
  showAs(box, 'sent');
  letGo(false);
  clearTimeout(noteTimer);
  noteTimer = window.setTimeout(hide, NOTE_MS);
}

/** The waiting stretch let go: the recorder may find the next. */
function letGo(close = true): void {
  packed = null;
  askedFor = null;
  recorder.release();
  if (close) hide();
}

/** the prompt's states, each a class of its own, and whether it shows in one */
const STATES = ['hidden', 'asking', 'sending', 'sent'] as const;
let standing = false;

/** For the lab's canaries: the prompt stood with no heed of the watching bar (`lab coop`) or of the choice after a
 *  wave (`lab ui --states perfAskBreak`), over it, or of a window opened (`perfAskWindow`). */
export const PERF_ASK_PLACE = { clearsWatch: true, clearsChoice: true, clearsWindows: true };

/** Whether the prompt is drawn: under no window, from the frame one opens. Asked for by each frame, and the page
 *  asked only while the prompt stands: put away by the look once a second alone, it lay over the guide's tabs and
 *  took their clicks till the next one. It comes back as the window shuts. */
export function promptShows(): boolean {
  return !standing || !PERF_ASK_PLACE.clearsWindows || !windowUp();
}

/** the prompt's top with nothing at the top's middle to stand clear of (px of the UI's scale) */
const PROMPT_TOP = 12;

/** The prompt's top (px of the UI's scale, as it's zoomed with it): at the top of the screen, or under the choice
 *  after a wave, the study's tracker or another small card while it shows (each stands at the top middle: the prompt
 *  hid its buttons). Asked for by each frame drawn (`ui/toastSheet.ts`): looked at once a second, a prompt up as the choice came lay over Bank and
 *  Continue till the next look and took their clicks. */
export function promptTop(): number {
  if (!standing) return PROMPT_TOP;
  // (the choice and the watching bar are drawn by the engine, their page's own out of sight: ui/decisionPanel.ts,
  // ui/downedPanels.ts. A player watching the rest of a run sees no choice between waves, and the prompt stood
  // over the bar's buttons there, taking their taps.)
  const under = Math.max(PERF_ASK_PLACE.clearsChoice ? footOf('decision') : 0,
    PERF_ASK_PLACE.clearsWatch ? footOf('spectate') : 0, trackFoot(), cardsFoot('perf-ask'),
    underMinimap());
  return under > UNDER_GAP ? Math.round(under) / uiScales.ui : PROMPT_TOP;
}

/** Below the minimap (css px) where the prompt, centred at the top, would reach it (an upright phone's window is
 *  too narrow for both side by side), else 0. Its width as `toastSheet.ts` gives it. */
function underMinimap(): number {
  const minimap = document.getElementById('minimap-wrap');
  const drawn = minimap ? drawnAt(minimap) : null;
  if (!drawn || !drawn.w || !drawn.h) return 0;
  const width = Math.min(440 * uiScales.ui, innerWidth - 24);
  const left = (innerWidth - width) / 2;
  const reaches = drawn.x < left + width + UNDER_GAP && drawn.x + drawn.w > left - UNDER_GAP;
  return reaches ? drawn.y + drawn.h + UNDER_GAP : 0;
}

function hide(): void { showAs($('#perf-ask'), 'hidden'); }

/** The prompt's state its one class of `STATES`, its others (the kit's mirror) kept. */
function showAs(box: HTMLElement, state: typeof STATES[number]): void {
  standing = state !== 'hidden';
  box.classList.remove(...STATES);
  box.classList.add(state);
}

/** The prompt shown now over a snapshot of the last minute, for a harness (`lab ui --states perfAsk`): nothing is
 *  sent unless a button is pressed. */
export async function askNow(): Promise<void> {
  const slow: Slow = { scene: G.mode === 'run' ? 'break' : 'lobby', verdict: recorder.judged(), tookMs: 0, at: performance.now(), snapshot: recorder.snapshot() };
  packed = { slow, body: await packTrace(slow) };
  ask(slow, packed.body.length);
}

/**
 * What a renderer's self-check found failed (src/engine/said.ts) sent as a performance report, its lines in it
 * beside the last minute's frames: sent when the player presses Send under its notice (the press is their
 * consent), and counted against the day's sends as every report is.
 */
export async function sendFault(lines: string[]): Promise<Sent> {
  if (!canSend()) return { error: 'this browser can\'t send reports' };
  const k = kept();
  if (!PRESSED_UNCAPPED && k.sent.length >= MOST_A_DAY) return { error: `${MOST_A_DAY} reports were sent in the last day` };
  let body: Uint8Array;
  try {
    const slow: Slow = {
      scene: 'profile', verdict: null, tookMs: 0, at: performance.now(), snapshot: recorder.snapshot(), fault: lines,
    };
    body = await packTrace(slow);
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
  keep({ ...k, sent: [...k.sent, Date.now()] });
  return sendTrace(body);
}

/** The prompt put away, as Not now does without counting it. */
export function putAway(): void { letGo(); }

/**
 * A profile (`profiler.ts`) sent as a performance report, its lines in it beside the last minute's frames: sent at
 * once where the player chose Always, else when they press Send under it (the press is their consent). Counted
 * against the day's sends either way, as every report is.
 */
export async function sendProfile(lines: string[]): Promise<Sent> {
  if (!canSend()) return { error: 'this browser can\'t send reports' };
  const k = kept();
  if (!PRESSED_UNCAPPED && k.sent.length >= MOST_A_DAY) return { error: `${MOST_A_DAY} reports were sent in the last day` };
  let body: Uint8Array;
  try {
    const slow: Slow = {
      scene: 'profile', verdict: null, tookMs: 0, at: performance.now(), snapshot: recorder.snapshot(), profile: lines,
    };
    body = await packTrace(slow);
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
  keep({ ...k, sent: [...k.sent, Date.now()] });
  return sendTrace(body);
}
