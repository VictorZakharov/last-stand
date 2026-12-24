// The arms Odo sells (shopArms.ts, the warrior's own smith's) made for his counters out of doors: the same swords, axes,
// shields and helms as inside, their colours put in their vertices so all of them draw as two of the houses' materials,
// polished metal and the plain grain (from Kenneth: "arms merchants dont sell fruit").
import { Color, Geometry, LitMaterial, Mesh, Node, type Material } from '../engine/api/index.ts';
import { sword, axe } from '../entities/models/weapons';
import { tinted, type HouseMats } from './houseKit';
import type { Mats } from './rooms';
import { helmOnStand, roundShield, smithed, spear, type ArmsMats, type ShieldLook } from './shopArms';

/** a material that only says its colour and whether it's metal: every piece is given one of the houses' in its place */
const said = (color: number, metalness = 0, vertexColors = false): LitMaterial => new LitMaterial({ color, metalness, vertexColors });

function saidArms(): { arms: ArmsMats; room: Mats; plume: LitMaterial } {
  const steel = said(0xb9c0ca, 1), dark = said(0x5d636d, 1), brass = said(0xd2a24e, 1), oak = said(0x7c5633), iron = said(0x47484f, 1);
  const hide = said(0x74462a), hideDark = said(0x3a2618), cord = said(0xa78a5c);
  const arms: ArmsMats = {
    weapon: { steel, dark, blade: said(0xdfe4ea, 1), engraved: steel, brass, wood: oak, leather: hide, leatherDark: hideDark, glow: dark },
    bow: { riser: oak, limb: oak, grip: hide, string: cord, arrow: oak, horn: cord, brass, serving: hideDark, yarn: hide, inlay: brass },
    planks: said(0xffffff, 0, true), hide, hideDark, burlap: cord, cord, fletched: said(0xffffff, 0, true), iron, plate: said(0x8d99ab, 1),
  };
  // (the stand's wood and the brass are all the room's materials these pieces ask for)
  return { arms, room: { oak, brass, iron } as Mats, plume: said(0x9c2a26) };
}

/** What Odo sets out, each built as a node of its own along its maker's frame. */
export class ArmsOutside {
  private readonly said = saidArms();

  constructor(private readonly H: HouseMats) {}

  sword(): Node { return this.dressed(smithed(this.said.arms, sword)); }
  axe(): Node { return this.dressed(smithed(this.said.arms, axe)); }
  spear(long: number): Node { return this.dressed(spear(this.said.arms, long)); }
  shield(look: ShieldLook, seed: number): Node { return this.dressed(roundShield(this.said.arms, look, seed)); }
  helm(): Node { return this.dressed(helmOnStand(this.said.room, this.said.arms, this.said.plume).stand); }

  /** `made`'s pieces in the houses' materials, each its own colour; only a blade's or a board's size casts. */
  private dressed(made: Node): Node {
    made.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const was = mesh.material as LitMaterial;
      mesh.geometry = this.coloured(mesh.geometry, was);
      mesh.material = (was.metalness > 0.5 ? this.H.metal : this.H.dressed) as Material;
      mesh.geometry.computeBoundingSphere();
      mesh.castShadow = mesh.geometry.boundingSphere!.radius > 0.25;
      mesh.receiveShadow = true;
    });
    return made;
  }

  private coloured(geometry: Geometry, was: LitMaterial): Geometry {
    if (was.vertexColors && geometry.attributes.color) return geometry.index ? geometry.toNonIndexed() : geometry;
    return tinted(geometry, new Color().copy(was.color).getHex());
  }
}
