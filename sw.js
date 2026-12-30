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
const CACHE = OWN + 'dd714591d38b';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/armor-C2f7lTQL.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-BgCphzba.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-BkiANAP2.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-C8ARDu_n.js","./assets/body-CsVJ6I3Y.js","./assets/book-BwKjTJ1Z.js","./assets/boot-axf49Hg6.js","./assets/bottleLabels-DD8XHcQr.js","./assets/braid-BndJG5lk.js","./assets/brute-5x9LsCM8.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-Ch12ZU7l.js","./assets/bulwark-browser-d5e0705a89522691.js","./assets/bulwark_bg-Dp72webW.wasm","./assets/bustStone.worker-Z5S9dfcl.js","./assets/cantor-BFOYe7Xw.js","./assets/castleRoof-IHU91e4t.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-DTsjKkSH.js","./assets/chairFieldGate-UEoQA6Wn.js","./assets/chairFieldGo-K7Q5Ae3i.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-Cxoz6ZKJ.js","./assets/chessFurniture-B0tBkLx1.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-C5gjkKYq.js","./assets/cloth-Dts4MVD7.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-HteORgDQ.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-D6qYVugr.js","./assets/colossus-B5ybrnt8.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-BQX8xjjC.js","./assets/crystals-VxD7UT16.js","./assets/decorWorker-BujRwCfV.js","./assets/deepstone-BYG33VQi.js","./assets/deepstone-CrHebFiA.js","./assets/deepstone-CrkbFCgd.js","./assets/detail-wLlrPMAL.js","./assets/digits-Bsnki9t-.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-BWQIpt55.js","./assets/drapes-CMPdI7uU.js","./assets/drawn-CAGJsXSq.js","./assets/drawn-t9OxWSYY.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-B_906ivd.js","./assets/eyes-uVnyVk6c.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/floaters-BN7QRmXu.js","./assets/folkHead-BsxO3YkQ.js","./assets/folkWork-BliZyzuC.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-DDLMPjt0.js","./assets/forged-DGopbVAg.js","./assets/fungi-D84Wlq_n.js","./assets/furnitureBuild.worker-BMMfIm3l.js","./assets/furnitureKit-vm5K9J7d.js","./assets/furniturePack-DAjfniY8.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-BaPoYz_5.js","./assets/growth-BYrtnbQL.js","./assets/growth-D_aKHkfR.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-BEuGQfWO.js","./assets/hands-CHpNVzKP.js","./assets/hands-c1XUryZ6.js","./assets/hands.worker-DI1WCQvC.js","./assets/hedgeward-rL65govl.webp","./assets/heroBody-BsiGoV8K.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-Bzx-SK-O.js","./assets/homeCarving-Dh6kOWMu.js","./assets/homeLoft-Q3rgtpfH.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-tj8hrpCQ.js","./assets/index-4bx3jjDW.js","./assets/index-DOZYFvwq.css","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-C0fXr7x0.js","./assets/joineryKit-CF0Jgz05.js","./assets/joineryKit-DugUTJ66.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-0_IKEPku.js","./assets/laid-CTMvoYZI.js","./assets/library-ftxq1ctb.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-D_MPjOy9.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-mdRAaSIb.js","./assets/merchant-CSZ6rcld.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-FXgPDg7Z.js","./assets/navigation-Cuv2xa1L.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-DZ-CYPgg.js","./assets/pbr.worker-CtTcxeQx.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pieceNamed-DnobiHDZ.js","./assets/pieces-1Ld8zcle.js","./assets/pieces-8qts8v_b.js","./assets/pieces-B5xF7CJu.js","./assets/pieces-B7ewUGSr.js","./assets/pieces-BAJjMe-V.js","./assets/pieces-BCXssKF_.js","./assets/pieces-BCyVpaM0.js","./assets/pieces-BSWGJTGn.js","./assets/pieces-BZC4KBnY.js","./assets/pieces-BfTWe-fT.js","./assets/pieces-BihQ-HEp.js","./assets/pieces-BnjX-5ov.js","./assets/pieces-Bz0z58rl.js","./assets/pieces-Bz55Kfhl.js","./assets/pieces-CGrhKSkc.js","./assets/pieces-CIUfgZ0h.js","./assets/pieces-CKngBLBz.js","./assets/pieces-CXFMFRx-.js","./assets/pieces-CcXcYD0_.js","./assets/pieces-CdtWtnKU.js","./assets/pieces-CjYCWy7u.js","./assets/pieces-DAvicOyh.js","./assets/pieces-DBC6WN4s.js","./assets/pieces-De6vI13q.js","./assets/pieces-Jg4Noe42.js","./assets/pieces-N7tSMimy.js","./assets/pieces-OrgQrI2j.js","./assets/pieces-SmyTNGZD.js","./assets/pieces-WF9XClp2.js","./assets/pieces-WjfZAOGu.js","./assets/pieces-jpZrVvID.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-BnUk4rJX.js","./assets/plates-CHsHiGr_.js","./assets/plates-D_tBeknD.js","./assets/play-N56lV03e.js","./assets/play-icBPaqiq.css","./assets/portraitMatte.worker-D9p4HiXW.js","./assets/pose-BrzvXHuN.js","./assets/pose.worker-BGqHn6x8.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-C9hHmtfx.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-BAR55qT6.js","./assets/records-nV6Yns97.js","./assets/relaySocket.worker-D5HDw6zb.js","./assets/renderer.worker-aeG6Djiw.js","./assets/rig-8oU-yb3a.js","./assets/rig-B5zUmGn2.js","./assets/rig-BatGnXs3.js","./assets/rig-Bgfh8bD7.js","./assets/rig-CCIBPLwS.js","./assets/rig-CZXi4ras.js","./assets/rig-CoAPrJfr.js","./assets/rig-DXnbYT0N.js","./assets/rig-PkDcMyUK.js","./assets/rig-RPyMrr4v.js","./assets/rig-YESu49WV.js","./assets/risenGraves-DcRm4161.js","./assets/robes-B-PfxiPQ.js","./assets/robes-BF7Zx5qJ.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-l8sPMdwa.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-BeZzR3ax.js","./assets/rooms-C5gtBo5-.js","./assets/rootmother-BeKa6FFb.js","./assets/rootmother-DZyks5Zd.js","./assets/rowSurface-BFH381ho.js","./assets/ruinsBuild.worker-CTFssYvS.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-B9dZBE3G.js","./assets/sculpt.worker-BOPOhriS.js","./assets/sdf-B--QhixB.js","./assets/sdf-DPwFmr5a.js","./assets/sdf-Doffpuvz.js","./assets/seams-BTfRQh0I.js","./assets/seams-BXGcE6Za.js","./assets/sentinel-DDr9zapJ.js","./assets/shapes-BlvxiwUy.js","./assets/shapes-CeTky0XR.js","./assets/shapes.worker-B12yHrEx.js","./assets/sheetAside-C7vVmhMl.js","./assets/simplify.worker-tOB0ARr4.js","./assets/simplifyIndex-_WmNoR3u.js","./assets/skills-MZpklEuE.webp","./assets/skulls-BdPxrn9x.js","./assets/sky-DGJ09zAW.webp","./assets/smith-BAxUyrww.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-D5v2jUis.js","./assets/sockets-Q9kEBlJt.js","./assets/solids-CKoor1Oz.js","./assets/spikes-Och0c0Xi.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-DmsIZrEW.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-aSshqDZ3.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/sword-pLFT81P1.webp","./assets/tavern-BwS7apEE.js","./assets/tavern-DyPNI5me.js","./assets/teeth-BfnYiGUF.js","./assets/teeth-Bk1LRUII.js","./assets/tempest-BL5GadRI.webp","./assets/textures-COHGYWvh.js","./assets/thornheart-DAo2enU9.js","./assets/timers-_BtBuTzY.js","./assets/tines-CEA26aUU.js","./assets/treant-uwWkB9I5.js","./assets/trialsDeep-B2WTFrJt.js","./assets/trinkets-A-ytU_yu.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-BMYpcsqc.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-BrUcOofw.js","./assets/villagePrebuild.worker-BMyTVw2f.js","./assets/villageSheet.worker-Jt5weujq.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-YjV_YC6y.js","./assets/wardPrep-BTi4fSbL.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-B5VyRayd.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-BScaldMe.js","assets/breadOven-BJ4thm9L.js","assets/cellarRooms-CYhQGqBt.js","assets/clothes.worker-CHqYziSw.js","assets/gardenStone-Bj3oLy8K.js","assets/highRooms-bd8WdlAN.js","assets/keepMaps-gkVIL4kz.js","assets/keepRoom-ClwzQKOA.js","assets/portrait-FT0Obmpc.js","assets/portrait.worker-DJReone3.js","assets/room-vOmchWVU.js","assets/scenery.worker-kV0hNgCn.js","assets/sheet-Boueb_gx.js","assets/sheet.worker-CJ_IP47P.js","assets/smallRooms-d12D30uh.js","assets/solarWork-CJJpVy4i.js","assets/starPieces-GX2YKkeE.js","assets/wardGround.worker-CIkIN84V.js","assets/wardPaint.worker-DcQRF1uh.js","assets/wardPrep.worker-ylV_-C9V.js"]);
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
