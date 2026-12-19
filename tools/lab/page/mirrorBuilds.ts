// What the pose workers' builds of the partners' mirrors took (src/entities/poseApart.ts, `POSE_APART_CHECK.builds`):
// each worker builds its partners' mirrors one after another before it poses any of them, so its builds summed are
// how long its last partner waits for his mirror (`lab perf --detail-worker`).

/** A mirror's build as its worker said it. */
export interface MirrorBuild {
  model: string;
  ms: number;
  engineMs: number;
  /** when it began, ms since the epoch */
  at: number;
  /** when the page asked for it, ms since the epoch */
  asked: number;
  worker: number;
}

/** One worker's builds: how many, all of them, its first and the median of the rest (ms). */
interface WorkerBuilds {
  count: number;
  total: number;
  first: number;
  restMedian: number;
  engine: number;
  /** when its first build began and its last ended, ms since the epoch */
  began: number;
  ended: number;
  /** when the page asked for its first and its last, ms since the epoch */
  firstAsked: number;
  lastAsked: number;
}

/** The middle of `values` (0 for none). */
function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** `builds` gathered by worker, in the order each came back. */
function byWorker(builds: MirrorBuild[]): Map<number, WorkerBuilds> {
  const workers = new Map<number, MirrorBuild[]>();
  for (const build of builds) {
    const list = workers.get(build.worker) ?? [];
    list.push(build);
    workers.set(build.worker, list);
  }
  const summed = new Map<number, WorkerBuilds>();
  for (const [worker, list] of workers) {
    const times = list.map((build) => build.ms);
    summed.set(worker, {
      count: list.length,
      total: times.reduce((sum, ms) => sum + ms, 0),
      first: times[0],
      restMedian: median(times.slice(1)),
      engine: list.reduce((sum, build) => sum + build.engineMs, 0),
      began: Math.min(...list.map((build) => build.at)),
      ended: Math.max(...list.map((build) => build.at + build.ms)),
      firstAsked: Math.min(...list.map((build) => build.asked)),
      lastAsked: Math.max(...list.map((build) => build.asked)),
    });
  }
  return summed;
}

/** A line of what the mirrors' builds took, worker by worker ('' where none came back), and when each worker began
 *  and was done from `since` (ms since the epoch; none: not said). */
export function mirrorBuildsLine(builds: MirrorBuild[], since?: number): string {
  if (!builds.length) return '';
  const workers = [...byWorker(builds).entries()].sort(([a], [b]) => a - b);
  const seconds = (ms: number): string => (ms / 1000).toFixed(1);
  const parts = workers.map(([worker, summed]) => `worker ${worker}: ${summed.count} built in `
    + `${seconds(summed.total)} s (the first ${seconds(summed.first)} s, the rest ${Math.round(summed.restMedian)} ms `
    + `each in the median; the engine's load ${Math.round(summed.engine)} ms before it`
    + (since === undefined ? ')'
      : `; asked from ${seconds(summed.firstAsked - since)} s to ${seconds(summed.lastAsked - since)} s, `
        + `built from ${seconds(summed.began - since)} s to ${seconds(summed.ended - since)} s)`));
  return `the partners' mirrors built in the pose workers: ${parts.join('; ')}`;
}
