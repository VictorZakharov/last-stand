// `npm run lab -- villagetour`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** `lab villagetour`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village tour (a first visit\'s guided flight, its voice cut into 7 clips in near silence, its camera '
    + 'played a frame at a time with no snap, jerk or pop across all seven cues and both glides, each subject in frame and nothing near black, '
    + 'its caption inside the window and clear of Skip, Skip at any moment putting everything back, shown once, '
    + 'replayed from the pause menu, no program compiled; pictured a stop a tile and across the tour)',
  help: 'the village tour as a player meets it: the voice file\'s 7 clips (order, pace against text, clean cuts, '
    + 'silent gaps), the camera path (speed, acceleration and turn bounded, each landmark reached during its line) and the whole '
    + 'tour flown a frame at a time with the camera read each frame (turn, its change, jerk, speed, lens; including the title blowing away), every stop pictured with its subject in frame and not near black, the '
    + 'caption inside the window and clear of Skip at the screen given with --screen, Start after blocked autoplay with audible narration, Skip at the opening, 8 s and the close, the '
    + 'first visit\'s rules, the pause menu\'s replay, and no program compiled. --canary plants a whip, a late '
    + 'clip, a cut in speech and a snap in the view, each of which must be caught',
  options: {
    views: { kind: 'switch', help: 'check the camera path and frame the landmarks without playing every frame' },
    film: { kind: 'switch', help: 'record the complete flight and handoff at 30 fps, including a partial hold' },
    grass: { kind: 'switch', help: 'compare GPU times with normal and extended grass at the opening (--boot verylow)' },
    preview: { kind: 'switch', help: 'time the deployed PR 1333 tour in a fresh browser context' },
    canary: { kind: 'switch', help: 'plant faults the checks must catch: a whip in the path, a late camera, a cut in speech' },
    quick: { kind: 'switch', help: 'the measures alone, no pictures' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    if (options.preview) return timePreview(side.page.context().browser());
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
      return side.command('villagetour', { film: true }, {
        ms: 150_000, at: 'recording the tour', setBy: 'villagetour.mjs',
      });
    }
    return side.command('villagetour', { canary: Boolean(options.canary), quick: Boolean(options.quick) });
  },
  finish(results, options, session) {
    if (options.film || options.grass || options.preview || options.canary) {
      return results.map(([, report]) => asText(report)).join('\n');
    }
    return textWithPictureFiles(results, session.outFor('villagetour'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

/** The shipping build on a real clock, with an existing hero and no cached rooms or audio. */
async function timePreview(browser) {
  const url = 'https://pr-1333.ls.wellscoped.dev/?tour=1';
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const { noCapture } = await import('../browser.mjs');
    await context.addInitScript(noCapture);
    await context.addCookies([{ name: 'last-stand-class', value: 'mage', url }]);
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('body.tour', { state: 'attached', timeout: 60000 });
    const opening = await page.evaluate(() => performance.now());
    await page.waitForFunction(() => document.querySelector('.tour-caption')?.textContent ||
      document.querySelector('.tour-play:not(.hidden)'), null, { timeout: 12000 });
    if (await page.locator('.tour-play:not(.hidden)').count()) await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('.tour-caption')?.textContent, null, { timeout: 12000 });
    const start = await page.evaluate(() => performance.now());
    await page.waitForSelector('body.tour', { state: 'detached', timeout: 94000 });
    const end = await page.evaluate(() => performance.now());
    const seconds = (end - start) / 1000;
    return { text: `Preview opened at ${opening.toFixed()} ms, captions at ${start.toFixed()} ms, handoff after ${seconds.toFixed(2)} s`,
      problems: Math.abs(seconds - 64.77) > 1 ? ['Unexpected tour duration'] : [] };
  } finally { await context.close(); }
}
