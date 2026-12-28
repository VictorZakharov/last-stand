// One worker dresses all the ward's rigs. Only the fitted body pieces and names of joints cross back.
import { LitMaterial } from '../../engine/api/index.ts';
import { buildHumanoid } from '../../entities/models/rig';
import { Dress } from './dress';
import { dressHelm } from './headwear';
import { dressLimbs } from './limbwear';
import { outfit, proportions, type Role } from './outfit';
import { dressTrunk } from './tailoring';

export interface Order { id: Role; post: number; colour?: number; skin: number; key: string }
const plain = new LitMaterial();
self.onmessage = ({ data }: MessageEvent<Order[]>) => {
  for (const { id, post, colour, skin, key } of data) {
    const look = outfit(id, colour, post);
    const rig = buildHumanoid({ skin: plain }, proportions(look), true);
    const dress = new Dress(rig.root);
    dressTrunk(dress, rig, look, id);
    dressLimbs(dress, rig, look, skin);
    // A closed helm fits the bare rig. Include it before sewing the metal
    // so the page never has to merge and sew that whole uniform again.
    if (look.helm && !look.head) dressHelm(dress, rig, look.helm, look.light);
    const cut = dress.cut(rig);
    const transfer = cut.pieces.flatMap(({ attributes, index }) => [index.buffer, ...attributes.map(({ array }) => array.buffer)]);
    self.postMessage({ key, cut }, { transfer });
  }
  self.close();
};
