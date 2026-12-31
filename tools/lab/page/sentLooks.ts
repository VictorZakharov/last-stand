// What the engine holds of each panel's look, held to what the page would send it now. From play, clicking the guide's
// foes fast: a page settled with its words gone and its markers drawn as blocks of a bar's colour, for good, as a
// panel's look in the engine still pointed at a slot of the atlas its text had left (another text's, or a bar's fill,
// in it since). Its texts all held slots (`textsUnpainted` read none), so only the look sent says it. Every look the
// page sends the engine is noted here (the engine's handle's `ui_make` and `ui_relook` wrapped, once a page), and a
// panel whose last look sent differs from its look now is stale. The canary sends one text's look without its
// picture, as a look written before its text was painted would be.
import { RUST } from '../../../src/engine';
import { drawnFor } from '../../../src/ui/kit/press';
import { lookFloats, type PanelLook } from '../../../src/engine/ui';
import { uiScales } from '../../../src/ui/scale';
import type { Panel } from '../../../src/ui/kit/panel';

/** The engine's calls that write a look, as its handle has them. */
interface LookCalls {
  ui_make(id: number, parent: number, before: number, style: Float32Array, look: Float32Array): void;
  ui_relook(id: number, look: Float32Array): void;
  ui_remove(id: number): void;
}

/** A panel as this reads it: its look now, as the page would send it (`fullLook`, its text's picture in it). */
interface LookedPanel {
  readonly id: number;
  readonly scaled: keyof typeof uiScales;
  readonly said: string;
  readonly inside: readonly Panel[];
  fullLook(): PanelLook;
}

/** each panel's last look sent, by its id */
const sent = new Map<number, Float32Array>();
/** each panel id's last calls, oldest first (`HISTORY` of them), said with a stale one */
const history = new Map<number, string[]>();
/** how many of an id's calls are kept */
const HISTORY = 6;

/** `what` noted as `id`'s latest call. */
function noted(id: number, what: string): void {
  let calls = history.get(id);
  if (!calls) history.set(id, (calls = []));
  calls.push(what);
  if (calls.length > HISTORY) calls.shift();
}

/** A look's call said: with its picture's place in the atlas or without one. */
const lookSaid = (look: Float32Array): string =>
  Number.isNaN(look[18]) ? 'no picture' : `picture ${look[18].toFixed(3)}`;

/** the handles whose calls are noted */
const watched = new WeakSet<object>();

/** a float of two looks counted apart past this (they're sent as 32-bit floats) */
const APART = 1e-4;
/** the stale panels said, at most */
const SAID_MOST = 6;

/** The engine's handle, whose calls are noted from now on (once a page). */
export function watchSentLooks(): void {
  const handle = RUST.bridge?.handle as unknown as LookCalls | undefined;
  if (!handle) throw new Error('lab: sentLooks: the engine has no handle');
  const calls = Object.getPrototypeOf(handle) as LookCalls;
  if (watched.has(calls)) return;
  watched.add(calls);
  const make = calls.ui_make;
  const relook = calls.ui_relook;
  const remove = calls.ui_remove;
  calls.ui_make = function (id, parent, before, style, look) {
    sent.set(id, Float32Array.from(look));
    noted(id, `made in ${parent} (${lookSaid(look)})`);
    return make.call(this, id, parent, before, style, look);
  };
  calls.ui_relook = function (id, look) {
    sent.set(id, Float32Array.from(look));
    noted(id, `looked (${lookSaid(look)})`);
    return relook.call(this, id, look);
  };
  calls.ui_remove = function (id) {
    noted(id, 'taken away');
    return remove.call(this, id);
  };
}

/** Whether two of a look's floats differ (a field left unsaid is NaN: NaN and a number differ, two NaNs don't). */
function floatsApart(one: number, other: number): boolean {
  if (Number.isNaN(one) || Number.isNaN(other)) return Number.isNaN(one) !== Number.isNaN(other);
  return Math.abs(one - other) > APART;
}

/** The places two looks differ at, each as `at: now/sent`. */
function apartAt(now: Float32Array, last: Float32Array): string[] {
  const out: string[] = [];
  for (let at = 0; at < Math.max(now.length, last.length); at++) {
    if (floatsApart(now[at], last[at])) out.push(`${at}: ${now[at]?.toFixed(4)}/${last[at]?.toFixed(4)}`);
  }
  return out;
}

/** Every panel at and inside `panel`, its own first. */
function panelsIn(panel: Panel, out: Panel[] = []): Panel[] {
  out.push(panel);
  for (const child of panel.inside) panelsIn(child, out);
  return out;
}

/** The text panels drawn for `selector`'s element whose look in the engine isn't their look now: a line each, the
 *  first few. Noted only since `watchSentLooks`: a panel made before it, never written since, isn't judged. */
export function staleLooks(selector: string): { texts: number; stale: string[] } {
  const element = document.querySelector(selector);
  const root = element ? drawnFor(element) : null;
  if (!root) throw new Error(`lab: sentLooks: the kit draws nothing for ${selector}`);
  const stale: string[] = [];
  let texts = 0;
  for (const panel of panelsIn(root) as unknown as LookedPanel[]) {
    const last = sent.get(panel.id);
    if (!panel.said || !last) continue;
    texts++;
    const now = lookFloats(panel.fullLook(), uiScales[panel.scaled]);
    const differs = apartAt(now, last);
    if (differs.length)
      stale.push(
        `panel ${panel.id} "${panel.said.slice(0, 40)}" (${differs.slice(0, 4).join(', ')}; its calls: ` +
        `${history.get(panel.id)?.join(', ')})`
      );
  }
  return { texts, stale: stale.slice(0, SAID_MOST).concat(stale.length > SAID_MOST ? ['...'] : []) };
}

/** The canary: the first text panel drawn for `selector`'s element sent its look without its picture. */
export function plantStaleLook(selector: string): void {
  const element = document.querySelector(selector);
  const root = element ? drawnFor(element) : null;
  const text = root ? (panelsIn(root) as unknown as LookedPanel[]).find((panel) => panel.said) : undefined;
  if (!text) throw new Error(`lab: sentLooks: no text drawn for ${selector} to plant on`);
  const handle = RUST.bridge?.handle as unknown as LookCalls;
  const { picture: _picture, ...bare } = text.fullLook();
  handle.ui_relook(text.id, lookFloats(bare, uiScales[text.scaled]));
}
