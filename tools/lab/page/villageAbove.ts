// `lab villageabove`: the village seen from fixed cameras, the same whatever stands there, so two layouts (or main and
// a branch) are pictured side by side.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { closeHeroSelect, heroSelectOpen } from '../../../src/ui/heroSelect';
import { toLobby } from './hallMoves';
import { canvasOf, readOpaque } from './pixels';
import { tileOf } from './hallGlow';
import { countedFrame, viewBy } from './villageHallCull';

/** Select the village views and the time of day for the overhead survey. */
export interface VillageAboveOptions {
  /** the hero who's there (`--class`, his gear) */
  fixture: Fixture;
  /** only the views with one of these in their name; all of them when empty */
  only: string[];
  hour: number;
  /** film the views in place of picturing them */
  film: boolean;
}

/** a film's length (s), a picture every other frame of the lab's 60 a second */
const FILM_SECONDS = 6;

/** A camera: its name, where it stands and what it looks at. */
interface View { name: string; eye: Vec3; at: Vec3 }

/** the whole village from high over its south, each corner
 * of its square from over it, and its greens as a hero sees them */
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
  { name: 'library owls', eye: new Vec3(-7.6, 2.2, 14), at: new Vec3(-10.6, 1.9, 17) },
  { name: 'land', eye: new Vec3(-56, 36, 34), at: new Vec3(-24, 0, 4) },
  { name: 'hill', eye: new Vec3(-2.5, 3, 5.5), at: new Vec3(-13.6, 2.4, 23) },
  { name: 'stone bridge', eye: new Vec3(-22.4, 2.4, 20.4), at: new Vec3(-28.6, 0.5, 13.6) },
  { name: 'river', eye: new Vec3(-33.4, 1.9, -11), at: new Vec3(-35, 0.2, 4) },
  { name: 'river bank', eye: new Vec3(-31.6, 1.7, -4), at: new Vec3(-35.6, -0.4, -1) },
  { name: 'footbridge', eye: new Vec3(-29.6, 2.6, -9.6), at: new Vec3(-34.6, 0.5, -15.4) },
  { name: 'farm', eye: new Vec3(-28, 17, 4), at: new Vec3(-45, 0, -18) },
  { name: 'garden', eye: new Vec3(-37.4, 3.2, -27.6), at: new Vec3(-45.4, 0.6, -20.6) },
  { name: 'greenhouse', eye: new Vec3(-46.4, 2.6, -15.6), at: new Vec3(-42.2, 1.3, -20.4) },
  { name: 'greenhouse back', eye: new Vec3(-38.6, 2.8, -25.4), at: new Vec3(-42.4, 1.3, -20.8) },
  { name: 'little forest', eye: new Vec3(12, 14, 17), at: new Vec3(24, 0, 30) },
  { name: 'trout', eye: new Vec3(-31.4, 2.6, -7.6), at: new Vec3(-34.6, -0.1, -11.4) },
  { name: 'windmill', eye: new Vec3(-38.4, 2.4, 3.4), at: new Vec3(-48.8, 4.1, -3.4) },
  { name: 'washing', eye: new Vec3(-37.4, 1.9, 1.6), at: new Vec3(-41.2, 1.2, -1.6) },
  { name: 'washing back', eye: new Vec3(-44.4, 1.8, -5), at: new Vec3(-41.2, 1.2, -1.6) },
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
    await standBehind(lab, eye, at);
    if (options.film) {
      moments.push(...await filmed(lab, { name, eye, at }));
      lines.push(`${name}: filmed ${FILM_SECONDS} s`);
      continue;
    }
    const { canvas, draws, triangles } = seenFrom(lab, eye, at);
    moments.push({ label: name, tiles: [tileOf(name, canvas)], notes: [] });
    lines.push(`${name}: ${draws} draws, ${triangles} triangles`);
  }
  if (!views.length) throw new Error(`villageabove: no view is named ${options.only.join(' or ')}`);
  holdHour(null);
  return { text: lines.join('\n'), problems: [], moments };
}

/** how far behind a camera the hero stands (m), and the height over which one is too high for it to matter (m) */
const BEHIND = 5;
const HIGH = 6;

/** The hero stood behind a camera near the ground: what is near him is drawn whole, and what's far off by its coarser
 *  copies (world/farCopies.ts), which the game picks as it steps, by its own camera. */
async function standBehind(lab: Lab, eye: Vec3, at: Vec3): Promise<void> {
  if (eye.y > HIGH) return;
  const away = new Vec3(eye.x - at.x, 0, eye.z - at.z).normalize();
  G.player.place(new Vec3(eye.x + away.x * BEHIND, 0, eye.z + away.z * BEHIND), Math.atan2(-away.x, -away.z));
  await lab.step(ROUND);
}

/** The view as the game runs on, a picture every other frame: the river, the reeds and the mill in the wind. */
async function filmed(lab: Lab, { name, eye, at }: View): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  for (let frame = 0; frame < FILM_SECONDS * 30; frame++) {
    await lab.step(2);

    seenFrom(lab, eye, at);
    const [width, height] = [innerWidth, innerHeight];
    const png = canvasOf(readOpaque({ left: 0, top: 0, width, height })).toDataURL('image/jpeg', 0.92);
    pictures.push({ label: `${name}-${frame}`, tiles: [{ view: name, png, width, height }], notes: [] });
  }
  return pictures;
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
