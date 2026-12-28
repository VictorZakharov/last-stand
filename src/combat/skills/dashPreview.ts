// Where a leap or a charge would take him, shown while its key is held and let go to cast (from the owner, of Pounce: "we need to
// show preview.... like the jump trajectory and effect on the enemy", then of Bloodrush and Bull Rush: "on release as well...
// with trajectory preview and hit targets"). His way as light on the ground (and through the air, a leap's), a ring under each
// it will strike and an outline round him, and a word over those it does more to. Red with its cooldown counting down while
// letting go would cast nothing (readiness.ts). Drawn by the held strike's own shapes (fx/strikeGround.ts), on his screen alone.
import { Color } from '../../engine/api/index.ts';
import { showGround, type Ground } from '../../fx/strikeGround';
import { anchorLabel, textArt } from '../../ui/floaters';
import { ORDER, type Label } from '../../ui/overlay/layer';
import { OUTLINE, type TextStyle } from '../../ui/overlay/paint';
import { resolveWorld } from '../../world/collision';
import { Readiness, type At } from './readiness';
import { outlineTargets } from './targetOutline';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { SkillDef } from '../../types';
import type { Vec3 } from '../../engine/api/index.ts';

/** What a cast let go now would do. */
export interface Dashed {
  /** what is lit on the ground, and his way through the air where he leaves it */
  ground: Ground;
  over?: Ground;
  /** all it strikes */
  struck: readonly Enemy[];
  /** what it does to one of them, said over it (none: nothing said) */
  says?: (foe: Enemy) => string | null;
  /** where its cooldown counts down */
  at: At;
  /** aimed where it can't be cast, and why */
  blocked?: boolean;
}

const WORD: TextStyle = { face: 'display', weight: 700, size: 17, color: '#ffe0a0', shadows: [...OUTLINE] };
const REFUSED: TextStyle = { ...WORD, color: '#ff8a76' };
/** how high over a foe's head its word stands (m) */
const OVER = 0.45;
/** the strikes' gold (its own here: the builds with nothing drawn have none of `fx/strikeGround.ts`'s values) */
const GOLD = 0xffc070;
const own = new Color(GOLD), tint = new Color();

/** where the way shown now ends, for the lab (`tools/lab/page/tap.ts`; null: none shown) */
export const DASHED: { at: At | null } = { at: null };

/** One skill's preview. */
export class DashPreview {
  private readonly ready: Readiness;
  private readonly words: { label: Label; text: string; foe: Enemy | null }[] = [];

  constructor(impl: string) {
    this.ready = new Readiness(impl);
  }

  /** This frame's: `dashed` for `player`'s `def` (null: nothing aimed any more). */
  show(player: Player, def: SkillDef, dashed: Dashed | null, dt: number): void {
    if (!dashed) {
      DASHED.at = null;
      this.ready.hide(dt);
      this.say([], false);
      return;
    }
    const { ground, over, struck, says, at, blocked = false } = dashed;
    DASHED.at = at;
    this.ready.show(player, def, at, dt, blocked);
    this.ready.tint(tint, own, 1);
    showGround({ ground, over, targets: struck, tint: tint.getHex() }, 1, () => null);
    outlineTargets(struck, 1 - 0.5 * this.ready.red);
    this.say(says ? struck.flatMap((foe) => {
      const text = says(foe);
      return text ? [{ foe, text }] : [];
    }) : [], blocked);
  }

  private say(told: { foe: Enemy; text: string }[], refused: boolean): void {
    told.forEach(({ foe, text }, i) => {
      let word = this.words[i];
      if (!word) {
        const made: (typeof this.words)[number] = { label: undefined as unknown as Label, text: '', foe: null };
        made.label = anchorLabel(ORDER.float, () => made.foe && { x: made.foe.pos.x, y: made.foe.worldY + made.foe.overHead + OVER, z: made.foe.pos.z });
        made.label.ax = 0.5;
        made.label.ay = 1;
        this.words.push(word = made);
      }
      word.foe = foe;
      const as = `${refused}${text}`;
      if (word.text === as) return;
      word.text = as;
      word.label.show(textArt(text, refused ? REFUSED : WORD));
    });
    for (const word of this.words.slice(told.length)) word.foe = null;
  }
}

/** The way from him to `target`, or the way he faces where that is at his feet. */
export function wayTo(player: Player, target: Vec3): { x: number; z: number } {
  const x = target.x - player.pos.x, z = target.z - player.pos.z, far = Math.hypot(x, z);
  return far > 0.1 ? { x: x / far, z: z / far } : { x: Math.sin(player.facing), z: Math.cos(player.facing) };
}

/** how finely his way is gone over (m), and the way he must still gain over `TRIED` steps, or he is held (m) */
const STEP = 0.1, TRIED = 6, GAINS = 0.12;
/** The way a dash would take him: how far he gets (m, as he runs it), where he is `along` it, and where it ends from where he stands. */
export interface Run { far: number; at: (along: number) => { x: number; z: number }; to: (along: number) => { way: { x: number; z: number }; far: number } }
/** Where a dash `most` m along `way` takes him, kept off what stands as the dash itself is: a prop he only grazes turns him aside and he
 *  goes on (stopped there, the lane left out those he then struck), and one he meets full on holds him. */
export function runOn(player: Player, way: { x: number; z: number }, most: number): Run {
  const from = { x: player.pos.x, z: player.pos.z }, body = { ...from }, stood = [{ ...from }];
  const gained = (at: { x: number; z: number }): number => (at.x - from.x) * way.x + (at.z - from.z) * way.z;
  for (let run = 0; run < most; run += STEP) {
    const step = Math.min(STEP, most - run);
    body.x += way.x * step;
    body.z += way.z * step;
    resolveWorld(body, player.radius);
    stood.push({ ...body });
    const before = stood[stood.length - 1 - TRIED];
    if (before && gained(body) - gained(before) < GAINS) break;
  }
  const at = (along: number) => stood[Math.max(0, Math.min(stood.length - 1, Math.round(along / STEP)))];
  return { far: Math.min(most, (stood.length - 1) * STEP), at, to: (along) => {
    const x = at(along).x - from.x, z = at(along).z - from.z, far = Math.hypot(x, z);
    return far > STEP ? { way: { x: x / far, z: z / far }, far } : { way, far: STEP };
  } };
}

/** Whether `foe` comes within `reach` m of where he goes, over the first `far` m of `run`. */
export function metOn(run: Run, foe: Enemy, far: number, reach: number): boolean {
  for (let along = 0; along <= far; along += STEP) if (metAt(foe, run.at(along), reach)) return true;
  return false;
}
/** Whether `foe`'s body is within `reach` m of `at`. */
export const metAt = (foe: Enemy, at: { x: number; z: number }, reach: number): boolean => Math.hypot(foe.pos.x - at.x, foe.pos.z - at.z) <= reach + foe.radius;
