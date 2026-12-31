// `npm run lab -- tavern`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

/** `lab tavern`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the tavern's keeper and his ale (`--class`: his tasks run and pictured; talked to by E, the card within " +
    'the window and a free beer its first reply; the beer poured and slid across, waiting on the bar, taken up ' +
    'by E and ' +
    'put down or drunk by its choice, standing still with W held or sat on a bar stool, the mug in his hand and ' +
    'its rim ' +
    "at his lips at each swallow; the ale's health boost through a run; his shirt's stripes across its seams; every " +
    'mug accounted for every ' +
    'frame, taken empty, set down, collected, washed, dried and shelved, running out of clean mugs and of all ' +
    'of them; ' +
    'his planted feet never sliding, his hands never jumping, his body never in a counter, no mug in the air; the ' +
    'drink through the eyes, the mug in view at every beat; engine pipeline requests on the frames drawn; ' +
    '`--parts eyes,seated,talke,touch,cost,boost,ways,turnback,pickups,broomback,hops,sweepoff,tasks` for ' +
    'focused checks; `--canary` plants regressions; ' +
    'in co-op `coop --scenarios tavern`; in full in `commands/tavern.md`)',
  help:
    "the tavern's keeper and his ale: his tasks, the beer poured, slid across and drunk standing still, every mug " +
    'accounted for every frame, his feet, hands and body against the counters, and the drink through the eyes',
  options: {
    film: {
      kind: 'list',
      choices: ['aisle', 'barWipe', 'carry', 'chores', 'turn', 'sweepOff', 'sidle', 'bottles', 'setOff',
        'poker', 'takeBroom', 'putBroom', 'takeMug', 'shelveMug', 'slideMug', 'tableMug', 'gap', 'eyesDrink'],
      usage: 'a,b',
      help:
        'record each named move as a normal-speed MP4 (ffmpeg): a wipe, a long-table pickup, turns, his sweep broken ' +
        "off, his step along the bar, the bottles looked over, a walk begun, the poker put back, and the hero's ale " +
        'through his eyes. chores shows the spills, broom and poker close up',
    },
    finest: { kind: 'switch', help: 'with --film: him in his finest, as close to on High' },
    canary: { kind: 'switch', help: 'the ale made a cast he may walk through, which must be caught' },
    looks: {
      kind: 'switch',
      help: "the keeper pictured from the angles of Kenneth's round 3 alone (page/keeperLooks.ts)",
    },
    moments: {
      kind: 'list',
      usage: 'a,b',
      choices: ['chores', 'barWipe', 'furniture', 'carry', 'quiet', 'barCall', 'turn', 'barWipeAbove', 'heroDrink'],
      help:
        'with --looks: only these moments, as the player sees them (page/keeperMoments.ts): his broom, rag, cask and ' +
        "mugs and the hero's put-down (chores; with --canary, as they were before Kenneth's notes), the bar wiped " +
        "with the hero at it and from above, by the furniture, a mug carried, his quiet tasks, the bar's call, his " +
        'turn beside the old one, the hero sat with a mug and walking as he drinks',
    },
    parts: {
      kind: 'list',
      usage: 'a,b',
      choices: [
        'eyes',
        'seated',
        'talke',
        'touch',
        'cost',
        'boost',
        'ways',
        'turnback',
        'pickups',
        'broomback',
        'hops',
        'sweepoff',
        'tasks',
      ],
      help:
        'run only the named checks: first-person or seated drinking, touch buttons, room costs, ale in a run, or ' +
        'his walks with a hero in his way (his gait, hands and the furniture read as in his day), or him called back ' +
        'as he walks, or a dirty mug taken up at every spot round every table, his body read against every bench and ' +
        'stool, or short walks and pivots (hops), or his sweep called off at six moments (sweepoff), or E on ' +
        'him with ' +
        'a mug in hand (talke)',
    },
    scenarios: {
      kind: 'list',
      usage: 'a,b',
      choices: [
        'smallTable-0', 'smallTable-90', 'smallTable-180', 'smallTable-270',
        'longTable-west-north', 'longTable-west-middle', 'longTable-west-south',
        'longTable-east-north', 'longTable-east-middle', 'longTable-east-south', 'longTable-north', 'longTable-south',
        'partyTable-0', 'partyTable-90', 'partyTable-180', 'partyTable-270',
      ],
      help: 'with --parts pickups: only the named spots a mug is left at, while tuning one (every one by default)',
    },
    ...COMMON_OPTIONS,
  },
  check({ parts, looks, moments, canary, scenarios, film, finest }) {
    if (finest && !film) throw labError('tavern: --finest is how he is filmed: give --film');
    if (film && (parts || looks || canary)) throw labError('tavern: --film runs on its own');
    if (scenarios && !parts?.includes('pickups'))
      throw labError("tavern: --scenarios names pickups' spots: give --parts pickups");
    if (parts && (looks || moments)) throw labError('tavern: --parts cannot be combined with --looks or --moments');
    if (moments && !looks) throw labError('tavern: --moments names moments to picture: give --looks');
    if (parts?.includes('cost') && canary) throw labError('tavern: the cost check has no separate canary');
  },
  async each(side, options) {
    const { canary, looks, moments, parts, scenarios } = options;
    if (options.film) return filmed(side, options.film, Boolean(options.finest));
    return side.command('tavern', { canary: Boolean(canary), looks: Boolean(looks), moments, parts, scenarios });
  },
  // (its moments written: the keeper's tasks, the talk, the steps of a mug's round, the drink and its first person)
  finish(results, options, session) {
    if (options.film) {
      const dir = session.outFor('tavern');
      mkdirSync(dir, { recursive: true });
      return results
        .flatMap(([side, report]) => report.films.map(film => `${side.name}: ${written(side, film, dir)}`))
        .join('\n');
    }
    return textWithMoments(results, session.outFor('tavern'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
  countsCompiles: true,
};

/** Each move named filmed in turn on one page, every clip from its own start. */
async function filmed(side, names, finest) {
  const films = [];
  for (const name of names) films.push({ name, ...await side.command('tavern', { film: name, finest }) });
  return { text: films.map((film) => film.text).join('; '), problems: films.flatMap((film) => film.problems), films };
}

/** A clip written as an MP4 at its own speed: what it is and where, or what went wrong. On a PC with no ffmpeg (a lent
 *  one), its frames one after another as an MJPEG, and the line that makes the clip of it. */
function written(side, film, dir) {
  if (film.problems.length) return film.problems.join('; ');
  const file = join(dir, `${side.filePrefix}${film.name}.mp4`);
  const input = Buffer.concat(film.frames.map((frame) => Buffer.from(frame, 'base64')));
  const encode = (from) => ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate',
    String(film.fps), '-vcodec', 'mjpeg', '-i', from, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
    '-c:v', 'libx264', '-threads', '2', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  try {
    execFileSync('ffmpeg', [...encode('pipe:0'), file], { input, timeout: 30000 });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const raw = file.replace(/mp4$/, 'mjpeg');
    writeFileSync(raw, input);
    return `${film.text}\n${raw}\n(no ffmpeg here: ffmpeg ${encode(basename(raw)).join(' ')} ${basename(file)})`;
  }
  return `${film.text}\n${file}`;
}
