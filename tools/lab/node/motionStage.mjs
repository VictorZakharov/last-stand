// A paused Bulwark scene. No game boot or game clock. LiveSession owns
// the context, so live stop and the server's shutdown close it too.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { OUT, REPO } from './paths.mjs';
import { labError } from './errors.mjs';

/** `clip=<file.bvh>@<from s>x<speed>`: a motion-capture clip to play in place of the attack (its start 0 and its speed
 *  1 if not given). */
function clipOption(word) {
  const found = /^clip=(.+?\.bvh)(?:@([\d.]+))?(?:x([\d.]+))?$/.exec(word);
  if (!found) throw labError('live stage: clip=<file.bvh>@<from s>x<speed>');
  return { file: found[1], from: Number(found[2] ?? 0), speed: Number(found[3] ?? 1) };
}

/** The motion stage's own options, as its commands take them. */
export function stageOptions(words, views = ['belt']) {
  const [at = '15', ...parts] = words;
  const all = at === 'all';
  const span = /^(\d+)\.\.(\d+)(?:\/(\d+))?$/.exec(at);
  const step = Math.max(1, Number(span?.[3] ?? 1));
  const spanned = span && Array.from({ length: Math.max(0, Math.floor((span[2] - span[1]) / step) + 1) },
    (_, i) => +span[1] + i * step);
  const frames = all ? Array.from({ length: 241 }, (_, i) => i) : spanned || at.split(',').map(Number);
  if (spanned ? !spanned.length || spanned.at(-1) > 240
    : !all && (!/^\d+(,\d+)*$/.test(at) || frames.length > 24 || frames.some(n => n > 240))) {
    throw labError('live stage: all, a span (60..190, or 60..190/2 for every second), or 1 to 24 frame numbers in '
      + '0..240, separated by commas');
  }
  if (!views.length || views.some(v => !['belt', 'front', 'side', 'back', 'top'].includes(v))) {
    throw labError('live stage views: belt, front, side, back, top');
  }
  if ((all || spanned) && views.length > 1) throw labError('live stage all: choose one camera per sequence');
  const inputs = ['hold', 'chain', 'cut'].filter(input => parts.includes(input));
  if (inputs.length > 1) throw labError('live stage: choose one of hold, cut or chain');
  const tune = {};
  let clip = null;
  for (const part of parts) {
    if (part.startsWith('clip=')) {
      clip = clipOption(part);
      continue;
    }
    if (part === 'move' || part === 'target' || inputs.includes(part)) continue;
    const [name, value, extra] = part.split('=');
    if (!/^[a-z][a-zA-Z]*$/.test(name) || !value || !Number.isFinite(+value) || extra !== undefined) {
      throw labError('live stage: expected move, cut, hold, target or field=number');
    }
    tune[name] = +value;
  }
  return { frames, views, moving: parts.includes('move'), input: inputs[0] ?? 'tap', target: parts.includes('target'),
    tune, clip };
}

/** The stage kept open in one browser: a motion scrubbed, pictured and filmed on it. */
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
    const clip = options.clip && {
      name: basename(options.clip.file, extname(options.clip.file)),
      text: readFileSync(resolve(REPO, options.clip.file), 'utf8'),
      from: options.clip.from,
      speed: options.clip.speed,
    };
    let first = true;
    for (const frame of frames) for (const view of views) {
      const { shot, ...result } = await this.page.evaluate(args => window.motionStage(...args),
        [frame, view, moving, target, first ? tune : {}, input, first ? clip : undefined]);
      first = false;
      const file = join(take, view + '-' + frame + '.jpg');
      writeFileSync(file, Buffer.from(shot.slice(shot.indexOf(',') + 1), 'base64'));
      lines.push(relative(REPO, file) + ' ' + JSON.stringify(result));
    }
    const elapsed = Date.now() - start;
    return { text: ['Bulwark stage ' + (cold ? 'created' : 'reused') + ' (' + elapsed + ' ms)', ...lines].join('\n'),
      problems: [] };
  }
}
