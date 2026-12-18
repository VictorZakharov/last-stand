// A hero's model posed from plain numbers (`ApartState`), as `Player.pose` poses the page's: where he stands, his
// root's place and turn, the legs set off, `animate` with the look-at turned onto the target given. The one way both
// the pose worker's mirrors and the page's twin the lab holds them to are posed (`pose.worker.ts`, `poseApart.ts`),
// so the two can only differ by what each thread computes.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { setDrapeAfar } from './armor';
import { LookAt, type LegIK } from './ik';
import { poseParts, type PoseParts } from './poseMirror';
import type { ApartState } from './poseApartKit';
import type { Model } from '../../types';

/** A model posed from plain numbers: under a node placed where his copy stands, its parts, its look-at. */
export class PosedCopy {
  readonly obj = new Node();
  parts: PoseParts;
  private look: LookAt | null = null;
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
    const phase = legs && state.setOff ? legs.setOff(state.anim.phase) : state.anim.phase;
    this.model.animate({ ...state.anim, phase, look: (weight) => this.lookAt(state, weight) });
    this.legs = { cadence: legs?.cadence ?? 1, phaseOff: phase - state.anim.phase };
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
