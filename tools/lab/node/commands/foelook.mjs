// `npm run lab -- foelook`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { existsSync, readdirSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { labError } from '../errors.mjs';
import { REPO } from '../paths.mjs';
import { pictureUrl } from '../pictureFile.mjs';
import {
  fixtureFrom, picturePairs, asText, problemsIn, textWithPictureFiles, textWithMoments,
} from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** what a foe is judged by: its pictures and its copies' count by default, and its film (`foeFilm.ts`), taken alone */
const PICTURES = ['studio', 'played', 'copies'];
const SHOTS = [...PICTURES, 'film'];
/** a film's frames a second (page/foeFilm.ts) */
const FILM_RATE = 30;

/** The references in `folder`, by name (`husk-front`), each a data URL; those of `foes` alone where any are named. */
function referencesIn(folder, foes) {
  const dir = resolve(REPO, folder);
  if (!existsSync(dir)) throw labError(`foelook --ref: no folder ${folder}`);
  const pictures = readdirSync(dir).filter((file) => ['.png', '.jpg', '.jpeg', '.webp'].includes(extname(file)));
  const wanted = pictures.filter((file) => !foes?.length || foes.some((foe) => file.startsWith(`${foe}-`)));
  if (!wanted.length) throw labError(`foelook --ref: no <foe>-<view>.png of these foes in ${folder}`);
  return Object.fromEntries(wanted.map((file) => {
    return [basename(file, extname(file)), pictureUrl(join(dir, file), 'foelook --ref')];
  }));
}

/** `lab foelook`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each regular foe judged as a model: alone in a lit studio from fixed cameras and stood in its own '
    + 'battleground in the player\'s three views, references in a row under ours (`--ref`), with its triangles, '
    + 'pieces, materials and bytes',
  help: 'each regular foe judged as a model: alone in a plain, lit studio from the front, three-quarters, the side, '
    + 'the back, above and its head close, then stood in its battleground as the player sees it from above, over the '
    + 'shoulder and through the eyes, with what it is drawn with: tools/lab/out/foelook/',
  options: {
    front: { kind: 'switch', help: 'film from the front, looking back towards the approaching foe' },
    foes: {
      kind: 'list',
      usage: 'husk,imp',
      help:
        'the foes pictured, by id (every regular one by ' +
        "default; the bosses on a regular foe's rig, colossus and thornheart, where named)",
    },
    shots: {
      kind: 'list',
      usage: SHOTS.join(','),
      help:
        "which pictures: the studio's, the player's views, and " +
        'what its copies in a crowd are drawn from, near and far, a material a row (all three by default), or a ' +
        'film alone: it comes at the hero, strikes, is killed and dissolves ' +
        '(out/foelook/film/<foe>.mp4)',
    },
    ref: {
      kind: 'text',
      usage: 'folder',
      help: 'a folder of references, <foe>-<view>.png, set in a row under ours',
    },
    clay: { kind: 'switch', help: "the studio's drawn in one grey, for its form alone" },
    parts: {
      kind: 'switch',
      help: 'its triangles by part too: each piece by the joint it hangs from and its material',
    },
    files: { kind: 'switch', help: 'every picture a file of its own at its full size, and no sheet' },
    quick: { kind: 'switch', help: 'booted cold, no warm-up waited for: a round while a model is shaped (studio)' },
    canary: { kind: 'switch', help: 'an empty studio and nothing hidden as played: neither may read as a foe drawn' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  check(options) {
    const wrong = (options.shots ?? []).find((shot) => !SHOTS.includes(shot));
    if (wrong) throw labError(`foelook --shots: ${SHOTS.join(', ')}, not ${wrong}`);
    if (options.shots?.includes('film') && options.shots.length > 1) throw labError('foelook --shots film: alone');
    if (options.quick) {
      options.cold = true;
      options.shots ??= ['studio'];
      const others = options.shots.some((shot) => shot !== 'studio');
      if (others) throw labError('foelook --quick: the studio alone (--shots studio)');
    }
    if (options.ref !== undefined) referencesIn(options.ref, options.foes);
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      front: Boolean(options.front),
      foes: options.foes ?? [],
      shots: options.shots ?? PICTURES,
      references: options.ref === undefined ? {} : referencesIn(options.ref, options.foes),
      clay: Boolean(options.clay),
      parts: Boolean(options.parts),
      canary: Boolean(options.canary),
      quick: Boolean(options.quick),
    };
    return side.command('foeLook', command);
  },
  finish(results, options, session) {
    const dir = session.outFor('foelook');
    if (options.shots?.includes('film')) {
      return [...results].map(([, result]) => result.text).concat(filmWritten(results, dir, FILM_RATE)).join('\n');
    }
    if (options.files) return textWithPictureFiles(results, dir);
    return textWithMoments(results, dir, session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
