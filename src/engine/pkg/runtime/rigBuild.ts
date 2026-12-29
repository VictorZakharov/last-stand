// Offstage construction and settling. A model's builder and animation closures live in
// a dedicated worker. The stage gets reusable construction data first, then one pose
// after every simulation step has run in order. No outstanding job on the frame loop.
import { packPose, poseBuffers, type PackedPose, type PoseParts } from './rigPose.ts';

export interface RigProgram<Description, Built, Setup, Frame> {
  build(description: Description): Promise<{
    built: Built;
    /** Only buffers no longer read by this rig. */
    transfer?: ArrayBuffer[];
    // A rig may change topology when dressed. Bind the writable streams afterwards.
    bind(setup: Setup): PoseParts;
    advance(frame: Frame): void;
  }>;
}

type Command<D, S, F> = { op: 'build'; description: D } | { op: 'settle'; setup: S; frames: F[] };
type Response<B> = { op: 'built'; value: B } | { op: 'settled'; value: PackedPose } | { op: 'failed'; reason: string };

/** Install on a fresh worker. Transfer independent cuts immediately and keep the
 * rig's own arrays attached for settling. */
export function rigBuilder<D, B, S, F>(program: RigProgram<D, B, S, F>,
    send: (reply: Response<B>, buffers: ArrayBuffer[]) => void) {
  let rig: Awaited<ReturnType<typeof program.build>> | undefined;
  let started = false;
  return async (message: Command<D, S, F>) => {
    try {
      if (message.op === 'build' && !started) {
        started = true;
        rig = await program.build(message.description);
        send({ op: 'built', value: rig.built }, rig.transfer ?? []);
        return;
      }
      if (message.op === 'settle' && rig && message.frames.length) {
        const parts = rig.bind(message.setup);
        for (const frame of message.frames) rig.advance(frame);
        const pose = packPose(parts);
        rig = undefined;
        send({ op: 'settled', value: pose }, poseBuffers(pose));
        return;
      }
      throw Error('unexpected rig command');
    } catch (error) {
      rig = undefined;
      send({ op: 'failed', reason: String(error) }, []);
    }
  };
}

/** One two-stage job per worker. A stopped or failed worker always releases the
 * waiting build, even on a message that could not be cloned or decoded. */
export class RigBuild<D, B, S, F> {
  private worker?: Worker;
  private timer?: ReturnType<typeof setTimeout>;
  private release?: (reply?: Response<B>) => void;
  private built = false;
  private readonly timeout: number;
  failure = '';
  readonly ready: Promise<B | undefined>;

  constructor(start: () => Worker, description: D, timeout = 15000) {
    this.timeout = timeout;
    try {
      const worker = this.worker = start();
      worker.onerror = worker.onmessageerror = () => this.fail('worker error');
      worker.onmessage = (event: MessageEvent<Response<B>>) => this.release?.(event.data);
    } catch (error) { this.fail(String(error)); }
    this.ready = this.ask({ op: 'build', description }).then(reply => {
      if (reply?.op !== 'built' || !this.worker) { this.dispose(); return; }
      this.built = true;
      // The scene may be abandoned while the stage is assembling it.
      this.timer = setTimeout(() => this.fail('abandoned build'), this.timeout);
      return reply.value;
    });
  }

  private ask(message: Command<D, S, F>): Promise<Response<B> | undefined> {
    return new Promise(resolve => {
      const worker = this.worker;
      if (!worker) return resolve(undefined);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.fail(message.op + ' timeout'), this.timeout);
      this.release = reply => {
        clearTimeout(this.timer);
        this.release = undefined;
        if (reply?.op === 'failed') this.failure = reply.reason;
        resolve(reply);
      };
      try { worker.postMessage(message); } catch (error) { this.fail(String(error)); }
    });
  }

  async settle(setup: S, frames: F[]): Promise<PackedPose | undefined> {
    if (!this.built || !this.worker) return;
    this.built = false;
    const reply = await this.ask({ op: 'settle', setup, frames });
    this.dispose();
    if (reply?.op === 'settled') return reply.value;
  }

  private fail(reason: string) {
    this.failure = reason;
    this.dispose();
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = undefined;
    this.release?.();
  }
}

/** Step-based loaders can poll once a frame or await exactly the same promise. */
export function* waitForRig<T>(work: Promise<T>): Generator<Promise<void>, T, undefined> {
  let done = false, result!: T;
  const pending = work.then(value => { result = value; done = true; });
  while (!done) yield pending;
  return result;
}
