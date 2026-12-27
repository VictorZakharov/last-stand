// A hero's model posed from plain numbers (`ApartState`), as `Player.pose` poses the page's: where he stands, his
// root's place and turn, the legs set off, `animate` with the look-at turned onto the target given. The one way both
// the pose worker's mirrors and the page's twin the lab holds them to are posed (`pose.worker.ts`, `poseApart.ts`),
// so the two can only differ by what each thread computes.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { setDrapeAfar } from './armor';
import { sentChairHands } from '../chair';
import { SitMotion, type SitPlace } from '../sitMotion';
import { LookAt, type LegIK } from './ik';
import { poseParts, type PoseParts } from './poseMirror';
import type { ApartState } from './poseApartKit';
import type { AnimState, Model } from '../../types';

/** A model posed from plain numbers: under a node placed where his copy stands, its parts, its look-at. */
export class PosedCopy {
  readonly obj = new Node();
  parts: PoseParts;
  private look: LookAt | null = null;
  /** his arms' ease out of the pose he was in, and how long it had last (s) */
  private readonly sits = new SitMotion();
  private eased?: number;
  /** his legs as his last pose left them: their pace (`LegIK.cadence`) and the phase's move by their setting off */
  legs = { cadence: 1, phaseOff: 0 };

  constructor(readonly model: Model, private readonly classId: string) {
    this.obj.add(model.root);
    this.parts = poseParts(model.root);
  }

  /** His gear changed: the parts listed again, as the gear may add or take away nodes. */
  setGear(gear: Parameters<NonNullable<Model['setGear']>>[0]): void {
    this.model.setGear?.(gear);
    this.parts = poseParts(this.model.root);
  }

  /** His pose for `state`. */
  pose(state: ApartState): void {
    const root = this.model.root;
    this.obj.position.set(state.at[0], state.at[1], state.at[2]);
    root.rotation.set(state.turn[0], state.turn[1], state.turn[2]);
    root.rotation.order = state.order;
    root.position.set(state.place[0], state.place[1], state.place[2]);
    root.scale.setScalar(state.size);
    setDrapeAfar(state.far);
    const legs = this.model.joints?.root.userData.legs as LegIK | undefined;
    if (state.resumes) legs?.resume(state.anim.phase);
    const phase = legs && state.setOff ? legs.setOff(state.anim.phase) : state.anim.phase;
    const { chair } = state;
    const { hands } = this.model;
    // (going round a chess chair he's at no speed, as his own game tells his legs: not told, they walked by a cycle that
    // stood still, and a foot in mid-swing hung 25 cm up and trailed through the seat)
    if (chair) legs?.intend(_still);
    const over = chair && hands ? (): void => sentChairHands(chair, hands) : undefined;
    const puts = this.easing(state);
    this.model.animate({ ...state.anim, phase, look: (weight) => this.lookAt(state, weight), puts, over });
    this.legs = { cadence: legs?.cadence ?? 1, phaseOff: phase - state.anim.phase };
  }

  /** His arms eased out of his last pose here, as the page would ease them out of the one it showed. */
  private easing({ eases, anim }: ApartState): AnimState['puts'] {
    const { joints, hands } = this.model;
    const begins = eases !== undefined && (this.eased === undefined || eases < this.eased);
    this.eased = eases;
    this.sits.restore();
    if (eases === undefined || !joints || !hands) return undefined;
    if (begins) this.sits.easeFrom(joints, hands);
    return this.sits.poses(joints, hands, 0, NOWHERE, anim.dt);
  }

  /** The look-at's turn of his head onto `state.look`'s target, as `Player.lookAtFoe` turns the page's. */
  private lookAt(state: ApartState, weight = 1): void {
    const joints = this.model.joints;
    const look = state.look;
    if (!joints || !look) return;
    this.look ??= new LookAt(joints, this.classId);
    if (look.reset) {
      this.look.reset();
      return;
    }
    _from.set(look.from[0], look.from[1], look.from[2]);
    const at = look.at ? _at.set(look.at[0], look.at[1], look.at[2]) : null;
    this.look.update(look.dt, _from, look.facing, at, weight, look.idle);
  }

  dispose(): void {
    this.obj.remove(this.model.root);
    this.model.dispose();
  }
}

const _from = new Vec3();
const _at = new Vec3();
const _still = new Vec3();
/** an ease with no motion reads no seat */
const NOWHERE: SitPlace = { floor: 0, ahead: 0, feet: 0, top: 0, behind: 0 };
