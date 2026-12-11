// `npm run lab -- trailend`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trailend`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'how long a swing\'s trail stays on screen after its strike (#1370, from the owner\'s screenshot of '
    + 'Staveswipe\'s white streak left hanging by the fence): each skill cast and followed for 4 s, the '
    + 'first and last frames the trail\'s mesh is visible caught; a trail on screen over 0.25 s past the end of its '
    + 'cast, or never seen, is a problem (`--canary`: the trail\'s life made a minute long, which must be caught)',
  help: 'the swing trail of each skill (--skills, Staveswipe by default) must be gone within 0.25 s of the cast\'s end',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    skills: {
      kind: 'list',
      usage: 'a,b',
      help: 'the skills cast, by key, behaviour or name (staveSwipe by default)',
    },
    canary: {
      kind: 'switch',
      help: 'make a point of the trail last a minute (`swingTrail.life`): the trail left on screen must be caught',
    },
  },
  each(side, options) {
    const command = { skills: options.skills ?? ['staveSwipe'], canary: Boolean(options.canary) };
    return side.command('trailEnd', command);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
