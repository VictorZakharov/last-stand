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
const CACHE = OWN + 'f27167f707cd';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/apiary-DXO0ASA1.js","./assets/armor-Bfoi9ZWV.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bedtime-Dihyq_tE.js","./assets/bellwarden-B8D6juB1.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-CHsOUjSC.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-0Y_Y4NvK.js","./assets/body-DFJaRQUT.js","./assets/book-Cz1JLshd.js","./assets/boot-BFCttxZ6.js","./assets/bottleLabels-N3jnGmYC.js","./assets/braid-BBDnBDfj.js","./assets/brute-Bi_QILn5.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-CdO1TkYi.js","./assets/bulwark-browser-25c366cce8286d93.js","./assets/bulwark_bg-BYLUJk-f.wasm","./assets/bustStone.worker-CCZJbK9H.js","./assets/cantor-CYkY8muy.js","./assets/castle-BGjOeOoQ.js","./assets/castleKeep-DrleZUku.js","./assets/castleRoof-BG36zYfY.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-Ci0kiXZa.js","./assets/chairFieldGate-D8XxVhrU.js","./assets/chairFieldGo-CidWStiM.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-D08bTc7G.js","./assets/chessFurniture-S_82j-HU.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-BSHuFHmi.js","./assets/cloth-Czz2-v1W.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-CI1jhCk7.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-C0FeiBdP.js","./assets/colossus-Bu99eszM.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/cottageRoom-C4YzlzK0.js","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-B1xXp7Mz.js","./assets/crystals-BIPMZEVw.js","./assets/custom-C5AG7YJ3.js","./assets/decorWorker-BQ_uVTqd.js","./assets/deepstone-B4oYzSn7.js","./assets/deepstone-Dl2H0b57.js","./assets/deepstone-DluIrR2S.js","./assets/detail-wLlrPMAL.js","./assets/digits-CdnIqwC7.js","./assets/donkey-Clc0A8lY.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-BLy5FI5j.js","./assets/drapes-DMHdR0N5.js","./assets/drawn-CSUwoQ8m.js","./assets/drawn-CzDLdIm_.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/dyehouse-DyxlJ_Ak.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-CP3QO9vm.js","./assets/eyes-CtOD_c6s.js","./assets/eyesFrame-vcfitdlz.js","./assets/fanShot-DVR-d09L.webp","./assets/farmSupper-BwInZQ70.js","./assets/farmWorker-CYwg75cE.js","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/flask-BWNMlsU0.js","./assets/folkHead-ktIM1GVH.js","./assets/folkWork-DtMjiu7H.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-CFNfyeFV.js","./assets/forged-p7qgY783.js","./assets/freightOrigins-B77uaoU0.js","./assets/fungi-N3_7wimu.js","./assets/furnitureBuild.worker-ggKMA5I8.js","./assets/furnitureKit-neKX2Czs.js","./assets/furniturePack-CxjY3e6X.js","./assets/gardenDress-BwbC7ChC.js","./assets/gardener-Ro1e_y5M.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-B2ouh1Uu.js","./assets/growth-CwprGL3U.js","./assets/growth-Drx9bc9c.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-D-LOah13.js","./assets/hands-HdlWT0np.js","./assets/hands-W3pT_Ga2.js","./assets/hands.worker-3S19UqLg.js","./assets/hedgeward-rL65govl.webp","./assets/hero-mage-CdIe2SeK.webp","./assets/hero-ranger-CJFyK5v1.webp","./assets/hero-warrior-suzb2KSH.webp","./assets/heroBody-CNoE4RnK.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/heroes-CjOPr18Z.css","./assets/heroes-DqEp5OrU.js","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-BjgTXcHb.js","./assets/homeCarving-B-8sYhjl.js","./assets/homeLoft-Cou-rOhQ.js","./assets/houses-VJGijkbc.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-C2ZmYZI9.js","./assets/index-CMF6jkQO.js","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-B9-xaZSD.js","./assets/joineryKit-DEevw05i.js","./assets/joineryKit-scexcbzL.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-CRcJ7XJy.js","./assets/laid-DHk8SIa4.js","./assets/landingGallery-kNETTQCo.js","./assets/landingPortrait-DNks9yqF.js","./assets/landingSmoke-CqgdOcRg.css","./assets/landingSmoke-jNn9G3ij.js","./assets/library-DmLNFSLu.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-CtVT3O8O.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/lunaveil-aZsE59TN.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-C93rJ8oL.js","./assets/merchant-CLbJqC4d.js","./assets/merchant-EOmqvRiT.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/mill-CPbinYX7.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonWing-D-bqz-zE.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-URWmqYY6.js","./assets/mugDetail-jopmnztU.js","./assets/navigation-n9usOTOg.js","./assets/neighbourModel-BNt1B4ur.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-CWf1kcMp.js","./assets/orchard-i9gQ69x7.js","./assets/pbr.worker-jRzlq4P8.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pictures-BJVJRleJ.css","./assets/pictures-DA6gjAoM.js","./assets/pieceNamed-BdtyWhQW.js","./assets/pieces--7VgxCEo.js","./assets/pieces-2cJxVdSR.js","./assets/pieces-8R25s-Wp.js","./assets/pieces-B5aR2jc7.js","./assets/pieces-BDY82DQY.js","./assets/pieces-BUUQlLEW.js","./assets/pieces-BUze57u8.js","./assets/pieces-BacLJ0Qd.js","./assets/pieces-BvPPqnJm.js","./assets/pieces-ByWKDa0V.js","./assets/pieces-CAD3UkBf.js","./assets/pieces-CODYvvE2.js","./assets/pieces-CRPnlZ0a.js","./assets/pieces-CWc9abfA.js","./assets/pieces-ConaaPMY.js","./assets/pieces-CwFfxQ4v.js","./assets/pieces-D7u-ta1K.js","./assets/pieces-DCnlvkIT.js","./assets/pieces-De5Y91sM.js","./assets/pieces-DiADO52I.js","./assets/pieces-Dzz7LjRs.js","./assets/pieces-E_xyvMwz.js","./assets/pieces-GD_eo1b-.js","./assets/pieces-GWjILxa5.js","./assets/pieces-JmwPLSYH.js","./assets/pieces-QJvZIYRc.js","./assets/pieces-SNoVpyTq.js","./assets/pieces-YornoUnJ.js","./assets/pieces-ZQjW276e.js","./assets/pieces-cLbf_BCA.js","./assets/pieces-gACXpuVh.js","./assets/pieces-iCROstxt.js","./assets/pieces-uFg3pZpH.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-CIvbv6F6.js","./assets/plates-B2n-iYY_.js","./assets/plates-B8u2ELVt.js","./assets/play-Bre8hHAR.js","./assets/play-C8CxFQxU.css","./assets/portraitMatte.worker-D8uhBrkZ.js","./assets/pose-DJJNjIEf.js","./assets/pose.worker-nH4vLaPM.js","./assets/potForms-Bnkx4w24.js","./assets/potion-BEa_eMYm.webp","./assets/pottery-DlJjiTnu.js","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BalI5J_w.js","./assets/quality-BQ8UMxNM.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-FD6TcGFU.js","./assets/records-gapxC6y9.js","./assets/relaySocket.worker-BPgU_FKF.js","./assets/renderer.worker-C0K92G1T.js","./assets/rig--OJoNST8.js","./assets/rig-BXQ_NMPk.js","./assets/rig-Bdd14c4F.js","./assets/rig-C64qDtYA.js","./assets/rig-DT9u5WxL.js","./assets/rig-DvpBLkP6.js","./assets/rig-Dz03FMkH.js","./assets/rig-S6xdCLta.js","./assets/rig-ZrEM215L.js","./assets/rig-ouNb-DgC.js","./assets/rig-qrxoDtoQ.js","./assets/rig-vuZVrXBL.js","./assets/risenGraves-Bq0xTbW6.js","./assets/robes-BOq0KEar.js","./assets/robes-pOnElWNK.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-DMtw1kqF.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-D2tUzTkU.js","./assets/rooms-bJnlt0-r.js","./assets/rootmother-BVHzFZRX.js","./assets/rootmother-CA5nXeIL.js","./assets/roundTop-C0I3tQwQ.js","./assets/rowSurface-DUWXB_8l.js","./assets/ruinsBuild.worker-BE5dldwN.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-xjZd9VFL.js","./assets/sculpt.worker-CvVimLAV.js","./assets/sdf-B--QhixB.js","./assets/sdf-CJ922WtG.js","./assets/seams-BI1pEF-I.js","./assets/seams-wC1oE2DN.js","./assets/seeThroughMarks-CnxSIrpP.js","./assets/sentinel-CTmOQ3l0.js","./assets/shapes-B7GwaP9e.js","./assets/shapes-CtYtkn6_.js","./assets/shapes.worker-CqDX2Btl.js","./assets/sheetAside-ecYchMMb.js","./assets/simplify.worker-DG07nlLw.js","./assets/simplifyIndex-lmxvSLmP.js","./assets/skills-MZpklEuE.webp","./assets/skins.worker-DVVdIYzK.js","./assets/skulls-CNZioVFq.js","./assets/sky-DGJ09zAW.webp","./assets/smith-DJWuqHLt.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-CLr2ihht.js","./assets/sockets-aCI1cSYf.js","./assets/solids-Cz_xis4s.js","./assets/spikes-e1lWBYqF.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-CPLyJ3B7.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-CRFnqEj6.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/supper-DuaMLKH-.js","./assets/sword-pLFT81P1.webp","./assets/tavern-CEiloaHV.js","./assets/tavernThings-D-QCowCH.js","./assets/teeth-BSt9Dv68.js","./assets/teeth-DKaWwHxg.js","./assets/tempest-BL5GadRI.webp","./assets/textures-6Uliuijq.js","./assets/textures-Cnuv_0uN.js","./assets/thornheart-C2RDODdf.js","./assets/timers-_BtBuTzY.js","./assets/tines-CS8RS_Yc.js","./assets/treant-Cs2EAcZU.js","./assets/trialsDeep-Bns931ha.js","./assets/trinkets-CoyvOmjh.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-D4_XcghI.js","./assets/unchained-Cat3-Jlo.webp","./assets/unload-DlEeZ2kt.js","./assets/util-XSyJHv99.js","./assets/village-BFGsdrnz.js","./assets/villageLook-CtaoBoyL.js","./assets/villagePrebuild.worker-Bc9HlD-S.js","./assets/villageSheet.worker-1AAeA1nx.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-C8O_5Q-o.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-CYQN3xmw.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./heroes.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./pictures.html","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-CCalbEGl.js","assets/breadOven-C_hE9jLy.js","assets/cellarRooms-BQWGrzPD.js","assets/clothes.worker-CdHajCeg.js","assets/freightMerchant-DZw1K7hM.js","assets/gardenStone-Dv0LiofD.js","assets/highRooms-g4GeYua1.js","assets/keepMaps-DpQh-voh.js","assets/keepRoom-Bkw9jFz4.js","assets/marble-CmSgIvcK.js","assets/mats-EJJIzfFc.js","assets/portrait.worker-BWtIV8tc.js","assets/room-D8QVskR4.js","assets/scenery.worker-CSMww7uh.js","assets/sheet-DkStaSTh.js","assets/sheet.worker-DZGYWb_Y.js","assets/smallRooms-DAf1d_sk.js","assets/solarWork-DdEbhw3K.js","assets/starPieces-Dyhf4EvK.js","assets/swordCarrier-COZ9wNjZ.js","assets/wardGround.worker-CviylvZz.js","assets/wardPaint.worker-8yFylmyg.js","assets/wardPrep.worker-DHhDKjSn.js"]);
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
