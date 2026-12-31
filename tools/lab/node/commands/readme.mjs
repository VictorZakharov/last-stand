// `npm run lab -- readme`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { writeJpegs } from '../jpegs.mjs';

/** the pictures `readme` takes, in the order it takes them (page/readmeShots.ts `SHOTS`) */
export const README_SHOTS = [
  'village', 'hall', 'dusk', 'castle', 'keep', 'kitchen', 'armoury', 'gallery', 'home', 'library', 'shop', 'bertram',
  'forest', 'party', 'stag', 'twins', 'crossbow', 'versus', 'deep', 'chess',
];

/** `lab readme`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the README\'s pictures and the home page\'s, each a moment posed and pictured as the player sees it or '
    + 'as photo mode saves it (the village, Highwarden and its rooms, the Homestead furnished, Bertram '
    + 'talking, chess with Brother Hollis, three bosses, the Ranger\'s crossbow, a boss played in Versus, a '
    + 'fight, a party; `--shots`, `--class`, `--after`: `docs/screenshots/AGENTS.md`)',
  help: 'the README\'s pictures and the home page\'s (docs/screenshots), each a moment of the game posed and '
    + 'pictured as the player sees it, its UI over the frame, or as photo mode saves it: the village by day and at '
    + 'dusk, the hall of heroes, Highwarden and four of its rooms, the Homestead furnished, Bertram at his '
    + 'bar, a game of chess with Brother Hollis, the Stag of Ash, the Ossuary Twins, the Trial\'s Guardian, the '
    + 'Ranger\'s crossbow, a boss played against four heroes in Versus, a fight in the Thornwood and a party of four '
    + 'in the Crypt '
    + '(tools/lab/out/readme; --class the hero, --screen the picture\'s size)',
  options: {
    shots: {
      kind: 'list',
      usage: 'a,b',
      choices: README_SHOTS,
      help: 'the shots taken (every one by default, crossbow with --class ranger alone)',
    },
    after: {
      kind: 'number',
      usage: 'frames',
      help: 'a fight pictured this many frames after its skill\'s press, in place of the shot\'s own',
    },
    jpeg: {
      kind: 'switch',
      help: 'each picture written as a JPEG too, at the quality the repo keeps them (docs/screenshots, '
        + 'public/share.jpg: --screen 1200x630@1 --class warrior --shots forest)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('readme', { shots: options.shots, after: options.after });
  },
  async finish(results, options, session) {
    const dir = session.outFor('readme');
    const text = textWithPictureFiles(results, dir);
    if (!options.jpeg) return text;
    const pngs = readdirSync(dir).filter((name) => name.endsWith('.png')).map((name) => join(dir, name));
    const jpegs = await writeJpegs(session.browser, pngs);
    return `${text}\nas JPEGs: ${jpegs.map((jpeg) => basename(jpeg)).join(', ')}`;
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
