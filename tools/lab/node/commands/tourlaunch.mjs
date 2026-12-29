// The real-clock launch needs a fresh page. Avoid booting a second village behind it.
import { join } from 'node:path';
import { OUT, REPO } from '../paths.mjs';

export default {
  summary: 'a cold village tour with only the player’s page in memory, from the loading bar to walking away',
  help: 'check the greeting light and camera, hall heroes and walking after the tour on a clean page',
  options: {
    pick: { kind: 'switch', help: 'choose a hero on Very low instead of returning with the Mage' },
  },
  async run({ pick }) {
    const { launchBrowser, useLocalTemp } = await import('../browser.mjs');
    const { Side } = await import('../side.mjs');
    const { timePreview } = await import('./villagetour.mjs');
    useLocalTemp(OUT);
    const browser = await launchBrowser();
    const side = new Side({ name: 'this tree', root: REPO, repo: REPO, outDir: OUT, browser });
    try {
      await side.serve();
      const url = new URL(pick ? '/play.html' : '/play.html?pr1333Tour&tour=1', side.url).href;
      const report = await timePreview(browser, url, join(OUT, pick ? 'villagetour-first'
        : 'villagetour-launch'), pick);
      console.log(report.text);
      for (const issue of report.problems) console.error(issue);
      return report.problems.length ? 1 : 0;
    } finally {
      await Promise.all([side.close(), browser.close()]);
    }
  },
};
