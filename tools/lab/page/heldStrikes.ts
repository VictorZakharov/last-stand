// The Sword's strikes held ready and let go one after another, the mouse pulled to each: which came, when and how hard.
import type { Player } from '../../../src/entities/player';
import type { Enemy } from '../../../src/entities/enemy';
import { lowStrike, paceOf, type Strike } from '../../../src/combat/heldStrikes';
import { input } from '../../../src/core/input';
import { Vec3 } from '../../../src/engine/api';
import { facingFault, turnedFrom, type Point3 } from '../../pose/strikeFaults';

/** the least a Maul's held side cut sends a husk (m) */
const THROWN = 0.6;

/** What the mouse does through a take of held strikes. */
export type Script = 'lift' | 'ready' | 'village' | 'backstab' | 'feint' | 'steer' | 'gather' | 'drag' | 'block'
  | 'power' | 'thrust' | 'thrustTop' | 'across' | 'crush' | 'marked' | 'seize';
/** the scenes whose strikes must each be a Power Strike */
export const POWERED: readonly string[] = ['power', 'thrust', 'thrustTop', 'across', 'crush',
  'marked'] satisfies Script[];
/** Every script there is. */
export const SCRIPTED: readonly string[] = ['lift', 'ready', 'village', 'backstab', 'feint', 'steer', 'gather', 'drag',
  'block', 'power', 'thrust', 'thrustTop', 'across', 'crush', 'marked', 'seize'] satisfies Script[];
/** a press: when, how long, the strike wanted and the mouse's pull that asks for it (px a frame, none: the cut's own)
 * */
interface Press { strike: Strike; at: number; held: number; x: number; y: number;
  /** the mouse brought back where it was once the strike is let go, the camera with it */
  back?: boolean;
  /** pressed again before it lands: it must not */
  feint?: boolean;
  /** from above: how far the mouse is dragged from where it was pressed (m: to his left, on past the foe) */
  drag?: [number, number];
  /** ...or pulled again and again in the one press, each from its frame after it, as a hand does: slowly, and never
   * quite
   *  straight. The strike each must bring round */
  pulls?: Pull[] }
interface Pull { strike: Strike; at: number; frames: number; x: number; y: number }
/** A scene's press as it's asked for from above, where the blow goes the way the mouse is dragged: a cut from his
 * right to his left, a poke on past the foe, an overhead back towards him. */
function fromAbove(press: Press): Press {
  if (press.drag || press.pulls) return press;
  const { x, y } = press;
  if (!x && !y) return press;
  return { ...press, x: 0, y: 0, drag: x ? [Math.sign(x) * 0.7, 0] : [0, y < 0 ? -0.6 : 0.8] };
}

/** the four in turn, and a side cut that turns the foe with a poke in its back while it is stunned */
const SCRIPTS: Record<Script, Press[]> = {
  ready: [
    { strike: 'right', at: 70, held: 48, x: 20, y: 0 },
    { strike: 'left', at: 170, held: 48, x: -20, y: 0 },
    { strike: 'overhead', at: 270, held: 48, x: 0, y: -38 },
    // (nothing pulled but the look brought down again: what a hold is by default)
    { strike: 'poke', at: 370, held: 48, x: 0, y: 38 },
  ],
  // (what a hold is by default, on a foe free to be moved: how far it goes)
  // (each held on till it is a Power Strike, with time after it for what it knocked down to get up)
  power: [
    { strike: 'right', at: 40, held: 140, x: 20, y: 0, back: true },
    { strike: 'overhead', at: 400, held: 140, x: 0, y: -62, back: true },
    { strike: 'poke', at: 760, held: 140, x: 0, y: 62, back: true },
  ],
  // (the thrust alone, down a line of three: its lane before it is let go, and what runs down it; from above too)
  thrust: [{ strike: 'poke', at: 30, held: 130, x: 0, y: 62, back: true }],
  thrustTop: [{ strike: 'poke', at: 30, held: 130, x: 0, y: 0 }],
  // (a cut from the side alone, and an overhead: where each is shown to land, and that it does)
  across: [{ strike: 'right', at: 30, held: 130, x: 20, y: 0, back: true }],
  crush: [{ strike: 'overhead', at: 30, held: 130, x: 0, y: -62, back: true }],
  // (each way in turn at a pack spread out: all it marks must be hit, and nobody else)
  marked: [
    { strike: 'right', at: 70, held: 136, x: 20, y: 0, back: true },
    { strike: 'left', at: 320, held: 136, x: -20, y: 0, back: true },
    { strike: 'overhead', at: 570, held: 136, x: 0, y: -62, back: true },
    { strike: 'poke', at: 820, held: 136, x: 0, y: 62, back: true },
  ],
  lift: [{ strike: 'poke', at: 40, held: 80, x: 0, y: 0 }],
  // (each held to its strongest and past it, with the player's own screen over the game: what says how strong it is)
  gather: [
    { strike: 'right', at: 50, held: 84, x: 20, y: 0 },
    { strike: 'left', at: 190, held: 84, x: -20, y: 0 },
    { strike: 'overhead', at: 330, held: 84, x: 0, y: -62 },
    { strike: 'poke', at: 470, held: 84, x: 0, y: 62 },
  ],
  // (from above: pressed on the foe, then dragged across it, back towards him, on past it, and not at all)
  drag: [
    { strike: 'right', at: 50, held: 60, x: 0, y: 0, drag: [0.7, 0] },
    { strike: 'left', at: 170, held: 60, x: 0, y: 0, drag: [-0.7, 0] },
    { strike: 'overhead', at: 290, held: 60, x: 0, y: 0, drag: [0, -0.6] },
    { strike: 'poke', at: 410, held: 60, x: 0, y: 0, drag: [0, 0.8] },
    { strike: 'poke', at: 530, held: 60, x: 0, y: 0 },
  ],
  // (the right button: `shieldUp`)
  block: [{ strike: 'poke', at: 320, held: 48, x: 0, y: 0 }],
  // (in the village's yard: a click, then holds, an overhead right after another among them)
  village: [
    { strike: 'right', at: 70, held: 48, x: 20, y: 0 },
    { strike: 'poke', at: 170, held: 48, x: 0, y: 20 },
    { strike: 'overhead', at: 270, held: 90, x: 0, y: -100 },
    { strike: 'overhead', at: 392, held: 90, x: 0, y: 0 },
  ],
  // (pressed again only once a Maul's cut has landed, 20 frames after it is let go: sooner, it is a feint)
  backstab: [
    { strike: 'right', at: 70, held: 60, x: 20, y: 0 },
    { strike: 'poke', at: 156, held: 28, x: 0, y: 20 },
  ],
  // (the right button first: `shieldUp`)
  seize: [{ strike: 'poke', at: 150, held: 26, x: 0, y: 0 }],
  feint: [
    { strike: 'right', at: 70, held: 46, x: 20, y: 0, feint: true },
    { strike: 'right', at: 121, held: 45, x: 20, y: 0 },
  ],
  // (150 to 250 px/s: at 1200, the only speed tried before, a pull was heard that no player's was)
  steer: [
    { strike: 'poke', at: 70, held: 210, x: 0, y: 0, pulls: [
      { strike: 'left', at: 24, frames: 22, x: -4, y: 0.6 },
      { strike: 'poke', at: 62, frames: 26, x: 2.4, y: 2.4 },
      { strike: 'overhead', at: 100, frames: 30, x: 0.8, y: -9 },
      { strike: 'right', at: 140, frames: 26, x: 4, y: 0.8 },
      { strike: 'poke', at: 176, frames: 26, x: -1.2, y: 9 },
    ] },
  ],
};
/** when the right button is held in `block`: from a stand, in the middle of a tapped cut, and right after one */
const SHIELD_UP = [[40, 100], [146, 200], [250, 300]] as const, TAPPED = [140, 232] as const;
/** when the free hand goes for the foe in `seize` */
const SEIZES_AT = 100;
/** Whether the shield's button is down at frame `t`. */
export const shieldUp = (script: Script | undefined, t: number): boolean =>
  (script === 'block' && SHIELD_UP.some(([from, to]) => t >= from && t < to))
  || (script === 'seize' && t >= SEIZES_AT && t < SEIZES_AT + 6);
/** a stab in the back, held a third of a second, against a cut held a whole one: 3 x 1.08 to 1.5, each rolled within
 * its range */
const STABBED = 1.6;
/** the pull's frames after the press, and how long the last strike is watched, in 60ths of a second */
const PULL_FROM = 22, PULL_FRAMES = 4, WATCHED = 100;
/** how long a struck foe is watched going (60ths of a second) */
const MOVED_WITHIN = 30;
/** a strike must be raised by then after its press, and land by then after the button is up */
const RAISED_BY = 40, LANDS_BY = 32;
/** ...and what a Power Strike threw up is on its feet again by then after it lands */
const UP_AGAIN = 200;

interface Turn { strike?: Strike; raisedAt?: number; went?: Strike; hitAt?: number; dealt: number; braced: number;
  /** how far its way was off the hero's as it was struck (degrees: 0 its back to him) */
  back?: number;
  /** where the foe was struck, and the furthest it went from there in the half second after (m) */
  struck?: { x: number; z: number; at: number };
  moved: number;
  /** where the foe stood as the button was let go: its middle's distance (m), and how far off his facing (degrees) */
  let?: string;
  /** ...and as its blow was due */
  landing?: string;
  /** how long after each pull began its strike came round (frames) */
  came: (number | undefined)[];
  /** the furthest he faced off the cursor as he held it from above (degrees) */
  away?: number;
  /** the most a two-hander's head was rolled from the foe as it was held (degrees), and when */
  turned?: { by: number; at: number } }

/** The frames of a script. */
export const heldLength = (script: Script): number => {
  const { at, held } = SCRIPTS[script].at(-1)!;
  return at + Math.max(WATCHED, held + LANDS_BY + (script !== 'marked' && POWERED.includes(script) ? UP_AGAIN : 20));
};

/** how far off the cursor he may face as he holds a strike (degrees), and how long he has to come round to it (s) */
const FACES_WITHIN = 25;
const TURNED_BY = 0.35;
/** by when a two-hander is held in its pose, whichever it was raised from (s) */
const READY_BY = 0.6;

/** Held strikes played by a script: what each did, against what it should have. */
export class HeldStrikes {
  readonly presses: Press[];
  private readonly landsBy: number;
  private readonly turns: Turn[];

  /** what the foe was dealt since the last frame read (a dummy counts it and loses no life) */
  private dealt = 0;

  /** Where the foe stands from the hero: its middle's distance, and how far off his facing. */
  private whereabouts(): string {
    const { hero, foe } = this;
    const x = foe.pos.x - hero.pos.x, z = foe.pos.z - hero.pos.z;
    const off = Math.atan2(x, z) - hero.facing;
    const degrees = Math.atan2(Math.sin(off), Math.cos(off)) * 180 / Math.PI;
    // (and where he aims: at arm's length that is by his own feet, any way at all from him)
    const aim = Math.hypot(hero.aim.x - hero.pos.x, hero.aim.z - hero.pos.z);
    const meant = hero.casting?.foe === foe ? 'for it' : hero.casting?.foe ? 'for another' : 'for nobody';
    return `${Math.hypot(x, z).toFixed(2)} m, ${degrees.toFixed(0)} degrees off, meant ${meant}, `
      + `his aim ${aim.toFixed(2)} m from him and ${this.offCursor().toFixed(0)} degrees off his facing`;
  }

  constructor(private readonly hero: Player, private readonly foe: Enemy, private readonly script: Script,
    eyes = false, above = false) {
    // (the mouse pulled down asks for a sword's point, and for an axe or a mace from underneath)
    const ask = (strike: Strike) => (strike === 'poke' ? lowStrike(hero.gear.weapon, hero.gear.offWeapon) : strike);
    // (over the shoulder the camera looks down on him, so the look has further to rise over the horizon)
    const raised = (y: number) => (Math.abs(y) === 38 && !eyes ? Math.sign(y) * 62 : y);
    this.presses = SCRIPTS[script].map((press) => (above ? fromAbove(press) : press)).map((press) => ({
      ...press, y: raised(press.y), strike: ask(press.strike),
      pulls: press.pulls?.map((pull) => ({ ...pull, strike: ask(pull.strike) })) }));
    this.landsBy = LANDS_BY * paceOf(hero.gear.weapon);
    this.turns = this.presses.map(() => ({ dealt: 0, braced: 0, moved: 0, came: [] }));
    // (no blow critical by chance: a cut that was read as worth half the stab after it)
    if (script === 'backstab') hero.stats.crit = 0;
    const { meter } = foe;
    if (!meter) return;
    const record = meter.record;
    meter.record = (...given) => {
      this.dealt += given[0];
      return record.apply(meter, given);
    };
  }

  /** The button at `t`, and the mouse pulled. */
  press(t: number): boolean {
    if (this.script === 'block' && TAPPED.some((at) => t >= at && t < at + 4)) return true;
    const turn = this.presses.findLast(({ at }) => t >= at);
    if (!turn) return t >= 9 && t < 13;
    const into = t - turn.at;
    if (into >= PULL_FROM && into < PULL_FROM + PULL_FRAMES) {
      input.look.x += turn.x;
      input.look.y += turn.y;
    }
    if (turn.back && into >= turn.held + 2 && into < turn.held + 2 + PULL_FRAMES) {
      input.look.x -= turn.x;
      input.look.y -= turn.y;
    }
    for (const { at, frames, x, y } of turn.pulls ?? []) {
      if (into < at || into >= at + frames) continue;
      input.look.x += x;
      input.look.y += y;
    }
    return into < turn.held;
  }

  /** How far the mouse is from where it was pressed at `t` (m: to his left, on past the foe), eased there as a hand
   * goes. */
  dragged(t: number): [number, number] {
    const turn = this.presses.findLast(({ at }) => t >= at);
    if (!turn?.drag) return [0, 0];
    const into = t - turn.at, share = into > turn.held + 20 ? 0 : Math.min(1, Math.max(0, (into - 10) / 16));
    return [turn.drag[0] * share, turn.drag[1] * share];
  }

  /** How far his facing is off the cursor (degrees). */
  private offCursor(): number {
    const { pos, aim, facing } = this.hero;
    const off = Math.atan2(aim.x - pos.x, aim.z - pos.z) - facing;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * 180 / Math.PI;
  }

  /** How far a two-hander's head is rolled about its haft from the way he faces (degrees). */
  private headTurned(): number {
    const { model, facing, gear } = this.hero;
    // (the weapon as drawn, not the grip it's in: it is rolled in the palm to follow each blow)
    const drawn = model.tip!.parent!.children.find(({ name }) => name === gear.weapon);
    if (!drawn) throw new Error(`lab: no ${gear.weapon} in his grip`);
    drawn.updateWorldMatrix(true, false);
    const way = (x: number, z: number, y = 0): Point3 => {
      const to = new Vec3(x, y, z).transformDirection(drawn.matrixWorld);
      return [to.x, to.y, to.z];
    };
    return turnedFrom(way(0, 0, 1), way(1, 0), [Math.sin(facing), 0, Math.cos(facing)]);
  }

  /** Read the frame at `t`. */
  read(t: number, life: number): void {
    const lost = this.foe.meter ? this.dealt : life;
    this.dealt = 0;
    const i = this.presses.findLastIndex(({ at }) => t >= at);
    if (i < 0) return;
    const turn = this.turns[i], into = t - this.presses[i].at;
    const cast = this.hero.casting;
    if (cast?.brace) {
      turn.strike = cast.brace.strike;
      turn.raisedAt ??= into;
      turn.braced++;
      if (this.hero.gear.twoHanded && cast.brace.since > READY_BY && cast.brace.strike !== 'poke') {
        const turned = this.headTurned();
        if (turned > (turn.turned?.by ?? -1)) turn.turned = { by: turned, at: into };
      }
      if (this.presses[i].drag && cast.brace.since > TURNED_BY) turn.away = Math.max(turn.away ?? 0, this.offCursor());
      const { pulls = [] } = this.presses[i], n = pulls.findLastIndex(({ at }) => into >= at);
      if (n >= 0 && cast.brace.strike === pulls[n].strike) turn.came[n] ??= into - pulls[n].at;
    }
    if (turn.struck && into - turn.struck.at <= MOVED_WITHIN) {
      const gone = Math.hypot(this.foe.pos.x - turn.struck.x, this.foe.pos.z - turn.struck.z);
      turn.moved = Math.max(turn.moved, gone);
    }
    if (into === this.presses[i].held) turn.let = this.whereabouts();
    if (cast?.motion?.strike && cast.fired) turn.landing ??= this.whereabouts();
    if (cast?.motion?.strike) turn.went = cast.motion.strike;
    // (not till it's raised: a maul's cut before it was still landing, and was taken for its blow)
    if (lost > 0 && turn.raisedAt !== undefined) {
      turn.hitAt ??= into;
      turn.dealt += lost;
      const { hero, foe } = this;
      turn.struck ??= { x: foe.pos.x, z: foe.pos.z, at: into };
      const line = Math.atan2(foe.pos.x - hero.pos.x, foe.pos.z - hero.pos.z) - foe.facing;
      turn.back ??= Math.abs(Math.atan2(Math.sin(line), Math.cos(line))) * 180 / Math.PI;
    }
  }

  report(): string {
    const steered = ({ came }: Turn, { pulls = [] }: Press) => pulls.map(({ strike }, n) =>
      `pulled to ${strike}: ${came[n] === undefined ? 'never came' : `came in ${came[n]} frames`}, `).join('');
    const said = this.turns.map((turn, i) =>
      `${steered(turn, this.presses[i])}${this.presses[i].strike}: raised at ${turn.raisedAt ?? 'never'}, held `
        + `${turn.braced} frames as `
      + `${turn.strike ?? 'nothing'}, went as ${turn.went ?? 'nothing'} at a foe ${turn.let} `
      + `(its blow due: ${turn.landing ?? 'never'}), landed `
      + (turn.hitAt === undefined ? 'never' : `${turn.hitAt - this.presses[i].held} frames after the button`)
      + ` for ${turn.dealt.toFixed(0)}, moved it ${(turn.moved * 100).toFixed(0)} cm, `
      + (turn.turned ? `its head at most ${turn.turned.by.toFixed(0)} degrees round from the foe as held `
      + `(${turn.turned.at} in), ` : '')
      + `its back ${turn.back?.toFixed(0) ?? '-'} degrees off him`);
    return `Held ready on a ${this.foe.def.name}: ${said.join('; ')}`;
  }

  problems(): string[] {
    // (nine stand round him there and any may be the one struck: `powerPack.ts` reads them all, this only the first)
    if (this.script === 'marked') return [];
    // (a Maul throws it out of his reach, so there's no stab to follow: src/entities/stumble.ts)
    const thrown = this.script === 'backstab' && this.hero.gear.weapon === 'Maul';
    if (thrown) {
      const { moved } = this.turns[0];
      return moved < THROWN ? [`the Maul moved it ${(moved * 100).toFixed(0)} cm, not off its balance`] : [];
    }
    const faults = this.script === 'backstab' && this.turns[1].dealt < STABBED * this.turns[0].dealt
      ? ['the poke in its back did not hit harder than the cut before it'] : [];
    return faults.concat(this.turns.flatMap((turn, i) => {
      const { strike, held, feint } = this.presses[i];
      if (feint) return turn.hitAt === undefined && turn.went ? []
        : [`the ${strike} feinted ${turn.went ? 'landed' : 'never went'}`];
      const faults: string[] = [];
      this.presses[i].pulls?.forEach((pull, n) => {
        if ((turn.came[n] ?? Infinity) > pull.frames)
          faults.push(`a slow pull to ${pull.strike} did not bring it round`);
      });
      if (turn.raisedAt === undefined || turn.raisedAt > RAISED_BY) faults.push(`${strike} was not raised`);
      const facing = turn.turned && facingFault(strike, turn.turned.by);
      if (facing) faults.push(`${facing} ${turn.turned!.at} frames in`);
      if ((turn.away ?? 0) > FACES_WITHIN) {
        faults.push(`${strike} held facing ${turn.away!.toFixed(0)} degrees off the cursor`);
      }
      if (turn.went !== strike) faults.push(`${strike} asked for, ${turn.went ?? 'nothing'} went`);
      if (turn.hitAt === undefined || turn.hitAt < held)
        faults.push(`${strike} did not land after the button was let go`);
      else if (turn.hitAt - held > this.landsBy)
        faults.push(`${strike} landed ${turn.hitAt - held} frames after the button`);
      return faults;
    }));
  }
}
