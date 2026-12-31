// Public home page against the built site in a Pages subfolder. No game boot or production traffic.
import { join } from 'node:path';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { OUT, REPO } from '../paths.mjs';

const SIZES = [
  [1440, 900], [3840, 2160], [1920, 1080], [1366, 768], [1280, 720], [1180, 820], [1024, 700],
  [1121, 820], [981, 760], [781, 620], [820, 1180], [844, 390], [832, 384], [751, 298],
  [720, 545], [628, 545], [420, 560],
  [390, 844], [384, 832], [360, 740], [320, 568],
];

/** The play links must stay under the deployed base. A link back to the landing page is the canary. */
function badLinks(base) {
  return [...document.querySelectorAll('a.play')].filter((link) => link.href !== base + 'play').length;
}

/** The icons must be reachable without opening the menu and go to the same places as the footer. */
function headerLinksFit() {
  const links = [...document.querySelectorAll('header .socials a')];
  const footer = [...document.querySelectorAll('footer .community a')];
  return links.length === 2 && footer.length === 2 && footer.every(({ href }) => {
    const link = links.find(icon => icon.href === href);
    if (!link?.getAttribute('aria-label') || link.target !== '_blank') return false;
    const box = link.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return box.width >= 44 && box.height >= 44 && box.left >= 0 && box.right <= innerWidth
      && link.querySelector('svg')?.getBoundingClientRect().width > 0 && link.contains(hit)
      && getComputedStyle(hit).cursor.endsWith(' 11 2, pointer');
  });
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
  // Check the installed artwork through the worker, including the relative URLs under a Pages base.
  await page.evaluate(async () => {
    const response = await fetch(document.querySelector('link[rel="manifest"]').href);
    const { icons } = await response.json();
    const touch = document.querySelector('link[rel="apple-touch-icon"]').href;
    if (!icons.some(icon => icon.purpose === 'maskable' && icon.sizes === '512x512')) throw Error('No maskable icon');
    for (const size of [180, 192, 512]) {
      const name = 'sword-' + size + '.png';
      if (size !== 180 && !icons.some(icon => icon.src === name && icon.purpose === 'any'))
        throw Error('Missing ' + name);
      const url = new URL(name, response.url);
      if (size === 180 && touch !== url.href) throw Error('Incorrect Apple touch icon');
      const image = await createImageBitmap(await (await fetch(url)).blob());
      if (image.width !== size || image.height !== size) throw Error('Wrong dimensions for ' + name);
      image.close();
    }
  });
  const tab = await context.newPage();
  const routes = [[url, 'id="overview"'], [url + 'heroes#warrior/tempest', 'data-skill="tempest"'],
    [url + 'pictures', 'class="pictures"'],
    [start + '?net=local', 'id="loading"']];
  for (const [address, marker] of routes) {
    const response = await tab.goto(address, { waitUntil: 'commit', timeout: 8000 });
    if (!response.fromServiceWorker() || !response.ok() || !(await response.text()).includes(marker)) {
      throw new Error(`offline worker failed to serve ${marker} at ${address}`);
    }
    if (address === url) {
      await tab.waitForLoadState('domcontentloaded');
      await checkFonts(tab, 'offline');
    }
  }
  // The response is all we need here. Close the offline tab before it boots the game during browser shutdown.
  await tab.close();
  console.log('Offline home and installed game returned their own pages.');
}

// Estimate the first offline install using the real asset list and the preview's gzip types.
function installSize() {
  const dist = join(REPO, 'dist');
  const files = JSON.parse(readFileSync(join(dist, 'sw.js'), 'utf8').match(/^const FILES = (.*);$/m)[1]);
  if (files.some(file => file.endsWith('.mp4'))) throw Error('Hover film in the offline install');
  if (files.some(file => file.endsWith('.jpg') || file.includes('-thumb-')))
    throw Error('Gallery art in the offline install');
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
    .company { width: 76%; left: 37%; bottom: -10%; translate: none }
    .intro h1 { width: 100% }
    .genre { font-size: 19px; margin-top: calc(5% + 18px); letter-spacing: .13em }
  ` });
  if ((await page.locator('.company').boundingBox()).x < 400)
    throw Error('The social preview put the heroes behind the logo');
  await page.screenshot({ path: join(folder, 'landing.jpg'), quality: 92 });
  await style.evaluate((sheet) => sheet.remove());
}

async function recordGallery(page, folder) {
  const { startFilm } = await import('../../../stalls/film.mjs');
  const { writeLoading } = await import('../loadingFilm.mjs');
  await page.locator('#gameplay').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  const recording = await startFilm(page, { full: true });
  await wait(250);
  await page.click('.shots button');
  await wait(600);
  await page.mouse.move(1120, 420);
  await page.mouse.down();
  await page.mouse.move(260, 420, { steps: 28 });
  await page.mouse.up();
  await page.locator('#gallery img[aria-hidden="false"][alt*="party"]').waitFor();
  await wait(570);
  await page.keyboard.press('ArrowRight');
  await wait(620);
  await page.keyboard.press('Escape');
  await page.locator('#gallery[open]').waitFor({ state: 'hidden' });
  await page.locator('#heroes').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await wait(300);
  const checkArrows = () => page.evaluate(() => {
    let duration = 0;
    for (const arrow of document.querySelectorAll('.skills button[aria-disabled]')) {
      const pulse = arrow.querySelector('svg').getAnimations().find(a => a.animationName === 'skill-hint');
      const expected = arrow.ariaDisabled === 'false' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!!pulse !== expected) throw Error('Unexpected arrow motion on ' + arrow.ariaLabel);
      if (pulse) duration = pulse.effect.getTiming().duration;
    }
    return duration;
  });
  await checkArrows();
  const strip = page.locator('.warrior .skill-strip');
  const box = await strip.boundingBox();
  const x = box.x + box.width * .88;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - box.width * .68, y, { steps: 26 });
  if (await strip.evaluate(el => el.scrollLeft < el.clientWidth / 2)) throw Error('Skills did not follow the drag');
  await page.mouse.up();
  await wait(550);
  await page.click('.warrior .forward');
  await wait(550);
  await page.click('.mage .forward');
  await wait(500);
  await page.click('.ranger .forward');
  await page.mouse.move(10, 510);
  await wait(500);
  const loop = await checkArrows();
  if (!loop) throw Error('No enabled skill arrows pulsed');
  await wait(loop + 150);
  const frames = await recording.stop();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await checkArrows();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  console.log(await writeLoading([[{ filePrefix: 'gallery-' }, { frames }]], folder));
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
}

// At normal speed, let each hero turn, blink and loop once. Leaving freezes the frame for the fade.
async function recordPortraits(page, folder, guide = false) {
  const { startFilm } = await import('../../../stalls/film.mjs');
  const { writeLoading } = await import('../loadingFilm.mjs');
  const cards = page.locator(guide ? 'main' : '.classes');
  await page.mouse.move(8, 280);
  if (!guide) await cards.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await cards.evaluate(el => Promise.all([...el.querySelectorAll('img')].map(img => img.decode())));
  const recording = await startFilm(page, { full: true });
  await wait(350);
  for (const card of await cards.locator(guide ? '[data-hero]' : 'article').all()) {
    if (guide) {
      const hero = await card.getAttribute('data-hero');
      await page.locator(`[data-tab="${hero}"]`).click();
      await card.waitFor();
    }
    const face = card.locator('.painting');
    const { x, y, width, height } = await face.boundingBox();
    const film = face.locator('video');
    await page.mouse.move(x + width * .72, y + height * .56, { steps: 12 });
    await page.waitForFunction(
      video => video.error || (video.currentTime > .4 && getComputedStyle(video).opacity === '1'),
      await film.elementHandle(), { timeout: 3500 });
    const duration = await film.evaluate(video => {
      if (video.error) throw Error(video.src + ': ' + video.error.message);
      if (video.paused || !video.loop || !video.muted || document.querySelectorAll('video.playing').length !== 1)
        throw Error('Expected just the hovered portrait to play');
      return video.duration;
    });
    await wait(duration * 1000);
    await page.mouse.move(x + width * .72, y - 28, { steps: 7 });
    await wait(85);
    await film.evaluate(video => {
      const opacity = Number(getComputedStyle(video).opacity);
      if (!video.paused || opacity <= 0 || opacity >= 1) throw Error('Expected a paused frame fading out');
    });
    await wait(345);
    if (!await film.evaluate(video => video.paused && getComputedStyle(video).opacity === '0'))
      throw Error('Expected the original still on exit');
  }
  const frames = await recording.stop();
  const filePrefix = guide ? 'guide-portraits-' : 'portraits-';
  console.log(await writeLoading([[{ filePrefix }, { frames }]], folder));
  if (guide) return;
  for (const face of await cards.locator('.painting').all()) await face.hover();
  await page.mouse.move(8, 280);
  await wait(400);
  if (await cards.locator('video').evaluateAll(all => all.some(v => !v.paused || v.classList.contains('playing'))))
    throw Error('A portrait kept playing after a quick pass');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
}

// Compare the actual first frame with the still at its CSS crop. Exclude the translucent edges and sky.
// The Mage and Ranger used to enter at 108% because the studio kept the rig's original scale.
async function checkFraming(face) {
  await face.hover();
  const film = face.locator('video');
  await film.evaluate(async video => {
    await video.play();
    video.pause();
    await new Promise(resolve => {
      video.addEventListener('seeked', resolve, { once: true });
      video.currentTime = 0;
    });
  });
  const errors = await face.evaluate(async el => {
    const still = el.querySelector('img'), clip = el.querySelector('video');
    await still.decode();
    const frame = el.getBoundingClientRect(), box = still.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 224;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const pixels = () => ctx.getImageData(120, 42, 80, 90).data;
    ctx.drawImage(clip, 0, 0, 320, 224);
    const first = pixels();
    return [1, .96, 1.04, 1.08].map(scale => {
      const width = box.width * 320 / frame.width * scale;
      const top = (box.top - frame.top) * 224 / frame.height;
      ctx.drawImage(still, 160 - width / 2, 130 + (top - 130) * scale, width, width);
      const other = pixels();
      let error = 0;
      for (let i = 0; i < first.length; i++) error += Math.abs(first[i] - other[i]);
      return Math.round(error / first.length * 100) / 100;
    });
  });
  console.log('Face differences at 100%, 96%, 104% and 108%:', errors);
  if (Math.min(...errors.slice(1)) <= errors[0]) throw Error('Hover changes portrait size');
}

// Exercise the same anchors as a visitor, then measure the whole entry and the parts needed to pick a skill.
async function checkEntries(links) {
  window.scrollTo(0, 0);
  const longer = [];
  for (const [href, label] of links) {
    if (!href.startsWith(location.origin + location.pathname + '#')) throw Error(href);
    if (location.href !== href) {
      const changed = new Promise(resolve => window.addEventListener('hashchange', resolve, { once: true }));
      location.href = href;
      await changed;
    }
    const page = document.querySelector('[data-hero]:not([hidden])');
    const card = page.querySelector('[data-skill]:not([hidden])');
    const link = page.querySelector('[data-pick][aria-current]');
    if (card.querySelector('h3').textContent !== label || link.href !== href ||
        !card.querySelector('p').textContent || document.documentElement.scrollWidth > innerWidth)
      throw Error('Broken skill in the guide: ' + label);
    if (innerWidth < 1100) continue;
    const bottom = selector => Math.ceil(page.querySelector(selector).getBoundingClientRect().bottom + scrollY);
    const stats = bottom('[data-skill]:not([hidden]) .figures');
    if (Math.max(stats, bottom('.hero-bio'), bottom('.skill-list')) > innerHeight)
      throw Error(`${label} stats or hero controls below the fold at ${innerWidth}: ${stats}`);
    if (document.documentElement.scrollHeight > innerHeight)
      longer.push(label + ' +' + (document.documentElement.scrollHeight - innerHeight));
    if (card.dataset.skill === 'arrowRain' && innerWidth >= 1440 && document.documentElement.scrollHeight > innerHeight)
      throw Error('Hailfletch should fit with both combos at ' + innerWidth);
  }
  return longer;
}

// The same puffs rise on both sides. Stir just one grid repeatedly. A static picture, or depositing
// extra smoke along the pointer path, cannot pass by changing more pixels.
async function checkFlow() {
  const { makeWake } = await import('../../../../src/landingWake.ts');
  const { seededRandom } = await import('../coop.mjs');
  const still = makeWake(960, 600, seededRandom(7)), stirred = makeWake(960, 600, seededRandom(7));
  let travel = 0;
  for (let frame = 0; frame < 180; frame++) {
    if (frame < 90) stirred.inject(180 + frame % 30 * 20, 300, 20, 0);
    still.step(1 / 30);
    stirred.step(1 / 30);
    for (let i = 0; i < stirred.particles.length; i += 4) {
      if (stirred.particles[i + 3] !== still.particles[i + 3]) throw Error('The mouse changed smoke emission');
      const right = stirred.cell * (stirred.particles[i] - still.particles[i]);
      travel = Math.max(travel, right);
    }
  }
  if (!Number.isFinite(travel) || travel < 30) throw Error('The smoke particles did not follow the mouse');
  console.log('Particle travel with three strokes vs idle:', Math.round(travel), 'px');
}

// Read the same density buffer the renderer lights. Check the visible smoke, including after the mouse rests.
function readSmoke(canvas) {
  const gl = canvas.getContext('webgl2');
  const { width, height } = canvas;
  const pixels = new Uint8Array(width * height * 4);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  if (gl.getError()) throw Error('The smoke renderer reported a WebGL error');
  let total = 0, change = 0, peak = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    total += pixels[i];
    peak = Math.max(peak, pixels[i]);
    if (canvas.previous) change += Math.abs(pixels[i] - canvas.previous[i]);
  }
  canvas.previous = pixels;
  return { mean: total / (width * height), peak, change: change / (width * height) };
}

// Check the actual stacking order across parent contexts. Enable hit testing only for this read.
function checkLayers(canvas, { art, controls }) {
  if (getComputedStyle(canvas).pointerEvents !== 'none') throw Error('Smoke takes clicks');
  const y = scrollY;
  canvas.style.pointerEvents = 'auto';
  for (const selector of [...art, ...controls]) {
    const el = document.querySelector(selector);
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const box = el.getBoundingClientRect();
    const pointer = el.style.pointerEvents;
    el.style.pointerEvents = 'auto';
    const stack = document.elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    el.style.pointerEvents = pointer;
    const above = stack.indexOf(el) < stack.indexOf(canvas);
    if (!stack.includes(canvas) || !stack.includes(el) || above !== controls.includes(selector))
      throw Error('Wrong side of the smoke: ' + selector);
  }
  canvas.style.pointerEvents = '';
  scrollTo({ top: y, behavior: 'instant' });
}

/** Follow an actual home skill, then check every destination against the class and skill shown. */
async function checkHeroes(page, url, folder, film) {
  await checkFlow();
  page.setDefaultTimeout(5000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/traces/online', route =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { online: 7 } }));
  await page.goto(url);
  const skills = await page.locator('[data-effect]').evaluateAll(all => all.map(a => [a.href, a.ariaLabel]));
  if (!skills.length || new Set(skills.map(([href]) => href)).size !== skills.length)
    throw Error('Expected distinct skill links');
  await page.evaluate(() => document.fonts.ready);
  const layer = page.locator('canvas.smoke');
  await layer.waitFor();
  await wait(350);
  const initial = await layer.evaluate(readSmoke);
  await page.mouse.move(84, 300);
  await page.mouse.move(1240, 360, { steps: 40 });
  await wait(180);
  const stirred = await layer.evaluate(readSmoke);
  await page.screenshot({ path: join(folder, 'smoke.png') });
  await wait(3050);
  const lifted = await layer.evaluate(readSmoke);
  await page.screenshot({ path: join(folder, 'smoke-lifted.png') });
  console.log('Smoke at rest, stirred and rising:', initial, stirred, lifted);
  if (initial.peak < 15 || stirred.change < .1 || lifted.change < .5 || lifted.mean > 50)
    throw Error('Smoke is missing, static or obscuring the page');
  await layer.evaluate(checkLayers, {
    art: ['.intro h1 img', '.company .portrait.warrior', '.classes .warrior .painting'],
    controls: ['header .socials a', '.intro .play', '#guide', '.free button', '.shots button',
      '.classes .warrior .skills', 'footer a'],
  });
  for (const face of await page.locator('.classes .painting').all()) await checkFraming(face);
  await page.locator('.warrior [data-effect]').first().click();
  await page.waitForURL(url + 'heroes#warrior/tempest');
  await page.locator('[data-skill="tempest"]:visible').waitFor();
  const guide = page.locator('[data-hero]:visible');
  await page.evaluate(() => document.fonts.ready);
  await layer.evaluate(checkLayers, {
    art: ['[data-hero="warrior"] .painting'],
    controls: ['[data-tab="warrior"]', '[data-hero="warrior"] .read-advice', '[data-pick="tempest"]',
      '[data-skill="tempest"] .steps a'],
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await guide.locator('.painting').hover();
  await page.mouse.move(4, 200);
  if (await page.locator('video').evaluateAll(all => all.length !== 3 || all.some(v => v.readyState || !v.paused)))
    throw Error('Expected three unloaded guide portraits with reduced motion');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const [width, height] of [[1440, 690], [960, 760], [801, 840], [390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height });
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      throw Error('Guide overflow at ' + width);
    const tabs = page.locator('[data-tab]');
    if (!await tabs.evaluateAll(links => links.every(link => {
      const count = document.querySelectorAll('[data-hero="' + link.dataset.tab + '"] [data-pick]').length;
      const box = link.getBoundingClientRect(), label = link.querySelector('.tab-label').getBoundingClientRect();
      const fits = link.scrollWidth <= link.clientWidth && label.top >= box.top && label.bottom <= box.bottom;
      return fits && link.querySelector('small').textContent === count + ' skills';
    }))) throw Error('Class selector clipped or skill count wrong at ' + width);
    if (width === 1440) await page.locator('header').screenshot({ path: join(folder, 'hero-tabs.png') });
    await page.screenshot({ path: join(folder, 'heroes-' + width + '.png'), fullPage: true });
    if (width === 390) {
      await guide.locator('summary').click();
      await guide.locator('details .advice li').last().waitFor();
      await guide.locator('summary').click();
    }
  }
  await page.setViewportSize({ width: 1440, height: 690 });
  if (film) {
    const clear = await page.evaluateHandle(recordCursor, true);
    await recordPortraits(page, folder, true);
    await clear.evaluate(stop => stop());
  }
  for (const hero of ['warrior', 'ranger', 'mage']) {
    await page.locator(`[data-tab="${hero}"]`).click();
    const face = page.locator(`[data-hero="${hero}"] .painting`);
    await face.waitFor();
    await page.screenshot({ path: join(folder, 'heroes-' + hero + '-desktop.png'), fullPage: true });
    const hash = page.url();
    const open = guide.locator('.read-advice');
    const panel = guide.locator('dialog');
    await open.click();
    await panel.locator('.advice li').last().waitFor();
    const fits = await panel.evaluate(el => {
      const notes = el.querySelector('.advice');
      const box = el.getBoundingClientRect();
      return box.width > innerWidth / 2 && box.top >= 0 && box.bottom <= innerHeight &&
        notes.scrollWidth <= notes.clientWidth && notes.scrollHeight <= notes.clientHeight;
    });
    if (!fits) throw Error('How to play does not fit on desktop: ' + hero);
    await page.screenshot({ path: join(folder, 'tips-' + hero + '.png') });
    if (hero === 'warrior') await page.keyboard.press('Escape');
    else await panel.locator('.close').click();
    await panel.waitFor({ state: 'hidden' });
    if (page.url() !== hash || !await open.evaluate(el => document.activeElement === el))
      throw Error('Closing How to play lost the skill or keyboard focus');
    await checkFraming(face);
  }
  await guide.locator('[data-pick="starfall"]').click();
  await page.reload();
  await guide.getByRole('heading', { name: 'Starfall' }).waitFor();
  await page.locator('[data-tab="ranger"]').click();
  await guide.locator('[data-pick="arrowRain"]').click();
  await guide.getByRole('heading', { name: 'Hailfletch' }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(folder, 'heroes-ranger.png'), fullPage: true });
  await guide.locator('.steps a').first().click();
  await page.goBack();
  await guide.getByRole('heading', { name: 'Hailfletch' }).waitFor();
  const sizes = [[320, 640], [390, 844], [960, 760], [1280, 650], [1440, 690], [1454, 697], [1818, 871]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const beyond = await page.evaluate(checkEntries, skills);
    if (width >= 1100) {
      const count = skills.length - beyond.length;
      console.log(`${width} × ${height}: ${count}/${skills.length} fit. Longer:`, beyond.join(', '));
    }
  }
  await page.locator('.home').click();
  await page.waitForURL(url + '#heroes');
  console.log(skills.length + ' skill links, hero tabs, reload, combos and return home passed');
}

// Count complete frames, including the bottom edge. Never let a desktop pass on the first row alone.
function visiblePictures() {
  const top = document.querySelector('header').getBoundingClientRect().bottom;
  for (const item of document.querySelectorAll('header a, header h1')) {
    const box = item.getBoundingClientRect();
    if (box.top < 0 || box.bottom > top) throw Error('Header overlaps pictures at ' + innerWidth);
  }
  return [...document.querySelectorAll('.shots button')].filter(button => {
    const box = button.getBoundingClientRect();
    return box.width >= 120 && box.height >= 65 && box.top >= top && box.bottom <= innerHeight
      && box.left >= 0 && box.right <= innerWidth;
  }).length;
}

/** Follow both links to Pictures, decode the actual images and exercise the shared viewer. */
async function checkPictures(page, url, folder, film) {
  page.setDefaultTimeout(6000);
  await page.route('**/traces/online', route =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { online: 7 } }));
  await page.goto(url);
  const address = url + 'pictures';
  if (await page.locator('#gameplay a').evaluate(a => a.href) !== address) throw Error('Gameplay link');
  await page.locator('nav a[href="./pictures"]').click();
  await page.waitForURL(address);
  await page.reload();
  if (page.url() !== address) throw Error('Reload changed the Pictures URL');
  await page.evaluate(() => document.fonts.ready);
  const thumbs = page.locator('.shots img');
  const originals = await thumbs.evaluateAll(async images => {
    for (const image of images) {
      image.loading = 'eager';
      await image.decode();
      if (!image.alt || !image.src.includes('-thumb-') || image.naturalWidth !== 448) throw Error(image.src);
    }
    if (performance.getEntriesByType('resource').some(r => r.name.endsWith('.jpg'))) throw Error('Early JPEG');
    return images.map(img => new URL(img.dataset.full, location.href).href);
  });
  if (new Set(originals).size !== originals.length) throw Error('Duplicate screenshots');
  for (const [width, height] of [[1440, 900], [1440, 690], [1920, 1080], [1366, 768], [1280, 720],
    [1280, 550], [1024, 768], [820, 1180], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    const count = await page.evaluate(visiblePictures);
    console.log(width + 'x' + height + ' shows ' + count + ' pictures');
    if ([1440, 1024, 390].includes(width))
      await page.screenshot({ path: join(folder, 'pictures-' + width + '-' + height + '.jpg'), quality: 94 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (count < (width >= 1024 ? 16 : 4) || overflow)
      throw Error('Gallery does not fit at ' + width);
  }
  await page.locator('.page-links a[href="./heroes"]').tap();
  await page.waitForURL(url + 'heroes');
  await page.locator('header a[href="./pictures"]').tap();
  await page.waitForURL(address);
  await thumbs.first().tap();
  const full = page.locator('#gallery[open] img[aria-hidden="false"]');
  for (const [i, original] of originals.entries()) {
    if (i) await page.keyboard.press('ArrowRight');
    const src = await full.evaluate(async img => {
      await img.decode();
      return img.naturalWidth === 1600 && img.naturalHeight === 900 && img.src;
    });
    if (src !== original) throw Error('Missing full picture ' + original);
  }
  await page.keyboard.press('Escape');
  await page.locator('.shots button:last-child:focus').waitFor();
  if (film) await filmPictures(page, folder);
  await page.locator('header .home').click();
  await page.waitForURL(url);
  console.log(originals.length + ' distinct full-size screenshots and both routes passed');
}

/** Open a shot, step to its neighbour and return to the grid at normal speed. */
async function filmPictures(page, folder) {
  const { startFilm } = await import('../../../stalls/film.mjs');
  const { writeLoading } = await import('../loadingFilm.mjs');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const recording = await startFilm(page, { full: true });
  await wait(500);
  await page.click('.shots button:nth-child(4)');
  await wait(1100);
  await page.keyboard.press('ArrowRight');
  await wait(1200);
  await page.keyboard.press('Escape');
  await page.locator('#gallery[open]').waitFor({ state: 'hidden' });
  await wait(550);
  const frames = await recording.stop();
  console.log(await writeLoading([[{ filePrefix: 'pictures-' }, { frames }]], folder));
}

async function checkTouch(page) {
  const cdp = await page.context().newCDPSession(page);
  const swipe = async (target, distance) => {
    const { x, y, width, height } = await target.boundingBox();
    for (let i = 0; i <= 12; i++) {
      const point = { x: x + width / 2 + distance * (i / 12 - .5), y: y + height / 2 };
      await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [point] });
      await wait(15);
    }
    await wait(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const row = page.locator('.warrior .skills');
  const strip = row.locator('.skill-strip');
  const names = await row.locator('[data-effect]').evaluateAll(all => all.map(el => el.ariaLabel));
  const chosen = () => row.locator('[data-active="true"]').getAttribute('aria-label');
  await row.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await swipe(strip, -180);
  await wait(500);
  if (names.indexOf(await chosen()) < 3) throw Error('Swiping left did not reveal new Warrior skills');
  await swipe(strip, 180);
  await wait(500);
  if (await chosen() !== names[0]) throw Error('Right swipe did not return to the first Warrior skill');
  if (await page.locator('.classes video').evaluateAll(all => all.some(video => !video.paused || video.readyState)))
    throw Error('Touching the skills loaded a hover film');
  await row.locator('[data-effect]').nth(1).tap();
  await page.getByRole('heading', { name: names[1], exact: true }).waitFor();
  await page.goBack();
  await page.locator('.warrior .skills').waitFor();
  await page
    .locator('.shots button')
    .first()
    .evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.tap('.shots button');
  await wait(380);
  const gallery = page.locator('#gallery');
  await swipe(gallery, -240);
  await page.locator('#gallery img[aria-hidden="false"][alt*="party"]').waitFor();
  await wait(380);
  await swipe(gallery, 240);
  await page.locator('#gallery .previous:disabled').waitFor({ state: 'attached' });
  await page.tap('#gallery .close');
  await page.locator('#gallery[open]').waitFor({ state: 'hidden' });
  await cdp.detach();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  console.log('Touch swipes in both directions and skill tap passed');
}

// The screencast omits the OS pointer, so put its actual art at the same hotspot in the film.
function recordCursor(keepOnClick) {
  const events = new AbortController();
  const arrow = document.createElement('div');
  arrow.style.cssText = 'position:fixed;z-index:8;width:32px;height:32px;pointer-events:none';
  document.body.append(arrow);
  document.addEventListener('pointermove', event => {
    const cursor = getComputedStyle(event.target).cursor.match(/^(url\(.*\)) (\d+) (\d+),/);
    arrow.hidden = !cursor;
    if (!cursor) return;
    arrow.style.left = event.clientX - Number(cursor[2]) + 'px';
    arrow.style.top = event.clientY - Number(cursor[3]) + 'px';
    arrow.style.backgroundImage = cursor[1];
  }, { signal: events.signal });
  const stop = () => {
    events.abort();
    arrow.remove();
  };
  if (!keepOnClick) document.addEventListener('click', stop, { once: true });
  return stop;
}

async function filmVisit(page, url, folder, phone, launchOnly = false) {
  const { startFilm } = await import('../../../stalls/film.mjs');
  const { writeLoading } = await import('../loadingFilm.mjs');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  await page.addInitScript(checkWorkers => {
    if (checkWorkers) {
      window.Worker = new Proxy(Worker, {
        construct(target, args) {
          if (/\/(pbr|hands|stump|fireBake)\.worker-/.test(String(args[0]))) window.firstJob ??= performance.now();
          return Reflect.construct(target, args);
        },
      });
    }
    window.addEventListener('pagereveal', event => {
      event.viewTransition?.finished.then(() => { window.zoomEnd = performance.now(); });
      event.viewTransition?.ready.then(() => {
        const animations = document.getAnimations();
        const names = animations.map(a => a.animationName);
        window.held = animations.some(a => a.animationName === 'ld-arrive' && a.playState === 'paused');
        window.launch = names.filter(name => name?.includes('launch-crest') || name === 'ld-arrive');
      }, error => { window.launch = [error.message]; });
    });
  }, launchOnly);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  if (phone) await checkTouch(page);
  if (await page.evaluate(() => performance.getEntriesByType('resource').some(entry => entry.name.endsWith('.mp4'))))
    throw Error('Downloaded a portrait before the first hover');
  if (!phone && !launchOnly) await recordGallery(page, folder);
  await page.evaluate(recordCursor, false);
  if (!phone && !launchOnly) await recordPortraits(page, folder);
  const recording = launchOnly ? null : await startFilm(page, { full: true });
  if (!phone && !launchOnly) {
    await page.mouse.move(300, 120);
    for (const link of await page.locator('header .socials a').all()) {
      const box = await link.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 20 });
      await wait(450);
    }
    await page.mouse.move(300, 120, { steps: 20 });
  }
  const start = Date.now();
  while (!phone && !launchOnly && Date.now() - start < 4000) {
    const t = (Date.now() - start) * Math.PI / 2000;
    await page.mouse.move(770 + 500 * Math.sin(t), 380 + 173 * Math.cos(t * 2));
    await wait(16);
  }
  if (!phone) await page.hover('.intro .play');
  await wait(!phone && !launchOnly ? 3400 : 500);
  if (
    !phone &&
    !launchOnly &&
    (await page.locator('.magic, .wake').count() || await page.locator('canvas.smoke').count() !== 1 ||
      !(await page.locator('.company').evaluate(el => el.style.getPropertyValue('--dx'))))
  ) {
    throw Error('Expected background smoke and banner parallax without a mouse trail');
  }
  // Films end on the real inline scene. The focused launch check also starts the game.
  if (!launchOnly)
    await page.route('**/assets/*.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  if (launchOnly)
    await page.route('**/loading-shield.webp', async route => {
      await wait(550);
      await route.continue();
    });
  if (phone) await page.tap('.intro .play');
  else await page.click('.intro .play', { noWaitAfter: true });
  await page.waitForURL(url + 'play');
  await page.locator('#loading.painted').waitFor();
  await page.waitForFunction(() => window.launch, null, { polling: 100, timeout: 3500 });
  if (launchOnly) {
    await page.waitForFunction(() => window.zoomEnd && window.firstJob, null, { polling: 60, timeout: 6500 });
    const gap = await page.evaluate(() => Math.round(window.firstJob - window.zoomEnd));
    console.log('First game worker relative to zoom end:', gap, 'ms');
    if (gap < 0) throw Error('Game startup competed with the Play zoom');
  } else await wait(1200);
  const frames = await recording?.stop();
  if (frames && frames.length < 15) throw Error('Too few frames for a real-time film');
  const launch = await page.evaluate(() => window.launch);
  console.log('Live game transition', launch);
  if (launchOnly && !await page.evaluate(() => window.held)) throw Error('Zoom started before delayed art arrived');
  if (await page.evaluate(() => document.documentElement.matches(':active-view-transition, .preparing-scene'))) {
    throw Error('Navigation still held after the scene was painted');
  }
  if (!launch.includes('ld-arrive') || !launch.some(name => name.includes('launch-crest'))) {
    throw Error('Did not animate the crest across navigation');
  }
  if (!launchOnly)
    console.log(await writeLoading([[{ filePrefix: phone ? 'phone-' : 'landing-' }, { frames }]], folder));
}

async function checkZoom(browser, url, folder) {
  // A window resized by browser zoom, including the combination of 125% OS scaling and 175% zoom.
  for (const [width, height, deviceScaleFactor] of [[960, 600, 1.5], [823, 514, 1.75], [849, 548, 2.1875],
    [1097, 548, 1.75], [1280, 620, 2], [844, 390, 2], [1440, 720, 1.25]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor, reducedMotion: 'reduce' });
    try {
      await page.route('**/traces/online', route =>
        route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { online: 7 } })
      );
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const gap = await page.evaluate(() => {
        document.querySelector('#online small').textContent = 'This preview';
        return innerHeight - document.querySelector('.free').getBoundingClientRect().bottom;
      });
      console.log(`Room beneath labels at ${width}×${height} @${deviceScaleFactor}: ${gap.toFixed(1)} px`);
      if (deviceScaleFactor === 2.1875) await page.screenshot({ path: join(folder, 'zoom-175.jpg'), quality: 92 });
      if (gap < 14) throw Error('Intro labels too close to the lower edge');
    } finally { await page.close(); }
  }
}

// Check the browser's actual CSS positions against the decoded sheet, before warming any
// thumbnails. A row of empty buttons with the right labels used to pass the selector tests.
async function checkSkills(page) {
  const count = await page.evaluate(async () => {
    const buttons = [...document.querySelectorAll('[data-effect] span')];
    const sheet = new Image();
    sheet.src = getComputedStyle(buttons[0]).backgroundImage.slice(5, -2);
    if (!/\/assets\/skills-[\w-]+\.webp$/.test(sheet.src)) throw Error('Missing hashed skill sheet');
    await sheet.decode().catch(() => { throw Error('Cannot decode ' + sheet.src); });
    const cells = new Set();
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    for (const icon of buttons) {
      const style = getComputedStyle(icon);
      const [cols, rows] = style.backgroundSize.split(' ').map(parseFloat);
      const w = sheet.width * 100 / cols;
      const h = sheet.height * 100 / rows;
      const x = Math.round(parseFloat(style.backgroundPositionX) * (sheet.width - w) / 100);
      const y = Math.round(parseFloat(style.backgroundPositionY) * (sheet.height - h) / 100);
      const cell = [x, y].join(',');
      if (cells.has(cell) || !style.backgroundImage.includes(sheet.src)) throw Error('Incorrect skill sheet position');
      cells.add(cell);
      ctx.clearRect(0, 0, 32, 32);
      ctx.drawImage(sheet, x, y, w, h, 0, 0, 32, 32);
      const pixels = ctx.getImageData(0, 0, 32, 32).data;
      if (!pixels.some((v, i) => i % 4 !== 3 && v > 90)) throw Error('Blank icon for ' + icon.parentElement.ariaLabel);
    }
    return cells.size;
  });
  console.log(count + ' distinct skill icons from a single sheet');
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
    if (/\.wasm|\/play-.*\.js|\/traces\/beat|\/brand\/sword\.png/.test(request.url())) failures.push(request.url());
  });
  page.setDefaultTimeout(15000);
  await page.goto(url);
  await page.getByText('7 online').waitFor();
  await checkSkills(page);
  count = 8;
  await page.evaluate(() => {
    const game = new BroadcastChannel('last-stand-online');
    game.postMessage('refresh');
    game.close();
  });
  await page.getByText('8 online').waitFor({ timeout: 3000 });
  count = 7;
  await page.reload();
  await page.getByText('7 online').waitFor();
  await page.evaluate(async () => {
    for (const layer of ['.company .sky', '.company .portrait', '.brand']) {
      const image = new Image();
      image.src = getComputedStyle(document.querySelector(layer)).backgroundImage.slice(5, -2);
      await image.decode();
      if (layer === '.brand' && (image.naturalWidth !== 180 || image.naturalHeight !== 180)) {
        throw Error('Expected the square sword emblem in the header');
      }
    }
  });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const hand = getComputedStyle(document.querySelector('header .socials a')).cursor;
    const image = new Image();
    image.src = hand.match(/^url\("(.*)"\)/)?.[1] ?? '';
    await image.decode();
    if (image.naturalWidth !== 32 || image.naturalHeight !== 32) throw Error('Missing pointing hand');
    const cards = document.querySelectorAll('.classes .painting img');
    if (new Set(Array.from(cards, card => card.src)).size !== 3) throw Error('Expected three hero portraits');
  });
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
      const logo = bar.querySelector('.brand').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && bar.scrollWidth <= bar.clientWidth + 12
        && logo.width >= 42 && Math.abs(logo.width - logo.height) < 1 && logo.height <= bar.clientHeight
        && play.width > 100 && play.left >= 0 && play.right <= innerWidth;
    });
    if (!fits) failures.push(`overflow at ${width}x${height}`);
    if (!await page.evaluate(headerLinksFit)) failures.push(`header links at ${width}x${height}`);
    if ([1440, 820, 390].includes(width)) {
      console.log(`Picturing the home page at ${width}x${height}`);
      await page.locator('header').screenshot({ path: join(folder, `header-${width}.png`) });
      await page.screenshot({ fullPage: true, path: join(folder, `${width}.jpg`), quality: 92 });
    }
  }
  await cover(page, folder);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.click('#menu');
  await page.click('nav a[href="#gameplay"]');
  await page.locator('nav a[href="#gameplay"][aria-current="location"]').waitFor({ state: 'attached' });
  await page.click('.shots button');
  await page.keyboard.press('ArrowRight');
  await page.locator('#gallery[open] img[aria-hidden="false"][alt*="party"]').waitFor();
  await page.click('#gallery .next');
  await page.locator('#gallery[open] img[aria-hidden="false"][alt*="fountain"]').waitFor();
  await page.keyboard.press('Escape');
  await page.hover('.mage [aria-label="Starfall"]');
  await page.locator('.mage .effect').getByText('Starfall').waitFor();
  for (const hero of ['mage', 'warrior', 'ranger']) {
    const row = page.locator('.' + hero + ' .skills');
    const labels = await row.locator('[data-effect]').evaluateAll(all => all.map(el => el.ariaLabel));
    const seen = new Set();
    for (let i = 0; i < Math.ceil(labels.length / 3); i++) {
      if (i) await row.locator('.forward').click();
      const names = await row.locator('[data-effect]:not([inert])').evaluateAll(all => all.map(el => el.ariaLabel));
      if (names.length !== 3) failures.push(`${hero} shows ${names.length} skills`);
      names.forEach(name => seen.add(name));
    }
    if (seen.size !== labels.length || seen.size <= 3) failures.push('missing skills for ' + hero);
    await row.locator('.back').click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Home');
    await row.locator('[data-active="true"][aria-label="' + labels[0] + '"]').waitFor();
  }
  await page.mouse.move(0, 0);
  await page.focus('[aria-describedby="install"]');
  await page.keyboard.press('Tab');
  await page.locator('#account').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#account').waitFor({ state: 'hidden' });
  if (await page.locator('.smoke, .magic, .wake').count()) failures.push('mouse effects with reduced motion');
  await page.click('#guide');
  await page.locator('#instructions[open] a.play').waitFor();
  await page.click('#instructions .close');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.classes').screenshot({ path: join(folder, 'classes.png') });
  await page.hover('.warrior .painting');
  const films = page.locator('.classes video');
  if (await films.evaluateAll(all => all.length !== 3 || all.some(v => !v.paused || v.readyState)))
    failures.push('Expected three unloaded portraits with reduced motion');
  await page.locator('#news li:has(use[href="#castle"])').screenshot({ path: join(folder, 'castle.png') });
  await page.locator('#news li:has(use[href="#party"])').screenshot({ path: join(folder, 'village.png') });
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.shots button').first().click();
  const full = page.locator('#gallery img[aria-hidden="false"]');
  await full.evaluate(img => img.decode());
  if (!await full.evaluate(img => img.naturalWidth === 1600)) failures.push('full image missing');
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
  await checkZoom(page.context().browser(), url, folder);
  if (film) await launches(page.context().browser(), url, false);
  await page.goto(url);
  await offlineRoutes(page, url);
  for (const failure of failures) console.error(failure);
  if (failures.length) return 1;
  console.log(`Home fits ${SIZES.length} sizes. Count, gallery, guide, play and old links passed. Pictures: ${folder}`);
  return 0;
}

async function launches(browser, url, launchOnly) {
  for (const phone of [true, false]) {
    const tab = await browser.newPage({ hasTouch: phone, isMobile: phone });
    tab.setDefaultTimeout(12000);
    await tab.route('**/traces/online', route =>
      route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { online: 7 } })
    );
    await filmVisit(tab, url, join(OUT, 'landing'), phone, launchOnly);
    await tab.close();
  }
}

// Only the three fonts preloaded in the head should be requested on arrival.
async function fontVisit(browser, url, label) {
  const folder = join(OUT, 'landing');
  mkdirSync(folder, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const requests = [];
  await page.route(/^https?:\/\/(?:fonts\.(googleapis|gstatic)\.com\/|.*\.woff2(?:\?|$))/, route => {
    const address = route.request().url();
    requests.push(address);
    return address.startsWith(url) ? route.continue() : route.abort();
  });
  await page.route('**/traces/online', route =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { online: 7 } })
  );
  await page.goto(url);
  await page.getByText('7 online').waitFor();
  await checkFonts(page, label);
  const preloads = await page.locator('link[rel=preload][as=font]').evaluateAll(links => links.map(link => link.href));
  if (label === 'local' && (requests.length !== 3 || new Set(preloads).size !== 3
      || preloads.some(href => !href.startsWith(url) || !requests.includes(href)))) {
    throw Error('Unexpected font requests: ' + requests.join(', '));
  }
  await page.screenshot({ path: join(folder, 'fonts-' + label + '.jpg'), quality: 93 });
  await page.close();
}

// Ask Chrome which faces it drew. CSS can name a family while the page renders a fallback.
async function checkFonts(page, label) {
  await page.evaluate(() => document.fonts.ready);
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const checks = [
    ['.genre', 'Cinzel-Bold'],
    ['.pitch', 'AlegreyaSans-Regular'],
    ['#online strong', 'AlegreyaSans-Medium'],
  ];
  for (const [selector, face] of checks) {
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
    console.log(label, selector, fonts.map(f => f.postScriptName).join(', '));
    if (label !== 'previous' && !fonts.some(f => f.isCustomFont && f.postScriptName === face)) {
      throw Error('Missing ' + face + ' for ' + selector + ' (' + label + ')');
    }
  }
  await session.detach();
}

/** Runs against npm run build's output, using the PWA command's browser and host. */
export default {
  summary: 'the built landing page, its player count, controls, links and phone to desktop layouts',
  help: 'after npm run build, check the landing page and save pictures in out/landing',
  options: {
    canary: { kind: 'switch', help: 'break the main play link and require the check to catch it' },
    film: { kind: 'switch', help: 'record pointer movement and the transition to the game loader at normal speed' },
    heroes: { kind: 'switch', help: 'follow the skill links and picture the guide and smoke' },
    pictures: { kind: 'switch', help: 'check the screenshot grid, both links and every full-size picture' },
    fonts: {
      kind: 'switch',
      help: 'check the opening screen with font downloads blocked, comparing lab pwa’s previous build if present',
    },
    launch: { kind: 'switch', help: 'only check the shared crest animation into the game loader' },
  },
  async run(options) {
    const { launchBrowser } = await import('../browser.mjs');
    const { StaticHost } = await import('../staticHost.mjs');
    const host = new StaticHost('/last-stand/');
    host.serve(join(REPO, 'dist'));
    // After a film on Windows, Edge exited but Playwright stalled removing its temporary profile.
    // Keep the browser profile as the lab's sessions do. Each visit still gets a fresh context.
    const profile = (options.film || options.heroes || options.pictures) && process.platform === 'win32'
      ? join(OUT, 'profiles', 'landing-film') : null;
    const browser = await launchBrowser({ nativeNavigation: true, profile });
    try {
      const url = await host.start();
      if (options.pictures) {
        const folder = join(OUT, 'landing');
        mkdirSync(folder, { recursive: true });
        const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' });
        await checkPictures(page, url, folder, options.film);
        return 0;
      }
      if (options.heroes) {
        const folder = join(OUT, 'landing');
        mkdirSync(folder, { recursive: true });
        await checkHeroes(await browser.newPage({ reducedMotion: 'no-preference' }), url, folder, options.film);
        return 0;
      }
      if (options.fonts) {
        await fontVisit(browser, url, 'local');
        const previous = join(OUT, 'pwa', 'from');
        if (existsSync(join(previous, 'index.html'))) {
          host.serve(previous);
          await fontVisit(browser, url, 'previous');
        }
        return 0;
      }
      if (options.launch) {
        await launches(browser, url, true);
        return 0;
      }
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      try {
        return await checkHome(await context.newPage(), url, options);
      } finally {
        await context.close();
      }
    } finally {
      await browser.close();
      await host.close();
    }
  },
};
