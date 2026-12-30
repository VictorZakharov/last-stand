// Where a hero's head goes on his rig: the frame anything of his head is placed by (m, from millimetres of his face), the
// two joints his eyes turn by, and what he wears on it. The head itself is grown (person/heroHead.ts) and put on here as it
// comes. Which face each look has is data/heroLooks.ts's.
import { Color, Node, SRGBColorSpace, Vec3, noteChanged, type LitMaterial, type Mesh } from '../../engine/api/index.ts';
import { HERO_LOOKS, lookDef, looksOf, lookOfFace } from '../../data/heroLooks.ts';
import type { MaterialKit } from '../../types';
import { boxOf, middleAt, pointOff } from './headFit.ts';
import { sameKitMaterial } from './kitTwin.ts';
import type { ItemGlows } from './itemGlow.ts';
import type { BodyOnHim } from './person/dressed.ts';
import { modelOf, type HeroModel, type HeroWho } from './person/who.ts';

/** metres per millimetre of the face's frame: the head is 1/7.5 of the heroes' stature */
export const HEAD_MM = 0.2421 / 228;
/** the point of the face's frame that sits on the head joint: under the middle of the skull */
const ORIGIN = { x: 0, y: 0, z: 5 };
/** the middle of his left eye and its radius (mm: up from the chin, forward from the ear canals; the right is mirrored) */
export const EYE = { x: 32, y: 114, z: 71, r: 12 };

/** A point of the face's frame (mm: up from the chin, forward from the ear canals) in the head group's
 *  space (m), for placing anything by the head's anatomy. */
export const toGroup = (x: number, y: number, z: number, out = new Vec3()): Vec3 =>
  out.set((x - ORIGIN.x) * HEAD_MM, (y - ORIGIN.y) * HEAD_MM, (z - ORIGIN.z) * HEAD_MM);

/** What is worn on his head: none, a hat with his hair showing under it, or what covers all his hair. */
export type Worn = 'bare' | 'hat' | 'covered';

/** A hero's head's place on its joint. */
export interface HeadPlace {
  /** on the head joint, in metres: anything worn on the head goes here */
  group: Node;
  /** what his left eye turns by and his right (a glance's, models/glance.ts), in the middle of each */
  eyes: readonly [Node, Node];
  /** whose head goes here now */
  who: HeroWho;
  worn: Worn;
  /** what a dressed hero's clothes are otherwise than his outfit has them (`Outfit::told`, as text) */
  told?: string;
  /** the rig his grown body is put on, where his class has one, and whatever the game built him before it's hidden then */
  body?: BodyOnHim & { undress(): void; glows: ItemGlows };
  /** that body has come, and what the game built is off him */
  undressed?: boolean;
  /** a head's outside (or `lift` mm off it) towards `az` round it (0 the face, +x the left) and `el` up: what headwear is
   *  shaped round */
  surface(az: number, el: number, lift?: number, out?: Vec3): Vec3;
  /** how far forward it is (mm, the face's frame) down the middle of the face at height `y` mm */
  midZ(y: number): number;
}

const places = new WeakMap<Node, HeadPlace>();
/** The place of the head on a hero's head `joint`, none on anyone else's. */
export const headOn = (joint: Node): HeadPlace | undefined => places.get(joint);

/** The place for `who`'s head made on `joint`. */
export function headPlace(joint: Node, who: HeroWho): HeadPlace {
  const group = new Node(), model = modelOf(who);
  joint.add(group);
  const eye = (side: 1 | -1): Node => {
    const made = Object.assign(new Node(), { name: 'eye' });
    toGroup(side * EYE.x, EYE.y, EYE.z, made.position);
    group.add(made);
    return made;
  };
  const place: HeadPlace = {
    group, eyes: [eye(1), eye(-1)], who, worn: 'bare',
    surface: (az, el, lift = 0, out = new Vec3()) => toGroup(...pointOff(model, az, el, lift), out),
    midZ: (y) => middleAt(model, y),
  };
  places.set(joint, place);
  return place;
}

/** The middle of a hero's head and throat on its joint, and how far they go each way from it (m). */
export function headBox(model: HeroModel): { middle: Vec3; half: Vec3 } {
  const { lo, hi } = boxOf(model), from = toGroup(...lo), to = toGroup(...hi);
  return { middle: from.clone().add(to).multiplyScalar(0.5), half: to.sub(from).multiplyScalar(0.5) };
}

/** a hand's colour beside his face's (darker and warmer: at 0.86 of it, every hero's hands were paler and pinker than his
 *  face; at 0.76, as bright as the warrior's brow but a paler, yellower pink, red to green 1.24 against its 1.30) */
const HAND_TONE: readonly [number, number, number] = [0.77, 0.71, 0.67];
/** plain skin's shade of a face's colour */
const PLAIN_SKIN = 0.97;
function handColour(who: HeroWho): Color {
  const [r, g, b] = lookOfFace(who).skin;
  const colour = new Color().setRGB(r * PLAIN_SKIN, g * PLAIN_SKIN, b * PLAIN_SKIN, SRGBColorSpace);
  return colour.setRGB(colour.r * HAND_TONE[0], colour.g * HAND_TONE[1], colour.b * HAND_TONE[2]);
}
/** His bare hands' skin. */
export const handSkin = (kit: MaterialKit, who: HeroWho): LitMaterial =>
  kit.rim({ color: handColour(who), roughness: 0.6 }, 0x6a2a1c, 0.25);

/** Look `who` on the hero `root` is from now on (`Model.setLook`): his head, put on as it's grown, and the skin of his
 *  hands (`hands`, its copies too: the warrior's looks vary in complexion). */
export function wearHead(place: HeadPlace, who: HeroWho, root: Node, hands: LitMaterial): void {
  if (place.who === who) return;
  const same = lookOfFace(place.who).skin.join() === lookOfFace(who).skin.join();
  place.who = who;
  if (same) return;
  const colour = handColour(who);
  root.traverse((node) => {
    const material = (node as Mesh).material as LitMaterial | undefined;
    if (!material || !sameKitMaterial(material, hands)) return;
    material.color.copy(colour);
    noteChanged(material);
  });
}

/** Whose head model `model`'s look `preset` has (his first's where it's none of his). */
export const headOfPreset = (model: string, preset: string): HeroWho | undefined => lookDef(model, preset)?.face;

/** The look of model `model`'s whose head `who`'s is (his first's where none is). */
export const presetOfHead = (model: string, who: HeroWho): string =>
  (looksOf(model).find((def) => def.face === who) ?? looksOf(model)[0])?.id ?? '';

/** each hero's head as the player has picked it in the save slot in play, by his model (`chooseHead`): what a build of
 *  his that's given none has (the warm-ups', the lab's) */
const chosen = new Map<string, HeroWho>();

/** Model `model` built with `who`'s head where his build isn't given one (the look picked in the slot in play). */
export function chooseHead(model: string, who: HeroWho): void { chosen.set(model, who); }

/** Whose head model `model` is built with where his build isn't given one: the one picked, or his first look's. */
export const headFor = (model: string): HeroWho =>
  chosen.get(model) ?? (HERO_LOOKS[model as HeroModel] ?? HERO_LOOKS.warrior)[0].face;
