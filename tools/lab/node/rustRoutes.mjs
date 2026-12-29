// Both paths must get the same sequence of encounters from boot. Repeating a fight in
// the same scene leaves different pooled rigs, clocks and combat state on the second run.
import { frameThreads } from './frameThreads.mjs';

/** Compare every pose and hit, including the frames between the end pictures. */
export function replayError(reference, replay, frames, foes) {
  if (reference?.length !== frames || replay?.length !== frames) return 'incomplete combat replay';
  for (let i = 0; i < frames; i++) {
    const a = reference[i], b = replay[i];
    if (a.length !== 9 + 6 * foes || b.length !== a.length) return 'incomplete combat frame ' + i;
    const j = a.findIndex((v, k) => !Number.isFinite(v) || v !== b[k]);
    if (j >= 0) {
      const who = j < 9 ? 'hero or camera' : 'foe ' + Math.floor((j - 9) / 6);
      return `replay drift at frame ${i}, ${who}, column ${j} (${a[j]} vs ${b[j]})`;
    }
  }
  return null;
}

/** Keep all diagnostics from the first page before the next fresh boot clears them. */
async function restart(side, problems) {
  const screen = side.shownScreen;
  const { errors, warnings } = await side.drainMessages();
  problems.push(...errors, ...side.production.take().map(ask => 'asked production ' + ask));
  for (const warning of warnings) console.error(warning);
  await side.ready(side.heroClass, side.bootedAs);
  side.used = true;
  if (screen) await side.showOn(screen);
}

/** Run the timed steps under the same thread-clock gate as the lobby and Crypt walk. */
export async function measureRoutes(side, options, command) {
  const reports = [], problems = [];
  const paths = options.meshlets ? ['raw', 'packed']
    : options.current ? ['current'] : options.passes ? ['shared', 'separate']
    : options.resident ? ['expanded', options.direct ? 'direct' : 'resident'] : ['fixed', 'persistent'];
  if (options.reverse) paths.reverse();
  const scenes = options.crowd ? [] : options.action ? [
    ['Crypt approach', { village: true, hour: 12, zoom: 1, approach: true }],
  ] : [
    ['village', { village: true, hour: 12, zoom: 1 }],
    ['crypt', { biome: 'crypt' }],
  ];
  const sizes = options.crowd ? [options.crowd] : [36, 100];
  for (const foes of sizes) scenes.push([(options.action ? 'fight ' : 'forest ') + foes,
    { biome: 'forest', foes, fight: Boolean(options.action), surrounded: Boolean(options.crowd) }]);
  const reference = new Map();
  let uploadCounts;
  for (const path of paths) {
    if (options.action && path !== paths[0]) await restart(side, problems);
    for (const [name, scene] of scenes) {
      const tag = name + ' ' + path;
      console.error('rust: ' + tag);
      const run = () => side.command('rustHere', { ...command, ...scene, motion: true,
        replay: options.action && paths.length === 2, work: Boolean(options.work),
        meshlets: options.meshlets ? path : undefined,
        detailWorker: Boolean(options.action || command.detailWorker),
        fixed: path === 'fixed', instances: options.resident || options.passes ? path : undefined });
      const r = await frameThreads(side, options.work || options.meshlets, run, true, options);
      if (options.meshlets) {
        const { uploads, clusters, corners } = r.counts ?? {};
        const counts = [uploads, clusters, corners].join('/');
        if (uploadCounts && uploadCounts !== counts) {
          r.problems.push('different meshlet loads ' + uploadCounts + ' vs ' + counts);
        }
        uploadCounts = counts;
      }
      if (scene.fight && paths.length === 2) {
        if (path === paths[0]) reference.set(name, r.replay);
        else {
          const error = replayError(reference.get(name), r.replay, command.frames, scene.foes);
          if (error) r.problems.push(error);
          else r.text += '\n  identical combat on all ' + command.frames + ' frames';
        }
      }
      problems.push(...r.problems.map(p => tag + ' ' + p));
      reports.push({ text: tag + '\n' + r.text,
        moments: r.moments.map(m => ({ ...m, label: tag + ' ' + m.label })) });
    }
  }
  return { text: reports.map(r => r.text).join('\n'), problems, moments: reports.flatMap(r => r.moments) };
}
