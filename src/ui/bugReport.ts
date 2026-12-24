// The bug report's form (`#bug-report`, styles/_bugReport.scss): opened from the pause menu's foot (any element of
// the class `report-link` opens it). The player picks what the trouble is about (data/bugReport.ts), says what happened and, if they
// like, what they expected; a picture of the game as it was when the form opened goes with it unless they untick it;
// and the game adds where they were and what they play on (bugReportText.ts), shown whole under "See everything in
// the report". Nothing leaves the device until a button is pressed: Send sends it, the picture with it, to our own
// server (bugReportSend.ts: the traces service's /traces/reports, the game's own server alone), and says what came of it; a failed
// send keeps the form as it was, to send again. Copy report puts the text on the clipboard (offline, or for a
// message), and after it the form offers the picture to copy or save, as the clipboard holds one or the other.
// What's typed is kept while the page lives, till a report is sent.
import { G } from '../state';
import { rustFrame } from '../engine';
import { frameRect } from '../core/renderer';
import { BUG_REPORT, REPORT_KINDS, type ReportKind } from '../data/bugReport';
import { sfx } from '../core/audio';
import { isCoop } from '../net/role';
import { aboveKeyboard } from './aboveKeyboard';
import { copyText } from './clipboard';
import { drawOverNextFrame } from '../core/stillFrame';
import { reportFacts, reportText, type ReportDraft } from './bugReportText';
import { reportBody, sendReport } from './bugReportSend';
import { markWhileShown } from './shownMark';
import { idOpen, showId } from './domCache';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(`#bug-report ${s}`)!;
const root = (): HTMLElement => document.getElementById('bug-report')!;

let closed: () => void = () => {};
let kind: ReportKind | null = null;
/** the lines the game adds, read as the form opens (they say where the player was then, not where the form is) */
let facts: string[] = [];
/** the picture asked of the next frame drawn, and the one taken: shrunk on a canvas, as a JPEG and its address */
let shotWanted = false;
let shot: { canvas: HTMLCanvasElement; blob: Blob; url: string } | null = null;
/** a send under way (Send pressed once until it answers) */
let sending = false;
/** where Send sends (a harness's own service: tools/lab's `ui --states bugReport`), else the game's server */
let server: string | undefined;

const draft = (): ReportDraft => ({
  kind: kind ?? REPORT_KINDS[REPORT_KINDS.length - 1],
  text: $<HTMLTextAreaElement>('#br-text').value,
  expected: $<HTMLInputElement>('#br-expected').value,
  picture: !!shot && $<HTMLInputElement>('#br-shot-on').checked,
});

export const bugReportOpen = (): boolean => idOpen('bug-report');

/** The form's buttons and fields bound, its kinds laid out; `onClosed` is told each time it closes. */
export function initBugReport(onClosed: () => void): void {
  closed = onClosed;
  markWhileShown(root(), 'bug-reporting');
  const kinds = $('.br-kinds');
  for (const k of REPORT_KINDS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'br-kind';
    b.dataset.kind = k.id;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', 'false');
    b.textContent = k.label;
    b.onclick = () => { sfx.click(); pick(k); };
    kinds.appendChild(b);
  }
  const text = $<HTMLTextAreaElement>('#br-text'), expected = $<HTMLInputElement>('#br-expected');
  text.maxLength = BUG_REPORT.mostText;
  expected.maxLength = BUG_REPORT.mostExpected;
  for (const field of [text, expected]) {
    field.addEventListener('input', () => { say(''); changed(); });
    aboveKeyboard(root(), field);
  }
  $('#br-shot-on').addEventListener('change', changed);
  // (keep the full report text up to date only while "See everything in the report" is open, syncing synchronously on
  // summary click before the details toggle event so opening it shows the latest text immediately without mutating a
  // hidden `<pre>` on open or on every keystroke)
  const sent = $<HTMLDetailsElement>('.br-sent');
  $('.br-sent summary').addEventListener('click', () => { syncReportPreview(true); });
  sent.addEventListener('toggle', () => { if (sent.open) syncReportPreview(true); });
  // (Esc closes the form from a field too, where the game's keys aren't read; from anywhere else main.ts reads it)
  root().addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    closeBugReport();
  });
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('#br-cancel').onclick = () => { sfx.click(); closeBugReport(); };
  $('#br-copy').onclick = () => { sfx.click(); void copyReport(); };
  $('#br-send').onclick = () => { sfx.click(); void send(); };
  $('#br-close').onclick = () => { sfx.click(); closeBugReport(); };
  $('#br-shot-copy').onclick = () => { sfx.click(); void copyPicture(); };
}

/** The form opened on what was typed before, with a picture of the game as its next frame is drawn. */
export function openBugReport(): void {
  if (bugReportOpen()) return;
  facts = reportFacts();
  // (its place is kept from the start, the picture coming into it a frame later: shown as it came, the box grew
  // under the pointer and a press meant for a button landed over it, as `lab ui --states bugReport` found)
  dropShot();
  shotWanted = true;
  drawOverNextFrame();
  shotState('Taking a picture of the game…', true);
  $<HTMLDetailsElement>('.br-sent').open = false;
  sendLabel(false);
  show('form');
  say('');
  changed();
  showId('bug-report', true);
}

export function closeBugReport(): void {
  if (!bugReportOpen()) return;
  showId('bug-report', false);
  root().classList.remove('typing');
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && root().contains(focused)) focused.blur();
  shotWanted = false;
  closed();
}

/** Called once the frame is drawn (main.ts): the picture asked for is taken from the game's canvas in that same task,
 *  while its pixels are still there to read, shrunk directly to `shotSide` (avoids allocating and blitting a full 4K
 *  intermediate 2D canvas on Retina displays, trace WSCE-4DBY). */
export function bugReportAfterRender(): void {
  if (!shotWanted) return;
  shotWanted = false;
  // (the engine's frame, its labels in it, copied in the frame's own task while its canvas still holds it)
  const { left, top, width, height } = frameRect();
  if (!width || !height) { shotState(NO_SHOT, false); return; }
  const k = Math.min(1, BUG_REPORT.shotSide / Math.max(width, height));
  const outW = Math.round(width * k), outH = Math.round(height * k);
  let canvas: HTMLCanvasElement;
  const direct = left === 0 && top === 0 ? rustFrame(outW, outH) : null;
  if (direct) {
    canvas = direct;
  } else {
    const view = rustFrame(width, height) ?? G.renderer.domElement;
    canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) { shotState(NO_SHOT, false); return; }
    try { ctx.drawImage(view, left, top, width, height, 0, 0, outW, outH); } catch { shotState(NO_SHOT, false); return; }
  }
  void fittedJpeg(canvas).then((blob) => {
    if (!bugReportOpen()) return;
    if (!blob) { shotState(NO_SHOT, false); return; }
    dropShot();
    shot = { canvas, blob, url: URL.createObjectURL(blob) };
    $<HTMLImageElement>('.br-shot img').src = shot.url;
    // (the picture is the game's view with what's drawn over it: in a room, the players' names)
    shotState(isCoop() ? 'It shows the game\'s view, players\' name tags too.' : 'It shows the game\'s view, without the menus.', true);
    $<HTMLInputElement>('#br-shot-on').disabled = false;
    changed();
  });
}

/** The canvas as a JPEG the server takes: at the picture's quality, else at each lower one till it fits (null if none
 *  does, or the browser made none). */
async function fittedJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  for (const quality of [BUG_REPORT.shotQuality, ...BUG_REPORT.lowerQualities]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (!blob) return null;
    if (blob.size <= BUG_REPORT.mostShotBytes) return blob;
  }
  return null;
}

function dropShot(): void {
  if (shot) URL.revokeObjectURL(shot.url);
  shot = null;
  $<HTMLImageElement>('.br-shot img').removeAttribute('src');
}

const NO_SHOT = 'No picture could be taken here.';

/** The picture's row with no picture in it yet (being taken: `ticked`) or at all: its tick fixed, its note saying which. */
function shotState(note: string, ticked: boolean): void {
  const tick = $<HTMLInputElement>('#br-shot-on');
  tick.checked = ticked;
  tick.disabled = true;
  $('.br-shot-note').textContent = note;
}

function pick(k: ReportKind): void {
  kind = k;
  say('');
  changed();
}

/** Sync the `<details class="br-sent"><pre>` preview when open (or about to open). */
function syncReportPreview(force = false): void {
  if (!force && !$<HTMLDetailsElement>('.br-sent').open) return;
  const pre = $('.br-sent pre');
  const next = reportText(draft(), facts);
  if (pre.textContent !== next) pre.textContent = next;
}

/** The form's look after any change: the kind lit and explained, the count, the report's text if it's shown. */
function changed(): void {
  for (const b of root().querySelectorAll<HTMLElement>('.br-kind')) {
    const on = b.dataset.kind === kind?.id;
    b.classList.toggle('on', on);
    const aria = String(on);
    if (b.getAttribute('aria-checked') !== aria) b.setAttribute('aria-checked', aria);
  }
  const hint = $('.br-hint');
  const hintText = kind?.hint ?? 'Pick the one that fits best.';
  if (hint.textContent !== hintText) hint.textContent = hintText;
  const text = $<HTMLTextAreaElement>('#br-text').value;
  const count = $('.br-count');
  const countText = `${text.length} / ${BUG_REPORT.mostText}`;
  if (count.textContent !== countText) count.textContent = countText;
  $('.br-shot').classList.toggle('off', !!shot && !$<HTMLInputElement>('#br-shot-on').checked);
  syncReportPreview();
}

function say(note: string, bad = false): void {
  const el = $('.br-note');
  el.textContent = note;
  el.classList.toggle('bad', bad);
}

/** Whether the form says enough to be a report; if not, says what's missing and goes there. */
function ready(): boolean {
  if (!kind) { say('Pick what it is about first.', true); return false; }
  if ($<HTMLTextAreaElement>('#br-text').value.trim().length < BUG_REPORT.leastText) {
    say('Say what happened, in a sentence or two.', true);
    $('#br-text').focus();
    return false;
  }
  return true;
}

async function copyReport(): Promise<void> {
  if (!ready()) return;
  const d = draft();
  if (!(await copyText(reportText(d, facts)))) { say('The browser wouldn\'t copy it. Open "See everything in the report" and copy it by hand.', true); return; }
  done('Report copied', 'Paste it into a message to the game\'s makers. The form keeps it too, to Send once you\'re online.', d.picture);
}

/** The report sent to our server: the form stays as it was while it goes, and says what came of it. */
async function send(): Promise<void> {
  if (sending || !ready()) return;
  const d = draft();
  // (offline, the installed game still runs: the report stays, to send once back or to copy)
  if (!navigator.onLine) {
    say('You\'re offline, so the report can\'t be sent. It stays here: press Send again once you\'re back, or Copy report.', true);
    return;
  }
  sending = true;
  $<HTMLButtonElement>('#br-send').disabled = true;
  say('Sending…');
  const sent = await sendReport(await reportBody(d, facts, shot?.blob ?? null), server);
  sending = false;
  $<HTMLButtonElement>('#br-send').disabled = false;
  if ('error' in sent) {
    say(`Not sent. ${sent.error} Your report stays here.`, true);
    sendLabel(true);
    return;
  }
  // (a report sent: the form starts empty next time; a copy keeps it, to send once online)
  $<HTMLTextAreaElement>('#br-text').value = '';
  $<HTMLInputElement>('#br-expected').value = '';
  kind = null;
  done('Report sent', `It reached the game's makers as report ${sent.code}. Quote that code if you write to them about it.`, false);
}

/** Send's label: Try again after a send failed, till the form opens afresh. */
function sendLabel(failed: boolean): void {
  $('#br-send').textContent = failed ? 'Try again' : 'Send';
}

/** The form's last page: what was done and what's left to the player, the picture to add by hand after a copy. */
function done(title: string, text: string, picture: boolean): void {
  $('.br-done-title').textContent = title;
  $('.br-done-text').textContent = text;
  $('.br-done-shot').classList.toggle('hidden', !picture || !shot);
  if (picture && shot) {
    $<HTMLImageElement>('.br-done-shot img').src = shot.url;
    const save = $<HTMLAnchorElement>('#br-shot-save');
    save.href = shot.url;
    save.download = `last-stand-report-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`;
    $('.br-done-shot-note').textContent = 'The copied text holds no picture. Copy it and paste it beside your report, or save it and attach it.';
  }
  show('done');
}

async function copyPicture(): Promise<void> {
  if (!shot) return;
  const note = $('.br-done-shot-note');
  try {
    // (the clipboard takes a PNG alone)
    const png = await new Promise<Blob>((ok, no) => shot!.canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    note.textContent = 'Picture copied: paste it into your report (Ctrl+V, or hold and Paste).';
  } catch {
    note.textContent = 'This browser can\'t copy a picture: use Save picture and attach the file.';
  }
}

function show(page: 'form' | 'done'): void {
  $('form').classList.toggle('hidden', page !== 'form');
  $('.br-done').classList.toggle('hidden', page !== 'done');
}

/** For a harness (tools/lab `ui --states bugReport`): Send's server set to its own (undefined: the game's again). */
export function bugReportServer(base: string | undefined): void {
  server = base;
}

/** For a harness (tools/lab `ui --states bugReport`): the picture taken, if any, as its size. */
export const bugReportShot = (): { width: number; height: number; bytes: number } | null =>
  (shot ? { width: shot.canvas.width, height: shot.canvas.height, bytes: shot.blob.size } : null);
