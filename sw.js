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
const CACHE = OWN + '3ca72f8f0dcb';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/armor-R7SFa5Nw.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-DgWZ21IC.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-DBgO4iBk.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-Bz-_B51H.js","./assets/body-CU6j2VKu.js","./assets/book-TENEUBMM.js","./assets/boot-CXv_cW8c.js","./assets/bottleLabels-uzG8tD5K.js","./assets/braid-BQbPdIHY.js","./assets/brute-CUGN7fcF.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-CsXRSVWL.js","./assets/bulwark-browser-d5e0705a89522691.js","./assets/bulwark_bg-feOdfH76.wasm","./assets/bustStone.worker-CCQLKlDW.js","./assets/cantor-DlMfqnvU.js","./assets/castleRoof-BsSCpn5n.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-DTsjKkSH.js","./assets/chairFieldGate-UEoQA6Wn.js","./assets/chairFieldGo-BAmZP1bB.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-FuaLvgvo.js","./assets/chessFurniture-CD9lbEUQ.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-aVWHKvga.js","./assets/cloth-c_jpBR5A.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-DDPUY712.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-FYHnpgLG.js","./assets/colossus-B9p4XDHP.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-VxD7UT16.js","./assets/crystals-ZB5AbeTz.js","./assets/decorWorker-bTf_ortp.js","./assets/deepstone-7LU8aIfl.js","./assets/deepstone-BZZABeLt.js","./assets/deepstone-DIJTPIaj.js","./assets/detail-wLlrPMAL.js","./assets/digits-Dg-evh9V.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-DYJ5fyn4.js","./assets/drapes-cz5dw7kF.js","./assets/drawn-DOzaVAz0.js","./assets/drawn-zr6zSp7q.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-BHcJ5uYD.js","./assets/eyes-uVnyVk6c.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/floaters-FJAfLQ-T.js","./assets/folkHead-DqYPttr3.js","./assets/folkWork-_AAFtENe.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-CPp_Qkou.js","./assets/forged-iLqdMnPV.js","./assets/fungi-CUNlxDSo.js","./assets/furnitureBuild.worker-CSf7GMYm.js","./assets/furnitureKit-BL1nmtCi.js","./assets/furniturePack-DYu6PAlX.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-DAgM_La5.js","./assets/growth-BUr1xXvg.js","./assets/growth-Cl81opRq.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-BsDCz_Ho.js","./assets/hands-DSOCYMrn.js","./assets/hands-skppjOgJ.js","./assets/hands.worker-BEWwRs4c.js","./assets/hedgeward-rL65govl.webp","./assets/heroBody-BkonjcXX.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-C_lDRvg6.js","./assets/homeCarving-D-lqIfJi.js","./assets/homeLoft-D_81wYWt.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-tj8hrpCQ.js","./assets/index-4bx3jjDW.js","./assets/index-DOZYFvwq.css","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-7trFsXI5.js","./assets/joineryKit-B-JjPmPM.js","./assets/joineryKit-CUPhmnv2.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-C1Yurr6T.js","./assets/laid-CyRIC6H2.js","./assets/library-BsZgCxCv.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-CtZaWNI0.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-mdRAaSIb.js","./assets/merchant-j2QBCbzl.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-BaZZVqwz.js","./assets/navigation-BYst38U6.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-CxNO5BrG.js","./assets/pbr.worker-CtTcxeQx.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pieceNamed-Bv3Ht_J0.js","./assets/pieces-7j5C-21S.js","./assets/pieces-B4QRWYFL.js","./assets/pieces-B6XD3p8d.js","./assets/pieces-BGMYrDjy.js","./assets/pieces-BHSm8tQn.js","./assets/pieces-BVCo3DVC.js","./assets/pieces-BbjNXSNs.js","./assets/pieces-BeaQqdZ9.js","./assets/pieces-BmkEWUfq.js","./assets/pieces-BsHB4yIv.js","./assets/pieces-BvfIi14k.js","./assets/pieces-C17ntY5P.js","./assets/pieces-CHfc754Z.js","./assets/pieces-CHkAZ2Ji.js","./assets/pieces-CNSsQSJI.js","./assets/pieces-CiRNIYrr.js","./assets/pieces-D3CYw-ea.js","./assets/pieces-DJkiI7Od.js","./assets/pieces-DKItOQdy.js","./assets/pieces-DOC3yZ5B.js","./assets/pieces-DYMMgPf5.js","./assets/pieces-DdMqXZX0.js","./assets/pieces-DhFmxrxZ.js","./assets/pieces-Di7CSjoy.js","./assets/pieces-Y5GaE6n4.js","./assets/pieces-__JCsc72.js","./assets/pieces-aID04zIR.js","./assets/pieces-lFM38pQW.js","./assets/pieces-scYnqliP.js","./assets/pieces-wZ9ncvfB.js","./assets/pieces-zKrA6QK4.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-CEOSeb4j.js","./assets/plates-B_kQNOkC.js","./assets/plates-LERVXV5B.js","./assets/play-Cess_MZG.js","./assets/play-ybotENNY.css","./assets/portraitMatte.worker-D8uhBrkZ.js","./assets/pose-khUAvXmI.js","./assets/pose.worker-D-RcRL-e.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BF_Auz5P.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-CuB3y7tz.js","./assets/records-Dqyu4JNo.js","./assets/relaySocket.worker-D5HDw6zb.js","./assets/renderer.worker-D-Xu7ztk.js","./assets/rig-3nYzun_d.js","./assets/rig-BHNiYgm7.js","./assets/rig-Bgfh8bD7.js","./assets/rig-CCIBPLwS.js","./assets/rig-CH-7GGmn.js","./assets/rig-CZXi4ras.js","./assets/rig-CoAPrJfr.js","./assets/rig-DXnbYT0N.js","./assets/rig-IoN_KMSf.js","./assets/rig-PkDcMyUK.js","./assets/rig-RPyMrr4v.js","./assets/risenGraves-DmeBgPpy.js","./assets/robes-BMG26y0O.js","./assets/robes-J4PmQIUN.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-CeewiPds.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-HwrOV-ed.js","./assets/rooms-cBikDs77.js","./assets/rootmother-COXK_WdT.js","./assets/rootmother-D5CAbDco.js","./assets/roundTop-C1kLa4MC.js","./assets/rowSurface-BFH381ho.js","./assets/ruinsBuild.worker-w9UYQdZs.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-BSGiO6Ig.js","./assets/sculpt.worker-DuwCcmGn.js","./assets/sdf-B--QhixB.js","./assets/sdf-CSOJPJ-9.js","./assets/seams-BEdJPa8l.js","./assets/seams-C7mYzlpj.js","./assets/sentinel-LpQdku3o.js","./assets/shapes-CFbWo_Lb.js","./assets/shapes-ZT0wnl2T.js","./assets/shapes.worker-CBo8QmZU.js","./assets/sheetAside-BrFpRqmA.js","./assets/simplify.worker-Csdcsq_R.js","./assets/simplifyIndex-4GK_eAGt.js","./assets/skills-MZpklEuE.webp","./assets/skulls-Dc24nxhP.js","./assets/sky-DGJ09zAW.webp","./assets/smith-Bc7hm9Xp.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-B9QRthFs.js","./assets/sockets-D38Xh-qK.js","./assets/solids-DVjeneZr.js","./assets/spikes-z5i9AKyx.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-icWNKdOJ.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-C14DnDkL.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/sword-pLFT81P1.webp","./assets/tavern-BBvJiA4D.js","./assets/tavern-CyYj2mTk.js","./assets/tavernThings-NSJUjRdf.js","./assets/teeth-Dxrl5GzB.js","./assets/teeth-chLwCE-G.js","./assets/tempest-BL5GadRI.webp","./assets/textures-COHGYWvh.js","./assets/thornheart-B5wKUCGa.js","./assets/timers-_BtBuTzY.js","./assets/tines-AL4ThYAk.js","./assets/treant-D-b_m5GL.js","./assets/trialsDeep-CoK4vCn0.js","./assets/trinkets-vpgHxNvq.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-D0-SmFGI.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-Gy9UTAQB.js","./assets/villagePrebuild.worker-DalkdQX_.js","./assets/villageSheet.worker-CuIRjvLy.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-BoYbxynr.js","./assets/wardPrep-CI_iRLJ_.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-BnsiPdMK.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-CqgmSSr1.js","assets/breadOven-CTKpkPjC.js","assets/cellarRooms-7RsODM5e.js","assets/clothes.worker-C0iDZxUq.js","assets/gardenStone-SSeIPjY2.js","assets/highRooms-DghAkTXu.js","assets/keepMaps-i57wuHnz.js","assets/keepRoom-DCzwBA9H.js","assets/portrait-BkhDu9fO.js","assets/portrait.worker-BrQ7ti4j.js","assets/room-BwAyrjJd.js","assets/scenery.worker-DBj7Ihnh.js","assets/sheet-BZ3sHN9u.js","assets/sheet.worker-Di7Cb0JB.js","assets/smallRooms-BTSiB5KP.js","assets/solarWork-RXw5iK62.js","assets/starPieces-C4XRkL9s.js","assets/wardGround.worker-pOf7Gvn0.js","assets/wardPaint.worker-gN2c8chz.js","assets/wardPrep.worker-D6oUDOs0.js"]);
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
    || /\.(webm|mp3)$/.test(pathname) || /\/(?!(?:warrior|mage|ranger)\.person-)[^/]*\.(person|dress)-[^/]*\.bin$/.test(pathname) || CASTLE.has(pathname.slice(SCOPE.length));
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
