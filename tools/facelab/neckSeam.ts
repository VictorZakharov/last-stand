// Face harness: the seam where the head's own skin takes over from the neck's (neck.ts), read up a hero's neck from
// its slices (neckSlices.ts): at each angle its height, the step between the two skins there, the turn between their
// normals, the change of colour between their base colours (CIE76), and the face's relief and roughness just above
// it.
import { Maths, Mesh } from '../../src/engine/api/index.ts';
import { HEAD_MM } from '../../src/entities/models/head';
import { percentile, spread, toNearest } from './figures';
import { materialOf } from './meshes';
import { RAYS, type Skin, type Slice } from './neckSlices';
import { type Colour, difference, facePaint, faceRelief, plainColour, type Relief, toLab } from './skinColour';

/** The seam's figures. */
export interface NeckSeam {
  /** its height above the collar (mm: 10th, 50th, 90th percentiles round the neck) */
  y: number[];
  /** the step there over the slices' usual change (mm), the turn between the two skins' normals (degrees) and their
   *  colours' difference */
  step: number;
  turn: number;
  dE: number;
  /** the two skins' colours (CIE Lab) */
  face: number[];
  neck: number[];
  /** round the neck from the front, his left first: height, step, colour difference, the two lightnesses, turn */
  sectors: string;
  /** the face's relief just above it as its normal map draws it (degrees), and its roughness over the neck's */
  relief: number;
  rough: number;
  /** the share of the angles where the skins change more than once on the way up: one showing through the other */
  multi: number;
}

/** The seam at one angle. */
interface Crossing {
  ray: number;
  /** above the collar (mm) */
  height: number;
  /** how far out the face's skin stands from the neck's (mm; under it, negative) */
  step: number;
  /** between their normals (degrees) */
  turn: number;
  /** the two skins' colours (CIE Lab) and their difference, where the face's paint can be read */
  colours: { face: Colour; neck: Colour; difference: number } | null;
}

/** how far above the seam the face's relief is read (mm) */
const RELIEF_ABOVE = 15;
const SECTORS = ['front', 'f-left', 'left', 'b-left', 'back', 'b-right', 'right', 'f-right'];

/** Which eighth of the way round a ray comes from, the front's first. */
export const sectorOf = (ray: number): number => Math.round(ray / RAYS * SECTORS.length) % SECTORS.length;

/** The slices the seam is looked for in: from `from` up, and the last of them under the head's joint. */
export interface SeamRange {
  slices: Slice[];
  from: number;
  headJoint: number;
  /** a height in the neck's own metres as mm above the collar */
  aboveCollar: (height: number) => number;
}

/** How many times the skin changes between the neck's and the face's on the way up at `ray`. */
function changesAt(ray: number, { slices, from, headJoint }: SeamRange): number {
  let changes = 0;
  for (let k = Math.max(1, from) + 1; k < slices.length && slices[k].height < headJoint; k++) {
    const kinds = [slices[k - 1].skins[ray]?.kind, slices[k].skins[ray]?.kind];
    if (kinds.includes('neck') && kinds.includes('face')) changes++;
  }
  return changes;
}

/** Reads the seam of a hero whose head's skin is `face`. */
class SeamReader {
  readonly crossings: Crossing[] = [];
  /** the change from a slice to the next where the skin stays the same (mm) */
  readonly usualSteps: number[] = [];
  /** the face's relief above the seam, its roughness over the neck's under it */
  readonly reliefs: Relief[] = [];
  private readonly paintAt: (hit: Skin['hit']) => Colour | null;
  private readonly reliefAt: (hit: Skin['hit']) => Relief | null;

  constructor(face: Mesh, private readonly range: SeamRange) {
    this.paintAt = facePaint(face);
    this.reliefAt = faceRelief(face);
  }

  /** the first change from the neck's skin to the face's on the way up at `ray`, and the usual steps under it */
  read(ray: number): void {
    const { slices, from } = this.range;
    for (let k = Math.max(1, from); k < slices.length; k++) {
      const under = slices[k - 1].skins[ray];
      const over = slices[k].skins[ray];
      if (!under || !over) continue;
      const step = (over.out - under.out) / HEAD_MM;
      if (under.kind === 'neck' && over.kind === 'face') {
        this.crossings.push(this.crossing(ray, slices[k].height, under, over, step));
        this.readRelief(ray, k, under);
        return;
      }
      if (under.kind === over.kind) this.usualSteps.push(Math.abs(step));
    }
  }

  private crossing(ray: number, height: number, neck: Skin, face: Skin, step: number): Crossing {
    const paint = this.paintAt(face.hit);
    const turn = Maths.radToDeg(neck.normal.angleTo(face.normal));
    const crossing: Crossing = { ray, height: this.range.aboveCollar(height), step, turn, colours: null };
    if (!paint) return crossing;
    const colours = { face: toLab(paint), neck: toLab(plainColour(neck.hit)) };
    crossing.colours = { ...colours, difference: difference(colours.face, colours.neck) };
    return crossing;
  }

  /** the face's relief from slice `first` up, against the neck's skin under it */
  private readRelief(ray: number, first: number, neck: Skin): void {
    const { slices } = this.range;
    const smooth = materialOf(neck.hit.object as Mesh).roughness;
    for (const slice of slices.slice(first)) {
      if ((slice.height - slices[first].height) / HEAD_MM > RELIEF_ABOVE) return;
      const skin = slice.skins[ray];
      const relief = skin?.kind === 'face' ? this.reliefAt(skin.hit) : null;
      if (relief) this.reliefs.push({ tilt: relief.tilt, roughness: relief.roughness - smooth });
    }
  }
}

/** One sector's medians in words: height, step, colour difference, the face's and the neck's lightness, turn. */
function sectorWords(name: string, crossings: Crossing[]): string {
  const coloured = crossings.filter((crossing) => crossing.colours);
  if (!coloured.length) return `${name} -`;
  const readings: ((crossing: Crossing) => number)[] = [
    ({ height }) => height,
    ({ step }) => step,
    ({ colours }) => colours!.difference,
    ({ colours }) => colours!.face[0],
    ({ colours }) => colours!.neck[0],
    ({ turn }) => turn,
  ];
  return `${name} ${readings.map((read) => Math.round(percentile(coloured.map(read), 0.5))).join('/')}`;
}

/** The seam between the neck's skin and the head's (`face`), read over `range`. */
export function readSeam(face: Mesh, range: SeamRange): NeckSeam {
  const reader = new SeamReader(face, range);
  let changing = 0;
  for (let ray = 0; ray < RAYS; ray++) {
    if (changesAt(ray, range) > 1) changing++;
    reader.read(ray);
  }
  const { crossings, usualSteps, reliefs } = reader;
  const colours = crossings.flatMap((crossing) => crossing.colours ?? []);
  const tenthOfMedian = (values: number[]): number => toNearest(percentile(values, 0.5), 10);
  const labOf = (skin: 'face' | 'neck'): number[] =>
    [0, 1, 2].map((part) => tenthOfMedian(colours.map((pair) => pair[skin][part])));
  const steps = crossings.map(({ step }) => Math.abs(step));
  return {
    y: spread(crossings.map(({ height }) => height)),
    step: toNearest(percentile(steps, 0.5) - percentile(usualSteps, 0.5), 10),
    turn: tenthOfMedian(crossings.map(({ turn }) => turn)),
    dE: tenthOfMedian(colours.map((pair) => pair.difference)),
    face: labOf('face'),
    neck: labOf('neck'),
    relief: tenthOfMedian(reliefs.map(({ tilt }) => tilt)),
    rough: toNearest(percentile(reliefs.map(({ roughness }) => roughness), 0.5), 100),
    multi: toNearest(changing / RAYS, 100),
    sectors: SECTORS.map((name, sector) =>
      sectorWords(name, crossings.filter(({ ray }) => sectorOf(ray) === sector))).join('  '),
  };
}
