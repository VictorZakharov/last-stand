// A private party on an actual deployed preview, separate storage and live relay links for every seat.
// Record the two Sun clients' compositor frames, including wall-clock gaps. Never inject a deal or a clock.
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launchBrowser, lowerProcesses, noCapture, useLocalTemp } from './browser.mjs';
import { OUT } from './paths.mjs';

const preview = 'https://pr-1468.ls.wellscoped.dev/?at=wordwatch-lab';
const out = join(OUT, 'wordwatchpreview');
const tags = ['Linden', 'Elowen', 'Hawthorn', 'Rowan', 'River', 'Maple', 'Alder', 'Robin'];
const views = ['reader', 'keeper', 'eight-live', 'mixed-table', 'rounds-reader', 'rounds-keeper'];

// Listen only to this temporary profile's game mix. The lab keeps Chrome muted.
function listen() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] === this.context.destination && this.context instanceof AudioContext) {
      window.watchMix = this;
      AudioNode.prototype.connect = connect;
    }
    return connect.apply(this, args);
  };
}

async function record(page, i) {
  await page.evaluate(async () => {
    const source = window.watchMix;
    if (!source) throw Error('Game audio did not start');
    const ctx = source.context;
    if (ctx.state === 'suspended') await ctx.resume();
    const tap = ctx.createMediaStreamDestination();
    source.connect(tap);
    const capture = new MediaRecorder(tap.stream, { mimeType: 'audio/webm;codecs=opus' });
    const chunks = [];
    capture.ondataavailable = e => chunks.push(e.data);
    window.stopSound = () => new Promise(resolve => {
      capture.onstop = () => {
        source.disconnect(tap);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks));
      };
      capture.stop();
    });
    capture.start();
  });
  const client = await page.context().newCDPSession(page), frames = [];
  client.on('Page.screencastFrame', ({ sessionId, data, metadata }) => {
    void client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    frames.push({ t: metadata.timestamp * 1000, data: Buffer.from(data, 'base64') });
  });
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  return async () => {
    await client.send('Page.stopScreencast');
    await client.detach();
    const audio = Buffer.from(await page.evaluate(() => window.stopSound()), 'base64');
    assert.ok(audio.length > 10000, 'Missing game mix');
    writeFileSync(join(out, views[i] + '.webm'), audio);
    assert.ok(frames.length >= 15, 'Missing live frames');
    return frames;
  };
}

async function encode(frames, first, end, name) {
  const file = join(out, name + '.mp4');
  const video = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '24',
      '-vcodec',
      'mjpeg',
      '-i',
      '-',
      '-i',
      join(out, name + '.webm'),
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      ...(name === 'mixed-table'
        ? [
            '-vf',
            "pad=iw:ih+40:0:0:color=0x111827,drawtext=font=Arial:text='WORDWATCH     /     LIVE PREVIEW     +   " +
            "  LOCAL RELAY                         2 GAME CLIENTS     +     6 SIMULATED " +
            "GUESTS':fontcolor=0xffdf9e:fontsize=15:x=(w-tw)/2:y=h-26",
          ]
        : []),
      '-c:v',
      'libx264',
      '-threads',
      '3',
      '-crf',
      '19',
      '-maxrate',
      '2300k',
      '-bufsize',
      '3500k',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      file,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true }
  );
  const ended = once(video, 'exit');
  let i = 0;
  for (let t = first; t < end; t += 1000 / 24) {
    while (i + 1 < frames.length && frames[i + 1].t <= t) i++;
    if (!video.stdin.write(frames[i].data)) await once(video.stdin, 'drain');
  }
  video.stdin.end();
  assert.equal((await ended)[0], 0);
  console.log(file, frames.length, 'compositor frames', Math.round(end - first), 'ms');
}

const click = (page, name, index = 0) => page.evaluate(([name, i]) => {
  const b = document.querySelectorAll('#wordwatch .ww-' + name)[i];
  if (!b || b.disabled || b.closest('.hidden')) throw Error('Not available: ' + name + ' ' + i);
  b.click();
}, [name, index]);

const state = page =>
  page.evaluate(() => {
    const el = s => document.querySelector('#wordwatch .ww-' + s);
    const playing = document.getElementById('wordwatch');
    const cards = [...document.querySelectorAll('#wordwatch .ww-card')];
    const game = window.__pr1468?.state();
    if (game) delete game.code;
    return {
      ...game,
      open: !!playing && !playing.classList.contains('hidden'),
      score: el('score')?.textContent,
      turn: el('turn')?.textContent,
      drinks: el('drinks')?.textContent,
      roles: el('roles')?.textContent,
      canDeal: el('go')?.textContent === 'Deal' && !el('go').classList.contains('hidden'),
      cards: cards.map(c => c.ariaLabel || ''),
      active: cards.filter(c => !c.disabled).length,
    };
  });

async function wait(pages, check, name, ms = 10000) {
  const limit = Date.now() + ms;
  let ready = 0;
  do {
    const all = await Promise.all(pages.map(state));
    const count = all.filter(s => s.ready).length;
    if (name === 'Preview open' && count > ready) {
      ready = count;
      console.log('Ready', ready, 'of', pages.length);
    }
    if (check(all)) {
      console.log(name, 'OK');
      return all;
    }
    await pause(200);
  } while (Date.now() < limit);
  throw Error('Timed out at ' + name);
}

// Two real players render the scene. Six additional relay clients send normal
// guest messages and report seated poses, without booting six more GPU engines.
// Each connection measures its own deal. Never put a keeper's data on a reader.
function joinStools({ url, names, roles, spots, directed = false }) {
  const room = new URL(url);
  if (room.hostname !== '127.0.0.1' || room.protocol !== 'ws:') throw Error('Local relay required');
  if (spots && new Set(spots.map(s => s.x.toFixed(1) + '/' + s.z.toFixed(1))).size !== 8)
    throw Error('Duplicate stool');
  window.stools ??= [];
  names.forEach((tag, i) => {
    const id = crypto.randomUUID().replaceAll('-', '').slice(0, 12);
    room.search = '?id=' + id;
    const ws = new WebSocket(room);
    const send = (ch, d, to) => ws.send(JSON.stringify({ ch, d, to }));
    const guest = { tag, role: roles[i], key: -1 };
    window.stools.push(guest);
    let hello, host, sitting = false, spot, game, dealer;
    if (directed) {
      window.direct ??= {};
      window.direct[tag] = (order, move) => {
        if (order === 'sit') guest.called = true;
        else if (order === 'role') send('ctl', { t: 'watchPlay', kind: 'claim', role: guest.role, round: '' }, host);
        else send('ctl', { t: 'watchPlay', kind: 'move', round: game.round, revision: game.revision, move }, dealer);
      };
    }
    ws.onmessage = event => {
      const { ch, d, from } = JSON.parse(event.data);
      if (ch === 'hello' && !d.host && !hello) {
        hello = { ...d, host: false, tag, slot: -1, col: '' };
        send('hello', hello);
      }
      if (ch === 'ctl' && d.t === 'welcome') {
        host = from;
        send('hello', { ...hello, slot: d.slot, col: d.col });
      }
      if (spots && ch === 'pl' && from === host && d.rm && d.sw === 1 && (!directed || guest.called)) {
        send('pl', { ...d, ...spot });
        if (!sitting) {
          send('ctl', { t: 'watchPlay', kind: 'sit', round: '' }, host);
          sitting = true;
        }
      }
      if (ch === 'ctl' && d.t === 'watchSeats' && d.seats) {
        const seat = d.seats.find(s => s.id === id);
        if (!seat) return;
        guest.chair = seat.chair;
        spot = spots[seat.chair];
        if (!directed && d.seats.length === 8 && !guest.claimed) {
          guest.claimed = true;
          send('ctl', { t: 'watchPlay', kind: 'claim', role: guest.role, round: '' }, host);
        }
      }
      if (ch === 'ctl' && d.t === 'watchBoard' && d.game.cards.length === 25) {
        game = d.game;
        dealer = from;
        guest.key = d.game.cards.filter(c => 'seal' in c).length;
      }
    };
  });
}

async function fullTable(reader, keeper, socketUrl) {
  const pages = [reader, keeper];
  await wait(pages, list => list.every(s => s.peers === 1), 'Initial party');
  await Promise.all(pages.map(p => p.evaluate(() => window.__pr1468.enter())));
  await wait(pages, list => list.every(s => s.here === 1), 'Initial party at table', 24000);
  for (const p of pages) await p.evaluate(() => window.__pr1468.sit());
  await wait(
    pages,
    list => list.every(s => s.seated && s.guided && s.score.includes('2 / 4')),
    'First two seated',
    16000
  );
  // Keep socket clients on a separate blank page at the local origin.
  const guests = await reader.context().newPage();
  const spots = await reader.evaluate(() => window.__pr1468.spots());
  await guests.route('**/wordwatch-guests', route =>
    route.fulfill({ contentType: 'text/html', body: '<title>Wordwatch guests</title>' })
  );
  await guests.goto(new URL('/wordwatch-guests', reader.url()).href);
  await guests.evaluate(joinStools, { url: socketUrl, spots, names: tags.slice(2, 4), roles: [2, 3] });
  await wait(pages, list => list.every(s => s.score.includes('4 / 4')), 'Four stools');
  await click(reader, 'look');
  await pause(1800);
  await reader.screenshot({ path: join(out, 'four-room.png') });
  await click(reader, 'resume');
  await click(reader, 'limit', 4);
  await wait(pages, list => list.every(s => s.score.includes('4 / 8')), 'Host opens extra seats');
  await guests.evaluate(joinStools, { url: socketUrl, spots, names: tags.slice(4), roles: [1, 0, 2, 3] });
  await wait(
    pages,
    list => list.every(s => s.peers === 7 && s.here === 7 && s.score.includes('8 / 8')),
    'Eight seated',
    18000
  );
  await click(reader, 'role', 1);
  await click(keeper, 'role', 0);
  await wait([reader], ([s]) => s.canDeal, 'Two per role');
  await pause(850);
  await reader.screenshot({ path: join(out, 'eight-roles.png') });
  await click(reader, 'go');
  const deals = await wait(
    pages,
    list => list.every(s => s.cards.length === 25 && s.cards.every(Boolean)),
    'Rendered deals'
  );
  assert.deepEqual(
    deals.map(s => s.cards.filter(c => c.includes(',')).length),
    [0, 25]
  );
  await guests.waitForFunction(() => window.stools.every(g => g.key >= 0), null, { timeout: 8000 });
  const seats = await guests.evaluate(() => window.stools);
  assert.deepEqual(seats.map(s => s.chair).sort(), [2, 3, 4, 5, 6, 7]);
  assert.deepEqual(seats.map(s => s.key), [25, 0, 0, 25, 25, 0]);
  console.log('Eight private deals OK');
  await pause(2650);
  await reader.screenshot({ path: join(out, 'eight-board.png') });
  await keeper.setViewportSize({ width: 1152, height: 720 });
  await pause(1000);
  await keeper.screenshot({ path: join(out, 'eight-keeper.png') });
  await keeper.setViewportSize({ width: 640, height: 360 });
  await pause(1000);
  await keeper.screenshot({ path: join(out, 'eight-keeper-phone.png') });
  await click(reader, 'look');
  await pause(1350);
  await reader.screenshot({ path: join(out, 'eight-room.png') });
  await reader.mouse.move(576, 360);
  await reader.mouse.down();
  await reader.mouse.move(576, 462, { steps: 4 });
  await reader.mouse.up();
  await pause(700);
  await reader.screenshot({ path: join(out, 'eight-overhead.png') });
}

// Stage both portals against the same private relay. Three full clients play the
// fights. Five extra connections stay in the village to exercise the full picker.
async function battles(pages, socketUrl, errors) {
  const [host, guest, third] = pages;
  const shot = async (p, name) => {
    await pause(1600);
    await p.screenshot({ path: join(out, name + '.png') });
  };
  const button = (p, selector) => p.evaluate(s => {
    const b = document.querySelector(s);
    if (!b || b.disabled || b.closest('.hidden')) throw Error('Unavailable ' + s);
    b.click();
  }, selector);
  const picker = async (p, biome) => {
    await p.evaluate(b => window.__pr1468.portal(b), biome);
    await pause(450);
    await button(p, '#btn-start');
    await p.waitForFunction(() => !document.querySelector('#expedition').classList.contains('hidden'), null, {
      timeout: 18000,
    });
  };
  await wait(pages, list => list.every(s => s.peers === 2), 'Three in the village');
  const guests = await host.context().newPage();
  await guests.route('**/wordwatch-guests', route =>
    route.fulfill({ contentType: 'text/html', body: '<title>Village guests</title>' })
  );
  await guests.goto(new URL('/wordwatch-guests', host.url()).href);
  await guests.evaluate(joinStools, { url: socketUrl, names: tags.slice(3), roles: [], spots: null });
  await wait(pages, list => list.every(s => s.peers === 7), 'Eight village connections', 14000);
  await host.evaluate(() => window.__pr1468.camp(true));
  await pause(1450);
  await shot(host, 'village-eight');
  await host.evaluate(() => window.__pr1468.camp(false));
  await picker(host, 'forest');
  await shot(host, 'party-solo');
  await button(host, '.trail-all');
  await shot(host, 'party-four');
  assert.equal(await host.locator('.chosen.trail-member').count(), 4);
  await button(host, '.trail-solo');
  await pause(400);
  const point = s => host.evaluate(selector => window.__pr1468.point(selector), s);
  const a = await point('.remaining .trail-member'), b = await point('.departing .empty');
  await host.mouse.move(...a);
  await host.mouse.down();
  await host.mouse.move(...b, { steps: 10 });
  await shot(host, 'party-drag');
  await host.mouse.up();
  await shot(host, 'party-two');
  assert.equal(await host.locator('.chosen.trail-member').count(), 2, 'drag added a hero');
  await button(host, '.trail-go');
  await wait(
    pages,
    ([a, b, c]) => a.mode === 'run' && b.mode === 'run' && c.mode === 'menu',
    'Two left for the forest',
    18000
  );
  await picker(third, 'crypt');
  await shot(third, 'party-busy');
  assert.equal(await third.locator('.busy.trail-member:disabled').count(), 2);
  await button(third, '.trail-go');
  const fighting = await wait(pages, list => list.every(s => s.mode === 'run'), 'Independent Crypt departure', 18000);
  assert.deepEqual(fighting.map(s => s.biome), ['forest','forest','crypt']);
  assert.deepEqual(fighting.map(s => s.slots), [[0,1],[0,1],[0]]);
  await pause(4200);
  await Promise.all([shot(host, 'forest-party'), shot(third, 'crypt-solo')]);
  await third.evaluate(() => window.__pr1468.back());
  await wait(
    pages,
    ([a, b, c]) => a.mode === 'run' && b.mode === 'run' && c.mode === 'menu' && c.slots.length === 8,
    'Solo return'
  );
  await Promise.all([host, guest].map(p => p.evaluate(() => window.__pr1468.back())));
  await wait(
    pages,
    list => list.every(s => s.mode === 'menu' && s.slots.length === 8 && s.busy === 0),
    'Village reunited'
  );
  assert.deepEqual(errors, []);
}

// Each tab keeps its world, device and network link. During staged boot most
// of the memory for its initial scene isn't needed for the next few minutes.
async function releaseColdPages(browser) {
  const cdp = await browser.newBrowserCDPSession();
  try {
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
    const parent = processInfo.find(p => p.type === 'browser');
    const tabs = processInfo.filter(p => ['renderer', 'gpu', 'gpu-process'].includes(p.type)).map(p => p.id);
    if (process.platform !== 'win32' || !parent || !tabs.length) return;
    const file = fileURLToPath(new URL('./wordwatchMemory.ps1', import.meta.url));
    const trim = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-File', file, String(parent.id), tabs.join(',')],
      { windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'], timeout: 4800 }
    );
    if ((await once(trim, 'exit'))[0] !== 0) console.warn('Cold pages kept');
  } finally { await cdp.detach(); }
}

/** Capture both co-op seats, or the host at an eight-seat table, on the deployed preview and a private relay. */
export async function filmTable(count = 8, mixed = false) {
  const paired = count === 2;
  const clients = mixed ? 2 : count;
  const videoIndex = paired ? 4 : mixed ? 3 : 2;
  let socketUrl, extras;
  const direct = (index, order, move) => extras.evaluate(([tag, job, action]) => window.direct[tag](job, action),
    [tags[index], order, move]);
  const { freemem } = await import('node:os');
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const { FAMILIES } = await import('../../../src/data/wordwatch.ts');
  mkdirSync(out, { recursive: true });
  useLocalTemp(out);
  const deadline = Date.now() + (clients === 8 ? 344000 : 114000);
  const relay = await startRelay({ port: 0, origins: new URL(preview).origin, log: () => {} });
  const server = 'ws://127.0.0.1:' + relay.address().port;
  const browser = await launchBrowser();
  const pages = [], errors = [], links = new Set();
  let stop, first, frames, end;
  const ram = () => freemem() / 2 ** 30;
  let closing = false, low = 0;
  const guard = setInterval(() => {
    low = ram() < 2.5 ? low + 1 : 0;
    if (!closing && (Date.now() >= deadline || low >= 3 || ram() < 1.7)) {
      closing = true;
      console.error('Stopping at resource cutoff', ram().toFixed(2), 'GiB free');
      void browser.close();
    }
  }, 700);
  const photo = async (name, p = pages[0]) => {
    await pause(1000);
    const prefix = paired ? 'rounds-' : 'live-';
    await p.screenshot({ path: join(out, prefix + name + '.png'), timeout: 8500 });
  };
  try {
    const boot = async i => {
      const context = await browser.newContext({ viewport: paired || i === 0 ? { width: 1152, height: 720 } :
        i === 1 ? { width: 960, height: 600 } : { width: 512, height: 320 } });
      await context.grantPermissions(['local-network-access'], { origin: new URL(preview).origin }).catch(() => {});
      const url = preview + '&bootPace=0&server=' + server;
      await context.addCookies(Object.entries({ 'last-stand-class': ['mage', 'ranger', 'warrior'][i % 3],
        'last-stand-biome': 'forest', 'last-stand-quality': i ? 'verylow' : 'low' })
        .map(([name, value]) => ({ name, value, url })));
      await context.addInitScript(noCapture);
      if (paired || !i) await context.addInitScript(listen);
      await context.addInitScript(background => {
        localStorage.setItem('last-stand-perf-traces', JSON.stringify({ consent: 'off', refusals: 0, sent: [] }));
        const draw = requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => window.__pr1468 && (!window.filmActive || background)
          ? setTimeout(() => draw(fn), window.filmActive ? 100 : 1700) : draw(fn);
      }, !paired && i > 0);
      const page = await context.newPage();
      pages[i] = page;
      page.on('pageerror', e => {
        errors.push(e.message);
        console.log(i, e.message.slice(0, 150));
      });
      page.on('websocket', ws => {
        if (ws.url().startsWith(server + '/room/')) {
          links.add(i);
          socketUrl = ws.url();
        }
      });
      console.log('Loading', tags[i], ram().toFixed(2), 'GiB free');
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 32000 });
      await lowerProcesses(browser);
      await wait([page], ([s]) => s.ready, tags[i] + ' ready', 60000);
      const cdp = await context.newCDPSession(page);
      await cdp.send('HeapProfiler.collectGarbage');
      await cdp.send('Memory.simulatePressureNotification', { level: 'moderate' }).catch(() => {});
      await cdp.detach();
      if (i === 0) {
        await page.keyboard.press('Shift');
        await page.evaluate(() => window.__pr1468.host(8));
        assert.ok(await page.evaluate(() => window.__pr1468.state().code), 'Preview relay unavailable');
      }
      if (clients === 8 || (paired && i === 0)) await releaseColdPages(browser);
      console.log(
        'Boot complete',
        i + 1,
        ram().toFixed(2),
        'GiB free',
        Math.round((deadline - Date.now()) / 1000),
        'seconds left'
      );
    };
    if (mixed) await Promise.all([boot(0), boot(1)]);
    else for (let i = 0; i < clients; i++) await boot(i);
    const [host, keeper] = pages;
    await Promise.all(pages.map(p => p.evaluate(() => { window.filmActive = true; })));
    await pause(1900);
    if (count === 8) {
      await host.evaluate(() => window.__pr1468.camp(true));
      await pause(1100);
      stop = [await record(host, videoIndex)];
      first = Date.now();
    }
    const code = await host.evaluate(() => window.__pr1468.state().code);
    for (let i = 1; i < clients; i++) {
      await pages[i].evaluate(([c, tag]) => window.__pr1468.join(c, tag), [code, tags[i]]);
      await wait([pages[i]], ([s]) => s.status === 'joined', tags[i] + ' joins', 16000);
      await pause(650);
    }
    if (mixed) {
      extras = await host.context().newPage();
      await extras.route('**/wordwatch-guests', route =>
        route.fulfill({ contentType: 'text/html', body: '<title>Guests</title>' })
      );
      await extras.goto(new URL('/wordwatch-guests', host.url()).href);
      const spots = await host.evaluate(() => window.__pr1468.spots());
      for (let i = 2; i < 8; i++) {
        await extras.evaluate(joinStools, {
          url: socketUrl,
          names: [tags[i]],
          roles: [[1, 0, 2, 3][i % 4]],
          spots,
          directed: true,
        });
        await pause(620);
      }
    }
    await wait(pages, list => list.every(s => s.peers === count - 1), 'All clients connected', 18000);
    assert.equal(links.size, clients);
    if (!paired) {
      await pause(1800);
      await photo('village');
      await host.evaluate(() => window.__pr1468.camp(false));
    }
    await pause(550);
    await Promise.all(pages.map(p => p.evaluate(() => window.__pr1468.enter())));
    await wait(pages, list => list.every(s => s.here === clients - 1), 'Inside the tavern', 32000);
    if (clients === 8) await releaseColdPages(browser);
    await host.evaluate(() => window.__pr1468.sit());
    await wait([host], ([s]) => s.seated && s.guided, 'Linden sits', 18000);
    if (!paired) {
      await click(host, 'limit', 4);
      await click(host, 'look');
      await pause(1200);
    }
    for (let i = 1; i < count; i++) {
      if (pages[i]) await pages[i].evaluate(() => window.__pr1468.sit());
      else await direct(i, 'sit');
      await wait([host], ([s]) => s.score?.includes((i + 1) + ' / '), tags[i] + ' sits', 18000);
      await pause(650);
    }
    const seated = await wait(pages, list => list.every(s => s.guided && s.seated && s.open), 'Everyone seated', 16000);
    await pause(1200);
    assert.equal(new Set(seated.map(s => s.x.toFixed(1) + '/' + s.z.toFixed(1))).size, clients);
    if (mixed) assert.deepEqual(await extras.evaluate(() => window.stools.map(s => s.chair)), [2,3,4,5,6,7]);
    if (!paired) {
      await pause(950);
      await photo('seats');
      await click(host, 'resume');
      await pause(800);
    }
    for (let i = 0; i < count; i++) {
      if (pages[i]) await click(pages[i], 'role', [1, 0, 2, 3][i % 4]);
      else await direct(i, 'role');
      await pause(680);
    }
    await wait([host], ([s]) => s.canDeal, 'Roles claimed');
    if (paired) {
      stop = await Promise.all(pages.map((page, index) => record(page, videoIndex + index)));
      first = Date.now();
    }
    await photo('roles');
    await click(host, 'go');
    const deal = await wait(pages, list => list.every(s => s.cards.length === 25 && s.cards.every(Boolean)), 'Deal');
    const seals = deal.map(s => s.cards.filter(c => c.includes(',')).length);
    console.log('Seals by seat', seals);
    assert.deepEqual(seals, pages.map((_, i) => [0, 25, 25, 0][i % 4]));
    await pause(2950);
    if (mixed) assert.deepEqual(await extras.evaluate(() => window.stools.map(s => s.key)), [25,0,0,25,25,0]);
    await Promise.all([photo('reader'), photo('keeper', keeper)]);
    // The co-op keeper gives every clue. Only a team game alternates guilds.
    const turns = [[1,0], [2,3], [5,4], [6,7]];
    const used = new Set();
    for (let n = 0; n < turns.length; n++) {
      const [g, r] = turns[paired ? 0 : n];
      const side = !paired && n % 2 ? 'Moon' : 'Sun';
      const giver = pages[g], picker = pages[r];
      const keys = (await state(giver ?? keeper)).cards;
      const options = keys.flatMap((card, index) => {
        // A co-op rehearsal can demonstrate a miss when the key has too few themed Sun words.
        const miss = paired && card.endsWith(', Fog');
        if (!miss && !card.endsWith(', ' + side)) return [];
        const family = FAMILIES.find(row => row.includes(card.split(',')[0]));
        if (!family || used.has(family[0]) || keys.some(k => k.split(',')[0] === family[0].toLowerCase())) return [];
        const matches = keys.filter(k => family.includes(k.split(',')[0])).length;
        return [{ index, clue: family[0], miss, matches }];
      }).sort((a,b) => Number(a.miss) - Number(b.miss) || a.matches - b.matches);
      const target = options[0]?.index ?? keys.findIndex(c => c.endsWith(', ' + side));
      assert.ok(target >= 0);
      const clue = options[0]?.clue ?? ['Daylight','Midnight','Sunrise','Twilight'][n];
      if (paired) used.add(clue);
      if (giver) await giver.evaluate(word => {
        const field = document.querySelector('#wordwatch .ww-word');
        field.value = word;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }, clue);
      await pause(650);
      if (giver) await click(giver, 'go');
      else await direct(g, 'move', { kind: 'clue', word: clue, count: 1 });
      await wait([picker ?? host], ([seat]) => picker ? seat.active === 25 - n : seat.turn.includes(clue.toUpperCase()),
        tags[g] + ' gives ' + clue);
      if (paired && n >= 2) await click(keeper, n === 2 ? 'angle' : 'look');
      await pause(1650);
      if (paired) console.log('Reader pick at', Date.now() - first, 'ms');
      if (picker) await click(picker, 'card', target);
      else await direct(r, 'move', { kind: 'pick', index: target });
      const scored = await wait(pages, list => list.every(s => s.cards[target].endsWith(', revealed')),
        tags[r] + ' finds ' + keys[target]);
      for (const [i,s] of scored.entries()) if (seals[i] === 0)
        assert.ok(s.cards.every(c => !c.includes(',') || c.endsWith(', revealed')));
      await photo('turn-' + (n + 1));
      await pause(1050);
      if (!options[0]?.miss) {
        if (picker) await click(picker, 'go');
        else await direct(r, 'move', { kind: 'pass' });
        await wait(pages, list => list.every(s => !s.turn.includes('×')), 'Reader ends turn');
      }
      if (paired && n >= 2) {
        await click(keeper, 'resume');
        await pause(850);
      }
    }
    if (paired) {
      assert.deepEqual(errors, []);
      return 0;
    }
    await click(host, 'angle');
    await photo('tilt');
    await click(host, 'react');
    await photo('clap');
    await host.evaluate(() => document.querySelectorAll('.table-emote')[2].click());
    await pause(1800);
    await photo('room');
    assert.deepEqual(errors, []);
  } catch (e) {
    if (!closing) await pages[0]?.screenshot({ path: join(out, 'live-check.png'), timeout: 3000 }).catch(() => {});
    throw e;
  } finally {
    if (stop && !closing) {
      end = Date.now();
      frames = await Promise.all(stop.map(finish => finish())).catch(error => console.error(error.message));
    }
    clearInterval(guard);
    await browser.close();
    relay.close();
    if (frames) {
      for (const [index, clip] of frames.entries()) await encode(clip, first, end, views[videoIndex + index]);
    } else if (stop && !closing) throw Error('Missing Wordwatch recordings');
  }
  return 0;
}

/** Run a local Wordwatch table with the requested seats. */
export async function localTable(mode = 8) {
  const deadline = Date.now() + 109000;
  const { build, preview: serve } = await import('vite');
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  process.env.BUILD_PREVIEW = '1';
  const config = { build: { outDir: join(out, 'eight-client'), emptyOutDir: false }, logLevel: 'error' };
  await build(config);
  const site = await serve({ ...config, preview: { host: '127.0.0.1', port: 0 } });
  try {
    const origin = 'http://127.0.0.1:' + site.httpServer.address().port;
    const relay = await startRelay({ port: 0, origins: origin, log: () => {} });
    try {
      return await liveGame(
        origin + '/?at=wordwatch-lab&bootPace=0&server=ws://127.0.0.1:' + relay.address().port,
        mode,
        deadline
      );
    } finally {
      relay.close();
    }
  } finally {
    await site.close();
  }
}

/** Exercise a private party on a deployed preview. */
export async function liveGame(url = preview, size = 4, deadline = Date.now() + 117000) {
  mkdirSync(out, { recursive: true });
  useLocalTemp(out);
  const browser = await launchBrowser();
  const pages = [];
  const timer = setTimeout(() => {
    console.error('Preview time budget');
    void browser.close();
  }, deadline - Date.now());
  const sockets = new Set(),
    errors = [];
  let localRoom;
  let clips, first, end;
  try {
    for (let i = 0; i < (size === 8 ? 2 : size); i++) {
      const context = await browser.newContext({
        viewport:
          size === 8 && i
            ? { width: 640, height: 400 }
            : i < 2
              ? { width: 1152, height: 720 }
              : { width: 760, height: 480 },
      });
      await context.addCookies(
        Object.entries({
          'last-stand-class': ['mage', 'ranger', 'warrior', 'mage'][i % 4],
          'last-stand-biome': 'forest',
          'last-stand-quality': size === 4 && i < 2 ? 'high' : 'low',
        }).map(([name, value]) => ({ name, value, url }))
      );
      await context.addInitScript(noCapture);
      if (i < 2) await context.addInitScript(listen);
      // These are temporary test profiles. Decline slow-load reports rather than exposing a popup in the film.
      await context.addInitScript(() => localStorage.setItem('last-stand-perf-traces',
        JSON.stringify({ consent: 'off', refusals: 0, sent: [] })));
      const page = await context.newPage();
      page.on('pageerror', e => {
        errors.push(e.message);
        console.log('Page', i, e.message.slice(0, 180));
      });
      page.on('websocket', ws => {
        if (ws.url().startsWith('ws://127.0.0.1:') && ws.url().includes('/room/')) localRoom = ws.url();
        if (ws.url().startsWith('wss://')) sockets.add(i);
      });
      pages.push(page);
    }
    const { FAMILIES } = await import('../../../src/data/wordwatch.ts');
    const [reader, keeper, moon, other] = pages;
    console.log('Booting isolated pages on', new URL(url).host);
    await Promise.all(pages.map(p => p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })));
    await lowerProcesses(browser);
    await wait(
      pages,
      list => list.every(s => s.ready),
      'Preview open',
      size === 8 ? deadline - Date.now() - 30000 : 68000
    );
    await Promise.all([reader, keeper].map(p => p.keyboard.press('Shift')));
    if (size === 3) {
      await reader.evaluate(() => window.__pr1468.camp(true));
      await pause(1100);
      await reader.evaluate(() => document.querySelector('.coop-size[data-max="8"]').click());
      await pause(500);
      await reader.screenshot({ path: join(out, 'village-create.png') });
      await reader.evaluate(() => window.__pr1468.camp(false));
    }
    await reader.evaluate(max => window.__pr1468.host(max), size === 3 ? 8 : 4);
    const code = await reader.evaluate(() => window.__pr1468.state().code);
    assert.ok(code, 'No private room');
    for (let i = 1; i < pages.length; i++) {
      await pages[i].evaluate(([room, name]) => window.__pr1468.join(room, name), [code, tags[i]]);
      await wait([pages[i]], ([s]) => s.status === 'joined', 'Joined ' + tags[i]);
    }
    if (size === 3) {
      await battles(pages, localRoom, errors);
      return 0;
    }
    if (size === 8) {
      await fullTable(reader, keeper, localRoom);
      assert.deepEqual(errors, []);
      return 0;
    }
    await wait(pages, list => list.every(s => s.peers === 3), 'All peers connected');
    assert.equal(sockets.size, 4);
    await Promise.all(pages.map(p => p.evaluate(() => window.__pr1468.enter())));
    await wait(pages, list => list.every(s => s.room === 'tavern' && s.here === 3), 'Four heroes inside', 25000);
    await reader.evaluate(() => window.__pr1468.sit());
    await Promise.all(pages.slice(1).map(p => p.evaluate(() => window.__pr1468.sit())));
    await wait(pages, list => list.every(s => s.score.includes('4 / 4')), 'Roster');
    await wait(pages, list => list.every(s => s.seated && s.guided), 'Four occupied stools', 12500);
    await Promise.all(pages.map(p => p.keyboard.down('w')));
    await pause(550);
    await Promise.all(pages.map(p => p.keyboard.up('w')));
    assert.ok((await Promise.all(pages.map(state))).every(s => s.seated && s.open), 'Movement interrupted game');
    const stop = await Promise.all([reader, keeper].map(record));
    first = Date.now();
    await pause(700);
    for (const [p, role] of [[keeper, 0], [reader, 1], [moon, 2], [other, 3]]) {
      await click(p, 'role', role);
      await pause(350);
    }
    await wait([reader], ([s]) => s.canDeal, 'Host plays as reader');
    await pause(900);
    await keeper.screenshot({ path: join(out, 'roles.png') });
    await click(reader, 'go');
    const hands = await wait(
      pages,
      list => list.every(s => s.cards.length === 25 && s.cards.every(Boolean)),
      'Private deals'
    );
    const seals = hands.map(s => s.cards.filter(c => c.includes(',')).length);
    console.log('Visible seals by seat', seals);
    assert.deepEqual(seals, [0, 25, 25, 0]);
    await pause(3000);
    for (const [i, p] of [reader, keeper].entries()) await p.screenshot({ path: join(out, views[i] + '.png') });
    for (const [giver, picker, side] of [[keeper, reader, 'Sun'], [moon, other, 'Moon']]) {
      const keys = (await state(giver)).cards;
      const options = keys.flatMap((c, index) => {
        if (!c.endsWith(', ' + side)) return [];
        const answer = c.split(',')[0];
        const family = FAMILIES.find(row => row.includes(answer));
        if (!family || keys.some(k => k.split(',')[0] === family[0].toLowerCase())) return [];
        const matches = keys.filter(k => family.includes(k.split(',')[0])).length;
        return [{ index, clue: family[0], matches }];
      }).sort((a, b) => a.matches - b.matches);
      const target = options[0]?.index ?? keys.findIndex(c => c.endsWith(', ' + side));
      assert.ok(target >= 0);
      const word = keys[target].split(',')[0];
      const clue = options[0]?.clue ?? (side === 'Sun' ? 'Daylight' : 'Midnight');
      await giver.evaluate(word => {
        const field = document.querySelector('#wordwatch .ww-word');
        field.value = word;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }, clue);
      await pause(720);
      await click(giver, 'go');
      await wait([picker], ([s]) => s.active === (side === 'Sun' ? 25 : 24), side + ' clue ' + clue);
      await pause(1450);
      await click(picker, 'card', target);
      const scored = await wait(pages, list => list.every(s => s.score.includes(side + ' 1/8')
        && s.cards[target].endsWith(', revealed')), side + ' scores ' + word);
      for (const i of [0, 3]) assert.ok(scored[i].cards.every(c => !c.includes(',') || c.endsWith(', revealed')));
      await pause(460);
      await reader.screenshot({ path: join(out, 'tap-' + side + '.png') });
      await pause(990);
      await click(picker, 'go');
      await wait(pages, list => list.every(s => !s.active), side + ' ends turn');
    }
    await click(reader, 'drinks');
    await pause(1300);
    await reader.screenshot({ path: join(out, 'drinks.png') });
    await click(reader, 'order', 1);
    await click(keeper, 'rules');
    await pause(1450);
    await keeper.screenshot({ path: join(out, 'rules.png') });
    await keeper.evaluate(() => document.querySelectorAll('#wordwatch .ww-tabs button')[1].click());
    await pause(1400);
    await click(keeper, 'back');
    await Promise.all([reader, keeper].map(p => click(p, 'angle')));
    await pause(1550);
    await reader.screenshot({ path: join(out, 'angle.png') });
    await Promise.all([reader, keeper].map(p => click(p, 'look')));
    await pause(800);
    await Promise.all([reader, keeper].map(async (p, i) => {
      await p.mouse.move(576, 360);
      await p.mouse.down();
      await p.mouse.move(i ? 770 : 864, 330, { steps: 18 });
      await p.mouse.up();
    }));
    await click(keeper, 'react');
    await pause(850);
    await keeper.screenshot({ path: join(out, 'emotes.png') });
    await keeper.evaluate(() => document.querySelectorAll('.table-emote')[1].click());
    assert.ok(
      await keeper.evaluate(() => document.querySelector('.ww-cover').classList.contains('hidden')),
      'Emote started'
    );
    await pause(1250);
    await reader.screenshot({ path: join(out, 'room.png') });
    await wait([reader], ([s]) => s.drinks === 'Served', 'Cider served at the table', 50000);
    await click(reader, 'grab');
    await wait([reader], ([s]) => s.drinks === 'Holding', 'Mug in hand', 4000);
    await pause(1000);
    await click(reader, 'down');
    await wait([reader], ([s]) => s.drinks === 'Served', 'Cider set down', 5000);
    await pause(500);
    await click(reader, 'grab');
    await wait([reader], ([s]) => s.drinks === 'Holding', 'Mug taken again', 4000);
    await pause(1000);
    await click(reader, 'sip');
    await wait([reader], ([s]) => s.drinks === 'Drinking', 'Cider drinking', 4000);
    await pause(1100);
    await reader.screenshot({ path: join(out, 'sip.png') });
    await wait([reader], ([s]) => s.boost && s.seated, 'Finished cider', 9000);
    await wait([reader], ([s]) => s.drinks === 'Empty', 'Empty mug on table', 5000);
    await Promise.all([reader, keeper].map(p => click(p, 'resume')));
    await pause(1450);
    end = Date.now();
    clips = await Promise.all(stop.map(f => f()));
    console.log('Order:', (await state(reader)).drinks);
    await wait([reader], ([s]) => s.boost && s.seated, 'Brew consumed while seated', 23000);
    await click(reader, 'leave');
    assert.ok((await state(reader)).seated);
    await click(reader, 'end');
    await wait([keeper, moon, other], list => list.every(s => s.score.includes('seated')), 'Standing breaks deal');
    assert.deepEqual(errors, []);
  } catch (error) {
    await Promise.all(
      pages.map(async (p, i) => {
        const s = await state(p).catch(() => null);
        if (s) {
          delete s.cards;
          console.log(i, s);
        }
        await p.screenshot({ path: join(out, 'check-' + i + '.png'), timeout: 2500 }).catch(() => {});
      })
    );
    throw error;
  } finally {
    clearTimeout(timer);
    await browser.close();
    if (clips) for (const [i, frames] of clips.entries()) await encode(frames, first, end, views[i]);
  }
  return 0;
}
