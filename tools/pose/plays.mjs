// A play of the studio's page: a motion's file or the keeper at a task, its strip or film written, and what was read
// said.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { joined } from '../foes/joined.mjs';
import { FOLK } from './arguments.mjs';
import { readMotion } from './like.mjs';
import { OUT, ROOT } from './places.mjs';
import { saidOf, whereSaid } from './said.mjs';

/** how many moments a strip shows, and how high each picture of it is (px) */
const MOMENTS = 10;
const TILE_HIGH = 430;
/** how many pictures lie across a sheet before its next row */
const ACROSS = 12;
/** the page for a room, as wide as a player's (px) */
const ROOM_WINDOW = { width: 1200, height: 750 };
/** the rooms' pictures on a sheet: how many across, how high each (px) */
const SHEET = { across: 3, high: 400 };
/** a film's pictures a second */
const FILM_RATE = 30;
const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** The motion `file` says played, once for each of the values tried, its strip or film written. */
export async function playFile(studio, file, asked, say = console.log) {
  const tries = asked.tries ?? [[]];
  for (const [k, tried] of tries.entries()) {
    const sets = [...(asked.sets ?? []), ...tried];
    if (sets.length) say(saidSets(sets));
    await playFileOnce(studio, file, { ...asked, sets, end: tries.length > 1 ? `-${k + 1}` : '' }, say);
  }
}

const saidSets = (sets) => sets.map(({ path, value }) => `${path}=${value.join(',')}`).join(' ');

async function playFileOnce({ page, errors }, file, asked, say) {
  const began = performance.now();
  errors.length = 0;
  const motion = readMotion(file);
  const card = motion.portrait && asked.views.includes('card');
  const name = (card ? 'hero-' + motion.hero : basename(file, '.json')) + asked.end;
  const even = Array.from({ length: MOMENTS }, (_, k) => motion.seconds * k / (MOMENTS - 1));
  const steps = asked.every ? Math.floor(motion.seconds / asked.every) + 1 : 0;
  const stepped = asked.every && Array.from({ length: steps }, (_, k) => k * asked.every);
  const moments = asked.moments ?? (stepped || even);
  const command = { views: asked.views, moments, film: asked.film ? asked.fps ?? FILM_RATE : undefined, fx: asked.fx,
    where: asked.where };
  if (card) {
    if (asked.views.length !== 1) throw Error('Use --views card alone for the home page film');
    const assets = join(ROOT, 'dist/assets');
    const sky = existsSync(assets) && readdirSync(assets).find(file => /^sky-.*\.webp$/.test(file));
    if (!sky) throw Error('Build the home page first for its sky');
    command.sky = 'data:image/webp;base64,' + readFileSync(join(assets, sky)).toString('base64');
  }
  const { pictures, read, where, faults, power = [], blows = [], took } = await page.evaluate(
    async ([motionSaid, how, sets]) => {
      const were = sets.map(({ path }) => ({ path, value: window.__tuned(path) }));
      for (const { path, value } of sets) window.__tune(path, value);
      try {
        return await window.poseStudio.play(motionSaid, how);
      } finally {
        for (const { path, value } of were) window.__tune(path, value);
      }
    },
    [motion, command, asked.sets],
  );
  const rows = asked.views.map((view) => pictures[view].map(bytesOf));
  if (read) for (const line of saidOf(read, motion)) say(`  ${line}`);
  if (asked.where) {
    for (const moment of where) say(whereSaid(moment));
    return;
  }
  const written = asked.film ? filmed(name, rows, command.film, asked.frames) : join(OUT, `${name}.jpg`);
  const across = Math.min(moments.length, ACROSS);
  if (!asked.film) await joined(rows.flat(), { high: asked.high ?? TILE_HIGH, across }, written);
  if (asked.steps) writeFileSync(join(OUT, `${name}.steps.json`), JSON.stringify(blows));
  for (const line of power) say(`  ${line}`);
  for (const { at, said } of faults) say(`  LOOK at ${at.toFixed(2)} s: ${said}`);
  for (const error of errors) say(`  FAILED: ${error}`);
  const times = `built ${seconds(took.build)}, arms ${seconds(took.solve)}, played ${seconds(took.play)}`;
  say(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)} (${times})`);
}

/** One of the rooms' folk at the task asked for (keeper.ts, merchant.ts, scholar.ts), once for each
 *  of the values tried,
 *  his strip or film written. */
export async function playFolk(studio, asked, say = console.log) {
  const tries = asked.tries ?? [[]];
  for (const [k, tried] of tries.entries()) {
    const sets = [...asked.sets, ...tried];
    if (sets.length) say(saidSets(sets));
    await playFolkOnce(studio, { ...asked, sets, end: tries.length > 1 ? `-${k + 1}` : '', goesOn: k > 0 }, say);
  }
}

async function playFolkOnce({ page, errors }, asked, say) {
  const began = performance.now();
  errors.length = 0;
  const { views, sets, goesOn } = asked;
  const who = FOLK.find((one) => asked[one]);
  const folk = asked[who];
  const even = Array.from({ length: MOMENTS }, (_, k) => folk.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { ...folk, views, moments, sets, goesOn, film: asked.film ? asked.fps ?? FILM_RATE : undefined };
  const { pictures, steps, read, audio } = await page.evaluate(([one, how]) => window.poseStudio[one](how),
    [who, command]);
  const name = `${asked.name ?? `${who}-${folk.task}-${folk.from}`.replaceAll(' ', '-')}${asked.end}`;
  const rows = views.map((view) => pictures[view].map(bytesOf));
  const written = asked.film ? filmed(name, rows, command.film, asked.frames, audio) : join(OUT, `${name}.jpg`);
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
function filmed(name, rows, rate = FILM_RATE, framesOnly = false, audio) {
  const folder = join(OUT, `${name}-frames`);
  // (a longer film's last frames, left where there was no ffmpeg to join them, came out at this one's end)
  rmSync(folder, { recursive: true, force: true });
  rows.forEach((frames, view) => {
    const into = join(folder, String(view));
    mkdirSync(into, { recursive: true });
    frames.forEach((frame, k) => writeFileSync(join(into, `${String(k).padStart(4, '0')}.jpg`), frame));
  });
  if (audio) writeFileSync(join(folder, 'effects.wav'), Buffer.from(audio, 'base64'));
  return framesOnly ? folder : joinFrames(name, rate);
}

/** The frames kept of `name`'s film made its mp4 (`--join` for those a PC with no ffmpeg took), then cleared. */
export function joinFrames(name, rate = FILM_RATE) {
  const file = join(OUT, `${name}.mp4`);
  const folder = join(OUT, `${name}-frames`);
  const files = readdirSync(folder);
  const views = files.filter(f => /^\d+$/.test(f)).sort();
  const audio = files.includes('effects.wav') ? ['-i', join(folder, 'effects.wav'), '-c:a', 'aac'] : [];
  const inputs = views.flatMap((view) => ['-framerate', String(rate), '-i', join(folder, view, '%04d.jpg')]);
  const beside = views.length > 1 ? `hstack=inputs=${views.length},` : '';
  // Keep the card below the screenshot budget. Smooth the fine grain in the hair before encoding.
  const card = /^hero-(mage|warrior|ranger)$/.test(name);
  const filter = card ? 'scale=640:448:flags=lanczos,hqdn3d=1.5:1.5:3:3' : beside + 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', ...inputs, ...audio, '-filter_complex', filter,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-threads', card ? '3' : '2', ...(card ? ['-preset', 'slow'] : []), '-crf', card ? '24' : '20',
    '-movflags', '+faststart', file,
  ]);
  rmSync(folder, { recursive: true, force: true });
  return file;
}
