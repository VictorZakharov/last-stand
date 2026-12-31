// What `lab tavern` reads of the keeper wiping the bar standing (Kenneth's clip of round 7, from the bar's front: the
// cloth under his hand "a flat white rectangle... a sheet of paper, not the red-striped towel", his hand "a clenched
// fist, on a straight stiff arm", and "in the 4 seconds the hand barely travels"): the cloth spread under his hand his
// own towel's (its material) and thick as cloth is, his hand open on it (his middle finger's tip well out from his
// wrist, where a fist's curls back), and his hand's way along the bar each second. Read off what's drawn, once his hand
// has come from the hold before.
import { Mesh, Node, Quat, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import { attendSpell } from '../../../src/world/tavernKeeper';
import { RAG_SHOWN_LEAST } from './ragSeen';

/** wiping the bar: his middle finger's joints curled at most this much together (rad: a fist's some 4, an open hand
 *  pressed flat's under 0.5; its tip's reach from his wrist told them apart by a centimetre, and the fist's canary went
 *  unseen), the spread cloth at least this thick (m: a sheet read as paper), and his hand at least this far along a
 *  second on the average (m/s: his strokes waiting at the bar slowed to 3 s, Kenneth's round 9, 25 cm a second; the
 *  canary's circles a hand's width round are told by their span, `SPAN_LEAST`) */
export const CURL_MOST = 1.2, CLOTH_THICK_LEAST = 0.01, TRAVEL_LEAST = 0.2;
/** wiping, the least his hand goes along the bar and back in a stroke's time (m, over `SPAN_FRAMES`: circles a hand's
 *  width round went some 22 cm), read in each such stretch of a wipe */
export const SPAN_LEAST = 0.3, SPAN_FRAMES = 150;
/** wiping the bar, his palm facing down at least this much (the cosine of its way off straight down: an open hand left
 *  to his forearm's way stood on its edge on the towel, 0 or less, and laid
 * with its frame taken backwards lay palm up) */
export const PALM_DOWN_LEAST = 0.8;
/** at it, the most frames with the towel not spread under his hand, as a share of those with it (Kenneth's clip: the
 *  towel let go mid-stroke, the bunch back in his fist) */
const BARE_MOST = 0.05;
/** the steps he wipes the bar standing in: wiping it, and waiting at it for a hero */
const BAR_WIPES = new Set(['wipe bar', 'attend']);
/** how long a hand takes from one hold to the next (s: keeper.ts `ARM_BLEND`), and the frames a second */
const HOLD_BLEND = 0.7, RATE = 60;
/** how many frames the towel lies spread under his hand before its fingers are read (a fifth of a second) */
const SPREAD_SETTLED = 12;
/** waiting at the bar, the longest he may wipe without a rest (s: the keeper's longest spell is 8), and how long he
 *  must have waited there before none at all is a fault (from play: "he
 * wipes nonstop while standing at the counter") */
export const WIPE_SPELL_MOST = 10, ATTEND_FOR_A_REST = 20;
/** his spells' clock read whole over this long (s), whatever his day keeps him at the bar: the canary's other plants
 *  kept him there 2 s, and his wipe without a rest went unseen */
const SPELLS_READ = 120;

/** The worst of something, and where. */
class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

/** His bar wipes, read every frame. */
export class BarWipeWatch {
  private readonly a = new Vec3();
  private readonly b = new Vec3();
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private readonly was = new Vec3();
  private readonly turn = new Quat();
  private stepFor = 0;
  private seen = false;
  /** frames read with the towel spread under his hand, his hand's least open then, its way and the time it took */
  frames = 0;
  readonly shut = new Worst();
  /** his hand's narrowest span along the bar over a stroke's time (negated), and the stretch being read */
  readonly narrow = new Worst();
  private readonly alongs: number[] = [];
  /** his palm least turned down (the negated cosine: the worst the highest) */
  readonly palmUp = new Worst();
  /** his hand's way over the wipes read a stroke's time or more, and how long they took: caught at the end of one, as a
   *  hero walks in on him, he's slowing, and ten such ends read 18 cm a second where his wipes go 32 */
  private travelled = 0;
  private time = 0;
  /** and over the wipe going on */
  private travelling = 0;
  private spell = 0;
  /** whether the cloth spread is his towel's, and its thickness (m) */
  towel = true;
  thick = Infinity;

  /** the step read last */
  private stepWas = '';
  /** frames the towel's lain spread under his hand without a break */
  private spreadFor = 0;
  /** frames at it with the towel not spread under his hand, and what he was doing at the last */
  bare = 0;
  bareAt = '';
  /** waiting at the bar: how long he's been there in all, his longest wipe without a rest and the one going on (s),
   *  and the rests he took */
  private attendTime = 0;
  private wipeRun = 0;
  longestWipe = 0;
  rests = 0;
  private restingWas = false;

  /** `share`: how much of a stroke he wipes now, waiting at the bar (`TavernKeeper.doing`: 0 resting) */
  read(keeper: Keeper, room: Node, step: string, doing: string, share = 1): void {
    const resting = share < 1;
    // (wiping it, or waiting at it for a hero: the clip was of the second, the hero stood at the bar)
    // (a frame between one step and the next, no step, is passed over: each wait at the bar is a step of 1.5 s, and the
    // gap began his hold again every time)
    if (!step) return;
    // (past that frame: read in it, each wait's 1.5 s was a wipe of its own, and a rest across two of them two rests)
    this.readSpells(step, share);
    const wiping = BAR_WIPES.has(step);
    this.stepFor = wiping && step === this.stepWas ? this.stepFor + 1 / RATE : 0;
    this.stepWas = step;
    // (his strokes read while he wipes in full alone: resting, his hand lies still on the towel)
    this.readStroke(keeper, room, wiping && !resting && this.stepFor > HOLD_BLEND, doing);
    const pad = room.getObjectByName('keeper rag flat') as Mesh | undefined;
    const spread = !!pad && pad.scale.x > 0.5;
    // (or its bunch seen in his fist: carried over the cask as he wipes past it, `roundCask`)
    const inFist = keeper.rag.visible && keeper.rag.scale.y >= RAG_SHOWN_LEAST;
    if (wiping && this.stepFor > HOLD_BLEND && !spread && !inFist) {
      this.bare++;
      this.bareAt = doing;
    }
    if (!wiping || this.stepFor <= HOLD_BLEND || !spread) {
      this.spreadFor = 0;
      this.seen = false;
      this.travelling = this.spell = 0;
      return;
    }
    this.frames++;
    this.spreadFor++;
    // (his own towel's cloth, and thick as cloth)
    this.towel &&= pad.material === (keeper.rag as Mesh).material;
    pad.geometry.computeBoundingBox();
    this.thick = Math.min(this.thick, pad.geometry.boundingBox!.max.y - pad.geometry.boundingBox!.min.y);
    // (open: his middle finger's joints curled little, as drawn)
    const hand = keeper.handBones[1];
    const curl = hand.f[1].j.reduce((sum, joint) => sum + Math.abs(joint.rotation.x), 0);
    // (once it's lain under his hand a moment: closing to carry it over
    // the cask, his hand was read curled the frame the
    // towel was still drawn spread)
    if (this.spreadFor >= SPREAD_SETTLED) {
      this.shut.see(curl, () => `his middle finger curled ${(curl * 180 / Math.PI).toFixed(0)}° in all, ${doing}`);
    }
    // (his palm down on it: the hand's own -z, out of its palm, hands.ts `hold`)
    hand.vis.getWorldQuaternion(this.turn);
    const down = -this.b.set(0, 0, -1).applyQuaternion(this.turn).y;
    this.palmUp.see(
      -down,
      () =>
        `his palm ${
          ((Math.acos(Math.max(-1, Math.min(1, down))) * 180) / Math.PI).toFixed(0)
        } degrees off straight down, ${
          doing
        }`
    );
    // (his hand's way, in the room)
    keeper.hands(this.hands);
    const at = room.worldToLocal(this.hands[1].clone());
    if (this.seen && !resting) {
      this.travelling += at.distanceTo(this.was);
      this.spell += 1 / RATE;
      if (this.spell >= SPAN_FRAMES / RATE) {
        this.travelled += this.travelling;
        this.time += this.spell;
        this.travelling = this.spell = 0;
      }
    }
    this.was.copy(at);
    this.seen = true;
  }

  /** His hand's span along the bar over each stroke's time as he wipes, the towel shown or not (begun again only as a
   *  wipe ends: begun again at a frame the towel wasn't spread, the canary's blinks left no stretch to read). */
  private readStroke(keeper: Keeper, room: Node, wiping: boolean, doing: string): void {
    if (!wiping) {
      this.alongs.length = 0;
      return;
    }
    keeper.hands(this.hands);
    // (along the bar from where he stands: wiping it he walks along it, and his walk read as his strokes, 66 cm for
    // the canary's circles a hand's width round)
    const hand = room.worldToLocal(this.hands[1].clone()),
      him = room.worldToLocal(keeper.root.getWorldPosition(this.a));
    this.alongs.push(hand.z - him.z);
    if (this.alongs.length < SPAN_FRAMES) return;
    const span = Math.max(...this.alongs) - Math.min(...this.alongs);
    this.narrow.see(
      -span,
      () => `${(span * 100).toFixed(0)} cm along the bar in ${(SPAN_FRAMES / RATE).toFixed(1)} s, ${doing}`
    );
    this.alongs.length = 0;
  }

  /** his spells at the bar: each wipe's length and the rests between, read only while he waits there */
  private readSpells(step: string, wiping: number): void {
    const attending = step === 'attend';
    const resting = attending && wiping === 0;
    if (attending) this.attendTime += 1 / RATE;
    if (resting && !this.restingWas) this.rests++;
    this.restingWas = resting;
    this.wipeRun = attending && !resting ? this.wipeRun + 1 / RATE : 0;
    this.longestWipe = Math.max(this.longestWipe, this.wipeRun);
  }

  /** his hand's way along the bar a second on the average (m/s) */
  private travel(): number {
    return this.time > 0 ? this.travelled / this.time : 0;
  }

  problems(): string[] {
    const out: string[] = [];
    if (!this.frames) return ['bar wipe: he was never read wiping the bar with his towel spread'];
    if (this.bare > this.frames * BARE_MOST) {
      out.push(
        `bar wipe: the towel was neither spread under his hand nor seen in it ${this.bare} frames of ` +
        `${this.bare + this.frames}: ${this.bareAt}`
      );
    }
    if (!this.towel) out.push("bar wipe: the cloth spread under his hand wiping the bar isn't his towel");
    if (this.thick < CLOTH_THICK_LEAST)
      out.push(`bar wipe: the cloth spread under his hand is ${(this.thick * 1000).toFixed(0)} mm thick, a sheet`);
    if (-this.palmUp.value < PALM_DOWN_LEAST)
      out.push(`bar wipe: his hand wiping the bar wasn't flat on it: ${this.palmUp.at}`);
    if (this.shut.value > CURL_MOST) out.push(`bar wipe: his hand wiping the bar was shut: ${this.shut.at}`);
    if (this.narrow.value !== -Infinity && -this.narrow.value < SPAN_LEAST)
      out.push(`bar wipe: his hand wiping the bar went barely moving, ${this.narrow.at}`);
    if (this.longestWipe > WIPE_SPELL_MOST) {
      out.push(
        `bar wipe: waiting at the bar he wiped ${this.longestWipe.toFixed(1)} s without a rest (at most ` +
        `${WIPE_SPELL_MOST})`
      );
    }
    const clock = spellsRead();
    if (clock.longest > WIPE_SPELL_MOST || !clock.rests) {
      out.push(
        `bar wipe: his clock at the bar: over ${SPELLS_READ} s he wiped ${clock.longest.toFixed(1)} s without a rest, ${
          clock.rests
        } rests`
      );
    }
    if (this.attendTime > ATTEND_FOR_A_REST && !this.rests) {
      out.push(`bar wipe: waiting at the bar ${this.attendTime.toFixed(0)} s he never stopped wiping`);
    }
    if (this.time > 0 && this.travel() < TRAVEL_LEAST) {
      out.push(
        `bar wipe: his hand wiping the bar went ${(this.travel() * 100).toFixed(0)} cm a second over ` +
        `${this.time.toFixed(1)} s, barely moving`
      );
    }
    return out;
  }

  said(): string {
    const open = this.shut.value === -Infinity ? '-' : this.shut.at;
    const span = this.narrow.value === -Infinity ? '-' : this.narrow.at;
    return (
      `bar wipe: wiping the bar (${this.frames} frames, the towel spread; ${this.bare} not: ${
        this.bareAt || '-'
      }): the cloth ${
        this.towel ? 'his towel' : 'NOT his towel'
      }, ` +
      `${(this.thick * 1000).toFixed(0)} mm thick; at most ${open} ; ${
        this.palmUp.at || 'his palm -'
      }; the narrowest stroke ${
        span
      }; his hand ` +
      `${(this.travel() * 100).toFixed(0)} cm a second along the bar on the average; waiting there ` +
      `${this.attendTime.toFixed(0)} s, ` +
      `${this.rests} rests, his longest wipe ${this.longestWipe.toFixed(1)} s`
    );
  }
}

/** his spells' clock (`attendSpell`) stepped a frame at a time over `SPELLS_READ`: his longest wipe without a rest
 *  (s) and how many rests */
function spellsRead(): { longest: number; rests: number } {
  let longest = 0, going = 0, rests = 0, resting = false;
  for (let f = 0; f < SPELLS_READ * RATE; f++) {
    const at = attendSpell(f / RATE);
    if (at.resting > 0) {
      if (!resting) rests++;
      resting = true;
      going = 0;
      continue;
    }
    resting = false;
    going += 1 / RATE;
    longest = Math.max(longest, going);
  }
  return { longest, rests };
}
