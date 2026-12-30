// The emotes' wheel (#993; game/emotes.ts plays them): hold X in the village and a ring of the five emotes opens over
// the screen; aim at one with the mouse (the cursor's way from the middle, or, with the mouse locked to look, how far it
// has moved since the wheel opened: the camera stays still meanwhile) and let go of X to play it, or let go with none
// aimed at to put it away. A tap of X, or the round button on touch, leaves it open: a click or a tap on a slice plays it,
// a click beside it, X again or Esc puts it away. The number keys (1 to 5) aim at a slice too, and play it as the key
// is let go (a key held through an emote would end it: `endsLocal`). It's a dialog (ui/dialogs.ts): Esc puts it away
// before it pauses. The playing gesture has a different tint. While seated every slice is faded.
// Shown only where emotes are played (`emotesHere`), never while another dialog or the chat has the keys.
import { EMOTE, EMOTES, emoteOf } from '../../../data/emotes';
import { dropGoneEmotes, emoteFree, emotePlaying, emotesHere, playEmote } from '../../../game/emotes';
import { input, isDown, pointerLocked, spendPress, wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { G } from '../../../state';
import { dialog, dialogOpen } from '../../dialogs';
import { screen } from '../../screenKit';
import { TOUCH } from '../../controlsSheet';
import { cachedId, followClass } from '../../domCache';
import { panelsOpen } from '../../menus';
import { villageMapOpen } from '../../villageMap';
import { drawEmotes, wheelRadius } from './emotesSheet';
import { HUB_SHARE, sliceAngle } from './wheelArt';
import { emoteIcon } from './emoteIcons';

let wheel: HTMLElement | null = null, opener: HTMLElement | null = null, hubName: HTMLElement | null = null,
  hubHint: HTMLElement | null = null;
let ring: HTMLElement | null = null;
let open = false, openerShown = false;

/** Whether co-op's chat button shows, which the round button stands under. */
function chatShown(): boolean {
  const chat = cachedId('btn-chat');
  return !!chat && !chat.classList.contains('hidden');
}
/** the wheel was opened by holding X (it plays what's aimed at as X is let go), not by a tap (it stays open) */
let held = false;
/** when it opened (ms by the page's clock): a let go sooner is a tap */
let openedAt = 0;
/** the slice aimed at (-1 none), and the number key whose slice plays as it's let go (an empty string none) */
let pick = -1, digitWait = '';
/** the pointer's way from the wheel's middle (px) while the mouse is locked to look: the sum of its moves */
const aim = { x: 0, y: 0 };
/** Ignore a stationary cursor outside the wheel until the player moves it. */
let moved = false;
const slices: HTMLElement[] = [];
/** each slice's state as last shown (`pick` aimed at, `on` playing, `off` not to be played now), so a class is changed
 *  only as it changes */
const shown = new Map<HTMLElement, string>();
let hubShown = '';

/** the farthest the locked pointer's sum is let go (px): past it the aim turns at once, where it points */
const AIM_REACH = 120;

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
  moved = false;
  wheel.classList.toggle('hidden', !on);
  opener?.classList.toggle('on', on && !byHold);
}

dialog({ open: () => open, close: () => setOpen(false) });

/** The slice a pointer's way from the wheel's middle (dx, dy, px) aims at, -1 inside its dead zone. */
function sliceAt(dx: number, dy: number, radius: number): number {
  if (Math.hypot(dx, dy) <= radius * HUB_SHARE * 2) return -1;
  const turn = (Math.atan2(dy, dx) - sliceAngle(0)) / (Math.PI * 2);
  const count = EMOTES.length;
  return ((Math.round(turn * count) % count) + count) % count;
}

/** The slice the pointer aims at now: where the cursor is from the screen's middle, or the locked pointer's sum. */
function aimedAt(): number {
  if (input.touchMode) return -1;
  if (pointerLocked()) return sliceAt(aim.x, aim.y, AIM_REACH);
  const x = input.mouse.x - innerWidth / 2, y = input.mouse.y - innerHeight / 2;
  if ((!held || !moved) && Math.hypot(x, y) > wheelRadius()) return -1;
  return sliceAt(x, y, wheelRadius());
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
    wheel.innerHTML = '<div class="em-scrim"></div><div class="em-wheel"><div class="em-ring" data-pick="-1"></div>'
      + EMOTES.map((e, i) =>
        `<span class="em-key" data-i="${i}" aria-hidden="true">${i + 1}</span>`
        + `<button class="em-slice" type="button" data-emote="${e.id}" data-i="${i}" role="menuitem">`
        + `${emoteIcon(e.id)}${e.name}</button>`).join('')
      + '<div class="em-hub"><span class="em-hub-name">Emotes</span><span class="em-hub-hint"></span></div></div>';
    ring = wheel.querySelector('.em-ring');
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
    wheel.querySelector<HTMLElement>('.em-scrim')?.addEventListener('click', (e) => {
      e.stopPropagation();
      // The whole wedge is clickable, including the space between its icon and the rim.
      const x = e.clientX - innerWidth / 2, y = e.clientY - innerHeight / 2;
      if (pointerLocked()) choose(aimedAt());
      else if (Math.hypot(x, y) <= wheelRadius()) choose(sliceAt(x, y, wheelRadius()));
      else setOpen(false);
    });
    wheel.querySelector('.em-scrim')?.addEventListener('pointerdown', (e) => e.stopPropagation());
    // (with the mouse locked to look, its moves are the wheel's aim and the camera is left where it is: this listens
    // after the input's own, whose sum of the frame's moves it clears)
    window.addEventListener('mousemove', (e) => {
      if (!open) return;
      moved = true;
      if (!pointerLocked()) return;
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
    // (the bag or the stash open, it lay over their rail on a phone and an upright tablet, half of Skills under it: put
    // away with them, as pause and the view's button are, and not over the large map, which fills the window brought closer)
    const touchShown = can && TOUCH() && !panelsOpen() && !villageMapOpen();
    if (opener && openerShown !== touchShown) {
      openerShown = touchShown;
      opener.classList.toggle('hidden', !touchShown);
    }
    // (its sheet follows its own element alone: told of the chat's button by a class, or it stayed over it as a
    // friend's invite was taken in the village)
    if (opener) followClass(opener, 'under-chat', chatShown());
    if (!open) return;
    // (X let go: a hold plays what's aimed at, a tap leaves the wheel open for a click)
    if (held && !isDown(EMOTE.key)) {
      if (performance.now() - openedAt < EMOTE.tapMs) { held = false; opener?.classList.add('on'); }
      else if (!digitWait) { choose(aimedAt()); return; }
      else held = false;
    }
    digits();
    if (!open) return;
    if (!digitWait) pick = aimedAt();
    paint();
  },
});

/** The slices' classes and the hub's words as they stand now (changed only as they change). */
function paint(): void {
  if (ring && ring.dataset.pick !== String(pick)) ring.dataset.pick = String(pick);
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
