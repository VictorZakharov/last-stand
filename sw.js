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
const CACHE = OWN + '9d0d1dcb192f';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-DK9Xh3pR.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-DDgpl7V_.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-BqZeRuZX.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-BzLn07ac.js","./assets/body-BrU2KQLg.js","./assets/book-BULhiuHn.js","./assets/bottleLabels-Dp7LB4Vm.js","./assets/braid-BSB5_tav.js","./assets/brute-BnInhOR7.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-Ch12ZU7l.js","./assets/bulwark-browser-d5e0705a89522691.js","./assets/bulwark_bg-Dp72webW.wasm","./assets/bustStone.worker-DM9LIXMT.js","./assets/cantor-CUigwqd1.js","./assets/castleRoof-D8NrwNfE.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-BvtcewiW.js","./assets/chairFieldGate-DWZY3mKQ.js","./assets/chairFieldGo-C_JukNK7.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-BuarnaXP.js","./assets/chessFurniture-DLY9FFj0.js","./assets/chessKnight-BAXn_tXU.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-Bg1Jzm4j.js","./assets/cloth-BxP1Y-TW.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-HteORgDQ.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-CfRSNxGu.js","./assets/colossus-ism4tbBp.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-91Ib1iHi.js","./assets/crystals-C9B4XJ-D.js","./assets/decorWorker-iGp483fo.js","./assets/deepstone-DISmllNJ.js","./assets/deepstone-D_wu16mZ.js","./assets/deepstone-DbUi4vPh.js","./assets/detail-Dvro0KPp.js","./assets/digits-CVldzI3G.js","./assets/donkey.worker-DZkpUezF.js","./assets/drapes-0ojPn8wL.js","./assets/drapes-CiMhawZB.js","./assets/drawn-CIPcDxUO.js","./assets/drawn-CaXIf3UA.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-Cn89DesX.js","./assets/eyes-DpIlOj31.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/floaters-B2-2bIAc.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-CmyOngpQ.js","./assets/forged-RSAbtYSb.js","./assets/fungi-XfU9fws_.js","./assets/furnitureBuild.worker-CAdcqHIg.js","./assets/furnitureKit-C0DlSYj7.js","./assets/furniturePack-CWJ7Io26.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-BlsbS2nh.js","./assets/growth-BjVyUSAl.js","./assets/growth-DlzZDl29.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-BprrvT6Y.js","./assets/hands-M_HUzi-n.js","./assets/hands.worker-D5DQ_KRe.js","./assets/head-ZyMSSHO9.js","./assets/head.worker-lz4XhJ6Z.js","./assets/hedgeward-rL65govl.webp","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-Di2wNT-j.js","./assets/homeCarving-CFkHCeJy.js","./assets/homeLoft-CqKefK8Y.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-nWyO-rDv.js","./assets/index-4bx3jjDW.js","./assets/index-DOZYFvwq.css","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-BEqNrVtq.js","./assets/joineryKit-BS1ULrEz.js","./assets/joineryKit-u-cCoLv4.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-BNNkDkJz.js","./assets/laid-Dx1qpVzA.js","./assets/library-C8vFzfNh.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-C_R832Ne.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/merchant-D6WHxva2.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-DMyR-RR2.js","./assets/navigation-BW3y0W1P.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-DfrpoWd8.js","./assets/pbr.worker-B-VeAfkv.js","./assets/people-CstWhZ4I.js","./assets/perfClock-CB53HPJi.js","./assets/pieceNamed-DdziwR1c.js","./assets/pieces-3d6XlX45.js","./assets/pieces-BE5_os-b.js","./assets/pieces-BLMNdPCY.js","./assets/pieces-BS7vjmdF.js","./assets/pieces-Bic8EeYW.js","./assets/pieces-BpxIg1Ii.js","./assets/pieces-ByTEmoCf.js","./assets/pieces-BzF1oJvE.js","./assets/pieces-CD1R1FpV.js","./assets/pieces-CDN_ieGC.js","./assets/pieces-CD_wdKFs.js","./assets/pieces-CHAGq6yQ.js","./assets/pieces-C_pf3CWL.js","./assets/pieces-CdTjkPTo.js","./assets/pieces-CekO23KI.js","./assets/pieces-Cu8yrUWa.js","./assets/pieces-D01rQThn.js","./assets/pieces-D1E7y7Gj.js","./assets/pieces-D3d2vqVI.js","./assets/pieces-D4lunCkW.js","./assets/pieces-D6gx7V9G.js","./assets/pieces-DCVbrpab.js","./assets/pieces-DfdKYjxJ.js","./assets/pieces-Dh8iFwEv.js","./assets/pieces-DjV0qx-s.js","./assets/pieces-DrJ7Hfd6.js","./assets/pieces-J_Hyun_R.js","./assets/pieces-KuuMLcoe.js","./assets/pieces-RRq-LlYW.js","./assets/pieces-ftMMNWIQ.js","./assets/pieces-pcbzH_pX.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-DlWXnF9S.js","./assets/plates-Bypb5yLB.js","./assets/plates-DTyzj8Td.js","./assets/play-B73-_--R.js","./assets/play-icBPaqiq.css","./assets/portraitMatte.worker-D9p4HiXW.js","./assets/pose-_ppSwuAJ.js","./assets/pose.worker-D0W5HwFC.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BXv0ZBZm.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-DoC57xiJ.js","./assets/records-BAgz_EMH.js","./assets/relaySocket.worker-D5HDw6zb.js","./assets/renderer.worker-aeG6Djiw.js","./assets/rig-BGx7B3nj.js","./assets/rig-BfW578yB.js","./assets/rig-BiBmPQbB.js","./assets/rig-CSPa3x6x.js","./assets/rig-CwQ4CyEv.js","./assets/rig-D2DO7RQJ.js","./assets/rig-DbNO_wCj.js","./assets/rig-U2AfSE9B.js","./assets/rig-mTmJTPs_.js","./assets/rig-raFX4VS4.js","./assets/rig-zYupkavR.js","./assets/risenGraves-D32n5Abb.js","./assets/robes-BshWhIpU.js","./assets/robes-DEwBV_EQ.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-CIbuIH6l.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-BvueARdP.js","./assets/rooms-qBAx1XLw.js","./assets/rootmother-C2aZXqVz.js","./assets/rootmother-nFhaBWel.js","./assets/rowSurface-BSDyvccN.js","./assets/ruinsBuild.worker-BInsaD3W.js","./assets/rustCalls-BFQ8jICb.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-ddUr6S-R.js","./assets/sculpt.worker-Bg9xolG1.js","./assets/sdf-CdMiDxDQ.js","./assets/sdf-CuS_U6Ul.js","./assets/sdf-Uuq-fd3q.js","./assets/seams-2DVjePyP.js","./assets/seams-3F5Yxzj2.js","./assets/sentinel-CzcWclwV.js","./assets/shaders-BuwdJtnM.js","./assets/shapes-CX_HfsBN.js","./assets/shapes.worker-B12yHrEx.js","./assets/sheetAside-DvH6J-rU.js","./assets/simplify.worker-tOB0ARr4.js","./assets/skills-MZpklEuE.webp","./assets/skulls-D5Nx1BL9.js","./assets/sky-DGJ09zAW.webp","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-CgLFaThP.js","./assets/sockets-D_nFUPKA.js","./assets/spikes-MffO5K6G.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-BaRhvuVX.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-PDrtE5mT.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/sword-pLFT81P1.webp","./assets/tavern-S6aWD6SQ.js","./assets/teeth-BS-Wgv6D.js","./assets/teeth-VyQmS9pj.js","./assets/tempest-BL5GadRI.webp","./assets/textures-ByDJXQD_.js","./assets/thornheart-lg6zzKoi.js","./assets/timers-_BtBuTzY.js","./assets/tines-jmieqr4O.js","./assets/treant-CnWA-49d.js","./assets/trialsDeep-CpePwnAs.js","./assets/trinkets-BzVDnWSm.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-ogrzzbMS.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-CvN3RgFV.js","./assets/villagePrebuild.worker-F4p01AWR.js","./assets/villageSheet.worker-BUj94BAj.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-DGBQj95N.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-BMPfogDB.js","assets/breadOven-CHNWcFvR.js","assets/cellarRooms-CSNN84cc.js","assets/clothes.worker-CJ7pYo3i.js","assets/gardenStone-DfTD1zPZ.js","assets/highRooms-DPJNuoyL.js","assets/keepMaps-D4Ap_Mew.js","assets/keepRoom-DNhvC8VG.js","assets/portrait.worker-CNtdzWWC.js","assets/room-C56bWOw1.js","assets/scenery.worker-vnFCwlwi.js","assets/sheet-CHmvsTIg.js","assets/sheet.worker-CLfbysEN.js","assets/smallRooms-DqihcxiO.js","assets/solarWork-B-x2r1_-.js","assets/starPieces-Cdk2JANR.js","assets/wardGround.worker-BgfA9LLR.js","assets/wardPaint.worker-CVIY4Tpa.js","assets/wardPrep.worker-CTVS_Fwp.js"]);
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
