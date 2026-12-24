// A play of the studio's page: a motion's file or the keeper at a task, its strip or film written, and what was read said.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { joined } from '../foes/joined.mjs';
import { OUT, ROOT } from './places.mjs';

/** how many moments a strip shows, and how high each picture of it is (px) */
const MOMENTS = 10;
const TILE_HIGH = 430;
/** a film's pictures a second */
const FILM_RATE = 30;
/** how far off its place a hand may let a piece go (m), and how far under the ground a piece may go */
const OFF = 0.03;
const UNDER = 0.02;
/** and how far off a place it only goes by, or off the way it should point there (degrees), before that's said */
const BY = 0.1;
const TURNED = 45;

const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** The motion `file` says played, its strip or film written, and what was read of it said. */
export async function playFile({ page, errors }, file, asked, say = console.log) {
  const began = performance.now();
  errors.length = 0;
  const motion = JSON.parse(readFileSync(file, 'utf8'));
  const name = basename(file, '.json');
  const even = Array.from({ length: MOMENTS }, (_, k) => motion.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { views: asked.views, moments, film: asked.film ? FILM_RATE : undefined };
  const { pictures, read, took } = await page.evaluate(
    ([motionSaid, how]) => window.poseStudio.play(motionSaid, how), [motion, command],
  );
  const rows = asked.views.map((view) => pictures[view].map(bytesOf));
  const written = asked.film ? filmed(name, rows) : join(OUT, `${name}.jpg`);
  if (!asked.film) await joined(rows.flat(), { high: TILE_HIGH, across: moments.length }, written);
  for (const line of saidOf(read, motion)) say(`  ${line}`);
  for (const error of errors) say(`  FAILED: ${error}`);
  const times = `built ${seconds(took.build)}, arms ${seconds(took.solve)}, played ${seconds(took.play)}`;
  say(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)} (${times})`);
}

/** The tavern's keeper at the task asked for (keeper.ts), once for each of the values tried, his strip or film written. */
export async function playKeeper(studio, asked, say = console.log) {
  const tries = asked.tries ?? [[]];
  for (const [k, tried] of tries.entries()) {
    const sets = [...asked.sets, ...tried];
    if (sets.length) say(`${sets.map(({ path, value }) => `${path}=${value.join(',')}`).join(' ')}`);
    await playKeeperOnce(studio, { ...asked, sets, end: tries.length > 1 ? `-${k + 1}` : '', goesOn: k > 0 }, say);
  }
}

async function playKeeperOnce({ page, errors }, asked, say) {
  const began = performance.now();
  errors.length = 0;
  const { keeper, views, sets, goesOn } = asked;
  const even = Array.from({ length: MOMENTS }, (_, k) => keeper.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { ...keeper, views, moments, sets, goesOn, film: asked.film ? FILM_RATE : undefined };
  const { pictures, steps, read } = await page.evaluate((how) => window.poseStudio.keeper(how), command);
  const name = `${asked.name ?? `keeper-${keeper.task}-${keeper.from}`.replaceAll(' ', '-')}${asked.end}`;
  const rows = views.map((view) => pictures[view].map(bytesOf));
  const written = asked.film ? filmed(name, rows) : join(OUT, `${name}.jpg`);
  if (!asked.film) await joined(rows.flat(), { high: TILE_HIGH, across: moments.length }, written);
  for (const { at, step } of steps) say(`  ${at.toFixed(2)} s  ${step}`);
  for (const line of read) say(`  LOOK: ${line}`);
  for (const error of errors) say(`  FAILED: ${error}`);
  say(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)}`);
}

/** What was read of a motion, a line each: each arm solved, and what's wrong with it (short of a place it only goes by
 *  is no fault: of one where it lets a piece go or takes it, it is). */
function saidOf({ solved, under }, { pieces = {} }) {
  const laid = new Set(Object.values(pieces).flat().map(([, where]) => where));
  const lines = solved.map(({ side, at, to, arm }) => {
    const wrong = [...arm.faults];
    if (arm.off > OFF && laid.has(to)) wrong.push('it drops the rest of the way');
    else if (arm.off > BY) wrong.push('his arm can\'t get there');
    if (arm.turned > TURNED) wrong.push('turned another way');
    const said = wrong.length ? `LOOK: ${wrong.join('; ')}` : 'fine';
    const off = `${(arm.off * 100).toFixed(0)} cm and ${arm.turned.toFixed(0)}° off`;
    return `arm ${side} at ${at} s to ${to}: ${said} (${off}) [${arm.angles.join(', ')}]`;
  });
  for (const [piece, { depth, at }] of Object.entries(under)) {
    if (depth <= UNDER) continue;
    lines.push(`LOOK: the ${piece} ${(depth * 100).toFixed(0)} cm under the ground at ${at.toFixed(2)} s`);
  }
  return lines;
}

/** The views' pictures side by side as an mp4 at the motion's own pace. */
function filmed(name, rows) {
  const file = join(OUT, `${name}.mp4`);
  const folder = join(OUT, `${name}-frames`);
  const inputs = rows.flatMap((frames, view) => {
    const into = join(folder, String(view));
    mkdirSync(into, { recursive: true });
    frames.forEach((frame, k) => writeFileSync(join(into, `${String(k).padStart(4, '0')}.jpg`), frame));
    return ['-framerate', String(FILM_RATE), '-i', join(into, '%04d.jpg')];
  });
  const beside = rows.length > 1 ? `hstack=inputs=${rows.length},` : '';
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${beside}scale=trunc(iw/2)*2:trunc(ih/2)*2`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', file,
  ]);
  rmSync(folder, { recursive: true, force: true });
  return file;
}
