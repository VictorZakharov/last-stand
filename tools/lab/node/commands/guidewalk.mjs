// `npm run lab -- guidewalk`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { whyFrozen } from '../freezes.mjs';

/** `lab guidewalk`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the guide walked as a player walks it: opened by G over a paused run, the page\'s time flowing, every '
    + 'section and entry clicked where the kit draws it; each click (its handlers and the layout it leaves) and every '
    + 'frame till its page is made within a 144th of a second, the page made within 6 frames, and no text shown '
    + 'without its slot of the atlas (`--canary=atlas` keeps the atlas in the game\'s step alone, `--canary=stall` '
    + 'holds the first entry\'s click 10 ms, `--canary=repaint` paints every label again at a repack, '
    + '`--canary=moved` copies each repack\'s labels from 2 px beside them, `--canary=over` leaves the frames to be '
    + 'drawn over a kept scene as drawn, `--canary=stale` '
    + 'sends a text\'s look without its picture); with `--wheel`, the heroes\' words and the tips scrolled down and '
    + 'back as the pictures are made, no line left with no words (`--canary=unqueued` queues such a line as it was); '
    + 'the foes clicked through fast (one a frame, at a player\'s pace, '
    + 'several between two frames), each text\'s look in the engine held to the page\'s; last, '
    + 'a still page packed again must leave its frame as it was, and its UI changed must be drawn over the kept '
    + 'scene as the frame drawn whole shows it',
  help: 'the guide opened by G in a run (paused) and every page clicked on the browser\'s clock: a click or a frame '
    + 'over 6.94 ms, a page made later than 6 frames, or a text shown blank is a problem',
  options: {
    canary: {
      kind: 'choice',
      choices: ['atlas', 'stall', 'repaint', 'moved', 'over', 'stale', 'redrawn', 'unqueued', 'rebuilt', 'unready',
        'shifting', 'faceless'],
      usage: 'atlas|stall|repaint|moved|over|stale|redrawn|unqueued|rebuilt|unready|shifting|faceless',
      help: 'plant a fault the measure must catch: the atlas kept by the game\'s step alone, never while paused '
        + '(atlas), the first entry\'s click held 10 ms (stall), or a repack painting every label again in place of '
        + 'moving them on the GPU (repaint), a repack\'s moves copied from 2 px beside their labels (moved), or the '
        + 'frames to be drawn over a kept scene left as drawn (over), or a text\'s look sent to the '
        + 'engine without its picture once the rapid clicks are done (stale), or no picture of a still scene '
        + 'kept where it\'s drawn straight onto the screen, each frame over it drawing the scene again (redrawn: '
        + 'with --boot verylow), or a line scrolled into view queued with its parent alone (unqueued: with --wheel), '
        + 'or the hero built again at each click (rebuilt: with --heroes), or every page kept ready let go at each '
        + 'click (unready: with --clicks), the guide shown as it\'s made (shifting: with --open), or a failed '
        + 'hero tab portrait (faceless: with --faces)',
    },
    clicks: {
      kind: 'switch',
      help: 'the guide clicked round as a hand does, over each control first and then straight on it as a finger: '
        + 'every click shown within 20 ms, the swap itself within 0.1 ms, and what the pages kept ready hold '
        + '(its canary: unready)',
    },
    faces: {
      kind: 'switch',
      help: 'open Heroes untouched. Check the tabs and standing hero on the first frame and the fade to weapon art '
        + '(its canary: faceless)',
    },
    film: {
      kind: 'switch',
      help: 'record the standing hero fading into the weapon illustration at 30 fps (implies --faces)',
    },
    open: {
      kind: 'choice',
      choices: ['foes', 'bosses', 'heroes', 'tips'],
      usage: 'foes|bosses|heroes|tips',
      help: 'the guide opened by G for the first time, where it was left on that section, every frame read: it comes '
        + 'in one frame, whole, and nothing but its pictures\' places changes after (its canary: shifting)',
    },
    why: {
      kind: 'switch',
      help: 'with --clicks, the browser traced meanwhile: what each of its threads did while the page stood frozen '
        + '(its times are the trace\'s, not to be compared)',
    },
    heroes: {
      kind: 'switch',
      help: 'every hero and every way he fights clicked alone, none of his pictures made and then again: how long he '
        + 'takes to show, never gone while his weapon changes, and the tabs\' faces (its canary: rebuilt)',
    },
    slow: {
      kind: 'number',
      usage: 'n',
      help: 'with --heroes: the page\'s CPU slowed n times, as on a PC busy with other work (its limits n times '
        + 'longer)',
    },
    still: {
      kind: 'switch',
      help: 'the walk\'s last checks alone, a still page packed again and drawn over its kept scene (its canaries: '
        + 'moved, over, redrawn)',
    },
    wheel: {
      kind: 'switch',
      help: 'the heroes\' How to play and the tips alone, scrolled down and back by the wheel as the guide\'s '
        + 'pictures are made: every line it shows must have its words once it stands (its canary: unqueued)',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    // (its tunes set on the page before the walk: accepted and never passed, `--tune guideMorph.on=0` changed nothing)
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    const walk = () => side.command('guideWalk', {
      canary: options.canary,
      still: Boolean(options.still),
      wheel: Boolean(options.wheel),
      heroes: Boolean(options.heroes),
      faces: Boolean(options.faces),
      film: Boolean(options.film),
      clicks: Boolean(options.clicks),
      open: options.open ?? (options.canary === 'shifting' ? 'foes' : undefined),
      slow: options.slow,
      tune,
    });
    return options.why ? whyFrozen(side, walk) : walk();
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('guidewalk'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
