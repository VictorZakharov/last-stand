// Same Mage hand rig, poses and lights, with the current and experimental surfaces.
import { Box3, Node, Vec3, type Vec3Tuple } from '../sceneApi.ts';
import { bare, handLike, poseHand, relaxHand } from '../../../../src/entities/models/hands';
import { disposeGeometries } from '../../../../src/entities/models/rig';
import { hallSlots } from '../../../../src/game/hall';
import { handStudy, refinedHand } from '../handStudy';
import type { Pictured } from '../lab';
import { cameraOn, shoot, studio } from '../studio';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const missing = { name: 'missing hand', what: 'the study hand was hidden' };
const pictures: Pictured[] = [];
const problems: string[] = [];
const STATE: Steps = {
  order: 68,
  whenNamed: true,
  screen: '1280x960@1',
  async open(lab) {
    pictures.length = problems.length = 0;
    await openHeroes(lab);
    const source = hallSlots().find(slot => slot.id === 'mage')?.hero?.player.model.hands?.R;
    if (!source) throw new Error('Missing Mage rig');
    for (const style of ['current', 'study', 'refined', 'thumb', 'anatomy', 'knuckles', 'full', 'taper'] as const) {
      const scene = studio(true), wrist = new Node();
      scene.add(wrist);
      const hand = handLike(source, wrist);
      bare(hand, true);
      if (style === 'study') handStudy(hand);
      if (style !== 'current' && style !== 'study') refinedHand(hand, style);
      wrist.rotation.z = Math.PI;
      wrist.visible = !asked.canary || style === 'current';
      for (const pose of ['open', 'relaxed', 'curl']) {
        poseHand(hand, pose === 'open' ? 0 : 0.76, pose === 'open' ? 0.53 : 0.1);
        if (pose === 'relaxed') relaxHand(hand);
        wrist.updateMatrixWorld(true);
        const frame = new Box3(new Vec3(-0.092, -0.009, -0.04), new Vec3(0.069, 0.207, 0.025));
        const shot = (name: string, from: Vec3Tuple) => ({
          name, camera: cameraOn(frame, from, [0, 1, 0], 14),
        });
        const { tiles, least } = await shoot(lab, scene, [
          shot('back', [0, 0, 1]), shot('palm', [0, 0, -1]), shot('quarter', [-0.85, 0.22, 1]),
          shot('side', [-1, 0.08, -0.35]),
        ]);
        if (least < 0.01) problems.push(missing.name);
        pictures.push({ label: style + '-' + pose, tiles, notes: [] });
      }
      disposeGeometries(wrist);
    }
  },
  close: closeHeroes,
  pictures: async () => pictures,
  check: () => ({ lines: pictures.map(p => p.label), problems }),
  canary: caught(missing),
};
export default STATE;
