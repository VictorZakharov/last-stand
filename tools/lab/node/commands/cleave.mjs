// Record a gameplay take. The only output is video frames and optional sound.
import { asText } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default {
  help: 'Record a Warrior gameplay clip with the input overlay. Choose a scene with --encounter.',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    encounter: { kind: 'choice', choices: ['study', 'near', 'angles', 'all'], usage: 'study|near|angles|all',
      help: 'two taps vs hold, tap vs hold up close, turns at three marks, or five opening attacks' },
    quarter: { kind: 'switch', help: 'play at quarter speed on the dev clock' },
    plain: { kind: 'switch', help: 'omit particles, camera shake and sound' },
  },
  each(side, options) {
    return side.command('cleave', { encounter: options.encounter ?? 'study',
      quarter: !!options.quarter, plain: !!options.plain }, { ms: options.encounter === 'all' && options.quarter ? 96000 : 86000, at: 'recording Sword' });
  },
  textOf: asText,
  finish(results, options, session) {
    const root = session.outFor('cleave');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(join(root, 'take-'));
    for (const [side, result] of results) {
      if (result.audio) writeFileSync(join(dir, side.filePrefix + 'fight.wav'), Buffer.from(result.audio, 'base64'));
      for (const { label, tiles } of result.moments) {
        if (!/^\d{4}$/.test(label)) throw new Error('invalid film frame');
        writeFileSync(join(dir, side.filePrefix + label + '.jpg'), Buffer.from(tiles[0].png.split(',')[1], 'base64'));
      }
    }
    return results.map(([, result]) => result.text).join('\n') + '\nFrames in ' + dir;
  },
};
