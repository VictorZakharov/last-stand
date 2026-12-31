// Rowan can speak while the rest of the HUD is hidden. The reward belongs to ordinary play after the shot.
import { along, now, reducedMotion } from './kit/motion';
import { layer, onFrame, Panel } from './kit/panel';
import { ACCENT, FRAME, HIGHLIGHT, INK } from './kit/theme';
import { SKIP_LAYER } from './sceneSkipPanel';
import type { TextStyle } from './overlay/paint';

const TITLE = 'The Last Wagon';
const BENEFIT = '15% off at every merchant';
const SECONDS = 6;
const HEADING: TextStyle = { face: 'display', size: 16, weight: 700, upper: true, spacing: 2, color: ACCENT };
const DIALOGUE: TextStyle = {
  face: 'body', size: 24, line: 1.22, weight: 600, color: '#fff3db',
  shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }],
};
let speech: ReturnType<typeof subtitles> | undefined;
let notice: ReturnType<typeof completion> | undefined;
let dismiss: (() => void) | undefined;
let caption = '', speakerName = '', reward = '', repeated = false;

function heading(parent: Panel, text: string) {
  const row = new Panel(parent, {
    direction: 'row', alignSelf: 'stretch', alignItems: 'center', justify: 'center', gap: 12,
  });
  const rule = () => new Panel(row, { width: 42, height: 1 }, { fill: FRAME });
  rule();
  const title = new Panel(row);
  title.say(text, HEADING);
  rule();
  return title;
}

function subtitles() {
  // Leave the bottom 74 HUD pixels to both versions of the skip prompt, including its progress strip.
  const root = new Panel(layer(SKIP_LAYER), {
    position: 'absolute', inset: ['auto', 0, 86, 0], direction: 'row', justify: 'center',
  });
  const band = new Panel(root, {
    width: '90%', maxWidth: 650, direction: 'column', padding: [9, 16, 12, 16], gap: 3, border: [1, 0],
  }, {
    fill: ['rgba(29,21,15,.83)', 'rgba(9,7,5,.94)'], border: 'rgba(196,156,93,.65)', radius: 4, hits: false,
    shadow: { blur: 10, y: 3, color: 'rgba(0,0,0,.38)' },
  });
  const speaker = heading(band, 'Rowan');
  return { root, band, speaker, words: new Panel(band, { width: '100%' }) };
}

/** Draw the line until the next cue. No argument ends it, including when the player skips the shot. */
export function wagonCaption(text = '', name = 'Rowan'): void {
  if (text === caption && (!text || name === speakerName)) return;
  caption = text;
  speakerName = name;
  if (!text) {
    speech?.root.show(false);
    return;
  }
  speech ??= subtitles();
  speech.speaker.say(name, HEADING);
  speech.root.show(true);
  speech.words.say(text, DIALOGUE, 'center');
}

function completion() {
  const root = new Panel(null, {
    position: 'absolute', inset: ['10%', 0, 'auto', 0], direction: 'row', justify: 'center',
  });
  const card = new Panel(root, {
    width: '76%', maxWidth: 418, padding: [14, 16, 16, 16], direction: 'column', gap: 4, border: 1,
  }, {
    fill: ['rgba(42,31,20,.96)', 'rgba(17,14,12,.95)'], border: FRAME, radius: 6, hits: false,
    shadow: { blur: 14, y: 4, color: 'rgba(0,0,0,.58)' },
  });
  heading(card, 'Journey complete');
  new Panel(card, { width: '100%' }).say(TITLE, {
    face: 'display', size: 30, line: 1.18, weight: 700, color: INK,
  }, 'center');
  new Panel(card, { alignSelf: 'center', width: '78%', height: 1, margin: [4, 0, 2, 0] }, { fill: FRAME });
  new Panel(card, { width: '100%' }).say(BENEFIT, {
    face: 'body', size: 24, weight: 700, line: 1.14, color: HIGHLIGHT,
  }, 'center');
  return { root, card, scope: new Panel(card, { width: '100%' }) };
}

/** A repeat trip keeps the same benefit. No input or modal state is taken from the player. */
export function wagonComplete(repeat: boolean): void {
  dismiss?.();
  repeated = repeat;
  const detail = repeat ? 'Your discount is still active.' : 'Applies to all heroes on this save.';
  reward = `${BENEFIT}. ${detail}`;
  notice ??= completion();
  const { root, scope } = notice;
  root.show(true).look({ opacity: 1 });
  scope.say(detail, { face: 'body', size: 18, line: 1.2, weight: 500, color: INK }, 'center');
  const began = now();
  dismiss = onFrame(() => {
    const t = along(began, SECONDS);
    if (t < 1) {
      if (t > 0.9 && !reducedMotion()) root.look({ opacity: (1 - t) * 10 });
      return;
    }
    root.show(false);
    reward = '';
    dismiss?.();
    dismiss = undefined;
  });
}

/** The lab reads what is showing and the two painted boxes in CSS pixels after a frame. */
export function wagonNotice() {
  const captionBox = speech?.band.seen ? speech.band.rect() : null;
  const rewardBox = notice?.card.seen ? notice.card.rect() : null;
  return { caption: captionBox ? caption : '', reward: rewardBox ? reward : '',
    repeat: !!rewardBox && repeated, captionBox, rewardBox };
}
