// Binary files only where the root AGENTS.md's "Everything is procedural" lets them be, each under its folder's
// size: a binary file is one with a zero byte in its first 8000, as git judges it. A new kind of asset is the owner's
// choice: it goes in `ALLOWED` with the line of the AGENTS.md that allows it.

import { chunkName } from '../../tools/music/chunks.ts';
import { readMp3Header, readWebmHeader } from '../../tools/music/containers.ts';

const KB = 1024;

/** where binary files may be, why, and the most bytes one may take (null: another check's, or no limit) */
export const ALLOWED = [
  { where: /^docs\//, why: 'screenshots in docs', most: 512 * KB },
  { where: /^public\/chair-field\/model\.glb$/,
    why: 'the chair field\'s chair and its 17 levels, fetched with ?go=chairs alone (PR 1537)', most: 6144 * KB },
  { where: /^public\//, why: 'the page\'s own files, served as they are', most: 256 * KB },
  { where: /^src\/audio\/(bertram|hollis|odo)\/[a-zA-Z0-9]+\.mp3$/, why: 'village dialogue', most: 100 * KB },
  { where: /^src\/audio\/(bertram|hollis|odo)\/[a-zA-Z0-9]+\.webm$/, why: 'village dialogue in Opus', most: 52 * KB },
  { where: /^src\/audio\/forge\/(odo|smith)[1-5]\.(mp3|webm)$/, why: 'sword delivery dialogue', most: 100 * KB },
  { where: /^src\/audio\/castle\/[a-zA-Z]+-[a-z0-9]+\.mp3$/, why: 'Highwarden dialogue', most: 100 * KB },
  { where: /^src\/audio\/castle\/[a-zA-Z]+-[a-z0-9]+\.webm$/, why: 'Highwarden dialogue', most: 52 * KB },
  { where: /^src\/audio\/bertram-welcome\.(mp3|webm)$/, why: 'the requested first greeting (#1462)', most: 180 * KB },
  { where: /^src\/audio\/watch\/(east|north|south|west)Watch-(hello0|again0|ask[012])\.(mp3|webm)$/,
    why: 'watchtower dialogue', most: 74 * KB },
  { where: /^src\/audio\/neighbours\/(bram|ena|fenn|lark|mara|nessa|orrin|pip)-(answer|ask|bump|door|hello|order|rest|water|work)[0-5]\.(mp3|webm)$/,
    why: 'requested Voicebox cottage dialogue', most: 24 * KB },
  { where: /^src\/audio\/music\//, why: 'the music (npm run check:music holds its files)', most: null },
  { where: /^src\/audio\/sfx\/sfx-dove-(coo|flutter)\.(mp3|webm)$/, why: 'Dove pavilion effects', most: 12 * KB },
  { where: /^src\/audio\/sfx\/sfx-emote-(cheer|whoop|hurrah|clap|clap-soft|hello-[23]|think-[1-4]|nod-[24]|shake-[1-4])\.(mp3|webm)$/,
    why: 'the heroes\' cheers, greetings, hums, claps, nods and shakes (#1521)', most: 12 * KB },
  { where: /^src\/audio\/sfx\/sfx-moonleap-(float|headshot|landing|launch|loose|mark)\.(mp3|webm)$/,
    why: 'Moonleap effects', most: 20 * KB },
  { where: /^src\/audio\/sfx\/sfx-wordwatch-(flip|hover|note|pick|wrong)\.(mp3|webm)$/,
    why: 'Wordwatch card effects requested for the two tables (#1521)', most: 4 * KB },
  { where: /^src\/audio\/sounds\/(cave-(come-out|suck-in|teleport|touch)|hollow-star)\.(mp3|webm)$/,
    why: 'Trials travel and Hollow Star', most: 128 * KB },
  { where: /^src\/audio\/sounds\/hollis-(dialogue|strings)\.(mp3|webm)$/, why: 'Sunken Key scene', most: 300 * KB },
  { where: /^src\/audio\/tour\/tour-voice\.mp3$/, why: 'the village tour narrator', most: 280 * KB },
  { where: /^src\/audio\/tour\/tour-voice\/tour-voice\.\d\d\.webm$/, why: 'tour voice chunks', most: 20 * KB },
  { where: /^src\/core\/photos\//, why: 'the photos a map recipe takes its colours from (a few hundred KB)',
    most: 512 * KB },
  { where: /^src\/engine\/pkg(-webgl|-people)?\//, why: 'the Rust engine\'s build', most: null },
  { where: /^src\/entities\/models\/person\/people\/((bertram|hollis|odo)\.(person|dress)|people\.(base|face|shape))\.bin$/,
    why: 'the village folk\'s heads and bodies, as measurements, grown in a worker (#1724)', most: 320 * KB },
  { where: /^src\/entities\/models\/person\/people\/(mage|ranger|warrior)(-[a-z]+)?\.(person|outfit)\.bin$/,
    why: 'the heroes\' heads and clothes, as measurements and settings, grown in a worker', most: 320 * KB },
  { where: /^src\/ui\/foeCards\/foe-card-[a-z]+\.webp$/, why: 'the foes\' painted cards (256 by 208 WebP)', most: 24 * KB },
  { where: /^src\/ui\/gear(-[a-z]+|Portraits)\.webp$/, why: 'the painted gear sheets (#1415)', most: 256 * KB },
  { where: /^src\/ui\/portraits\//, why: 'the painted party portraits (192 px WebP)', most: 32 * KB },
  { where: /^src\/ui\/screens\/tour\/tour-battle\.webm$/, why: 'the tour party in combat at 1024×640 (#1333)', most: 832 * KB },
  { where: /^src\/ui\/skillArt\//, why: 'the painted skill icons (384 px WebP, 12 to 46 KB)', most: 64 * KB },
  { where: /^src\/world\/pictures\//, why: 'the pictures the owner approved for a room', most: 256 * KB },
];

/** Whether the first bytes of a file are a binary file's. */
export function isBinary(head) {
  return head.includes(0);
}

/** Check every recording, including unchanged ones. check:music also verifies the full layout of each stream. */
export function audioProblems(files, read) {
  const problems = [];
  for (const file of files) {
    if (file.endsWith('.mp3')) {
      const stem = file.slice(0, -4);
      const track = /^src\/audio\/(?:music|tour)\/([^/]+)$/.exec(stem);
      if (track) {
        if (!files.has(stem + '/chunks.json') || !files.has(stem + '/' + chunkName(track[1], 0))) {
          problems.push({ file, message: 'Package the Opus WebM chunks and manifest for this track.' });
        }
      } else if (!files.has(stem + '.webm')) {
        problems.push({ file, message: 'Encode the matching Opus WebM alongside this MP3 fallback.' });
      }
      try {
        readMp3Header(read(file));
      } catch {
        problems.push({ file, message: 'Expected an MP3 recording.' });
      }
      continue;
    }
    if (!file.endsWith('.webm')) continue;
    const chunk = /^(src\/audio\/(?:music|tour)\/[^/]+)\/[^/]+\.webm$/.exec(file);
    const mp3 = (chunk ? chunk[1] : file.slice(0, -5)) + '.mp3';
    if (!file.startsWith('src/audio/') && !files.has(mp3)) continue; // e.g. a video in docs
    if (!files.has(mp3)) {
      problems.push({ file, message: 'Keep a matching MP3 fallback for this recording.' });
    }
    try {
      const { docType, tracks } = readWebmHeader(read(file));
      if (docType === 'webm' && tracks.length === 1 && tracks[0].type === 2 && tracks[0].codec === 'A_OPUS') continue;
    } catch { /* Report malformed files and wrong codecs alike. */ }
    problems.push({ file, message: 'Expected WebM with one Opus audio track.' });
  }
  return problems;
}

/** A binary file's problem, or null. */
export function assetProblem(file, size) {
  const place = ALLOWED.find((allowed) => allowed.where.test(file));
  if (!place) {
    return 'a binary file where none may be: the game is procedural, its few binary assets in the folders the ' +
      'root AGENTS.md allows (a new kind is the owner\'s choice, added to scripts/standards/assets.mjs)';
  }
  if (place.most !== null && size > place.most) {
    return `${Math.ceil(size / KB)} KB, over ${place.most / KB} KB for ${place.why}`;
  }
  return null;
}
