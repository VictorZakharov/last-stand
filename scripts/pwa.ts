// Vite build plugin for the installable, offline game (PWA):
// - renders the PNG app icons from the sword emblem shared with the landing page,
// - links the Apple touch icon (iOS ignores the manifest's icons),
// - writes sw.js, a service worker that precaches every built file the game loads, so the game runs offline.
// The worker's cache name comes from a hash of the build, so each deploy installs a fresh cache;
// the page is served network-first, so a plain reload shows a new deploy.
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import type { Plugin } from 'vite';
import { castleFiles, type BuiltFiles } from './castleFiles.ts';
import { kept, madeBy } from './kept.ts';
import { PREVIEW_GONE_SOURCE } from './previewGone.ts';

// Pages' page for a missing path (public/404.html): never the game's, so never precached
const NOT_FOUND = '404.html';
// the build the host serves now (vite.config.ts `buildVersion`): read past every cache, never precached
const VERSION = 'version.json';
// the music (src/core/musicStream.ts): its chunks fetched as they play and its whole MP3s where Opus can't be decoded,
// never all at install (the music was half of what a first visit downloaded); each kept once fetched, for offline
const MUSIC = /\.(webm|mp3)$/;
// the people grown from files (src/entities/models/person/people/) that a player may never meet: the village's folk, asked
// for as the hero nears one's house, and the heroes' other looks; kept once fetched. What all are grown from, and each
// hero's own first look, are precached: he has no other head
const HEADS = /\/(?!(?:warrior|mage|ranger)\.person-)[^/]*\.(person|dress)-[^/]*\.bin$/;
// the castle's folder, whose workers' files are its own
const CASTLE = 'src/world/castle';
const TOUCH_ICON = 'sword-180.png';
const ICONS: [file: string, size: number][] = [[TOUCH_ICON, 180], ['sword-192.png', 192], ['sword-512.png', 512]];

// An opaque edge for Apple and maskable launchers. Keep the sword and ring inside
// the central 80% circle, including the four tips at the very edges of the source.
const OWN = madeBy('./pwa.ts');
function appIcon(publicDir: string, size: number): Promise<Buffer> {
  const source = readFileSync(join(publicDir, 'brand/sword.png'));
  return kept([OWN, 'icon', source, size], () => drawAppIcon(source, size));
}

async function drawAppIcon(source: Buffer, size: number): Promise<Buffer> {
  const sword = await loadImage(source);
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const mid = size / 2;
  const tile = ctx.createRadialGradient(mid, mid, 0, mid, mid, size * .66);
  tile.addColorStop(0, '#492312');
  tile.addColorStop(1, '#090505');
  ctx.fillStyle = tile;
  ctx.fillRect(0, 0, size, size);
  const inset = Math.ceil(size * .11);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sword, inset, inset, size - 2 * inset, size - 2 * inset);
  return canvas.encodeSync('png');
}

export function pwa(): Plugin {
  let base = './';
  let publicDir = 'public';   // (the config's, not the working directory's: the lab builds other commits' trees)
  let root = '.';
  return {
    name: 'last-stand-pwa',
    enforce: 'post',   // after Vite has emitted index.html, so the build hash covers it
    configResolved(config) { base = config.base; publicDir = config.publicDir; root = config.root; },
    configureServer(server) {
      for (const [file, size] of ICONS) {
        server.middlewares.use('/' + file, async (_req, res, next) => {
          try {
            const source = await appIcon(publicDir, size);
            res.setHeader('Content-Type', 'image/png');
            res.end(source);
          } catch (error) { next(error); }
        });
      }
    },
    transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'apple-touch-icon', href: base + TOUCH_ICON }, injectTo: 'head' }],
    async generateBundle(_options, bundle) {
      const hash = createHash('sha256');
      for (const [fileName, size] of ICONS) {
        const source = await appIcon(publicDir, size);
        hash.update(source);
        this.emitFile({ type: 'asset', fileName, source });
      }
      // A directory (e.g. the preview-only chair field) returns a 404 and aborts the whole cache.addAll.
      const publicFiles = readdirSync(publicDir, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
      const workers = readdirSync(join(root, CASTLE)).filter((name) => name.endsWith('.worker.ts')).map((name) => name.slice(0, -'.ts'.length));
      const castle = castleFiles(bundle as BuiltFiles, workers);
      const files = [...new Set([...Object.keys(bundle), ...ICONS.map(([f]) => f), ...publicFiles])]
        // (three's WebGPU build among them: the engine draws on WebGPU alone, and left out as a renderer no player
        // chose, a page of an older build asked for its chunk where no cache held it and the host had it no more,
        // #856: "Failed to fetch dynamically imported module: .../assets/three-webgpu-Dq2KBQmG.js"; the optional
        // WebGL2 fallback bundle `assets/bulwark-webgl*` stays out of install precaching and is cached on demand
        // only on devices that fall back to it, guaranteeing 0 KB extra download for WebGPU users; and a skill's recorded
        // sounds, `assets/sfx-`, fetched as a hero first has the skill: `src/core/clips.ts`)
        // The gallery, hover films and the social card (share.jpg) are never needed to play.
        .filter((f) => !f.endsWith('.mp4'))
        .filter((f) => !f.endsWith('.map') && !f.endsWith('.jpg') && !f.includes('-thumb-') && f !== NOT_FOUND && f !== VERSION
          && !f.startsWith('assets/gear-') && !f.startsWith('assets/portrait-') && !f.startsWith('assets/foe-') && !f.startsWith('assets/bulwark-webgl') && !f.startsWith('assets/tour-') && !MUSIC.test(f)
          && !HEADS.test(f) && !castle.includes(f)).sort();
      hash.update(files.join('\n'));
      for (const name of publicFiles) {
        if (files.includes(name)) hash.update(readFileSync(join(publicDir, name)));
      }
      for (const name of ['index.html', 'heroes.html', 'pictures.html', 'play.html']) {
        const html = bundle[name];
        if (html && 'source' in html) hash.update(html.source);
      }
      const version = hash.digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(version, files, castle) });
    },
  };
}

function serviceWorker(version: string, files: string[], castle: string[]): string {
  return `// Last Stand service worker, generated at build time by scripts/pwa.ts.
// Everything the game needs is precached at install, so it runs offline. The page itself comes from
// the network when it can (a plain reload shows a new deploy), the hashed files from the cache.
// A new deploy's worker takes over at once; the previous build's cache stays, so a page still
// running the old build can load its remaining chunks.
const SCOPE = new URL(self.registration.scope).pathname;
// The caches are the origin's, shared by every scope's worker (production's scope holds the PR previews', each with a
// worker of its own), so each worker's are named by its scope and it deletes only its own. Named alike, each preview
// visited deleted all but two, production's among them, and an app left on a preview build pruned since met Pages' 404.
const OWN = 'last-stand:' + SCOPE + ':';
const CACHE = OWN + '${version}';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ${JSON.stringify(['./', ...files.map((f) => `./${f}`)])};
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(${JSON.stringify(castle)});
const PAGE_WAIT = 4000;   // ms before a slow network gives way to the cached page

self.addEventListener('install', (e) => {
  // revalidated: the HTTP cache (Pages: max-age=600) may still hold the previous build's page
  const reqs = FILES.map((f) => new Request(f, { cache: 'no-cache' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(reqs)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // caches.keys() lists in creation order: keep this build's and the one before it (production's last unnamed one
    // when it has none); a preview leaves the unnamed ones to production
    const names = await caches.keys();
    const own = names.filter((k) => k.startsWith(OWN));
    const legacy = SCOPE.includes('/pr-preview/') ? [] : names.filter((k) => LEGACY.test(k));
    const keep = new Set([CACHE, own.filter((k) => k !== CACHE).pop() ?? legacy[legacy.length - 1]]);
    for (const k of [...own, ...legacy]) if (!keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

// the page asks which build's cache this worker serves (ui/pwa.ts: is the page older?)
self.addEventListener('message', (e) => { if (e.data === 'cache') e.ports[0]?.postMessage(CACHE); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(font(req)); return; }
  if (url.origin !== location.origin || !url.pathname.startsWith(SCOPE)) return;
  // PR previews live under the production scope but have workers of their own
  if (url.pathname.slice(SCOPE.length).startsWith('pr-preview/')) return;
  // OAuth's return window must never bootstrap the game, even if the network drops on the way back.
  const route = url.pathname.slice(SCOPE.length);
  const fallback = route === 'google-signin.html' ? './google-signin.html'
    : route === 'heroes' || route === 'pictures' ? './' + route + '.html'
    : route === 'play' || route === 'play.html' ? './play.html' : './';
  e.respondWith(req.mode === 'navigate' ? page(e, fallback) : file(req));
});

// what the network answers within PAGE_WAIT, or nothing
const soon = (net) => Promise.race([net, new Promise((res) => setTimeout(res, PAGE_WAIT))]);

// the page: from the network (revalidated past the HTTP cache), the cached copy when offline or slow
async function page(e, fallback) {
  const net = fetch(e.request, { cache: 'no-cache' });
  net.catch(() => {});
  try {
    const r = await soon(net);
    if (r && r.ok) return r;
    if (r && await previewGone(r)) {
      e.waitUntil(forgetPreview());
      return gonePage(r);
    }
  } catch { /* offline */ }
  const hit = await caches.open(CACHE).then((c) => c.match(fallback));
  return hit || net;
}
${PREVIEW_GONE_SOURCE}
// A fixed public name (e.g. loading-shield.webp) may have different bytes in the previous cache.
// Only content-hashed assets can safely come from an older build.
async function file(req) {
  const hashed = new URL(req.url).pathname.startsWith(SCOPE + 'assets/');
  const hit = await caches.match(req, { ignoreSearch: true, ignoreVary: true, cacheName: hashed ? undefined : CACHE });
  if (hit) return hit;
  const response = await fetch(req);
  // Optional item sheets, portraits, the WebGL2 fallback bundle and the music stay out of install downloads,
  // but remain available offline once requested on a device that needs them (the music: once heard).
  const pathname = new URL(req.url).pathname;
  const gallery = pathname.startsWith(SCOPE + 'assets/') && (pathname.includes('-thumb-') || pathname.endsWith('.jpg'));
  const onDemand = gallery
    || pathname.includes('/assets/gear-') || pathname.includes('/assets/portrait-') || pathname.includes('/assets/foe-') || pathname.includes('/assets/bulwark-webgl')
    || ${MUSIC}.test(pathname) || ${HEADS}.test(pathname) || CASTLE.has(pathname.slice(SCOPE.length));
  if (response.ok && onDemand) {
    const cache = await caches.open(CACHE);
    await cache.put(req, response.clone());
  }
  return response;
}

// fonts: from the cache when there, refreshed from the network in the background
async function font(req) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(req);
  const net = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') cache.put(req, r.clone()); return r; });
  if (hit) { net.catch(() => {}); return hit; }
  return net;
}
`;
}
