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
const CACHE = OWN + '946a47274c90';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./apple-touch-icon.png","./assets/api-DBhqHRHc.js","./assets/arrowRain-DPC2HiDG.webp","./assets/backgroundTick.worker-CTLcDzCQ.js","./assets/barSculpt.worker-BoT_h3j2.js","./assets/bellGhosts-Dzd2l780.js","./assets/bellwarden-CiGtJXc6.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/brute-DcrHJxZh.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-DyTUJFVW.js","./assets/bulwark_bg-TGMG_Rf_.wasm","./assets/bustStone.worker-BcnX8o6y.js","./assets/cantor-DPKO7MzG.js","./assets/chairField-Dp_So1Sb.js","./assets/chairFieldGate-C6t-c4ki.js","./assets/chairFieldGo-vVpEkiEg.js","./assets/chairs-CjWdy8sJ.js","./assets/chairsRoom-ChZP4k-u.js","./assets/cinderburst-CRZugR7_.webp","./assets/cleave-D_nmb5el.webp","./assets/clusterize.worker-ECp_awe3.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/colossus-BECE-GSz.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/deepstone-DmS0mudp.js","./assets/deepstone-bP70BK8L.js","./assets/engraving.worker-B8oGJa2a.js","./assets/fanShot-DVR-d09L.webp","./assets/fireBake.worker-CVCHSouD.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/furnitureBuild.worker-DaVxbOL4.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-npDAoCVb.js","./assets/glacialNova-BrJO0T66.webp","./assets/handShape.worker-CA1V64lC.js","./assets/hands.worker-D7VuTd3o.js","./assets/head.worker-CFjzrRen.js","./assets/hedgeward-rL65govl.webp","./assets/hiddenBoot.worker-BCG7MDkf.js","./assets/hollowStar-_7zB_xUM.webp","./assets/index-Bl6X6hJO.css","./assets/index-CDJh9R_o.js","./assets/ironBellow-CMXd79pR.webp","./assets/known-lands-PBjxnE1V.webp","./assets/lifethread-B3zYEhQr.webp","./assets/maelstrom-CaJ3JU44.webp","./assets/meshopt_simplifier-D1bVA_9v.js","./assets/minimapBezel.worker-BT6FNdQM.js","./assets/moonleap-BewMv2jr.webp","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/pbr.worker-BeSAurdz.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-a4EvoZQ5.js","./assets/portraitMatte.worker-xR0V1pS7.js","./assets/pose-WItJwZwY.js","./assets/pose.worker-yoztM2LL.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/projectiles-OpHJYM-i.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/relaySocket.worker-CKhbnwxv.js","./assets/roomBuild.worker-B5vzIvbW.js","./assets/rootmother-Cfzrk6zb.js","./assets/rootmother-D1dK0kfR.js","./assets/savageFists-jerzyDEp.webp","./assets/sentinel-DgI67bDp.js","./assets/simplify.worker-BZrNNiyd.js","./assets/snarebloom-BACoZk_v.webp","./assets/splinterBolt-tJ5fkB8j.webp","./assets/stag-DT_Pf8aD.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-CvXqveO0.js","./assets/tempest-BL5GadRI.webp","./assets/textures-B3YG7dgn.js","./assets/thornheart-CbpOMlEJ.js","./assets/treant-D5-HC94m.js","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-CKlhIwuV.js","./assets/unchained-Cat3-Jlo.webp","./assets/voidLance-J9mI93gh.webp","./assets/wall-CqB64kJu.js","./assets/webglLinks-CQtFhFO4.js","./assets/wrath-DLxTDsRW.webp","./chair-field","./google-signin.html","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./loading-shield.webp","./manifest.webmanifest","./privacy.html","./sword-16.png","./sword-32.png"];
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
  const fallback = url.pathname === SCOPE + 'google-signin.html' ? './google-signin.html' : './';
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

// built files: from any build's cache (ignoreVary: module scripts send an Origin header the precache
// requests lacked; ignoreSearch: built files never vary), else the network
async function file(req) {
  const hit = await caches.match(req, { ignoreSearch: true, ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(req);
  // Optional item sheets, portraits, the WebGL2 fallback bundle and the music stay out of install downloads,
  // but remain available offline once requested on a device that needs them (the music: once heard).
  const pathname = new URL(req.url).pathname;
  const onDemand = pathname.includes('/assets/gear-') || pathname.includes('/assets/portrait-') || pathname.includes('/assets/bulwark-webgl')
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
