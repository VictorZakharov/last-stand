// `npm run lab -- barshow`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab barshow`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'the bottom bar read off the frame, frame by frame, after the bag is opened and shut by I and after the ' +
    'window goes full screen and comes back, each the first time and again: every frame after an event must be ' +
    'the picture the bar settles on, no canvas read back as it is painted, and where the window keeps its size ' +
    'none of its pictures painted and a few changes sent in the frame it shows (made ahead); the frame of each ' +
    'event says what it painted, and what the bar adds to it against the bar frozen (`--canary`: a few paints a ' +
    'frame; the bar made as it shows; one width kept; the stale room; one set of pieces kept; a canvas read ' +
    'back). With --liquid, turn, stop and time both orbs (--film records the motion)',
  help:
    'the bottom bar as drawn after it is shown anew (src/ui/bottomBar.ts, src/ui/barSculptArt.ts): the strip ' +
    'along the foot of the window read each frame and held to the frame the bar settles on, over the pixels the ' +
    'bar itself draws; a frame still apart from it is a redraw the player sees. The frame of each event and ' +
    'the frames after it say the pictures and pixels painted and the canvases read back (getImageData: a read ' +
    'waits for the GPU process, and none is allowed), then how long each took by the clock of the browser. ' +
    'The work of the bar itself in each such frame is counted apart (tools/lab/page/barWork.ts): the changes its ' +
    'tick sent the engine and which of its own pictures were painted; where the window keeps its size (the bag ' +
    'opened or shut) none may be painted and at most 30 changes sent, the bar being made and painted ahead, out ' +
    'of sight, at both widths it stands at (the bag opened in the yard in full screen too, where the two ' +
    'widths differ and the bag changes which bars show; in the reported window, short and wide, they are one ' +
    'width). Last, the same frame timed with the bar following and with it ' +
    'frozen, in turns, the middle of 9: what the bar adds to it (a reading for a quiet machine, never held). ' +
    'With --film alone, measure and record the inventory slide and the clasp opening and closing in the yard ' +
    '(--canary uses reduced motion for an instant switch).',
  options: {
    liquid: {
      kind: 'switch',
      help: 'reverse direction and stop with both orbs part full, time motion and the still bar',
    },
    film: {
      kind: 'switch',
      help: 'record and check the inventory slide, or with --liquid capture the turn and settling at 60 fps',
    },
    canary: {
      kind: 'switch',
      help: 'the paints held to a few a frame, the bar made only as it shows and at one width alone, the room of '
        + 'the bag read stale, one set of pieces kept with none made ahead, a canvas read back each frame: each '
        + 'must be caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.liquid) return side.command('barLiquid', { film: !!options.film, canary: !!options.canary });
    return side.command('barShow', { film: !!options.film, canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor(options.liquid ? 'barliquid' : 'barshow'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
