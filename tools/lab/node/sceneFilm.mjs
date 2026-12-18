// A scene's highlight made into an mp4 (`lab trialscenes --film`): the page pictures a screen every few frames, named
// `<scene>-<n>`; this writes them as numbered frames under `<dir>/film/<scene>/` and has ffmpeg (on the path) join each
// scene's into `<dir>/film/<scene>.mp4` at the requested frame rate.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { REPO } from './paths.mjs';

/** default frame rate for the key and victory highlights */
const RATE = 15;

/** The scene a frame belongs to: its label up to the dash. */
const sceneOf = (label) => label.split('-')[0];

/** Write a scene's frames and give ffmpeg the matching pattern. Longer scenes use JPEG to fit in memory. */
function writeFrames(folder, frames) {
  const extension = frames[0].png.startsWith('data:image/jpeg') ? 'jpg' : 'png';
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  frames.forEach((tile, index) => {
    const base64 = tile.png.slice(tile.png.indexOf(',') + 1);
    const name = String(index).padStart(4, '0') + '.' + extension;
    writeFileSync(join(folder, name), Buffer.from(base64, 'base64'));
  });
  return join(folder, '%04d.' + extension);
}

/** ffmpeg's joining of a folder's numbered frames into an mp4 that plays in any browser or phone; false where no
 *  ffmpeg is on the path (a lent PC has none: its frames are left to fetch and join here). */
function encode(pattern, file, rate) {
  try {
    joinFrames(pattern, file, rate);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

/** ffmpeg run over a folder's numbered frames. */
function joinFrames(pattern, file, rate) {
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-framerate', String(rate), '-i', pattern,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', file,
  ]);
}

/** The text of a film run: each scene's mp4 and how many frames it is. */
export function filmWritten(results, dir, rate = RATE) {
  const lines = [];
  for (const [side, result] of results) {
    const byScene = new Map();
    for (const moment of result?.moments ?? []) {
      const scene = sceneOf(moment.label);
      byScene.set(scene, [...(byScene.get(scene) ?? []), ...moment.tiles]);
    }
    const film = join(dir, 'film');
    mkdirSync(film, { recursive: true });
    for (const [scene, frames] of byScene) {
      // (each side's frames a folder of its own: an A/B's second side wrote over the first's)
      const folder = join(film, `${side.filePrefix}${scene}`);
      const pattern = writeFrames(folder, frames);
      const file = join(film, `${side.filePrefix}${scene}.mp4`);
      const seconds = (frames.length / rate).toFixed(1);
      const made = encode(pattern, file, rate);
      const where = made ? relative(REPO, file) : `no ffmpeg on the path: its frames in ${relative(REPO, folder)}`;
      lines.push(`${side.filePrefix}${scene}: ${frames.length} frames, ${seconds} s: ${where}`);
    }
  }
  return lines.join('\n');
}
