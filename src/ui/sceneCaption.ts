// A cutscene's caption (the Trials' key scene and victory scene; `game/sceneCaptions.ts` says what and when): a line
// at the screen's foot, centred, in the village tour's lettering (display face, a dark band behind it), on the layer
// the skip prompt is on, so it is the one thing over the scene besides it (`layerAlone`). Painted again only as its
// words change; nothing in it moves or flashes.
import { Panel, layer } from './kit/panel';
import { INK } from './kit/theme';
import type { TextStyle } from './overlay/paint';
import { uiScales } from './scale';
import { SKIP_LAYER, skipBox } from './sceneSkipPanel';

const WORDS: TextStyle = {
  face: 'display', size: 20, weight: 600, color: INK, line: 1.4,
  shadows: [{ x: 0, y: 1, blur: 6, color: '#000' }, { x: 0, y: 0, blur: 14, color: '#000' }],
};

let drawn: { root: Panel; words: Panel } | null = null;
/** the words said last (for a harness) */
let said = '';

/** the band's greatest width, and the gap it keeps over the skip prompt (px of the UI's own scale, as its panels') */
const WIDEST = 760;
const OVER_SKIP = 8;
/** where its foot stands, off the screen's: a share, or over the skip prompt (px of its scale) */
const FOOT = '9%';
let foot: number | typeof FOOT = FOOT;

/** The band's foot: over the skip prompt where the two would meet (on a phone it covered the lines' last words). */
function footNow(): number | typeof FOOT {
  const skip = skipBox(), k = uiScales.hud;
  const right = innerWidth / 2 + Math.min(WIDEST * k, innerWidth * 0.88) / 2;
  return skip && right > skip.x - OVER_SKIP * k ? Math.ceil((innerHeight - skip.y) / k + OVER_SKIP) : FOOT;
}

/** The caption's panels, made the first time it shows: a band along the screen's foot, its line wrapped in the
 *  middle 88% of the width. */
function make(): { root: Panel; words: Panel } {
  const root = new Panel(layer(SKIP_LAYER), {
    position: 'absolute', inset: ['auto', 0, FOOT, 0], direction: 'row', justify: 'center',
  });
  const box = new Panel(root, { padding: [8, 18, 9, 18], width: '88%', maxWidth: WIDEST, direction: 'row' },
    { fill: 'rgba(8,6,4,.55)', radius: 4, hits: false });
  return { root, words: new Panel(box, { grow: 1, shrink: 1, minWidth: 0 }) };
}

/** The line shown (`null`: none). */
export function showCaption(text: string | null): void {
  if (text === null || text === '') {
    drawn?.root.show(false);
    said = '';
    return;
  }
  drawn ??= make();
  drawn.root.show(true);
  const at = footNow();
  if (at !== foot) drawn.root.style({ inset: ['auto', 0, foot = at, 0] });
  said = text;
  drawn.words.say(text, WORDS, 'center');
}

/** What the caption says now, or none (for a harness). */
export const captionSaid = (): string => said;
