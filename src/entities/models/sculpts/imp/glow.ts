// The Voidling's markings, the void's light in them: thin curling lines down its thighs, arms and temples.
import type { CanvasTexture } from '../../../../engine/api/index.ts';
import { DOWN, movedOut, veinPicture, veinPlaceOf, type Vein, type VeinChart } from '../../form/veins';

const CHART: VeinChart = { size: [384, 512], covers: [0.86, 1.15], lean: 0.6, round: 0.05 };
export const veinPlace = veinPlaceOf(CHART);
/** The same for an arm meshed on its own. */
export const armVeinPlace = movedOut(veinPlace, CHART, 0.13);
const ON_ARM = [veinPlace, armVeinPlace];

/** each on its left and, a little otherwise, its right */
const VEINS: Vein[] = [1, -1].flatMap((side): Vein[] => {
  const down = DOWN - side * 0.12;
  return [
    { from: [side * 0.12, 0.49, 0.04], heading: down, width: 1.3, long: 0.2, forks: 2 },
    { from: [side * 0.09, 0.44, 0.04], heading: DOWN, width: 0.9, long: 0.14, forks: 1 },
    { from: [side * 0.115, 0.24, 0.02], heading: down, width: 0.9, long: 0.13, forks: 1 },
    { from: [side * 0.165, 0.83, 0.02], heading: DOWN, width: 1.1, long: 0.18, forks: 2, at: ON_ARM },
    { from: [side * 0.16, 0.63, 0.01], heading: DOWN, width: 1.1, long: 0.17, forks: 2, at: ON_ARM },
  ];
});

let picture: CanvasTexture | null = null;

/** The veins' picture, made once. */
export const impVeins = (): CanvasTexture => (picture ??= veinPicture(CHART, VEINS, 23));
