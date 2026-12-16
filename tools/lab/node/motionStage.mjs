// A paused Bulwark scene. No game boot or game clock. LiveSession owns
// the context, so live stop and the server's shutdown close it too.
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, relative } from 'node:path';
import { OUT, REPO } from './paths.mjs';
import { labError } from './errors.mjs';

export function stageOptions(words, views = ['belt']) {
  const [at = '15', ...parts] = words;
  const all = at === 'all';
  const frames = all ? Array.from({ length: 181 }, (_, i) => i) : at.split(',').map(Number);
  if (!all && (!/^\d+(,\d+)*$/.test(at) || frames.length > 24 || frames.some(n => n > 180))) {
    throw labError('live stage: all or 1 to 24 frame numbers in 0..180, separated by commas');
  }
  if (!views.length || views.some(v => !['belt', 'front', 'side', 'back', 'top'].includes(v))) {
    throw labError('live stage views: belt, front, side, back, top');
  }
  if (all && views.length > 1) throw labError('live stage all: choose one camera per sequence');
  if (parts.includes('hold') && parts.includes('cut')) throw labError('live stage: choose hold or cut');
  const tune = {};
  for (const part of parts) {
    if (part === 'move' || part === 'target' || part === 'cut' || part === 'hold') continue;
    const [name, value, extra] = part.split('=');
    if (!/^[a-z][a-zA-Z]*$/.test(name) || !value || !Number.isFinite(+value) || extra !== undefined) {
      throw labError('live stage: expected move, cut, hold, target or field=number');
    }
    tune[name] = +value;
  }
  return { frames, views, moving: parts.includes('move'), input: parts.includes('hold') ? 'hold' : parts.includes('cut') ? 'cut' : 'tap', target: parts.includes('target'), tune };
}

export class MotionStage {
  async close() {
    await this.page?.context().close().catch(() => {});
    this.page = null;
  }

  async run(session, version, options) {
    const start = Date.now();
    const cold = !this.page || this.page.isClosed() || this.version !== version;
    if (cold) {
      await this.close();
      await session.keepBrowser();
      await session.repoSide.serve();
      const page = this.page = await session.browser.newPage({ viewport: { width: 960, height: 640 } });
      const failed = new Promise((_, reject) => page.once('pageerror', reject));
      try {
        await Promise.race([failed, (async () => {
          await page.goto(new URL('tools/lab/page/stage.html', session.repoSide.url).href, { timeout: 20000 });
          await page.waitForFunction(() => !!window.motionStage, undefined, { timeout: 20000 });
        })()]);
      } catch (error) {
        await this.close();
        throw error;
      }
      this.version = version;
    }
    const dir = join(OUT, 'live');
    mkdirSync(dir, { recursive: true });
    const take = mkdtempSync(join(dir, 'stage-')), lines = [];
    const { frames, views, moving, input, target, tune } = options;
    let first = true;
    for (const frame of frames) for (const view of views) {
      const result = await this.page.evaluate(args => window.motionStage(...args),
        [frame, view, moving, target, first ? tune : {}, input]);
      first = false;
      const file = join(take, view + '-' + frame + '.jpg');
      await this.page.locator('#view').screenshot({ path: file, quality: 94, timeout: 5000 });
      lines.push(relative(REPO, file) + ' ' + JSON.stringify(result));
    }
    const elapsed = Date.now() - start;
    return { text: ['Bulwark stage ' + (cold ? 'created' : 'reused') + ' (' + elapsed + ' ms)', ...lines].join('\n'), problems: [] };
  }
}
