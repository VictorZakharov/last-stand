// Whether each thing in the scene is drawn with its own pictures. The page hands the engine a map once and names it
// by a number afterwards, and the engine gives a dropped map's number to the next one handed over: a material kept
// by its maps' numbers alone can then be found again for other maps (from play, a ranger who fought the Rootmother:
// "something happened to ranger's face", "like he became a ghoul or something", the same in the village after it and
// on the hall's dais). The engine's calls are watched from the boot on, each picture given a serial as it's handed
// over, and every drawn material's maps are read against those its engine material was made with. The engine gives a
// dropped material's number to the next one made as well, so each drawn thing's own numbers (its colour, roughness...)
// are read against its engine material's too: a shared material let go is drawn as whatever took its number.
import { Material, Mesh, Texture, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { lookOf } from '../../../src/engine/custom';

/** The engine's calls that name a map or a material, as the page makes them. */
interface EngineCalls {
  add_texture(width: number, height: number, pixels: Uint8Array, srgb: boolean): number;
  add_texture_from(source: object, srgb: boolean, flip: boolean): number;
  drop_texture(id: number): void;
  add_material(params: Float32Array, maps: Uint32Array, key: number): number;
  add_custom_material(shader: number, params: Float32Array, maps: Uint32Array, key: number, custom: Float32Array,
    extra: Uint32Array): number;
  replace_material(id: number, params: Float32Array, maps: Uint32Array, key: number): void;
  set_material_params(id: number, params: Float32Array): void;
  drop_material(id: number): void;
}

/** What the page's bridge keeps of its maps and materials, read here and never written. */
interface BridgeKept {
  core: { engine: EngineCalls };
  /** (`givenAt`: every number a map was ever given) */
  maps: { textures: WeakMap<Texture, { id: number }>; givenAt: Map<number, number> };
  materials: {
    materials: WeakMap<Material, { id: number; own: boolean; params: Float32Array }>;
    /** (`SharedMaterials` in src/engine: each one's id under its signature) */
    shared: { bySignature: Map<string, { id: number }> };
  };
}

/** What an engine material was made of: the serials of its pictures by slot, and its numbers as last sent (none for
 *  one made before the watch began). */
interface Made {
  pictures: number[];
  params: Float32Array | null;
}

/** A drawn material whose engine material is another's: holding a picture not its own, or let go and made again. */
export interface WrongMap {
  /** the thing drawing it, by its name and its parents' */
  on: string;
  slot: string;
  /** the number in the engine of the map at fault, or of the material */
  id: number;
  why: 'made with another picture' | 'its picture let go' | 'its material let go' | 'its material given to another';
}

/** The slots a material's engine material is made with, in the engine's order (`Materials.describe`). */
const SLOTS = ['base', 'normal', 'roughness', 'emissive'] as const;

type Mapped = Material & Partial<Record<
  'map' | 'alphaMap' | 'normalMap' | 'bumpMap' | 'roughnessMap' | 'metalnessMap' | 'emissiveMap', Texture | null
>>;

/** `material`'s maps by the engine's slots; undefined for one joined on the page (a base with its alpha map). */
function mapsOf(material: Mapped): (Texture | null | undefined)[] {
  const joined = material.map && material.alphaMap;
  return [
    joined ? undefined : material.map ?? material.alphaMap,
    material.normalMap ?? material.bumpMap,
    material.roughnessMap ?? material.metalnessMap,
    material.emissiveMap,
  ];
}

/** The maps' numbers in a shared material's signature: the one part of it that is four whole numbers by commas, each
 *  with the count it was last given at after a point where the signature has one. */
function mapsNamed(signature: string): number[] {
  const part = signature.split('|').find((each) => /^\d+(\.\d+)?(,\d+(\.\d+)?){3}$/.test(each));
  return part ? part.split(',').map((map) => Math.floor(Number(map))) : [0, 0, 0, 0];
}

/** The game's functions asking now, the engine's bridge left out. */
function askers(): string {
  const lines = (new Error().stack ?? '').split('\n').filter((line) => line.includes('/src/'));
  return lines.slice(0, 6).map((line) => line.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+/, '')).join(' < ');
}

/** `object`'s name with its nearest named parents', for a report. */
function wordsOf(object: Node): string {
  const names: string[] = [];
  for (let at: Node | null = object; at && names.length < 4; at = at.parent) {
    if (at.name) names.unshift(at.name);
  }
  return names.join(' > ') || object.type;
}

/** The watch over the engine's maps and materials, from `watchMaps` on. */
export class MapsWatch {
  /** each map's number now, with the serial of the picture it names */
  private readonly pictures = new Map<number, number>();
  /** each engine material now, by its number */
  private readonly made = new Map<number, Made>();
  /** every material's number let go of and not given again since */
  private readonly gone = new Set<number>();
  private serial = 0;
  private readonly bridge: BridgeKept;
  /** how many maps' numbers were given again to another picture: with none, the watch has tried nothing */
  reused = 0;
  /** the shared materials let go while the page still hands them out, each with what asked: whatever is made next
   *  takes the number, and everything alike is drawn as that */
  readonly letGo: string[] = [];
  private readonly everGiven = new Set<number>();

  constructor() {
    if (!RUST.bridge) throw new Error('lab: no engine to watch the maps of');
    this.bridge = RUST.bridge as unknown as BridgeKept;
    this.watch(this.bridge.core.engine);
    this.seed();
  }

  /** The shared materials as they stand, each signature with its engine material's number. */
  private sharedNow(): [string, number][] {
    return [...this.bridge.materials.shared.bySignature].map(([signature, { id }]) => [signature, id]);
  }

  /** What was handed over before the watch began, taken as right: every map by its number, those no signature names
   *  too (the Crypt's damp stone's, a look's own, were called let go of on every wave there), and each shared material
   *  by the maps' numbers its signature names (`Materials.sharedId`, `sharedLook`), each of them the picture it is
   *  now. A map let go of before the watch can't be told from the rest. */
  private seed(): void {
    for (const map of this.bridge.maps.givenAt.keys()) {
      this.everGiven.add(map);
      this.pictures.set(map, ++this.serial);
    }
    for (const [signature, id] of this.sharedNow()) this.kept(id, Uint32Array.from(mapsNamed(signature)), null);
  }

  private given(id: number): number {
    if (!id) return id;
    if (this.everGiven.has(id)) this.reused++;
    this.everGiven.add(id);
    this.pictures.set(id, ++this.serial);
    return id;
  }

  private kept(id: number, maps: Uint32Array, params: Float32Array | null): void {
    this.gone.delete(id);
    this.made.set(id, {
      pictures: SLOTS.map((_, slot) => this.pictures.get(maps[slot]) ?? 0),
      params: params?.slice() ?? null,
    });
  }

  /** `engine`'s calls that name a map or a material, each noted as it's made. */
  private watch(engine: EngineCalls): void {
    const was = {
      addTexture: engine.add_texture.bind(engine),
      addTextureFrom: engine.add_texture_from.bind(engine),
      dropTexture: engine.drop_texture.bind(engine),
      addMaterial: engine.add_material.bind(engine),
      addCustomMaterial: engine.add_custom_material.bind(engine),
      replaceMaterial: engine.replace_material.bind(engine),
      setParams: engine.set_material_params.bind(engine),
      dropMaterial: engine.drop_material.bind(engine),
    };
    engine.add_texture = (...given) => this.given(was.addTexture(...given));
    engine.add_texture_from = (...given) => this.given(was.addTextureFrom(...given));
    engine.drop_texture = (id) => {
      was.dropTexture(id);
      this.pictures.delete(id);
    };
    engine.add_material = (params, maps, key) => {
      const id = was.addMaterial(params, maps, key);
      this.kept(id, maps, params);
      return id;
    };
    engine.add_custom_material = (shader, params, maps, key, custom, extra) => {
      const id = was.addCustomMaterial(shader, params, maps, key, custom, extra);
      this.kept(id, maps, params);
      return id;
    };
    engine.replace_material = (id, params, maps, key) => {
      was.replaceMaterial(id, params, maps, key);
      this.kept(id, maps, params);
    };
    engine.set_material_params = (id, params) => {
      was.setParams(id, params);
      this.made.get(id)?.params?.set(params);
    };
    engine.drop_material = (id) => {
      for (const [signature, shared] of this.sharedNow()) {
        if (shared === id) this.letGo.push(`${id} (${signature.slice(0, 90)}) by ${askers()}`);
      }
      was.dropMaterial(id);
      this.made.delete(id);
      this.gone.add(id);
    };
  }

  /** What `material`, drawn by `object`, holds of another's; nothing for one the engine hasn't been handed, or one
   *  made before the watch began. */
  private wrongOn(object: Node, material: Material): WrongMap[] {
    const kept = this.bridge.materials.materials.get(material);
    if (!kept?.id) return [];
    const { id } = kept;
    const on = `${wordsOf(object)}${material.name ? ` (${material.name})` : ''}`;
    if (this.gone.has(id)) return [{ on, slot: 'material', id, why: 'its material let go' }];
    const made = this.made.get(id);
    if (!made) return [];
    const wrong: WrongMap[] = [];
    if (made.params && !sameNumbers(made.params, kept.params)) {
      return [{ on, slot: 'material', id, why: 'its material given to another' }];
    }
    mapsOf(material as Mapped).forEach((texture, slot) => {
      if (!texture) return;
      const map = this.bridge.maps.textures.get(texture)?.id;
      if (!map) return;
      const now = this.pictures.get(map);
      if (now === undefined) wrong.push({ on, slot: SLOTS[slot], id: map, why: 'its picture let go' });
      else if (now !== made.pictures[slot])
        wrong.push({ on, slot: SLOTS[slot], id: map, why: 'made with another picture' });
    });
    return wrong;
  }

  /** Every mesh shown in the scene read against what its engine material was made with. */
  read(): { read: number; wrong: WrongMap[] } {
    const wrong: WrongMap[] = [];
    let read = 0;
    G.scene.traverseVisible((object) => {
      const { material } = object as Mesh;
      if (!(object as Mesh).isMesh || !material) return;
      for (const each of Array.isArray(material) ? material : [material]) {
        read++;
        wrong.push(...this.wrongOn(object, each));
      }
    });
    return { read, wrong };
  }

  /** What's kept of a material, for a report: its number, its look and its maps' numbers. */
  wordsFor(material: Material): string {
    const id = this.bridge.materials.materials.get(material)?.id ?? 0;
    const maps = mapsOf(material as Mapped).map((texture) => {
      const map = texture ? this.bridge.maps.textures.get(texture)?.id ?? 0 : 0;
      return `${map}#${this.pictures.get(map) ?? '-'}`;
    });
    return `material ${id} (${lookOf(material)?.shader.name ?? 'plain'}) maps ${maps.join(' ')}, `
      + `made with ${this.made.get(id)?.pictures.join(' ') ?? 'before the watch'}`;
  }

  /** The engine's materials two unlike signatures name, each once: one of the two was let go and is drawn as the
   *  other, wherever the watch began. */
  twiceNamed(): string[] {
    const named = new Map<number, string>();
    const twice: string[] = [];
    for (const [signature, id] of this.sharedNow()) {
      const before = named.get(id);
      if (before) twice.push(`${id}: ${before.slice(0, 60)} and ${signature.slice(0, 60)}`);
      named.set(id, signature);
    }
    return twice;
  }
}

/** Whether two materials' numbers are the same, one by one. */
function sameNumbers(one: Float32Array, other: Float32Array): boolean {
  return one.length === other.length && one.every((value, index) => value === other[index]);
}
