// `lab villageabove`: the village seen from fixed cameras, the same whatever stands there, so two layouts (or main and
// a branch) are pictured side by side.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { closeHeroSelect, heroSelectOpen } from '../../../src/ui/heroSelect';
import { toLobby } from './hallMoves';
import { tileOf } from './hallGlow';
import { countedFrame, viewBy } from './villageHallCull';

export interface VillageAboveOptions {
  /** the hero who's there (`--class`, his gear) */
  fixture: Fixture;
  /** only the views with one of these in their name; all of them when empty */
  only: string[];
  hour: number;
}

/** A camera: its name, where it stands and what it looks at. */
interface View { name: string; eye: Vec3; at: Vec3 }

/** the whole village from high over its south, each corner of its square from over it, and its greens as a hero sees them */
const VIEWS: readonly View[] = [
  { name: 'above', eye: new Vec3(0, 88, 34), at: new Vec3(0, 0, -1) },
  { name: 'corner south-west', eye: new Vec3(0, 15, -2), at: new Vec3(-13, 0, 18) },
  { name: 'corner west', eye: new Vec3(-4, 15, 12), at: new Vec3(-23, 0, -1) },
  { name: 'corner east', eye: new Vec3(12, 15, -20), at: new Vec3(22, 0, 3) },
  { name: 'corner south', eye: new Vec3(2, 15, 14), at: new Vec3(10, 0, 31) },
  { name: 'green south', eye: new Vec3(3, 4.5, 23), at: new Vec3(-4, 0.5, 30) },
  { name: 'green garden', eye: new Vec3(18.6, 4, 20.5), at: new Vec3(24, 0.6, 27) },
  { name: 'square south-west', eye: new Vec3(1, 2.4, 1), at: new Vec3(-10, 1.6, 16) },
  { name: 'library court', eye: new Vec3(-4.4, 2.6, 10.6), at: new Vec3(-13, 1.5, 22) },
  { name: 'library wardens', eye: new Vec3(-7.6, 1.9, 14), at: new Vec3(-10.6, 1.4, 17) },
  { name: 'well', eye: new Vec3(9.6, 2.4, -9.2), at: new Vec3(13.6, 1.2, -13.4) },
];
/** the frames the hero selection screen is given to close */
const HALL_CLOSES = 600;
/** what's built behind the lobby (the animals, the copies drawn from afar) is given this many rounds of `ROUND`
 *  frames, each with the browser's own time after it (ms) */
const ROUNDS = 90;
const ROUND = 20;
const OWN_TIME = 60;

/** The village pictured from each of `VIEWS`. */
export async function villageFromAbove(lab: Lab, options: VillageAboveOptions): Promise<Report> {
  await lab.setup(options.fixture);
  if (G.mode !== 'menu') await toLobby(lab);
  if (heroSelectOpen()) {
    closeHeroSelect();
    await lab.until(() => !heroSelectOpen(), HALL_CLOSES, 'villageabove: the hero selection screen to close');
  }
  await viewBy(lab, 'third');
  G.player.place(new Vec3(0, 0, 6), 0);
  for (let round = 0; round < ROUNDS; round++) {
    await lab.step(ROUND);
    await new Promise((done) => setTimeout(done, OWN_TIME));
  }
  holdHour(options.hour);
  await lab.step(ROUND);
  const lines: string[] = [];
  const moments: Pictured[] = [];
  const views = VIEWS.filter(({ name }) => !options.only.length || options.only.some((part) => name.includes(part)));
  for (const { name, eye, at } of views) {
    const { canvas, draws, triangles } = seenFrom(lab, eye, at);
    moments.push({ label: name, tiles: [tileOf(name, canvas)], notes: [] });
    lines.push(`${name}: ${draws} draws, ${triangles} triangles`);
  }
  if (!views.length) throw new Error(`villageabove: no view is named ${options.only.join(' or ')}`);
  holdHour(null);
  return { text: lines.join('\n'), problems: [], moments };
}

/** A frame drawn from `eye` looking at `at`: the second, once what's in view is known. */
function seenFrom(lab: Lab, eye: Vec3, at: Vec3): ReturnType<typeof countedFrame> {
  const draw = (): ReturnType<typeof countedFrame> => {
    G.camera.position.copy(eye);
    G.camera.lookAt(at);
    G.camera.updateMatrixWorld(true);
    return countedFrame(lab);
  };
  draw();
  return draw();
}
