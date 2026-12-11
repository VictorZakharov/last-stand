// The emotes' wheel (#993; game/emotes.ts plays them): hold X in the village and a ring of the five emotes opens over
// the screen; aim at one with the mouse (the cursor's way from the middle, or, with the mouse locked to look, how far it
// has moved since the wheel opened: the camera stays still meanwhile) and let go of X to play it, or let go with none
// aimed at to put it away. A tap of X, or the round button on touch, leaves it open: a click or a tap on a slice plays it,
// a click beside it, X again or Esc puts it away. The number keys (1 to 5) aim at a slice too, and play it as the key
// is let go (a key held through an emote would end it: `endsLocal`). It's a dialog (ui/dialogs.ts): Esc puts it away
// before it pauses. The one playing is ringed; with the hero sat, every slice is faded (any key gets him up first).
// Shown only where emotes are played (`emotesHere`), never while another dialog or the chat has the keys.
import { EMOTE, EMOTES, emoteOf } from '../../../data/emotes';
import { dropGoneEmotes, emoteFree, emotePlaying, emotesHere, playEmote } from '../../../game/emotes';
import { input, isDown, pointerLocked, spendPress, wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { G } from '../../../state';
import { dialog, dialogOpen } from '../../dialogs';
import { screen } from '../../screenKit';
import { TOUCH } from '../../controlsSheet';
import { drawEmotes, sliceAngle } from './emotesSheet';
import { emoteIcon, ringMarkup } from './emoteIcons';

let wheel: HTMLElement | null = null, opener: HTMLElement | null = null, hubName: HTMLElement | null = null,
  hubHint: HTMLElement | null = null;
let open = false, openerShown = false;
/** the wheel was opened by holding X (it plays what's aimed at as X is let go), not by a tap (it stays open) */
let held = false;
/** when it opened (ms by the page's clock): a let go sooner is a tap */
let openedAt = 0;
/** the slice aimed at (-1 none), and the number key whose slice plays as it's let go (an empty string none) */
let pick = -1, digitWait = '';
/** the pointer's way from the wheel's middle (px) while the mouse is locked to look: the sum of its moves */
const aim = { x: 0, y: 0 };
/** where the cursor was as the wheel opened (px): a hold aims by how far it has moved from there, so X pressed with the
 *  cursor anywhere aims at nothing till it is flicked; a wheel left open by a tap aims from its middle, where its slices are */
const origin = { x: 0, y: 0 };
const slices: HTMLElement[] = [];
/** each slice's state as last shown (`pick` aimed at, `on` playing, `off` not to be played now), so a class is changed
 *  only as it changes */
const shown = new Map<HTMLElement, string>();
let hubShown = '';

/** where the pointer must be from the middle to aim at a slice (px of the page) */
const DEAD_ZONE = 34;
/** the farthest the locked pointer's sum is let go (px): past it the aim turns at once, where it points */
const AIM_REACH = 120;
/** a hold shorter than this (ms) is a tap */
const TAP_MS = 220;

/** Where the wheel may show: where emotes are played, the game not paused, no other dialog up. */
const typing = (): boolean => {
  const a = document.activeElement;
  return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a instanceof HTMLElement && a.isContentEditable);
};
const allowed = (): boolean => emotesHere() && !G.menuOpen && !typing() && (open || !dialogOpen());

function setOpen(on: boolean, byHold = false): void {
  if (open === on || !wheel) return;
  open = on;
  held = on && byHold;
  openedAt = performance.now();
  pick = -1;
  digitWait = '';
  aim.x = aim.y = 0;
  origin.x = input.mouse.x;
  origin.y = input.mouse.y;
  wheel.classList.toggle('hidden', !on);
  opener?.classList.toggle('on', on && !byHold);
}

dialog({ open: () => open, close: () => setOpen(false) });

/** The slice a pointer's way from the wheel's middle (dx, dy, px) aims at, -1 inside its dead zone. */
function sliceAt(dx: number, dy: number): number {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return -1;
  const turn = (Math.atan2(dy, dx) - sliceAngle(0)) / (Math.PI * 2);
  const count = EMOTES.length;
  return ((Math.round(turn * count) % count) + count) % count;
}

/** The slice the pointer aims at now: where the cursor is from the screen's middle, or the locked pointer's sum. */
function aimedAt(): number {
  if (input.touchMode) return -1;
  if (pointerLocked()) return sliceAt(aim.x, aim.y);
  if (held) return sliceAt(input.mouse.x - origin.x, input.mouse.y - origin.y);
  return sliceAt(input.mouse.x - innerWidth / 2, input.mouse.y - innerHeight / 2);
}

/** Play slice `index`'s emote (if it can be played now) and put the wheel away. */
function choose(index: number): void {
  const def = EMOTES[index];
  if (def && playEmote(def.id)) sfx.click();
  setOpen(false);
}

/** The number keys: 1 to 5 aim at a slice, played as the key is let go. */
function digits(): void {
  for (let i = 0; i < EMOTES.length; i++) {
    const key = String(i + 1);
    if (wasPressed(key)) {
      spendPress(key);
      pick = i;
      digitWait = key;
    }
  }
  if (digitWait && !isDown(digitWait)) {
    const index = Number(digitWait) - 1;
    digitWait = '';
    choose(index);
  }
}

screen({
  init() {
    wheel = document.getElementById('emotes');
    opener = document.getElementById('emote-btn');
    if (!wheel) return;
    wheel.innerHTML = '<div class="em-scrim"></div><div class="em-wheel">' + ringMarkup(EMOTES.length)
      + EMOTES.map((e, i) =>
        `<button class="em-slice" type="button" data-emote="${e.id}" data-i="${i}" role="menuitem">`
        + `<span class="em-key" aria-hidden="true">${i + 1}</span>${emoteIcon(e.id)}${e.name}</button>`).join('')
      + '<div class="em-hub"><span class="em-hub-name">Emotes</span><span class="em-hub-hint"></span></div></div>';
    hubName = wheel.querySelector('.em-hub-name');
    hubHint = wheel.querySelector('.em-hub-hint');
    slices.push(...wheel.querySelectorAll<HTMLElement>('.em-slice'));
    for (const button of slices) {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        choose(Number(button.dataset.i));
        button.blur();
      });
      // (a press on a slice is the slice's, never the game's beneath it)
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    wheel.querySelector('.em-scrim')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(false);
    });
    wheel.querySelector('.em-scrim')?.addEventListener('pointerdown', (e) => e.stopPropagation());
    // (with the mouse locked to look, its moves are the wheel's aim and the camera is left where it is: this listens
    // after the input's own, whose sum of the frame's moves it clears)
    window.addEventListener('mousemove', (e) => {
      if (!open || !pointerLocked()) return;
      aim.x += e.movementX;
      aim.y += e.movementY;
      const size = Math.hypot(aim.x, aim.y);
      if (size > AIM_REACH) { aim.x *= AIM_REACH / size; aim.y *= AIM_REACH / size; }
      input.look.x = input.look.y = 0;
    });
    opener?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      setOpen(!open);
      opener?.blur();
    });
    opener?.addEventListener('pointerdown', (e) => e.stopPropagation());
    addEventListener('mousemove', (e) => {
      if (open) moved = true;
      if (!open || !heldSince || Math.hypot(e.movementX, e.movementY) > WHEEL.jump) return;
      pull.x += e.movementX;
      pull.y += e.movementY;
      // (held to the ring, so a long push one way is turned back by the least move the other way)
      const far = Math.hypot(pull.x, pull.y), most = WHEEL.radius * uiScales.ui;
      if (far > most) { pull.x *= most / far; pull.y *= most / far; }
    });
    drawEmotes();
  },
  frame() {
    dropGoneEmotes();
    if (!wheel) return;
    const can = allowed();
    if (!can) setOpen(false);
    else if (wasPressed(EMOTE.key)) {
      spendPress(EMOTE.key);
      if (!open) setOpen(true, true);
      else if (!held) setOpen(false);
    }
    const touchShown = can && TOUCH();
    if (opener && openerShown !== touchShown) {
      openerShown = touchShown;
      opener.classList.toggle('hidden', !touchShown);
    }
    if (!open) return;
    // (X let go: a hold plays what's aimed at, a tap leaves the wheel open for a click)
    if (held && !isDown(EMOTE.key)) {
      if (performance.now() - openedAt < TAP_MS) { held = false; opener?.classList.add('on'); }
      else if (pick >= 0) { choose(pick); return; }
      else { setOpen(false); return; }
    }
    digits();
    if (!open) return;
    if (!digitWait) pick = aimedAt();
    paint();
  },
});

/** The slices' classes and the hub's words as they stand now (changed only as they change). */
function paint(): void {
  const now = emotePlaying();
  slices.forEach((button, i) => {
    const def = emoteOf(button.dataset.emote);
    if (!def) return;
    const state = [!emoteFree(def.id) ? 'off' : '', now === def.id ? 'on' : '', pick === i ? 'pick' : ''].join(' ');
    if (shown.get(button) === state) return;
    shown.set(button, state);
    button.classList.toggle('off', state.includes('off'));
    button.classList.toggle('on', state.includes('on'));
    button.classList.toggle('pick', state.includes('pick'));
  });
  const name = pick >= 0 ? EMOTES[pick].name : 'Emotes';
  const hint = pick >= 0 ? (held ? `let go of ${EMOTE.key.toUpperCase()}` : TOUCH() ? 'tap it' : 'click it')
    : held ? 'aim, then let go' : TOUCH() ? 'tap one' : 'click one';
  const key = `${name}|${hint}`;
  if (key === hubShown) return;
  hubShown = key;
  if (hubName) hubName.textContent = name;
  if (hubHint) hubHint.textContent = hint;
}

