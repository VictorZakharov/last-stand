// The Plumed Helm (data/decor.ts; the goods on Odo's display table, from play: "its items should be buyable curios too"):
// the nasal helm that stood there, on its carved wooden head and turned stand (world/shopArms.ts `helmOnStand`: a pointed
// bowl of smooth plate, brass strips and rivets, cheek guards on hinge knuckles, a red horsehair plume in its holder),
// built at a size to keep to a piece's room and shown grand.
import { LitMaterial, Node } from '../../engine/api/index.ts';
import { armsMats, helmOnStand, type ArmsMats } from '../shopArms';
import { fineMats } from '../decorKit';
import type { Mats } from '../rooms';

/** the helm on its stand is built this size of the shop's own (its plume's tip 0.47 m up), to keep to `PIECE_ROOM` */
const SCALE = 0.7;

/** the arms' materials a room's helm is built in, made once a room (each is a draw: two helms share theirs) */
const arms = new WeakMap<Mats, ArmsMats>();
let plume: LitMaterial | null = null;

export function model(g: Node, M: Mats): void {
  let A = arms.get(M);
  if (!A) arms.set(M, (A = armsMats(M, fineMats().steel)));
  plume ??= new LitMaterial({ color: 0x8a1a16, roughness: 1 });
  const { stand } = helmOnStand(M, A, plume);
  stand.scale.setScalar(SCALE);
  g.add(stand);
}
