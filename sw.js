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
const CACHE = OWN + '2907fbb46445';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D6SA8F9m.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-CZeGatm5.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-CTLcDzCQ.js","./assets/barSculpt.worker-BoT_h3j2.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-L0RNzqeF.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/brute-DlvWB-pO.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-B9Fo9x2H.js","./assets/bulwark_bg-BnMT5_8q.wasm","./assets/bustStone.worker-BczMAKt5.js","./assets/cantor-Bcee73eN.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-Db4wcQE0.js","./assets/chairFieldGate-K7OX7zoC.js","./assets/chairFieldGo-0Jp7TztN.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-CP0cCL-5.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-DooEoX8n.js","./assets/clusterize.worker-ECp_awe3.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/colossus-Dy-pz-eV.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crystals-DtbPPAbz.js","./assets/deepstone-DseaAynP.js","./assets/deepstone-IF7dsQ0-.js","./assets/drapes-B0aJy6B6.js","./assets/drawn-BpCzOtUv.js","./assets/engraving.worker-B8oGJa2a.js","./assets/eyes-BSLf5Dxa.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-CnHG-SGE.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-CVCHSouD.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-VpfezNwS.js","./assets/furnitureBuild.worker-y88ZdWdB.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-Bx9wzG3r.js","./assets/glacialNova-BrJO0T66.webp","./assets/growth-9JQlJs1G.js","./assets/handShape.worker-CA1V64lC.js","./assets/hands-LzBkyED7.js","./assets/hands.worker-kz0wIyXi.js","./assets/head.worker-DBWtJKoh.js","./assets/hedgeward-rL65govl.webp","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BCG7MDkf.js","./assets/hollowStar-_7zB_xUM.webp","./assets/hullTree.worker-DPqRLV_b.js","./assets/index-4bx3jjDW.js","./assets/index-DOZYFvwq.css","./assets/ironBellow-CMXd79pR.webp","./assets/known-lands-PBjxnE1V.webp","./assets/laid-9_FM9xTv.js","./assets/lifethread-B3zYEhQr.webp","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/meshopt_simplifier-FADm5c1E.js","./assets/minimapBezel.worker-BT6FNdQM.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/pbr.worker-CbvvMsLn.js","./assets/perfClock-CtybkGKR.js","./assets/pieces-B-5b7OJ5.js","./assets/pieces-BNlqauLh.js","./assets/pieces-BRXTz9MS.js","./assets/pieces-BWSdzmLx.js","./assets/pieces-BftO6Kdi.js","./assets/pieces-ChmQIps3.js","./assets/pieces-D7qgt-x2.js","./assets/pieces-DLKhR1Vv.js","./assets/pieces-DOGvvaIV.js","./assets/pieces-DdkDmS0G.js","./assets/pieces-OhV1eYP_.js","./assets/pieces-eVW1M5CS.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-DoPQpXex.js","./assets/plates-Cm2MrpbM.js","./assets/play-CN16dyhe.js","./assets/play-Cnox1h3L.css","./assets/portraitMatte.worker-xR0V1pS7.js","./assets/pose-BsfDdICr.js","./assets/pose.worker-D-AQ5yIy.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/projectiles-CxSAuV16.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/relaySocket.worker-CKhbnwxv.js","./assets/rig-4SMVibZb.js","./assets/rig-BOhPRNO0.js","./assets/rig-BokxZIdY.js","./assets/rig-CFfWwXie.js","./assets/rig-CTix1qHG.js","./assets/rig-DJqxKwjQ.js","./assets/rig-DXU8Aw0I.js","./assets/rig-NWUe2R2W.js","./assets/rig-pkBtp3JL.js","./assets/robes-D7_1TgxU.js","./assets/rolldown-runtime-DK3Fl9T5.js","./assets/roomBuild.worker-D7dG3kCo.js","./assets/rootmother-BnvfASwM.js","./assets/rootmother-COTrB2DZ.js","./assets/ruinsBuild.worker-DI8ppvJv.js","./assets/savageFists-jerzyDEp.webp","./assets/sculpt.worker-DL_lxI08.js","./assets/seams-vBxdWbdf.js","./assets/sentinel-Ob93ecfp.js","./assets/simplify.worker-C4gQxBXV.js","./assets/skills-DbD-RKw_.webp","./assets/skulls-DSbRo2Hm.js","./assets/sky-DGJ09zAW.webp","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-uyjizfoO.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/stag-DrQfD6HS.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-BnAoRVgV.js","./assets/sword-pLFT81P1.webp","./assets/teeth-BWVv0jnt.js","./assets/tempest-BL5GadRI.webp","./assets/textures-trlzz3Y2.js","./assets/thornheart-DmkglJwk.js","./assets/tines-D5k8Gc-j.js","./assets/treant-BBS3gGgL.js","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-XCOhD46t.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villagePrebuild.worker-D3EE0c-O.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-bQnph5r-.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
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
