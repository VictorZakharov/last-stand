// What the worker-imports gate holds each entry to (#1506). Every worker is held by its path: a `*.worker.ts` the
// list doesn't name fails on any module of the page it reaches, so a worker added tomorrow is held without anyone
// listing it. The houses' room builders all reach the page today and are reported, never failed, each turned to
// "held" in the PR that untangles it (the tavern first), until a worker builds every room. The list names an entry
// to allow it some of the page's modules (each with why), or to let a worker off with the crossing that keeps it so.

/**
 * @typedef {object} Policy
 * @property {boolean} held its findings fail the gate (false: they're the PR checks' warnings alone)
 * @property {Record<string, string>} allowed the page's modules it may reach, by path under `src`, each with why
 */

/** The modules that name something of the page and are any entry's to load, by path under `src`, each with why: they ask
 *  for it only where there is some, and do without it elsewhere. Never one that needs the page to work. */
export const WITHOUT_A_PAGE = Object.freeze({
  'core/betaFeatures.ts': 'the player\'s choices, none where there\'s no storage: in a worker every one is off',
  'engine/pkg/bulwark.js': 'generated host bindings work in workers and Node. The page device requires explicit initialization',
});

/** Each entry's policy, by its path from the repository's root. */
// (in alphabetical order, held by its test: check:sorted reads one-line entries alone)
export const ENTRIES = {
  // Held: the castle's rocks cut into clusters off the page.
  'src/engine/clusterLevels.worker.ts': {
    held: true,
    allowed: { 'engine/clusterLevels.ts': 'the levels\' maths, run in this worker: no global of the page' },
  },
  'src/engine/renderer.worker.ts': {
    held: true,
    allowed: {
      'engine/pkg-webgl/bulwark-webgl.js': 'the fallback device boots on this worker’s OffscreenCanvas',
    },
  },
  // Held: a large map's shapes made by the engine's own code, of what a painter told.
  'src/engine/shapes.worker.ts': {
    held: true,
    // (its glue names window only to ask whether there is one)
    allowed: { 'engine/pkg/bulwark.js': 'the engine\'s module, its own copy loaded for its free functions' },
  },
  'src/entities/models/clusterize.worker.ts': {
    held: true,
    allowed: {},
  },
  // Held since the heroes' builders load nothing of the page (the pose worker's untangling: canvases from
  // core/canvasMaker.ts, kept choices from core/choicesKept.ts, the eyes' maths in entities/eyesFrame.ts).
  'src/entities/models/hands.worker.ts': { held: true, allowed: {} },
  // Held: Brother Hollis's head, grown by Bulwark's people module, which this worker alone loads.
  'src/entities/models/person/grow.worker.ts': {
    held: true,
    allowed: {
      // (a wasm of its own, made for a worker: none of the engine that draws)
      'engine/pkg-people/people.js': 'the people module, loaded here and never by the page',
    },
  },
  // Held: the heroes' builders, posed off the page (`entities/poseApart.ts`). It loads its own copy of the engine's
  // module, for the cloth's drape and the legs.
  'src/entities/models/pose.worker.ts': {
    held: true,
    allowed: {
      'engine/rustCalls.ts': 'the engine\'s free functions, from the copy it loads',
      'engine/pkg-people/people.js': 'the people module, a copy of its own',
      'engine/people.ts': 'loads a copy of the people module of its own, for what hangs of a grown body\'s clothes',
    },
  },
  'src/entities/models/simplify.worker.ts': {
    held: true,
    allowed: {},
  },
  'src/ui/barSculpt.worker.ts': {
    held: true,
    allowed: {
      'ui/barPieces.ts': 'the bar\'s pieces as numbers, which its sculpt reads: no global of the page',
      'ui/barSculpt.ts': 'the bar\'s sculpt, run in this worker: no global of the page',
      'ui/fernFrame.ts': 'the fern frame\'s shape, sculpted here: no global of the page',
      'ui/sculpt/glass.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/light.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/relief.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/sweep.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/slotSculpt.ts': 'a slot\'s sculpt, run in this worker: no global of the page',
    },
  },
  'src/ui/guide/portraitMatte.worker.ts': {
    held: true,
    allowed: { 'ui/guide/portraitMatte.ts': 'the matte\'s maths, run in this worker: no global of the page' },
  },
  'src/ui/minimapBezel.worker.ts': {
    held: true,
    allowed: {
      'ui/barSculpt.ts': 'the bar\'s sculpt, run in this worker: no global of the page',
      'ui/minimapBezelSculpt.ts': 'the bezel\'s sculpt, run in this worker: no global of the page',
      'ui/sculpt/light.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/relief.ts': 'the sculpts\' kit, pure maths: no global of the page',
      'ui/sculpt/sweep.ts': 'the sculpts\' kit, pure maths: no global of the page',
    },
  },
  'src/ui/squareRead.worker.ts': {
    held: true,
    allowed: { 'ui/evenLight.ts': 'the picture\'s maths, run in this worker: no global of the page' },
  },
  // Held: the village's large map, painted off the page by its minimap's drawing (its trees and lamps are handed over).
  'src/ui/villageSheet.worker.ts': {
    held: true,
    allowed: {
      'engine/rustCalls.ts': 'the engine\'s free functions, asked for a word\'s outline where the page draws it alone',
      'engine/shapeCalls.ts': 'a canvas\'s calls told as numbers: no global of the page',
      'state.ts': 'the game\'s state, empty here: read for the night and his class, which a sheet by day shows neither of',
      'ui/mapSheetArt.ts': 'the parchment, laid on the canvas it\'s handed, its words drawn ahead by the page',
      'ui/minimapBareTree.ts': 'a bare tree from above, laid on the canvas it\'s handed: no global of the page',
      'ui/minimapPropKit.ts': 'the minimap\'s paints and shading, laid on the canvas it\'s handed: no global of the page',
      'ui/minimapProps.ts': 'the minimap\'s props, laid on the canvas it\'s handed: no global of the page',
      'ui/minimapSharp.ts': 'a gate\'s mark and a picture\'s size in numbers: no global of the page',
      'ui/minimapStamps.ts': 'pictures kept of what\'s painted, on canvases of core/canvasMaker.ts: no global of the page',
      'ui/sheetLetters.ts': 'a word\'s outlines laid on a path; the page alone asks for new ones',
      'ui/sheetTold.ts': 'a sheet\'s painting told as numbers: no global of the page',
      'ui/villageMapFold.ts': 'where a sheet folds: numbers alone',
      'ui/villageMapPaper.ts': 'the paper\'s colours and grain, laid on the canvas it\'s handed: no global of the page',
      'ui/villageMapPlan.ts': 'what\'s painted on the sheet, laid on the canvas it\'s handed: no global of the page',
      'ui/villageMinimap.ts': 'the village\'s plan, laid on the canvas it\'s handed: no global of the page',
      'ui/villageMinimapDetail.ts': 'the plan\'s stones and roofs, laid on the canvas it\'s handed: no global of the page',
      'ui/villageMinimapHall.ts': 'the hall\'s inside, laid on the canvas it\'s handed: no global of the page',
      'ui/villageMinimapLamps.ts': 'the street lamps, drawn where the page says they stand',
      'ui/villageMinimapLand.ts': 'the river, bridges and crops, drawn on the supplied canvas without page globals',
      'ui/villageMinimapNight.ts': 'the night\'s lights, never asked for by a sheet by day',
      'ui/villageMinimapRuins.ts': 'the ruins, laid on the canvas it\'s handed: no global of the page',
    },
  },
  // Held: the Marble Bust's stone, carved from the mage's grown head, which the page hands it.
  'src/world/bustStone.worker.ts': { held: true, allowed: {} },
  // Held: the castle's large map, painted off the page.
  'src/world/castle/map/sheet.worker.ts': {
    held: true,
    allowed: {
      'engine/rustCalls.ts': 'the engine\'s free functions, asked for a word\'s outline where the page draws it alone',
      'engine/shapeCalls.ts': 'a canvas\'s calls told as numbers: no global of the page',
      'ui/mapSheetArt.ts': 'the parchment, laid on the canvas it\'s handed, its words drawn ahead by the page',
      'ui/minimapPropKit.ts': 'the minimap\'s paints and shading, laid on the canvas it\'s handed: no global of the page',
      'ui/minimapStamps.ts': 'pictures kept of what\'s painted, on canvases of core/canvasMaker.ts: no global of the page',
      'ui/sheetLetters.ts': 'a word\'s outlines laid on a path; the page alone asks for new ones',
      'ui/sheetTold.ts': 'a sheet\'s painting told as numbers: no global of the page',
      'ui/villageMapFold.ts': 'where a sheet folds: numbers alone',
      'ui/villageMapPaper.ts': 'the paper\'s colours and grain, laid on the canvas it\'s handed: no global of the page',
    },
  },
  // Held: the castle's map, painted off the page.
  'src/world/castle/map/wardPaint.worker.ts': {
    held: true,
    allowed: {
      'ui/minimapPropKit.ts': 'the minimap\'s paints and shading, laid on the canvas it\'s handed: no global of the page',
      'ui/minimapStamps.ts': 'pictures kept of what\'s painted, on canvases of core/canvasMaker.ts: no global of the page',
    },
  },
  // The cottage shells and furniture are built apart. The page puts the same people indoors and outdoors.
  'src/world/houses/apiary.ts': { held: true, allowed: {} },
  // Held: the chair field's room (PR 1537's demonstration); its light the village's, from world/villageLook.ts, not
  // the village's build, and its chairs drawn by the page (engine/chairField.ts), never built here.
  'src/world/houses/chairs.ts': { held: true, allowed: {} },
  'src/world/houses/dyehouse.ts': { held: true, allowed: {} },
  // Held: the stash's chest, the curios and their names, and the loft's thinning are its life's
  // (world/roomLives/home.ts, world/homeLoftLive.ts), laid by the builder as data (#1506).
  'src/world/houses/home.ts': { held: true, allowed: {} },
  // Held: Hollis, the dust, the study's set-up, the vault's working, the chart's picture and the plate are its
  // life's (world/roomLives/library.ts, world/knownLandsLive.ts), laid by the builder as data (#1506).
  'src/world/houses/library.ts': { held: true, allowed: {} },
  // Held: Odo, his shop's opening and his dust are its life's (world/roomLives/merchant.ts), its coin a module of
  // its own (entities/models/coin.ts), and the arms it lays take their shapes from models/shapes.ts (#1506).
  'src/world/houses/merchant.ts': { held: true, allowed: {} },
  'src/world/houses/orchard.ts': { held: true, allowed: {} },
  'src/world/houses/pottery.ts': { held: true, allowed: {} },
  // Held: its boards, plates and pages written from the game, its trophies' lives and cards, the hourglass, the sea's
  // look, the circlet and the medallion are its life's (world/roomLives/records.ts), found by name (#1506).
  'src/world/houses/records.ts': { held: true, allowed: {} },
  // Held: what its builder does as the room runs (its finish, its hearth's fire, its keeper) is the page's
  // (world/roomFinish.ts, world/roomLives/tavern.ts), and the kits it builds with name nothing of the page (#1506).
  'src/world/houses/tavern.ts': { held: true, allowed: {} },
  // Held: the chamber's waking, the Waking Stone's motion, its lights, motes and zoom, and what's seen round the tunnel
  // are its island's life (world/trials/islandLive.ts), laid by the builder as data, found by name (#1506).
  'src/world/houses/trials.ts': { held: true, allowed: {} },
  // Held: the island's life as the chamber's, and the way back's turning and motes (world/roomLives/trialsDeep.ts).
  'src/world/houses/trialsDeep.ts': { held: true, allowed: {} },
};

/** The policy of a worker the list doesn't name: held, allowed nothing of the page. */
export const UNNAMED_WORKER = Object.freeze({ held: true, allowed: Object.freeze({}) });

/** The policy of a room builder the list doesn't name: reported, never failed, allowed nothing. */
export const UNNAMED_BUILDER = Object.freeze({ held: false, allowed: Object.freeze({}) });

/**
 * An entry's policy: the list's, else its kind's by its path (a worker held, a builder not).
 * @param {string} entry from the repository's root
 * @returns {Policy}
 */
export function policyOf(entry) {
  return ENTRIES[entry] ?? (entry.endsWith('.worker.ts') ? UNNAMED_WORKER : UNNAMED_BUILDER);
}
