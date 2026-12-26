// The head one of the village's folk wears, grown for him off the page (realHead.ts): he's shown once it's on him.
// Whatever makes him talk or feel says so here, and how his face goes from one to the next, speaks through it and blinks
// is Bulwark's (`ActingFace` in its people module); his head shows it.
import type { Node } from '../../../engine/api/index.ts';
import { Vec3 } from '../../../engine/api/index.ts';
import { rest, type SpeechPose } from '../../../audio/hollis/poses';
import { MOODS, type Look, type Mood } from '../../../data/moods';
import { loadPeople } from '../../../engine/people';
import type { ActingFace } from '../../../engine/pkg-people/people';
import { G } from '../../../state';
import { clamp, mulberry } from '../../../util';
import { markRoom } from '../../../world/roomMarks';
import type { BodyOnHim, DressedBody } from './dressed';
import type { Fineness, GrownHead } from './growing';
import type { HeadSpot } from './headSpot';
import { MET, type Who } from './who';

/** His face now: how much of each of its nine moves (`face_moves` in Bulwark's people module, 0 to 1.5), how far his
 *  mouth is open (0 to 1.6, a vowel said out loud) and how far his lids are down (0 to 1). */
export interface Expression { moves: Float32Array; open: number; blink: number }
/** A face with nothing on it. */
export const plainFace = (): Expression => ({ moves: new Float32Array(9), open: 0, blink: 0 });

/** `look` as those nine moves: his smile's left and right, his teeth, his cheeks, his brows up and down, his mouth's
 *  corners down, his lips pressed and pushed out. */
const movesOf = ({ smile = 0, smirk = 0, grin = 0, cheeks = 0, browsUp = 0, browsDown = 0, frown = 0, press = 0, pucker = 0 }: Look):
  readonly number[] => [smile + smirk, smile, grin, cheeks, browsUp, browsDown, frown, press, pucker];

/** What of him a head is set on: his joints, where on his head's it goes, his collar as he stands straight (its points in
 *  his chest's frame), and a hat (its pieces, on that spot, and whether it `holds` a point of his head's joint's frame: no
 *  hair is grown there). */
export interface OnHim {
  who: Who; root: Node; chest: Node; neck: Node; head: Node; spot: HeadSpot; collar: Float32Array;
  hat?: { pieces: ReadonlySet<Node>; holds: (point: Vec3) => boolean };
  body?: BodyOnHim;
}

export interface RealHead {
  root: Node;
  /** him in one fineness more, done once it's ready to be drawn */
  add(grown: GrownHead): Promise<void>;
  has(fineness: Fineness): boolean;
  /** the fineness for how far off he's seen (m), of those that are ready */
  seenFrom(away: number): void;
  /** his body in its clothes, where he wears it, and his hat put on this head */
  readonly body: DressedBody | null;
  putOn(): void;
}

/** how much of a brow's rise an accent is, told by how far a line's take lifts it */
const ACCENT = 0.7;

/** his face with nothing said: plain, one of these crossing it now and then (how much of the mood, how long it stays, and
 *  how long it's plain between them, s), as a face with nothing on it for a minute is a mask */
const PASSING = { moods: ['thoughtful', 'curious', 'calm', 'warm'] as const, share: 0.45, stays: 2.2, between: 7 };
/** how each one's lids rest, a share of a blink (under none: open wider than he was made), and how far they come down
 *  with his eyes: held open over eyes on his page, Hollis glared at whoever stood before his table; Bertram's, narrow
 *  under a heavy brow, were shut to a slit as he bent over his bar; Hollis's, wide open at rest, had him alarmed. How
 *  far his brows are up at rest (Bertram's lie so low that he grinned like a villain), till he draws them down. And how
 *  quick his face is beside most men's: a shopkeeper's lively, an old scholar's slow */
const OWN: Readonly<Record<Who, { rest: number; lowered: number; brows: number; quick: number }>> = {
  bertram: { rest: -0.45, lowered: 0.3, brows: 0.5, quick: 1 }, hollis: { rest: 0.14, lowered: 0.56, brows: 0, quick: 0.82 },
  odo: { rest: 0, lowered: 0.56, brows: 0, quick: 1.15 },
};
/** the look down that has them there (rad), and how much of it a scene keeps: there he looks down at whoever watches,
 *  the camera lower than his eyes, and Hollis handed his medallion over with his eyes all but shut */
const LOOKED_DOWN = 0.26, IN_A_SCENE = 0.35;

/** His face through a scene that stages it: what he says and how he looks, a frame at a time. */
export interface Staged { pose(speech: SpeechPose, mood: Mood): void; stop(): void }

/** A mouth told by hand (a card's pictures) as Bulwark's module has one (`mouth_parts`), said as if leant on. */
const mouthOf = ({ open, round, smile, brow }: SpeechPose): Float32Array =>
  new Float32Array([open, round, Math.max(0, smile), 0, 0, Number(brow !== 0), Number(open > 0)]);

/** What he sits on: its top's middle in the world, its turn about y, and half its width and depth (m). */
export type SatOn = [x: number, y: number, z: number, turn: number, halfWidth: number, halfDepth: number];

export class Worn {
  /** the seat what hangs on him lies over, while whoever sits him down says so (else his own desk's chair) */
  satOn: SatOn | null = null;
  /** his head, once it's on him */
  real: RealHead | null = null;
  /** what he says now */
  private speech: SpeechPose = rest;
  /** how he looks for what he says (null: for nothing he said), and what he's at says when he's silent */
  mood: Mood | null = null;
  restsAs: Mood = 'calm';
  /** a scene that stages his face: how it has him look, over both */
  private staged: { mood: Mood } | null = null;
  /** his face as drawn this frame */
  readonly face = plainFace();
  /** how his face goes from one look to the next, once Bulwark's module is here, and what it was last asked for */
  private acting: ActingFace | null = null;
  private asked: { mood: Mood; share: number } | null = null;
  private closeUp = false;
  private readonly chance = mulberry(1711);
  /** what crosses his face as he's silent, and how long till that changes (s) */
  private passing: Mood = 'calm';
  private toChange = 3;
  private readonly at = new Vec3();

  /** (what moves his lips is asked for as he's built, behind his door: asked for by his first word, that word was said
   *  with his mouth still) */
  constructor(private readonly him: OnHim) {
    // (a man with no head yet is never seen)
    him.root.visible = false;
    loadPeople().catch(() => {});
  }

  /** whether he wears the harness's body: what he was built with needn't follow him then */
  get dressed(): boolean { return !!this.real?.body; }

  /** `grown` put on him once it's ready to be drawn, or his head's one fineness more; `closeUp`: he's pictured, his
   *  finest drawn and his eyes open. */
  async wear(grown: GrownHead, closeUp = false): Promise<void> {
    if (this.real) {
      this.closeUp ||= closeUp;
      if (!this.real.has(grown.fineness)) await this.real.add(grown);
      return;
    }
    const [{ realHead }] = await Promise.all([import('./realHead'), this.act()]);
    const head = realHead(grown, this.him, this.face);
    await head.add(grown);
    this.putOn(head, closeUp);
  }

  /** Bulwark's face for him, made as he's given his head. */
  private async act(): Promise<void> {
    const { ActingFace } = await loadPeople(), { who } = this.him;
    this.acting ??= new ActingFace(1711 + who.length, OWN[who].quick);
  }

  /** What he says now. */
  say(speech: SpeechPose): void {
    if (this.staged) return;
    this.speech = speech;
    if (this.closeUp) this.express(0);
  }

  /** His face staged by a scene. */
  scene(): Staged {
    const staged: { mood: Mood } = this.staged = { mood: 'calm' };
    return {
      pose: (speech, mood) => {
        this.speech = speech;
        staged.mood = mood;
      },
      stop: () => {
        if (this.staged === staged) this.staged = null;
        this.speech = rest;
      },
    };
  }

  /** A frame of him, once he's posed. */
  frame(dt: number): void {
    if (!this.real) return;
    this.express(dt);
    this.real.body?.frame(dt, this.satOn);
    this.real.seenFrom(this.closeUp ? 0 : this.fromCamera());
  }

  /** How he's to look now: as he's pictured, as a scene or what he says has him, or as what he's at does, with now and
   *  then a passing one. */
  private asks(dt: number): { mood: Mood; share: number } {
    if ((this.toChange -= dt) < 0) {
      const { moods, stays, between } = PASSING, plain = this.passing !== 'calm';
      this.passing = plain ? 'calm' : moods[Math.floor(this.chance() * moods.length)];
      this.toChange = (plain ? between : stays) * (0.7 + 0.6 * this.chance());
    }
    const asked = this.closeUp ? 'warm' : this.staged?.mood ?? this.mood;
    if (asked) return { mood: asked, share: 1 };
    return this.passing === 'calm' ? { mood: this.restsAs, share: 1 } : { mood: this.passing, share: PASSING.share };
  }

  /** His face `dt` seconds on. */
  private express(dt: number): void {
    const { acting, face, speech } = this;
    if (!acting) return;
    const { mood, share } = this.asks(dt);
    if (mood !== this.asked?.mood || share !== this.asked.share) {
      this.asked = { mood, share };
      const look: Look = MOODS[mood];
      acting.look(new Float32Array(movesOf(look).map((much) => much * share)), (look.open ?? 0) * share, (look.lids ?? 0) * share);
    }
    if (this.closeUp) acting.settle();
    acting.speak(speech.mouth ?? mouthOf(speech), ACCENT * (speech.accent ?? speech.brow));
    const now = acting.frame(dt);
    face.moves.set(now.subarray(0, 9));
    face.moves[4] = Math.min(1.5, face.moves[4] + OWN[this.him.who].brows * Math.max(0, 1 - face.moves[5]));
    face.open = now[9];
    face.blink = this.lids(this.closeUp ? 0 : now[11], now[10]);
  }

  /** How far down his lids are, `blink` of the way shut from where they are as he looks where he does and as he feels
   *  (`asked`). */
  private lids(blink: number, asked: number): number {
    const { rest, lowered } = OWN[this.him.who];
    const follow = this.closeUp ? 0 : this.staged ? IN_A_SCENE * lowered : lowered;
    const down = follow * clamp(this.him.spot.eyes[0].rotation.x / LOOKED_DOWN, 0, 1);
    const open = Math.min(0.8, rest + down * (1 - rest) + asked);
    return open + blink * (1 - open);
  }

  private fromCamera(): number {
    return this.him.head.getWorldPosition(this.at).distanceTo(G.camera.position);
  }

  private putOn(head: RealHead, closeUp: boolean): void {
    this.real = head;
    this.closeUp = closeUp;
    const { said, room } = MET[this.him.who];
    if (!closeUp) markRoom(room, `${said}'s head on`);
    if (!head.body) this.him.head.add(head.root);
    head.putOn();
    this.him.root.visible = true;
    this.express(0);
  }
}
