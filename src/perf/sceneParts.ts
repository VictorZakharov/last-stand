// The parts of a frame's work the profiler (`profiler.ts`, timed on the player's own device) takes out and puts back,
// each without a program changing: the engine's own parts (its lights, shadows and shading, each a number its frame
// reads), what's cut out (leaves, grass: alpha tested) and what's blended, the particles, the
// fires' flames, the hero, and the scene drawn at half its pixels. Each is found in the scene as it stands, so the
// parts are those of the place the player stands in. The lab's `scenecost` (tools/lab/page/sceneCost.ts) keeps its own
// parts, some changing programs (a light hidden, a shadow or the environment taken off), compiled before it times: an
// A/B copies the lab's page modules into the other commit's tree, where this module isn't on a commit older than it.
import { InstancedMesh, Material, Mesh, Node, Points } from '../engine/api/index.ts';
import { G } from '../state';
import { QUALITY } from '../data/quality';
import { qualityBudget, qualityLevel } from '../core/quality';
import { scenePixels, setRenderQuality } from '../core/renderer';
import { RUST } from '../engine';

/** A part of a frame's work, put in (`on`) or taken out; `change` may resize a target, settled by frames drawn. */
export interface ScenePart {
  name: string;
  change: (on: boolean) => void;
  /** puts the part back as the game had it before the profile, where that isn't `change(true)`: a part timed as
   *  the old way against the new has the old way as its "with" */
  restore?: () => void;
  /** why it can't be timed here, where it can't (the report says so in its place) */
  untimed?: string;
  /** a page's part shown over the world as the paused game leaves it, never drawn again while nothing changes (the
   *  pause menu): timed so, not over a world drawn every frame */
  overStill?: boolean;
}

/** Every object under the scene that `wanted` picks, shown now. */
export function shownWhere(wanted: (object: Node) => boolean): Node[] {
  const found: Node[] = [];
  G.scene.traverseVisible((object) => {
    if (wanted(object)) found.push(object);
  });
  return found;
}

/** A part that shows or hides `objects`. */
export function shownPart(name: string, objects: Node[]): ScenePart {
  return {
    name: `${name} (${objects.length})`,
    change: (on) => {
      for (const object of objects) object.visible = on;
    },
  };
}

/** The materials of a mesh, as a list. */
export function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/** Whether a mesh draws see-through or cut out (blended, or alpha tested). */
export function seeThrough(object: Node): boolean {
  const mesh = object as Mesh;
  if (!mesh.isMesh) return false;
  return materialsOf(mesh).some((material) => material.transparent || material.alphaTest > 0);
}

/** Whether a mesh is cut out (alpha tested: a leaf card, a blade of grass), which a phone's GPU draws slowly: a pixel
 *  it may throw away keeps the GPU from skipping what's hidden behind it. */
function cutOut(object: Node): boolean {
  const mesh = object as Mesh;
  return Boolean(mesh.isMesh) && materialsOf(mesh).some((material) => material.alphaTest > 0);
}

/** Whether a mesh is blended over what's behind it (and not cut out), apart from the fires' flames and the
 *  particles. */
function blended(object: Node): boolean {
  const mesh = object as Mesh;
  if (!mesh.isMesh || cutOut(object) || mesh.userData.fireFlames || mesh.userData.particles) return false;
  return materialsOf(mesh).some((material) => material.transparent);
}

/** A part that draws the scene at half its pixels or at all of them (the level's own, and its budget): what the
 *  pixels cost, and what a lower resolution would save. */
function pixelsPart(): ScenePart {
  return {
    name: 'half the scene\'s pixels',
    change: (on) => {
      const preset = QUALITY[qualityLevel()];
      if (on) setRenderQuality(preset, qualityBudget());
      else setRenderQuality(preset, scenePixels() / 2);
    },
    // (a scene smaller than the screen can't be drawn straight onto it: the engine goes back to its frame of light,
    // a making of its pipelines the barest level never made, compiled aside with its draws left out meanwhile)
    untimed: RUST.bridge?.levels.direct && !RUST.bridge.levels.otherMakingDrawn({ direct: false })
      ? 'not timed: drawn straight onto the screen, a smaller scene is another set of pipelines never made here'
      : undefined,
  };
}

/** the engine's tuned numbers a profile switches */
type EngineSwitch = 'points' | 'ownPoints' | 'nearLamps' | 'lampShadows' | 'bloom' | 'shadows' | 'see' | 'debug' | 'nearFirst' | 'shine' | 'solidSee' | 'shadowTurns' | 'lowRes'
  | 'depthFirst' | 'scene' | 'fieldsFirst' | 'fieldsLit' | 'fieldsPlaced' | 'grassShaded' | 'sightFog' | 'overCleared'
  | 'plainShader' | 'bareShader' | 'houseSmooth' | 'openingSky' | 'bareLit' | 'plainMaps' | 'barePattern' | 'bareGround'
  | 'depthKept' | 'firstInScene' | 'overDrawn' | 'particlesQuarter' | 'effectsQuarter' | 'solidsUncut' | 'looksApart'
  | 'lowCells';

/** A part of the Rust engine's frame, switched by one of its tuned numbers (`TUNE` in engine/globals.ts), and put
 *  back to the number it found: a part whose "with" is the old way (`fieldsPlaced`, `overCleared`) left the game
 *  on it after a profile, and every part timed after it too. */
function tunedPart(name: string, key: EngineSwitch, off: number,
  on = RUST.tune[key]): ScenePart {
  const found = RUST.tune[key];
  return {
    name,
    change: (put) => { RUST.tune[key] = put ? on : off; },
    restore: () => { RUST.tune[key] = found; },
  };
}

/** Several of the engine's tuned numbers taken out together, each put back to the number it found: what the
 *  frame costs with all of them gone, where each alone hides what the others still cost (the S25's hall read
 *  18.7 ms as a plain colour and 26 without the fog of war, of 43.5, and nothing said what both left). */
function tunedTogether(name: string, switches: [EngineSwitch, number][]): ScenePart {
  const found = switches.map(([key]) => RUST.tune[key]);
  const put = (values: number[]): void => switches.forEach(([key], at) => { RUST.tune[key] = values[at]; });
  return {
    name,
    change: (on) => put(on ? found : switches.map(([, off]) => off)),
    restore: () => put(found),
  };
}

/** Several of the engine's tuned numbers set together for the part's "without", each put back to the number it
 *  found: a way of drawing the game doesn't draw yet, so the line is what it would save. */
function tunedInstead(name: string, switches: [EngineSwitch, number][]): ScenePart {
  const found = switches.map(([key]) => RUST.tune[key]);
  const put = (values: number[]): void => switches.forEach(([key], at) => { RUST.tune[key] = values[at]; });
  return {
    name,
    change: (on) => put(on ? found : switches.map(([, instead]) => instead)),
    restore: () => put(found),
  };
}

/**
 * The Rust engine's own parts (src/engine): three's lights, shadow maps and materials are none of its frame, and
 * switched as three's they changed nothing, every part read 0.0 ms (a phone's profile, report H37Q-PEYK). Each is
 * a number the engine's frame reads, no pipeline made anew.
 */
function engineParts(): ScenePart[] {
  return [
    tunedPart('the point lights and the lamps', 'points', 0),
    tunedPart('the point lights: a brazier, a fire, a portal (the scene\'s own)', 'ownPoints', 0),
    tunedPart('the point lights: the baked lamps\' light near them', 'nearLamps', 0),
    tunedPart('the lamps\' shadows read', 'lampShadows', 0),
    // (baked into a volume now, one read a pixel under the roof: worked out a pixel from each window's edges it was
    // most of what read as the point lights' in the S25's hall, 16.3 ms of 43.5, ZAKX-J0VE)
    tunedPart('the sky through the hall\'s windows', 'openingSky', 0),
    // (the frame's floor on a device: what's left with nothing lit, seen through or fogged is its passes, its
    // triangles and its maps, which no cut of the lighting reaches)
    tunedTogether('everything lit, seen through and fogged (without: every surface a plain colour, whole)',
      [['debug', 3], ['see', 0], ['sightFog', 0]]),
    tunedTogether('the same, and the depth drawn first (without: plain colours in one pass)',
      [['debug', 3], ['see', 0], ['sightFog', 0], ['depthFirst', 0]]),
    // (and with no shader's work at all: what the triangles and the passes cost alone, under which no cut of a
    // shader goes. The S25's hall was 8.6 ms as plain colours and 1.6 with nothing drawn, H7ME-H1EV)
    tunedTogether('every surface\'s shader (without: every pixel a flat grey with nothing read, in one pass)',
      [['debug', 10], ['depthFirst', 0]]),
    // (the barest level's cuts, Very low's: each "with" is the level above's way, so each line is what its cut
    // saves here; nothing at another level)
    // (the barest level's shading is its own pipelines' now, `rust.bareShader`: the level above's way is the plain
    // levels' making, so it's timed only where that one drew a frame in this visit, as the makings' parts below;
    // switched to unmade, the lab's profile made 47 pipelines in this part)
    {
      ...tunedPart('the lit shading as it is (without: bare: no roughness map, nothing mirrored, the sun\'s light '
        + 'plain, no metals)', 'bareLit', 1, 0),
      untimed: RUST.bridge?.levels.bareNow && !RUST.bridge.levels.otherMakingDrawn({ bare: false })
        ? 'not timed: the other shaders drew no frame in this visit (set Low, then Very low, and profile again)'
        : undefined,
    },
    tunedPart('the ground\'s looks whole: the meadow\'s ragged edge, the paving\'s shade and stains (without: '
      + 'bare, as this level draws them)', 'bareGround', 1, 0),
    tunedPart('the maps read between two of their levels and along a slant (without: plainly, as this level reads '
      + 'them)', 'plainMaps', 1, 0),
    tunedPart('the houses\' ghosts smooth, as layers (without: none left, a column a pattern, as this level draws)',
      'barePattern', 1, 0),
    tunedPart('the sun\'s shadow: its map drawn and read', 'shadows', 0),
    tunedPart('the lit shading, against a plain colour', 'debug', 3, 0),
    // (what every pixel shown straight on the screen pays after it's lit, which no part above takes out: the flat
    // grey's frame pays both)
    tunedPart('a pixel shown straight on the screen: the eye\'s adaptation to the areas round it', 'debug', 11, 0),
    tunedPart('a pixel shown straight on the screen: its tone mapping, vignette and tint', 'debug', 12, 0),
    tunedPart('what hides the hero seen through', 'see', 0),
    // (its sight drives the house rule and the layers too: the S25's 12.3 ms in the hall was read as the fog's,
    // ZAKX-J0VE; its darkening alone is the lit shading's part below)
    tunedPart('the fog of war, and the house rule and ghosts its sight drives', 'sightFog', 0),
    // (the layers were 17.4 ms of the S25's 43.5 in the hall, ZAKX-J0VE: what the smooth ghosts cost over the
    // pattern the device says)
    tunedPart('the houses\' ghosts smooth, as layers (without: the pattern of dropped pixels)', 'houseSmooth', 0),
    tunedPart('the grass: its blades shaded (without: placed, none shaded)', 'grassShaded', 0),
    tunedPart('the labels\' and the outline\'s canvas cleared by a pass of its own, as it was (without: by their first '
      + 'draw)', 'overCleared', 1, 0),
    tunedPart('the grass placed at every vertex, as it was (without: each blade placed once, those kept drawn)',
      'fieldsPlaced', 1, 0),
    tunedPart('the grass lit each pixel, as it was (without: each blade lit once as it\'s placed)', 'fieldsLit', 1, 0),
    tunedPart('the grass left out of the depth drawn first (without: in it, shaded once a pixel, placed twice)', 'fieldsFirst', 1, 0),
    tunedPart('every mesh of the scene (without: the frame cleared, graded and shown, with its particles)', 'scene', 0),
    tunedPart('the bloom\'s passes', 'bloom', 0),
    tunedPart('what the camera stands inside drawn last', 'nearFirst', 0),
    tunedPart('the point lights\' shine (their diffuse light kept)', 'shine', 0),
    tunedPart('what\'s see-through drawn solid while nothing thins it', 'solidSee', 0),
    tunedPart('the sun\'s shadow kept on the frames between its turns', 'shadowTurns', 0),
    tunedPart('the flames at a quarter of the scene\'s pixels', 'lowRes', 0),
    tunedPart('the scene\'s depth drawn first, what\'s opaque shaded once a pixel', 'depthFirst', 0),
    // (a tiled GPU tests the depth after the shading for any pipeline that may cut, and every lit one may: the
    // S25's depth drawn first was 2.6 ms of its 19.7 ms frame, and taking it out saved 0.3, B1MY-40R5. Each
    // "without" is a way the game doesn't draw yet: what it would save)
    tunedInstead('what never cuts drawn by pipelines that may, as it is (without: by pipelines that never cut)',
      [['solidsUncut', 1]]),
    tunedInstead('the depth drawn first, and what never cuts by pipelines that may (without: no depth drawn first, '
      + 'what never cuts by pipelines that never cut)', [['solidsUncut', 1], ['depthFirst', 0]]),
    tunedPart('the normal, roughness and glow maps read', 'debug', 4, 0),
    // (what the GPU's clock may not see, a pass's end and the passes after the scene's: the frame as the browser
    // shows it is read with each too, `shownLadder.ts`)
    tunedPart('the scene\'s depth stored as its pass ends, as it was (without: let go where nothing reads it '
      + 'after, as the game draws)', 'depthKept', 0, 1),
    tunedPart('the depth drawn first in a pass of its own, as it was (without: at the head of the scene\'s pass, '
      + 'as the game draws)', 'firstInScene', 1, 0),
    tunedPart('what\'s over the scene: the labels, the outline, the panels, the edges', 'overDrawn', 0),
    // (where the scene is drawn straight onto the screen, on frames with a particle)
    tunedPart('the particles drawn with the scene, as they were (without: at a quarter of the screen\'s pixels, '
      + 'laid onto it, as the game draws)', 'particlesQuarter', 1, 0),
    tunedPart('what\'s drawn at a quarter of the pixels laid over the whole screen, as it was (without: over the '
      + 'cells of the screen it\'s drawn in alone, as the game draws)', 'lowCells', 1, 0),
    // (and the effects, at the barest level: engine/quarter.ts)
    tunedPart('the effects drawn with the scene, as they were (without: at a quarter of the screen\'s pixels, '
      + 'with the particles, as the game draws)', 'effectsQuarter', 1, 0),
    // (at Low and Very low alone, where the two shaders draw one frame: what the whole shader's untaken
    // branches cost a pixel. An Adreno 810's lit shading was 11.9 ms of its 38.5 ms frame at Very low, 4YT2-QTZW)
    // (not timed where the other shaders' making never drew a frame in this visit, a boot at a plain level: its
    // pipelines are compiled aside with their draws left out meanwhile, and the part read the frame with most of
    // it missing: 2.4 ms "with it" of a 13.2 ms frame on the S25, 3Y13-3DNP)
    {
      ...tunedPart('the lit shader whole (without: the one made for the plain levels alone, as they draw)',
        'plainShader', 1, 0),
      untimed: RUST.bridge && !RUST.bridge.levels.otherMakingDrawn({ plain: !RUST.bridge.levels.plainNow })
        ? 'not timed: the other shaders drew no frame in this visit, their pipelines never made' : undefined,
    },
    // (at the barest level alone, where the two draw one frame: what the plain level's untaken branches cost a
    // pixel there. Timed where both makings drew a frame in this visit, as the part above: Low, then Very low)
    {
      ...tunedPart('the lit shader as the plain levels share it (without: the one made for the barest level alone, '
        + 'as it draws)', 'bareShader', 1, 0),
      untimed: RUST.bridge && !RUST.bridge.levels.otherMakingDrawn({ bare: !RUST.bridge.levels.bareNow })
        ? 'not timed: the other shaders drew no frame in this visit (set Low, then Very low, and profile again)'
        : undefined,
    },
    // (the lit shading's own parts, each a look of the engine that leaves one out: Bulwark, lit.wgsl `look`. The
    // S25's lit shading was 7.1 ms of a 13.8 ms frame at Low in the square, 3.4 of it the lights', the sun's shadow
    // and the maps: what the rest is, the device says)
    tunedPart('the lit shading: the baked light of the still lamps', 'debug', 5, 0),
    tunedPart('the lit shading: the sun, its light and the reads of its shadow', 'debug', 6, 0),
    tunedPart('the lit shading: the lamps taken by the shadows of what moves', 'debug', 7, 0),
    tunedPart('the lit shading: the fog', 'debug', 8, 0),
    tunedPart('the lit shading: the fog of war\'s darkening (the house rule kept)', 'debug', 9, 0),
  ];
}

/**
 * The parts the profiler times in the whole frame, each changed with the scene's programs kept (a uniform, what's
 * shown, the shadow maps' drawing, the pixels): a part that changed a program's key (a light hidden, a shadow taken
 * off, the environment) compiled every program in view again, the whole profile's time. The plain colour's few
 * programs are compiled once, by its first frame.
 */
export function frameParts(): ScenePart[] {
  return [pixelsPart(), ...engineParts(), ...shownParts()];
}

/** What's shown or hidden to time it. */
function shownParts(): ScenePart[] {
  return [
    // (a particle pool: its quads, `fx/particles.ts`)
    shownPart('the particles', shownWhere((object) => (object as Points).isPoints || object.userData.particles)),
    shownPart('the hero', [G.player.obj]),
    // (the ground's blades and the trees, a million triangles and more of the village's frame at High)
    shownPart('the meadow\'s grass', shownWhere((object) => object.name === 'meadow')),
    shownPart('the trees: bark and leaves', shownWhere((object) => /trees' (bark|leaves)/.test(object.name))),
    shownPart('what\'s cut out: leaves, grass', shownWhere(cutOut)),
    shownPart('what\'s blended: smoke, glows, effects', shownWhere(blended)),
    shownPart('the fires\' flames', shownWhere((object) => Boolean(object.userData.fireFlames))),
    // (the arrows left standing where they came down, fx/stuckArrows.ts: two instanced meshes, up to a thousand; with
    // none down they stand drawing nothing, and the part holds none of them)
    shownPart('the spent arrows', shownWhere((object) => Boolean(object.userData.spentArrows)
      && (object as InstancedMesh).count > 0)),
  ];
}
