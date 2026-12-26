// A play of the studio's page: a motion's file or the keeper at a task, its strip or film written, and what was read
// said.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { joined } from '../foes/joined.mjs';
import { readMotion } from './like.mjs';
import { OUT, ROOT } from './places.mjs';
import { saidOf, whereSaid } from './said.mjs';

/** how many moments a strip shows, and how high each picture of it is (px) */
const MOMENTS = 10;
const TILE_HIGH = 430;
/** the page for a room, as wide as a player's (px) */
const ROOM_WINDOW = { width: 1200, height: 750 };
/** the rooms' pictures on a sheet: how many across, how high each (px) */
const SHEET = { across: 3, high: 400 };
/** a film's pictures a second */
const FILM_RATE = 30;
const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** The motion `file` says played, its strip or film written, and what was read of it said. */
export async function playFile({ page, errors }, file, asked, say = console.log) {
  const began = performance.now();
  errors.length = 0;
  const motion = readMotion(file);
  const name = basename(file, '.json');
  const even = Array.from({ length: MOMENTS }, (_, k) => motion.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { views: asked.views, moments, film: asked.film ? FILM_RATE : undefined, where: asked.where };
  const { pictures, read, where, took } = await page.evaluate(
    ([motionSaid, how]) => window.poseStudio.play(motionSaid, how), [motion, command],
  );
  const rows = asked.views.map((view) => pictures[view].map(bytesOf));
  for (const line of saidOf(read, motion)) say(`  ${line}`);
  if (asked.where) {
    for (const moment of where) say(whereSaid(moment));
    return;
  }
  const written = asked.film ? filmed(name, rows) : join(OUT, `${name}.jpg`);
  if (!asked.film) await joined(rows.flat(), { high: TILE_HIGH, across: moments.length }, written);
  for (const error of errors) say(`  FAILED: ${error}`);
  const times = `built ${seconds(took.build)}, arms ${seconds(took.solve)}, played ${seconds(took.play)}`;
  say(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)} (${times})`);
}

/** The tavern's keeper at the task asked for (keeper.ts), or the library's scholar on a round (scholar.ts), once for each of the values tried, his strip or film written. */
export async function playFolk(studio, asked, say = console.log) {
  const tries = asked.tries ?? [[]];
  for (const [k, tried] of tries.entries()) {
    const sets = [...asked.sets, ...tried];
    if (sets.length) say(`${sets.map(({ path, value }) => `${path}=${value.join(',')}`).join(' ')}`);
    await playFolkOnce(studio, { ...asked, sets, end: tries.length > 1 ? `-${k + 1}` : '', goesOn: k > 0 }, say);
  }
}

async function playFolkOnce({ page, errors }, asked, say) {
  const began = performance.now();
  errors.length = 0;
  const { views, sets, goesOn } = asked;
  const who = asked.keeper ? 'keeper' : 'scholar';
  const folk = asked[who];
  const even = Array.from({ length: MOMENTS }, (_, k) => folk.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { ...folk, views, moments, sets, goesOn, film: asked.film ? FILM_RATE : undefined };
  const { pictures, steps, read } = await page.evaluate(([one, how]) => window.poseStudio[one](how), [who, command]);
  const name = `${asked.name ?? `${who}-${folk.task}-${folk.from}`.replaceAll(' ', '-')}${asked.end}`;
  const rows = views.map((view) => pictures[view].map(bytesOf));
  const written = asked.film ? filmed(name, rows) : join(OUT, `${name}.jpg`);
  if (!asked.film) await joined(rows.flat(), { high: TILE_HIGH, across: moments.length }, written);
  for (const { at, step } of steps) say(`  ${at.toFixed(2)} s  ${step}`);
  for (const line of read) say(`  LOOK: ${line}`);
  for (const error of errors) say(`  FAILED: ${error}`);
  say(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)}`);
}

/** A house's room pictured from its eyes (room.ts): each picture by its name, and a sheet of them all. */
export async function pictureRoom({ page, errors }, { room, views, as }, say = console.log) {
  const began = performance.now();
  errors.length = 0;
  const window = page.viewportSize();
  await page.setViewportSize(ROOM_WINDOW);
  const ask = ([id, asked, view]) => globalThis.poseStudio.room(id, asked, view);
  const pictures = await page.evaluate(ask, [room, views, as]).finally(() => page.setViewportSize(window));
  const into = join(OUT, `room-${room}`);
  mkdirSync(into, { recursive: true });
  for (const { name, picture } of pictures) {
    writeFileSync(join(into, `${name.replaceAll(' ', '-')}.jpg`), bytesOf(picture));
  }
  const sheet = join(into, 'sheet.jpg');
  await joined(pictures.map(({ picture }) => bytesOf(picture)), SHEET, sheet);
  pictures.forEach(({ name }, k) => say(`  ${k + 1}. ${name}`));
  for (const error of errors) say(`  FAILED: ${error}`);
  say(`${room}: ${relative(ROOT, sheet)} in ${seconds(performance.now() - began)}`);
}

/** The views' pictures side by side as an mp4 at the motion's own pace. */
function filmed(name, rows) {
  const folder = join(OUT, `${name}-frames`);
  // (a longer film's last frames, left where there was no ffmpeg to join them, came out at this one's end)
  rmSync(folder, { recursive: true, force: true });
  rows.forEach((frames, view) => {
    const into = join(folder, String(view));
    mkdirSync(into, { recursive: true });
    frames.forEach((frame, k) => writeFileSync(join(into, `${String(k).padStart(4, '0')}.jpg`), frame));
  });
  return joinFrames(name);
}

/** The frames kept of `name`'s film made its mp4 (`--join` for those a PC with no ffmpeg took), then cleared. */
export function joinFrames(name) {
  const file = join(OUT, `${name}.mp4`);
  const folder = join(OUT, `${name}-frames`);
  const views = readdirSync(folder).sort();
  const inputs = views.flatMap((view) => ['-framerate', String(FILM_RATE), '-i', join(folder, view, '%04d.jpg')]);
  const beside = views.length > 1 ? `hstack=inputs=${views.length},` : '';
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${beside}scale=trunc(iw/2)*2:trunc(ih/2)*2`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', file,
  ]);
  rmSync(folder, { recursive: true, force: true });
  return file;
}
