// `npm run lab -- heropick`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { frameThreads } from '../frameThreads.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab heropick`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "a first visit's hero picked on the hero selection screen, by a finger's tap and by the mouse (each " +
    'landing in the lobby, no run started or waiting for the warm-up, the click after the press reaching nothing ' +
    "past the screen; `--screen 640x360@3` puts Enter the Arena under the hero, `--canary` lets the tap's click " +
    "through; on an upright phone's screen, `384x832@3.75`, the tap is held behind the turn notice and goes " +
    'on as the screen turns sideways, `--canary` taking the notice off; `--quick` the mage picked at once on a ' +
    'slowed CPU, the others still warming, the view changed ' +
    'meanwhile: every hero drawn where he stands, none on the fountain; `--startup` the first 600 village ' +
    'frames after Enter and any delayed two-sided pool pipelines on WebGPU, `--returning` the same frames ' +
    'starting directly in the village with a saved hero)',
  help:
    "a first visit's hero picked on the hero selection screen (booted as --first, the mage in focus): a " +
    "finger's tap on him, then the screen opened again as a first visit's and the mouse's click; each must " +
    "land in the lobby with no run started, the browser's click after the press reaching nothing of the lobby",
  // (`check --every`'s command line: a first visit's hero, the mage)
  audit: ['--class', 'mage'],
  options: {
    threads: {
      kind: 'switch',
      help: 'with --startup or --returning, compare elapsed and Chrome thread time on the first three frames',
    },
    returning: {
      kind: 'switch',
      help: 'time the first 600 drawn frames of a saved hero in the village with combat still cold',
    },
    startup: {
      kind: 'switch',
      help: 'choose the first hero immediately and time the first ten seconds of village frames, including late ' +
        'pooled shaders',
    },
    silhouettes: {
      kind: 'switch',
      help: 'trace the posed first-visit models into out/heropick/heroContours.ts for the loading silhouettes',
    },
    canary: {
      kind: 'switch',
      help: 'plant a fault the measure must catch: the click after a choosing tap let through to the lobby',
    },
    quick: {
      kind: 'switch',
      help: 'the mage picked at once, the other heroes still warming behind the screen, the CPU slowed, then '
        + 'followed till their warm-up is done: no hero may stand in the scene that no one plays or shows',
    },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.threads && !(options.startup || options.returning)) {
      throw new Error('heropick: --threads requires --startup or --returning');
    }
    if (options.returning) {
      if (options.first || options.quick || options.silhouettes || options.startup) {
        throw new Error('heropick: --returning requires a saved hero, without first-visit options');
      }
      options.cold = true;
      return;
    }
    // (a first visit's boot alone opens on the hero selection screen, its hero the mage)
    options.first = true;
    if (options.startup) options.cold = true;
    options.class ??= 'mage';
  },
  each(side, options) {
    return frameThreads(side, !!options.threads, () => side.command('heropick', {
      canary: Boolean(options.canary), quick: Boolean(options.quick),
      silhouettes: Boolean(options.silhouettes), startup: Boolean(options.startup),
      returning: Boolean(options.returning),
    }), true);
  },
  // (--quick's moment written: the screen as the other heroes first stand on the village's hall's dais)
  async finish(results, options, session) {
    const dir = session.outFor('heropick');
    if (options.silhouettes && !options.canary) {
      const { mkdir, writeFile } = await import('node:fs/promises');
      const { join } = await import('node:path');
      const result = results.at(-1)[1];
      if (result.contours && !result.problems.length) {
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, 'heroContours.ts'), result.contours);
      }
    }
    return textWithMoments(results, dir, session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
