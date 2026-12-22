// A skeleton's face from a table (the Ossuary Twins'): a skull of swells and ridges, its sockets with a small light
// deep in each, a nose drawn on it, a crack down its crown, two rows of teeth and a jaw on its hinge. Two skulls of one
// table each keep their own look: a broad low one with heavy cheeks, a long narrow one with a sad brow. All in the
// face's own space (m, a man's: its mouth at 0, its eyes about 0.075 up), drawn `size` times as large.
import { floats, mergeGeometries, type Geometry, type Node, type Vec3Tuple } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import type { Joints } from '../rig';
import { ellipsoid } from '../sdf';
import { BodyForm, type Brush, type Tone } from './bodyForm';
import { frontOf, patch, thread, type OnFace, type Spot } from './drawn';
import { litAt } from './eyes';
import { smoothed, strand } from './strand';
import { rowPlaces, teeth } from './teeth';

/** A swell: its middle, its half sizes, how softly it joins the rest. */
export type Swell = [Vec3Tuple, Vec3Tuple, number];
/** A ridge: the line it follows, its thickness along it, how softly it joins. */
export type Ridge = [Vec3Tuple[], number[], number];
/** A round hole for a light: its middle, how far it's turned out and tilted (rad), its half sizes, its light's radius
 *  and how far that stands ahead of the middle. */
export interface Orbit { at: Vec3Tuple; turned: number; tilt?: number; half: Vec3Tuple; light: number; ahead: number }

export interface BoneFace {
  size: number;
  /** its jaw's hinge */
  hinge: Vec3Tuple;
  /** the skull's middle, and its left side (mirrored for the right) */
  swells: Swell[];
  ridges: Ridge[];
  sideSwells: Swell[];
  sideRidges: Ridge[];
  /** what's hollowed out of its left side: a temple, a cheek */
  hollows: Swell[];
  orbit: Orbit;
  /** a third socket in its brow */
  third?: Orbit;
  /** half its nose, from the top round: each half a patch round its middle */
  nose: { edge: Spot[]; middle: Spot };
  cracks: { line: Spot[]; r: number }[];
  /** the gums' lines, from the middle back to the left, and the teeth in each */
  upper: Vec3Tuple[];
  lower: Vec3Tuple[];
  teeth: {
    count: number; upper: Vec3Tuple; lower: Vec3Tuple; back: number; uneven: number;
    missing?: number[]; missingLower?: number[];
  };
  /** the jaw's own swells and ridges on the left, and its middle's */
  chin: Swell[];
  jawSwells: Swell[];
  jawRidges: Ridge[];
  tones: { bone: Tone; tooth: Tone; socket: Tone; dark: Tone; crack: Tone; hot: Tone; light: Tone };
}

/** A light deep in a socket, `r` m across its half, looking along +z: hot in its middle, dying out at its edge, in a
 *  material whose glow is read off the ramp (form/eyes.ts). */
export function emberBall(r: number, hot: Tone, light: Tone, sides = 8): Geometry {
  const ball = shapes.sphere(r, sides, Math.max(4, sides - 2));
  const { normal, uv } = ball.attributes;
  const colours: number[] = [];
  for (let i = 0; i < normal.count; i++) {
    const facing = Math.max(0, normal.getZ(i)) ** 1.6;
    colours.push(...light.map((share, axis) => share + (hot[axis] - share) * facing));
    uv.setXY(i, 0, litAt(0.12 + 0.88 * facing));
  }
  ball.setAttribute('color', floats(colours, 3));
  return ball;
}

const swell = (b: Brush, [at, half, blend]: Swell): void => { b.hide(ellipsoid(...at, ...half), blend); };
const ridge = (b: Brush, [line, r, blend]: Ridge): void => {
  b.hide(strand(smoothed(line, 3), spread(r, (line.length - 1) * 3 + 1)), blend);
};
/** the radii `r` along a line, at `count` places */
const spread = (r: number[], count: number): number[] => Array.from({ length: count }, (_, i) => {
  const at = (i / (count - 1)) * (r.length - 1);
  const k = Math.min(r.length - 2, Math.floor(at));
  return r[k] + (r[k + 1] - r[k]) * (at - k);
});

/** A skull and its jaw by their table: `skull` and `jaw` their joints, `form`'s look given by `aged`. */
export class BoneHead {
  /** where the face's own space stands on the skull's joint: its hinge on the jaw's */
  readonly at: Vec3Tuple;

  constructor(private readonly face: BoneFace, private readonly rig: { root: Node; skull: Node; jaw: Node },
    private readonly aged: (form: BodyForm) => void) {
    const { hinge, size } = face;
    this.at = rig.jaw.position.toArray().map((value, i) => value - hinge[i] * size) as Vec3Tuple;
  }

  private bare(form: BodyForm): void {
    const { skull } = this.rig;
    const { size, tones, swells, ridges, sideSwells, sideRidges, hollows, upper } = this.face;
    const middle = form.on(skull, tones.bone).placed(this.at, [0, 0, 0], size);
    for (const one of swells) swell(middle, one);
    for (const one of ridges) ridge(middle, one);
    form.pair(skull, skull, (own) => {
      const b = own.placed(this.at, [0, 0, 0], size);
      for (const one of sideSwells) swell(b, one);
      for (const one of sideRidges) ridge(b, one);
      // the teeth's roots, showing through the bone over them
      for (const { at } of rowPlaces(upper, this.face.teeth.count)) {
        b.hide(strand([[at.x, at.y + 0.002, at.z], [at.x * 0.92, at.y + 0.014, at.z - 0.005]], [0.0052, 0.003]), 0.004);
      }
      for (const [hollow, half, blend] of hollows) b.cut(ellipsoid(...hollow, ...half), blend);
    }, tones.bone);
  }

  skullForm(): BodyForm {
    const { root, skull } = this.rig;
    const { size, tones, orbit, third } = this.face;
    const form = new BodyForm(root, [skull]);
    this.aged(form);
    this.bare(form);
    const bore = (own: Brush, { at, turned, tilt = 0, half }: Orbit): void => {
      const b = own.placed(at, [0, turned, tilt]);
      b.cut(ellipsoid(0, 0, half[2] * 0.42, ...half), 0.0035);
      b.stain(ellipsoid(0, 0, half[2] * 0.12, half[0] * 1.05, half[1] * 1.05, half[2] * 0.94), tones.socket, 0.0032);
    };
    form.pair(skull, skull, (own) => bore(own.placed(this.at, [0, 0, 0], size), orbit), tones.bone);
    const face = form.on(skull, tones.bone).placed(this.at, [0, 0, 0], size);
    if (third) bore(face, third);
    // (the dark of its mouth behind the teeth)
    face.in(tones.dark).hide(ellipsoid(0, 0.004, 0.004, 0.036, 0.029, 0.013), 0.002);
    face.stain(ellipsoid(0, 0.002, 0.03, 0.05, 0.012, 0.05), tones.socket, 0.008);
    return form;
  }

  jawForm(): BodyForm {
    const { root, jaw } = this.rig;
    const { size, hinge, tones, chin, jawSwells, jawRidges, lower } = this.face;
    const form = new BodyForm(root, [jaw]);
    this.aged(form);
    const at = hinge.map((value) => -value * size) as Vec3Tuple;
    const middle = form.on(jaw, tones.bone).placed(at, [0, 0, 0], size);
    for (const one of chin) swell(middle, one);
    form.pair(jaw, jaw, (own) => {
      const b = own.placed(at, [0, 0, 0], size);
      for (const one of jawRidges) ridge(b, one);
      for (const one of jawSwells) swell(b, one);
      for (const { at: root } of rowPlaces(lower, this.face.teeth.count)) {
        b.hide(strand(
          [[root.x, root.y - 0.001, root.z], [root.x * 0.94, root.y - 0.014, root.z - 0.005]], [0.005, 0.003]
        ), 0.004);
      }
    }, tones.bone);
    return form;
  }

  upperTeeth(): Geometry {
    const { size, upper, tones, teeth: { count, upper: block, back, uneven, missing } } = this.face;
    return teeth({ along: upper, count, size: block, back, up: -1, uneven, missing, seed: 5 }, tones.tooth)
      .scale(size, size, size).translate(...this.at);
  }

  lowerTeeth(): Geometry {
    const { size, hinge, lower, tones, teeth: { count, lower: block, back, uneven, missingLower } } = this.face;
    return teeth(
      { along: lower, count, size: block, back, up: 1, uneven, missing: missingLower, seed: 12 }, tones.tooth
    )
      .translate(-hinge[0], -hinge[1], -hinge[2]).scale(size, size, size);
  }

  /** Its nose and its cracks, drawn on the bone. */
  marks(): Geometry {
    const { root, skull } = this.rig;
    const { size, nose, cracks, tones } = this.face;
    const form = new BodyForm(root, [skull]);
    this.aged(form);
    this.bare(form);
    const onFace: OnFace = frontOf(form, { root, head: skull } as unknown as Joints, skull, 0.3);
    const own = (spots: Spot[], side = 1): Spot[] => spots.map(
      ([x, y]) => [this.at[0] + x * size * side, this.at[1] + y * size]
    );
    const halves = [1, -1].map((side) => {
      const edge = own(nose.edge, side);
      return patch(onFace, side > 0 ? edge : edge.reverse(), own([nose.middle], side)[0], tones.dark);
    });
    const lines = cracks.map(({ line, r }) => thread(onFace, own(line), r * size, (t) => 1 - 0.6 * t, tones.crack));
    return mergeGeometries([...halves, ...lines].map((piece) => (piece.index ? piece.toNonIndexed() : piece)))!;
  }

  /** The left eye's light, small and deep in its socket (its twin mirrored); `which` the third's. */
  eyeLight(which: 'pair' | 'third' = 'pair'): Geometry {
    const { size, tones, orbit, third } = this.face;
    const { at: [x, y, z], turned, light, ahead } = which === 'pair' ? orbit : third!;
    return emberBall(light, tones.hot, tones.light)
      .rotateY(turned * 0.5).translate(x + Math.sin(turned) * ahead, y, z + Math.cos(turned) * ahead)
      .scale(size, size, size).translate(...this.at);
  }
}
