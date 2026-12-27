// The same short, seated gestures as the other tabletop games. playEmote also tells the party.
import { CHESS_REACTIONS, EMOTE, EMOTES, type EmoteDef } from '../../../data/emotes';
import { sfx } from '../../../core/audio';
import { input, isDown, spendPress, wasPressed } from '../../../core/input';
import { emoteFree, playEmote } from '../../../game/emotes';
import { elementAt } from '../../kit/forward';
import { emoteIcon } from '../emotes/emoteIcons';

export function chessEmotes(handsFree: () => boolean, canPreview: () => boolean, preview: () => void) {
  const root = document.getElementById('chess')!;
  const button = root.querySelector<HTMLButtonElement>('.ch-react')!;
  const panel = root.querySelector<HTMLElement>('.ch-box')!;
  const picker = root.querySelector<HTMLElement>('.ch-picker')!;
  const heading = picker.querySelector<HTMLElement>('#ch-preview-title')!;
  const camera = picker.querySelector<HTMLButtonElement>('.ch-reaction-cam')!;
  let follow = false;
  function showCamera(): void {
    const allowed = canPreview();
    heading.textContent = allowed ? '1–3 · Reaction cam' : '1–3 · Keep current view';
    camera.classList.toggle('hidden', !allowed);
    const moving = allowed && follow;
    camera.classList.toggle('on', moving);
    camera.setAttribute('aria-pressed', String(moving));
    camera.textContent = moving ? 'On' : 'Off';
    for (const choice of gestures) {
      choice.querySelector('.ch-cam-state')!.textContent = !allowed ? 'Fixed view' : moving ? 'Cam on' : 'Cam off';
    }
  }
  camera.onclick = () => {
    if (!open || !canPreview()) return;
    sfx.click();
    follow = !follow;
    showCamera();
  };

  let pending: EmoteDef['id'] | null = null;
  let playing = false, open = false;
  let heldSince: number | null = null, digit = '';

  function show(on: boolean): void {
    if (on === open) return;
    open = on;
    if (open) showCamera();
    heldSince = null;
    digit = '';
    panel.classList.toggle('hidden', open);
    picker.classList.toggle('hidden', !open);
    button.setAttribute('aria-expanded', String(open));
  }

  const available = () => playing && !pending && handsFree() && emoteFree('wave');
  function toggle(): void {
    if (!open && !available()) return;
    sfx.click();
    show(!open);
  }
  button.onclick = toggle;
  picker.querySelector<HTMLButtonElement>('.ch-back')!.onclick = toggle;
  function gesture({ id, name }: EmoteDef, showRoom: boolean) {
    const choice = document.createElement('button');
    choice.className = 'ch-gesture';
    choice.dataset.emote = id;
    choice.innerHTML = emoteIcon(id) + '<span>' + name + '</span>';
    const state = document.createElement('span');
    state.className = 'ch-cam-state';
    state.textContent = 'Fixed view';
    choice.append(state);
    choice.onclick = () => {
      if (!open || !available()) return;
      if (showRoom && follow && canPreview()) {
        pending = id;
        preview();
      } else if (!playEmote(id)) return;
      sfx.click();
      show(false);
    };
    return choice;
  }
  const gestures = EMOTES.filter(e => e.lasts).map(e => gesture(e, true));
  const reactions = CHESS_REACTIONS.map(e => gesture(e, false));
  picker.querySelector('.ch-gestures')!.replaceChildren(...gestures);
  picker.querySelector('.ch-reactions')!.replaceChildren(...reactions);
  const choices = [...gestures, ...reactions];

  // The picker takes the camera numbers until the chosen key goes up, even on the frame it closes.
  function keys(): boolean {
    if (wasPressed(EMOTE.key)) {
      spendPress(EMOTE.key);
      toggle();
      if (open) heldSince = performance.now();
      else return true;
    }
    if (!open) return false;
    for (let i = 0; i < choices.length; i++) {
      const key = String(i + 1);
      if (wasPressed(key)) {
        spendPress(key);
        digit = key;
      }
    }
    if (digit && !isDown(digit)) choices[Number(digit) - 1].click();
    else if (heldSince !== null && !isDown(EMOTE.key)) {
      const held = performance.now() - heldSince >= EMOTE.tapMs;
      heldSince = null;
      if (held && !digit) {
        const target = elementAt(input.mouse.x, input.mouse.y);
        const choice = choices.find(button => button.contains(target));
        if (choice) choice.click();
        else show(false);
      }
    }
    return true;
  }

  return {
    keys,
    toggle,
    get open() { return open; },
    get pending() { return pending !== null; },
    update(active: boolean, approaching = false) {
      // Start the whole gesture in frame. A new grip or leaving the table cancels it.
      if (pending && (!active || !handsFree() || !emoteFree(pending))) pending = null;
      if (pending && !approaching) {
        playEmote(pending);
        pending = null;
      }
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
        button.title = pending ? 'Framing your gesture' : disabled ? 'Wait until your hands are free' : 'Emotes (X)';
      }
    },
  };
}
