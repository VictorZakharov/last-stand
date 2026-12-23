// Last Stand service worker, generated at build time by scripts/pwa.ts.
// Everything the game needs is precached at install, so it runs offline. The page itself comes from
// the network when it can (a plain reload shows a new deploy), the hashed files from the cache.
// A new deploy's worker takes over at once; the previous build's cache stays, so a page still
// running the old build can load its remaining chunks.
const SCOPE = new URL(self.registration.scope).pathname;
// The caches are the origin's, shared by every scope's worker (production's scope holds the PR previews', each with a
// worker of its own), so each worker's are named by its scope and it deletes only its own. Named alike, each preview
// visited deleted all but two, production's among them, and an app left on a preview build pruned since met Pages' 404.
const OWN = 'last-stand:' + SCOPE + ':';
const CACHE = OWN + '4c01dd9aba7e';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/arrowRain-DPC2HiDG.webp","./assets/backgroundTick.worker-CTLcDzCQ.js","./assets/barSculpt.worker-BoT_h3j2.js","./assets/bellwarden-DuXXl2rJ.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/brute-BLdcnRK2.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-DvAb2kjf.js","./assets/bulwark_bg-SXT7neGd.wasm","./assets/bustStone.worker-s5oS4lBk.js","./assets/cantor-icA6m17k.js","./assets/chairField-C-d28qF7.js","./assets/chairFieldGate-CaDzTyX8.js","./assets/chairFieldGo--L9H4ZKc.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-Q5RkuKpe.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-DIAEHkt1.js","./assets/clusterize.worker-ECp_awe3.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/colossus-cO0aCvjr.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crystals-D8s_8pri.js","./assets/deepstone-BT8RQKvY.js","./assets/deepstone-CNCT34ro.js","./assets/drapes-jtwbpPpv.js","./assets/drawn-D5v1udH5.js","./assets/engraving.worker-B8oGJa2a.js","./assets/eyes-CuzBs3An.js","./assets/fanShot-DVR-d09L.webp","./assets/fireBake.worker-CVCHSouD.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-lmh3S-k_.js","./assets/furnitureBuild.worker-BkZle_GL.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-Bx9wzG3r.js","./assets/glacialNova-BrJO0T66.webp","./assets/growth-DBIu7Ui7.js","./assets/handShape.worker-CA1V64lC.js","./assets/hands-CsgCnixW.js","./assets/hands.worker-BWvzDA1s.js","./assets/head.worker-CFjzrRen.js","./assets/hedgeward-rL65govl.webp","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BCG7MDkf.js","./assets/hollowStar-_7zB_xUM.webp","./assets/hullTree.worker-DPqRLV_b.js","./assets/index-CEPM0u4C.js","./assets/index-ltIXk2zF.css","./assets/ironBellow-CMXd79pR.webp","./assets/known-lands-PBjxnE1V.webp","./assets/laid-BFjU1OaJ.js","./assets/lifethread-B3zYEhQr.webp","./assets/maelstrom-CaJ3JU44.webp","./assets/meshopt_simplifier-FADm5c1E.js","./assets/minimapBezel.worker-BT6FNdQM.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/pbr.worker-CbvvMsLn.js","./assets/perfClock-CiP25kd9.js","./assets/pieces-3SnUoCtx.js","./assets/pieces-BF7THVu3.js","./assets/pieces-BJ2haGwV.js","./assets/pieces-CNev1p8O.js","./assets/pieces-CnCwGDJp.js","./assets/pieces-D2_SwoQJ.js","./assets/pieces-DR0wCXs7.js","./assets/pieces-Din8KLWZ.js","./assets/pieces-FGcrZp_c.js","./assets/pieces-Os9Qk7r0.js","./assets/pieces-R5re_yiu.js","./assets/pieces-j-F9QP_B.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-Cz_hVqmq.js","./assets/plates-4e7pWFGB.js","./assets/play-BbkMZEtg.css","./assets/play-DjikStX-.js","./assets/portraitMatte.worker-xR0V1pS7.js","./assets/pose-ByDnNdik.js","./assets/pose.worker-RSwmEfgt.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/projectiles-BUcSEA7Y.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/relaySocket.worker-CKhbnwxv.js","./assets/rig-B14Gnh22.js","./assets/rig-Bz-FKqno.js","./assets/rig-CgwAlDJN.js","./assets/rig-CjGCi4EW.js","./assets/rig-Cz-GBQ78.js","./assets/rig-CzPtSW8h.js","./assets/rig-DOB2LC6t.js","./assets/rig-UmccmMpe.js","./assets/rig-guLjikcO.js","./assets/robes-D1tgyc5Y.js","./assets/rolldown-runtime-DK3Fl9T5.js","./assets/roomBuild.worker-BTctQzk1.js","./assets/rootmother-DLbsmNhA.js","./assets/rootmother-S4XTi9C8.js","./assets/savageFists-jerzyDEp.webp","./assets/sculpt.worker-CcAMlRM-.js","./assets/seams-rCGcTGuD.js","./assets/sentinel-Bfej4znT.js","./assets/simplify.worker-C4gQxBXV.js","./assets/skills-DbD-RKw_.webp","./assets/skulls-BFNPguRM.js","./assets/sky-DGJ09zAW.webp","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-DbZ52XqT.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/stag-CgeWoRaK.js","./assets/stag-r1fXp1MB.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-B5gVyfXN.js","./assets/sword-pLFT81P1.webp","./assets/teeth-U7bqL6c9.js","./assets/tempest-BL5GadRI.webp","./assets/textures-CGXbOSJx.js","./assets/thornheart-DKoFc3R_.js","./assets/tines-BAtwzt1V.js","./assets/treant-COn3UcOO.js","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-BZZegRDj.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-CL7zOVtr.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-Co1Krj-c.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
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
    : route === 'play' || route === 'play.html' ? './play.html' : './';
  e.respondWith(req.mode === 'navigate' ? page(req, fallback) : file(req));
});

// the page: from the network (revalidated past the HTTP cache), the cached copy when offline or slow
async function page(req, fallback) {
  const net = fetch(req, { cache: 'no-cache' });
  net.catch(() => {});
  try {
    const r = await Promise.race([net, new Promise((res) => setTimeout(res, PAGE_WAIT))]);
    if (r && r.ok) return r;
  } catch { /* offline */ }
  const hit = await caches.open(CACHE).then((c) => c.match(fallback));
  return hit || net;
}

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
  const onDemand = pathname.includes('/assets/gear-') || pathname.includes('/assets/portrait-') || pathname.includes('/assets/foe-') || pathname.includes('/assets/bulwark-webgl')
    || /\.(webm|mp3)$/.test(pathname);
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
