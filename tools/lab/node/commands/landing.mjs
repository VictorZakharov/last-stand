// Public home page against the built site in a Pages subfolder. No game boot or production traffic.
import { join } from 'node:path';
import { OUT, REPO } from '../paths.mjs';

const SIZES = [
  [1440, 900], [3840, 2160], [1920, 1080], [1366, 768], [1280, 720], [1180, 820], [1024, 700],
  [820, 1180], [844, 390], [832, 384], [751, 298], [720, 545], [628, 545], [420, 560],
  [390, 844], [384, 832], [360, 740], [320, 568],
];

/** The play links must stay under the deployed base. A link back to the landing page is the canary. */
function badLinks(base) {
  return [...document.querySelectorAll('a.play')].filter((link) => link.href !== base + 'play').length;
}

/** Install in a fresh scope and read the actual offline navigation responses. No renderer needed. */
async function offlineRoutes(page, url) {
  const start = await page.evaluate(async () => {
    const manifest = await (await fetch('./manifest.webmanifest')).json();
    await navigator.serviceWorker.register('./sw.js');
    return new URL(manifest.start_url, location.href).href;
  });
  if (start !== url + 'play') throw new Error(`unexpected install URL ${start}`);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 });
  const context = page.context();
  await context.setOffline(true);
  const tab = await context.newPage();
  const routes = [[url, 'id="overview"'], [start + '?net=local', 'id="loading"']];
  for (const [address, marker] of routes) {
    const response = await tab.goto(address, { waitUntil: 'commit', timeout: 8000 });
    if (!response.fromServiceWorker() || !response.ok() || !(await response.text()).includes(marker)) {
      throw new Error(`offline worker failed to serve ${marker} at ${address}`);
    }
  }
  console.log('Offline home and installed game returned their own pages.');
}

async function checkHome(page, url, canary) {
  const failures = [];
  const folder = join(OUT, 'landing');
  let count = 7;
  await page.route('**/traces/online', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { online: count },
  }));
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('request', (request) => {
    if (/\.wasm|\/play-.*\.js|\/traces\/beat/.test(request.url())) failures.push(request.url());
  });
  page.setDefaultTimeout(15000);
  await page.goto(url);
  await page.getByText('7 players online').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].filter((image) => image.src).map((image) => {
    image.loading = 'eager';
    return image.decode();
  })));
  if (canary) await page.locator('.play').first().evaluate((link) => link.href = './');
  const wrong = await page.evaluate(badLinks, url);
  if (wrong !== Number(canary)) failures.push(`${wrong} broken links, expected ${Number(canary)}`);
  if (canary) await page.locator('.play').first().evaluate((link) => link.href = './play');
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const play = document.querySelector('.intro .play').getBoundingClientRect();
      const bar = document.querySelector('.bar');
      return document.documentElement.scrollWidth <= innerWidth && bar.scrollWidth <= bar.clientWidth + 12
        && play.width > 100 && play.left >= 0 && play.right <= innerWidth;
    });
    if (!fits) failures.push(`overflow at ${width}x${height}`);
    if ([1440, 820, 390].includes(width)) {
      console.log(`Picturing the home page at ${width}x${height}`);
      await page.screenshot({ fullPage: true, path: join(folder, `${width}.jpg`), quality: 92 });
    }
  }
  await page.click('#menu');
  await page.click('nav a[href="#gameplay"]');
  await page.click('.shots button');
  await page.keyboard.press('ArrowRight');
  await page.locator('#gallery[open] img[alt*="party"]').waitFor();
  await page.keyboard.press('Escape');
  await page.click('#guide');
  await page.locator('#instructions[open] a.play').waitFor();
  await page.click('#instructions .close');
  const counts = [[0, '0 players online'], [1, '1 player online'], [null, 'Online count unavailable']];
  for (const [value, message] of counts) {
    count = value;
    await page.reload();
    await page.getByText(message).waitFor();
  }
  // Stop at the navigation. The worker test boots the full game.
  await page.route('**/play*', (route) => route.fulfill({ contentType: 'text/html', body: '<p>play</p>' }));
  await page.click('.intro .play');
  await page.waitForURL(url + 'play');
  for (const suffix of ['?room=ABCDE&net=local', '#cloud-google=abc123']) {
    await page.goto(url + suffix, { waitUntil: 'commit' });
    await page.waitForURL(url + 'play' + suffix);
  }
  await page.unroute('**/play*');
  await page.goto(url);
  await offlineRoutes(page, url);
  for (const failure of failures) console.error(failure);
  if (failures.length) return 1;
  console.log(`Home fits ${SIZES.length} sizes. Count, gallery, guide, play and old links passed. Pictures: ${folder}`);
  return 0;
}

/** Runs against npm run build's output, using the PWA command's browser and host. */
export default {
  summary: 'the built landing page, its player count, controls, links and phone to desktop layouts',
  help: 'after npm run build, check the landing page and save pictures in out/landing',
  options: { canary: { kind: 'switch', help: 'break the main play link and require the check to catch it' } },
  async run(options) {
    const { launchBrowser } = await import('../browser.mjs');
    const { StaticHost } = await import('../staticHost.mjs');
    const host = new StaticHost('/last-stand/');
    host.serve(join(REPO, 'dist'));
    const browser = await launchBrowser();
    try {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      return await checkHome(await context.newPage(), await host.start(), Boolean(options.canary));
    } finally {
      await browser.close();
      await host.close();
    }
  },
};
