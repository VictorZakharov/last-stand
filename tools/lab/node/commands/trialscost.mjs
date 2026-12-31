// `npm run lab -- trialscost`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { DEVICES, readTimes } from '../devices.mjs';
import { playAsDevice, qualityOf, asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialscost`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Stone Chamber\'s frame timed on the GPU by the engine\'s clock where the player stands (through his '
    + 'eyes at the way in, over his shoulder at the rim) and the Guardian\'s Deep\'s (over his shoulder, from above), '
    + 'each with its draws, triangles and dearest parts, and the textures the Deep\'s build keeps; '
    + '`--device phone` as a '
    + 'device players play on draws it (its screen here at more pixels, its quality); `--ab=<commit>` against a '
    + 'round before; `--canary` draws the frame twice, which must read 1.5 times once or more',
  help: 'the Stone Chamber\'s frame timed on the GPU where the player stands, as a device would draw it',
  options: {
    device: {
      kind: 'choice',
      choices: Object.keys(DEVICES),
      usage: Object.keys(DEVICES).join('|'),
      help: 'played as a device players play on (lab/node/devices.mjs): its screen drawn here at more pixels as its '
        + 'GPU does more work a frame, and its quality',
    },
    quality: {
      kind: 'text',
      usage: 'level[@pixels]',
      help: 'the quality level and the most pixels the scene renders (low@518400), put to use before it\'s timed',
    },
    canary: { kind: 'switch', help: 'the frame drawn twice, to be read at 1.5 times once or more' },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.device) playAsDevice(options);
    if (options.quality !== undefined) qualityOf(options.quality);
  },
  each(side, options) {
    const device = options.device ? DEVICES[options.device] : undefined;
    return side.command('trialsCost', {
      device: device && {
        name: options.device,
        what: device.what,
        gpu: device.gpu,
        drawn: device.drawn,
        readTimes: readTimes(device),
      },
      quality: options.quality === undefined ? undefined : qualityOf(options.quality),
      canary: Boolean(options.canary),
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
