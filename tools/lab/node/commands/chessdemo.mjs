import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asText, problemsIn } from '../commandKit.mjs';

export default {
  summary: 'save a sample rating, reopen the table and play the opening against Odo',
  help: 'Check the saved Chess.com rating and the first two moves at the shop, without a network lookup.',
  options: {
    ...COMMON_OPTIONS,
    film: { kind: 'switch', help: 'record numbered JPEGs at 20 fps under out/chessdemo' },
    link: { kind: 'switch', help: 'use a signed-in account and a simulated public profile proof' },
    canary: { kind: 'switch', help: 'forget the rating between visits and require the check to notice' },
  },
  async each(side, options, session) {
    if (options.film) {
      const dir = session.outFor('chessdemo');
      mkdirSync(dir, { recursive: true });
      const cdp = await side.page.context().newCDPSession(side.page);
      let index = 0;
      // Include the browser's native editor as well as the engine's panels. Stream one frame at a time.
      await side.page.exposeFunction('__chessFrame', async () => {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
        const file = (side.sha ? 'base-' : 'pr-') + String(index++).padStart(4, '0') + '.jpg';
        writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
      });
    }
    return side.command('chessDemo', { film: !!options.film, canary: !!options.canary, link: !!options.link }, {
      ms: options.film ? 112_000 : 20_000, at: 'opening a match in the shop', setBy: 'chessdemo.mjs',
    });
  },
  finish(results) { return results.map(([, report]) => asText(report)).join('\n'); },
  textOf: asText, problemsOf: problemsIn,
};
