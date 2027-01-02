// Record a gameplay take. The only output is video frames and optional sound.
import { asText, problemsIn, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SCENES = ['fists', 'wrath', 'pounce', 'pounceBig', 'crescent', 'rush', 'bellow',
  'study', 'near', 'angles', 'chain', 'yard', 'combo', 'fight', 'push', 'lift', 'ready', 'sides',
  'village', 'steer', 'backstab', 'feint', 'gather', 'drag', 'block', 'power', 'thrust', 'thrustTop', 'across', 'crush',
  'marked', 'seize', 'all'];

/** What to film: the one the options name, or each of `--shots` in turn on the one page. */
function shotsOf({ shots, gear, weapon, encounter = 'study', eyes }) {
  if (!shots) return [{ gear, weapon, encounter, eyes: !!eyes, name: weapon ?? 'Sword' }];
  return shots.split(',').map((shot) => {
    const [held, arm, scene, view] = shot.split(':');
    if (!held || !arm || !SCENES.includes(scene) || (view && !['eyes', 'top'].includes(view))) {
      throw new Error(`a shot is gear:Weapon:scene[:eyes|:top], not "${shot}"`);
    }
    return { gear: held, weapon: arm, encounter: scene, eyes: view === 'eyes', above: view === 'top',
      name: shot.replaceAll(':', '-') };
  });
}

/** A take's frames and its sound. */
function writeTake(folder, prefix, { audio, moments }) {
  if (audio) writeFileSync(join(folder, prefix + 'fight.wav'), Buffer.from(audio, 'base64'));
  for (const { label, tiles } of moments) {
    if (!/^\d{4}$/.test(label)) throw new Error('invalid film frame');
    writeFileSync(join(folder, prefix + label + '.jpg'), Buffer.from(tiles[0].png.split(',')[1], 'base64'));
  }
}

export default {
  help: 'Record a Warrior gameplay clip with the input overlay. Choose a scene with --encounter.',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    gear: SETUP_OPTIONS.gear,
    weapon: SETUP_OPTIONS.weapon,
    wear: SETUP_OPTIONS.wear,
    tune: SETUP_OPTIONS.tune,
    encounter: { kind: 'choice', choices: SCENES,
      usage: 'scene',
      help: 'two taps vs hold, tap vs hold up close, turns at three marks, three linked cuts with the button held, '
        + 'the button tapped on a training dummy over the shoulder (every cut in turn, each landing), the same on a '
        + 'husk free to be shoved '
        + '(which way and how far), each strike held ready and let go (the mouse pulled to each), one held while slow '
        + 'pulls of the mouse bring round one strike after another, a husk turned by a held side cut and poked in the '
        + 'back, a strike pressed again before it lands (it must not), or five opening attacks; the bare-handed '
        + 'skills in turn at three husks (fists, wrath, pounce, pounceBig), '
        + 'or one of the armed ones at them (crescent, rush, bellow)' },
    shots: { kind: 'text', usage: '<gear:Weapon:scene[:eyes|:top]>,...',
      help: 'several takes on the one page, at 30 frames a second, each in a folder of its own '
        + '(twoHanded:Greataxe:ready,shield:Sword:yard)' },
    biome: { kind: 'choice', usage: 'crypt|forest', choices: ['crypt', 'forest'],
      help: 'where he fights (the Crypt by default)' },
    webgl2: { kind: 'switch', help: 'filmed with the WebGL2 renderer' },
    quarter: { kind: 'switch', help: 'play at quarter speed on the dev clock' },
    eyes: { kind: 'switch', help: 'seen through his own eyes (the scenes over the shoulder)' },
    trace: { kind: 'switch',
      help: 'through his eyes: what each frame was posed from (the cast\'s clock, the action), a line a tick' },
    full: { kind: 'switch', help: 'film --shots at 60 frames a second, not 30' },
    measure: { kind: 'switch', help: 'check each tick without capturing pictures or sound' },
    plain: { kind: 'switch', help: 'omit particles, camera shake and sound' },
  },
  async each(side, options) {
    const quarter = !!options.quarter, plain = !!options.plain || !!options.measure;
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    const wear = options.wear?.filter((piece) => piece !== 'none');
    const takes = [];
    for (const shot of shotsOf(options)) {
      const ms = shot.encounter === 'all' && quarter ? 96000 : 86000;
      const take = await side.command('cleave',
        { ...shot, wear, tune, biome: options.biome, quarter, plain, trace: !!options.trace,
          measure: !!options.measure, half: !!options.shots && !options.full },
        { ms, at: `recording ${shot.name}` });
      takes.push({ ...take, name: shot.name });
    }
    if (takes.length === 1) return takes[0];
    return {
      takes,
      moments: [],
      text: takes.map(({ name, text }) => `== ${name}\n${text}`).join('\n'),
      problems: takes.flatMap(({ name, problems = [] }) => problems.map((problem) => `${name}: ${problem}`)),
    };
  },
  textOf: asText,
  problemsOf: problemsIn,
  finish(results, options, session) {
    if (options.measure) return results.map(([, result]) => result.text).join('\n');
    const root = session.outFor('cleave');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(join(root, 'take-'));
    for (const [side, result] of results) {
      if (!result.takes) writeTake(dir, side.filePrefix, result);
      for (const take of result.takes ?? []) {
        const folder = join(dir, take.name);
        mkdirSync(folder, { recursive: true });
        writeTake(folder, side.filePrefix, take);
      }
    }
    return results.map(([, result]) => result.text).join('\n') + '\nFrames in ' + dir;
  },
};
