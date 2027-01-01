// Co-op partners posed in workers (`models/pose.worker.ts`), as a party of eight posed seven copies on every game's main
// thread (`posePace.ts`: 92% of a copy's update). Each partner's copy has a mirror in one of a few workers, built as
// his model was; each frame his pose's inputs go over as plain numbers (`ApartState`) and the pose the worker sent
// back for the frame before is laid onto his model (`poseMirror.ts`), so the page does no posing of his at all and
// his pose is a frame behind. Only a plain pose goes over: an emote's, a cutscene's, a sit's hooks, the chess hold or
// a float are the page's (`Player.pose`). On by default; `?poseApart=0` or `--tune poseApart.on=0` poses every copy
// on the page, to compare (63 partners in the village's hall on the lent 4080: their update 17.3 ms a frame, 7.1).
//
// The lab holds it exact (`lab posecheck`): with `POSE_APART.check` a twin of the hero's model is posed on the page
// from the very inputs sent, and each pose the worker sends back is compared with the twin's to the bit.
import { PoseDelivery } from './poseDelivery';
import { tunable } from '../core/tuning';
import { reducedMotion } from '../core/reducedMotion';
import { reliefNow, reliefStamp } from '../world/ground';
import { drapeRoundsNow } from './models/armor';
import { heroDetail } from './models/detail';
import { buildModel } from './models/index';
import { PosedCopy } from './models/poseFromState';
import { layPose, nodeNames, packPose, poseApartBy, poseFits, poseParts, type PackedPose, type PoseParts } from './models/poseMirror';
import { BODIES, type HeroBody } from './models/person/heroBody';
import type { ApartAsk, ApartReply, ApartState } from './models/poseApartKit';
import type { Gear, Model } from '../types';

/** `on`: partners posed in workers; `workers`: how many (0: by the device's cores); `check`: the lab's twin check */
export const POSE_APART = tunable('poseApart', {
  // (none in Node, the dedicated fight server's, which poses no hero)
  on: typeof location === 'undefined' || /[?&]poseApart=0/.test(location.search) ? 0 : 1,
  workers: 0,
  check: 0,
  /** the lab's canary: the pose sent back for this frame of a check has a number moved (-1: none) */
  plant: -1,
});

/** What the check has seen: poses compared, the most apart, where, and the time each side took (ms). */
export const POSE_APART_CHECK = {
  compared: 0, worst: 0, where: '', firstApart: -1, errors: [] as string[], unfit: 0,
  workerMs: 0, pageMs: 0, laid: 0, sent: 0,
  /** Optional lab observer. Match the worker's frame, even across skipped draws. */
  watch: undefined as undefined | ((hero: ApartHero, event: 'sent' | 'ready' | 'laid', frame: number,
    state?: ApartState, work?: number) => void),
  /** the poses compared that had his grown body stood with them */
  bodies: 0,
  /** how far what hangs of its clothes was apart in each, at the most (mm) */
  hangs: [] as number[],
  /** each mirror's build in its worker as it came back: its model, ms, the engine's load it waited for, its worker */
  builds: [] as { model: string; ms: number; engineMs: number; at: number; asked: number; worker: number }[],
  /** where a partner's own model first lists its nodes otherwise than his mirror ('' none): a pose laid on it would
   *  put each number on another node */
  misnamed: '',
};

/** A hero a pose can be taken off: what `Player` lends it. */
export interface ApartHero {
  readonly model: Model;
  readonly modelId: string;
  readonly classId: string;
}

interface Slot {
  worker: Worker;
  relief: number;
  settings: string;
}

const slots: Slot[] = [];
const apartById = new Map<number, PoseApart>();
let nextId = 1;

/** How many workers pose (`POSE_APART.workers`, else half the device's cores past the page's, 1 to 4). */
function workerCount(): number {
  if (POSE_APART.workers > 0) return Math.floor(POSE_APART.workers);
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  return Math.max(1, Math.min(4, Math.floor((cores - 2) / 2)));
}

/** Worker `index`'s slot, every worker's made at the first use of any. Made one at its own first use, a worker started
 *  as a room's partners came in began its first build 5.8 s after it was asked, the page's frames busy meanwhile
 *  (63 partners, the lent 4080), and the last mirror waited on it. */
function slotOf(index: number): Slot {
  if (!slots[index]) {
    for (let each = 0; each < workerCount(); each++) slots[each] ??= makeSlot();
  }
  slots[index] ??= makeSlot();
  return slots[index];
}

function makeSlot(): Slot {
  const worker = new Worker(new URL('./models/pose.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<ApartReply & { error?: string }>) => {
    const reply = event.data;
    if (reply.error) {
      POSE_APART_CHECK.errors.push(reply.error);
      apartById.get(reply.id)?.failed();
      return;
    }
    apartById.get(reply.id)?.take(reply);
  };
  return { worker, relief: -1, settings: '' };
}

/** A gear as it can be sent (the model's own may hold more than numbers). */
const plainGear = (gear: Gear): Gear => JSON.parse(JSON.stringify(gear)) as Gear;

/** One hero's pose taken off the page: his mirror in a worker, the poses in flight, the last one back. */
export class PoseApart {
  private readonly id = nextId++;
  /** when his mirror was asked for, ms since the epoch (the lab's clock is the page's `performance.now`) */
  private readonly askedAt = Date.now();
  private readonly slot: Slot;
  private parts: PoseParts;
  private frame = 0;
  private inFlight = 0;
  private latest: ApartReply | null = null;
  private obsolete = -1;
  readonly delivery = new PoseDelivery();
  /** whether his pose shown is one the worker sent */
  private lays = false;
  /** whether the page has posed him since his mirror last did */
  private missed = false;
  private broken = false;
  /** the grown body his mirror was last sent, and how many it was */
  private body: HeroBody | undefined;
  private bodies = 0;
  /** let go: kept only till the poses still out come back (the check compares them) */
  private gone = false;
  /** the check's twin, posed on the page from the inputs sent, and its poses waiting for the worker's */
  private twin: PosedCopy | null = null;
  private twinPoses = new Map<number, { pose: PackedPose; stood?: Float32Array }>();
  /** the model's own `setGear`, wrapped so the mirror (and twin) wear what he wears */
  private readonly ownSetGear: Model['setGear'];
  /** his legs as the worker's last pose left them */
  legs: { cadence: number; phaseOff: number } | null = null;

  constructor(private readonly hero: ApartHero, gear: Gear, checking: boolean) {
    this.slot = slotOf(this.id % workerCount());
    apartById.set(this.id, this);
    const model = hero.model;
    this.parts = poseParts(model.root);
    this.ownSetGear = model.setGear;
    if (this.ownSetGear) model.setGear = (worn) => this.wear(worn);
    if (checking) {
      this.twin = new PosedCopy(buildModel(hero.modelId), hero.classId);
      this.twin.setGear(gear);
    }
    this.send({
      build: { model: hero.modelId, classId: hero.classId, detail: heroDetail(), gear: plainGear(gear) },
    });
  }

  /** His gear on his model, his mirror and his twin. */
  private wear(gear: Gear): void {
    this.invalidate();
    this.ownSetGear!.call(this.hero.model, gear);
    this.parts = poseParts(this.hero.model.root);
    this.twin?.setGear(gear);
    this.send({ gear: plainGear(gear) });
  }

  /** His own model's nodes held to his mirror's by name (`POSE_APART_CHECK.misnamed`). */
  private namesHeld(names: string[]): void {
    const own = nodeNames(this.parts, this.hero.model.joints);
    if (POSE_APART_CHECK.misnamed || own.join('|') === names.join('|')) return;
    POSE_APART_CHECK.misnamed = `${this.hero.classId}: ${own.length} nodes to ${names.length}, ${namesApart(own, names)}`;
  }

  /** Whether a pose is still out (a pose not sent waits: its time goes to the next). */
  get busy(): boolean { return !this.twin && this.ready && this.inFlight > 0; }

  /** Whether his mirror has sent a pose back yet: till then (its build, a second or so) the page poses him
   *  (`warm`), or a partner joining stood in his bind pose meanwhile. */
  get ready(): boolean { return this.legs !== null; }

  /** A frame of his posed on the page while his mirror is built: `state` sent on when none is out, so the first pose
   *  back says it's built. */
  warm(state: ApartState): void {
    if (this.inFlight > 0) return;
    this.frame++;
    this.inFlight++;
    this.send({ state: this.resumed(state), ...this.bodyNow() });
  }

  /** His grown body for his mirror, where it's another than it was last sent. */
  private bodyNow(): Pick<ApartAsk, 'body'> {
    const { joints } = this.hero.model, body = joints && BODIES.get(joints);
    if (body === this.body) return {};
    this.body = body;
    this.parts = poseParts(this.hero.model.root);
    this.bodies++;
    return { body: body?.body.apart ?? null };
  }

  /** `state`, its mirror told whether the page has posed him since the last. */
  private resumed(state: ApartState): ApartState {
    const { missed } = this;
    this.missed = false;
    return missed ? { ...state, resumes: true } : state;
  }

  /** Whether the pose he's in is his mirror's own too, so one that eases out of it can be the worker's. */
  get shows(): boolean { return this.lays || !!this.twin; }

  /** Whether the worker failed him (his model is posed on the page again). */
  get failedOnce(): boolean { return this.broken; }

  /** A message to his worker, the floor and the settings first where they changed. */
  private send(ask: Omit<ApartAsk, 'id' | 'frame'>): void {
    const full: ApartAsk = { id: this.id, frame: this.frame, ...ask };
    const stamp = reliefStamp();
    if (this.slot.relief !== stamp) {
      this.slot.relief = stamp;
      full.relief = reliefNow();
    }
    const settings = { drapeRounds: drapeRoundsNow(), reducedMotion: reducedMotion() };
    const key = JSON.stringify(settings);
    if (this.slot.settings !== key) {
      this.slot.settings = key;
      full.settings = settings;
    }
    this.slot.worker.postMessage(full);
  }

  /** A ready pose belongs on the next draw, even if the next solve is several draws away. */
  applyReady(t: number, facing?: number): void {
    if (this.latest) {
      const began = performance.now();
      if (poseFits(this.parts, this.latest.pose)) {
        layPose(this.parts, this.latest.pose);
        // The packed rig includes the root. Turning follows the current display sample.
        if (facing !== undefined) this.hero.model.root.rotation.y = facing;
        this.lays = true;
        const { body } = this.latest;
        if (body?.at === this.bodies) this.body?.standBy(body.stood);
        // (his joints' world matrices made as `animate` ends by making them: his merged body's skin and what reads
        // where a hand or a joint is this frame read them, and laid alone he was drawn standing in his bind pose)
        this.hero.model.root.updateMatrixWorld(true);
        this.delivery.applied(t);
        POSE_APART_CHECK.laid++;
        POSE_APART_CHECK.watch?.(this.hero, 'laid', this.latest.frame);
      } else {
        POSE_APART_CHECK.unfit++;
      }
      POSE_APART_CHECK.pageMs += performance.now() - began;
      this.latest = null;
    }
  }

  /** Submit one solve. Its eventual application is independent of submission cadence. */
  pose(state: ApartState): void {
    this.delivery.asked(state.anim.t);
    this.frame++;
    this.inFlight++;
    POSE_APART_CHECK.sent++;
    POSE_APART_CHECK.watch?.(this.hero, 'sent', this.frame, state);
    this.send({ state: this.resumed(state), ...this.bodyNow() });
  }

  /** A result in flight can belong to old equipment or the pose before a teleport. */
  invalidate(): void {
    this.latest = null;
    this.obsolete = this.frame;
    this.delivery.resetDelay();
  }

  /** A frame of his posed on the page (an emote's arms), and whether it's the first since the worker's: the page's legs
   *  last had him where it last posed him (`LegIK.resume`). The last pose back is let go, an old one by the time he's
   *  the worker's again, when it showed for a frame. */
  passed(): boolean {
    const first = this.lays;
    if (first) this.body?.standBy(null);
    this.lays = false;
    this.missed = true;
    this.invalidate();
    return first;
  }

  /** The check's frame: his twin posed on the page from `state`, the same sent to the worker to compare. */
  check(state: ApartState): void {
    if (!this.twin) return;
    this.frame++;
    const worn = this.bodyNow();
    if (worn.body !== undefined) this.twin.wearBody(worn.body);
    const began = performance.now();
    this.twin.pose(state);
    POSE_APART_CHECK.pageMs += performance.now() - began;
    this.twinPoses.set(this.frame, { pose: packPose(this.twin.parts), stood: this.twin.stood });
    const planted = POSE_APART.plant === this.frame ? 4 : undefined;
    this.inFlight++;
    POSE_APART_CHECK.sent++;
    this.send({ state: planted === undefined ? state : { ...state, plant: planted }, ...worn });
  }

  /** A pose back from the worker. */
  take(reply: ApartReply): void {
    this.inFlight = Math.max(0, this.inFlight - 1);
    POSE_APART_CHECK.workerMs += reply.took;
    if (reply.built) {
      const worker = slots.indexOf(this.slot);
      POSE_APART_CHECK.builds.push({ ...reply.built, asked: this.askedAt, worker });
    }
    if (!this.twin && reply.frame <= this.obsolete) return;
    this.legs = reply.legs;
    if (!this.twin) {
      if (reply.names) this.namesHeld(reply.names);
      this.latest = reply;
      POSE_APART_CHECK.watch?.(this.hero, 'ready', reply.frame, undefined, reply.took);
      return;
    }
    // A retired check rig still owns the last comparison. Releasing it first treated the
    // final reply as an ordinary display pose and silently skipped it.
    try {
      this.compare(this.twin, reply);
    } finally {
      if (this.gone && this.inFlight === 0) this.forget();
    }
  }

  private compare(twin: PosedCopy, reply: ApartReply): void {
    const mine = this.twinPoses.get(reply.frame);
    this.twinPoses.delete(reply.frame);
    if (!mine) return;
    const twinNames = nodeNames(twin.parts, twin.model.joints);
    let apart = poseApartBy(twin.parts, mine.pose, reply.pose, twinNames);
    if (mine.stood) {
      POSE_APART_CHECK.bodies++;
      const body = twin.bodyApart(mine.stood, reply.body?.stood);
      POSE_APART_CHECK.hangs.push(body.hangs);
      if (body.most > apart.most) apart = body;
    }
    const { most } = apart;
    const where = reply.names && most === Infinity ? `${apart.where}; ${namesApart(twinNames, reply.names)}` : apart.where;
    POSE_APART_CHECK.compared++;
    if (most > 0 && POSE_APART_CHECK.firstApart < 0) POSE_APART_CHECK.firstApart = reply.frame;
    if (most > POSE_APART_CHECK.worst) {
      POSE_APART_CHECK.worst = most;
      POSE_APART_CHECK.where = `${this.hero.classId} frame ${reply.frame}: ${where}`;
    }
  }

  /** The worker failed: he's posed on the page from now on. */
  failed(): void {
    this.body?.standBy(null);
    this.broken = true;
    this.inFlight = 0;
    if (this.gone) this.forget();
  }

  /** Whether every pose sent has come back. */
  get settled(): boolean { return this.inFlight === 0; }

  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    if (this.ownSetGear) this.hero.model.setGear = this.ownSetGear;
    this.body?.standBy(null);
    this.send({ drop: true });
    if (!this.twin || this.inFlight === 0) this.forget();
  }

  /** Let go whole: no reply is taken after this. */
  private forget(): void {
    apartById.delete(this.id);
    this.twin?.dispose();
    this.twin = null;
  }
}

/** The first node by which two lists of names part, as `page's` against `worker's`. */
function namesApart(page: string[], worker: string[]): string {
  const at = page.findIndex((name, i) => name !== worker[i]);
  const from = at < 0 ? page.length : at;
  return `first apart at node ${from}: the page's ${page.slice(from, from + 3).join(', ') || 'none'}, `
    + `the worker's ${worker.slice(from, from + 3).join(', ') || 'none'}`;
}

/** `model`'s `setGear` made to keep what he wears on his root (`wornBy`): what puts gear on him is many modules
 *  (the village leaves him unarmed outside the yard, the study, the Homestead...), and his mirror must wear the same. */
export function keepWorn(model: Model): void {
  const setGear = model.setGear;
  if (!setGear) return;
  model.setGear = (gear) => {
    model.root.userData.worn = gear;
    setGear.call(model, gear);
  };
}

/** What `model` wears now, as `keepWorn` kept it (none: nothing put on him yet). */
export const wornBy = (model: Model): Gear | undefined => model.root.userData.worn as Gear | undefined;

/** Every pose sent back (the lab's check waits for them before it reads its count, its `perf` before each frame), or
 *  `waits` waits of a millisecond or so gone by, counted: the lab's clock stands still. Whether they came. */
export async function poseApartSettled(waits = 5000): Promise<boolean> {
  for (let wait = 0; wait < waits; wait++) {
    if (![...apartById.values()].some((apart) => !apart.settled)) return true;
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  return false;
}

/** Whether every partner's mirror is built and posing him, or given up on (`lab perf` waits for it before timing). */
export const poseApartReady = (): boolean =>
  [...apartById.values()].every((apart) => apart.ready || apart.failedOnce);

/** Every mirror and twin let go (the lab's set-ups, a check's end). */
export function dropPoseApart(): void {
  for (const apart of [...apartById.values()]) apart.dispose();
}
