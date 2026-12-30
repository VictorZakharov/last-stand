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
const CACHE = OWN + '1d85a1371a85';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-CTLcDzCQ.js","./assets/barSculpt.worker-Bj73dHw2.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-BV3R98X3.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-Cst314KV.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/brute-CYuaXyZ_.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-j2oYQzoO.js","./assets/bulwark_bg-s9OyoPmZ.wasm","./assets/bustStone.worker-CWFRfdnQ.js","./assets/cantor-DqEMgD8i.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-u6HZPCpN.js","./assets/chairFieldGate-CA65gBJu.js","./assets/chairFieldGo-C8YZWHpN.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-DaSeKswc.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/client-u0MrefJa.js","./assets/clock-BT4DDNCO.js","./assets/cloth-C4xJ3MZd.js","./assets/clusterLevels.worker-DrC2vt0j.js","./assets/clusterize.worker-BCtVFfCx.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-BkAS7HeK.js","./assets/colossus-CpSJcF1Z.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-B7l3Qexd.js","./assets/deepstone-CsGSSC3V.js","./assets/deepstone-DfoA5Gq6.js","./assets/deepstone-baVEePKD.js","./assets/detail-DhyFvM8f.js","./assets/drapes-IN97vdyC.js","./assets/drawn-mO8qNLig.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-B8oGJa2a.js","./assets/eyes-B7qiSInE.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-pJ_F3HO-.js","./assets/floaters-DNvKgPLI.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-COlZ1azd.js","./assets/furnitureBuild.worker-CXX2CEnl.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-Bx9wzG3r.js","./assets/glacialNova-BrJO0T66.webp","./assets/gpu.worker-rgwZd0_S.js","./assets/grow.worker-Dp5G6v78.js","./assets/growth-BVnu6vod.js","./assets/handShape.worker-CA1V64lC.js","./assets/hands-QyVZAUf9.js","./assets/hands.worker-CxAU5wYm.js","./assets/head-BIhqOq6o.js","./assets/head.worker-CWng9zTl.js","./assets/hedgeward-rL65govl.webp","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BCG7MDkf.js","./assets/hollowStar-_7zB_xUM.webp","./assets/hullTree.worker-DPqRLV_b.js","./assets/ik-DKwKXFmv.js","./assets/index-4bx3jjDW.js","./assets/index-DOZYFvwq.css","./assets/ironBellow-CMXd79pR.webp","./assets/known-lands-PBjxnE1V.webp","./assets/laid-DDGhITb6.js","./assets/lifethread-B3zYEhQr.webp","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/meshLoad-BBjHRv4j.js","./assets/meshopt_simplifier-FADm5c1E.js","./assets/minimapBezel.worker-BT6FNdQM.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/navigation-CeiG9s_t.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/pbr.worker-COiisned.js","./assets/people-CstWhZ4I.js","./assets/perfClock-BmZjG14p.js","./assets/pieceNamed-BhArEydn.js","./assets/pieces-AE5rP8xY.js","./assets/pieces-BD0H3OEy.js","./assets/pieces-BIVy-7_9.js","./assets/pieces-BSSA1hmN.js","./assets/pieces-C3WhZcvB.js","./assets/pieces-C7ojbIV7.js","./assets/pieces-C7yCXM-D.js","./assets/pieces-CCnkgjV5.js","./assets/pieces-CL2LqMd3.js","./assets/pieces-CcCXGBDc.js","./assets/pieces-CjmHjm28.js","./assets/pieces-Vin7AxBF.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-C3oWCECu.js","./assets/plates-CX5uwcst.js","./assets/play-BhXEf1CS.css","./assets/play-DyE-wNw9.js","./assets/portraitMatte.worker-xR0V1pS7.js","./assets/pose-CiTpOROf.js","./assets/pose.worker-BQMn0HUW.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BPqxhAFh.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-Cs9nxrbD.js","./assets/relaySocket.worker-CKhbnwxv.js","./assets/render.worker-Ds5BhFq1.js","./assets/rig--JKbuUn5.js","./assets/rig-B8T_tOm3.js","./assets/rig-BJm94u_a.js","./assets/rig-CsCAWgWI.js","./assets/rig-CsdSTi6V.js","./assets/rig-DDkwcB06.js","./assets/rig-DSxSmV9w.js","./assets/rig-DlG27GG4.js","./assets/rig-Kq7Vz4St.js","./assets/rig-XBNKZExL.js","./assets/risenGraves-BHkzVvsD.js","./assets/robes-CxVjlVe6.js","./assets/rolldown-runtime-DK3Fl9T5.js","./assets/roomBuild.worker-BE14KpMs.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rootmother-CXSVw0h2.js","./assets/rootmother-Xx_VTurr.js","./assets/rowSurface-Dbiy5pRO.js","./assets/ruinsBuild.worker-D7eNaXLV.js","./assets/rustCalls--f0-6QLa.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-1CuLLfcl.js","./assets/schedule-BCs3PG4a.js","./assets/sculpt.worker-BqYfXfV8.js","./assets/sdf-C9WhHeQu.js","./assets/seams-BAy130a-.js","./assets/sentinel-B9LeB4ck.js","./assets/shaders-DQLheQZX.js","./assets/simplify.worker-BnNelaRk.js","./assets/skills-MZpklEuE.webp","./assets/skin.worker-CVp-JD0_.js","./assets/skinGl.worker-CObtvp6H.js","./assets/skulls-DgyJI9jw.js","./assets/sky-DGJ09zAW.webp","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-aL-MbyNj.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/squareRead.worker-Cj2e11dz.js","./assets/stag-DR0LRQeA.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-BhH5bxpN.js","./assets/sword-pLFT81P1.webp","./assets/teeth-DZ9gzSP9.js","./assets/tempest-BL5GadRI.webp","./assets/textures-ClFi0XLR.js","./assets/thornheart-BucAa-hM.js","./assets/timers-_BtBuTzY.js","./assets/tines-B6ztUeWi.js","./assets/treant-CBErd8B-.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-DtDC0Nib.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-D8m0rajE.js","./assets/villagePrebuild.worker-NyNE2cWO.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-D9fmjzU6.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-CNs0zCY5.js","assets/breadOven-CNrWVRAp.js","assets/cellarRooms-C6ZKowsL.js","assets/clothes.worker-CAIxDpn-.js","assets/donkey.worker-CU9Oc0Iv.js","assets/gardenStone-INvdi476.js","assets/highRooms-CGV1akkC.js","assets/ink-D1LHP_7k.js","assets/keepMaps-Pl2NBnC2.js","assets/keepRoom-Z8pXBwX7.js","assets/portrait.worker-XkPgC-XM.js","assets/room-DTF2xbUf.js","assets/scenery.worker-C6E2AItO.js","assets/smallRooms-0RUyAxfi.js","assets/solarWork-H9mszMwA.js","assets/starPieces-AjNbnli0.js","assets/wardGround.worker-B6wyZpJb.js","assets/wardPaint.worker-CI2-wkyy.js","assets/wardPrep.worker-B-Ddf5be.js","assets/wheel-CjsqsTZg.js"]);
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
