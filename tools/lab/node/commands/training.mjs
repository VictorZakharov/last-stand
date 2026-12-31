// `npm run lab -- training`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asReturn } from '../asReturn.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the hourglass film's frames a second: every third of the game's */
const GLASS_RATE = 20;

/**
 * `runTrainingCoop` (trainingCoop.mjs), imported as the command runs: it loads co-op's link (coop.mjs),
 * which the command line, reading every command, never needs.
 */
async function runTrainingCoop(...args) {
  const { runTrainingCoop: run } = await import('../trainingCoop.mjs');
  return run(...args);
}

/** `lab training`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'War Table practice: the gate shade is gone, Custom Battle opens with E, battleground, wave and foe settings, ' +
    'saved progression, damage, revive, restart and reward isolation. Checks challenges and medallion charge. ' +
    '`--canary` enables damage against a protected hero.',
  help:
    'Custom Battle: reached-wave saves and migration, host choices, live and harmless shades, real-looking foes, ' +
    "the fall's revive, restart and continue, no rewards, repeat and leave; includes a normal-run damage control",
  options: {
    back: { kind: 'switch', help: 'check both War Table fades, the battle countdown and reduced motion' },
    film: { kind: 'switch', help: 'film Invisible Threat or --back, --gift, --glass, --map or --mist at 20 fps' },
    view: { kind: 'choice', choices: ['top', 'third', 'first'], usage: 'top|third|first',
      help: 'camera for --mist (top or first), or the one view --glass is flipped in' },
    mist: { kind: 'switch', help: 'run, turn and stop in Limited Vision and check the changing sight rays' },
    glass: { kind: 'switch', help: 'flip the War Table hourglass in all three views and check the hand and sand' },
    gift: { kind: 'number', usage: 'clears', help: 'take the medallion from Hollis after this many different clears' },
    finest: { kind: 'switch', help: 'with --gift, Hollis in his finest, as close to on High: for a film' },
    skip: {
      kind: 'switch',
      help: 'with --gift, try a short touch then hold to skip the vault shot (E with --preview)',
    },
    map: { kind: 'switch', help: 'inspect the War Table and return, or with --coop check who puts gear away' },
    table: {
      kind: 'switch',
      help: 'walk up to both ends of the War Table and check the reward signs at the library',
    },
    preview: {
      kind: 'switch',
      help: 'check the War Table preview or, with --gift 10, replay the handover without claiming it',
    },
    coop: { kind: 'switch', help: 'two real peers: host unlocks, immunity, rewards, repeat and leave' },
    canary: { kind: 'switch', help: 'plant a fault (a missed grip with --glass) and verify it is detected' },
    visits: { kind: 'switch', help: 'invite a partner home and exercise both door choices, the table and revocation' },
    party: { kind: 'number', usage: 'n', help: 'with --visits, 2 (default) or 4 for all four door choices' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    if (options.coop || options.visits) return runTrainingCoop(side, options);
    if (options.mist)
      return side.command('training', {
        mist: true,
        eyes: options.view === 'first',
        film: !!options.film,
        canary: !!options.canary,
      });
    if (options.back)
      return side.command('training', { back: true, film: !!options.film, canary: Boolean(options.canary) });
    if (options.map)
      return side.command('training', { map: true, film: !!options.film, canary: Boolean(options.canary) });
    if (options.glass) {
      const { view, film, canary } = options;
      return side.command('training', { glass: true, view, film: !!film, canary: !!canary });
    }
    if (options.film && options.gift === undefined && !options.table) {
      return side.command('training', { film: true, canary: false }, { ms: 85000, at: 'Invisible Threat film' });
    }
    if (options.preview) {
      const url = options.gift !== undefined ? '?at=hollis' : '?at=table';
      await side.page.evaluate(query => history.replaceState(null, '', query), url);
      await asReturn(side);
    }
    if (options.gift !== undefined)
      return side.command('training', {
        gift: options.gift,
        canary: !!options.canary,
        film: !!options.film,
        skip: !!options.skip,
        preview: !!options.preview,
        finest: !!options.finest,
      });
    if (options.table) return side.command('training', { table: true, canary: Boolean(options.canary) });
    return side.command('training', { canary: Boolean(options.canary), preview: Boolean(options.preview) });
  },
  // (its moments written: Custom Battle at the War Table, the projections, the wave cleared)
  finish(results, options, session) {
    if (options.coop || options.visits)
      return results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n\n');
    const film =
      options.film &&
      !options.back &&
      !options.glass &&
      !options.map &&
      !options.mist &&
      !options.table &&
      options.gift === undefined;
    const dir = session.outFor(film ? 'training/invisible' : 'training/frames');
    if (options.glass && options.film) {
      const read = [...results].map(([, result]) => asText(result));
      return [...read, filmWritten(results, session.outFor('training/glass'), GLASS_RATE)].join('\n');
    }
    const text = textWithPictureFiles(results, dir);
    for (const [side, result] of results) {
      for (const [i, jpeg] of (result?.frames ?? []).entries()) {
        const name = `${side.filePrefix}film-${String(i).padStart(3, '0')}.jpg`;
        writeFileSync(join(dir, name), Buffer.from(jpeg, 'base64'));
      }
      if (result?.vaultFx)
        writeFileSync(join(dir, `${side.filePrefix}vault.wav`), Buffer.from(result.vaultFx, 'base64'));
      if (result?.dialogue)
        writeFileSync(join(dir, `${side.filePrefix}dialogue.wav`), Buffer.from(result.dialogue, 'base64'));
      if (result?.score)
        writeFileSync(join(dir, `${side.filePrefix}score.wav`), Buffer.from(result.score, 'base64'));
    }
    return text;
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
