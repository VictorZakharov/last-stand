// A hero's own face, grown as the village folk's are (grow.worker.ts), on the body the game builds him, whichever of his
// looks he wears (heroLook.ts draws it). It's the only head he has: he isn't shown without one, and in another look he
// keeps the head he had till that one's can be drawn.
import { Vec3, type Mesh, type Node } from '../../../engine/api/index.ts';
import type { SpeechPose } from '../../../audio/hollis/poses';
import { loadPeople } from '../../../engine/people';
import type { ActingFace } from '../../../engine/pkg-people/people';
import { G } from '../../../state';
import type { Model } from '../../../types';
import { armsLayerOf, isViewModelActive, onViewLayers } from '../../viewModel';
import { headOn, type HeadPlace } from '../head';
import { finenesses, GROWING, HELD_MOST } from './growing';
import { HeroLookDrawn } from './heroLook';
import type { HeroWho } from './who';
import { mouthOf, plainFace, type Expression } from './worn';

export { HEADS_COMING } from './heroLook';
const heads = new WeakMap<Model, HeroHead>();
/** The grown head on `model`, for whatever has him speak or sleep. */
export const grownOn = (model: Model): HeroHead | null => heads.get(model) ?? null;
/** `model` given his grown head, or null for one who has no place for it (none of the heroes). Each piece that casts his
 *  shadow is told to `casts` as it's put on him. */
export function heroHead(model: Model, casts: (piece: Mesh) => void = () => undefined): HeroHead | null {
  const place = model.joints && headOn(model.joints.head);
  return place ? new HeroHead(model, place, casts) : null;
}

export class HeroHead {
  /** his lids held down, whatever his face does (he's asleep) */
  asleep = false;
  /** his face at rest, neither moving nor blinking (a picture of him: the guide's) */
  atRest = false;
  private readonly face = plainFace();
  private acting: ActingFace | null = null;
  /** the look he's seen in, and one on its way that he hasn't come to yet */
  private shown: HeroLookDrawn | null = null;
  private coming: HeroLookDrawn | null = null;
  private wanted: HeroWho | null = null;
  private wantedTold: string | undefined;
  /** done as he's seen in the look last asked for, or it has failed for good */
  private on: Promise<void> = Promise.resolve();
  private hair: readonly [number, number, number] | null = null;
  /** how long he has gone without a head (s) */
  private without = 0;
  private gone = false;
  private readonly at = new Vec3();

  constructor(private readonly model: Model, private readonly place: HeadPlace, private readonly casts: (piece: Mesh) => void) {
    heads.set(model, this);
    onViewLayers(model, () => this.layers());
    this.follow();
    void loadPeople().then(({ ActingFace: Acting }) => { if (!this.gone) this.acting = new Acting(1718, 1); }).catch(() => undefined);
  }

  /** Done as he has the head of the look he's in now, or it has failed for good, or `HELD_MOST` after it's asked for (on
   *  the lab's pages however long it takes, as at a villager's door): it comes as it's ready then. */
  get ready(): Promise<void> {
    this.follow();
    return !GROWING.finest ? this.on : Promise.race([this.on, new Promise<void>((late) => { setTimeout(late, HELD_MOST); })]);
  }

  /** His own body's head, which his grown one hangs on where he's dressed in one, and his eyes there; else null. */
  get onBody(): { head: Node; eyes: readonly Node[] } | null {
    const { shown } = this;
    return shown?.body ? { head: shown.body.head, eyes: this.place.eyes } : null;
  }

  /** Whether the current camera sees the head, separately from its shadow. */
  get visible(): boolean { return !!this.shown?.root.visible; }

  /** Whether he has a head on, or none is to come: none is grown here, or it has failed for good. */
  get here(): boolean { return !!this.shown || !finenesses().length || !!this.coming?.failedForGood; }

  /** Whose head he's seen with, none before the first has come, and what his face does now. */
  get who(): HeroWho | undefined { return this.shown?.who; }
  get stage(): number { return this.coming?.stage ?? 0; }
  /** Keep the picker pending until the swap, even past the loading screen's timeout. */
  get swapped(): Promise<void> { this.follow(); return this.on; }
  get expression(): Readonly<Expression> { return this.face; }

  /** His hair, brows and beard in `rgb` (`HairColour.rgb`), or his own. */
  setHair(rgb: readonly [number, number, number] | null): void {
    this.hair = rgb;
    this.shown?.setHair(rgb);
    this.coming?.setHair(rgb);
  }

  /** What he says now (an emote's voice). */
  say(speech: SpeechPose): void { this.acting?.speak(mouthOf(speech), 0.7 * speech.brow); }

  /** A frame of him, once he's posed. */
  frame(dt: number): void {
    this.follow();
    const away = Math.max(0.3, this.model.joints!.head.getWorldPosition(this.at).distanceTo(G.camera.position));
    this.coming?.frame(dt, away);
    this.shown?.frame(dt, away);
    // (one made ready out of the scene is left whole: what's drawn ahead of him goes by what of him is visible)
    const staged = !!this.model.root.parent?.parent;
    // Keep the water on the person across changes of gear, hair colour and detail level.
    if (staged && !this.atRest) {
      const exposure = this.place.worn === 'covered' ? 0 : this.place.worn === 'hat' ? 0.32 : 1;
      const rain = exposure * (G.arena?.rainAt(this.at.x, this.at.z) ?? 0);
      const wet = this.face.wetHair ?? 0;
      const target = Math.sqrt(rain);
      const rate = target > wet ? 0.22 + 0.53 * rain : 0.055;
      const next = wet + (target - wet) * (1 - Math.exp(-dt * rate));
      this.face.wetHair = next < 0.001 && !rain ? 0 : next;
    }
    this.without = this.here || !staged ? 0 : this.without + dt;
    // (past the longest he's waited for he's there without: a player has to see his hero)
    this.model.root.visible = this.here || !staged || 1000 * this.without > HELD_MOST;
    this.dress(away);
    if (!this.acting || this.atRest) return;
    const now = this.acting.frame(dt);
    this.face.moves.set(now.subarray(0, 9));
    this.face.open = now[9];
    this.face.blink = this.asleep ? 1 : now[10] + now[11] * (1 - now[10]);
  }

  /** Him shown as he is `away` metres off, that fineness asked for if he hasn't it (`lab turnaround --finest`). */
  seenFrom(away: number): void {
    this.shown?.ask(away);
    this.shown?.showAt(away);
  }

  dispose(): void {
    this.gone = true;
    this.shown?.dispose();
    this.coming?.dispose();
    this.shown = this.coming = null;
    this.acting?.free();
    this.acting = null;
    heads.delete(this.model);
    onViewLayers(this.model, undefined);
  }

  /** The look he's to be in now asked for, where it isn't the one asked for last. */
  private follow(): void {
    const { who, told } = this.place;
    if (this.gone || (who === this.wanted && told === this.wantedTold)) return;
    this.wanted = who;
    this.wantedTold = told;
    this.coming?.dispose();
    this.coming = null;
    if (this.shown?.who === who && this.shown.told === told) {
      this.on = Promise.resolve();
      return;
    }
    this.on = new Promise((on) => {
      const next = this.coming = new HeroLookDrawn(who, this.place, this.model.joints!, this.face, () => {
        if (next.ready) this.putOn(next);
        on();
      });
      next.setHair(this.hair);
      next.ask(Infinity);
    });
  }

  /** `next` what he's seen in from now on. */
  private putOn(next: HeroLookDrawn): void {
    if (this.gone || next !== this.coming) return;
    this.shown?.dispose();
    this.shown = next;
    this.coming = null;
    next.shadow.traverse((piece) => { if (piece.castShadow) this.casts(piece as Mesh); });
    this.model.root.visible = true;
    if (next.body) {
      this.place.body!.undress();
      this.place.undressed = true;
      next.body.puts();
    }
    // A live swap can be drawn before the next pose. Choose its hair density from the
    // current camera already, rather than flashing every strand for that first frame.
    this.dress(this.model.root.parent?.parent
      ? Math.max(0.3, this.model.joints!.head.getWorldPosition(this.at).distanceTo(G.camera.position))
      : Infinity);
  }

  /** The head he's seen in as what he wears on it leaves it, `away` metres off. */
  private dress(away: number): void {
    const { shown } = this;
    if (!shown) return;
    this.layers();
    shown.wear(this.place.worn);
    shown.showAt(away);
  }

  private layers(): void {
    const { shown } = this;
    if (!shown) return;
    // (his shadow stays his own through his eyes)
    const throughHisEyes = isViewModelActive(this.model);
    shown.root.visible = !throughHisEyes;
    if (shown.body) {
      const { arms } = shown.body, layer = armsLayerOf(this.model);
      arms.visible = throughHisEyes;
      if (throughHisEyes || G.player?.model === this.model) shown.body.giveArms(throughHisEyes);
      for (const piece of arms.children) piece.layers.set(layer);
    }
  }
}
