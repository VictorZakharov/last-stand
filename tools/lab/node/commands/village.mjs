// `npm run lab -- village`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { REPO } from '../paths.mjs';
import { villageSince } from '../villageSince.mjs';
import { picturePairs, asText, problemsIn, textWithMoments, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { beginFrameTrace, imageWork } from '../frameThreads.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the checks `--film` films, and the walk's frames a second */
const FILMED = ['fountainWaterFlows', 'leftClickWalks'];
const WALK_RATE = 30;

/** `lab village`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the lobby\'s village as a player walks it: every object usable from its stand, walks and ways, the grass '
    + 'and the lamps by quality, the light at midnight, the fog from above, the hall and the houses (`--only`; in '
    + 'full in `commands/village.md`)',
  variants: {
    '--only signpostsReadable': 'the signposts, each arm pointing where its name leads, each post off the paving, the '
      + 'paths and what stands, each arm read face on from the paving near it (`--canary` turns an arm and stands a '
      + 'post in a road)',
  },
  help: "the lobby's village as a player walks it: every object usable from its stand, casting in the yard alone, "
    + "no walk out past the palisade or along a way out, the stair up to the hall, the first visit's training ticked "
    + "step by step with the portal shut till it's done or skipped, and no program compiled as the hour changes",
  options: {
    webgl2: { kind: 'switch', help: 'check the village with the WebGL2 renderer' },
    film: { kind: 'switch', help: 'film the fountain at 20 fps with --only fountainWaterFlows, or the '
      + 'Warrior\'s walk to a clicked spot at 30 with --only leftClickWalks' },
    canary: {
      kind: 'switch',
      help: "a fault planted for each check (an object's stand moved, the yard read outside it, a hero put past the "
        + 'palisade, the stair walked at beside it, the notice board left unread, a new material at noon): all '
        + 'must be found',
    },
    only: {
      kind: 'text',
      usage: 'names',
      help: 'only the checks whose names have any of these in them (lampsAlike,hallWalls): the whole takes minutes',
    },
    shard: {
      kind: 'text',
      usage: 'k/n',
      help: 'the k-th of n contiguous shards, balanced by estimated check times (lab check --commands village '
        + 'runs them side by side)',
    },
    times: { kind: 'switch', help: 'each check\'s time by the browser\'s clock, in lines after the rest' },
    census: {
      kind: 'text',
      usage: 'n,tn',
      help: 'the sweep\'s n-th stands alone (3,8; t8: from above; no other stand read: about a minute and a half) '
        + 'broken down by place, the draws and triangles each takes, an unnamed place by the meshes it holds, and by '
        + 'the heaviest meshes in view (with --only sweepWithinBudgets --ab: what one side draws more of there)',
    },
    since: {
      kind: 'text',
      usage: 'ref',
      help: 'only the checks the files changed since this ref can touch (origin/main; node/villageSince.mjs says '
        + 'which): while working on a change; the whole suite before a push (lab check --commands village)',
    },
    ...COMMON_OPTIONS,
  },
  check(options) {
    // Match the ranger used by the budget suite. Inheriting the last hero from lab:serve
    // changes who stands on the dais, even when the command line is identical.
    if (!options.only || options.only.split(',').some(part => 'sweepwithinbudgets'.includes(part.toLowerCase()))) {
      options.class ??= 'ranger';
    }
    if (options.film && (!FILMED.includes(options.only) || options.canary || options.pictures === false)) {
      throw labError(`village --film needs --only ${FILMED.join(' or ')} with pictures and no canary`);
    }
    if (!options.since) return;
    if (options.only) throw labError('village --since: it chooses the checks itself; no --only');
    const chosen = villageSince(options.since, REPO);
    for (const line of chosen.why) console.log(`lab: village --since ${options.since}: ${line}`);
    if (!chosen.all && chosen.names.length === 0) {
      throw labError(`village --since ${options.since}: nothing changed that a check reads`);
    }
    const said = chosen.all ? 'every check' : `${chosen.names.length} checks: ${chosen.names.join(', ')}`;
    console.log(`lab: village --since ${options.since}: ${said}`);
    // (each by its whole name: `only` takes any name with one of these in it)
    options.only = chosen.all ? undefined : chosen.names.join(',');
  },
  async each(side, options) {
    const { only, shard, census, pictures, film } = options;
    const times = Boolean(options.times);
    const command = { canary: Boolean(options.canary), only, shard, times, census, pictures, film };
    const run = () => side.command('village', command);
    if (only && !only.split(',').some(name => 'heroesstandinpieces'.includes(name.toLowerCase()))) return run();
    // The full sweep can run for minutes. Trace only the actual construction check, whichever shard owns it.
    let finish;
    await side.page.exposeFunction('__labDaisCpu', async count => {
      if (!count) {
        if (finish) throw new Error('overlapping hero measurements');
        finish = await beginFrameTrace(side.page);
        return;
      }
      const read = finish;
      finish = undefined;
      const { marks } = await read();
      const rows = imageWork(marks, count, false);
      const times = new Map(rows.map(row => [row.label, row.cpu / 1000]));
      return Array.from({ length: count }, (_, i) => {
        const time = times.get(String(i));
        if (!time) throw new Error('missing CPU time for hero step ' + i);
        return time;
      });
    });
    try {
      return await run();
    } finally {
      if (finish) await finish();
    }
  },
  finish(results, options, session) {
    if (options.film && options.only === 'leftClickWalks') {
      const said = results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n\n');
      return `${said}\n${filmWritten(results, session.outFor('clickwalk'), WALK_RATE)}`;
    }
    if (options.film) return textWithPictureFiles(results, session.outFor('fountain'));
    return textWithMoments(results, session.outFor('village'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
