// A fight written down frame by frame (`lab aiheroes --tape`), for two runs of one fight to be laid side by side
// (node/fightTapes.mjs): what stood where, and what drew the game's random numbers. A fight on the lab's clock must
// come out the same on every run; where it doesn't, the first frame the two part at says what moved, and a draw one
// run made and the other didn't says where in the source the browser's own time was read.
import { G } from '../../../src/state';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';

declare global {
  interface Window {
    /** each draw of the page's `Math.random` told to a listener, with the stack it was drawn from and what it drew
     *  (tools/lab/node/seededRandom.mjs) */
    __labRandoms: { tell: (listener: ((callers: string, value: number) => void) | null) => void };
  }
}

/** One frame's draws in the order they were drawn, each its caller's place in `FightTape.callers`; and what the last
 *  of them drew: the same callers in the same order with another number means the sequence itself was moved. */
export interface FrameDraws {
  by: number[];
  last: number;
}

/** A fight frame by frame, from its foes' first frame as they rise. */
export interface FightTape {
  /** which fight it is */
  fight: string;
  /** how many of its frames are the foes' rise, before the fight begins */
  rising: number;
  /** a row a frame: the game's time, the hero's place, Energy and cast, then each foe's place and life */
  rows: (number | string)[][];
  /** what drew random numbers in each frame */
  draws: FrameDraws[];
  /** the stacks that drew, as the browser names them */
  callers: string[];
  /** the breakable props standing as it began, in the order a blow meets them, and the life each had */
  props: string[];
}

/** The breakable props standing now and their life, in the order a blow meets them. */
function propsStanding(): string[] {
  const met = new Set(G.arena.obstacles.flatMap((obstacle) => obstacle.prop ?? []));
  return [...met].map((prop) => `${prop.kind} ${prop.id} at ${prop.life} of ${prop.max}`);
}

/** Keeps a fight's tape as it's fought. */
export class TapeKeeper {
  readonly rows: FightTape['rows'] = [];
  readonly draws: FrameDraws[] = [];
  private readonly placeOf = new Map<string, number>();
  private drawn: FrameDraws = { by: [], last: 0 };
  private rising = 0;
  private props: string[] = [];

  /** `plantAt`: a canary's frame, in which one random number more is drawn. */
  constructor(private readonly plantAt: number | null = null) {}

  /** The draws are heard from here on. */
  begin(): void {
    this.props = propsStanding();
    window.__labRandoms.tell((callers, value) => {
      this.drawn.by.push(this.callerAt(callers));
      this.drawn.last = value;
    });
  }

  /** The frame just played, written down. */
  frame(hero: Player, foes: Enemy[]): void {
    this.rows.push([
      G.time, hero.pos.x, hero.pos.z, hero.energy, hero.casting?.key ?? hero.channel?.key ?? '',
      ...foes.flatMap((foe) => [foe.pos.x, foe.pos.z, foe.life]),
    ]);
    this.draws.push(this.drawn);
    this.drawn = { by: [], last: 0 };
    if (this.rows.length === this.plantAt) Math.random();
  }

  /** The foes have risen: the frames from here on are the fight's. */
  risen(): void {
    this.rising = this.rows.length;
  }

  /** The draws no longer heard, and the tape as it's handed back. */
  end(fight: string): FightTape {
    window.__labRandoms.tell(null);
    const callers = [...this.placeOf.keys()];
    return { fight, rising: this.rising, rows: this.rows, draws: this.draws, callers, props: this.props };
  }

  private callerAt(callers: string): number {
    const known = this.placeOf.get(callers);
    if (known !== undefined) return known;
    this.placeOf.set(callers, this.placeOf.size);
    return this.placeOf.size - 1;
  }
}
