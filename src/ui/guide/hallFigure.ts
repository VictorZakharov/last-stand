// The first large picture on a hero's page. Photograph the existing rig as it stands, without
// reparenting it, posing it or changing what either the Hall or the player's camera draws.
import { Bone, Mesh, Node, Skeleton, SkinnedMesh } from '../../engine/api/index.ts';
import type { Grade } from '../../engine/globals';
import { sceneApart } from '../../core/renderer';
import { hallModel } from '../../game/hall';
import { isViewModelActive } from '../../entities/viewModel';
import { grownOn } from '../../entities/models/person/heroHead';
import { tabLook } from './hallFaces';
import { actionStaged, drawnNow, type Framed } from './portraitDraw';
import { piece } from './portraitBuild';

/** The source pieces of a merged hero still carry his pose, even on layers the camera skips.
 *  Share their geometry and materials. Freeze the joints in the same space as the rigid pieces. */
function standing(source: Node): Framed {
  const root = new Node();
  const local = source.matrixWorld.clone().invert();
  const skeletons = new Map<Skeleton, Skeleton>();
  const freeze = <T extends Node>(node: T, from: Node): T => {
    node.matrixAutoUpdate = false;
    node.matrix.multiplyMatrices(local, from.matrixWorld);
    root.add(node);
    return node;
  };
  source.traverseVisible((part) => {
    if (!(part instanceof Mesh) || (!Array.isArray(part.material) && !part.material.colorWrite)) return;
    if (!(part instanceof SkinnedMesh)) {
      freeze(new Mesh(part.geometry, part.material), part);
      return;
    }
    const { skeleton } = part;
    let pose = skeletons.get(skeleton);
    if (!pose) {
      pose = new Skeleton(skeleton.bones.map((bone) => freeze(new Bone(), bone)), skeleton.boneInverses);
      skeletons.set(skeleton, pose);
    }
    const skin = freeze(new SkinnedMesh(part.geometry, part.material), part);
    skin.bind(pose, part.bindMatrix);
  });
  const shot = actionStaged({ root }, { round: .38, down: -.06 });
  return { ...shot, center: false, fov: shot.camera.fov, large: true };
}

interface Request {
  cls: string;
  show: ((picture: HTMLCanvasElement) => void)[];
  picture?: HTMLCanvasElement;
  retry?: Framed;
}

/** A personal picture lasts one opening only. It never satisfies a request for weapon art. */
const requests = new Map<string, Request>();
const queued: Request[] = [];

/** One shot per class even when several weapons are clicked before the first readback. */
export function askFigure(cls: string, show: (picture: HTMLCanvasElement) => void): void {
  const known = requests.get(cls);
  if (known?.picture) show(known.picture);
  else if (known) known.show.push(show);
  else {
    const request = { cls, show: [show] };
    requests.set(cls, request);
    queued.push(request);
  }
}

/** Leave the first frame to the face sheet and never displace a regular portrait. */
export function stepFigures(): void {
  if (queued.length && !sceneApart.take) sceneApart.take = drawFigure;
}

/** Try once more next frame for a cold material. Never hold up layout or the regular portrait queue. */
function drawFigure(width: number, height: number, grade: Grade): void {
  const request = queued.shift()!;
  const { cls } = request;
  const model = hallModel(cls);
  if (!model || !model.root.visible || isViewModelActive(model) || grownOn(model)?.who !== tabLook(cls)) {
    requests.delete(cls);
    return;
  }
  try {
    const shot = request.retry ?? piece('Hall figure: staged', () => standing(model.root));
    const drawn = piece('Hall figure: drawn', () => drawnNow(shot, width, height, grade));
    if (!drawn && !request.retry) {
      request.retry = shot;
      queued.push(request);
      return;
    }
    request.retry = undefined;
    if (!drawn) {
      requests.delete(cls);
      return;
    }
    void drawn.then((picture) => {
      if (requests.get(cls) !== request) return;
      piece('Hall figure: ready', () => {
        request.picture = picture;
        for (const place of request.show.splice(0)) place(picture);
      });
    }).catch((err) => {
      if (requests.get(cls) === request) requests.delete(cls);
      console.warn('guide: no Hall figure', err);
    });
  } catch (err) {
    requests.delete(cls);
    console.warn('guide: no Hall figure', err);
  }
}

/** Ignore late readbacks after the book closes, including on a quick reopen. */
export function clearFigures(): void {
  if (sceneApart.take === drawFigure) sceneApart.take = null;
  queued.length = 0;
  requests.clear();
}
