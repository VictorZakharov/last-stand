// `lab village --only leftClickWalks --film`: the Warrior sent to a spot by a click in the top view, filmed as the
// player sees it and from beside the spot, the two in one picture, a ring lying on the spot. Nothing is measured here:
// how he takes the pace off his run and where he comes to stand are judged moving, `--ab` filming the other side too.
import { DoubleSide, Mesh, shapes, UnlitMaterial, Vec3 } from './sceneApi';
import { G } from '../../../src/state';
import { faceCamera, settleCamera, showOverlays, showPanels } from '../../../src/core/renderer';
import { heroInPlace } from './heroInPlace';
import type { CaptureOptions, Lab, Pictured } from './lab';
import { SQUARE, standAt, toTopView } from './villageClickWalk';
import { groundToClick, onPage } from './villageClickSpots';

/** one frame in this many is kept: 30 a second of the game's 60 */
const EVERY = 2;
/** frames filmed before the click, and from it on: the walk, his stop, and the way back he took when he slid past */
const BEFORE = 20;
const FROM_CLICK = 220;
/** each view's size in the picture (px), and the picture's quality as a JPEG */
const WIDE = 640;
const TALL = 720;
const QUALITY = 0.92;
/** the ring on the spot: its radii, and how far it lies above the ground (m) */
const RING = { inner: 0.24, outer: 0.32, high: 0.03 };
/** the camera beside the spot, on the side away from the yard's fence: how high it looks, and from how far (m) */
const BESIDE = { high: 0.95, off: 6.4 };

/** A ring lying on the ground at `spot`. */
export function ringAt(spot: Vec3): Mesh {
  const shape = shapes.ring(RING.inner, RING.outer, 40).rotateX(-Math.PI / 2);
  const ring = new Mesh(shape, new UnlitMaterial({ color: 0xffd040, side: DoubleSide }));
  ring.name = 'lab: the clicked spot';
  ring.position.copy(spot);
  ring.position.y += RING.high;
  return ring;
}

/** The two views side by side, each cut to the middle of its own picture. */
function beside(views: HTMLCanvasElement[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE * views.length;
  canvas.height = TALL;
  const context = canvas.getContext('2d')!;
  views.forEach((view, index) => {
    const scale = Math.max(WIDE / view.width, TALL / view.height);
    const wide = WIDE / scale;
    const tall = TALL / scale;
    const left = (view.width - wide) / 2;
    const top = (view.height - tall) / 2;
    context.drawImage(view, left, top, wide, tall, index * WIDE, 0, WIDE, TALL);
  });
  return canvas;
}

/** The Warrior's walk to a clicked spot on the square, a picture a kept frame. */
export async function filmClickedWalk(lab: Lab): Promise<Pictured[]> {
  const kept: Pictured[] = [];
  await toTopView(lab);
  const putBack = heroInPlace('warrior');
  showPanels(false);
  showOverlays(false);
  // (the same way round on both sides of `--ab`, whatever the checks before it left)
  faceCamera(0);
  await standAt(lab, SQUARE);
  settleCamera(G.player.pos);
  await lab.step(2);
  const spot = groundToClick();
  const ring = ringAt(spot);
  G.scene.add(ring);
  const way = spot.clone().sub(G.player.pos);
  const from: CaptureOptions = {
    at: spot.clone().add(new Vec3(0, BESIDE.high, 0)), facing: Math.atan2(way.x, way.z), distance: BESIDE.off,
  };
  const film = (frame: number): void => {
    if (frame % EVERY !== 0) return;
    const canvas = beside(lab.drawn(['top', 'right'], from).map((view) => view.canvas));
    const { width, height } = canvas;
    const tile = { view: 'top', png: canvas.toDataURL('image/jpeg', QUALITY), width, height };
    kept.push({ label: `clickwalk-${kept.length}`, tiles: [tile], notes: [] });
  };
  try {
    await lab.step(BEFORE, () => ({ aim: spot }), film);
    await lab.click(onPage(spot));
    await lab.step(FROM_CLICK, () => ({ aim: spot }), film);
  } finally {
    G.scene.remove(ring);
    ring.geometry.dispose();
    showPanels(true);
    showOverlays(true);
    G.player.walkTo = null;
    putBack();
  }
  return kept;
}
