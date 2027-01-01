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
const CACHE = OWN + '7d7162192e43';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/armor-B2APUQsV.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bellwarden-BzgE1XMe.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-D6jRQzI_.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-JP9Vh2zw.js","./assets/body-RuEcphp7.js","./assets/book-DL0acZr8.js","./assets/boot-Da-8QuRH.js","./assets/bottleLabels-D889eloo.js","./assets/braid-DgRlKY83.js","./assets/brute-C4Rjbe7A.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-browser-61ad62d79a82b341.js","./assets/bulwark-etx2EkC7.js","./assets/bulwark_bg-BXRGrAAH.wasm","./assets/bustStone.worker-ICANPWGK.js","./assets/cantor-DgxnYhEJ.js","./assets/castleRoof-BsSCpn5n.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-DTsjKkSH.js","./assets/chairFieldGate-UEoQA6Wn.js","./assets/chairFieldGo-Dm6z6gSF.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-BI2TOmjr.js","./assets/chessFurniture-BpyJXDMa.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-FRFjfrIn.js","./assets/cloth-LNMDrqsc.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-B3EbsJbC.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-CHto_vnt.js","./assets/colossus-Xun5stsY.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-B1xXp7Mz.js","./assets/crystals-lO0v2Nvn.js","./assets/decorWorker-DKsdP3jY.js","./assets/deepstone-BHxqDobS.js","./assets/deepstone-Cmw1vjWZ.js","./assets/deepstone-DvNHlKVx.js","./assets/detail-wLlrPMAL.js","./assets/digits-D9fl9_y_.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-BYGUujYI.js","./assets/drapes-Zrguhs8h.js","./assets/drawn-CFOhMnEw.js","./assets/drawn-DTIRKIxP.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-CPcx7R0w.js","./assets/eyes-CtOD_c6s.js","./assets/fanShot-DVR-d09L.webp","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/floaters-C5PlgbB-.js","./assets/folkHead-z-BUdNos.js","./assets/folkWork-MIUlR0cc.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-D7He_olC.js","./assets/forged-e1kFQFwi.js","./assets/fungi-1nGFUhtJ.js","./assets/furnitureBuild.worker-Vm7426Fe.js","./assets/furnitureKit-C9mcDEfj.js","./assets/furniturePack-lHwb08Ii.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-BL9XBU8J.js","./assets/growth-C-KYJvM_.js","./assets/growth-DOVPiZ5K.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-BIO48koC.js","./assets/hands-E4r4nwrY.js","./assets/hands-t3yPpxXF.js","./assets/hands.worker-3S19UqLg.js","./assets/hedgeward-rL65govl.webp","./assets/hero-mage-CdIe2SeK.webp","./assets/hero-ranger-CJFyK5v1.webp","./assets/hero-warrior-suzb2KSH.webp","./assets/heroBody-C_xx2vRE.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/heroes-CjOPr18Z.css","./assets/heroes-DqEp5OrU.js","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-CIEYB7uD.js","./assets/homeCarving-Ch0_4hdO.js","./assets/homeLoft-CzT7n9pZ.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-C2ZmYZI9.js","./assets/index-CMF6jkQO.js","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-tJTMLX6u.js","./assets/joineryKit-Bv4r8A9x.js","./assets/joineryKit-D1oIQwKl.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-CnUc4Dwa.js","./assets/laid-FlxThoDq.js","./assets/landingGallery-kNETTQCo.js","./assets/landingPortrait-DNks9yqF.js","./assets/landingSmoke-CqgdOcRg.css","./assets/landingSmoke-jNn9G3ij.js","./assets/library-Bt0IGVSV.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-CtvkFx42.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/lunaveil-Dblb6eEM.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-C93rJ8oL.js","./assets/merchant-DLneQKTT.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonWing-D-bqz-zE.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-Ck7DG80L.js","./assets/navigation-CGbp2USt.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-COkRdbCY.js","./assets/pbr.worker-jRzlq4P8.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pictures-BJVJRleJ.css","./assets/pictures-DA6gjAoM.js","./assets/pieceNamed-D9iJ7EVy.js","./assets/pieces-2sBkPihr.js","./assets/pieces-B0pDMY0P.js","./assets/pieces-B785-0r7.js","./assets/pieces-BJUJpLlI.js","./assets/pieces-BgzZxicP.js","./assets/pieces-Bh3mJh_P.js","./assets/pieces-BpnxR1-8.js","./assets/pieces-BxuuAbpG.js","./assets/pieces-CLTJ4gll.js","./assets/pieces-CMV1wQW4.js","./assets/pieces-CPu6PE1d.js","./assets/pieces-CTw3NARg.js","./assets/pieces-CXYUu0hM.js","./assets/pieces-C_3NWG_i.js","./assets/pieces-CqZzsTV2.js","./assets/pieces-CuinSP6I.js","./assets/pieces-Cw6Wa7DB.js","./assets/pieces-D3bapmbQ.js","./assets/pieces-D9OrtMF1.js","./assets/pieces-DEJH0Ghk.js","./assets/pieces-DGQKYXjY.js","./assets/pieces-DGwSjYrI.js","./assets/pieces-DK6sh00F.js","./assets/pieces-DO-lmY7P.js","./assets/pieces-DWeNszKO.js","./assets/pieces-DZclaCGB.js","./assets/pieces-DbGeHPFh.js","./assets/pieces-DeoCMV0j.js","./assets/pieces-DjF_jdAI.js","./assets/pieces-Fo2AsOVc.js","./assets/pieces-agllbxJd.js","./assets/pieces-retW-FAe.js","./assets/pieces-uz0HmbrM.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-C-oeR6kY.js","./assets/plates-BuV1e8TN.js","./assets/plates-CDx_HIL5.js","./assets/play-C8CxFQxU.css","./assets/play-CGM7kTqR.js","./assets/portraitMatte.worker-D8uhBrkZ.js","./assets/pose-Bef0zROx.js","./assets/pose.worker-ClyDV7xN.js","./assets/potion-BEa_eMYm.webp","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BF_Auz5P.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-9KkYHJCf.js","./assets/records-CS7bqlP9.js","./assets/relaySocket.worker-BPgU_FKF.js","./assets/renderer.worker-CXPll4MH.js","./assets/rig-BXQ_NMPk.js","./assets/rig-C64qDtYA.js","./assets/rig-CH4KKWuz.js","./assets/rig-CQXyOyv5.js","./assets/rig-D4kk0L-9.js","./assets/rig-DEpQ3vPH.js","./assets/rig-DT9u5WxL.js","./assets/rig-DvpBLkP6.js","./assets/rig-Dz03FMkH.js","./assets/rig-S6xdCLta.js","./assets/rig-qrxoDtoQ.js","./assets/rig-vuZVrXBL.js","./assets/risenGraves-BEUm0T-w.js","./assets/robes-BE48aDUN.js","./assets/robes-HkPASp59.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-C4VqtjZ1.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-BCvYjuRN.js","./assets/rooms-DtTzq_Fw.js","./assets/rootmother--Ch4VB4s.js","./assets/rootmother-4M8rTaaW.js","./assets/roundTop-CwO11pUI.js","./assets/rowSurface-BKTW1RQW.js","./assets/ruinsBuild.worker-DeYRHCwH.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-BjAIRA-Q.js","./assets/sculpt.worker-CtIwy_gI.js","./assets/sdf-B--QhixB.js","./assets/sdf-CpXhR_Yt.js","./assets/seams-CAc2Xvo_.js","./assets/seams-CIv-vS2e.js","./assets/sentinel-B68tMRfq.js","./assets/shapes-CF3GVES7.js","./assets/shapes-CnhMNVzR.js","./assets/shapes.worker-OMdKyePN.js","./assets/sheetAside-DYAoNUdI.js","./assets/simplify.worker-B79T83Tw.js","./assets/simplifyIndex-Dzrq5reb.js","./assets/skills-MZpklEuE.webp","./assets/skulls-CMawOk_5.js","./assets/sky-DGJ09zAW.webp","./assets/smith-9xNTBoTm.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-BKbt6imt.js","./assets/sockets-CeC7MzCr.js","./assets/solids-DVjeneZr.js","./assets/spikes-DagdkbJM.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-D7AG0LEQ.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-BfVIhGW2.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/sword-pLFT81P1.webp","./assets/tavern-BBvJiA4D.js","./assets/tavern-_hHZMX7y.js","./assets/tavernThings-DgR6gEcA.js","./assets/teeth-2k8zXGtd.js","./assets/teeth-Cx6GlhGC.js","./assets/tempest-BL5GadRI.webp","./assets/textures-CljRmakb.js","./assets/textures-Cnuv_0uN.js","./assets/thornheart-qEtLbTmh.js","./assets/timers-_BtBuTzY.js","./assets/tines-B--I4mSt.js","./assets/treant-CgwYW2Ih.js","./assets/trialsDeep-DNWApijv.js","./assets/trinkets-BCJLWM7s.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-CXRLiGTs.js","./assets/unchained-Cat3-Jlo.webp","./assets/util-XSyJHv99.js","./assets/villageLook-DSvY74yl.js","./assets/villagePrebuild.worker-CuGsuR-S.js","./assets/villageSheet.worker-C7SM7j3q.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-DiGEGmnO.js","./assets/wardPrep-BnUjdnfO.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-9TAc9oHW.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./heroes.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./pictures.html","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-DRQCCBwB.js","assets/breadOven-btEdt_qv.js","assets/cellarRooms-BuPj77jl.js","assets/clothes.worker-jJ7HO_Pc.js","assets/gardenStone-DjpAD1kY.js","assets/highRooms-DygA0P_0.js","assets/keepMaps-pwO_Oz85.js","assets/keepRoom-DRS9-Sa5.js","assets/portrait-DYkJZP56.js","assets/portrait.worker-KgLU8WRg.js","assets/room-Vb10nBJs.js","assets/scenery.worker-Bk1740vq.js","assets/sheet-AM4VC1P8.js","assets/sheet.worker-CIlOqt-c.js","assets/smallRooms-gksP8PVT.js","assets/solarWork-4AwCG03V.js","assets/starPieces-B8AXqlzf.js","assets/wardGround.worker-pOf7Gvn0.js","assets/wardPaint.worker-DYwQnL8s.js","assets/wardPrep.worker-CMv4gttv.js"]);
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
