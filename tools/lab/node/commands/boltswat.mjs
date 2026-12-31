// Record the same cast from a wide view or closer to the warrior.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

const timings = [
  'timed',
  'early',
  'late',
  'idle',
  'leftIn',
  'leftEdge',
  'leftOut',
  'rightIn',
  'rightEdge',
  'rightOut',
  'turnIn',
  'turnOut',
  'held',
  'charged',
  'diagonal',
  'side',
  'away',
  'rampage',
  'equipped',
];

export default {
  help: 'test the Warrior’s automatic guard against a Rift Witch or record one case',
  summary: 'check the Warrior’s 10° automatic guard and its attack exclusions (commands/boltswat.md)',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    timing: { kind: 'choice', choices: timings, usage: 'case', help: 'run a single case: ' + timings.join(', ') },
    close: { kind: 'switch', help: 'camera closer to the warrior' },
    overhead: { kind: 'switch', help: 'fixed high camera with floor coordinates and health per frame' },
    film: { kind: 'switch', help: 'write 60 fps JPEG frames of the cast and return' },
    canary: { kind: 'switch', help: 'equip the Warrior and check that the bolt stays hostile' },
  },
  async each(side, options) {
    const one = options.canary ? 'equipped' : options.timing ?? (options.film ? 'idle' : undefined);
    const lines = [], problems = [];
    for (const timing of one ? [one] : timings) {
      const result = await side.command('boltswat', {
        film: !!options.film,
        close: !!options.close,
        overhead: !!options.overhead,
        timing,
      });
      if (one) return result;
      lines.push(result.text);
      problems.push(...result.problems);
    }
    return { text: lines.join('\n'), problems, frames: [] };
  },
  finish(results, options, session) {
    return results
      .map(([side, result], i) => {
        if (!result.frames.length) return side.name + '\n' + result.text;
        const angle = options.overhead ? 'overhead' : options.close ? 'close' : 'wide';
        const dir = join(
          session.outFor('boltswat'),
          (options.canary ? 'equipped' : (options.timing ?? 'idle')) + '-' + angle + i
        );
        mkdirSync(dir, { recursive: true });
        if (result.track?.length)
          writeFileSync(
            join(dir, 'track.json'),
            JSON.stringify({ ...JSON.parse(result.text), frames: result.track })
          );
        for (const [index, frame] of result.frames.entries()) {
          if (frame) writeFileSync(join(dir, index + '.jpg'), Buffer.from(frame.split(',')[1], 'base64'));
        }
        return side.name + ' ' + result.text + ' in ' + dir;
      })
      .join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
