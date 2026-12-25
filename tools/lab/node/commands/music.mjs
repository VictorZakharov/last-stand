// `npm run lab -- music`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab music`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each biome\'s music as the player hears it (its lobby, a run\'s countdowns, fights and wins, a hidden tab '
    + 'and the bank back: which track plays, how it fades, where it comes in, what reaches WebAudio)',
  help: 'each biome\'s music played through as the player hears it: its lobby, a run\'s countdown, the first '
    + 'wave\'s fight and its win, the next wave, the tab hidden and shown again mid-fight, and the bank back to the '
    + 'lobby, every frame judged by what the game sends to WebAudio and what each track\'s output carries: a track '
    + 'rising where another is wanted, a level cut rather than faded, a fresh track not from its top, a track back '
    + 'elsewhere than where it was left (the lobby\'s between waves, the battle\'s from wave to wave), a loop off '
    + 'its track\'s, a battle track not decoded '
    + 'within the countdown, a silent track kept decoded and one unheard where it\'s wanted (or heard where it '
    + 'isn\'t) are problems; at Odo\'s door (in, the tab hidden inside, out, in and straight out) two tracks '
    + 'heard at once, and the village\'s track back more than 5 ms from where it was paused; and through a talk (with '
    + 'Hollis, and at Odo\'s counter: held, shut at once, another opened as the music comes back) any music heard, or '
    + 'none back after it',
  options: {
    'shop-clip': {
      kind: 'switch',
      help: "record the walk into and out of Odo's Wares with the game's music in out/music/odo-walk.webm",
    },
    biomes: {
      kind: 'list',
      usage: 'a,b',
      choices: ['crypt', 'desert', 'forest'],
      default: 'forest,crypt',
      help: 'the biomes, in turn: crypt, desert, forest',
    },
    canary: {
      kind: 'switch',
      help: 'plant faults the judge must catch, in a round played again: the biome\'s battle track played as '
        + 'another\'s, the lobby\'s fade in cut to a twentieth of a second, every fresh track started 5 s in, '
        + 'every track coming back started from its top, Odo\'s track faded in at his door with the village\'s '
        + 'still heard, the village\'s played on under a talk',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options['shop-clip']) {
      return side.command('shopClip', {}, { ms: 45000, at: 'walking through the shop' });
    }
    return side.command('music', { biomes: options.biomes, canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    if (options['shop-clip']) {
      const dir = session.outFor('music');
      mkdirSync(dir, { recursive: true });
      for (const [turn, result] of results) {
        if (result.clip) writeFileSync(join(dir, turn.filePrefix + 'odo-walk.webm'), Buffer.from(result.clip, 'base64'));
      }
    }
    return results.map(([turn, result]) => turn.name + '\n' + asText(result)).join('\n\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
