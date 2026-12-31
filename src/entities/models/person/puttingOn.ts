// The heads grown for the village's folk made ready on demand as the hero approaches or walks to a house, and put on
// each as his room is readied: only his needed per-group shaders compile in parallel (~1 s) and only `far` (~0.1–0.2 s,
// 4–5 MB) grows ahead of the door; `middle` and `near` grow only once inside the room. A player who stays in the
// village or goes straight into battle pays zero worker, shader, or memory cost.
import { G } from '../../../state';
import { markRoom } from '../../../world/roomMarks';
import { finenesses, grownFace, grownHead, GROWING, HELD_MOST, openAhead, type Fineness, type GrownHead } from './growing';
import { isDressed, MET, type HeroWho, type LookGroup, type Who } from './who';

/** how often it's asked whether he wears all that the level the game plays at draws (s) */
const ASKED_EVERY = 1;
/** The order he's put on in: the soonest grown first (0.06 to 0.17 s, 4–5 MB), close to the finest, and those over it. */
const SOONEST_FIRST: readonly Fineness[] = ['far', 'middle', 'near'];
function inOrder(): Fineness[] {
  const now = finenesses();
  return SOONEST_FIRST.filter((fineness) => now.includes(fineness));
}

/** the shader groups `who` is drawn with: his head's, his clothes' and his hands' */
const groupsFor = (who: Who): readonly LookGroup[] => [...MET[who].groups, 2, 9];
/** shader groups compiled so far this visit */
const compiledGroups = new Set<LookGroup>();
const groupsCompiled = (groups: readonly LookGroup[]): boolean => groups.every((g) => compiledGroups.has(g));

let kit: typeof import('./realHead') | undefined;
/** The Hall's renderer once its face table is ready. Even a cached dynamic import can take several frames. */
export const headKit = () => kit;

/** What growing `groups` waits on begun, and those per-group shaders asked for in parallel, once per group per visit. */
export function folkOpened(groups: readonly LookGroup[]): void {
  if (groupsCompiled(groups) || !finenesses().length) return;
  openAhead();
  void import('./realHead').then(async (real) => {
    await Promise.all([real.shadersReady(groups), real.faceCome]);
    kit = real;
    for (const group of groups) compiledGroups.add(group);
  })
    // (refused by this device: said as each would have been put on)
    .catch(() => undefined);
}

/** `who` readied ahead of his door: his needed shader groups compiled in parallel and his soonest fineness (`far`)
 *  grown, so he has his head as his door opens without spending worker time or memory on `middle`/`near` when the hero
 *  only walks past. */
export function grownAhead(who: Who): void {
  const [soonest] = inOrder();
  if (!soonest) return;
  folkOpened(groupsFor(who));
  void grownHead(who, soonest);
}

/** the shader groups a hero's head is drawn with, and his clothes and hands where they come with it */
const groupsOfHero = (who: HeroWho): readonly LookGroup[] => (isDressed(who) ? [1, 4, 7, 2, 9] : [1, 4, 7]);
/** Heroes' heads `whos` readied before they're wanted, the first first: what they're drawn with compiled and each grown
 *  in his soonest fineness, in the worker. */
export function heroesAhead(whos: readonly HeroWho[], told?: string): void {
  const [soonest] = inOrder();
  if (!soonest) return;
  folkOpened([...new Set(whos.flatMap(groupsOfHero))]);
  for (const who of whos) void grownFace(who, soonest, told);
}

/** Who a grown head is put on. */
interface Wearer { wear(grown: GrownHead): Promise<void> }

/** how long before a head that failed is asked for again (s), and how many times that is */
const TRIED_AGAIN = 15, TRIES = 3;
const later = (ms: number): Promise<void> => new Promise((done) => { setTimeout(done, ms); });

/** His head seen to: the soonest grown put on as he's seated, and the finer ones as they come, a frame at a time. Asked
 *  again as the level climbs: at Very low as the room was made, he'd have stayed in the coarsest for the visit. */
export class PuttingOn {
  private readonly worn = new Set<Fineness>();
  private toAsk = 0;
  private failed = 0;
  private putting = Promise.resolve();

  constructor(private readonly who: Who) {}

  /** Put on before his room shows, in the soonest grown, the last step of his being seated (`Room.seatFolk`). */
  *beforeShown(him: Wearer): Generator<PromiseLike<void>, void, undefined> {
    const [soonest] = inOrder();
    if (!soonest) return;
    folkOpened(groupsFor(this.who));
    const put = this.next(him, soonest);
    yield GROWING.finest ? Promise.race([put, later(HELD_MOST)]) : put;
  }

  frame(dt: number, him: Wearer): void {
    if (G.arena.room !== MET[this.who].room || (this.toAsk -= dt) > 0 || this.failed >= TRIES) return;
    this.toAsk = ASKED_EVERY;
    const left = inOrder().filter((fineness) => !this.worn.has(fineness));
    if (left.length) folkOpened(groupsFor(this.who));
    for (const fineness of left) void this.next(him, fineness);
  }

  /** `fineness` put on him once those before it are. */
  private next(him: Wearer, fineness: Fineness): Promise<void> {
    const what = `${MET[this.who].said}'s ${fineness} head`;
    this.worn.add(fineness);
    this.putting = this.putting.then(() => this.putOn(him, fineness, what)).catch((error: unknown) => {
      this.worn.delete(fineness);
      this.failed++;
      this.toAsk = TRIED_AGAIN;
      markRoom(MET[this.who].room, `${what} not put on`);
      console.warn(`${what} wasn't put on: ${String(error)}`);
    });
    return this.putting;
  }

  private async putOn(him: Wearer, fineness: Fineness, what: string): Promise<void> {
    const grown = await grownHead(this.who, fineness), { room } = MET[this.who];
    if (!grown) {
      // (the level fell while it was grown: asked for again should it climb)
      if (inOrder().includes(fineness)) throw new Error('not grown');
      this.worn.delete(fineness);
      return;
    }
    markRoom(room, `${what} grown in ${(grown.ms / 1000).toFixed(1)} s`);
    await him.wear(grown);
    markRoom(room, `${what} ready`);
  }
}
