// The old pack road from Wardenhollow. The wagon has a level lane.
// Walkers follow the rolling ground under the trees.
import { seeThrough } from '../core/seeThrough';
import { wholeView } from '../core/wholeView';
import {
  ashlar, bannerCloth, boards, granite, limestone, limewash, mapMeanLinear,
  pbrMaterialMaps, slate, soil,
} from '../core/textures';
import { Color, DoubleSide, LitMaterial, Node } from '../engine/api/index.ts';
import { freezeLocalTransforms } from './propKit';
import { keepApart } from './rooms';
import { mergeStill } from './stillMerge';
import { ground } from './wagonSurface';
import { footGrid } from './wagonRelief';
import { wagonVerge } from './wagonVerge';
import { rainExposed } from './wetSlate';

// Use the village's resident pictures. Compensate for the different colours
// baked into them, particularly the almost black soil used by the forest.
function materials() {
  function stained(maps: ReturnType<typeof soil>, tint: number, relief: number, repeat = 1) {
    const pbr = pbrMaterialMaps(maps, repeat, relief);
    const mean = mapMeanLinear(pbr.map) ?? [0.12, 0.1, 0.08];
    const color = new Color(tint);
    color.setRGB(color.r / mean[0], color.g / mean[1], color.b / mean[2]);
    return new LitMaterial({ ...pbr, color });
  }
  const earth = stained(soil(), 0xffffff, 0.94);
  earth.vertexColors = true;
  const made = {
    earth,
    stone: stained(ashlar(21, 6, 3), 0x928e85, 1.3),
    trim: stained(limestone(11), 0xb7ae98, 0.9),
    crag: stained(granite(7), 0x706e62, 0.68),
    timber: stained(boards(), 0x71472b, 0.65),
    plaster: stained(limewash(), 0xd7c196, 0.6),
    roof: rainExposed(stained(slate(33, 2, 2), 0x414d5c, 1.1)),
    iron: new LitMaterial({ color: 0x302e2b, roughness: 0.62, metalness: 0.65 }),
    bronze: new LitMaterial({ color: 0xca9036, roughness: 0.48, metalness: 0.54 }),
    lamp: new LitMaterial({ color: 0xffba66, emissive: 0xff9937, emissiveIntensity: 1.15 }),
    banner: new LitMaterial({ map: bannerCloth(256, 512, [36, 58, 92]), side: DoubleSide, roughness: 1 }),
  };
  for (const material of Object.values(made)) {
    if (material !== earth) seeThrough(material, 'prop');
  }
  return made;
}
export type RoadMats = ReturnType<typeof materials>;

/** The static route only. The escort owns the team, combatants and boundary. */
export function buildWagonRoad(group: Node) {
  const mats = materials();
  const floor = ground(group, mats);
  const banks = new Node();
  banks.name = 'Highland drove road';
  const detail = wagonVerge(banks, mats, floor);
  group.userData.roadDetail = (eye: { z: number; y: number }, far: number) => {
    detail.show(eye.z - group.position.z, wholeView() || eye.y > 16, far);
  };
  // The road moves as a unit at each gate. Clustered bark reads its world
  // matrix here too, so freezing it would leave the trunks over the river.
  freezeLocalTransforms(banks);
  mergeStill(banks);
  keepApart(banks);
  group.add(banks);
  return { relief: footGrid(floor), floor, detail };
}
