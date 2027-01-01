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
const CACHE = OWN + '1b2a3155aab3';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/armor-BViIu6Kg.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-CQ3ZFs7t.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-BteNUbIS.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-Ca_yNkYt.js","./assets/body--RtDCGup.js","./assets/book-BFVk69to.js","./assets/boot-DLZV1oT6.js","./assets/bottleLabels-ZmSSF9A-.js","./assets/braid-gxDJB-Jk.js","./assets/brute-B2_rDFZl.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-DfjY8RdP.js","./assets/bulwark-browser-1a20568977b57222.js","./assets/bulwark_bg-Bvr2d4o4.wasm","./assets/bustStone.worker-82ZWNi0f.js","./assets/cantor-kUrhP_vv.js","./assets/castleRoof-BsSCpn5n.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-DTsjKkSH.js","./assets/chairFieldGate-UEoQA6Wn.js","./assets/chairFieldGo-lbTwVtOn.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-DuSMYVi_.js","./assets/chessFurniture-rnXxElnX.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-BB_C_Qbv.js","./assets/cloth-Dzfj3kWk.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-CXYbOrl3.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-Cj7nPtCW.js","./assets/colossus-lR3RIZLa.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-BgVcWY3j.js","./assets/crystals-VxD7UT16.js","./assets/decorWorker-zdYgkl6j.js","./assets/deepstone-B37eIgvB.js","./assets/deepstone-BaPoYwuc.js","./assets/deepstone-Di6H82Xe.js","./assets/detail-wLlrPMAL.js","./assets/digits-D3XeKL-5.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-C2lwLetM.js","./assets/drapes-CInKpjot.js","./assets/drawn-C_3JuZls.js","./assets/drawn-Cho-aPZy.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-DFj6-799.js","./assets/eyes-uVnyVk6c.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/floaters-CGEMG24j.js","./assets/folkHead-B4TUYPuh.js","./assets/folkWork-chMGdhgz.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-CzzvD9uk.js","./assets/forged-GyJoCbd7.js","./assets/fungi-D6tctVFh.js","./assets/furnitureBuild.worker-BY1HZa-G.js","./assets/furnitureKit-BiDsenbf.js","./assets/furniturePack-79tdT8pg.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-CurY_7cn.js","./assets/growth-ClURROHX.js","./assets/growth-D-YZGfhF.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-27ht4D-W.js","./assets/hands-DSzi0PHp.js","./assets/hands-DtFQyc6B.js","./assets/hands.worker-3S19UqLg.js","./assets/hedgeward-rL65govl.webp","./assets/hero-mage-CdIe2SeK.webp","./assets/hero-ranger-CJFyK5v1.webp","./assets/hero-warrior-suzb2KSH.webp","./assets/heroBody-Bf2VEYxM.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/heroes-CjOPr18Z.css","./assets/heroes-DqEp5OrU.js","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-BTe7TjdP.js","./assets/homeCarving-K9329kgv.js","./assets/homeLoft-CGo-Oc-W.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-C6wUrjmK.js","./assets/index-CMF6jkQO.js","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-Cg1xtoWy.js","./assets/joineryKit-CVvcVtSK.js","./assets/joineryKit-D_a_d9lO.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-CUlUQkD3.js","./assets/laid-Oz8VRzSm.js","./assets/landingGallery-kNETTQCo.js","./assets/landingPortrait-DNks9yqF.js","./assets/landingSmoke-CqgdOcRg.css","./assets/landingSmoke-jNn9G3ij.js","./assets/library-CdATo-Yl.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-yxavFzWl.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-mdRAaSIb.js","./assets/merchant-DkDPL6LT.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-BX6RTMyO.js","./assets/navigation-CXa0Uv4w.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-B3JgRtO2.js","./assets/pbr.worker-CtTcxeQx.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pictures-BJVJRleJ.css","./assets/pictures-DA6gjAoM.js","./assets/pieceNamed-DuvbEdbH.js","./assets/pieces--hkZ8Aqt.js","./assets/pieces-4xunaP0l.js","./assets/pieces-5Jxbaq9U.js","./assets/pieces-B0nOnFUm.js","./assets/pieces-BDW8DMXw.js","./assets/pieces-BDv0oAGJ.js","./assets/pieces-BFFjotOn.js","./assets/pieces-BKELBoy4.js","./assets/pieces-BWSro6we.js","./assets/pieces-Bn0VPyOZ.js","./assets/pieces-CBwHAM9F.js","./assets/pieces-CQcKTrT1.js","./assets/pieces-CTIo8XkI.js","./assets/pieces-CXs5ZXhm.js","./assets/pieces-CaRVizVR.js","./assets/pieces-CvxJqnMF.js","./assets/pieces-D290eFVI.js","./assets/pieces-D5N3_p2E.js","./assets/pieces-D9jhqo68.js","./assets/pieces-DOT73UVd.js","./assets/pieces-DUm6OpQv.js","./assets/pieces-DhyCgUkK.js","./assets/pieces-DuKUVb1y.js","./assets/pieces-DyuqyUf5.js","./assets/pieces-Uqgc-lDo.js","./assets/pieces-XBBm2eD4.js","./assets/pieces-ewTK4a7i.js","./assets/pieces-jbF2Nnsr.js","./assets/pieces-oYMKWRHg.js","./assets/pieces-rzYAZZOu.js","./assets/pieces-yOTmXKgD.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-CEOSeb4j.js","./assets/plates-5fsa8wPV.js","./assets/plates-DNVRFPTq.js","./assets/play-7TzNoWCT.js","./assets/play-C8CxFQxU.css","./assets/portraitMatte.worker-D8uhBrkZ.js","./assets/pose-df1-yKo-.js","./assets/pose.worker-CLaYC3wc.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BF_Auz5P.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-B2yyC30M.js","./assets/records-B2ACKxkH.js","./assets/relaySocket.worker-BPgU_FKF.js","./assets/renderer.worker-CT-ZkQVk.js","./assets/rig-BHzIJ0Zy.js","./assets/rig-Bt9a3Sux.js","./assets/rig-C8Ob89TX.js","./assets/rig-CRv_plk-.js","./assets/rig-DXps3K1M.js","./assets/rig-Dg2tPjk4.js","./assets/rig-DhrCoAlg.js","./assets/rig-j37e41JY.js","./assets/rig-kq7Faav8.js","./assets/rig-wXzJq2-L.js","./assets/rig-y9wILUVD.js","./assets/risenGraves-mMJqLng8.js","./assets/robes-1AVnDnG9.js","./assets/robes-CL29bxyB.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-DbrtLAsb.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-DFa9rwTz.js","./assets/rooms-K4DwMpHq.js","./assets/rootmother-BbzyHzkE.js","./assets/rootmother-Xf9jugXy.js","./assets/roundTop-DvmWOjAf.js","./assets/rowSurface-BZpfaRwD.js","./assets/ruinsBuild.worker-o57wYZMV.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-eCSVysOR.js","./assets/sculpt.worker-W08SIUFS.js","./assets/sdf-B--QhixB.js","./assets/sdf-Ds_cEpmI.js","./assets/seams-B_zt-7ck.js","./assets/seams-DmKYJpFu.js","./assets/sentinel-Dsc7k2Nw.js","./assets/shapes-BxhMNS-J.js","./assets/shapes-ji5G0XZ0.js","./assets/shapes.worker-z4feeOEe.js","./assets/sheetAside-CnOjZB1x.js","./assets/simplify.worker-BRniixd5.js","./assets/simplifyIndex-B2ycrd4z.js","./assets/skills-MZpklEuE.webp","./assets/skulls-B--LNDH5.js","./assets/sky-DGJ09zAW.webp","./assets/smith-D-mx9l0A.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-B4tgLunC.js","./assets/sockets-rh0Fi5sb.js","./assets/solids-DVjeneZr.js","./assets/spikes-S-Hfegqc.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-B5FmqgfE.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-Bpbrq0FH.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/sword-pLFT81P1.webp","./assets/tavern-5178ihFQ.js","./assets/tavern-BBvJiA4D.js","./assets/tavernThings-CtY2eu2p.js","./assets/teeth-Bti-FHRp.js","./assets/teeth-D17kbBmT.js","./assets/tempest-BL5GadRI.webp","./assets/textures-COHGYWvh.js","./assets/thornheart-CvkCI2Cg.js","./assets/timers-_BtBuTzY.js","./assets/tines-CQ516iUm.js","./assets/treant-BaKToO5z.js","./assets/trialsDeep-vqD9m6Ud.js","./assets/trinkets-Bp-HYUW6.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-CNrYXrOu.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-C2QMsiAx.js","./assets/villagePrebuild.worker-BD3WpufP.js","./assets/villageSheet.worker-CuIRjvLy.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-DINi00Cf.js","./assets/wardPrep-0blKvFHw.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-XoW2OpnK.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./heroes.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./pictures.html","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-BT681y0l.js","assets/breadOven-Btnndvov.js","assets/cellarRooms-D_GKu5TC.js","assets/clothes.worker-4trd8Edg.js","assets/gardenStone-sNvH3uoI.js","assets/highRooms-DXjaTiA0.js","assets/keepMaps-ByLQOyVy.js","assets/keepRoom-Bnb_eTJo.js","assets/portrait-BiSBvFsN.js","assets/portrait.worker-BuK_2WSz.js","assets/room-DXEntP6j.js","assets/scenery.worker-L15zdIiI.js","assets/sheet-BV3X1VJO.js","assets/sheet.worker-Di7Cb0JB.js","assets/smallRooms-DapFlUkA.js","assets/solarWork-CIEVoZpJ.js","assets/starPieces-B_Txx0qc.js","assets/wardGround.worker-pOf7Gvn0.js","assets/wardPaint.worker-gN2c8chz.js","assets/wardPrep.worker-DzaJ2H2Q.js"]);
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
  const gallery = pathname.startsWith(SCOPE + 'assets/') && (pathname.includes('-thumb-') || pathname.endsWith('.jpg'));
  const onDemand = gallery
    || pathname.includes('/assets/gear-') || pathname.includes('/assets/portrait-') || pathname.includes('/assets/foe-') || pathname.includes('/assets/bulwark-webgl')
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
