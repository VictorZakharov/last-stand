// The Patch upload counts every source byte. Keep combat data and gameplay contacts, but leave
// the player's descriptions, trophy cards and GPU shader strings in the browser.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseSync, Visitor } from 'rolldown/utils';
import { runnerImport, type Plugin } from 'vite';
import fight from '../fight/whole.config.ts';
import { PROTOCOL } from '../../src/net/protocol.ts';
import { bodyAlone } from '../fight/bodies.ts';

// Resolve by source path after the native worker's swaps, independent of relative import spelling.
const swaps = new Map<string, string>();
function replaceWith(file: string, modules: string[]) {
  for (const name of modules) {
    const path = resolve(import.meta.dirname, '../../src', name + '.ts');
    swaps.set(path.replaceAll('\\', '/'), resolve(import.meta.dirname, file));
  }
}
replaceWith('arenaLooks.ts', [
  'core/textures', 'data/heroColours', 'engine/looks/noiseTable', 'world/simpleTrees',
]);
replaceWith('display.ts', [
  'core/seeThrough', 'core/sight', 'ui/damageMeter', 'ui/overlay/bars', 'ui/overlay/glyphs', 'ui/overlay/layer',
]);
replaceWith('foeBodies.ts', ['headless/swap/entities/models/hulls', 'headless/swap/entities/models/index']);
replaceWith('heroLoadout.ts', ['loot/loadout']);
replaceWith('heroLooks.ts', [
  'core/input', 'entities/floatPose', 'entities/heldMap', 'entities/heroEmote', 'entities/heroLights',
  'entities/heroReading', 'entities/landPose', 'entities/models/armor', 'entities/models/beltHook', 'entities/models/chainEyes',
  'entities/models/farDetail',
  'entities/models/head', 'entities/models/heroAsOne', 'entities/poseApart', 'entities/posePace', 'entities/scenePose',
  'entities/partnerChair', 'entities/sitMotion', 'entities/sitMotions', 'entities/sitting',
  'furniture/game/bedRest', 'furniture/game/copperStill', 'furniture/game/recital', 'game/challengeReward',
  'game/drinkChoice', 'game/hollisQuest', 'game/hourglass', 'game/keyTakers', 'loot/earnedSkills', 'net/heroColour',
  'perf/recorder', 'ui/dialogs', 'ui/kit/motion', 'world/walkPath', 'world/wordwatchSeats',
]);
replaceWith('highwayLooks.ts', [
  'entities/models/highwayGear', 'entities/models/highwayHeads', 'entities/models/highwayWeapons',
]);
replaceWith('skillLooks.ts', [
  'core/eyesEffects', 'core/sounds/snarebloom', 'data/heroColours',
  'engine/looks/noiseTable', 'entities/models/scarecrow', 'fx/aimLaser', 'fx/castMarker',
  'fx/brokenFloor', 'fx/chargeBreaks', 'fx/chargeEyes', 'fx/cinder', 'fx/cutSweep', 'fx/firestorm', 'fx/floorPatch', 'fx/glintMotes',
  'fx/heavedFloor', 'fx/mageSeals', 'fx/mageStreams', 'fx/pounceBreaks', 'fx/propRock', 'fx/rangerWind', 'fx/roar', 'fx/stormArc', 'fx/stormCharge',
  'fx/stormReach', 'fx/stormWave', 'fx/strikeGround', 'fx/strikeMark', 'fx/stuckArrows', 'fx/thrustLane',
  'fx/warriorLight', 'fx/wound', 'fx/wrathBreaks', 'ui/overlay/outline',
]);
replaceWith('skills.ts', ['combat/skills/index']);
// (all a hero's code reads of the arena's builder is the floor)
replaceWith('../../src/world/ground.ts', ['world/arena']);
replaceWith('unplayed.ts', ['combat/boltSwat', 'combat/colossusState', 'combat/skills/colossusActions']);
replaceWith('yard.ts', ['data/village', 'entities/stairFlight', 'game/yardBounds']);

// The library exposes every tree through one lookup table. Keep the entries used by either arena, or by the forest's
// list of trees in a file of its own.
// If an arena starts choosing a preset dynamically, keep the complete table until we know its choices.
function arenaPresets(code: string): string {
  const used = new Set<string>();
  let dynamic = false;
  for (const arena of ['crypt', 'forest', 'ezTrees']) {
    const path = resolve(import.meta.dirname, '../../src/world', arena + '.ts');
    new Visitor({
      Property({ key, value, computed }) {
        const name = key.type === 'Literal' ? key.value : !computed && key.type === 'Identifier' ? key.name : null;
        if (name !== 'preset') return;
        if (value.type === 'Literal' && typeof value.value === 'string') used.add(value.value);
        else dynamic = true;
      },
    }).visit(parseSync(path, readFileSync(path, 'utf8')).program);
  }
  if (dynamic || !used.size) return code;
  let result = code;
  new Visitor({
    VariableDeclarator({ id, init }) {
      if (id.type !== 'Identifier' || id.name !== 'TreePreset' || init?.type !== 'ObjectExpression') return;
      const kept = init.properties.filter(p => p.type === 'Property' && p.key.type === 'Literal' && used.has(String(p.key.value)));
      if (kept.length !== used.size) return;
      const entries = kept.map(p => code.slice(p.start, p.end));
      result = code.slice(0, init.start) + '{' + entries.join(',') + '}' + code.slice(init.end);
    },
  }).visit(parseSync('presets.js', code).program);
  return result;
}

/** The room uses numbers and linear components. Keep those conversions intact
 * and flag a new dependency on CSS instead of silently choosing a colour. */
function numericColors(code: string, id: string): string {
  for (const node of parseSync(id, code).program.body) {
    if (node.type !== 'ExportNamedDeclaration') continue;
    const cls = node.declaration;
    if (cls?.type !== 'ClassDeclaration' || cls.id?.name !== 'Color') continue;
    for (const method of cls.body.body) {
      if (method.type !== 'MethodDefinition' || method.key.type !== 'Identifier' || method.key.name !== 'setStyle') continue;
      const body = method.value.body!;
      return code.slice(0, body.start) + '{throw Error("CSS in fight")}' + code.slice(body.end);
    }
  }
  throw Error('Missing Color.setStyle');
}

/** The bosses' files imported with the rest, still handed over as a load that has settled. */
function bossesAtHand(code: string): string {
  const glob = "import.meta.glob('./bosses/*.ts')", load = 'CHUNKS[chunk]()';
  if (!code.includes(glob) || !code.includes(load)) throw new Error('entities/bosses.ts loads its files another way now');
  return code.replace(glob, "import.meta.glob('./bosses/*.ts', { eager: true })").replace(load, 'Promise.resolve(CHUNKS[chunk])');
}

/** The leg IK's class exchanged for legs.ts, the gait and the look at a target kept as they are. */
const legsUnplanted = (code: string, id: string) => swapped(code, id, 'legs.ts', 'LegIK');
const arrowsUnmade = (code: string, id: string) => swapped(code, id, 'skillLooks.ts', 'arrowGeometry');
const skullsUnmade = (code: string, id: string) => swapped(code, id, 'skulls.ts', 'parts', 'readyBeltSkulls', 'skullRest');

/** The module's classes and functions `names` taken from `file` of this folder instead. */
function swapped(code: string, id: string, file: string, ...names: string[]): string {
  const from = JSON.stringify(resolve(import.meta.dirname, file)), left = new Set(names);
  let out = '', at = 0;
  for (const node of parseSync(id, code).program.body) {
    const exported = node.type === 'ExportNamedDeclaration', declared = exported ? node.declaration : node;
    if (declared?.type !== 'ClassDeclaration' && declared?.type !== 'FunctionDeclaration') continue;
    const name = declared.id?.name;
    if (!name || !left.delete(name)) continue;
    out += `${code.slice(at, node.start)}import { ${name} } from ${from};${exported ? ` export { ${name} };` : ''}`;
    at = node.end;
  }
  if (left.size) throw new Error(`${id} has no ${[...left].join(', ')} to leave out`);
  return out + code.slice(at);
}

export async function measureCourt(plugins: Plugin[] = [], define: Record<string, string> = {}) {
  const { module } = await runnerImport<typeof import('./measureCourt.ts')>(resolve(import.meta.dirname, 'measureCourt.ts'), {
    root: fight.root, logLevel: 'error', plugins: [...fight.plugins!, ...plugins], resolve: fight.resolve,
    define: { ...fight.define, ...define },
  });
  return module;
}

/** Use the same surface adapters in the room and its geometry comparison.
 * Model measurement runs in serve mode and needs real materials. */
export function omitPresentation(combat = true, checkSurfaces = false, { arenaOnly = false } = {}): Plugin {
  return {
    name: 'patch-presentation',
    enforce: 'pre',
    async config(config, env) {
      // Every build that imports court.ts needs its triangles, including lab aifights.
      // The measuring runner is a serve-mode import and gets its own reference data.
      if (env.command !== 'build' || config.define?.__COURT__) return;
      const { shapes } = await measureCourt();
      return { define: { __COURT__: JSON.stringify(shapes()) } };
    },
    transform(code, id) {
      const source = id.replaceAll('\\', '/');
      if (this.environment.mode === 'build' || checkSurfaces) {
        // Derived preset tables have no registration side effects. If the last
        // consumer was a removed pose, drop the table construction too.
        if (source.endsWith('/src/data/quality.ts') || source.endsWith('/src/entities/models/bowStyles.ts')) {
          return { code, moduleSideEffects: false };
        }
        if (source.endsWith('/src/world/foliage.ts')) return swapped(code, id, 'arenaLooks.ts', 'leafClusterTexture', 'leafTexture');
        if (source.endsWith('/src/engine/api/math/color.ts')) return numericColors(code, id);
        if (source.endsWith('/src/engine/api/geometry/hull.ts')) {
          return 'export { convexHull } from ' + JSON.stringify(resolve(import.meta.dirname, 'court.ts'));
        }
        if (/\/src\/engine\/api\/(?:material\/index|scene\/(?:camera|lights))\.ts$/.test(source)) {
          return 'export * from ' + JSON.stringify(resolve(import.meta.dirname, 'surfaces.ts'));
        }
        if (source.endsWith('/src/ui/floaters.ts')) return swapped(code, id, 'display.ts', 'floatText', 'clearFloaters', 'anchorLabel', 'removeLabel');
      }
      const swap = swaps.get(source);
      if (swap) return `export * from ${JSON.stringify(swap)};`;
      // Keep the roster and wire IDs. Only skip the road-only model and AI registrations in arena rooms.
      if (arenaOnly && source.endsWith('/src/entities/allFoes.ts')) {
        const glob = "'./foes/*.ts'";
        if (!code.includes(glob)) this.error('Check how allFoes.ts registers the arena foes');
        return code.replace(glob, "['./foes/*.ts', '!./foes/highwaymen.ts', '!./foes/roadWolf.ts']");
      }
      if (source.endsWith('/@dgreenheck/ez-tree/src/lib/presets/index.js')) return arenaPresets(code);
      // Compute the shared version once at build time. Rooms don't need the list of protocol changes.
      if (source.endsWith('/src/net/protocol.ts')) return `export const PROTOCOL = ${PROTOCOL};`;
      // One file holds every boss, so nothing is saved by keeping each behind a wrapper of its own (30 KB of them).
      if (source.endsWith('/src/entities/bosses.ts')) return bossesAtHand(code);
      if (source.endsWith('/src/world/standingSigil.ts')) return swapped(code, id, 'court.ts', 'sigilPlates');
      if (source.endsWith('/src/world/cryptKit.ts')) return swapped(code, id, 'court.ts', 'bannerGeo');
      if (source.endsWith('/src/world/crypt.ts')) return swapped(code, id, 'court.ts', 'buildHeadstoneGeo', 'gable');
      if (source.endsWith('/src/entities/models/ik.ts')) return legsUnplanted(code, id);
      if (source.endsWith('/src/entities/models/bow.ts')) return arrowsUnmade(code, id);
      if (source.endsWith('/src/entities/models/highwayBow.ts')) return swapped(code, id, 'roadBow.ts', 'roadBow');
      if (source.endsWith('/src/entities/models/hands.ts')) return swapped(code, id, 'hands.ts', 'buildHand');
      if (source.endsWith('/src/entities/models/beltSkull.ts')) code = skullsUnmade(code, id);
      code = bodyAlone(code, id, combat) ?? code;
      const fields = source.includes('/src/data/foes/') ? ['note', 'trophy']
        : source.includes('/src/data/classes/') ? ['desc', 'tagline', 'hall']
        : source.endsWith('/src/data/insights.ts') ? ['facts']
        : source.endsWith('/src/data/challenges.ts') ? ['how']
        : source.includes('/src/engine/looks/') ? ['hooks']
        : source.includes('/src/entities/') && code.includes('about:') ? ['about'] : [];
      const effects = /\/src\/(fx|combat)\//.test(source) && code.includes('engine/effects');
      const tree = source.endsWith('/@dgreenheck/ez-tree/src/lib/tree.js');
      if (!fields.length && !effects && !tree) return code;
      const cuts: [number, number][] = [];
      new Visitor({
        // The headless effects module ignores shader source. Trees never compile their wind shader.
        TemplateLiteral(node) {
          if (effects && code.slice(0, node.start).trimEnd().endsWith('/* wgsl */')) cuts.push([node.start, node.end]);
        },
        AssignmentExpression(node) {
          const left = node.left;
          if (tree && left.type === 'MemberExpression' && !left.computed && left.property.name === 'onBeforeCompile') {
            cuts.push([node.right.start, node.right.end]);
          }
        },
        Property(node) {
          if (node.key.type === 'Identifier' && fields.includes(node.key.name) && node.value && !node.shorthand) {
            cuts.push([node.value.start, node.value.end]);
          }
        },
      }).visit(parseSync(id, code).program);
      for (const [start, end] of cuts.reverse()) code = code.slice(0, start) + "''" + code.slice(end);
      return code;
    },
  };
}
