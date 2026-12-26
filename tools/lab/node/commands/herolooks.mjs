// `npm run lab -- herolooks`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab herolooks`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each class\'s looks (`data/heroLooks.ts`) made by the workers and a hero built in each (his head sculpted '
    + 'nowhere on the page, its face, hair and beard there, no program compiled as the game draws him), pictured in '
    + 'the studio, the hair colours on one hero of each, two colours compared on the hair\'s cards, the brows and the '
    + 'beard and not the cheeks, and a look picked kept (`--classes`, `--canary`)',
  help: 'each class\'s looks (data/heroLooks.ts) made by the workers and a hero built in each: his head sculpted '
    + 'nowhere on the page, its face, hair and beard there, no program compiled as the game draws him; each '
    + 'pictured in the studio (face, three-quarters, behind, his figure), the hair colours on one hero of each, '
    + 'two hair colours compared on the hair\'s cards, the brows and the beard (the cheeks left alone), and a '
    + 'look picked kept in the profile: tools/lab/out/herolooks/sheet.png',
  options: {
    classes: { kind: 'list', usage: 'a,b', help: 'the heroes (warrior, mage, ranger by default)' },
    jewelry: { kind: 'switch', help: 'compare the worn Mage necklaces and rings with their actual inventory icons' },
    brims: {
      kind: 'switch',
      help: 'hold the Ranger still in each hat at the fountain in sun, dusk and moonlight, and through opening and '
        + 'closing a panel: nothing of him may change (--class ranger)',
    },
    late: {
      kind: 'switch',
      help: 'each hero\'s first look\'s face handed to the engine blank and painted after, as a first visit\'s is '
        + 'while a worker still paints it: it must come out as his face painted before (out/herolooks)',
    },
    lantern: { kind: 'switch', help: 'check the worn Mage Lantern flame and save 60 frames at 15 fps (--class mage)' },
    orb: { kind: 'switch', help: 'check a turn of the worn Mage Orb and save 60 frames at 15 fps (--class mage)' },
    regalia: { kind: 'switch', help: 'show all seven Mage outfit tiers without rarity glow, front and back (--class mage)' },
    wardrobe: { kind: 'switch', help: 'show equipment bases or all seven Ranger tiers without glow, with finger and chest close-ups' },
    headwear: { kind: 'switch', help: 'show the bare head and every head item on each preset' },
    switches: { kind: 'switch', help: 'time a first and second round through the Look page buttons' },
    canary: {
      kind: 'switch',
      help: 'plant the faults the measure must catch: a hair colour that leaves the face\'s paint and the cards\' '
        + 'colour alone, and a look not kept',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('herolooks', { classes: options.classes, brims: Boolean(options.brims), late: Boolean(options.late), orb: Boolean(options.orb), lantern: Boolean(options.lantern), regalia: Boolean(options.regalia), jewelry: Boolean(options.jewelry), wardrobe: Boolean(options.wardrobe), headwear: Boolean(options.headwear), switches: Boolean(options.switches), canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    if (options.orb || options.lantern) {
      const dir = join(session.outFor('herolooks'), options.orb ? 'orb' : 'lantern');
      mkdirSync(dir, { recursive: true });
      for (const [side, result] of results) for (const moment of result.moments) {
        const name = (side.filePrefix ?? '') + moment.label + '.png';
        writeFileSync(join(dir, name), Buffer.from(moment.tiles[0].png.split(',')[1], 'base64'));
      }
      return results.map(([side, result]) => side.name + ' ' + asText(result)).join('\n') + '\nframes: ' + dir;
    }
    return textWithMoments(results, session.outFor('herolooks'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
