// `npm run lab -- castlecamera`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab castlecamera`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'over the shoulder about Highwarden: up both turrets\' stairs, at the keep\'s door, in the gates, under the '
    + 'lean-tos, on the walls and on the roof, the camera stays on his side of what\'s built and he\'s in sight',
  help: 'the third-person camera about the castle\'s ward, on both its floors: at each stand, turned four ways, the '
    + 'line from him to the camera must meet no wall, nothing drawn may hide him, and the camera must settle; then W '
    + 'held through the garden\'s gate both ways: he keeps his pace and his line',
  options: {
    canary: {
      kind: 'switch',
      help: 'the boom let stand behind the walls, and him walked into a jamb: both must be found',
    },
    cellars: { kind: 'switch', help: 'about the keep\'s cellars and in their doorways, in place of the ward' },
    high: { kind: 'switch', help: 'about the keep\'s second floor and in its doorways, in place of the ward' },
    keep: {
      kind: 'switch',
      help: 'about the keep\'s rooms, on both floors, and in its doorways, in place of the ward',
    },
    walks: { kind: 'switch', help: 'only the walks through the garden\'s gate' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { canary, cellars, high, keep, walks } = options;
    const part = (keep && 'castleKeep') || (high && 'castleHigh') || (cellars && 'castleCellars') || null;
    return side.command('castleCamera', { canary: Boolean(canary), part, walks: Boolean(walks) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('castlecamera'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
