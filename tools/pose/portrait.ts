// Pose a hero at the scale of the home page portrait. Keep the game's idle and facial animation running.
import { Color, PerspectiveCamera, Vec3 } from '../../src/engine/api/index.ts';
import { CLASSES } from '../../src/data/classes/index';
import { buildModel } from '../../src/entities/models/index';
import { heroHead, HEADS_COMING } from '../../src/entities/models/person/heroHead';
import { GROWING } from '../../src/entities/models/person/growing';
import type { Lab } from '../lab/page/lab';
import { studio, studioPicture } from '../lab/page/studio';
import { CARDS, cardGear, cardCamera, cardPicture } from '../lab/page/cardStudio';
import { canvasOf } from '../lab/page/pixels';
import type { Asked, Played } from './stage';
import type { Motion } from './motion';
import { listAt } from './tracks';

const STEP = 1 / 60;
const RAD = Math.PI / 180;
const ANGLES: Record<string, number> = { front: 0, left: 65, right: -65 };
const SIZE = 432;
const WIDTH = 720, HEIGHT = 504;

/** Match .painting in landing.scss. Bake the production sky once behind the transparent frames. */
async function backdrop(url: string, hue: number) {
  const sky = new Image();
  sky.src = url;
  await sky.decode();
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = 'hue-rotate(' + hue + 'deg) saturate(.8)';
  const wide = 1.42 * WIDTH;
  ctx.drawImage(sky, -.21 * WIDTH, -.04 * HEIGHT, wide, wide * sky.height / sky.width);
  return canvas;
}

function onSky(ctx: CanvasRenderingContext2D, sky: HTMLCanvasElement, face: HTMLCanvasElement) {
  const paint = face.getContext('2d')!;
  const mask = paint.createLinearGradient(0, 0, face.width, 0);
  mask.addColorStop(0, 'transparent');
  mask.addColorStop(.1, 'black');
  mask.addColorStop(.9, 'black');
  mask.addColorStop(1, 'transparent');
  paint.globalCompositeOperation = 'destination-in';
  paint.fillStyle = mask;
  paint.fillRect(0, 0, face.width, face.height);
  ctx.drawImage(sky, 0, 0);
  ctx.drawImage(face, .08 * WIDTH, -.11 * HEIGHT, .84 * WIDTH, .84 * WIDTH);
}

/** Play the look on the real head. All three cameras see exactly the same instant of the blink. */
export async function portrait(motion: Motion, { views, film, moments, sky }: Asked): Promise<Played> {
  const start = performance.now();
  const previous = GROWING.finest;
  GROWING.finest = true;
  const keys = motion.portrait!;
  const times = keys.map(([t]) => t);
  const turns = keys.map(([, turn]) => turn);
  const model = buildModel(motion.hero);
  const { root, joints } = model;
  // Match Player's standing scale in the stills. Only the Warrior keeps his model's built scale.
  if (!CLASSES[motion.hero].builtSize) root.scale.setScalar(1);
  const { turn, light, colour, hue } = CARDS[motion.hero];
  model.setGear?.(cardGear(motion.hero));
  model.dye?.apply(root, colour);
  const head = heroHead(model);
  try {
    if (!head || !joints) throw Error('Portrait needs a head');
    await head.ready;
    await Promise.all(HEADS_COMING);
    if (head.who !== motion.hero) throw Error('Missing the hero’s default head');
    head.seenFrom(.3);
    await Promise.all(HEADS_COMING);
    const scene = studio();
    scene.add(root);
    const animate = (t: number) => {
      const [yaw, pitch, roll, chest] = listAt(times, turns, t).map(value => value * RAD);
      model.animate({ t: t + 1.5, dt: STEP, phase: 0, move: 0, hit: 0, dead: -1, action: null, look: () => {
        joints.chest.rotation.y += chest;
        joints.neck.rotation.y += yaw * .6;
        joints.head.rotation.y += yaw * .4;
        joints.neck.rotation.x += pitch * .4;
        joints.head.rotation.x += pitch * .6;
        joints.head.rotation.z += roll;
      } });
      head.frame(STEP);
      head.seenFrom(.3);
      root.updateMatrixWorld(true);
    };
    // Let the same facial clock as in play start ahead of the shot.
    for (let i = 0; i < 120; i++) head.frame(STEP);
    for (let i = -90; i < 0; i++) animate(i * STEP);
    const at = joints.head.getWorldPosition(new Vec3());
    const card = cardCamera(scene, at, turn, light);
    const background = sky && await backdrop(sky, hue);
    at.y += .065;
    const cameras = views.map(view => {
      if (view === 'card') return { view, camera: card };
      if (!(view in ANGLES)) throw Error('Portrait views are card, front, left and right');
      const angle = ANGLES[view] * RAD;
      const camera = new PerspectiveCamera(24, 1, .05, 10);
      camera.position.copy(at).add(new Vec3(Math.sin(angle) * 1.64, .14, Math.cos(angle) * 1.64));
      camera.lookAt(at);
      return { view, camera };
    });
    const pictures: Record<string, string[]> = Object.fromEntries(views.map(view => [view, []]));
    const began = performance.now();
    const lab = { drawing: false } as Lab;
    const tile = document.createElement('canvas');
    tile.width = background ? WIDTH : SIZE;
    tile.height = background ? HEIGHT : SIZE;
    const ctx = tile.getContext('2d')!;
    const requested = moments?.slice() ?? [];
    let first: ImageBitmap | undefined;
    const blinks: string[] = [];
    let closed = false;
    for (let i = 0; i <= Math.round(motion.seconds / STEP); i++) {
      const t = i * STEP;
      if (film && t >= motion.seconds) break;
      animate(t);
      if (head.expression.blink > .7 && !closed) blinks.push(t.toFixed(2));
      closed = head.expression.blink > .7;
      if (film ? i % Math.round(1 / STEP / film) : !requested.length || t + 1e-6 < requested[0]) continue;
      if (!film) requested.shift();
      for (const { view, camera } of cameras) {
        if (view === 'card' && background) {
          const face = await cardPicture(lab, scene, camera);
          onSky(ctx, background, canvasOf(face));
          // Blend the last breath into the first, once the head is facing forward again.
          if (film && !first) first = await createImageBitmap(tile);
          const remaining = motion.seconds - t;
          if (first && remaining < .4) {
            ctx.globalAlpha = 1 - remaining / .4;
            ctx.drawImage(first, 0, 0);
            ctx.globalAlpha = 1;
          }
        } else {
          scene.background = new Color(0x231411);
          const image = await studioPicture(lab, scene, camera, 1);
          ctx.drawImage(canvasOf(image), 0, 0, tile.width, tile.height);
        }
        pictures[view].push(tile.toDataURL('image/jpeg', .96));
      }
    }
    first?.close();
    if (background && film && !blinks.length) throw Error('The portrait loop missed the blink');
    return { pictures, faults: [], power: ['Eyes closed at ' + (blinks.join(', ') || 'no frame')],
      took: { build: began - start, solve: 0, play: performance.now() - began } };
  } finally {
    GROWING.finest = previous;
    head?.dispose();
    model.dispose?.();
  }
}
