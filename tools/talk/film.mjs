// Frames taken on the stage's page made into a film, with a voice under it where someone speaks.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** a film's pictures a second */
export const FILM_RATE = 30;

/** The bytes of a picture handed over as an address of its data. */
export const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/**
 * `frames` (their data's addresses) as an mp4 at `file`.
 * @param {string[]} frames
 * @param {string} file
 * @param {{ sound: string, after: number } | null} voice a recording, and how far into the film it begins (s)
 */
export function joined(frames, file, voice = null) {
  const folder = `${file.slice(0, -4)}-frames`;
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  frames.forEach((frame, k) => writeFileSync(join(folder, `${String(k).padStart(4, '0')}.jpg`), bytesOf(frame)));
  const pictures = ['-framerate', String(FILM_RATE), '-i', join(folder, '%04d.jpg')];
  // (an even size: the video's colours come two pixels at a time)
  const video = ['-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20'];
  // (a lent PC has no ffmpeg: it says so and keeps the pictures, to be joined where there is one)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...pictures, ...(voice ? heard(voice, frames.length) : []),
    ...video, '-movflags', '+faststart', file], { timeout: 60_000 });
  rmSync(folder, { recursive: true, force: true });
}

/** What ffmpeg is told of `voice`, under a film of so many frames. */
function heard({ sound, after }, frames) {
  const late = Math.round(after * 1000);
  const long = (frames / FILM_RATE).toFixed(3);
  // Mono and stereo takes, including on hosts whose adelay predates "all".
  return ['-i', sound, '-af', `adelay=${late}|${late}`, '-c:a', 'aac', '-b:a', '128k', '-t', long];
}
