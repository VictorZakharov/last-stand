// The warrior's basic attack, held and tapped through both endings.
import { asText, picturePairs, problemsIn, textWithMoments, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS, WEAPON_STYLES } from '../optionKit.mjs';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Exercise the player's LMB input against stationary foes in a clear lane. */
export default {
  help: 'Rending Cleave held and tapped, both finishers, a miss, a pause and a step into reach. '
    + 'Use --gear for one weapon style, --pictures for the strikes and --canary to drop the second link.',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    gear: { ...SETUP_OPTIONS.gear, choices: WEAPON_STYLES },
    weapon: SETUP_OPTIONS.weapon,
    metrics: { kind: 'switch', help: 'measure the live showcase with no picture readback or audio' },
    physics: { kind: 'switch', help: 'inspect both hands, support, energy and impulses in the dual Sword showcase' },
    legacy: { kind: 'switch', help: 'replay the dual Sword showcase with the previous keyed controller' },
    encounter: { kind: 'choice', choices: ['corner', 'miss', 'brute', 'husk', 'study'], usage: 'corner|miss|brute|husk|study',
      help: 'paired Sword or Axe comparison, brute for a slam, study for one isolated Sword cut in three views' },
    pictures: { kind: 'switch', help: 'show each strike close up and in the game' },
    sequence: { kind: 'switch', help: 'hold dual through a cancelled chase and Maul through two full combos' },
    showcase: { kind: 'switch', help: 'record a fight at 30 fps, --weapon Sword, Axe, Greataxe, Mace or Maul. Add --gear oneHanded for a lone Sword. --pictures samples instead' },
    links: { kind: 'switch', help: 'check dual handoffs or Mace impacts (--weapon Mace, optionally --gear shield or dual)' },
    quarter: { kind: 'switch', help: 'run --links or --showcase at 0.25x with the dev clock' },
    plain: { kind: 'switch', help: 'review --showcase without particles, translucent effects, shake or audio' },
    gameview: { kind: 'switch', help: 'keep the gameplay camera for --showcase' },
    receive: { kind: 'switch', help: 'begin Cleave just before a live slam (Mace) or strike (Sword) in --showcase' },
    film: { kind: 'switch', help: 'record --links at 30 fps or --sequence at 20 fps' },
    motion: { kind: 'switch', help: 'only straight chains and the Maul miss, checking tip continuity, grips and timing' },
    turns: { kind: 'switch', help: 'run into consecutive rear turns, a side switch and a mid-swing redirect with every weapon pairing' },
    canary: { kind: 'switch', help: 'inject a lost link, motion faults or bad pivots and edge alignment in the selected checks' },
  },
  each(side, options) {
    if (options.quarter && !options.links && !options.showcase) throw new Error('--quarter requires --links or --showcase');
    if (options.metrics && (!options.showcase || options.pictures || options.film)) throw new Error('--metrics needs --showcase without --pictures or --film');
    if (options.plain && !options.showcase) throw new Error('--plain requires --showcase');
    if (options.gameview && !options.showcase) throw new Error('--gameview requires --showcase');
    if (options.receive && (!options.showcase || !['Mace', 'Sword'].includes(options.weapon ?? 'Sword'))) throw new Error('--receive requires --showcase with Sword or Mace');
    if (options.showcase && options.gear === 'oneHanded' && (options.weapon ?? 'Sword') === 'Sword'
      && (options.physics || options.legacy || options.turns || options.encounter === 'corner')) {
      throw new Error('the one-handed Sword showcase takes a single encounter, without paired options');
    }
    if (options.encounter === 'study' && options.gear !== 'oneHanded') throw new Error('use --gear oneHanded for the Sword study');
    if (options.physics || options.legacy || options.encounter) {
      const axe = options.weapon === 'Axe' && options.encounter === 'corner' && !options.physics && !options.legacy;
      if (!options.showcase || ((options.weapon ?? 'Sword') !== 'Sword' && !axe) || options.links) {
        throw new Error('--physics, --legacy and --encounter require --showcase with Sword. Axe also supports --encounter corner');
      }
      if (options.encounter && (options.turns || (options.receive && options.encounter !== 'brute'))) {
        throw new Error('choose one encounter, --turns or --receive. Combine --receive with --encounter brute for a slam');
      }
    }
    return side.command('cleave', {
      physics: Boolean(options.physics),
      legacy: Boolean(options.legacy),
      encounter: options.encounter,
      styles: options.gear ? [options.gear] : WEAPON_STYLES,
      weapon: options.weapon,
      pictures: Boolean(options.pictures),
      links: Boolean(options.links),
      quarter: Boolean(options.quarter),
      gameview: Boolean(options.gameview),
      plain: Boolean(options.plain || options.metrics || (options.encounter === 'study' && (!options.gameview || options.pictures))),
      metrics: Boolean(options.metrics),
      receive: Boolean(options.receive),
      sequence: Boolean(options.sequence || (options.film && !options.links)),
      film: Boolean(options.film),
      showcase: Boolean(options.showcase),
      motion: Boolean(options.motion),
      turns: Boolean(options.turns),
      canary: Boolean(options.canary),
    }, options.links ? { ms: options.film ? 65000 : 20000, at: 'Cleave links' }
      : options.metrics ? { ms: options.quarter ? 28000 : 15000, at: 'Cleave measurements' }
      : options.showcase ? { ms: 85000, at: 'Cleave showcase' }
      : options.sequence || options.film ? { ms: options.film ? 65000 : 25000, at: 'Cleave sequence' }
      : options.turns ? { ms: options.pictures ? 180000 : 112000, at: 'Cleave turns' } : undefined);
  },
  textOf: asText,
  finish(results, options, session) {
    if (options.metrics) return results.map(([, result]) => result.text).join('\n');
    if (options.showcase || (options.links && options.film)) {
      const root = session.outFor('cleave');
      mkdirSync(root, { recursive: true });
      const dir = mkdtempSync(join(root, 'take-'));
      for (const [side, result] of results) {
        if (result.audio) writeFileSync(join(dir, side.filePrefix + 'fight.wav'), Buffer.from(result.audio, 'base64'));
        for (const moment of result.moments) {
          if (!/^\d{4}$/.test(moment.label)) throw new Error('invalid film frame');
          for (const [i, tile] of moment.tiles.entries()) {
            const prefix = options.encounter === 'study' ? ['', 'side-', 'front-'][i] : '';
            writeFileSync(join(dir, side.filePrefix + prefix + moment.label + '.jpg'), Buffer.from(tile.png.split(',')[1], 'base64'));
            if (options.encounter !== 'study') break;
          }
        }
      }
      return results.map(([, result]) => result.text).join('\n') + '\nFrames in ' + dir;
    }
    if (options.film) return textWithPictureFiles(results, session.outFor('cleave/frames'));
    return textWithMoments(results, session.outFor('cleave'), session.browser);
  },
  problemsOf: problemsIn,
  pictures: picturePairs,
};
