// A cutscene's skip prompt (round 27, `game/sceneSkip.ts`), drawn by the engine in a layer of its own at the screen's
// bottom right: a key cap with E (on touch none, its words saying to hold a finger), "Hold to skip", and a gold fill
// running along its foot as it's held. A cutscene hides the UI (`showUi` in `game/trialRise.ts`), every panel but
// this layer's (`layerAlone`): it's the one thing over the scene. Nothing in it flashes; the fill moves with the hold.
import { Panel, layer } from './kit/panel';
import { layerAlone } from './kit/panelLayers';
import { FRAME, FRAME_DARK, HIGHLIGHT, INK, PANEL } from './kit/theme';
import type { TextStyle } from './overlay/paint';
import { input } from '../core/input';

/** its layer: over everything the kit draws but the turn notice */
export const SKIP_LAYER = 190;

const WORDS: TextStyle = {
  face: 'display', size: 15, spacing: 1.5, color: INK, upper: true,
  shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }],
};
const KEY: TextStyle = { face: 'display', size: 15, weight: 700, color: '#1a1206' };

/** The prompt's parts. */
interface Prompt { root: Panel; cap: Panel; keyText: Panel; words: Panel; fill: Panel }

let drawn: Prompt | null = null;
/** the words said last, so the label is painted again only as they change */
let said = '';

/** The prompt's panels, made the first time it shows. */
function make(): Prompt {
  const root = new Panel(layer(SKIP_LAYER), {
    position: 'absolute', inset: ['auto', 28, 28, 'auto'], direction: 'row', alignItems: 'center', gap: 10,
    padding: [8, 16, 10, 10], border: 1,
  }, { fill: PANEL, border: FRAME, radius: 6, hits: false });
  const cap = new Panel(root, {
    width: 26, height: 26, alignItems: 'center', justify: 'center', border: 1,
  }, { fill: [HIGHLIGHT, '#b8913e'], border: FRAME_DARK, radius: 4 });
  const keyText = new Panel(cap);
  const words = new Panel(root);
  const track = new Panel(root, { position: 'absolute', inset: ['auto', 6, 3, 6], height: 3 },
    { fill: 'rgba(255,255,255,.08)', radius: 2 });
  const fill = new Panel(track, { width: '0%', height: '100%' }, { fill: HIGHLIGHT, radius: 2 });
  keyText.say('E', KEY);
  return { root, cap, keyText, words, fill };
}

/** The prompt shown with its fill at `share` of the hold (0 to 1), or put away (`null`); the UI's other layers left
 *  out while it shows. */
export function showSkip(share: number | null): void {
  layerAlone(share === null ? null : SKIP_LAYER);
  if (share === null) {
    drawn?.root.show(false);
    return;
  }
  drawn ??= make();
  drawn.root.show(true);
  const touch = input.touchMode;
  drawn.cap.show(!touch);
  const words = touch ? 'Hold the screen to skip' : 'Hold to skip';
  if (words !== said) {
    said = words;
    drawn.words.say(words, WORDS);
  }
  drawn.fill.style({ width: `${Math.round(share * 1000) / 10}%` as `${number}%` });
}

/** The prompt's box (css px) while it shows: a caption stands over it where the screen is too narrow for both. */
export const skipBox = (): { x: number; y: number } | null => (drawn?.root.seen ? drawn.root.rect() : null);

/** Whether the prompt shows, and its box (screen px), for a harness. */
export function skipPrompt(): { shown: boolean; fill: number } {
  if (!drawn) return { shown: false, fill: 0 };
  const box = drawn.root.rect(), bar = drawn.fill.rect();
  if (!box || !bar) return { shown: false, fill: 0 };
  const track = drawn.fill.parent?.rect();
  const across = track?.w ?? 0;
  return { shown: box.w > 0 && box.h > 0, fill: across > 0 ? bar.w / across : 0 };
}
