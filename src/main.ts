// Entry point: boots every system, owns the main loop and the lobby (the village) <-> run flow.
// (first of all: the page's canvases for every picture drawn, core/canvasMaker.ts)
import './core/pageCanvas';
import { Vec3, World } from './engine/api/index.ts';
import { FrameClock } from './core/clock';
import { afterBiome, biomeReady, everyBiomeReady, readyBiome, readyEveryBiome } from './game/biomeReady';
import { fightNear } from './game/fightAhead';
import { bossReady, everyBossWarm, readyEveryBoss, readyNextBoss } from './game/bossReady';
import { updateRaising } from './game/revive';
import { G } from './state';
import { keepBootPaceHidden } from './core/hiddenBoot';
import { engineDevice, revealDrawn, sceneReady } from './engine/pipelinesAside';
import { frameSent } from './perf/gpuAhead';
import { RUST, rustSwitching } from './engine';
import { drawVillageAhead, initRenderer, overFrame, updateCamera, render, zoomBy, orbitBy, lookBy, turnBy, setZoom, setViewShift, setView, faceCamera, viewMode, viewSettled, VIEWS, type ViewMode, eyesInGlide } from './core/renderer';
import { CAMERA, COOP } from './data/balance';
import { chooseParty } from './ui/screens/expedition/expedition';
import { extendedParty, mobTeamFightsOn, onExpedition, returnToVillage, selfId, takePortal, session } from './net/session';
import { START_SPOTS, biomeOfHour, inHall, type VillageObject } from './data/village';
import { initInput, updateInputRay, endInputFrame, input, isDown, wasPressed, wantPointerLock, pointerLocked, onPointerLockLost, escapeSpentOnLock, releaseInput } from './core/input';
import { initAudio, readVolumesAgain, setCombatPaused, setTableMusic, sfx } from './core/audio';
import { InputDelivery } from './core/inputDelivery';
import { keyDeliveryDelay } from './core/keyDelivery';
import { recitalMusic } from './furniture/game/recital';
import { updateMusic, type MusicWanted } from './core/music';
import { caveMusic } from './game/caveMusic';
import { talkMusic } from './game/talkMusic';
import { wakeMusic, wakeReady } from './game/ruinsWake';
import { FADES } from './data/music';
import { askSmith, queueSmith, smithAhead } from './game/smith';
import { askDonkey } from './entities/models/donkeyParts';
import { schedule, updateTimers } from './core/timers';
import { updateSpectate } from './game/spectate';
import { particles } from './fx/particles';
import { initLights, updateLights, clearLights } from './fx/lights';
import { initEffects, updateEffects, clearEffects } from './fx/effects';
import { buildArena, painted } from './world/arena';
import { preloadVillageAssets } from './world/villagePrebuild';
import { cottageWear } from './world/village';
import { cullForEngine } from './world/doorways';
import { stepChessFar } from './world/chessFar';
import { stepGlides } from './world/chessTable';
import { stepFourCarry } from './world/fourBoard';
import { separateEnemies } from './world/collision';
import { prepareWalks } from './world/walkPath';
import { groundHeight } from './world/ground';
import { HERO_RADIUS, Player } from './entities/player';
import { viewArms } from './entities/viewModel';
import { updateSwingTrails } from './fx/swingTrail';
import { updateEnemies } from './entities/enemy';
import { spawnEnemy } from './entities/spawner';
import { readyNumbers } from './combat/numbersAhead';
import { updateProjectiles, clearProjectiles } from './combat/projectiles';
import { updateBurns, clearBurns } from './combat/burn';
import { barPiecesReady } from './ui/barPieceStore';
import { updateChargeMark } from './ui/chargeMark';
import { onPr1352 } from './loot/pr1352Homestead'; // PR 1352's Homestead seed: to remove, unbind these lines only
import { openKeptBanks } from './loot/keptBanks';
import { creditOwed, loadProfile, savedClass, saveClass, addFromFloor, hasSavedClass, peekProfile, saveProfile } from './loot/profile';
import { initGround, updateGround, clearGround, groundDrops, throwItem } from './game/groundItems';
import { pr1339Floor } from './loot/pr1339Gear'; // PR 1339's legendary on the floor: to remove, unbind these lines only
import { saveSlot, setSaveSlot } from './loot/saveSlots';
import { chooseLooks, profileLook } from './game/looks';
import { beginIntro, endIntro, introPlaying, pauseIntro, previewIntro, updateBiomeIntro } from './game/biomeIntro';
import { initRun, startRun, updateRun, continueRun, bankRun, abandonRun, playerOut, endRun, reviveTrainingFall, restartTrainingWave, continueTrainingWave, restartTrial } from './game/run';
import { updateFloaters } from './ui/floaters';
import { noteBank } from './ui/choiceLesson';
import { initHud, showHud, buildHotbar, banner, showDecision, hideDecision, resetDecision, updateHud, updateVillageMinimap, readyMinimapPaced, renderSpoils } from './ui/hud';
import { minimapBesideBag } from './ui/minimapColumn';
import { placeMapHere } from './ui/placeMinimap';
import { roomMapped } from './ui/roomMinimap';
import { releaseVillagePause } from './ui/pauseSheet';
import { cancelProfile, profiling } from './ui/profileTab';
import { openGuide, closeGuide, guideOpen, type GuideSection } from './ui/guide/index';
import { portrait, stepPortraits } from './ui/guide/portraits';
import { gearOpenBetweenWaves, setGearBetweenWaves, toggleGearBetweenWaves, updateGearBetweenWaves } from './game/gearBetweenWaves';
import { curiosWaiting } from './ui/curioPicture';
import { readBetasAgain } from './core/betaFeatures';
import { initMenus, showMenu, showSummary, hideSummary, showPause, menuStowed, lobbyPractice, barInBag, selectedWave, trainingSelected, selectTraining, selectedTrainingOpts, lobbyViewShift, renderMenu, renderVolumeOptions, markNew, clearOverlays, openPanels, panelsOpen, showHelp, helpOpen, hideHelp, changeHero as askForHeroes, type Panels } from './ui/menus';
import { initVillageCard, showVillageCard, villageCardOf } from './ui/villageCard';
import { initPvp, renderPvp } from './ui/pvpMenu';
import { flippingGlass, glassArmWeight, updateHourglass } from './game/hourglass';
import { drawingCup, stillArmWeight, updateStill } from './furniture/game/copperStill';
import { beforeFlights, updateFlights } from './furniture/game/homeFlight';
import { updateMechanisms } from './furniture/game/mechanisms';
import { handOverOn } from './ui/screens/artifact/handOver';
import { chessOpen, chessShift } from './ui/screens/chess/chess';
import { closeTalk, welcoming } from './ui/screens/talk/talk';
import { facesWaiting, stepFaces } from './ui/folkFace';
import { studyPicturesWaiting } from './ui/screens/study/foeCard';
import { closeDialogs, coverTables, dialogKeys, dialogOpen, playingAtTable } from './ui/dialogs';
import { useNowOf, villageUse, type UseOf } from './game/villageUses';
import { initDuel, quitDuel, setupNow, type DuelSetup } from './game/duel';
import { updateDuelHud, showDuelResult, hideDuelResult } from './ui/duelHud';
import { showMerchant } from './ui/screens/merchant/merchant';
import { pr1349Start } from './loot/pr1349Stash'; // PR 1349's test stash: to remove, unbind these lines only
import { HOUSES, HOUSE_OBJECTS } from './data/houses';
import { backToWarTable, castleBarUp, clearPendingRoom, enterPendingRoom, enterRoom, everyRoomReady, leaveRoom, onRoomChange, readyEveryRoom, roomHere, updateRooms, writeHome, writeRecords } from './game/rooms';
import { beginKeepFrame, buildingWard, updateRoomsAhead } from './game/roomsAhead';
import { inOwnHouseRoom } from './game/home';
import { arrangeHome, arrangeKeys, arranging } from './ui/screens/arrange/arrange';
import { closeHomestead, homesteadOpen, showHomestead } from './ui/screens/homestead/homestead';
import { initVillage, prepareLamps, updateVillage, cardOpened, clearVillageHover, closedFrom, putCardAway, villageObject, goUse, objectNear, pickedOnMap, heroLookedAt, villageReport, usedByHolding, offersHomes, holdUse, holdShare } from './game/village';
import { stepWalkView } from './game/walkView';
import { updateChallengeVeil } from './ui/challengeVeil';
import { placeMist } from './ui/sightVeil';
import { seenShareAt } from './core/sight';
import { inVillageYard } from './game/yardBounds';
import { TRIAL } from './game/trialState';
import {
  initVillageMap, layOutMapAhead, mapHere, setVillageMap, showVillageMapSheet, villageMapOpen, updateVillageMap,
} from './ui/villageMap';
import { initTraining, completeStep, restartTraining } from './game/training';
import { chooseWarTable, choosingChallenge } from './game/warTable';
import { revealingBattle, stepTableTransition, tableTransition } from './ui/warTableTransition';
import { talkCamera } from './game/talkCam';
import { talkDrawnSharp } from './game/talkShare';
import { initTrainingTracker, updateTrainingTracker } from './ui/training';
import { updateTrial } from './game/trialFight';
import { keyScenePlaying, poseKeyReach } from './game/keyScene';
import { stepPr1286Go } from './game/pr1286Go'; // PR 1286's test shortcut: to remove, unbind these lines only
import { stepChairField } from './game/chairFieldStep'; // the chair field's ways in and out, PR 1537's demonstration
import { initQuestTracker, updateQuestTracker } from './ui/questTracker';
import { initCrestBlow, prepareCrest, updateCrestBlow } from './ui/crestBlow';
import { hourNow, holdHour } from './game/clock';
import { readStashFilterAgain } from './ui/stashFilter';
import { initSaves, savesOpen, savesBack, openSaves, refreshSaves } from './ui/saves';
import { askConflicts, renderCloudBar, showGoogleLanding } from './ui/cloudSaves';
import { googleLanding, initCloud } from './loot/cloud';
import { onHeroWrittenElsewhere } from './loot/heroElsewhere';
import { seededFirstVisit } from './game/pr1333Tour'; // PR 1333
import { readyTourAhead, startTour, tourAllowed, tourFrame, tourIfPending, tourKeys, tourOn, tourOnFirstVisit } from './game/tour';
import { enterPhoto, initPhoto, photoAllowed, photoFrame, photoKeys, photoOn } from './ui/photo';
import { landscapeOnly } from './ui/landscape';
import { initHeroSelect, openHeroSelect, closeHeroSelect, heroSelectOpen, heroSelectKeys, heroSelectShift, heroSelectSlotSwitched, placeChoice } from './ui/heroSelect';
import { buildDaisAfterDraw, daisBuilding, hallHeroes, hallOpen, hallReady, prepareDaisBehind, previewHallLooks, queueHallBehind, slowRowStood,
  takeSpareHero, retireAfterHall, retireHallAfterDraw, spawnDummies, updateHall } from './game/hall';
import { queueFurnitureAhead } from './furniture/game/furnitureAhead';
import { queueWatchmen, updateWatchtowers } from './game/watchtowers';
import { petBusy, petKeys } from './game/petVisits';
import { queueAnimals, queueFarCopies, updateAnimals } from './game/villageAnimals';
import { updateBirds } from './game/villageBirds';
import { folkInTime } from './game/villageFolk';
import { updateFarm } from './game/farmRounds';
import { behindBudget, buildBehind, buildingBehind, buildingSoon, noteFrameRoom } from './game/behind';
import { LobbyPace } from './game/rowSlices';
import { builtInSlices } from './entities/models/steps';
import { hideTooltip } from './ui/tooltip';
import { initUIScale } from './ui/scale';
import { releaseClickedFocus } from './ui/focus';
import { bookOpen, initLoadoutEditor, markHotbar, placeBook } from './ui/loadoutEditor';
import { initTouch, updateTouch } from './ui/touch';
import { followClass, idOpen } from './ui/domCache';
import { initAutoFullScreen, keyboardLockState } from './ui/autoFullScreen';
import { initPwa, reloadForMissingChunk } from './ui/pwa';
import { initCloudToast, saySaveTrouble } from './ui/cloudToast';
import { everyTickEvenHidden } from './core/backgroundTick';
import { watchInput } from './net/afk';
import { ownColour } from './net/heroColour';
import { readPortraitsAgain } from './net/portraits';
import { initItemIcons } from './ui/itemIcons';
import { initTraceConsent } from './perf/consent';
import { startHeartbeat } from './stats/heartbeat';
import { recorder } from './perf/recorder';
import { framePart, framePartsBegin, framePartsEnd, lastFrameParts, noteSlowFramesWith } from './perf/frameParts';
import { markPassesWith } from './core/renderer';
import { traceNow } from './perf/upload';
import { initBugReport, openBugReport, closeBugReport, bugReportOpen, bugReportAfterRender } from './ui/bugReport';
import { initPerfHud, perfBeginFrame, perfEndFrame, perfSplit, perfLap, perfClock } from './ui/perfHud';
import { markRoom, wardWork } from './world/roomMarks';
import { initNetHud } from './ui/netHud';
import { drawBattleLog, initBattleLog } from './ui/battleLog';
import { initAltCursor, updateAltCursor } from './ui/altCursor';
import {
  compileBodyMaterials, compileTheBiome, compileTheLobby, sceneAhead,
  warmAfterReveal, warmLobby,
} from './game/warmup';
import { syncHeroesAsOne } from './entities/models/heroAsOne';
import { anySheetDeferred, labelsWaiting } from './ui/kit/kitCounts';
import { treesUnfinished } from './ui/kit/sheet';
import { sendPainted } from './ui/overlay/atlas';
import { hurry, isAllWarm, isReadying, isWarming, warmingNote, whenWarm, type Need } from './game/warm';
import { warmWaiting } from './game/warmWaiting';
import { fightCovered, uncoverFight } from './game/fightCover';
import {
  coverBattle, initReadying, isJoining, joiningShare, READYING, settleReadying, showDuelWait, showJoining,
} from './ui/readying';
import {
  autoRunBegins, hdrAllowedAtBoot, heroDetailAtBoot, holdQuality, initQuality, loadingFrame, prepareRenderQuality,
  sampleHallQuality, sampleQuality,
} from './core/quality';
/** the heroes' detail at or under which their hands are sculpted coarse (Very low's 0.2) */
const COARSE_HANDS_UNDER = 0.2;
import { faceShare } from './core/faceView';
import { framesUncapped, runFrames } from './core/frameLoop';
import { pacedStep } from './core/framePace';
import { caughtUp, frameCatchesUp, holdTicks, stepTo, tickDue, tickTo, ticksHeld, TICK_LOOK_MS } from './core/steadySteps';
import { updateLowLife } from './core/lowLife';
import { programsCompiledInGame } from './core/shaders';
import { BIOMES, BIOME_IDS } from './data/biomes';
import { CLASS_IDS } from './data/classes/index';
import { startLoading, loadingStep, loadingDone, loadingFailed, loadingLeft, lobbyLaidOut, prepareExit } from './ui/loading';
import { preloadTextures, startDeferredTextures } from './core/textures';
import { tickItemGlow } from './core/materials';
import { preloadHands } from './entities/models/hands';
import { preloadSculpts } from './entities/models/form/sculpts';
import { heroesAhead } from './entities/models/person/puttingOn';
import { prepareClusters } from './engine/clustered';
import { preloadEngraving } from './core/engraving';
import { coatPanels } from './entities/models/mage';
import { preloadStump } from './world/stump';
import { skinsAhead } from './world/beasts/skinsAhead';
import { preloadFlames } from './world/fire';
import { initSync } from './net/sync';
import { fightEnded } from './net/fightTakeover';
import { runBegun, type RunWatch } from './net/watchJoin';
import { patchBuild } from './platform';
import { bankKeeper, launchRoom } from './net/transport';
import { fightServer, serverFightTold } from './net/fightServer';
import { showInProgress } from './ui/screens/inProgress/inProgress';
import { initSession, invitedRoom, waitingForFight, readyingAfresh, sendInRun, sendReadying, sendLook, sendLobby, sendStart, sendFight, syncAway, reportLocalHero, updateSession, playSession, partnerInRun, sendDuelStart, duelOverAtRack } from './net/session';
import { isCoop, isGuest, isHost, fightGuest, fightHost, runsOthersFight, simulates } from './net/role';
import { updateChat } from './ui/chat';
import { updateHouseMarks } from './ui/houseMarks';
import { tradeOpen } from './ui/screens/trade/trade';
import { frameScreens, initScreens } from './ui/screens';
import { cancelTrade, endTrades, onTradeChange, tradeBusy } from './net/trade';
import { initCoop, renderCoop, updateCoopHud, updateNameTags, touchReviving, joinInvited, hideRunBits, openCoop, coopOpen, nameOf } from './ui/coop';
import { updatePingInput } from './ui/ping';
import { clearSitHint, updateSitHint } from './ui/sitHint';
import { updateLadderHint } from './ui/ladderHint';
import { updateAttributes } from './ui/attributes';
import { updateScoreboard } from './ui/scoreboard';
import { ghostSeesFromAbove, takeTopView, updateVersusTags, versusFocus } from './game/versus';
import { aiHeroesFrame, aiHeroesLeave } from './game/aiHeroes';
import { goesAsMob, possessedHere, sideOf, versusOn, versusRoom, versusTick } from './net/versus';
import { musterTick } from './net/versusMuster';
import type { BiomeId } from './data/biomes';
import type { DevApi } from './dev/index';
/** the developer mode built in (a PR preview's build: vite.config.ts); a dev build has it too, by `import.meta.env.DEV` */
declare const __DEV_TOOLS__: boolean;
import type { Profile, TrainingOpts } from './types';
import { fairTrainingOpts } from './types';

const $ = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;
const timer = new FrameClock();
let revealed = false;   // loading screen gone: the game may advance

async function boot() {
  // On a launch from home, leave the short crest zoom clear of the texture workers and GPU
  // startup. Direct visits and reduced-motion launches start immediately as before.
  if (document.activeViewTransition) await document.activeViewTransition.finished;
  // (a page hidden while it loads keeps the boot's pace: core/hiddenBoot.ts)
  // (`?bootPace=0` the boot as it was, the canary of `npm run stalls -- --scenario boot --covered`)
  if (!location.search.includes('bootPace=0')) keepBootPaceHidden(loadingLeft);
  // (full screen at the first gesture, the loading screen's too: armed after the hero, a click as it loaded did nothing)
  initAutoFullScreen();
  // Start fetching the renderer before the map and model workers compete for it.
  const scene = new World();
  G.scene = scene;
  const rendererReady = initRenderer($('#game'), hdrAllowedAtBoot(), scene);
  // the ground, wall and bark maps are made in workers meanwhile (they'd block the page for a second), the lobby's
  // first, and the heroes' hands sculpted: started before anything waits, as nothing they make
  // waits on the page
  const selected = savedClass();
  const returning = hasSavedClass() && !seededFirstVisit();
  const textures = preloadTextures(!returning);
  // (coarse at Very low's detail: a hand is 12,500 triangles otherwise, whatever the level)
  const detail = heroDetailAtBoot();
  const hands = preloadHands(detail <= COARSE_HANDS_UNDER);
  preloadFlames();
  preloadVillageAssets(cottageWear);
  prepareExit();
  prepareCrest();
  // (each long stretch of the boot under a step of its own: under four names the bar stood at one for 3 to 9 s,
  // from play, "desktop still stuck here for a bit", "can you we add more steps in loading ?")
  await startLoading(returning);
  initUIScale();
  releaseClickedFocus();
  initItemIcons();
  // Only the scene is needed for the particle pools and effect artwork. Use the
  // time while the device opens, before GPU pipeline work starts competing for CPU.
  particles.init(scene);
  initLights(scene);
  initEffects();
  initAudio();   // resumed by the first user gesture
  const { renderer } = await rendererReady;
  // The renderer knows its preset already. Start the long world and hero compiles
  // before the rest of the page sets up its input and starts the arena.
  prepareRenderQuality();
  compileBodyMaterials();
  // (each hero's head as his look in the save slot has it, the one shown first, grown in their worker while the village is
  // built, and what draws them compiled: game/looks.ts. Not sooner: how finely goes by the renderer's level)
  heroesAhead(chooseLooks(saveSlot(), selected));
  // (a slow frame's mark names the render's pass that held it: perf/frameParts.ts)
  markPassesWith(framePart);
  noteSlowFramesWith(() => renderer.info.programs?.length ?? 0, () => {
    const warm = warmingNote();
    // Read the bridge's existing timers only on a slow callback that drew the
    // world. A paused frame can otherwise report the last live frame's costs.
    const stats = RUST.bridge?.stats;
    if (!stats || stats.still || !lastFrameParts().some(part => part.name === 'render: drawn (Rust)')) return warm;
    const { placeMs, walkMs, engineMs, newMeshes, movedMeshes, newTextures } = stats;
    const draw = `Rust ms place ${Math.round(placeMs)}, records ${Math.round(walkMs)}, engine ${Math.round(engineMs)}, `
      + `new meshes ${newMeshes}, moved ${movedMeshes}, new textures ${newTextures}`;
    return warm ? draw + '; ' + warm : draw;
  });
  let keyboardTarget = '';
  let lastDelayedKey = -Infinity;
  recorder.recordingBoundary = starting => {
    if (starting) inputDelivery.sample(performance.now(), false);
    else recordInputDelivery(true);
  };
  window.addEventListener('keydown', () => inputDelivery.capture(true), true);
  window.addEventListener('keyup', () => inputDelivery.capture(false), true);
  window.addEventListener('pointerdown', () => inputDelivery.pointer(), true);
  window.addEventListener('pointermove', event => inputDelivery.move(keyDeliveryDelay(event.timeStamp, performance.now())), true);
  initInput(renderer.domElement, (target, delay) => {
    inputDelivery.accept(target !== 'game', delay);
    const now = performance.now();
    if (delay >= 250 && now - lastDelayedKey >= 1000) {
      recorder.mark(`keyboard delivery delayed ${Math.round(delay)} ms (${target})`);
      lastDelayedKey = now;
    }
    if (target === keyboardTarget) return;
    keyboardTarget = target;
    recorder.mark(`keyboard: ${target}`);
  });
  window.addEventListener('focus', () => recorder.mark('keyboard: page focused'));
  window.addEventListener('blur', () => { keyboardTarget = ''; recorder.mark('keyboard: page unfocused'); });
  document.addEventListener('focusin', event => {
    if (event.target instanceof HTMLElement) recorder.mark(`keyboard focus: ${event.target.tagName.toLowerCase()}`);
  });
  document.addEventListener('focusout', () => recorder.mark('keyboard focus released'));
  initAltCursor(renderer.domElement);
  await painted();
  await loadingStep('Raising the walls');
  // (built on the maps' canvases as the workers paint them: nothing is drawn till all have come)
  const engraving = textures.ready('steel').then(preloadEngraving);
  G.arena = await buildArena(scene, renderer);
  G.arena.setHour(hourNow());
  // (and its lamps' shadows of what stands still, drawn once)
  prepareLamps(renderer, scene.getObjectByName('village')!);
  initQuality();
  // (his hands and the engraved steel made in workers meanwhile)
  let waitingForHero = true;
  const heroParts = Promise.all([hands, engraving]).then(() => { waitingForHero = false; });
  // On a return visit, foe sculpts and the forest stump are already cached in their own IndexedDB stores
  // (`sculpts` / `stumps`), so reading them back after `heroParts` costs almost no CPU and keeps them ready before
  // Start without waking workers during the live lobby. On a cold first visit they wait until after `loadingLeft`.
  void heroParts.then(() => { void askSmith(); void askDonkey(); });
  if (returning) void heroParts.then(() => { void preloadSculpts(1); preloadStump(); });
  void heroParts.then(skinsAhead);
  const heroPending = () => waitingForHero;
  // the village shown, and its programs compiled while the hero is built (game/warmup.ts)
  await loadingStep('Kindling the lamps', heroPending);
  // Start grouping the trees while their neighbours upload. Their first draw asks for
  // the bark pipelines, which otherwise start only after the hero and HUD are ready.
  const bridge = RUST.bridge;
  if (bridge) {
    bridge.stage.show(scene);
    bridge.stage.place();
    prepareClusters(bridge.handle);
  }
  let lighting: Promise<void> | undefined;
  const uploadVillage = async () => {
    initVillageMap(pickedOnMap);
    layOutMapAhead('folding');
    await compileTheBiome(returning);
    if (bridge) {
      await bridge.warmLampCasters();
      await painted();
      drawVillageAhead();
      lighting = bridge.bakeWhileCovered();
      await painted();
    }
    // (the live HUD and the stowed bag are laid out on entering the village)
    await loadingStep('Summoning the hero', heroPending);
  };
  const buildHero = async () => {
    // Engraving already waits for steel. Keep the embroidery and first model
    // slice in separate tasks on phones (trace 6XTD-NVBS).
    await heroParts;
    await painted();
    coatPanels();
    await painted();
    const profile = loadProfile(savedClass());
    const look = profileLook(profile);
    const model = await builtInSlices(Player.modelInSteps(profile.classId, look), painted);
    return { profile, look, model };
  };
  // Fill the upload's waits with model slices, keeping the hero out of the early village draw.
  const [, { profile, look, model }] = await Promise.all([uploadVillage(), buildHero()]);
  await painted();
  G.profile = profile;
  G.player = new Player(profile.classId, profile.equipped, true, model, look);
  G.players = [G.player];
  // A new player's selection models upload all their meshes, including hidden gear, and a return finds the other two
  // heroes standing in the hall: built in the village's frames instead, they weren't there yet as he ran in, or cost
  // those frames half their rate. Give the real row the frames between menu layouts and shader submissions.
  let rowFrame: number | undefined;
  const buildRow = (): void => {
    if (prepareDaisBehind(returning ? 12 : 6, !returning)) rowFrame = requestAnimationFrame(buildRow);
  };
  rowFrame = requestAnimationFrame(buildRow);
  // (a frame painted between the boot's long pieces, so the loading screen moves on)
  await painted();
  layOutMapAhead('flat');
  await painted();
  // (the smith in his forge, before the village's programs are asked for with him in it)
  await smithAhead(painted);
  // (and his donkey and cart in the waits for the programs that follow, what's left of them behind the lobby)
  void buildWhileCovered();
  // (what the lobby can do compiled with him, before its page is laid out: game/warmup.ts)
  await compileTheLobby();
  await painted();

  initHud();
  initTouch({
    active: villageActive, near: objectNear, use: goUse, holds: usedByHolding, hold: holdUse, held: holdShare, map: () => { if (mapHere()) setVillageMap(!villageMapOpen()); },
    inventory: () => {
      if (G.mode === 'run') toggleGearBetweenWaves();
      else openPanels(panelsOpen() ? null : 'inventory');
    },
  });
  initPerfHud(renderer);
  initTraceConsent();
  initNetHud();
  initBattleLog();
  buildHotbar(G.player);
  // (and its bars' numbers, empty till the lobby's first frame: their blurred shadows' glyphs were first rastered as
  // the hero walked into the yard, 1.2 s of a first visit's GPU process in some walks)
  updateHud();
  initRun({ intro: beginIntro, banner, showDecision, hideDecision, resetDecision, showSummary, hideSummary });
  initDuel({ banner, name: nameOf, face: faceCamera, result: showDuelResult, back: () => toMenu(), waiting: showDuelWait });
  // (the lobby shows before the fight's programs are warm: pressed early, what needs them goes ahead once they are)
  initMenus({ startSolo, start: biomeFirst(whenWarm(['fight'], start, READYING.fight), start), toMenu, resume,
    abandon, profileChanged, changeHero, summaryDone, lobbyChanged: sendLobbyChoice, panels: panelsChanged, guide:
    showGuide, photo: openPhoto, tour: openTour, reviveTraining: reviveFall, restartTraining: restartFall, continueTraining: continueFall });
  initPhoto({ back: (toPause) => openPause(toPause) });
  await painted();
  initVillage({ use: useObject, leave: leaveObject, active: villageActive, mapOver: () => villageUp() && villageMapOpen(), shows: objectShows,
    portalNear: (portal) => { if (portal.biome) fightNear(portal.biome, nextSeed); } });
  // (in or out of a house: what was open put away, the partners told and shown only where they stand)
  // (a talk with the village's folk: he looks up from his book while it's open, and the village forgets it as it ends)
  // (into the library: Brother Hollis's portrait for his talk's card made as the hero comes in, behind the lobby a piece at a
  // time, so his face is there when he's talked to; the guide's are made only once it's opened)
  onRoomChange((room) => { showVillageCard(null); openPanels(null); openCoop(false); closeTalk(); showMerchant(false); setVillageMap(false); closedFrom(); syncAway(); if (room === 'library') void portrait('scholar'); if (room === 'merchant') void portrait('odo'); if (room === 'tavern') void portrait('bertram'); });
  initVillageCard((o) => closedFrom(o), (id) => { G.arena.setBiome(id); sendLobbyChoice(); });
  // (a player alone at the rack is walked to the campfire, where a party is gathered)
  initPvp(() => { const fire = villageObject('campfire'); if (fire) goUse(fire); }, biomeFirst(whenWarm(['fight'], startDuel, READYING.fight), startDuel, () => setupNow().ground));
  initTrainingTracker();
  initQuestTracker();
  initCrestBlow();
  initHeroSelect({ choose: chooseHero, closed: heroSelectClosed });
  const useSlot = whenWarm(slotNeeds, switchSaveSlot, READYING.slot);
  initSaves({ use: useSlot });
  // cloud saves (loot/cloud.ts): slot 1 kept for every device; a download rebuilds slot 1's hero in the lobby
  initCloud({
    reloaded: (classes) => { settingsCameDown(); if (G.mode === 'menu' && saveSlot() === 1) cloudCameDown(classes, useSlot); refreshSaves(); },
    canApply: () => G.mode === 'menu',
    conflicted: () => { if (G.mode === 'menu') { if (savesOpen()) askConflicts(); else openSaves(true); } },
    // (the bar alone: the panes drawn again would lose their scroll)
    // (and its trouble said where he is: on the bar alone, a player who never opened it played on unsynced)
    changed: () => { if (savesOpen()) renderCloudBar(); saySaveTrouble(); },
    loaded: loadingLeft,
  });
  initCloudToast(() => { if (G.mode === 'menu') openSaves(true); }, savesOpen);
  // another tab saving the hero played here: played from its save (loot/heroElsewhere.ts), or ours would undo it
  onHeroWrittenElsewhere(() => G.player.cls.id, () => G.mode === 'menu' && !tradeBusy(), heroWrittenElsewhere);
  initReadying();
  pr1339Floor(() => G.profile?.classId, () => (G.mode === 'menu' && G.player ? groundDrops().filter((d) => Math.hypot(d.x - G.player.pos.x, d.z - G.player.pos.z) < 8).length : 1), throwItem); // PR 1339's floor
  // Mark stored pickups as new. An item put straight on the hero is already visible.
  initGround((it) => {
    const into = addFromFloor(G.profile, it);
    if (!into) return false;
    if (into !== 'equipped') markNew([it]);
    renderMenu();
    return into;
  });
  initSync();
  initSession({ startRun: guestStarted, inProgress: (w) => showInProgress(w, guestWatch), startDuel: whenWarm(['fight'], guestDuel, READYING.fight), hostGone, roomLost, fightLost, changed: () => { renderCoop(); renderPvp(); sendLobbyChoice(); } });
  initCoop();
  // (the screens of their own, src/ui/screens/: the trade, Odo's counter, a talk)
  initScreens();
  await painted();
  // (a partner's Trade button in Play together's list follows the trade: off while one is under way)
  onTradeChange(() => { if (coopOpen()) renderCoop(); });
  initBugReport(reportClosed);
  for (const link of document.querySelectorAll<HTMLElement>('.report-link')) link.onclick = () => { sfx.click(); openReport(); };
  // losing the pointer mid-wave (Esc, switching windows) pauses, as mouse look can't carry on
  // (in the village too, but under the hall of heroes' screen: the Esc that lets go of the mouse look is the pause menu's)
  onPointerLockLost(() => {
    if (!G.menuOpen && (G.mode === 'run' || (G.mode === 'menu' && !heroSelectOpen()))) openPause(true);
  });
  initLoadoutEditor(() => buildHotbar(G.player));
  initPwa();
  watchInput();
  $('#decision .bank').onclick = () => chooseBank();
  $('#decision .cont').onclick = () => chooseContinue();

  const unlockAudio = () => initAudio();
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  // dev-only handle for debugging and automated screenshots (stripped from production builds)
  // (every build: the recorder's trace of now, for a harness to keep; it sends nothing, src/perf/AGENTS.md)
  Object.assign(window, { __traceNow: traceNow });
  if (import.meta.env.DEV) Object.assign(window, { __G: G, __dev: { spawnEnemy, allWarm: () => isAllWarm() && hallReady() && everyBossWarm() && everyBiomeReady() && everyRoomReady(), warmWaiting, hurry: labHurry, stepBetweenFrames, holdTicks, holdHour, restartTraining, faceCamera,
    village: villageReport, seen: seenShareAt } });
  // the developer mode (src/dev): a dev build's, or a PR preview's, never production's (`__DEV_TOOLS__`: vite.config.ts)
  const developer = import.meta.env.DEV || (__DEV_TOOLS__ && previewHost());
  if (developer) void loadDevMode();
  const introBiome = developer && !invitedRoom() ? previewIntro() : null;

  await loadingStep('Conjuring spells');
  const firstVisit = !introBiome && (!hasSavedClass() || seededFirstVisit()); // PR 1333
  enterMenu(false, firstVisit);
  await painted();
  initTraining(firstVisit);
  tourOnFirstVisit(firstVisit);
  // Prepare the logo blow during `warmLobby` on first visits too (passing `firstVisit` so it doesn't look for
  // `#menu .logo-art` before `#heroes` is shown, avoiding a ~220 ms sync pixel scan right before `loadingDone`).
  lobbyLaidOut(firstVisit);
  // The first hall can show its plinths while the models are still being built.
  await loadingStep(firstVisit ? 'Readying the hall' : 'Warming the hearth');
  const warmPanelsBoot = async (): Promise<void> => {
    for (let i = 0; i < 20; i++) {
      overFrame.panels(true);
      sendPainted();
      await painted();
      if (!anySheetDeferred()) break;
    }
  };
  let scenePrepared = false;
  const prepareFirstScene = async (): Promise<void> => {
    if (scenePrepared) return;
    scenePrepared = true;
    // Warm the village minimap stamps and plans in yielded steps BEFORE `warmPanelsBoot` so the first panel paint
    // hits the cached 1536 px plan instead of building all tree stamps + plan synchronously in one 376 ms frame.
    await readyMinimapPaced(painted);
    // Split initial panel layout, hero-as-one merge, lamp-caster uploads, stage entry, and doorway culling
    // across separate painted frames so they never stack into a single 500–800 ms stall on frame 1 of sceneReady.
    await warmPanelsBoot();
    await lighting;
    syncHeroesAsOne(G.camera.position);
    await painted();
    await sceneAhead();
    if (RUST.bridge) {
      RUST.bridge.stage.show(G.scene);
      RUST.bridge.stage.place();
      await painted();
      cullForEngine(G.camera)?.();
      await painted();
    }
  };
  // The first draw asks for the screen passes. Run it right after `warmLobby`'s paced sceneAhead
  // finishes so it compiles screen passes alongside material pipelines on both first and return visits
  // without a serial 2–3.5 s wait at `Lighting the lobby` or a 550–800 ms sync upload stall.
  updateCamera(0, G.player.pos, G.player.model.height, floorUnder(G.player));
  await warmLobby(firstVisit, loadingStep, async () => {
    // The first visit checks the village at the actual spawn in hallOverTheVillage.
    // A second check from the default camera would also draw the practice samples.
    if (firstVisit) return;
    await prepareFirstScene();
    // The village's grid builds in slices. Start it before the first live frame has to
    // share its budget with both pathfinding and the lobby's models.
    prepareWalks(HERO_RADIUS);
    const panelsPending = () => treesUnfinished() || anySheetDeferred() || labelsWaiting();
    const prepareCovered = (): void => {
      if (panelsPending()) {
        overFrame.panels(true);
        sendPainted();
      }
      if (panelsPending()) coveredFrame = requestAnimationFrame(prepareCovered);
    };
    let coveredFrame = requestAnimationFrame(prepareCovered);
    try { await sceneReady(render, undefined, false); }
    finally { cancelAnimationFrame(coveredFrame); }
  });
  let showVillage!: () => void;
  const shown = new Promise<void>(resolve => { showVillage = resolve; });
  warmAfterReveal(shown, loadingLeft);
  void loadingLeft.then(previewHallLooks);
  if (!firstVisit) void loadingLeft.then(landscapeOnly);   // (a phone held upright is asked to turn as the village shows)
  await loadingStep('Setting the square');
  // (the chest's opening is no longer rehearsed here: its panels are the engine's now, and its first opening on a
  // first visit is as smooth without it, its worst frame 14 ms against 21 (`npm run stalls -- --scenario walks
  // --stops stash`), where the rehearsal held the loading screen still 250 ms with its animations paused)
  layOutMapAhead('done');
  await loadingStep('Lighting the lobby');
  // the lobby renders behind the loading screen (to settle) but only starts moving at the
  // reveal, so its opening camera zoom is seen. (Placed before the last wait, which draws what it shows: placed
  // after it, a phone's lobby opened on a view the wait never drew, beige where its ground's pipelines were still
  // compiling, its houses coming in piece by piece, `REVEAL` in engine/pipelinesAside.ts)
  openAtOneOfTheStarts();
  pr1349Opens(); // PR 1349's preview: opened at a stash chest
  updateCamera(0, G.player.pos, G.player.model.height, floorUnder(G.player));
  // (one full frame compiles the post-processing passes (bloom, grade...); drawn again until none of the pipelines
  // it draws with is still compiling, so the lobby is never shown with its ground left out: `sceneReady`)
  await prepareFirstScene();
  if (firstVisit) {
    // (the hall takes the row over)
    if (rowFrame !== undefined) cancelAnimationFrame(rowFrame);
    await hallOverTheVillage();
    await painted();
  }
  // (he's never seen without his head)
  await G.player.headReady();
  // Warm player/village/arena/enemy live `dt > 0` JIT & lazy caches behind the loading screen (restoring clock
  // afterwards) so the first live frame at `revealed = true` doesn't stutter ~60–95 ms right as play starts (`0ME2-Z1G5`).
  const tBeforeWarm = G.time;
  stepGame(1 / 120, true);
  G.time = tBeforeWarm;
  G.dt = 0;
  await painted();
  await sceneReady(render);
  // Drain any sheets deferred while `PIPELINES.booting` was active before the loading screen reveals the lobby.
  if (anySheetDeferred()) await warmPanelsBoot();
  // (and the bottom bar's sculpted pieces, made in a worker since the boot began: shown as they came, the bar
  // stood in pieces for the lobby's first second)
  await barPiecesReady();
  await readyMinimapPaced(painted);
  // On a cold first visit, pace fight-only foe sculpts, non-lobby PBR maps, and forest stumps after the loading
  // screen has left so their workers never compete for CPU cores with boot, the logo-wind reveal, or the first live
  // lobby frames (`hurrySculpts` and `mapsArrived` / `everyMapCome` start them immediately if requested earlier).
  if (!returning) {
    void loadingLeft.then(() => {
      const maps = startDeferredTextures(2);
      setTimeout(() => { void preloadSculpts(1).then(() => maps).then(preloadStump); }, 600);
    });
  }
  const invitation = launchRoom ? await launchRoom : null;
  // (where frames are slow, the hall's other two heroes too, 6 s at the most: `slowRowStood`)
  if (firstVisit) await slowRowStood(6000);
  if (rowFrame !== undefined) cancelAnimationFrame(rowFrame);
  loadingDone(() => {
    revealed = true;
    if (bankKeeper) void openKeptBanks(bankKeeper, () => void saveProfile(G.profile), giveOwed);
    showVillage();
    if (firstVisit) performance.mark('hall revealed', {
      detail: hallHeroes().filter(h => h.player.obj.visible).map(h => h.id),
    });
    recorder.revealed(!navigator.serviceWorker?.controller);
    startHeartbeat();
    // the overlays down the left (performance, network, the battle log) once the loading screen is gone (_perf.scss)
    void loadingLeft.then(() => $('#diag').classList.remove('booting'));
    // PR 1352's preview opens inside the Homestead (loot/pr1352Homestead.ts)
    if (onPr1352()) void loadingLeft.then(() => { if (G.mode === 'menu' && !G.arena.hallShown && !roomHere()) enterRoom('records'); });
    // an invite link: straight into the friend's room (asked for a name tag first if none is kept)
    const room = invitation ?? invitedRoom();
    if (room) joinInvited(room);
    else if (introBiome) void loadingLeft.then(() => {
      if (G.mode !== 'menu' || isCoop() || G.menuOpen) return;
      G.arena.setBiome(introBiome);
      beginRun(1, nextSeed);
    });
    // back from Google's sign-in (loot/cloud.ts): the save slots screen, on to choosing the cloud save
    void googleLanding().then((landing) => {
      if (!landing || G.mode !== 'menu') return;
      openSaves(true);
      showGoogleLanding(landing);
    });
  });
  runFrames(timestamp => frame(timestamp, !firstVisit));
}

// --- the developer mode ----------------------------------------------------------------
/** the developer mode once loaded (src/dev): null in production, where none of it is built */
let dev: DevApi | null = null;

/**
 * The developer mode loaded, behind two locks: the build (`__DEV_TOOLS__`, set by the PR preview's Docker build alone,
 * or a dev build), and the host, a preview's (`pr-N.` or a commit build's `c-...` under ls.wellscoped.dev) or this
 * machine's (the preview's image tried locally). Its module is its own chunk, which a production build never makes.
 */
function previewHost(): boolean {
  const host = location.hostname;
  return /^(pr|c)-[a-z0-9-]+\.ls\.wellscoped\.dev$/.test(host) || host === 'localhost' || host === '127.0.0.1';
}

async function loadDevMode(): Promise<void> {
  const { initDev } = await import('./dev/index');
  const fightWarm = whenWarm(['fight'], (fn: () => void) => fn(), READYING.fight);
  dev = initDev({
    startWave: (wave, biome, training) => fightWarm(() => {
      const heldAlt = ['altleft', 'altright'].filter((key) => input.down.has(key));
      if (G.mode === 'run') toMenu();
      if (G.mode !== 'menu' || heroSelectOpen()) return;
      G.arena.setBiome(biome);
      const seed = nextSeed;
      nextSeed = Math.floor(Math.random() * 2 ** 31);
      beginRun(wave, seed, training);
      for (const key of heldAlt) input.down.add(key);
    }),
    toLobby: () => { if (G.mode === 'run') toMenu(); },
    reset: () => {
      const loaded = { mode: G.mode, biome: G.arena.biome, wave: G.run?.wave ?? 1, training: G.run?.training ?? false, topts: G.run?.topts ?? fairTrainingOpts() };
      toMenu();
      G.arena.setBiome(loaded.biome);
      if (loaded.mode === 'run') fightWarm(() => beginRun(loaded.wave, nextSeed, loaded.training, null, false, loaded.topts));
    },
    switchClass: (id) => {
      // (and not under a trade: what it moves is this hero's, net/trade.ts)
      if (G.mode !== 'menu' || heroSelectOpen() || id === G.player.cls.id || tradeBusy()) return;
      saveClass(id);
      swapHero(id);
      renderMenu();
    },
    gearChanged: () => { profileChanged(); if (G.mode === 'menu') renderMenu(); },
    topView: () => { view = 'top'; },
    whenFightWarm: (fn) => fightWarm(fn),
  });
}

// --- flow -------------------------------------------------------------------------
/** the battleground of the portal the last run went through: the hero comes back out of it */
let cameThrough: (typeof BIOME_IDS)[number] | null = null;
/** whether the run was begun at the war table (in the Homestead): left, the hero is put back at it */
let fromTable = false;

/** the last run was a duel: the hero comes back by the weapons rack, not out of a portal */
let fromDuel = false;
/** how far apart a party's heroes come out of a portal, side by side (m: four fit well within the way's gap) */
const EXIT_APART = 1.2;

/** The lobby. `keepSummary`: a co-op run's summary shown as it ended stays over it until closed (`checkRunOver`). */
function enterMenu(keepSummary = false, choosingFirstHero = false) {
  endIntro(true);
  uncoverFight();
  G.mode = 'menu';
  returnToVillage();
  G.paused = G.menuOpen = G.player.idle = false;
  releaseInput();
  runOver = false;
  // (the village keeps the run's bar for its yard's practice and its minimap)
  showHud(true, true);
  settleReadying();
  hideRunBits();
  showPause(false);
  if (!keepSummary) hideSummary();
  G.arena.showVillage(true);
  // Closing the hall fills the bag with the selected hero's kit. Leave it closed
  // here instead of creating inventory rows for a temporary starter profile.
  if (!choosingFirstHero) showMenu(true);
  G.arena.setCalm(1);
  syncAway();
  // A new challenge clear can charge the medallion before returning to the table.
  if (fromTable) G.player.recomputeStats(G.profile.equipped);
  for (const p of G.players) p.reset();
  updateDuelHud();
  hideDuelResult();
  // (back from a duel, by the weapons rack it was set up at, the party side by side before it)
  const rack = fromDuel ? villageObject('rack') : null;
  fromDuel = false;
  // (the host back at the rack says who is ready again: no one, since the duel began, so every game's menu agrees)
  if (rack) duelOverAtRack();
  if (rack) {
    const dx = rack.at[0] - rack.stand[0], dz = rack.at[1] - rack.stand[1], far = Math.hypot(dx, dz) || 1;
    const aside = (G.player.slot - (COOP.maxPlayers - 1) / 2) * 0.9;
    const facing = Math.atan2(dx, dz);
    G.player.place(new Vec3(rack.stand[0] - (dz / far) * aside, 0, rack.stand[1] + (dx / far) * aside), facing);
    faceCamera(facing);
  } else if (cameThrough) {
    const exit = G.arena.village.exits[cameThrough];
    // (a party side by side across the way, by slot: each game put its hero on the one spot, all standing in one another)
    const beside = isCoop() ? (G.player.slot % COOP.maxPlayers - (COOP.maxPlayers - 1) / 2) * EXIT_APART : 0;
    const at = exit.at.clone();
    const row = isCoop() ? Math.floor(G.player.slot / COOP.maxPlayers) * EXIT_APART : 0;
    at.x += Math.cos(exit.facing) * beside + Math.sin(exit.facing) * row;
    at.z += Math.cos(exit.facing) * row - Math.sin(exit.facing) * beside;
    G.player.place(at, exit.facing);
    faceCamera(exit.facing);
  }
  if (fromTable) { fromTable = false; backToWarTable(G.player.slot); }
  practising = false;
  setZoom(CAMERA.lobbyZoom);
  spawnDummies();
  if (session.status !== 'off' || coopOpen()) renderCoop();
  buildNextRunAhead();
}

// --- the village ------------------------------------------------------------------
/** Whether the village takes the hero's input: the lobby up, with no screen or menu over it. */
const villageActive = (): boolean => villageUp() && !villageMapOpen();
/** The same, the large map open or not. */
const villageUp = (): boolean =>
  !arranging() && !homesteadOpen() && !welcoming() &&
  revealed && G.mode === 'menu' && !G.menuOpen && !heroSelectOpen() && !savesOpen() && !handOverOn() && !flippingGlass() && !drawingCup()
  && G.arena.place === 'village';

/** A village object used (game/village.ts): what it opens (game/villageUses.ts, each kind registered by its owner). */
function useObject(o: VillageObject): void {
  // (come to with the map open, on the way to what was picked on it)
  setVillageMap(false);
  sfx.click();
  useNowOf(o).use(o);
}

/** What's put away before an object opens what it opens: a card, the panels. */
function clearForUse(): void {
  showVillageCard(null);
  openPanels(null);
}

/** A card the object shows (a portal's, the chronicle's...), still up while it's that object's. */
const cardUse = (use: (o: VillageObject) => void): UseOf => ({ use, shows: (o) => villageCardOf() === o });

// the lobby's own kinds of object (a talk's and Odo's counter are ui/talk.ts's and ui/merchant.ts's)
villageUse('portal', cardUse((o) => {
  // (the portal's battleground the run's, each hero can lead a group)
  chooseWarTable(false);
  if (o.biome) { G.arena.setBiome(o.biome); selectTraining(false); sendLobbyChoice(); }
  openPanels(null);
  showVillageCard(o);
}));
// (left, the stash alone is put away: the inventory open as he came to the chest stays open, from play: "moving
// away from stash should only close stash and not the inventory .... if it was open before player accessed the
// stash")
let beforeChest: Panels = null;
villageUse('stash', {
  use() {
    const before = panelsOpen();
    if (before !== 'chest') beforeChest = before;
    clearForUse();
    openPanels('chest');
    completeStep('stash');
  },
  leave() {
    const back = beforeChest === 'inventory' ? 'inventory' : null;
    beforeChest = null;
    if (panelsOpen() === 'chest') openPanels(back);
  },
  shows: () => panelsOpen() === 'chest',
});
villageUse('heroes', {
  use() {
    recorder.mark('hero selection requested');
    clearForUse();
    askForHeroes();
  },
  shows: () => heroSelectOpen(),
});
villageUse('coop', { use() { openCoop(true); }, leave() { openCoop(false); }, shows: () => coopOpen() });
villageUse('chronicle', cardUse((o) => { openPanels(null); showVillageCard(o); }));
villageUse('pvp', cardUse((o) => { openPanels(null); showVillageCard(o); }));
villageUse('help', { use() { showHelp(true); completeStep('notice'); }, leave() { hideHelp(); }, shows: () => helpOpen() });
villageUse('enter', {
  use(o) {
    clearForUse();
    if (offersHomes(o)) showHomestead('door');
    else if (o.into) enterRoom(o.into, '', o.comes);
  },
  shows: () => false,
});
villageUse('leave', { use() { clearForUse(); leaveRoom(); }, shows: () => false });
villageUse('records', cardUse((o) => { openPanels(null); writeRecords(); showVillageCard(o); }));
villageUse('guide', { use() { clearForUse(); showGuide(); }, shows: () => guideOpen() });

/** The hero walked off from `o`, whose panel or card was open: put away. */
function leaveObject(o: VillageObject): void {
  if (villageCardOf() === o) showVillageCard(null);
  useNowOf(o).leave?.(o);
}

/** Whether what `o` opened is still up. */
function objectShows(o: VillageObject): boolean {
  return useNowOf(o).shows(o);
}

/** The inventory or the stash opened or put away: the chest's lid follows; put away, the village forgets it. */
function panelsChanged(open: Panels): void {
  G.arena.village.setChest(open === 'chest');
  if (open !== 'chest') closedFrom(villageObject('chest'));
}

/** the next run's seed, its props built ahead in the lobby (`buildNextRunAhead`) */
let nextSeed = Math.floor(Math.random() * 2 ** 31);
/** how many lobby visits have built the next run's props ahead: a visit's builder stops once another starts */
let aheadVisit = 0;

/**
 * The next run's props (its columns: `Biome.rollAhead`) built ahead while the lobby stands, a piece a task, so the
 * run's start only puts them in: built as it began, they were a task of 43 to 56 ms (`npm run stalls -- --scenario
 * boot`, the frames held up from Start). A guest takes its host's seed at the start, and builds them then.
 */
function buildNextRunAhead(): void {
  const visit = ++aheadVisit;
  const step = (): void => {
    if (visit !== aheadVisit || G.mode !== 'menu') return;
    if (!G.arena.rollAhead(nextSeed)) setTimeout(step, AHEAD_PAUSE_MS);
  };
  setTimeout(step, AHEAD_PAUSE_MS);
}
/** the pause between two pieces of the next run's props built ahead (ms): one a frame or so */
const AHEAD_PAUSE_MS = 16;

/**
 * `press` (Start, a duel's), but where its battleground isn't built yet (the village's first run in it): that readied
 * first, the fight's own warm-up with it under one bar (game/biomeReady.ts), and then `act`. Through `whenWarm` the
 * fight's bar filled and then the biome's began again from nothing.
 */
function biomeFirst(press: () => void, act: () => void, ground = (): BiomeId => G.arena.biome): () => void {
  return () => {
    const id = ground();
    // (a guest's press waits for the host, who readies it)
    if (isGuest() || biomeReady(id)) press();
    else void readyBiome(id, nextSeed).then(() => { if (G.mode === 'menu') act(); });
  };
}

const tableBattle = (training: boolean, opts: TrainingOpts) => training && !!(opts.trial || opts.knobs);

/** Reserve just this hero in the village, keeping the room and everyone else's plans intact. */
function startSolo() {
  if (G.mode !== 'menu' || !isCoop() || villageCardOf()?.use !== 'warTable' || choosingChallenge()) return;
  if (patchBuild) return banner('War Table', 'Leave the Patch room to play a custom battle.');
  const opts = selectedTrainingOpts();
  takePortal([selfId()], G.arena.biome, opts.trial ? 1 : selectedWave(), opts);
}

/** At a portal, any hero can lead a party. Only the host can start a shared table battle. */
function start() {
  const portal = villageCardOf();
  if (isGuest() && portal?.use === 'warTable') return startSolo();
  if (isCoop() && portal?.use === 'portal' && portal.biome) {
    // (a Versus room's mob player goes with a heroes' party, never leads one, but where the room brings AI heroes:
    // then he leads the mob side out against them, game/aiHeroes.ts)
    if (versusOn() && sideOf() === 'mob') {
      if (versusRoom.ai > 0 && !onExpedition()) return takePortal([], portal.biome, selectedWave());
      return banner('You play the foes', 'A party of heroes takes you along as it goes');
    }
    const biome = portal.biome, wave = selectedWave();
    if (!onExpedition()) chooseParty(biome, wave, party => {
      if (isHost() && !extendedParty() && !partnerInRun() && party.length === G.players.length && party.length > 1
          && G.arena.biome === biome && biomeReady(biome) && session.max <= COOP.maxPlayers && !versusOn()) {
        launch(wave, false, selectedTrainingOpts());
      } else takePortal(party, biome, wave);
    });
    return;
  }
  if (isGuest() || (isHost() && partnerInRun()) || (trainingSelected() && choosingChallenge())) return;
  // (its battleground built and warmed first, under the fight's bar, before the guests are told: game/biomeReady.ts)
  if (!biomeReady(G.arena.biome)) { void readyBiome(G.arena.biome, nextSeed).then(() => { if (G.mode === 'menu') start(); }); return; }
  const training = trainingSelected(), topts = selectedTrainingOpts();
  const wave = training && topts.trial ? 1 : selectedWave();
  // Keep the party start, seed and local scene switch together, after the table is covered.
  if (tableBattle(training, topts)) {
    if (patchBuild && isCoop()) return banner('War Table', 'Leave the Patch room to play a custom battle.');
    const biome = G.arena.biome;
    tableTransition(() => {
      if (!isGuest() && !partnerInRun() && G.arena.biome === biome) launch(wave, training, topts);
    });
  } else launch(wave, training, topts);
}

function launch(wave: number, training: boolean, topts: TrainingOpts) {
  if (patchBuild && isCoop() && (!isHost() || !fightServer.id || !fightServer.wanted || tableBattle(training, topts))) {
    return banner('Patch server unavailable', 'Wait for the room to open before starting a fight.');
  }
  if (extendedParty()) return banner('Training supports four heroes', 'Use a portal to choose a smaller party for a battle');
  // (the props a run shapes anew: its columns, its stumps; the guests' built from the same)
  const seed = nextSeed;
  nextSeed = Math.floor(Math.random() * 2 ** 31);
  sendStart(G.arena.biome, wave, seed, training, topts);
  beginRun(wave, seed, training, null, false, topts);
  // (a fight on our server waits for the host's game too, as for every guest's: net/fightServer.ts)
  if (fightGuest()) sendInRun();
}

/** The host begins the duel as set up at the rack (ui/pvpMenu.ts): every game in the room goes to its battleground. */
function startDuel() {
  if (!isHost() || G.mode !== 'menu' || partnerInRun()) return;
  if (patchBuild && (!fightServer.id || !fightServer.wanted)) return banner('Patch server unavailable', 'Wait for the room to open before starting a duel.');
  if (extendedParty()) return banner('Four heroes per duel', 'Duels require a village group of four or fewer');
  const setup = setupNow();
  if (!biomeReady(setup.ground)) { void readyBiome(setup.ground).then(startDuel); return; }
  const seed = nextSeed;
  nextSeed = Math.floor(Math.random() * 2 ** 31);
  G.arena.setBiome(setup.ground);
  sendDuelStart(setup, seed);
  beginRun(1, seed, false, setup);
}

/** A guest: the host began a duel. */
function guestDuel(setup: DuelSetup, seed: number) {
  if (patchBuild && !isCoop()) return;
  if (!biomeReady(setup.ground)) { void readyBiome(setup.ground).then(() => guestDuel(setup, seed)); return; }
  G.arena.setBiome(setup.ground);
  beginRun(1, seed, false, setup);
  sendInRun();
}


/** A guest's run the host started, its fight warm, waiting for the joining bar to be drawn (`joinWhenShown`). */
let joinAsked: { biome: BiomeId; wave: number; seed: number; training: boolean; topts: TrainingOpts; frames: number; watch?: RunWatch } | null = null;
/** the frames counted from the host's start before a warm guest's run begins in one task, so the joining bar is
 *  drawn and painted in at least one of them (a slow device's start took seconds, and nothing said the host had
 *  started: #561; `lab coop`'s warm start: the bar shown a frame, as its run began) */
const JOIN_SHOWN_FRAMES = 2;

/**
 * A guest: the host started a run. Its joining bar shows at once, warm or not, over whatever it had open, which is
 * put away (the hall of heroes, the save slots, the map, a dialog: the run began under them, unseen), and its run
 * begins once its fight's programs are warm and the bar has been drawn. Till then the host is told how far it is.
 */
function guestStarted(biome: BiomeId, wave: number, seed: number, training: boolean, topts: TrainingOpts = fairTrainingOpts()) {
  watchAsked = null;   // (a run of its own now: the one it was readying to watch is over)
  readyingAfresh();
  showJoining(true);
  closeHeroSelect();
  openSaves(false);
  setVillageMap(false);
  openCoop(false);
  hideHelp();
  // (the host's battleground built and warmed here first, if it isn't: game/biomeReady.ts)
  afterBiome(biome, () => joinWhenWarm(biome, wave, seed, training, topts));
}
const joinWhenWarm = whenWarm(['fight'], (biome: BiomeId, wave: number, seed: number, training: boolean, topts: TrainingOpts) => {
  joinAsked = { biome, wave, seed, training, topts, frames: JOIN_SHOWN_FRAMES };
}, READYING.join);

/** A guest that joined its party's run under way chose to watch it (net/watchJoin.ts, #956): readied as a start is,
 *  under the joining bar, then begun with its hero out of it. The host waits for none of it. */
let watchAsked: RunWatch | null = null;
/** the party's run seen under way since the watch was asked (the host's first report may come after its welcome) */
let watchSeen = false;
function guestWatch(w: RunWatch) {
  watchAsked = w;
  watchSeen = partnerInRun();
  showJoining(true);
  closeHeroSelect();
  openSaves(false);
  setVillageMap(false);
  openCoop(false);
  hideHelp();
  afterBiome(w.biome, () => watchWhenWarm(w));
}
const watchWhenWarm = whenWarm(['fight'], (w: RunWatch) => {
  if (watchAsked === w) joinAsked = { ...w, frames: JOIN_SHOWN_FRAMES, watch: w };
}, READYING.join);

/** Every frame: a guest joining its host's run tells the host how far it is, and begins it once its bar is drawn; a
 *  guest no longer in the room (its host gone, the room left) joins nothing. */
function joinWhenShown() {
  if (!isJoining()) return;
  // (a watch whose run ended meanwhile, the party back in the village: nothing to watch)
  if (watchAsked && partnerInRun()) watchSeen = true;
  if ((!isGuest() && !onExpedition()) || G.mode !== 'menu' || (watchAsked && watchSeen && !partnerInRun())) { joinAsked = null; watchAsked = null; showJoining(false); return; }
  if (!watchAsked) sendReadying(joiningShare());
  if (!joinAsked || --joinAsked.frames > 0) return;
  const { biome, wave, seed, training, topts, watch } = joinAsked;
  joinAsked = null;
  watchAsked = null;
  if (watch) watchStart(watch);
  else if (tableBattle(training, topts)) tableTransition(() => {
    if ((isGuest() || onExpedition()) && isJoining()) guestStart(biome, wave, seed, training, topts);
  });
  else guestStart(biome, wave, seed, training, topts);
}

/** The run joined under way, begun watched: the fight's server told as a start tells it, no `inrun` (none waits). */
function watchStart(w: RunWatch) {
  serverFightTold(w.fs);
  G.arena.setBiome(w.biome);
  beginRun(w.wave, w.seed, w.training, null, true, w.topts);
  showJoining(false);
}

function guestStart(biome: BiomeId, wave: number, seed: number, training: boolean, topts: TrainingOpts = fairTrainingOpts()) {
  G.arena.setBiome(biome);
  // (a Versus mob player's hero is out of the run from its start: he plays the foes, net/versus.ts)
  beginRun(wave, seed, training, null, goesAsMob(), topts);
  showJoining(false);
  // (the host's countdown held till now: a slow device's readying outlasted it, and the wave came without it)
  if (fightGuest()) sendInRun();
}

function beginRun(wave: number, seed: number, training = false, duel: DuelSetup | null = null, watching = false, topts: TrainingOpts = fairTrainingOpts()) {
  // (a way in that didn't ready its battleground, a dev build's wave picked: readied first, game/biomeReady.ts)
  if (!biomeReady(G.arena.biome)) {
    void readyBiome(G.arena.biome, seed).then(() => { if (G.mode === 'menu') beginRun(wave, seed, training, duel, watching, topts); });
    return;
  }
  runBegun(G.arena.biome, seed, training, !!duel, topts);
  endTrades('a run started');   // a trade in the lobby is off, nothing moved (net/trade.ts)
  clearGround();   // what's left on the lobby floor is lost
  fromDuel = !!duel;
  // (a battle begun at the Homestead's war table, a timed mode's or a custom one: left, back to the table)
  fromTable = tableBattle(training, topts);
  cameThrough = G.arena.biome;
  showVillageCard(null);
  closedFrom();
  clearPendingRoom();
  leaveRoom(true);
  G.arena.showVillage(false);
  G.arena.rollProps(seed);
  G.arena.restoreProps();
  releaseVillagePause();
  showMenu(false);
  hideTooltip();
  showHud(true);
  buildHotbar(G.player);   // the loadout may have changed in the lobby
  // (Auto's trial of the level above ended before the fight: a level never switches in one, core/quality.ts)
  const auto = autoRunBegins();
  if (auto) recorder.mark(`quality auto: ${auto}`);
  G.mode = 'run';
  G.player.sandbox = false;
  practising = false;
  syncAway();
  setZoom(CAMERA.runZoom);
  G.arena.restoreProps();
  startRun(wave, training, duel, watching, topts);
  renderSpoils();
  updateDuelHud();
  // (a duel's arena waits for its players under the bar already, and the war table's under its own veil)
  if (!duel && !fromTable) coverBattle(G.arena.biome);
  performance.mark('run begun');
}

/** Whether the lobby shows the run's bottom bar this frame: in the village's yard (where alone skills are cast) with
 *  its panels out of the way (practice), or anywhere with the bag open where the bar is its skill bar (`barInBag`).
 *  With the skill book open none is cast (`Player.rebinding`). Every other cast is real, the bag open or not: costs
 *  and cooldowns as in a run (from play: "lets remove free casting option... all casts will always be real"). */
let practising = false;
let bagBar = false;
function syncPractice() {
  // (the book where the key bar is: the screen turned or touch taken up moves it)
  placeBook();
  G.player.inBag = G.mode === 'menu' && panelsOpen() !== null && !heroSelectOpen();
  G.player.rebinding = G.player.inBag && bookOpen();
  if (G.mode !== 'menu') return;
  // (the trial's fight in the Deep is practice as the yard is: its skill bar, game/trialFight.ts)
  const inPractice = inVillageYard(G.player.pos.x, G.player.pos.z) || TRIAL.on;
  const now = lobbyPractice() && inPractice && !heroSelectOpen();
  const bag = barInBag() && !heroSelectOpen();
  if (now === practising && bag === bagBar) return;
  practising = now;
  bagBar = bag;
  if (now || bag) buildHotbar(G.player);
  showHud(true, true, now, bag);
  markHotbar();
}

function toMenu(keepSummary = false) {
  abandonRun();
  enterMenu(keepSummary);
}

/** Player-facing exits only. Developer resets and run setup need the lobby immediately. */
function leaveBattle(keepSummary = false) {
  if (fromTable) tableTransition(() => toMenu(keepSummary));
  else toMenu(keepSummary);
}

/** The host's battleground, starting wave and War Table options, shown in the guests' lobbies. */
function sendLobbyChoice() {
  if (!isGuest()) sendLobby(G.arena.biome, selectedWave(), trainingSelected(), selectedTrainingOpts());
}

/** The training fall's Rise: back on his feet, whole, where he fell, and the panel put away. */
function reviveFall() {
  hideSummary();
  reviveTrainingFall();
}

/** The training fall's Begin-again: the wave from its countdown, on every game, and the panel put away. */
function restartFall() {
  hideSummary();
  // (a timed mode's Try again: from its first wave, its clock at nothing)
  if (G.run?.topts.trial) restartTrial();
  else restartTrainingWave();
}

/** The training fall's Continue: the next wave from its countdown, on every game, and the panel put away. */
function continueFall() {
  hideSummary();
  continueTrainingWave();
}

/** The summary closed: back to the lobby, or (in co-op, with the run still on) watch the others; over the lobby, a
 *  co-op run's last summary (`checkRunOver`) just closes. */
function summaryDone() {
  if (G.mode === 'menu') { hideSummary(); return; }
  // (a timed mode's end left, the host's or one alone: the party back to the war table together)
  if (G.run?.trialEnd) { if (!fightGuest()) endRun(); leaveBattle(); return; }
  if (G.run && G.run.phase !== 'over' && G.players.some((p) => !p.local && p.inRun)) { hideSummary(); return; }
  leaveBattle();
}

/** A bank this browser refused to store before, found again on the player's Patch account (loot/keptBanks.ts). */
function giveOwed() {
  const items = creditOwed(G.profile);
  if (!items) return;
  if (G.mode === 'menu') renderMenu();
  banner('Bank recovered', `${items} item${items === 1 ? '' : 's'} sorted into your inventory and stash`);
}

/** Losing the platform room ends its fight. Never turn a lost referee into a local bank. */
function roomLost(why: string) {
  if (G.mode === 'run') toMenu();
  banner('Room closed', why);
}

/** This game's fight lost, the room still open: the same, back in its village. */
function fightLost(why: string) {
  if (G.mode === 'run') toMenu();
  banner('Fight lost', why);
}

/** The host left mid-run: the guest keeps its spoils. */
function hostGone() {
  // (a duel is the host's to rule: without him it's over, back to the village)
  if (G.mode === 'run' && G.run?.duel) toMenu();
  else if (G.mode === 'run') fightEnded();
}

// --- choices -------------------------------------------------------------------------
function chooseBank() {
  const r = G.run;
  if (!r || r.topts.trial || r.phase !== 'cleared' || !G.player.active) return;
  if (fightGuest()) sendFight({ t: 'bank' });
  if (!r.training) noteBank();   // the choice taught until a few banks (ui/choiceLesson.ts)
  bankRun();
}

function chooseContinue() {
  const r = G.run;
  if (!r || r.topts.trial || r.phase !== 'cleared' || !G.player.active || r.votes.has(G.player.slot) || r.sending) return;
  // (into a boss wave: its boss loaded and warmed first, under the fight's bar, game/bossReady.ts)
  const next = r.training ? r.wave : r.wave + 1;
  // (the button spins meanwhile; its readying failed: said, the button back, and the next press readies it again)
  if (!bossReady(G.arena.biome, next)) {
    r.sending = 'boss';
    showDecision();
    const settled = () => { r.sending = null; };
    const readied = () => { settled(); chooseContinue(); };
    void readyNextBoss(next).then(readied, (error) => { settled(); bossNotReady(error); });
    return;
  }
  if (fightGuest()) sendFight({ t: 'vote' });
  continueRun();
}

/** The next wave's boss couldn't be readied (its code didn't load): Continue said not taken, to be pressed again. */
function bossNotReady(error: unknown): void {
  console.error('readying the next boss failed', error);
  if (G.run?.phase === 'cleared' && G.player.active) showDecision();
  banner('The next wave isn\'t ready', 'Press Continue again');
}

/** The lab's boot (window.__dev): every need warmed at once, and every boss with them (readied at its wave in play). */
function labHurry(): void {
  hurry();
  void readyEveryBoss();
  void readyEveryBiome();
  void readyEveryRoom();
}

function clearWorldHover(): void {
  clearSitHint();
  clearVillageHover();
}

/** The pause menu. Solo it stops the game; in co-op the game goes on and the character stands idle. */
/** The game held under the pause menu, or let go; the menu itself left out of sight with `shown` false (the guide
 *  opened from the game). */
function openPause(open: boolean, shown = true) {
  // (kept open while the profiler runs, the game's frames held till it's done: closing it, Esc, cancels it,
  // ui/profileTab.ts)
  if (!open && profiling()) {
    cancelProfile();
    return;
  }
  if (open) clearWorldHover();
  G.menuOpen = open;
  pauseIntro(open);
  G.paused = open && !isCoop();
  G.player.idle = hallOpen() || chessOpen() || (open && isCoop());
  // Pointer lock can be lost just as the tab stops getting frames.
  setCombatPaused(G.paused);
  if (shown) showPause(open);
  else coverTables(open);
}

function resume() { openPause(false); }

/** whether the bug report's form was opened with no pause menu under it (a link outside the menu, a harness): it then
 *  holds the game as the menu would, and lets it go as it closes */
let reportAlone = false;

/** The bug report's form (ui/bugReport.ts) over whatever is up: solo the game stops under it, in co-op it goes on and
 *  the hero stands idle, as with the pause menu. */
function openReport() {
  if (bugReportOpen()) return;
  reportAlone = !G.menuOpen;
  if (reportAlone) {
    clearWorldHover();
    pauseIntro(true);
    G.menuOpen = true;
    G.paused = !isCoop();
    G.player.idle = hallOpen() || isCoop();
  }
  openBugReport();
}

/** The form closed: back to the pause menu under it, or to the game if it was opened alone. */
function reportClosed() {
  if (reportAlone) {
    pauseIntro(false);
    G.menuOpen = G.paused = false;
    G.player.idle = hallOpen();
  }
  reportAlone = false;
}

/** Photo mode (P, the pause menu's button: ui/photo.ts), from the pause menu (which it goes back to) or the game; never
 *  over the hero selection screen or the save slots, which stage the camera themselves, nor over the bug report's
 *  form, a talk, Odo's trade, a co-op trade or Play together and How to play (a talk frames the camera itself, and a
 *  trade's or a dialog's state would wait unseen under it). */
function openPhoto(): void {
  if (introPlaying()) return;
  if (photoOn() || !photoAllowed() || heroSelectOpen() || savesOpen() || profiling() || bugReportOpen()) return;
  if (dialogOpen() || guideOpen()) return;
  const fromPause = G.menuOpen;
  if (fromPause) showPause(false);
  enterPhoto(fromPause);
}

/** Abandon from the pause menu: solo back to the lobby; in co-op out of the run (spoils lost), watching the rest. */
function abandon() {
  openPause(false);
  // (a duel left: a fighter's side gives the match up, game/duel.ts)
  if (G.mode === 'run' && G.run?.duel) { quitDuel(); return; }
  // (the host out of the run, a guest playing on: his game runs their fight, and goes back with them at its end)
  if (runsOthersFight()) return;
  // (a mob player whose game drives the AI heroes: the next of his mob team takes their fight on as he goes, or with
  // none left they leave with him, the run over: net/session.ts aiFightHandedOn)
  const handsOn = mobTeamFightsOn();
  if (fightHost() && G.mode === 'run' && !G.player.inRun && G.run?.phase !== 'over' && !handsOn && aiHeroesLeave()) return;
  if (!isCoop() || G.mode !== 'run' || !G.run || G.run.phase === 'over' || !G.player.inRun) { leaveBattle(); return; }
  if (fightGuest()) sendFight({ t: 'abandon' });
  if (G.player.alive) G.player.die();
  playerOut(G.player, 'dead');
}

/** The village's hall of heroes used: the hero selection screen over the hall of heroes, the lobby's panels out of the way. */
function changeHero(): void {
  if (G.mode !== 'menu' || G.paused || heroSelectOpen()) return;
  showMenu(false);
  const p = G.player.pos;
  openHeroSelect(inHall(p.x, p.z) ? CLASS_IDS[heroLookedAt()] : G.player.cls.id, false, painted);
}

/** A hero chosen on the selection screen: the new class brings its own profile (gear, stash, records) and loadout; a
 *  class never played in this slot keeps the starter gear the screen showed him in. A first visit's choice is kept,
 *  so the next visit opens on the lobby. */
function chooseHero(id: string, profile: Profile) {
  if (G.mode !== 'menu' || tradeBusy()) return;
  saveClass(id);
  if (id === G.player.cls.id) return;
  if (!peekProfile(id, saveSlot())) saveProfile(profile);
  swapHero(id);
  sendLobbyChoice();   // its records set the starting wave
}

/** The selection screen closed (a hero chosen, or Back): the lobby again, its dummies back up, the hero in the look
 *  picked there (another look built again; another hair colour worn at once). */
function heroSelectClosed() {
  if (G.mode !== 'menu') return;
  restyleHero();
  spawnDummies();
  showMenu(true, 'hall');
  enterPendingRoom();
  // (a first visit's tour, once, after the hero is chosen and before the training: game/tour.ts)
  tourIfPending(true);
}

/** The pause menu's Tour the village: the pause put away, the tour begun from where he stands (game/tour.ts). */
function openTour(): void {
  if (!tourAllowed() || heroSelectOpen() || savesOpen() || dialogOpen() || guideOpen()) return;
  if (G.menuOpen) openPause(false);
  startTour();
}

/** What must be warm before save slot `n` is played: nothing where its hero is of the class on show, his programs the
 *  lobby's own, or the fight's and the other heroes' programs. */
const slotNeeds = (n: number): Need[] => {
  const shown = G.player.cls.id;
  return savedClass(shown, n) === shown ? [] : ['fight', 'heroes'];
};

/** Lobby save slot pick (or the slot in play erased, or moved by the cloud save): the slot's last hero, or in an empty
 *  slot a fresh one of the class on show. One of the class on show takes the slot's gear, look and keys where he
 *  stands. */
function switchSaveSlot(n: number) {
  if (G.mode !== 'menu' || tradeBusy()) return;
  setSaveSlot(n);
  const id = savedClass(G.player.cls.id);
  chooseLooks(n, id);
  saveClass(id);
  reloadHeroInPlace(id);
  heroSelectSlotSwitched(id);   // switched from over the hero selection screen: its hall on the slot's heroes
  renderMenu();
  sendLobbyChoice();   // its records set the starting wave
}

/**
 * The hero of `id` as his save in the slot in play has him now. The class on show takes the save's gear, stats, look
 * and keys where he stands (a rebuild held the page some 170 ms, P0XN-9J38). Another class is built (`swapHero`).
 */
function reloadHeroInPlace(id: string): void {
  readStashFilterAgain();
  const next = loadProfile(id);
  if (G.player.cls.id !== id) {
    swapHero(id);
    return;
  }
  G.profile = next;
  // (his keys are kept by weapon style: with his weapons held as before he kept the old ones, and the next key bound
  // wrote them over those that came down)
  G.player.readKeysAgain();
  G.player.wearLook(profileLook(next));
  profileChanged();
}

/**
 * The player's settings as the cloud save's `shared` part has just written them, played at once: the volumes and their
 * sliders, the portraits, the colour his hero wears (a room's stays). Each is kept in memory from the boot, and a sync
 * runs 2 s after it: a volume set on another device was heard here only once the game was opened again, and moving one
 * slider before then sent the other two back up as they were.
 */
function settingsCameDown(): void {
  readVolumesAgain();
  renderVolumeOptions();
  readBetasAgain();
  readPortraitsAgain();
  if (G.player.colour !== ownColour()) G.player.setColour(ownColour());
}

/**
 * Slot 1, played, changed under the game by the cloud (`classes`: the heroes whose copy came down). The hero in play,
 * if his copy came down, is built again from it at once: his programs are the lobby's own, warm. Left to wait for the
 * slot's switch (`useSlot`, which waits for the other heroes' programs and the fight's), the game played his old copy
 * meanwhile, a slow device's warm-up long, and saved it over the download as he played (a bank, gear off the floor):
 * the cloud's change was lost on this device and then in the cloud (#556). Another class to play (the class last
 * played came down) still waits for its programs.
 */
function cloudCameDown(classes: string[], useSlot: (n: number) => void): void {
  const playing = G.player.cls.id;
  if (classes.includes(playing)) {
    reloadHeroInPlace(playing);
    heroSelectSlotSwitched(playing);
    renderMenu();
    sendLobbyChoice();
  }
  // (the house's curios dressed again where he stands in it: any hero's copy that came down may hold the slot's
  // curios or their arrangement, the hero in play's or not; dressed as he walked in, it showed the old ones)
  if (roomHere() && inOwnHouseRoom(roomHere()!)) writeHome();
  if (savedClass(playing) !== playing) useSlot(1);
}

/** The hero played here saved by another tab of the game: refreshed from that save, as a cloud download of him is
 *  (`cloudCameDown`), and the house's curios dressed again where he stands in it. */
function heroWrittenElsewhere(): void {
  const playing = G.player.cls.id;
  reloadHeroInPlace(playing);
  heroSelectSlotSwitched(playing);
  renderMenu();
  sendLobbyChoice();
  if (roomHere() && inOwnHouseRoom(roomHere()!)) writeHome();
}

/** The floor the camera follows `p` on: in the village the one he stands on (its terrace, a stair). */
const floorUnder = (p: Player): number => p.obj.position.y;

/** The floor under what the camera follows: a hero's, or the ground under a free camera and its lift (its `y`). */
function focusFloor(focus: { pos: Vec3; player?: Player | null }): number {
  if (focus.player) return floorUnder(focus.player);
  return groundHeight(focus.pos.x, focus.pos.z) + focus.pos.y;
}

/**
 * A first visit's village waited for, then the hall of heroes put up in its place for the boot's last wait: the
 * village is what the hero's pick shows, and drawn there first its pipelines were asked for in play, behind the other
 * heroes' warm-up, which a GPU compiles one at a time (`compileOnce`): from play on a new preview, the village shown
 * with its ground and walls left out for 3.4 s after the pick ("white/blank scene again in village... only happens
 * on cold startup", report K74F-VDJ9; `npm run lab -- shownwhole --first --boot auto`).
 */
async function hallOverTheVillage(): Promise<void> {
  await sceneReady(render, undefined, false);
  openHeroSelect(G.player.cls.id, true, painted);
  showMenu(false);
  lobbyLaidOut();
}

/** PR 1349's preview opens at a stash chest (`loot/pr1349Stash.ts`): before the hall's on its porch, or in the Homestead at its
 *  chest once the rooms are warm and the lobby is open (its lid up as he stands there). */
function pr1349Opens(): void {
  const at = pr1349Start();
  if (!at) return;
  if (at === 'hall') {
    const chest = villageObject('hallchest');
    if (!chest) return;
    G.player.place(new Vec3(chest.stand[0], groundHeight(chest.stand[0], chest.stand[1]), chest.stand[1]), Math.PI);
    faceCamera(Math.PI);
    return;
  }
  const waited = window.setInterval(() => {
    if (G.mode !== 'menu' || roomHere() === 'home') {
      if (roomHere() === 'home') {
        const [x, z] = HOUSE_OBJECTS.find(o => o.room === 'home' && o.id === 'chest')!.stand;
        G.player.place(new Vec3(x, groundHeight(x, z), z), Math.PI);
        faceCamera(Math.PI);
        window.clearInterval(waited);
      }
      return;
    }
    enterRoom('home');
  }, 500);
  window.setTimeout(() => window.clearInterval(waited), 90000);
}

/** A game opens at one of the village's places, at random. */
function openAtOneOfTheStarts(): void {
  const start = START_SPOTS[Math.floor(Math.random() * START_SPOTS.length)];
  const [x, z] = start.at;
  G.player.place(new Vec3(x, groundHeight(x, z), z), start.facing);
  faceCamera(start.facing);
}

/** The hero of `id` from the save slot in play takes the old one's place: a swap in place, not a respawn.
 */
function swapHero(id: string) {
  const at = G.player.pos.clone(), facing = G.player.facing;
  G.player.dispose(retireAfterHall);
  // the old hero's skill visuals go with it
  clearProjectiles(); clearBurns(); clearEffects(); clearLights(); particles.clear();
  G.profile = loadProfile(id);
  const old = G.player;
  G.player = takeSpareHero(id, G.profile) ?? new Player(id, G.profile.equipped, true, undefined, profileLook(G.profile));
  G.player.slot = old.slot;
  G.player.spawn.copy(old.spawn);
  G.players[G.players.indexOf(old)] = G.player;
  G.player.place(at, facing);
  buildHotbar(G.player);
  sendLook();
}

/** The lobby's hero in the look his profile has: another hair colour at once, another head once it can be drawn. */
function restyleHero(): void {
  const look = profileLook(G.profile), { heroLook, cls } = G.player;
  if (cls.id !== G.profile.classId || (heroLook.preset === look.preset && heroLook.hair === look.hair)) return;
  G.player.wearLook(look);
  sendLook();
}

// gear can change what a key fires (a shield skill falls back without one), so the hotbar is rebuilt.
// The hero stays where it stands (the lobby can be practised in)
function profileChanged() {
  const p = G.player, at = p.pos.clone(), facing = p.facing;
  p.recomputeStats(G.profile.equipped);
  // (between a run's waves gear changes keep his health's share and his energy: no heal for a swap,
  // game/gearBetweenWaves.ts; Continue makes him whole as before)
  if (G.mode === 'run') {
    p.energy = Math.min(p.energy, p.stats.maxEnergy);
    buildHotbar(p);
    sendLook();
    return;
  }
  p.reset();
  p.place(at, facing);
  buildHotbar(p);
  sendLook();
}


// --- views ------------------------------------------------------------------------
/** the view, cycled with V in a run and in the lobby alike (on touch, the camera button beside the pause) */
let view: ViewMode = 'top';
const crosshair = document.getElementById('crosshair')!, lookHint = document.getElementById('look-hint')!;

function syncView(): void {
  // (the inventory between waves put away once the choice is gone, before the lock is weighed)
  updateGearBetweenWaves();
  // (a Versus mob player's run begins from above: game/versus.ts)
  if (takeTopView() || ghostSeesFromAbove()) view = 'top';
  setView(view);
  input.centerAim = view !== 'top';
  // mouse look holds the pointer through the run, the bank-or-continue choice included (B / C
  // pick there), and lets go for the pause menu and the run's end; in the lobby, while its panels
  // are stowed and no screen of its own is up (the hall of heroes, walked to and used, kept the lock and hid the
  // pointer over its cards; the pointer is free for them otherwise)
  const phase = G.run?.phase;
  // (a Versus mob player's hero is out of the fight, and the foe he plays is his body: from play, "after possessing a
  // foe, I dont have camera control with mouse in 3rd or 1st person")
  const playing = G.player.active || !!possessedHere();
  const inRun = G.mode === 'run' && playing && (phase === 'countdown' || phase === 'fighting' || phase === 'cleared');
  const inLobby = G.mode === 'menu' && menuStowed() && !savesOpen()
    && !villageCardOf() && !cardOpened() && !villageMapOpen() && !heroSelectOpen() && !dialogOpen();
  // (the run's summary is a screen of its own over either: its items' names are pointed at and scrolled, and with the
  // lock held after a run ended in a close view the pointer stayed hidden over it, from play: "After run, the mouse is
  // still locked")
  const summaryUp = idOpen('summary');
  // (and lets go while the inventory is open between waves, its panels pointed at: game/gearBetweenWaves.ts)
  const look = view !== 'top' && !G.menuOpen && !summaryUp && (inRun || inLobby) && !gearOpenBetweenWaves()
    && !dev?.wantsCursor();
  // (a finger looks by dragging over the world: no pointer to lock, ui/touch.ts)
  wantPointerLock(look && !input.touchMode && !petBusy());
  followClass(crosshair, 'hidden', view === 'top' || faceShare() > 0.1 || petBusy());
  followClass(lookHint, 'hidden', !look || pointerLocked() || input.touchMode || petBusy());
  updateAltCursor();
}

/** The guide (ui/guide/), on `section` if given, over the pause menu where that's up; else the game is held as the menu
 *  holds it (and the pointer free) till the guide closes, the menu itself never shown: made under the guide, where
 *  nobody saw it, it was half of what the guide's opening took. */
function showGuide(section?: GuideSection): void {
  hideHelp();
  if (G.menuOpen) { openGuide(section && { section }); return; }
  openPause(true, false);
  openGuide(section && { section }, () => { if (G.menuOpen) openPause(false); });
}

// --- loop ---------------------------------------------------------------------------
function handleGlobalKeys() {
  if (petKeys()) return;
  // the trade window takes the keys: Esc cancels the trade (ui/trade.ts)
  if (tradeOpen()) {
    if (wasPressed('escape')) cancelTrade();
    // (between waves the choice's keys are still heard: C over a trade window ends the trade as the wave comes,
    // game/gearBetweenWaves.ts)
    else choiceKeys();
    return;
  }
  // the bug report's form takes the keys: Esc closes it, back to what it was opened over
  if (bugReportOpen()) { if (wasPressed('escape')) closeBugReport(); return; }
  // (photo mode takes every key while it's open: Esc leaves it)
  if (tourOn()) { tourKeys(); return; }
  if (photoOn()) { photoKeys(); return; }
  // the save slots screen takes the keys: Esc goes back (out of its delete popup first); over the hero selection
  // screen too, which opens it
  if (savesOpen()) { if (wasPressed('escape')) savesBack(); return; }
  // (the guide takes the keys while it's up: Esc or G puts it away, over the pause menu it came over)
  if (guideOpen()) { if (wasPressed('escape') || wasPressed('g')) closeGuide(); return; }
  if (arranging()) { arrangeKeys(); return; }
  if (wasPressed('h') && villageActive() && !dialogOpen() && !panelsOpen() && !villageCardOf() && !G.player.sitting.placed) {
    arrangeHome();
    if (arranging()) return;
  }
  if (homesteadOpen()) {
    if (wasPressed('escape')) closeHomestead();
    else dialogKeys();
    return;
  }
  // (G opens it anywhere but over the hero selection screen, and a run's end, whose summary has no pause)
  if (wasPressed('g') && !heroSelectOpen() && !(G.mode === 'run' && G.run && !G.player.inRun)) { showGuide(); return; }
  // Keep table shortcuts and exit handlers out of Pause, including the Escape that resumes.
  if ((G.menuOpen && dialogOpen()) || (wasPressed('escape') && playingAtTable('escape'))) {
    if (wasPressed('escape') && !escapeSpentOnLock()) openPause(!G.menuOpen);
    return;
  }
  // Escape reaches Settings before a first hero is chosen too; pause keeps the hall and its selection underneath.
  if (heroSelectOpen()) {
    if (wasPressed('escape')) openPause(!G.menuOpen);
    else if (!G.menuOpen) heroSelectKeys();
    return;
  }
  // (the inventory, anywhere in the village: its equipment, attributes and skills; I again puts it away)
  if (G.mode === 'menu' && !G.menuOpen && wasPressed('i')) openPanels(panelsOpen() ? null : 'inventory');
  // (and between a run's waves, what he owned as the run began: game/gearBetweenWaves.ts)
  if (G.mode === 'run' && !G.menuOpen && wasPressed('i')) toggleGearBetweenWaves();
  // (Esc puts it away before it pauses)
  if (wasPressed('escape') && gearOpenBetweenWaves() && !G.menuOpen) { setGearBetweenWaves(false); return; }
  // (the map of where he is, M again or Esc folding it away; Tab too while he plays alone: in a party it's the scoreboard, and Alt+Tab is another window)
  const asksForMap = wasPressed('m') || (wasPressed('tab') && !isCoop() && !isDown('altleft') && !isDown('altright'));
  if (asksForMap && G.mode === 'menu' && !G.menuOpen && G.arena.place === 'village' && mapHere()) setVillageMap(!villageMapOpen());
  if (villageMapOpen() && wasPressed('escape')) { setVillageMap(false); return; }
  // (and Play together or how to play, wherever they were opened from: from play, "esc on play together should close
  // play together, not open keys menu")
  // (each dialog registers itself, ui/dialogs.ts: Play together, how to play, a talk, a trade, Odo's counter)
  dialogKeys();
  if (dialogOpen() && wasPressed('escape')) {
    closeDialogs();
    closedFrom();
    return;
  }
  // the Esc that released the mouse-look pointer already paused the game
  if (wasPressed('escape') && escapeSpentOnLock()) return;
  // (in the village, Esc puts away what an object opened before it pauses)
  if (wasPressed('escape') && G.mode === 'menu' && !G.menuOpen && (panelsOpen() || villageCardOf())) {
    const card = villageCardOf();
    showVillageCard(null);
    openPanels(null);
    closedFrom(card ?? undefined);
    return;
  }
  if (wasPressed('escape') && !G.menuOpen && putCardAway()) return;
  if (wasPressed('escape')) {
    // out of the run, the summary (or the watching) has no pause
    if (G.mode === 'run' && G.run && !G.player.inRun) return;
    openPause(!G.menuOpen);
  }
  if (introPlaying()) return;
  if (wasPressed('p')) { openPhoto(); return; }
  // (a Versus foe player with no foe sees from above alone: game/versus.ts; under the large map the view stays as it is: from
  // play, "view toggle should be disabled when map is open")
  if (!G.menuOpen && wasPressed('v') && !villageMapOpen() && !ghostSeesFromAbove()) {
    nextView();
    completeStep('view');
  }
  choiceKeys();
}

/** The choice after a wave's keys: B banks, C continues. */
function choiceKeys(): void {
  if (G.mode !== 'run' || G.menuOpen || G.run?.phase !== 'cleared') return;
  if (wasPressed('b')) chooseBank();
  if (wasPressed('c')) chooseContinue();
}

/** The next view (V). In the lobby a close view puts the panels away, so the mouse looks at once (the key press lets
 *  the pointer be taken). */
function nextView() {
  view = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length];
  if (G.player.active && !possessedHere()) G.player.changeView(view === 'first', turnBy);
  if (G.mode === 'menu' && view !== 'top') openPanels(null);
}

/** Where the camera looks: the local player, or once out of a co-op run, the partner watched or the free camera
 *  (`game/spectate.ts`; its keys while nothing is over the game). */
function cameraFocus(dt: number): { player: Player | null; pos: Vec3; height: number } {
  const keys = !G.menuOpen && !idOpen('summary');
  // (a Versus mob player: his free camera or the foe he plays, game/versus.ts)
  const versus = versusFocus(dt, keys);
  if (versus) return versus;
  const watch = updateSpectate(dt, keys);
  return watch ?? { player: G.player, pos: G.player.pos, height: G.player.model.height };
}

/** how long the run's end is said before every game goes back to the lobby (s) */
const BACK_AFTER = 2.5;
/**
 * The run is over for everyone: solo, once the summary is closed, back to the lobby; in co-op every game goes back
 * together once its summary has been shown (from play: "once the run ends and no one is playing any wave it should
 * automatically spawn you back with the others"). A summary shown before the run ended, its player watching the
 * rest, goes with the run ("You Have Fallen" stayed up after it); the one its own end brought (the last out) stays
 * over the lobby until closed, its spoils still to read.
 */
let runOver = false;
function checkRunOver() {
  const r = G.run;
  if (!r || G.mode !== 'run') return;
  // the host (or solo) ends the run once nobody is left in it
  if (!fightGuest() && r.phase !== 'over' && !G.players.some((p) => p.inRun)) endRun();
  if (r.phase !== 'over' || runOver || !r.summarized) return;
  const shown = idOpen('summary');
  if (!isCoop() && shown) return;
  runOver = true;
  if (r.watched) hideSummary();
  const keep = shown && !r.watched;
  if (!keep) banner('The run is over', 'Back to the sanctuary');
  schedule(BACK_AFTER, () => { if (G.mode === 'run' && runOver && G.run === r) leaveBattle(keep); });
}

/** What's wanted soon built a few ms a frame while the loading screen still waits for the device. */
async function buildWhileCovered(): Promise<void> {
  while (!revealed) {
    if (buildingSoon()) buildBehind(COVERED_MS);
    await painted();
  }
}
const COVERED_MS = 6;

/** Set up at most one Hall profile in a live frame. Its cost is part of the build budget. */
function queueLobbyWork(): void {
  queueSmith();
  queueHallBehind('one');
  queueFurnitureAhead();
  if (!buildingBehind()) { queueWatchmen(); queueAnimals(); queueFarCopies(); }
}

// Repeated missed refreshes inflate the measured interval. Reserve the next
// 144 Hz frame for play during startup, then use the device's measured budget
// so displays with a longer interval can still finish the entire queue.
// The doorway has its own priority path in prepareDais.
const lobbyPace = new LobbyPace();
let lobbyWork = false;
let numbersAfterDraw = false;
function buildInSpareTime(start: number): void {
  // Reserve the whole slice for castle entry, including time normally given to the hall
  // and damage numbers. Discard this frame's dais request and clear the queue's timings.
  if (buildingWard() || G.arena.room === 'castleKeep') {
    buildDaisAfterDraw(0);
    return buildBehind(0);
  }
  let room = lobbyPace.begin(start, perfClock.now(), RUST.backend === 'webgl2');
  // A digit strip can take several ms to paint. Give it first claim on the same
  // deadline as the row, then charge its actual cost before starting another piece.
  if (numbersAfterDraw && room > 0) {
    readyNumbers();
    room = lobbyPace.left(perfClock.now());
  }
  buildDaisAfterDraw(room);
  if (!lobbyWork) return;
  const available = lobbyPace.remaining(perfClock.now(), G.time < 10);
  buildBehind(Math.min(available, behindBudget()), queueLobbyWork);
}

// perfLap() marks the end of each stage for the performance report's breakdown.
// Skip posing and view updates on co-op catch-up ticks and reused solo loading backdrops.
// Simulation, input and the network still advance on these ticks.
function update(dt: number, draw = true): void {
  perfLap();
  // (nothing is aimed at through the tour's flight, and its level views met the floor kilometres off)
  if (!tourOn()) updateInputRay();
  if (input.wheel && !input.mouse.overUI) {
    zoomBy(input.wheel);
    completeStep('zoom');
  }
  if (input.orbit) {
    orbitBy(input.orbit);
    completeStep('turn');
  }
  if (input.look.x || input.look.y) lookBy(input.look.x, input.look.y);
  // (the aim's ray and the camera's input, and co-op's play-out, are stages of their own: counted in the village's, a
  // run's report read the village at up to 1.6 ms a frame where nothing of it runs)
  perfLap('input');

  // co-op: the partners' reports (and on a guest the host's fight) played out to the moment shown
  playSession(dt);
  perfLap('session');
  // (the village: what the hero is near and walks to, and whether he may cast there)
  updateChallengeVeil();
  updateHourglass(dt);
  updateStill(dt);
  updateBiomeIntro(fightCovered() ? 0 : dt);
  updateVillage(dt);
  stepWalkView(dt);
  updateWatchtowers(dt);
  updateBirds(dt);
  updateFarm(dt);
  updateAnimals(dt, villageActive() && !dialogOpen() && !panelsOpen() && !villageCardOf());
  updateRooms();
  updateRoomsAhead(villageMapOpen() && !G.arena.room);
  updateTrial(dt);
  stepPr1286Go(dt); // PR 1286's test shortcut
  stepChairField(dt); // the chair field's way in, and back past its tape (a chunk of its own, fetched when wanted)
  // (the village's ground a hero can stand on, for his walks to a spot, made behind it once it shows: game/village.ts
  // goTo; in the boot's task it was 120 to 176 ms of a return's loading)
  if (draw) {
    if (revealed && villageActive()) prepareWalks(HERO_RADIUS);
    updateVillageMap(dt);
    const villageOut = villageActive() && !petBusy() && !panelsOpen() && !villageCardOf() && !G.arena.room
      && !idOpen('talk');
    // (a tutorial's station shows with the bag or the stash open too: its steps about items are taken there; and in the
    // player's house, both its rooms: the stash's chest stands in the living room, through the records room)
    updateTrainingTracker(dt, villageOut, villageActive() && !villageCardOf() && (!G.arena.room || inOwnHouseRoom(G.arena.room)), !!panelsOpen(), panelsOpen() === 'chest');
    updateQuestTracker(villageOut);
    // (inside a house the minimap's column stands with its quest card alone: Hollis's hunt shows indoors too, #929)
    // (with the bag or the stash open on a desktop it stands beside their panel where it has room, ui/minimapAside.ts:
    // out of doors and in the Homestead, whose rooms it maps)
    const besideBag = villageActive() && !!panelsOpen() && !villageCardOf() && minimapBesideBag()
      && (!G.arena.room || roomMapped(G.arena.room) || !!placeMapHere());
    const indoors = villageActive() && !villageCardOf() && !!G.arena.room && !idOpen('wordwatch') && !idOpen('talk') && (!panelsOpen() || besideBag);
    updateVillageMinimap(dt, villageOut || (besideBag && !G.arena.room), indoors);
    updateCrestBlow(dt, revealed && G.mode === 'menu' && G.arena.place === 'village' && !heroSelectOpen(), villageMapOpen());
  }
  // (its own stage: in the player's, a report from the hall of heroes couldn't tell the lamps and the dais's heroes
  // from the hero's own pose)
  perfLap('village');
  // the player can move and cast in both the arena and the lobby (sandbox); co-op partners as reported
  updateRaising(G.player, G.mode === 'run' && !G.menuOpen && (isDown('e') || touchReviving()));
  // Both the player's pose and the villager's pose need the piece at this
  // frame's position. The room update runs after both hands have been posed.
  if (G.arena.room) { stepGlides(dt); stepFourCarry(); stepChessFar(); }
  aiHeroesFrame(dt);
  let reported = false;
  for (const p of G.players) {
    p.update(dt, draw);
    if (p === G.player) reported = reportLocalHero(dt);
  }
  perfLap('player');
  if (draw) {
    updateHall(dt);
    stepFaces(dt);
    // (the other heroes, the hall's and a spare of each class built behind the lobby, a piece a frame: game/behind.ts;
    // once the lobby's warm-ups behind it are done, not on top of them. Let the lobby settle first, then build in the
    // room its frames leave, `behindBudget`, so background slices don't push 144 Hz frames past 6.9 ms; a fight whose
    // portal he walks up to is built beside the warm-ups: they wait on compiles he'd be at the portal before)
    if (G.mode === 'menu' && !hallOpen()) folkInTime();
    if (G.mode === 'menu' && !hallOpen() && (buildingSoon() || !isWarming() && !daisBuilding()) && G.time >= 2.5) {
      lobbyWork = true;
    }
  }
  perfLap('hall');
  updateGround(dt);
  perfLap('ground');
  updateProjectiles(dt); updateBurns(dt); perfLap('projectiles');
  // enemies in the arena, training dummies in the lobby
  if (G.mode === 'run') {
    // Hold the first countdown while the arena and HUD settle. Guests follow the host's clock.
    updateRun(G.run?.phase === 'countdown' && (revealingBattle() || introPlaying() || fightCovered()) ? 0 : dt);
    checkRunOver();
  }
  updateEnemies(dt);
  separateEnemies(!simulates());
  for (const p of G.players) p.model.finishPose?.();
  if (draw) G.player.showAim(dt);
  // co-op pings: Left Shift held and let go, a long press on the minimap (in a run, or the lobby's practice)
  updatePingInput(dt, G.mode === 'run' ? !G.menuOpen : menuStowed() && !savesOpen() && !hallOpen() && !G.menuOpen);
  perfLap('enemies');
  const beforeScreens = import.meta.env.DEV && G.arena.room === 'castle' ? perfClock.now() : 0;
  updateSession(dt, reported);
  // (a Versus fight: possession and the foes waited for are ruled by the game that simulates it, whoever plays there)
  versusTick();
  musterTick();
  frameScreens();
  syncPractice();
  if (draw) {
    updateNameTags();
    updateVersusTags();
    updateHouseMarks();
    updateSitHint();
    updateLadderHint();
    updateAttributes();
    if (G.mode === 'run') {
      updateHud();
      updateDuelHud();
      updateCoopHud();
      perfLap('hud');
    } else if (practising || bagBar) {
      updateHud();
    }
    updateScoreboard(dt);
    const beforeView = beforeScreens ? perfClock.now() : 0;
    // (top-down only: a close view shifted off its middle would leave the crosshair off the aim)
    const vs = chessShift() ?? (heroSelectOpen() ? heroSelectShift() : view === 'top' ? lobbyViewShift() : { x: 0, y: 0 });
    setViewShift(vs.x, vs.y, heroSelectOpen());
    const focus = cameraFocus(dt);
    // (talking to one of the village's folk: the camera looks round with him while the card is up, game/talkCam.ts)
    if (!photoOn() && !tourOn()) talkCamera(dt);
    // (on the floor he stands on: the village's terrace, a stair; a free camera on the ground under it)
    updateCamera(dt, focus.pos, focus.player ? focus.player.framedHeight() : focus.height, focusFloor(focus));
    // Project the loading silhouettes and the choice with the camera that draws this frame.
    placeChoice();
    placeMist();
    updateLowLife(dt);
    // through the eyes the body would fill the view (it still casts, animates and blocks): only the
    // arms and what they hold show
    const eyes = !introPlaying() && !welcoming() && focus.player === G.player && viewMode() === 'first' && viewSettled();
    // (photo mode shows him whole wherever its camera flies: near his head this would hide his body)
    if (!photoOn() && !tourOn()) viewArms(G.player.model, eyes, G.camera, focus.player === G.player && eyesInGlide(), glassArmWeight() ?? stillArmWeight());
    if (keyScenePlaying() && !photoOn()) poseKeyReach();
    // (the village's map as it unfolds before the camera, placed for the frame)
    showVillageMapSheet();
    // (the weapons' trails in each hero's own space, the arms placed in the view first)
    updateSwingTrails();
    G.arena.setHour(hourNow());
    if (beforeScreens) {
      wardWork.screens = beforeView - beforeScreens;
      wardWork.camera = perfClock.now() - beforeView;
    }
  }

  beforeFlights();
  // Keep the courtyard still under the keep's loading bar. The arena continues
  // its simulation, and co-op continues updating both players' surroundings.
  const coveredWard = G.arena.room === 'castle' && castleBarUp() && !isCoop();
  G.arena.update(dt, G.time, draw && !coveredWard); perfLap('arena');
  if (draw) updateFlights();
  if (draw) updateMechanisms();
  updateEffects(dt); perfLap('effects');
  updateLights(dt); perfLap('lights');
  particles.update(dt); perfLap('particles');
  updateTimers(dt); perfLap('timers');
  if (draw) {
    updateFloaters(dt, !handOverOn() && !idOpen('talk'));
    // (his blows' numbers painted in the lobby, before the first hit asks for them)
    if (G.mode === 'menu') {
      numbersAfterDraw = RUST.backend === 'webgl2' && revealed && !hallOpen();
      if (!numbersAfterDraw) readyNumbers();
    }
    perfLap('floaters');
    // the crosshair bold while a drawn shot is held at full draw, swelling into it once (its arrowhead glints then too)
    followClass(crosshair, 'full', G.player.drawnFull);
    updateChargeMark();
  }
}

/**
 * A co-op host's game runs the fight for everyone, so it can't stop when its tab goes to the
 * background (the browser stops drawing it): a tick steps it meanwhile, a worker's (`core/backgroundTick.ts`),
 * which the browser doesn't slow as it slows the page's own timers (to once a minute after five minutes hidden, when
 * the 1.5 s a tick caught up left the fight all but frozen for every guest, #845). Each tick catches up in short steps.
 */
function backgroundStep(): void {
  if (!document.hidden || !fightHost() || !revealed || G.paused) return;
  // Each snapshot needs its own simulation time. A worker often runs two steps in one wall-clock reading,
  // and the guest drops a second pose at the same time (net/timeline.ts, Track.add).
  tickTo(performance.now(), dt => stepGame(dt, false));
}
everyTickEvenHidden(backgroundStep);

/** One step of the game, `dt` s long (`draw` false on non-rendered ticks). */
function stepGame(dt: number, draw = true): void {
  if (patchBuild && G.mode === 'run' && waitingForFight()) return;
  G.dt = dt;
  G.time += dt;
  update(dt, draw);
}

/**
 * In a co-op room, the game stepped while the frames are late in coming (a device whose GPU draws a frame a second):
 * its keys read, its hero moved and its reports sent as often as at a good frame rate, nothing drawn
 * (`core/steadySteps.ts`). Looked for by the page's timer; the lab steps it itself (`window.__dev`).
 */
function stepBetweenFrames(now = performance.now()): void {
  if (document.hidden || !revealed || G.paused || !tickDue(now, isCoop())) return;
  if (dev && !dev.timeAsPlayed()) return;
  tickTo(now, (dt) => {
    updateTouch(dt);
    handleGlobalKeys();
    syncView();
    stepGame(dt, false);
    endInputFrame();
  });
}
setInterval(() => { if (!ticksHeld()) stepBetweenFrames(); }, TICK_LOOK_MS);

/** The music now: in the village, the day's or the dusk's by its hour; through a run the biome's battle track in each
 *  wave's fight, its lobby track everywhere else (a run's countdowns and the choice after a wave, its summary), both
 *  kept decoded through a run; none behind the loading screen. */
function musicWanted(): MusicWanted {
  const music = BIOMES[G.arena.biome].music;
  if (!revealed) return { track: null, fade: FADES.lobby, ready: [] };
  const wake = wakeMusic();
  if (wake) return wake;
  const cave = caveMusic();
  if (cave) return cave;
  if (G.mode === 'menu') {
    // (the day's, the Thornwood's lobby track, or the dusk's, the crypt's: `biomeOfHour`)
    const track = BIOMES[biomeOfHour(hourNow())].music.lobby;
    const solo = recitalMusic(track);
    if (solo) return solo;
    // A house's own music, alone (Odo's Wares'): the hour's track kept ready, paused where it was left, even with the
    // trade panel closed.
    const room = roomHere();
    const own = room ? HOUSES[room].music : undefined;
    if (own) return { track: own, fade: FADES.lobby, ready: [track], alone: true };
    return { track: keyScenePlaying() ? null : track, fade: FADES.lobby, ready: [track, ...wakeReady()] };
  }
  const ready = [music.lobby, music.battle];
  if (G.run?.phase === 'fighting') return { track: music.battle, fade: FADES.battle, ready };
  return { track: music.lobby, fade: FADES.lobby, ready };
}

const inputDelivery = new InputDelivery();

function recordInputDelivery(force = false): void {
  const delivery = inputDelivery.sample(performance.now(), recorder.recordingSince() !== null, force);
  if (delivery) {
    const focus = document.activeElement?.tagName.toLowerCase() ?? 'none';
    recorder.mark(`${delivery}; focus ${focus}, page ${document.hasFocus()}, fullscreen ${!!document.fullscreenElement}, keyboard lock ${keyboardLockState()}`);
  }
}

/** the programs compiled in game as the frame before began: one more is a frame Auto leaves out */
let compiledBefore = 0;

// The first three live updates after the single boot step still cost 16–20 ms apiece
// (G2P2-K3A8). Use the first covered frames for the same zero-time refresh a co-op
// frame does between ticks. Never repeat a key, click or camera movement from loading.
let refreshesLeft = 3;
function refreshCovered(): void {
  if (!refreshesLeft) return;
  refreshesLeft--;
  if (input.down.size || input.pressed.size || input.mouse.left || input.mouse.right || input.mouse.middle
    || input.wheel || input.orbit || input.look.x || input.look.y || input.touchMode) return;
  stepGame(0, true);
}

// Present the moving bar over a retained solo view, just as for the pause menu.
const drawBackdrop = () => render(true);
let wardDrawn = false;
function frame(timestamp: number, prepareOnExit: boolean): void {
  const began = perfClock.now();
  lobbyPace.start(began, RUST.backend === 'webgl2');
  lobbyWork = false;
  numbersAfterDraw = false;
  framePartsBegin();
  recordInputDelivery();

  perfBeginFrame(timestamp);
  timer.update(timestamp);
  const rawDt = timer.getDelta();
  // (stepped by the frames' mean, not each one's own interval: a window on a 60 Hz monitor beside a faster one had its
  // frames timed on the other's ticks, 13.8 and 20.7 ms in turn, and the world juddered, #552; Auto reads the raw)
  const dt = Math.min(pacedStep(rawDt, revealed && !framesUncapped()), 1 / 20);
  const leaving = stepTableTransition(dt);
  if (revealed && !leaving) { updateTouch(dt); handleGlobalKeys(); syncView(); }
  framePart('input and view');
  joinWhenShown();
  // Photo mode, reports and returning to the village can bypass openPause.
  setCombatPaused(G.paused);
  setTableMusic(G.mode === 'menu' && playingAtTable('music'));
  updateMusic(dt, talkMusic(musicWanted()));
  framePart('music');
  const t0 = perfClock.now();
  beginKeepFrame(began);
  // (the developer mode's time: frozen, slowed, a step)
  const simDt = dev ? dev.simDt(dt) : dt;
  const backdrop = revealed && castleBarUp() && G.mode === 'menu' && !isCoop() && !G.paused && !photoOn();
  if (!leaving && !G.paused && revealed && simDt > 0) {
    // (the loading's frames aren't the device's: a loading bar or a program compiled at a draw holds Auto; during
    // background warm-ups Auto still withholds step-downs but allows GPU-timed upward startup jumps within `< 1 s`)
    const compiled = programsCompiledInGame();
    const warming = isWarming();
    const loading = loadingFrame({
      warming: false, readying: isReadying() || fightCovered() || tourOn(),
      compiled: compiled !== compiledBefore || rustSwitching(),
    });
    compiledBefore = compiled;
    // (each of Auto's steps marked in the performance trace: a slow start is Auto walking down from High; a step a
    // fight held comes at its end, under a loading screen too)
    // (a talk's frames, drawn at more pixels than the level's, say nothing of the level)
    const stepped = talkDrawnSharp(rawDt, !chessOpen()) || loading ? holdQuality()
      : hallOpen() ? sampleHallQuality(rawDt, warming)
      : sampleQuality(rawDt, warming);
    if (stepped) recorder.mark(`quality auto: ${stepped}`);
    // (in a room, a slow frame steps the real time since the last step: core/steadySteps.ts)
    const now = performance.now();
    if (simDt === dt && frameCatchesUp(now, isCoop())) {
      if (!stepTo(now, (sDt, last) => stepGame(sDt, last))) stepGame(0, true);
    } else stepGame(simDt, !backdrop);
  } else if (!revealed && prepareOnExit && !isWarming()) {
    refreshCovered();
  }
  caughtUp(performance.now());
  framePart('update');
  // the chat (co-op's, or a joined agent's in a solo game): in a run or the lobby, with no menu, hall or saves over
  // it; every frame, the game's step or none (the developer mode's freeze stops the step, not the chat)
  if (revealed) updateChat(!G.menuOpen && !heroSelectOpen() && !hallOpen() && !savesOpen());
  // (the guide open: its pictures made first, whatever else is building or warming, ui/guide/portraits.ts)
  // (and a card's face while it waits for it, whatever holds the build behind the lobby: a room's warm-up)
  if (guideOpen()) stepPortraits();
  else if (facesWaiting() || curiosWaiting() || studyPicturesWaiting()) stepPortraits(false);
  // (the developer mode's free camera, flown by the browser's clock with the game frozen or not)
  if (dev && revealed) dev.frame(Math.min(rawDt, 0.1));
  // (photo mode's camera, flown by the browser's clock too: solo the game stands frozen meanwhile)
  if (revealed) photoFrame(Math.min(rawDt, 0.1));
  // (the village tour's camera, flown by the browser's clock too; a tester's `?tour=1` starts it once the village is up)
  if (revealed) {
    if (heroSelectOpen()) readyTourAhead();
    tourIfPending(false);
    tourFrame(Math.min(rawDt, 0.1));
  }
  // (worn items' glow: its wisps' drift and breath, wherever a hero is drawn)
  tickItemGlow(G.time);
  drawBattleLog();
  clearOverlays();
  framePart('guide, overlays');
  const t1 = perfClock.now();
  // (its first frames shown watched for a draw left out, which the boot's notes say)
  if (revealed) revealDrawn(backdrop ? drawBackdrop : render);
  else render();
  // (counted till the GPU says it's done with it: the recorder's frames ahead, perf/gpuAhead.ts)
  frameSent((engineDevice() as { queue?: Parameters<typeof frameSent>[0] } | null)?.queue);
  framePart('render');
  bugReportAfterRender();
  const drawn = perfClock.now();
  retireHallAfterDraw(drawn - began);
  if (revealed && G.mode === 'menu' && !hallOpen()) {
    perfLap();
    buildInSpareTime(began);
    perfLap('lobby loading');
    framePart('lobby loading');
  }
  const built = perfClock.now();
  perfSplit(t1 - t0 + (built - drawn), drawn - t1);
  noteFrameRoom(rawDt * 1000, built - began);
  endInputFrame();
  perfEndFrame();
  framePartsEnd();
  // Keep the cost of the first full frame visible even when the bar covers it.
  if (G.arena?.room !== 'castle') wardDrawn = false;
  else if (!backdrop && !wardDrawn) {
    wardDrawn = true;
    const parts = lastFrameParts().filter(part => part.ms >= 1).map(part => part.name + ' ' + Math.round(part.ms));
    markRoom('castle', 'first draw ' + Math.round(perfClock.now() - began) + ' ms (' + parts.join(', ') + ')');
  }
}

boot().catch((e) => {
  console.error(e);
  // (a chunk of an older build the host no longer has: reloaded onto the new one, once, #856)
  if (!reloadForMissingChunk(e)) loadingFailed(e);
});
