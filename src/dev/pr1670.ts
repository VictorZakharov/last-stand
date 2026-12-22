// PR 1670's preview seed (#1665): `?at=behind-hall` stands the hero at the sunken stair behind the hall of heroes as the
// lobby opens, the hall behind the camera, and brings the view from above in to its closest, where the camera comes down
// inside the hall: its walls before him and its room (dais, plinths, braziers, banners) should be gone, him and the
// ruins clear. `window.__pr1670.turn(yaw)` turns the camera about him (0 puts the hall behind it; any yaw with the camera
// in the hall should show him as clear). Developer mode alone (a PR's preview, a dev build).
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { CAMERA } from '../data/balance';
import { faceCamera, setView, setZoom } from '../core/renderer';
import { groundHeight } from '../world/ground';
import { roomHere } from '../game/rooms';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';

/** where the issue's picture was taken from: the sunken stair, some 3 m past the hall's back wall */
const STAND = { x: -1.5, z: -36.3 };

export function startPr1670(): void {
  const host = location.hostname;
  if (host !== 'pr-1670.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  const query = new URLSearchParams(location.search);
  if (query.get('at') !== 'behind-hall' || query.has('room')) return;
  const turn = (yaw: number): void => faceCamera(yaw - Math.PI);
  const stand = (): void => {
    if (G.mode !== 'menu' || roomHere()) return;
    // (on a first visit the hall of heroes has the camera until a hero is chosen)
    if (heroSelectOpen() || G.arena.hallShown) { requestAnimationFrame(stand); return; }
    G.player.place(new Vec3(STAND.x, groundHeight(STAND.x, STAND.z), STAND.z), Math.PI);
    setView('top');
    turn(0);
    setZoom(CAMERA.minZoom);
  };
  Object.assign(window, { __pr1670: { turn, stand } });
  void loadingLeft.then(stand);
}
