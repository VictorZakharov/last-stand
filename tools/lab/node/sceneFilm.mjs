// A scene's highlight made into an mp4 (`lab trialscenes --film`): the page pictures a screen every few frames, named
// `<scene>-<n>`; this writes them as numbered PNGs under `<dir>/film/<scene>/` and has ffmpeg (on the path) join each
// scene's into `<dir>/film/<scene>.mp4` at 15 frames a second.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { REPO } from './paths.mjs';

/** the frame rate of a film (the page pictures one frame in four of the clock's sixty a second) */
const RATE = 15;

/** The scene a frame belongs to: its label up to the dash. */
const sceneOf = (label) => label.split('-')[0];

/** One scene's frames written to `folder` as `0000.png`, `0001.png`... in the order they were taken. */
function writeFrames(folder, frames) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  frames.forEach((tile, index) => {
    const base64 = tile.png.slice(tile.png.indexOf(',') + 1);
    writeFileSync(join(folder, `${String(index).padStart(4, '0')}.png`), Buffer.from(base64, 'base64'));
  });
}

/** ffmpeg's joining of a folder's numbered frames into an mp4 that plays in any browser or phone. */
function encode(folder, file) {
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-framerate', String(RATE), '-i', join(folder, '%04d.png'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', file,
  ]);
}

/** The text of a film run: each scene's mp4 and how many frames it is. */
export function filmWritten(results, dir) {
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
      writeFrames(join(film, scene), frames);
      const file = join(film, `${side.filePrefix}${scene}.mp4`);
      encode(join(film, scene), file);
      lines.push(`${scene}: ${frames.length} frames, ${(frames.length / RATE).toFixed(1)} s: ${relative(REPO, file)}`);
    }
  }
  return lines.join('\n');
}
