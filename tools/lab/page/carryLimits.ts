// Single Sword draw. Angles in degrees, distances in millimetres.
// A gripped hand should stay comfortably inside the rig's full flexion.
export interface ArmPose {
  flex: number;
  radial: number;
  twist: number;
  elbow: number;
  shoulder: number;
  grip: number;
  bend: number;
}

export function defects(p: ArmPose, closed: boolean) {
  const r: string[] = [];
  if (!Object.values(p).every(Number.isFinite)) r.push('invalid');
  // Bulwark writes rotations back as floats. Allow for rounding at a stop.
  if (p.flex < -45.01 || p.flex > 30.01 || p.radial < -30.01 || p.radial > 20.01 || p.bend > 46) r.push('wrist');
  if (Math.abs(p.twist) > 91) r.push('forearm');
  if (p.shoulder > 2 || p.elbow > 150 || p.elbow < -1) r.push('arm');
  if (closed && p.grip > 10) r.push('grip');
  return r;
}
