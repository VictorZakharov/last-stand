// `lab ui`'s states of the Play together dialog (src/ui/coop.ts) asking for the player's name tag before a room is
// opened or joined: as it opens, as a joiner refused for a tag the room already has is asked for another, and on
// touch, where the field is tapped for the phone's keyboard. The dialog must lie inside the window, and its name tag
// field, Open a room, the room's code and Join each be found at their middle (nothing over them, none past the
// window's edge); asked to rename, the taken tag must be marked, said, and focused, the room's code kept; on touch a
// finger's tap must focus the field. The hero's colour picker's swatches must each be found at their middle too, and
// a swatch clicked (a finger's tap on touch) picked: marked, kept, and the hero's cloth drawn in it at once.
// What's typed stays through the dialog's renders (#555: a name tag typed was gone once the code was): the coop state
// types a tag and pastes a code, picks a colour (which renders the dialog again) and renders it as the session's
// changes do with the code field focused; the rename state retypes the taken tag and renders it again. The coop
// state hosts with cold heroes and reads the party across the relay's answer. Join still waits for its party's
// pipelines, keeping the typed fields. Left or cancelled, the dialog's choices come back as they were.
// Its canary hides Open a room (the engine draws none of it), which must be found.
import { putAway } from '../../../src/perf/consent';
import { boxOf, elementUnder, revealOf, scrollMoreOf, type Lab } from './lab';
import { serverTickStill } from './uiCoopServerTick';
import { rendersStill } from './uiCoopStill';
import { G } from '../../../src/state';
import * as warm from '../../../src/game/warm';
import { session, leaveRoom } from '../../../src/net/session';
import { openCoop, renderCoop } from '../../../src/ui/coop';
import type { Player } from '../../../src/entities/player';

/** `element`'s box where the engine draws it, none where there's no element. */
const drawnBox = (element: Element | null): DOMRect | undefined => (element ? boxOf(element) : undefined);

/** What a state found besides its boxes: lines for its report, and its problems. */
export interface CoopFound {
  lines: string[];
  problems: string[];
}

/** what of the dialog a player must reach, by its selector and what it's called in a report */
const CONTROLS: [string, string][] = [
  // (Open the room first: the canary's plant on it must be measured before another page is shown, which renders anew)
  ['#btn-coop-host', 'Open the room'],
  ['#coop-tag', 'the name tag field'],
  ['.coop-tab[data-pane="create"]', 'the Create room tab'],
  ['#coop-code', 'the room code field'],
  ['.coop-join button', 'Join'],
];
/** the tag and room the rename state is refused for */
const TAKEN = { tag: 'Guest', code: 'KQ7RT' };
const TOUCH_FRAMES = 2;
/** how far into the dialog's box its corner is tapped (css px): on its padding, clear of every control */
const CORNER_IN = 6;
/** the colour each state picks: clicked in the dialog, tapped on touch */
const PICKS = { coop: ['gold', 'green'], coopTouch: ['blue', 'teal'] } as const;
/** each state's pick as made: the first of its `PICKS` the hero isn't wearing already, his own colour counted (the
 *  warrior, built in Blue, picked Blue, and his cloth read unchanged: `lab ui --class warrior`) */
const pickMade: Record<keyof typeof PICKS, string> = { coop: PICKS.coop[0], coopTouch: PICKS.coopTouch[0] };

/** `state`'s pick: the first of its colours the hero isn't wearing now. */
function pickFor(state: keyof typeof PICKS): string {
  const hero = dyed(G.player);
  const wearing = hero.colour ?? hero.model.dye?.native;
  pickMade[state] = PICKS[state].find((id) => id !== wearing) ?? PICKS[state][0];
  return pickMade[state];
}
/** the hero's cloth as drawn before the pick (`Dye.shown`), to see the pick drawn */
let wornBefore = 0;
/** where the game keeps the colour picked (net/heroColour.ts: not imported, as an older tree has none) */
const COLOUR_KEY = 'last-stand.colour.v1';

/** The hero's colour, and his cloth as drawn (none in an older tree). */
type Dyed = {
  colour?: string | null;
  setColour?(colour: string | null): void;
  model: { dye?: { shown: number; native?: string } };
};
const dyed = (player: Player): Dyed => player as unknown as Dyed;
const wornNow = (): number => dyed(G.player).model.dye?.shown ?? 0;

/** what the coop state types in the dialog: a name tag, then a room's code (pasted, as from a friend's message) */
const TYPED = { tag: 'Wren', code: 'MX4PL' };
/** what the rename state types over the taken tag */
const RETYPED = 'Guest Two';
/** where the game keeps the name tag (net/nameTag.ts): a room asked for keeps it, taken off for the states after */
const NAME_KEY = 'last-stand.name.v1';
/** what the coop state saw on its way, before its dialog is checked as it ends */
let seen: CoopFound = { lines: [], problems: [] };

const coopField = (id: string): HTMLInputElement | null => document.querySelector<HTMLInputElement>(`#coop #${id}`);

/** the dialog's pages (src/ui/coop.ts `Pane`), by the class of the section each control lies in */
const PANES: Record<string, string> = { 'coop-browse': 'browse', 'coop-create': 'create', 'coop-hero': 'hero' };
const shownNow = (element: Element | null): boolean => Boolean(element && element.getClientRects().length);

/**
 * The page `selector` lies on shown by its tab, where it isn't (the create page's Open the room; on a small screen the
 * hero's page, its name tag and colours), as a player opens it: by a click (`lab`), a finger's tap on touch (a click
 * would take the page out of touch mode before the tap after it), or as a measure reads it (no `lab`). Returns the
 * element as it stands after (the dialog renders anew).
 */
export async function onItsPage(selector: string, lab?: Lab): Promise<HTMLElement | null> {
  const element = document.querySelector<HTMLElement>(`#coop ${selector}`);
  // (a closed dropdown's content keeps its boxes, unpainted: asked for its own, a swatch reads as shown)
  const closed = Boolean(element?.closest<HTMLDetailsElement>('details.colour-drop:not([open])'));
  if (!element || (shownNow(element) && !closed)) return element;
  const section = element.closest('.coop-pane');
  const pane = section ? Object.entries(PANES).find(([cls]) => section.classList.contains(cls))?.[1] : undefined;
  const tab = pane ? document.querySelector<HTMLElement>(`#coop .coop-tab[data-pane="${pane}"]`) : null;
  if (tab && !shownNow(section)) await press(tab, lab);
  // (a colour's swatch is in the colour's dropdown: opened by its summary, as a player opens it)
  const shown = document.querySelector<HTMLElement>(`#coop ${selector}`);
  const drop = shown?.closest<HTMLDetailsElement>('details.colour-drop');
  if (drop && !drop.open) await press(drop.querySelector<HTMLElement>('summary')!, lab);
  return document.querySelector<HTMLElement>(`#coop ${selector}`);
}

/** `control` pressed by a click (`lab`), a finger's tap on touch, or by a script where a measure reads (no `lab`). */
async function press(control: HTMLElement, lab?: Lab): Promise<void> {
  if (lab && document.body.classList.contains('touch')) {
    await lab.tap(await drawnMiddle(lab, control));
  } else if (lab) await lab.clickOn(control);
  else control.click();
}

/** the frames the engine takes to draw what a press opened (a dropdown's swatches, a page) where it stands */
const DRAWN_FRAMES = 3;

/**
 * The middle of `element` where the engine draws it (css px), once it's drawn there: the frames after the press that
 * showed it (read at once, a dropdown's swatch had no box yet, and the click at the screen's corner landed on the
 * backdrop and closed the dialog), scrolled into its box's view.
 */
export async function drawnMiddle(lab: Lab, element: HTMLElement): Promise<{ x: number; y: number }> {
  await lab.step(DRAWN_FRAMES);
  revealOf(element);
  await lab.step(DRAWN_FRAMES);
  const box = boxOf(element);
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** `text` typed in the dialog's field `id` as a player types it: the field clicked, what's in it picked, the text put
 *  in its place by the browser (`lab.type`, as a paste or a phone's keyboard puts it). */
async function typeInto(lab: Lab, id: string, text: string): Promise<void> {
  const field = (await onItsPage(`#${id}`, lab)) as HTMLInputElement;
  await lab.clickOn(field);
  field.select();
  await lab.type(text);
}

/** The tag and code as `when` left them, against what was typed (`code`: none expected where the room was left). */
function fieldsKept(when: string, code = TYPED.code): void {
  const tag = coopField('coop-tag')?.value ?? 'none', room = coopField('coop-code')?.value ?? 'none';
  seen.lines.push(`  ${when}: the name tag "${tag}", the code "${room}"`);
  if (tag !== TYPED.tag) seen.problems.push(`coop: ${when}, the name tag typed ("${TYPED.tag}") reads "${tag}"`);
  if (room !== code) seen.problems.push(`coop: ${when}, the code typed ("${code}") reads "${room}"`);
}

/** The dialog rendered again (as a session's change renders it) with `id` typed in: still focused, nothing lost. */
async function renderedTyping(lab: Lab, id: string, state: string, problems: string[]): Promise<void> {
  const field = coopField(id)!;
  field.focus();
  renderCoop();
  await lab.step(1);
  const kept = document.activeElement === coopField(id);
  if (!kept) problems.push(`${state}: rendered again while typing, the ${id} field lost the focus`);
}

/** Join waits for the heroes with the other choices disabled and the typed fields kept. */
async function waitingFound(lab: Lab): Promise<void> {
  const state = 'coop (Join pressed, the heroes cold)';
  const pressed = document.querySelector<HTMLButtonElement>('#coop .coop-join button');
  const other = document.querySelector<HTMLButtonElement>('#btn-coop-host');
  const status = document.querySelector('#coop .coop-checking')?.textContent ?? '';
  seen.lines.push(`  ${state}: "${pressed?.textContent}", "${status}"`);
  if (!pressed?.textContent?.includes('Joining'))
    seen.problems.push(`${state}: the button reads "${pressed?.textContent}"`);
  if (!pressed?.disabled || !other?.disabled)
    seen.problems.push(`${state}: Open the room and Join don't both wait`);
  if (!coopField('coop-tag')?.disabled || !coopField('coop-code')?.disabled) {
    seen.problems.push(`${state}: the name tag and the code can still be changed while it waits`);
  }
  if (!status) seen.problems.push(`${state}: nothing over the choices says it's waiting`);
  fieldsKept(state);
  // (its choices disabled as meant: the rest of the dialog's checks)
  const found = await dialogFound(state, lab);
  seen.problems.push(...found.problems.filter((problem) => !problem.includes('is disabled')));
}

/** The room's view and the session behind it agree. */
function roomFound(status: string, says: string): void {
  const view = document.querySelector('#coop .coop-body')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  seen.lines.push(`  ${session.status}, "${view.slice(0, 60)}…"`);
  if (session.status !== status) seen.problems.push(`coop: the session is ${session.status}, not ${status}`);
  if (!view.includes(says)) seen.problems.push(`coop: the dialog doesn't say "${says}"`);
}

/** The dialog's choices back as `when` left them: open to press, their own words, the tag typed kept. */
function choicesBack(when: string): void {
  const host = document.querySelector<HTMLButtonElement>('#btn-coop-host');
  const join = document.querySelector<HTMLButtonElement>('#coop .coop-join button');
  if (!host || !join) {
    seen.problems.push(`coop: ${when}, the dialog's choices aren't back`);
    return;
  }
  if (host.disabled || join.disabled || host.textContent !== 'Open the room' || join.textContent !== 'Join') {
    seen.problems.push(`coop: ${when}, Open the room and Join read "${host.textContent}" and "${join.textContent}"`);
  }
  if (document.querySelector('#coop .coop-choice.busy')) seen.problems.push(`coop: ${when}, the choices still wait`);
  fieldsKept(when, '');
}

/** What a co-op room waits for and what it doesn't: the partners' pipelines, and the heroes' warm-up whole (their
 *  playable spares, the hall's heroes), which goes on behind the lobby once the partners are warm. */
type ColdNeed = 'heroes' | 'partners';

/** `need` warmed, as its warm-up ends, and a press waiting for it goes ahead (it does as the wait resolves). */
async function warmed(lab: Lab, need: ColdNeed): Promise<void> {
  warm.markWarm(need);
  await new Promise((resolve) => setTimeout(resolve));
  await lab.step(1);
}

/** Both of a room's needs cold, as a return's lobby leaves them till something asks (`chill`). */
function chillBoth(chill: (need: ColdNeed) => void): void {
  chill('heroes');
  chill('partners');
}

/** The local link answers in a microtask. Replay the pending frame so even that link exercises the relay wait.
 *  Read the kit's boxes every frame across the answer: a waiting paragraph used to shift the whole room. */
async function roomSteady(lab: Lab): Promise<void> {
  const read = (): number[] => ['.modal-box', '.coop-card.own', '#btn-coop-copy'].flatMap(selector => {
    const box = drawnBox(document.querySelector('#coop ' + selector));
    if (!box?.width || !box.height) throw new Error(`coop: missing ${selector} during room opening`);
    return [box.x, box.y, box.width, box.height];
  });
  let moved = 0;
  try {
    session.opening = true;
    renderCoop();
    await lab.step(3);
    const before = read();
    const card = document.querySelector('#coop .coop-card.own');
    if (!document.querySelector('#btn-coop-copy:disabled')) seen.problems.push('coop: early copy allowed');
    session.opening = false;
    renderCoop();
    if (!card?.isConnected) seen.problems.push('coop: relay reply replaced the host card');
    for (let frame = 0; frame < 4; frame++) {
      await lab.step(1);
      moved = Math.max(moved, ...read().map((v, i) => Math.abs(v - before[i])));
    }
    const link = document.querySelector<HTMLInputElement>('#coop .coop-link input');
    if (!link?.value.includes(session.code) || !document.querySelector('#btn-coop-copy:enabled')) {
      seen.problems.push('coop: no invite link after the relay answered');
    }
  } finally { session.opening = false; }
  seen.lines.push(`  cold host: room, host card and copy button moved ${moved.toFixed(1)} px across the reply`);
  if (moved > 0.5) seen.problems.push(`coop: relay reply shifted the room ${moved.toFixed(1)} px`);
}

/** The host opens immediately. Joining waits for the partners' pipelines alone. */
async function pressesFound(lab: Lab): Promise<void> {
  const chill = (warm as { chill?: (need: ColdNeed) => void }).chill;
  if (!chill) return;
  for (const name of ['', 'The Watch']) {
    chillBoth(chill);
    // Let the kit draw the Create pane after switching from the code field on Browse.
    const create = document.querySelector<HTMLElement>('#coop .coop-tab[data-pane="create"]')!;
    if (!create.classList.contains('on')) {
      await lab.click(await drawnMiddle(lab, create));
      await lab.step(DRAWN_FRAMES);
    }
    if (name) await typeInto(lab, 'coop-room-name', name);
    const host = document.getElementById('btn-coop-host')!;
    const at = await drawnMiddle(lab, host);
    seen.problems.push(...reachable(host, 'Open the room', 'coop'));
    await lab.click(at);
    await lab.step(1);
    roomFound('hosting', name || 'Room');
    if (!warm.isAsked('partners') || warm.isWarm('partners') || warm.isReadying()) {
      seen.problems.push('coop: hosting should prepare cold partners in the background');
    }
    if (session.status === 'hosting') await roomSteady(lab);
    await warmed(lab, 'partners');
    await warmed(lab, 'heroes');
    leaveRoom();
    await lab.step(1);
    choicesBack('the room opened and left');
  }
  chillBoth(chill);
  await typeInto(lab, 'coop-code', TYPED.code);
  await lab.clickOn(document.querySelector('#coop .coop-join button')!);
  await lab.step(1);
  await waitingFound(lab);
  await warmed(lab, 'partners');
  roomFound('joining', `Joining room ${TYPED.code}`);
  await warmed(lab, 'heroes');
  await lab.clickOn(document.getElementById('btn-coop-leave')!);
  await lab.step(1);
  choicesBack('the joining cancelled');
}

/** the problem the canary must raise */
export const COOP_CANARY = { name: 'Open the room isn\'t drawn', what: 'Open the room hidden' };

/** The dialog opened from the lobby, as the village's campfire opens it. */
export function openFromLobby(): void {
  openCoop(true);
}

/** The dialog opened as the lobby opens it, the co-op server found up (the lab's link: `?net=local`). */
export async function openCoopDialog(lab: Lab): Promise<void> {
  // (the performance report's prompt put away: asked on a loaded PC's slow frames, it lay over the dialog and took
  // its clicks, and the states read its buttons over the name tag; its own states are `perfAsk`'s)
  putAway();
  history.replaceState(null, '', `${location.pathname}?net=local`);
  openFromLobby();
  // (the server's check is a promise, answered at once for the local link)
  await new Promise((resolve) => setTimeout(resolve, 0));
  await lab.step(1);
}

/**
 * The colour `id`'s swatch picked as a player picks it, by a click or a finger's tap: scrolled to in the dialog's box
 * first (a short screen has the colours under Host and Join), the box scrolled back to its top after. An older tree
 * has no picker: nothing is picked.
 */
async function pickSwatch(lab: Lab, id: string, how: 'click' | 'tap'): Promise<void> {
  const swatch = await onItsPage(`.cc-swatch[data-colour="${id}"]`, lab);
  if (!swatch) return;
  const middle = await drawnMiddle(lab, swatch);
  if (how === 'click') await lab.click(middle);
  else await lab.tap(middle);
  document.querySelector('#coop .modal-box')?.scrollTo(0, 0);
  await lab.step(1);
}

/** The dialog opened, a name tag typed and a code pasted, a colour clicked in it as a player picks one, the dialog
 *  rendered again while the code is typed in, and Open a room and Join pressed with the heroes cold. */
export async function openCoopPicked(lab: Lab): Promise<void> {
  await openCoopDialog(lab);
  seen = { lines: [], problems: [] };
  await typeInto(lab, 'coop-tag', TYPED.tag);
  await typeInto(lab, 'coop-code', TYPED.code);
  fieldsKept('the code typed');
  wornBefore = wornNow();
  await pickSwatch(lab, pickFor('coop'), 'click');
  fieldsKept('a colour picked (the dialog rendered again)');
  await renderedTyping(lab, 'coop-code', 'coop', seen.problems);
  fieldsKept('rendered again as the code is typed in');
  await pressesFound(lab);
}

/** The dialog as a joiner sees it once the host refused its tag: asked for another (`session.renameAsked`). */
export async function openCoopRename(lab: Lab): Promise<void> {
  await openCoopDialog(lab);
  session.status = 'failed';
  session.renameAsked = true;
  session.tag = TAKEN.tag;
  session.code = TAKEN.code;
  session.error = `Someone in that room is already called ${TAKEN.tag}: pick another name tag to join.`;
  renderCoop();
  await lab.step(1);
  // (its taken tag focused with its caret at its end as it opens, nothing picked: what's typed adds to it)
  renameOpened = {
    atEnd: (() => {
      const field = coopField('coop-tag');
      const end = TAKEN.tag.length;
      return document.activeElement === field && field?.selectionStart === end && field.selectionEnd === end;
    })(),
  };
  await lab.type(RETYPED.slice(TAKEN.tag.length));
  const problems: string[] = [];
  await renderedTyping(lab, 'coop-tag', 'coopRename', problems);
  renameOpened.problems = problems;
}

/** the rename state's tag as it opened: its caret at its end, and what rendering it again as it was retyped found */
let renameOpened: { atEnd: boolean; problems?: string[] } = { atEnd: false };

/**
 * The dialog in touch mode, its name tag field tapped. The page is put in touch mode by a finger's tap in the
 * dialog's corner: a tap on the world walks the hero, and where the village stood him (after `perfAsk`, on main
 * too) the tap fell on the campfire, which opened the village's own dialog (production's server asked) and shut
 * the lab's as he walked off ("the dialog isn't shown").
 */
export async function openCoopTouch(lab: Lab): Promise<void> {
  await openCoopDialog(lab);
  if (!document.body.classList.contains('touch')) {
    const box = drawnBox(document.querySelector('#coop .modal-box'))!;
    await lab.tap({ x: box.left + CORNER_IN, y: box.top + CORNER_IN });
    await lab.step(TOUCH_FRAMES);
  }
  wornBefore = wornNow();
  await pickSwatch(lab, pickFor('coopTouch'), 'tap');
  const field = (await onItsPage('#coop-tag'))!;
  await lab.tap(await drawnMiddle(lab, field));
  await lab.step(1);
}

/** Dismiss the Play together dialog. */
export function closeCoopDialog(): void {
  session.status = 'off';
  session.renameAsked = false;
  session.error = '';
  session.code = '';
  (document.activeElement as HTMLElement | null)?.blur();
  // (no name tag kept, for the states after: the coop state's presses kept the one it typed)
  localStorage.removeItem(NAME_KEY);
  // (no colour picked, the hero in his own, for the states after)
  localStorage.removeItem(COLOUR_KEY);
  dyed(G.player).setColour?.(null);
  document.getElementById('btn-coop-close')!.click();
  history.replaceState(null, '', location.pathname);
}

/** Whether `element` is what a click at its middle lands on, and its box inside the window. */
function reachable(element: HTMLElement, name: string, state: string): string[] {
  const box = boxOf(element);
  if (!box.width || !box.height) return [`${state}: ${name} isn't drawn`];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    return [`${state}: ${name} lies past the window's edge`];
  }
  const hit = elementUnder(box.left + box.width / 2, box.top + box.height / 2);
  if (!hit || !(hit === element || element.contains(hit))) {
    const over = hit
      ? `${hit.tagName.toLowerCase()}${hit.id ? `#${hit.id}` : ''}.${[...hit.classList].join('.')}`
      : 'nothing';
    return [`${state}: something lies over ${name} (${over})`];
  }
  return [];
}

/** The dialog's box and controls: lines and problems, as `state`'s. */
async function dialogFound(state: string, lab: Lab): Promise<CoopFound> {
  await lab.step(DRAWN_FRAMES);
  const box = drawnBox(document.querySelector<HTMLElement>('#coop .modal-box'));
  if (!box || document.getElementById('coop')!.classList.contains('hidden')) {
    return { lines: [], problems: [`${state}: the dialog isn't shown`] };
  }
  const size = `${box.width.toFixed(0)}x${box.height.toFixed(0)} px`;
  const lines = [`  the dialog: ${size}, from ${box.top.toFixed(0)} px down`];
  const problems: string[] = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the dialog reaches past the window`);
  }
  // (scrolled in its box, a phone's dialog showed half of itself: "panel cut off")
  const content = document.querySelector<HTMLElement>('#coop .modal-box')!;
  if (scrollMoreOf(content) > 1) {
    const hidden = Math.round(scrollMoreOf(content));
    lines.push(`  the dialog scrolls: ${hidden} px of it out of its box`);
    problems.push(`${state}: the dialog scrolls (${hidden} px out of its box)`);
  }
  for (const [selector, name] of CONTROLS) {
    const element = await onItsPage(selector);
    await lab.step(DRAWN_FRAMES);
    if (!element) {
      problems.push(`${state}: no ${name}`);
      continue;
    }
    const missed = reachable(element, name, state);
    problems.push(...missed);
    const disabled = (element as HTMLButtonElement).disabled ? ', disabled' : '';
    lines.push(`  ${name}: ${missed.length ? 'out of reach' : 'in reach'}${disabled}`);
    if (disabled) problems.push(`${state}: ${name} is disabled (the server not found up)`);
  }
  await onItsPage('.cc-swatch');
  await lab.step(DRAWN_FRAMES);
  const swatches = [...document.querySelectorAll<HTMLElement>('#coop .cc-swatch')];
  if (!swatches.length) problems.push(`${state}: no colour picker`);
  // (each scrolled to in the dialog's box first, as a player scrolls to it: a short screen has them under Host and
  // Join)
  const missed: string[] = [];
  for (const swatch of swatches) {
    revealOf(swatch);
    await lab.step(DRAWN_FRAMES);
    missed.push(...reachable(swatch, `the ${swatch.title} swatch`, state));
  }
  document.querySelector('#coop .modal-box')?.scrollTo(0, 0);
  problems.push(...missed);
  lines.push(`  the colours: ${swatches.length - missed.length} of ${swatches.length} swatches in reach`);
  return { lines, problems };
}

/** A pick's own: only `want`'s swatch marked, the pick kept, the hero wearing it and his cloth drawn in it. */
function pickedFound(state: string, want: string): CoopFound {
  const marked = [...document.querySelectorAll<HTMLElement>('#coop .cc-swatch[aria-checked="true"]')];
  const shown = wornNow();
  const kept = localStorage.getItem(COLOUR_KEY);
  const problems: string[] = [];
  const names = marked.map((swatch) => swatch.dataset.colour || 'Any').join(', ');
  if (names !== want) problems.push(`${state}: ${want} picked, and the marked swatches are ${names || 'none'}`);
  if (kept !== want) problems.push(`${state}: the pick ${want} wasn't kept (${kept})`);
  const wears = dyed(G.player).colour;
  if (wears !== want) problems.push(`${state}: the hero wears ${wears}, not ${want}`);
  if (shown === wornBefore) problems.push(`${state}: the hero's cloth isn't drawn otherwise once ${want} was picked`);
  const hex = (value: number): string => `#${value.toString(16).padStart(6, '0')}`;
  return { lines: [`  ${want} picked: his cloth ${hex(wornBefore)} to ${hex(shown)}`], problems };
}

/** The rename state's own: the taken tag marked, said and focused, the room's code kept. */
function renameFound(state: string): CoopFound {
  const field = document.getElementById('coop-tag') as HTMLInputElement | null;
  const code = document.getElementById('coop-code') as HTMLInputElement | null;
  const said = document.querySelector('#coop .coop-error')?.textContent ?? '';
  const problems: string[] = [];
  if (!document.querySelector('#coop .coop-tag.taken')) problems.push(`${state}: the taken tag isn't marked`);
  if (!said.includes(TAKEN.tag)) problems.push(`${state}: the refusal doesn't name the taken tag`);
  if (!renameOpened.atEnd) problems.push(`${state}: the taken tag's caret wasn't at its end as the dialog opened`);
  if (document.activeElement !== field) problems.push(`${state}: the name tag field isn't focused to retype`);
  if (field?.value !== RETYPED)
    problems.push(`${state}: retyped "${RETYPED}", rendered again it reads "${field?.value}"`);
  if (code?.value !== TAKEN.code) problems.push(`${state}: the room's code wasn't kept (${code?.value ?? 'none'})`);
  problems.push(...(renameOpened.problems ?? []));
  return { lines: [`  asked to rename: "${said}"`, `  retyped and rendered again: "${field?.value}"`], problems };
}

/** The touch state's own: the field the finger tapped has the focus (the phone's keyboard comes up for it). */
function touchFound(state: string): CoopFound {
  const focused = document.activeElement === document.getElementById('coop-tag');
  const touch = document.body.classList.contains('touch');
  const problems: string[] = [];
  if (!touch) problems.push(`${state}: the page isn't in touch mode`);
  if (!focused) problems.push(`${state}: a tap on the name tag field didn't focus it`);
  return { lines: [`  the name tag field ${focused ? 'focused' : 'not focused'} by a tap`], problems };
}

/** The dialog checked as `state` shows it; with the canary, again with Open a room moved off the window's foot. */
export async function coopShown(state: 'coop' | 'coopRename' | 'coopTouch', canary: boolean, lab: Lab):
  Promise<CoopFound> {
  // (the state's own first: what has the focus, before the dialog's pages are shown in turn to find its controls)
  const own = state === 'coopRename' ? renameFound(state) : state === 'coopTouch' ? touchFound(state) : null;
  const found = await dialogFound(state, lab);
  const picked = state === 'coopRename' ? null : pickedFound(state, pickMade[state]);
  const typing = state === 'coop' ? seen : null;
  const tick = state === 'coop' ? await serverTickStill((selector) => onItsPage(selector), canary, lab) : null;
  const still = state === 'coop' ? await rendersStill(state, canary, lab) : null;
  const lines = [...found.lines, ...(own?.lines ?? []), ...(picked?.lines ?? []), ...(typing?.lines ?? []),
    ...(tick?.lines ?? []), ...(still?.lines ?? [])];
  const problems = [...found.problems, ...(own?.problems ?? []), ...(picked?.problems ?? []),
    ...(typing?.problems ?? []), ...(tick?.problems ?? []), ...(still?.problems ?? [])];
  if (!canary) return { lines, problems };
  const host = (await onItsPage('#btn-coop-host'))!;
  // (hidden, as the engine follows the page's classes: a transform set on it moves nothing it draws)
  host.classList.add('hidden');
  const planted = await dialogFound(state, lab);
  host.classList.remove('hidden');
  await lab.step(DRAWN_FRAMES);
  return { lines, problems: [...problems, ...planted.problems] };
}
