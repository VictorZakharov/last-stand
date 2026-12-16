// The same short, seated gestures as the other tabletop games. playEmote also tells the party.
import { CHESS_REACTIONS, EMOTES, type EmoteDef } from '../../../data/emotes';
import { sfx } from '../../../core/audio';
import { emoteFree, playEmote } from '../../../game/emotes';
import { emoteIcon } from '../emotes/emoteIcons';

export function chessEmotes(handsFree: () => boolean, preview: () => void) {
  const root = document.getElementById('chess')!;
  const button = root.querySelector<HTMLButtonElement>('.ch-react')!;
  const panel = root.querySelector<HTMLElement>('.ch-box')!;
  const picker = root.querySelector<HTMLElement>('.ch-picker')!;
  let playing = false, open = false;

  function show(on: boolean): void {
    if (on === open) return;
    open = on;
    panel.classList.toggle('hidden', open);
    picker.classList.toggle('hidden', !open);
    button.setAttribute('aria-expanded', String(open));
  }

  const available = () => playing && handsFree() && emoteFree('wave');
  function toggle(): void {
    if (!open && !available()) return;
    sfx.click();
    show(!open);
  }
  button.onclick = toggle;
  picker.querySelector<HTMLButtonElement>('.ch-back')!.onclick = toggle;
  function gesture({ id, name }: EmoteDef) {
    const choice = document.createElement('button');
    choice.className = 'ch-gesture';
    choice.dataset.emote = id;
    choice.innerHTML = emoteIcon(id) + '<span>' + name + '</span>';
    choice.onclick = () => {
      if (!open || !available() || !playEmote(id)) return;
      sfx.click();
      show(false);
      preview();
    };
    return choice;
  }
  picker.querySelector('.ch-gestures')!.replaceChildren(...EMOTES.filter(e => e.lasts).map(gesture));
  picker.querySelector('.ch-reactions')!.replaceChildren(...CHESS_REACTIONS.map(gesture));

  return {
    toggle,
    get open() { return open; },
    update(active: boolean) {
      if (playing !== active) {
        playing = active;
        panel.classList.toggle('ch-playing', active);
        button.classList.toggle('hidden', !active);
      }
      const disabled = !available();
      if (disabled) show(false);
      if (button.disabled !== disabled) {
        button.disabled = disabled;
        button.classList.toggle('off', disabled);
        button.title = disabled ? 'Wait until your hands are free' : 'Emotes (X)';
      }
    },
  };
}
