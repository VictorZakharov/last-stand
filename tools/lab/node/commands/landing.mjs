// Public home page against the built site in a Pages subfolder. No game boot or production traffic.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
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
    const old = await caches.open('last-stand:' + location.pathname + ':older');
    await old.put('./loading-shield.webp', new Response('old logo'));
    await navigator.serviceWorker.register('./sw.js');
    return new URL(manifest.start_url, location.href).href;
  });
  if (start !== url + 'play') throw new Error(`unexpected install URL ${start}`);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 });
  const current = await page.evaluate(async () => {
    const logo = await (await fetch('./loading-shield.webp')).blob();
    return logo.type === 'image/webp' && logo.size > 1000;
  });
  if (!current) throw new Error('Reload used the previous worker’s logo');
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

// Estimate the first offline install using the real asset list and the preview's gzip types.
function installSize() {
  const dist = join(REPO, 'dist');
  const files = JSON.parse(readFileSync(join(dist, 'sw.js'), 'utf8').match(/^const FILES = (.*);$/m)[1]);
  const bytes = files.reduce((total, file) => {
    const data = readFileSync(join(dist, file === './' ? 'index.html' : file));
    return total + (/\.(css|js|html|json|webmanifest|svg)$/.test(file) ? gzipSync(data, { level: 1 }) : data).length;
  }, 0);
  console.log(`First install at gzip level 1: ${(bytes / 1e6).toFixed(1)} MB before music and on-demand art`);
}

// Picture the actual masthead at social-card size without controls, live numbers or navigation.
async function cover(page, folder) {
  await page.setViewportSize({ width: 1200, height: 630 });
  const style = await page.addStyleTag({ content: `
    header, .intro > :not(h1, .genre) { display: none }
    .hero, .scene { height: 630px }
    .scene { width: 100%; padding: 94px 0 0 36px }
    .company { width: 76%; left: 37%; bottom: -10% }
    .genre { font-size: 19px }
  ` });
  await page.screenshot({ path: join(folder, 'landing.jpg'), quality: 92 });
  await style.evaluate((sheet) => sheet.remove());
}

async function filmVisit(page, url, folder) {
  const { startFilm } = await import('../../../stalls/film.mjs');
  const { writeLoading } = await import('../loadingFilm.mjs');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  // The screencast omits the OS pointer, so put its actual art at the same hotspot in the film.
  await page.evaluate(() => {
    const arrow = document.createElement('div');
    arrow.style.cssText = 'position:fixed;z-index:8;width:32px;height:32px;pointer-events:none';
    document.body.append(arrow);
    document.addEventListener('pointermove', event => {
      arrow.style.left = event.clientX - 3 + 'px';
      arrow.style.top = event.clientY - 2 + 'px';
      arrow.style.background = event.target.closest('a,button') ? 'var(--cursor-hand-art)' : 'var(--cursor-art)';
    });
    document.addEventListener('click', () => arrow.remove(), { once: true });
  });
  const recording = await startFilm(page, { full: true });
  await page.mouse.move(650, 470);
  const start = Date.now();
  while (Date.now() - start < 4000) {
    const t = (Date.now() - start) * Math.PI / 2000;
    await page.mouse.move(770 + 500 * Math.sin(t), 380 + 173 * Math.cos(t * 2));
    await wait(16);
  }
  await page.hover('.intro .play');
  await wait(500);
  if (!await page.locator('.wake').count() || !await page.locator('.company').evaluate(el => el.style.getPropertyValue('--dx'))) {
    throw Error('Mouse moved without a wake or parallax');
  }
  // Keep the real inline loading scene, stopping short of the game renderer.
  await page.route('**/assets/*.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.click('.intro .play', { noWaitAfter: true });
  await page.waitForURL(url + 'play');
  await page.locator('#loading.painted').waitFor();
  await wait(800);
  const frames = await recording.stop();
  if (frames.length < 30) throw Error('Too few frames for a real-time film');
  console.log(await writeLoading([[{ filePrefix: 'landing-' }, { frames }]], folder));
}

async function checkHome(page, url, { canary, film }) {
  const failures = [];
  const folder = join(OUT, 'landing');
  let count = 7;
  installSize();
  await page.route('**/traces/online', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { online: count },
  }));
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(url) && response.status() >= 400) failures.push(response.url());
  });
  page.on('request', (request) => {
    if (/\.wasm|\/play-.*\.js|\/traces\/beat/.test(request.url())) failures.push(request.url());
  });
  page.setDefaultTimeout(15000);
  await page.goto(url);
  await page.getByText('7 online').waitFor();
  await page.evaluate(async () => {
    for (const layer of ['.company .sky', '.company .portrait', '.brand']) {
      const image = new Image();
      image.src = getComputedStyle(document.querySelector(layer)).backgroundImage.slice(5, -2);
      await image.decode();
    }
  });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].filter((image) => image.src).map((image) => {
    image.loading = 'eager';
    return image.decode();
  })));
  if (canary) await page.locator('.play').first().evaluate((link) => link.href = './');
  const wrong = await page.evaluate(badLinks, url);
  if (wrong !== Number(!!canary)) failures.push(`${wrong} broken links, expected ${Number(!!canary)}`);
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
  await cover(page, folder);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.click('#menu');
  await page.click('nav a[href="#gameplay"]');
  await page.click('.shots button');
  await page.keyboard.press('ArrowRight');
  await page.locator('#gallery[open] img[alt*="party"]').waitFor();
  await page.click('#gallery .next');
  await page.locator('#gallery[open] img[alt*="fountain"]').waitFor();
  await page.keyboard.press('Escape');
  await page.click('.mage .skills button:nth-child(2)');
  await page.locator('.mage .effect').getByText('Starfall').waitFor();
  await page.mouse.move(0, 0);
  await page.focus('[aria-describedby="install"]');
  await page.keyboard.press('Tab');
  await page.locator('#account').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#account').waitFor({ state: 'hidden' });
  if (await page.locator('.wake').count()) failures.push('magic trail with reduced motion');
  await page.click('#guide');
  await page.locator('#instructions[open] a.play').waitFor();
  await page.click('#instructions .close');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.shots button').first().click();
  await page.locator('#gallery img').evaluate(img => img.decode());
  if (!await page.locator('#gallery img').evaluate(img => img.naturalWidth === 1600)) failures.push('full image missing');
  await page.screenshot({ path: join(folder, 'lightbox.jpg'), quality: 92 });
  await page.keyboard.press('Escape');
  await page.evaluate(() => scrollTo(0, 0));
  const counts = [[0, '0 online'], [1, '1 online'], [null, 'Unavailable']];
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
  if (film) {
    const tab = await page.context().newPage();
    tab.setDefaultTimeout(12000);
    await tab.route('**/traces/online', route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { online: 7 } }));
    await filmVisit(tab, url, folder);
    await tab.close();
  }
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
  options: {
    canary: { kind: 'switch', help: 'break the main play link and require the check to catch it' },
    film: { kind: 'switch', help: 'record pointer movement and the transition to the game loader at normal speed' },
  },
  async run(options) {
    const { launchBrowser } = await import('../browser.mjs');
    const { StaticHost } = await import('../staticHost.mjs');
    const host = new StaticHost('/last-stand/');
    host.serve(join(REPO, 'dist'));
    const browser = await launchBrowser();
    try {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      return await checkHome(await context.newPage(), await host.start(), options);
    } finally {
      await browser.close();
      await host.close();
    }
  },
};
