// PR 1673's preview seed (#1003): `?at=bar` takes the hero into Ember & Oak as the lobby opens, where the herbs hang
// over the bar and the bottles stand on its shelves. `window.__pr1673.look('herbs' | 'bottles' | 'clear bottles' |
// 'bottle labels')` freezes the game and flies the free camera to look at that mesh from the room's side, from
// `distance` m (1.4 by default); `look()` gives the game back. Developer mode alone (a PR's preview, a dev build).
import { Box3, Vec3, type Mesh } from '../engine/api/index.ts';
import { G } from '../state';
import { enterRoom, roomHere } from '../game/rooms';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { placeFreeCam, setFreeCam } from './freeCam';
import { time } from './index';

export function startPr1673(): void {
  const host = location.hostname;
  if (host !== 'pr-1673.ls.wellscoped.dev' && host !== 'localhost' && host !== '127.0.0.1') return;
  const query = new URLSearchParams(location.search);
  if (query.get('at') !== 'bar' || query.has('room')) return;
  const look = (name?: string, distance = 1.4): string => {
    if (!name) { setFreeCam(false); time.frozen = false; return 'back'; }
    const mesh = G.scene.getObjectByName(name) as Mesh | undefined;
    if (!mesh?.geometry) return `no mesh named ${name}`;
    mesh.geometry.computeBoundingBox();
    mesh.updateWorldMatrix(true, false);
    const middle = new Box3().copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).getCenter(new Vec3());
    // (from the hero's side of it, level with it: he stands in the room)
    const away = new Vec3(G.player.pos.x - middle.x, 0, G.player.pos.z - middle.z).normalize();
    const eye = middle.clone().addScaledVector(away, distance);
    setFreeCam(true);
    time.frozen = true;
    placeFreeCam(eye, Math.atan2(away.x, away.z), 0);
    return `looking at ${name}`;
  };
  const enter = (): void => {
    if (G.mode !== 'menu') return;
    // (on a first visit the hall of heroes has the camera until a hero is chosen)
    if (heroSelectOpen() || G.arena.hallShown) { requestAnimationFrame(enter); return; }
    if (roomHere() !== 'tavern') enterRoom('tavern');
  };
  Object.assign(window, { __pr1673: { look } });
  void loadingLeft.then(enter);
}
