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
const CACHE = OWN + '92bab6459089';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/armor-D6kBjkLn.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-B0_2MpXZ.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-C2eFsaeF.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-Ca_yNkYt.js","./assets/body-C5XqTZSq.js","./assets/book-BFVk69to.js","./assets/boot-BW9a6hog.js","./assets/bottleLabels-ZmSSF9A-.js","./assets/braid-BT43e8-J.js","./assets/brute-dyqpqXlL.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-BD9Nn0Ci.js","./assets/bulwark-browser-bf3c8caf7f1a934f.js","./assets/bulwark_bg-BY2F9vZ4.wasm","./assets/bustStone.worker-4TZguvqi.js","./assets/cantor-Cd3RHyge.js","./assets/castleRoof-BsSCpn5n.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-DTsjKkSH.js","./assets/chairFieldGate-UEoQA6Wn.js","./assets/chairFieldGo-CcO3k2pX.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-DuSMYVi_.js","./assets/chessFurniture-ByiHDhSr.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-BYGkgqB4.js","./assets/cloth-BwxFiVUp.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-BsWun6B5.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-DmiEPrQo.js","./assets/colossus-a1SLSQ88.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-BROhSqky.js","./assets/crystals-VxD7UT16.js","./assets/decorWorker-BG7_aK1d.js","./assets/deepstone-CB0KlZBm.js","./assets/deepstone-Cd0BKkT5.js","./assets/deepstone-Dqs8NLZq.js","./assets/detail-wLlrPMAL.js","./assets/digits-C8TnhQ_P.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-Cz_MjIMs.js","./assets/drapes-D_BA3OVi.js","./assets/drawn-DFC3Yf0O.js","./assets/drawn-NNrvI9gd.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-D4b30lg9.js","./assets/eyes-uVnyVk6c.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/floaters-qmARTk7C.js","./assets/folkHead-Bgn2q6vb.js","./assets/folkWork-C9j1q6cI.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-B82AU6wG.js","./assets/forged-BwCh27w-.js","./assets/fungi-DGStxjry.js","./assets/furnitureBuild.worker-BwABlcIe.js","./assets/furnitureKit-BiDsenbf.js","./assets/furniturePack-CqFApGBr.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-C2xLfh4k.js","./assets/growth-CcXwqg3x.js","./assets/growth-huMKcF-8.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-CcUNSuRH.js","./assets/hands-Ci91bdeJ.js","./assets/hands-DI4K_eRT.js","./assets/hands.worker-D0PGZyEH.js","./assets/hedgeward-rL65govl.webp","./assets/hero-mage-CdIe2SeK.webp","./assets/hero-ranger-CJFyK5v1.webp","./assets/hero-warrior-suzb2KSH.webp","./assets/heroBody-aAnW60WW.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/heroes-CjOPr18Z.css","./assets/heroes-DqEp5OrU.js","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-_WXVB_ko.js","./assets/homeCarving-K9329kgv.js","./assets/homeLoft-CGo-Oc-W.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-DxxINI4k.js","./assets/index-CMF6jkQO.js","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-Di_KtjV2.js","./assets/joineryKit-D7JedVNp.js","./assets/joineryKit-D_a_d9lO.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-B8KT4xOC.js","./assets/laid-OsLuKgvs.js","./assets/landingGallery-kNETTQCo.js","./assets/landingPortrait-DNks9yqF.js","./assets/landingSmoke-CqgdOcRg.css","./assets/landingSmoke-jNn9G3ij.js","./assets/library-DmlqIxE4.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-DI41r4e8.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-mdRAaSIb.js","./assets/merchant-BbgXm_JU.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-Cnt2yiWI.js","./assets/navigation-BtuOCCM-.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-B3JgRtO2.js","./assets/pbr.worker-CtTcxeQx.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pictures-BJVJRleJ.css","./assets/pictures-DA6gjAoM.js","./assets/pieceNamed-oVoZuQYt.js","./assets/pieces-B0sEa5dF.js","./assets/pieces-B9HgDizP.js","./assets/pieces-BNilYkVQ.js","./assets/pieces-BQdMsGmi.js","./assets/pieces-BmNNQ2ai.js","./assets/pieces-Bt0a0Okk.js","./assets/pieces-C-xiId4g.js","./assets/pieces-C4cbevSq.js","./assets/pieces-CQChshpr.js","./assets/pieces-CQXiRdlN.js","./assets/pieces-C_4yFslU.js","./assets/pieces-Ca9RizqR.js","./assets/pieces-CbE5PBqa.js","./assets/pieces-Cc_FKJ2-.js","./assets/pieces-CjMJz8F0.js","./assets/pieces-CmAnMZIM.js","./assets/pieces-Cv876W01.js","./assets/pieces-Cv_xPbQ5.js","./assets/pieces-Cwhl8zu4.js","./assets/pieces-CwkikI7X.js","./assets/pieces-D0Bat8iV.js","./assets/pieces-D0xp5wUG.js","./assets/pieces-D9PHnyr5.js","./assets/pieces-DF1w-rxW.js","./assets/pieces-DLERxYwd.js","./assets/pieces-DMN2Z54i.js","./assets/pieces-DhR4v4A7.js","./assets/pieces-DjCKdtW1.js","./assets/pieces-DlgfPM4Y.js","./assets/pieces-n0HU7iIK.js","./assets/pieces-y75FHgAL.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-CEOSeb4j.js","./assets/plates-BO9kUbJ6.js","./assets/plates-Bnwjfzn9.js","./assets/play-BY-Gg_2P.js","./assets/play-C8CxFQxU.css","./assets/portraitMatte.worker-D8uhBrkZ.js","./assets/pose-DH84Y7x4.js","./assets/pose.worker-6N1nPsjE.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BF_Auz5P.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-fYaBLeEG.js","./assets/records-DQPIvdKU.js","./assets/relaySocket.worker-BPgU_FKF.js","./assets/renderer.worker-CZxM0XLV.js","./assets/rig-BHzIJ0Zy.js","./assets/rig-C8Ob89TX.js","./assets/rig-CJJGezXT.js","./assets/rig-CRv_plk-.js","./assets/rig-CzfXLhxe.js","./assets/rig-DV5lKBzO.js","./assets/rig-DXps3K1M.js","./assets/rig-DhrCoAlg.js","./assets/rig-jSIaLXFJ.js","./assets/rig-kq7Faav8.js","./assets/rig-y9wILUVD.js","./assets/risenGraves-B5sP9sOO.js","./assets/robes-2HtXesfF.js","./assets/robes-DCyre-A0.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-BN1WFbgb.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-DFa9rwTz.js","./assets/rooms-K4DwMpHq.js","./assets/rootmother-BhMDcHi-.js","./assets/rootmother-DBZB3_3p.js","./assets/roundTop-DvmWOjAf.js","./assets/rowSurface-Ra0uFsPi.js","./assets/ruinsBuild.worker-o57wYZMV.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-YFIHVn1m.js","./assets/sculpt.worker-b-WgO-5v.js","./assets/sdf-B--QhixB.js","./assets/sdf-DvZsPWqR.js","./assets/seams-DTqZ_Fks.js","./assets/seams-DjJ5R6Fc.js","./assets/sentinel-CVUhz3vK.js","./assets/shapes-C-oFVKmv.js","./assets/shapes-DcVdm8wo.js","./assets/shapes.worker-BvMxDRN4.js","./assets/sheetAside-BjcoZP7H.js","./assets/simplify.worker-BXBaqDPf.js","./assets/simplifyIndex-D6c3XRaY.js","./assets/skills-MZpklEuE.webp","./assets/skulls-B-EP6pOt.js","./assets/sky-DGJ09zAW.webp","./assets/smith-BOkMoUBO.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-BZZ1Gn05.js","./assets/sockets-DU7Trg3F.js","./assets/solids-DVjeneZr.js","./assets/spikes-L5nT5-t2.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-DauMad8I.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-DS_79Ybo.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/sword-pLFT81P1.webp","./assets/tavern-BBvJiA4D.js","./assets/tavern-s0Yrj-Eu.js","./assets/tavernThings-CtY2eu2p.js","./assets/teeth-BfsW5eJ-.js","./assets/teeth-DltpRjgA.js","./assets/tempest-BL5GadRI.webp","./assets/textures-COHGYWvh.js","./assets/thornheart-ChtyMP_S.js","./assets/timers-_BtBuTzY.js","./assets/tines-Sis4ZdI8.js","./assets/treant-Di-X8mpm.js","./assets/trialsDeep-DAf1p20P.js","./assets/trinkets-DqaMuQaC.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-D2YcIo-T.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-C2QMsiAx.js","./assets/villagePrebuild.worker-BD3WpufP.js","./assets/villageSheet.worker-CuIRjvLy.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-DINi00Cf.js","./assets/wardPrep-CSpnZnkc.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-B87SjsPg.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./heroes.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./pictures.html","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-DYbYxBXn.js","assets/breadOven-DeHicm5t.js","assets/cellarRooms-DVNpUeEM.js","assets/clothes.worker-DQgPmLQn.js","assets/gardenStone-DzHJweUc.js","assets/highRooms-myp1A7Mh.js","assets/keepMaps-Cl04FTHn.js","assets/keepRoom-B20kmJ8k.js","assets/portrait-DpEoEgND.js","assets/portrait.worker-DqKE1y4Z.js","assets/room-CDuPMBvk.js","assets/scenery.worker-Du9hv9FU.js","assets/sheet-CfOtzMld.js","assets/sheet.worker-Di7Cb0JB.js","assets/smallRooms-87bgHc6o.js","assets/solarWork-C8-95m21.js","assets/starPieces-CktvkxUk.js","assets/wardGround.worker-pOf7Gvn0.js","assets/wardPaint.worker-gN2c8chz.js","assets/wardPrep.worker-Du_wUn1A.js"]);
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
