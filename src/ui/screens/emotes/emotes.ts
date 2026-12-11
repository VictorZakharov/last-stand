// The emotes' wheel (#993; game/emotes.ts plays them; from review: "we definitely need a fancier UI for selecting
// them, maybe a wheel instead. Left 4 Dead had a wheel"). In the village, X held opens the wheel in the middle of the
// screen, each emote a round slot round it; the mouse moved toward a slot picks it (lit, its name in the middle), and X
// let go plays it and puts the wheel away. X tapped and let go with none picked leaves the wheel up: then the slot the
// cursor points to is picked, and a click on a slot, X again or Esc puts it away. On touch the round button (under the
// chat's, in the corner's column down the left edge) opens it and a tap on a slot plays it. It's a dialog
// (ui/dialogs.ts): Esc puts it away before it pauses, and the close views' mouse look lets the pointer go while it's up.
// The one playing is ringed; with the hero sat, every one is faded (any key gets him up first). Shown only where
// emotes are played (`emotesHere`).
import { EMOTE, EMOTES, emoteOf, type EmoteId } from '../../../data/emotes';
import { dropGoneEmotes, emoteFree, emotePlaying, emotesHere, playEmote } from '../../../game/emotes';
import { input, isDown, wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { G } from '../../../state';
import { dialog } from '../../dialogs';
import { screen } from '../../screenKit';
import { TOUCH } from '../../controlsSheet';
import { uiScales } from '../../scale';
import { WHEEL, drawEmotes, slotAngle } from './emotesSheet';

let wheel: HTMLElement | null = null, opener: HTMLElement | null = null, name: HTMLElement | null = null;
let open = false, openerShown = false;
/** when the X that opened the wheel was pressed (ms, `performance.now`) while it's still held, or 0 */
let heldSince = 0;
/** the mouse's way from the wheel's middle while X is held (css px: its moves added up, `movementX` and `Y`, the pointer
 *  locked or not alike; a move over `WHEEL.jump` in one event is the browser's as the lock is let go, not the hand's) */
const pull = { x: 0, y: 0 };
/** the slot picked now (its emote), and each slot's state as last shown, so a class changes only as it changes */
let picked: EmoteId | null = null;
/** whether the mouse has moved since the wheel opened (till it has, where it last stood picks nothing: a cursor not
 *  yet moved in this page reads as the screen's corner) */
let moved = false;
const shown = new Map<HTMLElement, string>();

/** Where the wheel may show: where emotes are played, the game not paused. */
const allowed = (): boolean => emotesHere() && !G.menuOpen;

function setOpen(on: boolean): void {
  if (open === on || !wheel) return;
  open = on;
  wheel.classList.toggle('hidden', !on);
  opener?.classList.toggle('on', on);
  pull.x = pull.y = 0;
  picked = null;
  moved = false;
  if (!on) heldSince = 0;
}

/** Emote `id` played from the wheel (if it may be now), and the wheel put away. */
function play(id: EmoteId | null): void {
  if (id && playEmote(id)) sfx.click();
  setOpen(false);
}

/** The slot a way (`x` right, `y` down, css px) from the wheel's middle points to: none inside the dead middle. */
function slotAt(x: number, y: number): EmoteId | null {
  if (Math.hypot(x, y) < WHEEL.dead * uiScales.ui) return null;
  const angle = Math.atan2(x, -y), step = (2 * Math.PI) / EMOTES.length;
  let best = 0, bestOff = Infinity;
  EMOTES.forEach((_e, i) => {
    const off = Math.abs(Math.atan2(Math.sin(angle - slotAngle(i)), Math.cos(angle - slotAngle(i))));
    if (off < bestOff) { bestOff = off; best = i; }
  });
  return bestOff <= step / 2 + 1e-6 ? EMOTES[best].id : null;
}

dialog({ open: () => open, close: () => setOpen(false) });

screen({
  init() {
    wheel = document.getElementById('emotes');
    opener = document.getElementById('emote-btn');
    if (!wheel) return;
    wheel.innerHTML = '<div class="em-ring"></div><div class="em-name"></div>' + EMOTES.map((e, i) =>
      `<button class="em-btn" type="button" data-emote="${e.id}" data-slot="${i}" aria-label="${e.name}" style="--x: ${Math.sin(slotAngle(i)).toFixed(3)}; --y: ${(-Math.cos(slotAngle(i))).toFixed(3)}"><span class="em-glyph" aria-hidden="true">${e.glyph}</span><span class="em-word">${e.name}</span></button>`,
    ).join('');
    name = wheel.querySelector('.em-name');
    for (const button of wheel.querySelectorAll<HTMLButtonElement>('.em-btn')) {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        play(emoteOf(button.dataset.emote)?.id ?? null);
        button.blur();
      });
      // (a press on a slot is the slot's, never the game's beneath it)
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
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
      if (open) setOpen(false);
      else { setOpen(true); heldSince = performance.now(); }
    }
    const touchShown = can && TOUCH();
    if (opener && openerShown !== touchShown) {
      openerShown = touchShown;
      opener.classList.toggle('hidden', !touchShown);
    }
    if (!open) return;
    // --- the slot picked: by the mouse's moves while X is held, else by where the cursor points (none on touch) ---
    const mouse = input.mouse;
    if (heldSince > 0) {
      picked = slotAt(pull.x, pull.y);
      if (!isDown(EMOTE.key)) {
        // (let go: the slot picked played; tapped with none picked, the wheel stays up for a click)
        if (picked || performance.now() - heldSince > WHEEL.tap * 1000) { play(picked); return; }
        heldSince = 0;
      }
    } else if (!input.touchMode) {
      picked = moved ? slotAt(mouse.x - innerWidth / 2, mouse.y - innerHeight / 2) : null;
      // (a click in a slot's way plays it, on its button or not)
      if (picked && wasPressed('mouse0')) { play(picked); return; }
    }
    // --- the slots shown: picked lit, the one playing ringed, the ones not to be played now faded ---
    const now = emotePlaying();
    for (const button of wheel.querySelectorAll<HTMLElement>('.em-btn')) {
      const def = emoteOf(button.dataset.emote);
      if (!def) continue;
      const state = !emoteFree(def.id) ? 'off' : `${now === def.id ? 'on' : ''}${picked === def.id ? ' sel' : ''}`;
      if (shown.get(button) === state) continue;
      shown.set(button, state);
      button.classList.toggle('off', state === 'off');
      button.classList.toggle('on', state.startsWith('on'));
      button.classList.toggle('sel', state.endsWith('sel'));
    }
    const words = picked ? emoteOf(picked)?.name ?? '' : '';
    if (name && name.textContent !== words) name.textContent = words;
  },
});
