// `lab trialfight`'s music (`src/game/caveMusic.ts`): the cave's two tracks unfetched in the village (asked of the
// network by nothing: the page's own resource entries), the chamber's heard once he's down in it and the Deep's once
// he's in the Deep, each read off what the music does (`musicShown`: the track playing and louder than every other).
// Its canary reads the chamber for the Deep's track, which must be told wrong.
import { realWait, type Lab } from './lab';
import { musicShown } from '../../../src/core/music';
import { CAVE, type TrackId } from '../../../src/data/music';

/** the longest the browser's own time is waited for a track to be fetched and decoded (ms) */
const DECODE_MOST = 15000;
/** how often it's looked for meanwhile (ms) */
const DECODE_POLL = 50;
/** frames run once it's decoded, past its fade in */
const FADE_FRAMES = 240;
/** the least a track heard must be up to (0 to 1) */
const HEARD_LEAST = 0.5;

/** The cave's track files the page has fetched (their names begin `cave-`): the music's own `fetch`, not the dev
 *  server's module for each `?url` import, which names the file too. */
export function caveFetched(): string[] {
  return (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
    .filter((entry) => entry.initiatorType === 'fetch')
    .map((entry) => entry.name)
    .filter((name) => /\/cave-[^/]*\.mp3/.test(name))
    .map((name) => name.replace(/^.*\//, '').replace(/\?.*$/, ''));
}

/** What the music plays now, the loudest first, as a line ("cave-shaft-of-light 0.97, ..."). */
function playingNow(): string {
  const playing = musicShown().filter((track) => track.playing).sort((a, b) => b.level - a.level);
  return playing.map((track) => `${track.id} ${track.level.toFixed(2)}`).join(', ') || 'nothing';
}

/** Why `id` isn't what's heard now (playing, at `HEARD_LEAST` at least and louder than any other), or null. */
export function notHeard(id: TrackId): string | null {
  const tracks = musicShown();
  const it = tracks.find((track) => track.id === id);
  if (!it?.decoded) return `${id} not decoded`;
  if (!it.playing || it.level < HEARD_LEAST) return `${id} not heard (${playingNow()})`;
  const louder = tracks.find((track) => track.id !== id && track.playing && track.level >= it.level);
  return louder ? `${louder.id} as loud as ${id} (${playingNow()})` : null;
}

/** `id` waited for on the browser's time till it's decoded, then its fade in run through on the game's frames. */
export async function heardIn(lab: Lab, id: TrackId): Promise<void> {
  const asked = window.__labClock.realNow();
  await lab.step(1);
  while (!musicShown().find((track) => track.id === id)?.decoded) {
    if (window.__labClock.realNow() - asked > DECODE_MOST) return;
    await realWait(DECODE_POLL);
  }
  await lab.step(FADE_FRAMES);
}

/** The line for where he is: the track heard, or what's wrong (into `problems`). */
export function musicLine(where: string, id: TrackId, problems: string[]): string {
  const wrong = notHeard(id);
  if (wrong) problems.push(`the music ${where}: ${wrong}`);
  return `the music ${where}: ${wrong ?? `${id} heard (${playingNow()})`}`;
}

/** The village's line, read before the way down: the cave's tracks asked of the network by nothing yet. */
export function villageMusicLine(problems: string[]): string {
  const fetched = caveFetched();
  if (fetched.length) problems.push(`the cave's music fetched before the way down: ${fetched.join(', ')}`);
  return `the music in the village: the cave's tracks ` +
    `${fetched.length ? `fetched (${fetched.join(', ')})` : 'unfetched'}`;
}

/** The canary: the chamber read for the Deep's track, which must be told wrong. */
export function musicCanaryLine(problems: string[]): string {
  const wrong = notHeard(CAVE.deep);
  if (!wrong) problems.push('canary missed: the chamber read as playing the Deep\'s track');
  return `canary ${wrong ? 'caught' : 'missed'}: the chamber read for the Deep's track (${wrong ?? 'heard'})`;
}
