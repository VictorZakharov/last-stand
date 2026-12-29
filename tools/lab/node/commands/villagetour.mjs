// `npm run lab -- villagetour`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tourLoad } from '../tourLoad.mjs';

/** `lab villagetour`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village tour (a first visit\'s guided flight, its voice cut into 9 clips in near silence, its camera '
    + 'played a frame at a time with smooth motion inside each shot and both glides, each subject in frame and '
      + 'nothing near black, '
    + 'its caption inside the window and clear of Skip, Skip at any moment putting everything back, shown once, '
    + 'replayed from the pause menu, no program compiled; pictured a stop a tile and across the tour)',
  help: 'the village tour as a player meets it: the voice file\'s 9 clips (order, pace against text, clean cuts, '
    + 'silent gaps), the camera path (speed, acceleration and turn bounded, each landmark reached during its '
      + 'line) and the whole '
    + 'tour flown a frame at a time with the camera read each frame (turn, its change, jerk, speed, lens; '
      + 'including the title blowing away), every stop pictured with its subject in frame and not near black, the '
    + 'caption inside the window and clear of Skip at the screen given with --screen, Start after blocked '
      + 'autoplay with audible narration, Skip at the opening, 8 s and the close, the '
    + 'first visit\'s rules, the pause menu\'s replay, and no program compiled. --canary plants a whip, a late '
    + 'clip, a cut in speech and a snap in the view, each of which must be caught',
  options: {
    views: { kind: 'switch', help: 'check the camera path and frame the landmarks without playing every frame' },
    night: { kind: 'switch', help: 'start and finish at 23:00, then inspect the landmarks under the party clock' },
    film: { kind: 'switch',
      help: 'record the complete flight and handoff at 30 fps, including a partial hold (--night: at 23:00)' },
    grass: { kind: 'switch', help: 'compare GPU times with normal and extended grass at the opening (--boot verylow)' },
    zfight: { kind: 'switch',
      help: 'draw each half second twice a hair apart and list where surfaces fight over pixels' },
    load: { kind: 'switch',
      help: 'the shipping build on a real clock: asking to first move, cold, warm and a first visit, then CPU '
        + 'and GPU in the flight against the village (--device phone|laptop)' },
    device: { kind: 'choice', choices: ['phone', 'laptop'], usage: 'phone|laptop',
      help: 'with --load: play a player\'s device (phone, laptop)' },
    preview: { kind: 'switch', help: 'time the deployed PR 1333 tour in a fresh browser context' },
    launch: { kind: 'switch',
      help: 'start a clean local game, check the loading bar, hall and walking after playback' },
    pick: { kind: 'switch', help: 'with --launch, choose a hero on a first visit at Very low quality' },
    canary: { kind: 'switch',
      help: 'plant faults the checks must catch: a whip in the path, a late camera, a cut in speech' },
    quick: { kind: 'switch', help: 'the measures alone, no pictures' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    if (options.load) return tourLoad(side.page.context().browser(), { device: options.device, first: true });
    if (options.launch) {
      const url = new URL(options.pick ? '/play.html' : '/play.html?pr1333Tour&tour=1', side.page.url()).href;
      return timePreview(side.page.context().browser(), url,
        session.outFor(options.pick ? 'villagetour-first' : 'villagetour-launch'), options.pick);
    }
    if (options.preview) return timePreview(side.page.context().browser());
    if (options.night && !options.film) return side.command('villagetour', { night: true });
    if (options.zfight) return side.command('villagetour', { zfight: true });
    if (options.views) return side.command('villagetour', { views: true });
    if (options.grass) return side.command('villagetour', { grass: true });
    if (options.film) {
      // textWithPictureFiles clears the stills directory at the end of a command.
      const dir = session.outFor('villagetour-film');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__tourFrame', (i, jpeg) => {
        if (!Number.isSafeInteger(i)) throw new Error('Invalid tour frame');
        const file = (side.sha ? 'base-' : 'tour-') + String(i).padStart(4, '0') + '.jpg';
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
        if (!(i % 150)) console.log(file);
      });
      return side.command('villagetour', { film: true, night: Boolean(options.night) }, {
        ms: 280_000, at: 'recording the tour', setBy: 'villagetour.mjs',
      });
    }
    return side.command('villagetour', { canary: Boolean(options.canary), quick: Boolean(options.quick) });
  },
  finish(results, options, session) {
    if (options.film || options.grass || options.preview || options.launch || options.load || options.canary) {
      return results.map(([, report]) => asText(report)).join('\n');
    }
    return textWithPictureFiles(results, session.outFor('villagetour'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

/** The shipping build on a real clock, with an existing hero and no cached rooms or audio. */
export async function timePreview(browser, url = 'https://pr-1333.ls.wellscoped.dev/play?tour=1', output, first
  = false) {
  const problems = [], lines = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const { noCapture } = await import('../browser.mjs');
    await context.addInitScript(noCapture);
    await context.addCookies([first ? { name: 'last-stand-quality', value: 'verylow', url }
      : { name: 'last-stand-class', value: 'mage', url }]);
    const page = await context.newPage();
    page.on('pageerror', error => problems.push(error.message));
    if (output) {
      mkdirSync(output, { recursive: true });
      await page.addInitScript(() => {
        window.tourBar = [];
        new MutationObserver(() => {
          const bar = document.getElementById('readying');
          if (!bar?.textContent.includes('Readying the tour') || !bar.classList.contains('on')) return;
          const value = parseFloat(bar.style.getPropertyValue('--p'));
          if (Number.isFinite(value) && value !== window.tourBar.at(-1)?.value) {
            window.tourBar.push({ value, at: performance.now() });
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
      });
    }
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (first) {
      await page.waitForFunction(() => performance.getEntriesByName('hall revealed').length &&
        document.querySelector('#heroes:not(.hidden) .hs-choose:not(.cold)'), null, { timeout: 35000 });
      await page.keyboard.press('Enter', { delay: 150 });
      await page.waitForSelector('body.in-hall', { state: 'detached', timeout: 6000 });
    }
    try {
      await page.waitForSelector('body.tour', { state: 'attached', timeout: first ? 22000 : 60000 });
    } catch (error) {
      if (!output) throw error;
      await page.screenshot({ path: join(output, 'startup.png'), timeout: 5000 });
      const state = await page.evaluate(async () => {
        const { tourPending, tourAllowed } = await import('/src/game/tour.ts');
        return { pending: tourPending(), allowed: tourAllowed(), progress: window.tourBar.at(-1) };
      });
      throw new Error([error.message, JSON.stringify(state), ...problems].join('\n'));
    }
    const opening = await page.evaluate(() => performance.now());
    await page.waitForFunction(() => document.querySelector('.tour-caption')?.textContent ||
      document.querySelector('.tour-play:not(.hidden)'), null, { timeout: 12000 });
    if (await page.locator('.tour-play:not(.hidden)').count()) await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('.tour-caption')?.textContent, null, { timeout: 12000 });
    const start = await page.evaluate(() => performance.now());
    if (output) {
      const bar = await page.evaluate(() => window.tourBar);
      const wait = bar.length ? opening - bar[0].at : 0;
      lines.push(`Readying the tour: ${wait.toFixed()} ms, ${bar.length} progress changes`);
      console.log(lines.at(-1));
      const times = await page.evaluate(async () => (await import('/src/game/rooms.ts')).OPENING_TIMED);
      for (const [id, phases] of Object.entries(times)) {
        lines.push(id + ': ' + phases.map(p => p.phase + ' ' + Math.round(p.at) + ' ms').join(', '));
      }
      if (wait > 500 && !bar.some(step => step.value > 0 && step.value < 1)) problems.push('Stationary tour bar');
      const cues = [['grass', "It's yours"], ['hall', 'Three to choose'], ['villagers', 'plenty of villagers']];
      for (const [name, cue] of cues) {
        await page.waitForFunction(text => document.querySelector('.tour-caption')?.textContent.includes(text),
          cue, { timeout: 20000, polling: 60 });
        if (name === 'hall') {
          const count = await page.evaluate(async () => {
            const { heroesStanding } = await import('/src/game/hall.ts');
            return heroesStanding().filter(p => p.obj.parent && p.obj.visible).length;
          });
          lines.push(`Hall of Heroes: ${count} standing`);
          if (count !== 3) problems.push('Missing hall heroes');
        }
        await page.screenshot({ path: join(output, name + '.png'), timeout: 5000 });
        if (name === 'villagers') {
          const sample = () => page.evaluate(async () => {
            const { tourTime } = await import('/src/game/tour.ts');
            const { G } = await import('/src/state.ts');
            return { t: tourTime(), near: G.camera.near };
          });
          const a = await sample();
          await page.waitForTimeout(2500);
          const b = await sample();
          lines.push('Greeting: ' + JSON.stringify([a, b]));
          if (a.t < 16.55 || b.t >= 22.8 || b.t - a.t < 1) problems.push('Missed the moving greeting');
          if (Math.min(a.near, b.near) < 0.49) problems.push('Lost village depth precision');
          await page.screenshot({ path: join(output, 'wave.png'), timeout: 5000 });
        }
      }
    }
    await page.waitForSelector('body.tour', { state: 'detached', timeout: 62000 });
    const end = await page.evaluate(() => performance.now());
    const seconds = (end - start) / 1000;
    if (output) {
      const marks = await page.evaluate(() => performance.getEntriesByType('mark')
        .filter(m => m.name.startsWith('tour: ')).map(m => ({ name: m.name.slice(6), ms: m.startTime })));
      lines.push('Tour marks from request (ms): ' + marks.map(m => m.name + ' ' + Math.round(m.ms
        - marks[0].ms)).join(', '));
      const position = () => page.evaluate(async () => {
        const { G } = await import('/src/state.ts');
        return { x: G.player.pos.x, z: G.player.pos.z, idle: G.player.idle };
      });
      const before = await position();
      await page.keyboard.down('d');
      await page.waitForTimeout(500);
      await page.keyboard.up('d');
      const after = await position();
      const moved = Math.hypot(after.x - before.x, after.z - before.z);
      lines.push(`Walked ${moved.toFixed(2)} m after the tour, idle=${after.idle}`);
      if (after.idle || moved < 0.1) problems.push('Could not walk after the tour');
    }
    lines.push(`Preview opened at ${opening.toFixed()} ms, captions at ${start.toFixed()} ms, handoff after ${
      seconds.toFixed(2)} s`);
    if (Math.abs(seconds - 44.62) > 1) problems.push('Unexpected tour duration');
    return { text: lines.join('\n'), problems };
  } finally { await context.close(); }
}
