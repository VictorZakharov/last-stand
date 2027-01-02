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
const CACHE = OWN + '21b91af429ba';
// (every scope's, named before they were kept apart)
const LEGACY = /^last-stand-[0-9a-f]{12}$/;
const FONTS = 'last-stand-fonts';
const FILES = ["./","./AGENTS.md","./CLAUDE.md","./assets/alegreya-sans-latin-400-normal-DtLlO8BS.woff2","./assets/alegreya-sans-latin-500-normal-DS713u5J.woff2","./assets/alegreya-sans-latin-700-normal-DEbcy2sF.woff2","./assets/api-X9gUthtW.js","./assets/apiary-Br8ynF3h.js","./assets/armor-HaeJtTmI.js","./assets/arrowRain-DPC2HiDG.webp","./assets/back-bow-D34T_zxh.js","./assets/back-greataxe-CT8iO9dY.js","./assets/back-greatsword-kSFjE0ri.js","./assets/back-maul-7e3Tr5Ls.js","./assets/back-one-BUtpo0CY.js","./assets/back-oneShield-D4MCou4G.js","./assets/back-pair-BpCoKaVj.js","./assets/back-shield-Lq80wtdj.js","./assets/back-staff-3BMC4UbO.js","./assets/backgroundTick.worker-FefUix5y.js","./assets/barSculpt.worker-CpdlSxJY.js","./assets/bed-bow-CQ0cAA2V.js","./assets/bed-greataxe-1FDRVYPi.js","./assets/bed-greatsword-B4BQrKvd.js","./assets/bed-maul-CH1FU2Kz.js","./assets/bed-one-CFY3CaAc.js","./assets/bed-oneShield-DWcDrQ6Q.js","./assets/bed-pair-Cf2ZU-uo.js","./assets/bed-shield-D0teQiBu.js","./assets/bed-staff-CfXJ_-FP.js","./assets/bedtime-DCeS3N7H.js","./assets/bellwarden-FQNxvHzf.js","./assets/belt-sword-Dnqf7viH.js","./assets/belt-swordShield-CgBfp6OT.js","./assets/belt-swordSword-DVTD_OX6.js","./assets/belt-wand-Co_sOLlM.js","./assets/biomeReady-BiVsfump.js","./assets/blink-CgO5swT0.webp","./assets/bloodrush-CbexIF0i.webp","./assets/boardWorker-0Y_Y4NvK.js","./assets/body-RuEcphp7.js","./assets/book-Cz1JLshd.js","./assets/boot-Dvga3uZ7.js","./assets/bottleLabels-N3jnGmYC.js","./assets/braid-DgRlKY83.js","./assets/brute-DBpVYA_Q.js","./assets/bullRush-DM-StSWp.webp","./assets/bulwark-browser-61ad62d79a82b341.js","./assets/bulwark-etx2EkC7.js","./assets/bulwark_bg-BXRGrAAH.wasm","./assets/bustStone.worker-DJV4AI0x.js","./assets/cantor-HI4E3M0p.js","./assets/castle-BGjOeOoQ.js","./assets/castleKeep-DrleZUku.js","./assets/castleRoof-BG36zYfY.js","./assets/chair-oneShield-kPy3zfjL.js","./assets/chair-pair-CSFbd4jB.js","./assets/chair-shield-BYeJsavU.js","./assets/chairField-Ci0kiXZa.js","./assets/chairFieldGate-D8XxVhrU.js","./assets/chairFieldGo-BOX4Iedy.js","./assets/chairs-VPHd2ofo.js","./assets/chairsRoom-D08bTc7G.js","./assets/chessFurniture-CgaWOnwi.js","./assets/chessKnight-XN1GMKjT.js","./assets/cinderburst-CRZugR7_.webp","./assets/cinzel-latin-700-normal-Dkw14w9r.woff2","./assets/cleave-D_nmb5el.webp","./assets/cloth-BAk3X348.js","./assets/cloth-LNMDrqsc.js","./assets/clusterLevels.worker-BINvPIzc.js","./assets/clusterize.worker-B3EbsJbC.js","./assets/cobblestone-BGQyn0Uv.webp","./assets/cobblestone-height-BS1i_EDL.webp","./assets/collision-Bcr35q6T.js","./assets/colossus-D_KBIoco.js","./assets/colossusForm-BkZvcK34.webp","./assets/colossusGrip-BtGE4Q3r.webp","./assets/colossusQuake-BuuTtaz4.webp","./assets/cottageRoom-CzUvWIHz.js","./assets/crescent-BmQ7pavk.webp","./assets/crest-CleoSqB7.webp","./assets/crimsonFlight-CESKfSDt.webp","./assets/crossbowBolt-BDQlRzv7.webp","./assets/crystals-B1xXp7Mz.js","./assets/crystals-lO0v2Nvn.js","./assets/custom-C5AG7YJ3.js","./assets/decorWorker-vT0ZmXzt.js","./assets/deepstone-DR8e9B61.js","./assets/deepstone-DjFohyJl.js","./assets/deepstone-yg_j38LN.js","./assets/detail-wLlrPMAL.js","./assets/digits-D9fl9_y_.js","./assets/donkey-P-Q6rYqe.js","./assets/donkey.worker-DpAG8Ph5.js","./assets/drapes-BYGUujYI.js","./assets/drapes-DMs2mXdh.js","./assets/drawn-BLxCB2RD.js","./assets/drawn-DTIRKIxP.js","./assets/dualQuaternion-BRLfYWwe.js","./assets/dyehouse-DVe3H8Fz.js","./assets/emberArrow-nZq7gXBE.webp","./assets/engraving.worker-Dii5ey4m.js","./assets/eyes-CPcx7R0w.js","./assets/eyes-CtOD_c6s.js","./assets/eyesFrame-vcfitdlz.js","./assets/fanShot-DVR-d09L.webp","./assets/farmSupper-CIw72OkX.js","./assets/farmWorker-BNL3sTyD.js","./assets/fire-bow-BkzqvAwF.js","./assets/fire-greataxe-sefawPu-.js","./assets/fire-greatsword-DQfkq10W.js","./assets/fire-maul-Dd_d2dXJ.js","./assets/fire-one-hyvCf33d.js","./assets/fire-oneShield-_lS6p0pj.js","./assets/fire-pair-DJvaeVtB.js","./assets/fire-shield-D5Xwgc7A.js","./assets/fire-staff-uX_9uhIP.js","./assets/fireBake.worker-DDAV9lYN.js","./assets/flask-BxBS6EDK.js","./assets/folkHead-CjAN_rUQ.js","./assets/folkWork-DYeBmX2w.js","./assets/forest-leaves-D0W22gw8.webp","./assets/forest-leaves-height-DuTxgWkM.webp","./assets/forged-BhOdxwWh.js","./assets/forged-e1kFQFwi.js","./assets/freightOrigins-C73xaAXB.js","./assets/fungi-1nGFUhtJ.js","./assets/furnitureBuild.worker-ZJblDfxK.js","./assets/furnitureKit-neKX2Czs.js","./assets/furniturePack-b7A5gDng.js","./assets/gardenDress-93rwj42B.js","./assets/gardener-CLXdyywj.js","./assets/gearPortraits-DLYGllmR.webp","./assets/ghost.worker-CBGhuCaG.js","./assets/glacialNova-BrJO0T66.webp","./assets/grow.worker-BL9XBU8J.js","./assets/growth-C-KYJvM_.js","./assets/growth-yT7JbZxl.js","./assets/handShape.worker-DV3PnM9f.js","./assets/hands-D91ku2D_.js","./assets/hands-E4r4nwrY.js","./assets/hands-z9yE_UMT.js","./assets/hands.worker-3S19UqLg.js","./assets/hedgeward-rL65govl.webp","./assets/hero-mage-CdIe2SeK.webp","./assets/hero-ranger-CJFyK5v1.webp","./assets/hero-warrior-suzb2KSH.webp","./assets/heroBody-4icdjLmi.js","./assets/heroHolds-46TpDv4k.js","./assets/heroes-BgP2TQ_O.webp","./assets/heroes-CjOPr18Z.css","./assets/heroes-DqEp5OrU.js","./assets/hiddenBoot.worker-BDZXQk7l.js","./assets/hollowStar-_7zB_xUM.webp","./assets/home-CbK5vdX4.js","./assets/homeCarving-B-8sYhjl.js","./assets/homeLoft-Cou-rOhQ.js","./assets/houses-Ca_WWyz5.js","./assets/hullTree.worker-BVSj4E7V.js","./assets/ik-C2ZmYZI9.js","./assets/index-CMF6jkQO.js","./assets/ironBellow-CMXd79pR.webp","./assets/jaw-8mRJWY_S.js","./assets/joineryBuilt-CHWb_tgL.js","./assets/joineryKit-GM3wMGwQ.js","./assets/joineryKit-scexcbzL.js","./assets/known-lands-PBjxnE1V.webp","./assets/laid-CM4trb51.js","./assets/laid-FlxThoDq.js","./assets/landingGallery-kNETTQCo.js","./assets/landingPortrait-DNks9yqF.js","./assets/landingSmoke-CqgdOcRg.css","./assets/landingSmoke-jNn9G3ij.js","./assets/library-BJC6w9l2.js","./assets/lifethread-B3zYEhQr.webp","./assets/locks-CtvkFx42.js","./assets/log-bow-819nphq5.js","./assets/log-greataxe-CT-C75ts.js","./assets/log-greatsword-CJ1kbs9Y.js","./assets/log-maul-ZG1aXT5t.js","./assets/log-oneShield-BY15XdP4.js","./assets/log-pair-BOXbL6yj.js","./assets/log-shield-DRb30ut1.js","./assets/log-staff-CIDZ5Xaw.js","./assets/lunaveil-BqBxYcwg.js","./assets/maelstrom-CaJ3JU44.webp","./assets/mage.person-BFaCXLr1.bin","./assets/materials-C93rJ8oL.js","./assets/merchant-CJnhTIa9.js","./assets/merchant-tjUcrVM8.js","./assets/meshopt_simplifier-CRRD7zaG.js","./assets/meshopt_simplifier-CdfrCWgm.js","./assets/mill-CPbinYX7.js","./assets/minimapBezel.worker-D3KWtqTq.js","./assets/modulepreload-polyfill-P2Xu9kJm.js","./assets/moonWing-D-bqz-zE.js","./assets/moonleap-BewMv2jr.webp","./assets/moss-Ck7DG80L.js","./assets/mugDetail-jopmnztU.js","./assets/navigation-BEOGnflg.js","./assets/neighbourModel-CCewrXLp.js","./assets/nockShot-DTif6FyF.webp","./assets/oak-bark-B-BtZLqk.webp","./assets/openBook-CWf1kcMp.js","./assets/orchard-DUXGdN5-.js","./assets/pbr.worker-jRzlq4P8.js","./assets/people-BJ046ozo.js","./assets/people-CigTa154.js","./assets/people.base-V-Tr_MCK.bin","./assets/people.face-CtGBPDRr.bin","./assets/people.shape-DlJXdpXw.bin","./assets/people_bg-eHJjC6NV.wasm","./assets/perfClock-ty-OrRWC.js","./assets/pictures-BJVJRleJ.css","./assets/pictures-DA6gjAoM.js","./assets/pieceNamed-DzBcUoLx.js","./assets/pieces-3NOeHPUG.js","./assets/pieces-B785-0r7.js","./assets/pieces-BCOF0t8Z.js","./assets/pieces-BF48AbJZ.js","./assets/pieces-BJUJpLlI.js","./assets/pieces-BPktsPS7.js","./assets/pieces-BgzZxicP.js","./assets/pieces-BpnxR1-8.js","./assets/pieces-BxuuAbpG.js","./assets/pieces-CASsz7FA.js","./assets/pieces-CLTJ4gll.js","./assets/pieces-CMV1wQW4.js","./assets/pieces-CPu6PE1d.js","./assets/pieces-CXYUu0hM.js","./assets/pieces-C_3NWG_i.js","./assets/pieces-CqZzsTV2.js","./assets/pieces-CuinSP6I.js","./assets/pieces-Cw6Wa7DB.js","./assets/pieces-DEJH0Ghk.js","./assets/pieces-DK6sh00F.js","./assets/pieces-DLgDfLdI.js","./assets/pieces-DWeNszKO.js","./assets/pieces-DXdWXjMD.js","./assets/pieces-DZclaCGB.js","./assets/pieces-DZq5i8RJ.js","./assets/pieces-DeoCMV0j.js","./assets/pieces-DkcqAqhH.js","./assets/pieces-MDkEiSFb.js","./assets/pieces-MpuMIo-w.js","./assets/pieces-ZlSrTpsV.js","./assets/pieces-kqrfgk84.js","./assets/pieces-retW-FAe.js","./assets/pieces-uz0HmbrM.js","./assets/piercingShot-CEUXIeYE.webp","./assets/plateWrite.worker-CIvbv6F6.js","./assets/plates-CDx_HIL5.js","./assets/plates-CPVrWCTc.js","./assets/play-C8CxFQxU.css","./assets/play-DLVupu9t.js","./assets/portraitMatte.worker-D8uhBrkZ.js","./assets/pose-C1eN00p5.js","./assets/pose.worker-C7SnRWzH.js","./assets/potForms-CY8SLMt-.js","./assets/potion-BEa_eMYm.webp","./assets/pottery-DXIHO2tS.js","./assets/pounce-DDRbkDMX.webp","./assets/powderhead-DcEUhqGi.webp","./assets/powerStrike-Bs8m55aK.webp","./assets/preload-helper-DclECHGd.js","./assets/propKit-BalI5J_w.js","./assets/quality-BU0tJ6y_.js","./assets/quarryMark-CmDkp1y8.webp","./assets/raiseShield-DaIZxmbK.webp","./assets/rampage-Cc34-u82.webp","./assets/ranger.outfit-COpPtFEx.bin","./assets/ranger.person-DHEjPVd2.bin","./assets/rattlebox-CgBrv-MA.webp","./assets/realHead-Brt21Kc4.js","./assets/records-CstCblie.js","./assets/relaySocket.worker-BPgU_FKF.js","./assets/renderer.worker-CXPll4MH.js","./assets/rig-BXQ_NMPk.js","./assets/rig-C64qDtYA.js","./assets/rig-COBfGByu.js","./assets/rig-D4kk0L-9.js","./assets/rig-DT9u5WxL.js","./assets/rig-DnAjXV0k.js","./assets/rig-DvpBLkP6.js","./assets/rig-Dz03FMkH.js","./assets/rig-S6xdCLta.js","./assets/rig-c31DksFQ.js","./assets/rig-qrxoDtoQ.js","./assets/rig-vuZVrXBL.js","./assets/risenGraves-C-ifUcsi.js","./assets/robes-B5j3ZGXG.js","./assets/robes-HkPASp59.js","./assets/rolldown-runtime-CenpyGzJ.js","./assets/roomBuild.worker-DBffBoYE.js","./assets/roomMarks-CN7QW5Cm.js","./assets/rooms-D2tUzTkU.js","./assets/rooms-bJnlt0-r.js","./assets/rootmother-BC3Qra_W.js","./assets/rootmother-C4KHOZgS.js","./assets/roundTop-C0I3tQwQ.js","./assets/rowSurface-DUWXB_8l.js","./assets/ruinsBuild.worker-BE5dldwN.js","./assets/rustCalls-DecadBY6.js","./assets/savageFists-jerzyDEp.webp","./assets/sceneryData-DuAkYlh4.js","./assets/sculpt.worker-CtIwy_gI.js","./assets/sdf-B--QhixB.js","./assets/sdf-J2Yo3hY4.js","./assets/seams-CIv-vS2e.js","./assets/seams-CO1enm5o.js","./assets/seeThroughMarks-CnxSIrpP.js","./assets/sentinel-B7m1F_N_.js","./assets/shapes-CMkE5PbN.js","./assets/shapes-CnhMNVzR.js","./assets/shapes.worker-OMdKyePN.js","./assets/sheetAside-2pQthM47.js","./assets/simplify.worker-B79T83Tw.js","./assets/simplifyIndex-Dzrq5reb.js","./assets/skills-MZpklEuE.webp","./assets/skins.worker-DrbWnezV.js","./assets/skulls-T0JqybWR.js","./assets/sky-DGJ09zAW.webp","./assets/smith-DD1M7Nww.js","./assets/snarebloom-BACoZk_v.webp","./assets/sockets-CeC7MzCr.js","./assets/sockets-D6tx_Ob9.js","./assets/solids-Cz_xis4s.js","./assets/spikes-DagdkbJM.js","./assets/splinterBolt-tJ5fkB8j.webp","./assets/spyglass-DnLRLpl-.js","./assets/squareRead.worker-C-cF--M3.js","./assets/stag-Bc3mjyTt.js","./assets/stag-rLmNwWp9.js","./assets/starfall-DG1o3ypa.webp","./assets/stormcall-jnRgAKx0.webp","./assets/strawman-CVY8b7qX.webp","./assets/stump.worker-jn7kaXX2.js","./assets/supper-DgwRcbIk.js","./assets/sword-pLFT81P1.webp","./assets/tavern-Bwc9ghOO.js","./assets/tavernThings-D-QCowCH.js","./assets/teeth-BkuQAcm7.js","./assets/teeth-Cx6GlhGC.js","./assets/tempest-BL5GadRI.webp","./assets/textures-CljRmakb.js","./assets/textures-Cnuv_0uN.js","./assets/thornheart-CcZjbL6o.js","./assets/timers-_BtBuTzY.js","./assets/tines-CL3WxAdr.js","./assets/treant-C2erW9Gi.js","./assets/trialsDeep-c_3icCK0.js","./assets/trinkets-BCJLWM7s.js","./assets/turnabout-C63p2Dzz.webp","./assets/twinFangs-D7pUbdJl.webp","./assets/twins-C35UKZ-n.js","./assets/unchained-Cat3-Jlo.webp","./assets/unload-DafK75l4.js","./assets/util-XSyJHv99.js","./assets/village-BFGsdrnz.js","./assets/villageLook-CtaoBoyL.js","./assets/villagePrebuild.worker-Bc9HlD-S.js","./assets/villageSheet.worker-1AAeA1nx.js","./assets/voidLance-J9mI93gh.webp","./assets/wall-C8O_5Q-o.js","./assets/warrior.person-CnSwcXhX.bin","./assets/worn-BvfsrG_w.js","./assets/wrath-DLxTDsRW.webp","./google-signin.html","./heroes.html","./index.html","./licenses/alegreya-sans.txt","./licenses/cinzel.txt","./loading-shield.webp","./manifest.webmanifest","./pictures.html","./play.html","./privacy.html","./sword-16.png","./sword-180.png","./sword-192.png","./sword-32.png","./sword-512.png"];
// the castle's own (scripts/castleFiles.ts): fetched as he first goes there, kept from then on
const CASTLE = new Set(["assets/ahead-BOB8u4Xn.js","assets/breadOven-CIap23Ex.js","assets/cellarRooms-BPOwRZo5.js","assets/clothes.worker-DoOE9iXF.js","assets/freightMerchant-UqE92XBJ.js","assets/gardenStone-p7IDhWwA.js","assets/highRooms-DFSjBuwD.js","assets/keepMaps-nzyTh64l.js","assets/keepRoom-qeACzAaw.js","assets/marble-CTEdyezj.js","assets/mats-CdiMQQ7-.js","assets/portrait.worker-CFhRLaM_.js","assets/room-D9ib44MV.js","assets/scenery.worker-CObBA3Vl.js","assets/sheet-B3-9ndBR.js","assets/sheet.worker-DZGYWb_Y.js","assets/smallRooms-DIOMZ7Bz.js","assets/solarWork-C7UDN1Hi.js","assets/starPieces-ByYHMhw6.js","assets/swordCarrier-UhU6BMPz.js","assets/wardGround.worker-CviylvZz.js","assets/wardPaint.worker-8yFylmyg.js","assets/wardPrep.worker-ChXydryk.js"]);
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
