// The legs' IK plants feet that are seen. Nothing is in view of the server's fight (enemy.ts sets `active` false for
// every foe), so the walk cycle's own legs stand and this one has nothing to place. The build puts it in the place of
// `LegIK` alone (presentation.ts): the gait's pace and the look at a target are the game's own.
import type * as Real from '../../src/entities/models/ik';

type Joints = ConstructorParameters<typeof Real.LegIK>[0];

export class LegIK {
  active = false;
  rooted = false;
  readonly feet: Real.LegIK['feet'] = [];
  readonly walking = false;
  // An inactive LegIK never enters a run. Leaving this undefined makes
  // walkCycle infer a sprint from movement even on an unplanted body.
  readonly running = 0;
  readonly pelvisYaw = 0;

  constructor(joints: Joints) { joints.root.userData.legs = this; }

  intend(): void { /* no foot is on its way anywhere */ }
  bodyPhase(phase: number): number { return phase; }
  setOff(phase: number): number { return phase; }
  stance(): void { /* the pose's own feet stand */ }
  captureArms(): void { /* the body isn't leant after the pose */ }
  holdArms(): void { /* so the hands need no turning back */ }
  reset(): void { /* nothing is kept */ }
  update(): void {
    if (this.active) throw new Error('Patch has no leg IK for a body in view');
  }
  thighForward(): number { return 0; }
}
