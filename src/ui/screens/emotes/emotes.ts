// The emotes' list (#993; game/emotes.ts plays them): X in the village opens it and closes it, as does the round
// button on touch (under the chat's, in the corner's column down the left edge); a click or a tap on one plays it and
// puts the list away. It's a dialog (ui/dialogs.ts): Esc puts it away before it pauses, and the close views' mouse look
// lets the pointer go while it's up, to click it. The one playing is lit; with the hero sat, every one is faded (any
// key gets him up first). Shown only where emotes are played (`emotesHere`).
import { EMOTE, EMOTES, emoteOf } from '../../../data/emotes';
import { dropGoneEmotes, emoteFree, emotePlaying, emotesHere, playEmote } from '../../../game/emotes';
import { wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { G } from '../../../state';
import { dialog } from '../../dialogs';
import { screen } from '../../screenKit';
import { TOUCH } from '../../controlsSheet';
import { drawEmotes } from './emotesSheet';

let list: HTMLElement | null = null, opener: HTMLElement | null = null;
let open = false, openerShown = false;
/** each button's state as last shown (`on` playing, `off` not to be played now), so a class is changed only as it
 *  changes */
const shown = new Map<HTMLElement, string>();

/** Where the list may show: where emotes are played, the game not paused. */
const allowed = (): boolean => emotesHere() && !G.menuOpen;

function setOpen(on: boolean): void {
  if (open === on || !list) return;
  open = on;
  list.classList.toggle('hidden', !on);
  opener?.classList.toggle('on', on);
}

dialog({ open: () => open, close: () => setOpen(false) });

screen({
  init() {
    list = document.getElementById('emotes');
    opener = document.getElementById('emote-btn');
    if (!list) return;
    list.innerHTML = EMOTES.map((e) =>
      `<button class="em-btn" type="button" data-emote="${e.id}"><span class="em-glyph" aria-hidden="true">${e.glyph}</span>${e.name}</button>`,
    ).join('');
    for (const button of list.querySelectorAll<HTMLButtonElement>('.em-btn')) {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        const def = emoteOf(button.dataset.emote);
        if (def && playEmote(def.id)) sfx.click();
        setOpen(false);
        button.blur();
      });
      // (a press on a button is the button's, never the game's beneath it)
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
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
    if (!list) return;
    const can = allowed();
    if (!can) setOpen(false);
    else if (wasPressed(EMOTE.key)) setOpen(!open);
    const touchShown = can && TOUCH();
    if (opener && openerShown !== touchShown) {
      openerShown = touchShown;
      opener.classList.toggle('hidden', !touchShown);
    }
    if (!open) return;
    const now = emotePlaying();
    for (const button of list.querySelectorAll<HTMLElement>('.em-btn')) {
      const def = emoteOf(button.dataset.emote);
      if (!def) continue;
      const state = !emoteFree(def.id) ? 'off' : now === def.id ? 'on' : '';
      if (shown.get(button) === state) continue;
      shown.set(button, state);
      button.classList.toggle('off', state === 'off');
      button.classList.toggle('on', state === 'on');
    }
  },
});
