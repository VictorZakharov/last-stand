// `npm run lab -- crossbow`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn, textWithSheetEach } from '../commandKit.mjs';
import { labError } from '../errors.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

const PARTS = ['bar', 'tap', 'spread', 'weight', 'night', 'damage'];

/** `lab crossbow`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the ranger\'s crossbow and its own skills (#1685): the bar it brings from a saved bow\'s and the '
    + 'bow\'s bar '
    + 'back after it, each shot at full power the moment it\'s tapped, Full Auto\'s '
    + 'headshots early and late in its spray, the walk and the hits its weight changes, and what '
      + 'Powderhead and Full Auto deal a second beside '
    + 'Briarflight and Hailfletch at one foe and a pack (`--parts bar,tap,spread,weight,damage`; `--film powderhead`: '
      + 'its cast at 30 '
    + 'fps in `out/crossbow-film`; `--canary`: the bow\'s skills left on the crossbow\'s bar)',
  help: 'the ranger\'s crossbow (--class ranger): its bar against the bow\'s, its shots tapped, and its own skills\' '
    + 'damage beside the bow\'s on the same keys',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    parts: { kind: 'list', usage: 'a,b', choices: PARTS, help: 'what is read (all by default)' },
    skill: { kind: 'text', usage: '<impl>', help: 'the damage of this skill\'s pair alone (powderhead or rattlebox)' },
    film: { kind: 'list', usage: 'a,b',
      help: 'these skills\' casts filmed instead (by impl), at a pack, 30 frames a second' },
    views: { kind: 'list', usage: 'a,b', choices: ['top', 'third', 'first'],
      help: 'the views filmed (third by default)' },
    shots: { kind: 'list', usage: 'a,b', choices: ['cast', 'close', 'battle'],
      help: 'with --film: each cast at a still pack (the default), its effect close up, a fight against foes '
        + 'that come' },
    canary: { kind: 'switch',
      help: 'the bow\'s skills left on the crossbow: the bar must be caught (with --film: one filmed on it; with '
        + '--parts spread: a stray that never grows)' },
  },
  async each(side, options, session) {
    if (options.film) {
      if (!options.film.every((impl) => /^\w+$/.test(impl))) throw labError('crossbow: --film takes a skill\'s impl');
      const dir = session.outFor('crossbow-film');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__labCrossbowFrame', (name, index, jpeg) => {
        if (!/^\w+-(top|third|first|close|battle)$/.test(name)
          || !Number.isSafeInteger(index)) throw labError('crossbow: a bad film frame');
        const file = `${side.filePrefix ?? ''}${name}-${String(index).padStart(4, '0')}.jpg`;
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
      });
    }
    return side.command('crossbow', {
      parts: options.parts ?? (options.canary ? ['bar'] : PARTS),
      skill: options.skill,
      film: options.film,
      views: options.views ?? ['third'],
      shots: options.shots ?? ['cast'],
      canary: Boolean(options.canary),
    });
  },
  finish: (results, _options, session) => textWithSheetEach(results, session.outFor('crossbow'), session.browser),
  textOf: asText,
  problemsOf: problemsIn,
};
