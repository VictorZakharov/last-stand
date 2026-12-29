import { delivery, type Delivered } from '../../../src/engine/pkg/runtime/delivery.ts';
import { callbacks } from './callbacks.ts';

const now = () => window.__labClock.realNow();

// GPU results arrive late. stats[5] can contain the same old result across many pictures.
export function gpuWork(images: readonly Pick<Delivered, 'stats' | 'clock'>[]) {
  const issued = new Set<number>(), gpu = new Map<number, number>();
  let draws = 0, triangles = 0;
  for (const { stats, clock } of images) {
    if (stats[14] > 0) issued.add(stats[14]);
    draws = Math.max(draws, stats[0] + stats[1]);
    triangles = Math.max(triangles, stats[4] + stats[8]);
    for (let i = 0; i + 2 < clock.length; i += 3) {
      const id = clock[i], ms = clock[i + 1];
      if (issued.has(id) && Number.isFinite(ms) && ms > 0) gpu.set(id, ms);
    }
  }
  return { draws, triangles, gpu };
}

// Keep callback, handoff and input latency distinct. End at bitmap acceptance on the page,
// before the next browser refresh. This is not physical display latency.
export class WorkerFrames {
  private readonly images: Delivered[] = [];
  private readonly elapsed: number[] = [];
  private start = 0;
  private sent = 0;
  private replaced = 0;

  async ready(): Promise<void> {
    if (!delivery.active) throw new Error(delivery.failed || 'The requested renderer worker did not start');
    await delivery.drain!();
    this.replaced = delivery.replaced;
    delivery.observe = image => {
      this.images.push(image);
      this.elapsed.push(now() - this.start);
    };
  }

  begin(input: boolean, trace = ''): void {
    delivery.trace = trace;
    this.start = now();
    this.sent = delivery.sent;
    if (input) delivery.input!();
  }

  async end(): Promise<void> {
    delivery.trace = '';
    await delivery.drain!(true);
    if (this.sent === delivery.sent || this.images.at(-1)?.serial !== delivery.sent) {
      throw new Error('Worker did not present the measured frame');
    }
  }

  report(label: string, strict: boolean, problems: string[]): string[] {
    // Read a thumbnail once after the timed loop. Serial numbers alone can also pass on a blank surface.
    const canvas = document.querySelector<HTMLCanvasElement>('#rust-canvas')!;
    const image = document.createElement('canvas');
    image.width = 32;
    image.height = 18;
    const ctx = image.getContext('2d')!;
    ctx.drawImage(canvas, 0, 0, image.width, image.height);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    if (new Set(new Uint32Array(pixels.buffer)).size < 8) problems.push(label + ' empty worker image');
    const lost = delivery.replaced - this.replaced;
    if (lost) problems.push(label + ' replaced ' + lost + ' measured images');
    const peak = (name: 'worker' | 'uploads' | 'ms') => Math.max(...this.images.map(r => r[name])).toFixed(2);
    const inputs = this.images.flatMap(r => r.input === undefined ? [] : [r.input]);
    const slow = this.images.reduce((a, b) => a.longest >= b.longest ? a : b);
    const { draws, triangles, gpu } = gpuWork(this.images);
    if (!(draws > 0 && triangles > 0)) problems.push(label + ' missing draw counters');
    const first = this.images[0];
    return [callbacks(label + ' through bitmap delivery', this.elapsed, strict, problems),
      ...(inputs.length ? [callbacks(label + ' input to bitmap', inputs, strict, problems)] : []),
      '  first bitmap ' + this.elapsed[0].toFixed(2) + ' ms, worker draw ' + first.worker.toFixed(2)
        + ' ms, uploads ' + first.uploads.toFixed(2) + ' ms, handoff '
        + first.ms.toFixed(2) + ' ms, draws ' + (first.stats[0] + first.stats[1])
        + ', triangles ' + (first.stats[4] + first.stats[8]),
      '  worker draw peak ' + peak('worker') + ' ms, uploads ' + peak('uploads') + ' ms, handoff '
        + peak('ms') + ' ms, replaced ' + lost + ', skin merges ' + delivery.rigJobs + ', palettes ' + delivery.poses
        + ', hierarchies ' + delivery.hierarchies
        + ', temporal resolves ' + this.images.filter(image => image.temporal).length,
      '  longest resource operation ' + slow.operation + ' ' + slow.longest.toFixed(2) + ' ms',
      '  peak submitted draws ' + draws + ', triangles ' + triangles + ' (including shadows)',
      '  GPU elapsed (load sensitive, outside CPU budget) ' + gpu.size + '/' + this.images.length
        + (gpu.size ? ' matched, peak ' + Math.max(...gpu.values()).toFixed(2) + ' ms' : ' matched, unavailable')];
  }

  stop(): void {
    delivery.trace = '';
    delivery.observe = null;
  }
}

/** Request delivery evidence only on a boot explicitly asking for the renderer worker. */
export function workerFrames(): WorkerFrames | undefined {
  return new URLSearchParams(location.search).get('renderWorker') === '1' ? new WorkerFrames() : undefined;
}
