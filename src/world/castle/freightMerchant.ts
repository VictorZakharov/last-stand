import { createKit } from '../../core/materials';
import { Color, type LitMaterial, type Mesh, type Node, noteChanged } from '../../engine/api/index.ts';
import type { Donkey } from '../../entities/models/donkey';
import { type Body, folkPortrait } from './folk';
import { handSkin, type Head } from './folkHead';
import { MERCHANTS, type Merchant } from './freightOrigins';
import { LOOKS } from './looks';

const layers = ['tunic', 'sleeve', 'hood', 'hose'] as const;

// Dress sews all the clothes into one mesh. Recover each dye by its linear
// colour ratio, keeping the original fold shade and leaving leather, trim and
// buckles alone. Never write back to the worker's copy of the pattern.
function travellingClothes(driver: Body) {
  const cloth = (driver.root.getObjectByName('castle cloth') as Mesh).geometry;
  const colours = cloth.attributes.color.clone();
  cloth.setAttribute('color', colours);
  const dyes = layers.map(layer => new Color(MERCHANTS[0][layer]));
  const pieces = new Uint8Array(colours.count);
  const shades = new Float32Array(colours.count);
  for (let i = 0; i < colours.count; i++) {
    const r = colours.getX(i), g = colours.getY(i), b = colours.getZ(i);
    for (let k = 0; k < dyes.length; k++) {
      const dye = dyes[k], shade = r / dye.r;
      if (Math.abs(g - dye.g * shade) + Math.abs(b - dye.b * shade) > 1e-6) continue;
      pieces[i] = k + 1;
      shades[i] = shade;
      break;
    }
  }
  return (merchant: Merchant) => {
    layers.forEach((layer, k) => dyes[k].set(merchant[layer]));
    for (let i = 0; i < pieces.length; i++) {
      if (!pieces[i]) continue;
      const dye = dyes[pieces[i] - 1], shade = shades[i];
      colours.setXYZ(i, dye.r * shade, dye.g * shade, dye.b * shade);
    }
    colours.needsUpdate = true;
  };
}

/** One pair of rigs through the day. Only the active portrait and matching
 * neck skin draw. The hands, cart, harness and all joints stay in place. */
export function* merchantLooks(driver: Body, donkey: Donkey, only?: Merchant) {
  const kit = createKit(0xffc27a);
  const faces = new Map<Merchant, { head: Head; neck: Node; hands: Color }>();
  const dress = travellingClothes(driver);
  const hide = (donkey.root.getObjectByName('donkey hide') as Mesh).material as LitMaterial;
  const mane = (donkey.root.getObjectByName('donkey hair') as Mesh).material as LitMaterial;
  for (const merchant of MERCHANTS) {
    if (only && merchant !== only && merchant !== MERCHANTS[0]) continue;
    const first = merchant === MERCHANTS[0];
    const { head, neck } = first
      ? { head: driver.head!, neck: driver.j.neck.getObjectByName('neck')! }
      : yield* folkPortrait(driver.j, kit, merchant.role);
    head.setHair(merchant.hair);
    head.group.visible = neck.visible = first;
    const hands = handSkin(kit, LOOKS[merchant.role].head!.who).color;
    faces.set(merchant, { head, neck, hands });
  }
  return (merchant: Merchant) => {
    const active = faces.get(merchant)!;
    for (const face of faces.values()) face.head.group.visible = face.neck.visible = face === active;
    driver.head = active.head;
    for (const hand of [driver.hands.L, driver.hands.R]) {
      const material = (hand.bareSkin ?? hand.skin).material as LitMaterial;
      material.color.copy(active.hands);
      noteChanged(material);
    }
    dress(merchant);
    // The hide's vertices carry the muzzle, dorsal cross and socks. The two
    // material tints preserve these and never affect Odo's donkey.
    hide.color.set(merchant.hide);
    mane.color.set(merchant.mane);
    noteChanged(hide);
    noteChanged(mane);
  };
}
