// What `lab tavern` reads of the keeper's rag every frame (Kenneth's round 6: "cloth dissapears breefly somewhere in
// between the circle motions, just de spawns and then spawns"): it's always seen, spread flat under his palm on a top
// or bunched in his fist (or tucked at his hip), and the bunch never hangs down into a top where none of it shows.
// Read off what's drawn: the spread rag's scale, the bunch's visibility and its box against each top under it. It's
// held, too: its top where his fingers or his palm are (a reviewer saw it hang in the air under his open hand). And
// his other hand as he wipes the bar standing (the same round: "his left
// hand pressed flat on the bar beside a cask, the
// pose stiff"): at his side, no higher over his hips than it hangs.
import { Box3, boundsOf, Node, Vec3 } from './sceneApi.ts';
import { BACK, BAR } from '../../../src/data/tavern';
import { pastEdge, TABLE_TOPS, type TableTop } from '../../../src/world/tavernTables';
import type { Keeper } from '../../../src/entities/models/keeper';

/** the most of the bunch's height that may be inside a top under it (a share): past half, it's gone from sight */
export const RAG_SUNK_MOST = 0.5;
/** and only where at least this much of its length is inside the top (m) */
export const RAG_SUNK_LEAST = 0.03;
/** the most the bunch's top may be from the hand it's in: from his nearest fingertip or his palm's middle (m; 3.4 cm in
 *  his fist) */
export const RAG_OFF_HAND_MOST = 0.06;
/** the most his hand may be from the rag's place at his belt the frame it's tucked there or taken from it (m) */
export const RAG_BELT_MOST = 0.13;
/** wiping the bar standing (or waiting there), the most his left hand may be over his hips (m): hanging, it's about at
 *  them; pressed on the bar, 40 cm over */
export const FREE_HAND_MOST = 0.15;
/** how long a hand takes from one hold to the next (s: keeper.ts `ARM_BLEND`) */
const HOLD_BLEND = 0.7;
/** wiping, the least share of its length the bunch in his fist must show to be seen (gathered to a scrap of 3% in an
 *  open hand, it read as in his fist: "the towel despawns for a moment", Kenneth's clip of round 7) */
export const RAG_SHOWN_LEAST = 0.3;
/** the steps that wipe the bar standing */
const STANDING_WIPES = new Set(['wipe bar', 'attend']);

/** every top his rag could hang into: the tables, the bar and the back counter (room m) */
const TOPS: readonly TableTop[] = [
  ...TABLE_TOPS,
  { name: 'bar', x: BAR.x, z: (BAR.from + BAR.to) / 2, top: BAR.top, hx: BAR.half, hz: (BAR.to - BAR.from) / 2 },
  { name: 'back counter', x: (BACK.front + BACK.wall) / 2, z: (BACK.from + BACK.to) / 2, top: BACK.top,
    hx: (BACK.wall - BACK.front) / 2, hz: (BACK.to - BACK.from) / 2 },
];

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

/** The rag seen every frame: how many frames it was nowhere, and the most of its bunch inside a top. */
export class RagWatch {
  private readonly box = new Box3();
  private readonly middle = new Vec3();
  /** his hand from his belt as the rag changes over, whether it was tucked last frame, and his hands */
  readonly belt = new Worst();
  private tuckedWas: boolean | null = null;
  private readonly beltHands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  /** frames neither spread nor in his fist (nor tucked), and the first such */
  gone = 0;
  goneAt = '';
  /** frames read with the bunch shown, and with it spread */
  bunched = 0;
  spread = 0;
  readonly sunk = new Worst();
  /** the bunch's top off the hand it's in */
  readonly offHand = new Worst();
  private readonly held = new Vec3();
  private readonly part = new Vec3();
  /** frames read wiping the bar standing, and his free hand's most over his hips then */
  standingWipes = 0;
  readonly freeHand = new Worst();
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  /** by step wiping a top: its frames read, and those with the rag spread */
  private readonly wipes = new Map<
    string,
    { frames: number; spread: number; settled: number; settledSpread: number }
  >();

  /** the step read last, and how long it's been read (s) */
  private stepWas = '';
  private stepFor = 0;

  /** Frames went by unread: where his rag was is no guide to whether it's just changed over (a picture taken as he went
   *  to wash a mug, his hand read 31 cm off his belt half a second after it had been there). */
  forget(): void {
    this.tuckedWas = null;
  }

  /** his hand against the rag's place at his belt, the frame it changes
   * over: sent up beside the bar and not down to his
   *  belt, the rag was in it in mid-air and his hand jumped 5.5 cm in a frame (#1689) */
  private readBelt(keeper: Keeper, doing: string): void {
    const was = this.tuckedWas, now = keeper.ragTucked;
    this.tuckedWas = now;
    if (was === null || was === now) return;
    keeper.hands(this.beltHands);
    const off = this.beltHands[1].distanceTo(keeper.joints.hips.localToWorld(keeper.tucksAt.clone()));
    this.belt.see(off, () => `${now ? 'put to' : 'taken from'} it, ${doing}`);
  }

  read(keeper: Keeper, room: Node, doing: string, step: string): void {
    this.readBelt(keeper, doing);
    this.stepFor = step === this.stepWas ? this.stepFor + 1 / 60 : 0;
    this.stepWas = step;
    // (once his hands have come from the hold before: a hand eases from one hold to the next over `HOLD_BLEND`)
    if (STANDING_WIPES.has(step) && this.stepFor > HOLD_BLEND) {
      this.standingWipes++;
      keeper.hands(this.hands);
      const up = this.hands[0].y - keeper.joints.hips.getWorldPosition(this.middle).y;
      this.freeHand.see(up, () => `his free hand ${(up * 100).toFixed(0)} cm over his hips, ${doing}`);
    }
    const pad = room.getObjectByName('keeper rag flat');
    const spread = !!pad && pad.scale.x > 0.5;
    if (step.startsWith('wipe') || step === 'attend') {
      const wipe = this.wipes.get(step) ?? { frames: 0, spread: 0, settled: 0, settledSpread: 0 };
      wipe.frames++;
      if (spread) wipe.spread++;
      // (and once his hand has come from the hold before)
      if (this.stepFor > HOLD_BLEND) {
        wipe.settled++;
        if (spread) wipe.settledSpread++;
      }
      this.wipes.set(step, wipe);
    }
    if (spread) {
      this.spread++;
      return;
    }
    const wiping = step.startsWith('wipe') || step === 'attend';
    const scrap = wiping && keeper.rag.visible && !keeper.ragTucked && keeper.rag.scale.y < RAG_SHOWN_LEAST;
    if (!keeper.rag.visible || scrap) {
      if (!this.gone)
        this.goneAt = `${doing}${scrap ? `, its bunch a scrap gathered to ${keeper.rag.scale.y.toFixed(2)}` : ''}`;
      this.gone++;
      return;
    }
    this.bunched++;
    if (!keeper.ragTucked) this.offHand.see(this.fromHand(keeper), () => doing);
    // (its bunch read in a top once his hand has come from the hold before: brought up from his side onto the bar, it
    // passes under the top's edge for a moment)
    if (this.stepFor <= HOLD_BLEND) return;
    boundsOf(keeper.rag, this.box);
    const low = room.worldToLocal(this.box.min.clone()).y, high = room.worldToLocal(this.box.max.clone()).y;
    const at = room.worldToLocal(this.box.getCenter(this.middle));
    const fist = room.worldToLocal(keeper.rag.getWorldPosition(new Vec3())).y;
    for (const top of TOPS) {
      // (held over the top, hanging down into it: his fist below a top's height beside it is his hand's place by the
      // counter, which the limbs' check reads, not his rag hung out of sight)
      if (pastEdge(top, at.x, at.z) > 0 || fist <= top.top || low >= top.top || high <= low) continue;
      // (out of sight by its length as well as its share: gathered into his fist level with a top, 71% of a 5 mm sliver
      // read as hung into it)
      const hidden = Math.min(top.top, high) - low;
      if (hidden < RAG_SUNK_LEAST) continue;
      const share = Math.min(1, (top.top - low) / (high - low));
      this.sunk.see(
        share,
        () =>
          `${(share * 100).toFixed(0)}% of it in the ${top.name}'s top, its fist ` +
          `${
            ((fist - top.top) * 100).toFixed(1)
          } cm over it and ${
            (
              pastEdge(
                top,
                fist === at.y ? at.x : room.worldToLocal(keeper.rag.getWorldPosition(new Vec3())).x,
                room.worldToLocal(keeper.rag.getWorldPosition(new Vec3())).z
              ) * 100
            ).toFixed(1)
          } cm past its edge, ` +
          `gathered to ${keeper.rag.scale.y.toFixed(2)}, in his ${keeper.ragTucked ? 'apron' : 'hand'}, ${doing}`
      );
    }
  }

  /** How far the bunch's top is from the nearest of his right hand's fingertips and its palm's middle (m). */
  private fromHand(keeper: Keeper): number {
    const top = keeper.rag.getWorldPosition(this.held), fingers = keeper.handBones[1].f;
    let least = Infinity;
    for (const finger of fingers) {
      const last = finger.j.length - 1;
      finger.j[last].localToWorld(this.part.set(0, -finger.len[last], 0));
      least = Math.min(least, top.distanceTo(this.part));
    }
    // (the palm's middle: halfway from his wrist to his middle finger's knuckle)
    const wrist = keeper.joints.handR.getWorldPosition(this.part);
    const palm = wrist.lerp(fingers[1].j[0].getWorldPosition(this.middle), 0.5);
    return Math.min(least, top.distanceTo(palm));
  }

  /** What's wrong with how its bunch hangs, read of any part of his day (`lab keeperday`). */
  heldProblems(): string[] {
    const out: string[] = [];
    if (this.belt.value > RAG_BELT_MOST) {
      out.push(
        `his rag: it changed over with his hand ${(this.belt.value * 100).toFixed(1)} cm off his belt (${this.belt.at})`
      );
    }
    if (this.offHand.value > RAG_OFF_HAND_MOST) {
      out.push(
        `his rag: it hung in the air ${(this.offHand.value * 100).toFixed(1)} cm off his hand (${this.offHand.at})`
      );
    }
    if (this.sunk.value > RAG_SUNK_MOST) out.push(`his rag: its bunch hung into a top out of sight: ${this.sunk.at}`);
    return out;
  }

  problems(): string[] {
    const out: string[] = this.heldProblems();
    if (!this.spread) out.push('his rag: never read spread');
    if (!this.bunched) out.push('his rag: never read in his fist');
    if (this.gone) out.push(`his rag: not seen anywhere for ${this.gone} frames, first: ${this.goneAt}`);
    if (!this.standingWipes) out.push('his wipe standing: never read');
    if (this.freeHand.value > FREE_HAND_MOST)
      out.push(`his wipe standing: his free hand was held up on the bar: ${this.freeHand.at}`);
    return out;
  }

  said(): string {
    const sunk = this.sunk.value === -Infinity ? 'never over a top' : `at most ${(this.sunk.value * 100).toFixed(0)}% `
      + `of it in a top (${this.sunk.at})`;
    const hand = this.freeHand.value === -Infinity ? '-' : `${(this.freeHand.value * 100).toFixed(0)} cm`;
    return (
      `his rag: spread ${this.spread} frames, in his fist ${this.bunched}, nowhere ${this.gone}; its bunch ${sunk}, ` +
      `at most ${(this.offHand.value * 100).toFixed(1)} cm off the hand it's in (${this.offHand.at}); ` +
      `it changed over with his hand at most ${(this.belt.value * 100).toFixed(1)} cm off his belt (${
        this.belt.at
      }); ` +
      `wiping the bar standing (${this.standingWipes} frames) his free hand at most ${hand} over his hips; spread ` +
      [...this.wipes]
        .map(
          ([step, w]) =>
            `${((w.spread / w.frames) * 100).toFixed(0)}% of ${step} ` +
            `(${((w.settledSpread / Math.max(1, w.settled)) * 100).toFixed(0)}% after its first ${HOLD_BLEND} s)`
        )
        .join(', ')
    );
  }
}
