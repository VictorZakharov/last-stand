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
const CACHE = OWN + '326cc9232bdc';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-CTLcDzCQ.js","./assets/barSculpt.worker-Bj73dHw2.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-U3XOZaOx.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-Dkrzd-fV.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/brute-P2YObap_.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-CtYF04Ux.js","./assets/bulwark_bg-CjmY6Wu1.wasm","./assets/bustStone.worker-D7vQv3p1.js","./assets/cantor-6xbDh-Mq.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-Gh-lhwJf.js","./assets/chairFieldGate-DjanZ0BZ.js","./assets/chairFieldGo-Dww2rIdo.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-Cyudi1AS.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/client-BdfG8gD5.js","./assets/clock-B2hPZaUK.js","./assets/cloth-DJNO4S8V.js","./assets/clusterLevels.worker-DrC2vt0j.js","./assets/clusterize.worker-ECp_awe3.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-CMVoz9wq.js","./assets/colossus-mBTFP8d6.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crystals-DkJYwbXb.js","./assets/deepstone-BRqC6TjY.js","./assets/deepstone-Buf_UNya.js","./assets/deepstone-vDpx3oRU.js","./assets/delivery-CPnT0cOJ.js","./assets/detail-DhyFvM8f.js","./assets/drapes-B9MjCw7y.js","./assets/drawn-Den4TACP.js","./assets/engraving.worker-B8oGJa2a.js","./assets/eyes-CWcgNir4.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-pJ_F3HO-.js","./assets/floaters-xP8QNuiC.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-PZ-2xPpe.js","./assets/furnitureBuild.worker-R4g15Gat.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-Bx9wzG3r.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-Dp5G6v78.js","./assets/growth-CIwS89pC.js","./assets/handShape.worker-CA1V64lC.js","./assets/hands-tIy_qbO5.js","./assets/hands.worker-CxAU5wYm.js","./assets/head-BV4RCSso.js","./assets/head.worker-CNvF6GIm.js","./assets/hedgeward-rL65govl.webp","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BCG7MDkf.js","./assets/hollowStar-_7zB_xUM.webp","./assets/hullTree.worker-DPqRLV_b.js","./assets/ik-CwoaxWXL.js","./assets/index-4bx3jjDW.js","./assets/index-DOZYFvwq.css","./assets/ironBellow-CMXd79pR.webp","./assets/known-lands-PBjxnE1V.webp","./assets/laid-Dzg4_ApH.js","./assets/lifethread-B3zYEhQr.webp","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/meshopt_simplifier-FADm5c1E.js","./assets/minimapBezel.worker-BT6FNdQM.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/navigation-CZIUNGDX.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/pbr.worker-COiisned.js","./assets/people-CstWhZ4I.js","./assets/perfClock-XCT5c2jI.js","./assets/pieceNamed-DvLs92X4.js","./assets/pieces-90rw05nV.js","./assets/pieces-B-S9TpH-.js","./assets/pieces-BDUHmHui.js","./assets/pieces-BijGhieM.js","./assets/pieces-Ck1AkdbC.js","./assets/pieces-D0dhtL30.js","./assets/pieces-D2gBjvOu.js","./assets/pieces-DXhJYUBR.js","./assets/pieces-Di2nME6a.js","./assets/pieces-NJoyyIDs.js","./assets/pieces-TOqZFs-H.js","./assets/pieces-VboKXRl6.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-C6lLojlE.js","./assets/plates-DCGmp2Ap.js","./assets/play-DcR4Awsg.js","./assets/play-R2OjYioG.css","./assets/portraitMatte.worker-xR0V1pS7.js","./assets/pose-D_z5kDo_.js","./assets/pose.worker-CDJwca1a.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BJkpyOFF.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/realHead-Zm50p3fB.js","./assets/relaySocket.worker-CKhbnwxv.js","./assets/render.worker-BcfOJfp8.js","./assets/rig-BsNGCh-3.js","./assets/rig-ByW38ohc.js","./assets/rig-Cw_30PT0.js","./assets/rig-DJqasmYE.js","./assets/rig-DWAA_ACq.js","./assets/rig-DXQj7yEW.js","./assets/rig-DiPsyNxz.js","./assets/rig-EsgTGoD0.js","./assets/rig-Zh4jGzz8.js","./assets/rig-laN6teK8.js","./assets/risenGraves-I2ZvaYMm.js","./assets/robes-BzkNC4gu.js","./assets/rolldown-runtime-DK3Fl9T5.js","./assets/roomBuild.worker-BGz_b2fi.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rootmother-DR8yUT5_.js","./assets/rootmother-XgsGyIfz.js","./assets/rowSurface-DkbesOrm.js","./assets/ruinsBuild.worker-zMbRDGj5.js","./assets/rustCalls-srBtTECp.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-x9SCK6UQ.js","./assets/schedule-BCs3PG4a.js","./assets/sculpt.worker-DZhxk8P2.js","./assets/sdf-CXNjCMlG.js","./assets/seams-0JfgpOLq.js","./assets/sentinel-copvYUU3.js","./assets/shaders-DRoe0mXK.js","./assets/simplify.worker-BnNelaRk.js","./assets/skills-BFyokuyQ.webp","./assets/skin.worker-CUBwVrxH.js","./assets/skinGl.worker-CK_TvxNk.js","./assets/skulls-Mog0jZfR.js","./assets/sky-DGJ09zAW.webp","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-CN76R7QT.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/squareRead.worker-Cj2e11dz.js","./assets/stag-IC_9xrmi.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-BhH5bxpN.js","./assets/sword-pLFT81P1.webp","./assets/teeth-BSBsuNlG.js","./assets/tempest-BL5GadRI.webp","./assets/textures-Dat4SJUk.js","./assets/thornheart-DD4rETqd.js","./assets/timers-_BtBuTzY.js","./assets/tines-4JqageNS.js","./assets/treant-BsC15u04.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-2XihATfR.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-DeY-ZAWr.js","./assets/villagePrebuild.worker-C-r1enXx.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-Cb5zqxdb.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-BNYP0F4S.js","assets/breadOven-ZHzmdBaP.js","assets/cellarRooms-D8dcJSXF.js","assets/clothes.worker-D6qzYJYA.js","assets/donkey.worker-CU9Oc0Iv.js","assets/gardenStone-CXB7pHv1.js","assets/highRooms-qCJ69HkM.js","assets/ink-CQtBIKaR.js","assets/keepMaps-y2rDRaEd.js","assets/keepRoom-zE8plxs4.js","assets/portrait.worker-CcCWREJH.js","assets/room-BLS2NhsI.js","assets/scenery.worker-xxvh7_16.js","assets/smallRooms-Bzs2oaL3.js","assets/solarWork-DdmgRTyV.js","assets/starPieces-DD6RxHRJ.js","assets/wardGround.worker-B6wyZpJb.js","assets/wardPaint.worker-iKQPWXhQ.js","assets/wardPrep.worker-CL-BtZec.js","assets/wheel-Dtt2i92e.js"]);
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

// a preview taken down (scripts/previewGone.ts): 404 or 410 for the page, on a preview's own host alone
const PREVIEW_HOST = /^(?:pr-\d+|c-[0-9a-f]{12})\.ls\.wellscoped\.dev$/;
const GONE = [404, 410];
const GONE_PAGE = "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"robots\" content=\"noindex\">\n<title>Preview gone - Last Stand</title>\n<style>\n  :root { color-scheme: dark; }\n  body {\n    margin: 0;\n    min-height: 100vh;\n    display: grid;\n    place-items: center;\n    background: #050303;\n    color: #d8d4c8;\n    font: 16px/1.5 system-ui, sans-serif;\n  }\n  main { max-width: 34rem; padding: 2rem 1rem; text-align: center; }\n  h1 { margin: 0 0 .5rem; font-size: 1.5rem; }\n  a { color: #e8c372; }\n</style>\n</head>\n<body>\n<main id=\"preview-gone\">\n  <h1>This preview is gone</h1>\n  <p>@WHY@</p>\n  <p><a href=\"https://last-stand.cc/play\">Play Last Stand</a></p>\n</main>\n<script>\n  (() => {\n    const until = Date.now() + 120000;\n    const look = async () => {\n      const answer = await fetch(location.href, { method: 'HEAD', cache: 'no-store' }).catch(() => null);\n      if (answer && answer.ok) location.reload();\n      else if (Date.now() < until) setTimeout(look, 5000);\n    };\n    setTimeout(look, 5000);\n  })();\n</script>\n</body>\n</html>\n";

async function previewGone(answer) {
  if (!PREVIEW_HOST.test(location.hostname) || !GONE.includes(answer.status)) return false;
  // (a preview still up answers 404 too, for a path it never had: its root says which)
  const root = await soon(fetch(SCOPE, { cache: 'no-store' }));
  return !!root && GONE.includes(root.status);
}

function gonePage(answer) {
  const pr = /^pr-(\d+)/.exec(location.hostname);
  const why = pr ? 'PR #' + pr[1] + ' was merged or closed, so its preview was taken down. '
      + 'If it was only just updated, the new build opens here once it is up.'
    : 'It was a build of one commit, kept for a while and then taken down.';
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };
  return new Response(GONE_PAGE.replace('@WHY@', why), { status: answer.status, headers });
}

// The host is this preview's alone, so every cache on it goes, and the worker after them. The player's saves stay (a PR
// opened again is served at the same host).
async function forgetPreview() {
  for (const name of await caches.keys()) await caches.delete(name);
  const stores = ["last-stand-kept","last-stand-village","last-stand-guide"].map((name) => new Promise((done) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = request.onerror = done;
  }));
  // (a store still open in a page of the saved build goes once that closes: the page this one takes the place of, soon;
  // another tab's isn't waited for)
  await Promise.race([Promise.all(stores), new Promise((res) => setTimeout(res, 10000))]);
  await self.registration.unregister();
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
    || /\.(webm|mp3)$/.test(pathname) || /\/people\.(base|face)-[^/]*\.bin$|\.(person|dress)-[^/]*\.bin$|\/people_bg-[^/]*\.wasm$/.test(pathname) || CASTLE.has(pathname.slice(SCOPE.length));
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
