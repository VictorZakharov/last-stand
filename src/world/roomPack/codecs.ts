// How each class a room's build makes crosses from the worker that builds it to the page (#1506): a codec a class,
// written once, that turns an instance into a plain record a structured clone carries and makes it again from one.
// The scene's own classes (nodes, geometries, attributes, materials, textures) are made again through their own
// constructors and setters, so each gets this page's ids and its watched fields their owners; a class of plain fields
// (the maths, the wall) is made from its prototype and its fields as they were (`plainClass`).
import {
  Attribute, Box3, Color, Euler, Geometry, InstancedAttribute, InstancedGeometry, InstancedMesh, LitMaterial,
  LookMaterial, Mat3, Mat4, Material, Mesh, Node, PointLight, Quat, Sphere, UnlitMaterial, Vec2, Vec3, Vec4,
  CanvasTexture, DataTexture, Texture, Plane, Line3, Triangle, Box2, Ellipse, Path, Outline, CatmullRom3,
  Line3Curve, Bezier2Curve3, Bezier3Curve3, Line2Curve, Bezier2Curve2, Bezier3Curve2, keepTurn, turnOf, type NodeTurn,
} from '../../engine/api/index.ts';
import { FIELDS } from '../../engine/api/material/fields.ts';
import { Wall } from '../wall';

/** A field's value as a record holds it: anything a structured clone carries, other instances already crossed. */
export type Packed = unknown;

/** What a codec is handed to carry the values its instance holds: each one packed in turn (an instance by its own
 *  codec, met once however often it's held). */
export interface Packer { pack(value: unknown, key: string): Packed }

/** A class's way across: its tag, how its instance is told apart, its record, and its instance made again. */
export interface Codec<T extends object = object> {
  /** the class's name in a record (unique among codecs) */
  readonly tag: string;
  /** whether `value` is one of its instances, the most derived class first (the list is tried in order) */
  is(value: object): value is T;
  /** its record: plain values, what it holds packed by `packer` */
  record(value: T, packer: Packer): Record<string, Packed>;
  /** Made again from `record` (what it held already made again), where it holds nothing that holds it. */
  make?(record: Record<string, Packed>): T;
  /** Made empty (a node: what it holds may hold it back, its user data a node over it), then filled once what it
   *  holds is made (`fill`). */
  begin?(): T;
  /** `value` filled from `record`, what it held made again. */
  fill?(value: T, record: Record<string, Packed>): void;
}

// ---- the scene's nodes ----

/** what every node carries, as `copyNode` (scene/nodeCopy.ts) copies it, its children too */
function nodeRecord(node: Node, packer: Packer): Record<string, Packed> {
  return {
    name: node.name,
    up: node.up.toArray(),
    at: node.position.toArray(),
    turn: turnOf(node),
    size: node.scale.toArray(),
    auto: node.matrixAutoUpdate,
    matrix: node.matrixAutoUpdate ? null : node.matrix.toArray(),
    worldAuto: node.matrixWorldAutoUpdate,
    layers: node.layers.mask,
    visible: node.visible,
    cast: node.castShadow,
    receive: node.receiveShadow,
    culled: node.frustumCulled,
    order: node.renderOrder,
    userData: packer.pack(node.userData, 'userData'),
    children: packer.pack(node.children, 'children'),
  };
}

/** `node` filled from `record` as `copyNode` sets a copy (frozen first, its matrix after), its children added. */
function fillNode(node: Node, record: Record<string, Packed>): void {
  node.name = record.name as string;
  node.up.fromArray(record.up as number[]);
  node.position.fromArray(record.at as number[]);
  keepTurn(node, record.turn as NodeTurn);
  node.scale.fromArray(record.size as number[]);
  node.matrixAutoUpdate = record.auto as boolean;
  if (record.matrix) node.matrix.fromArray(record.matrix as number[]);
  node.matrixWorldAutoUpdate = record.worldAuto as boolean;
  node.layers.mask = record.layers as number;
  node.visible = record.visible as boolean;
  node.castShadow = record.cast as boolean;
  node.receiveShadow = record.receive as boolean;
  node.frustumCulled = record.culled as boolean;
  node.renderOrder = record.order as number;
  node.userData = record.userData as Record<string, unknown>;
  for (const child of record.children as Node[]) node.add(child);
}

/** A codec of a kind of node: what every node carries and `own`, what it carries of its own. */
function nodeCodec<T extends Node>(tag: string, is: (value: object) => value is T, begin: () => T,
  own: {
    record(value: T, packer: Packer): Record<string, Packed>;
    fill(value: T, record: Record<string, Packed>): void;
  },
): Codec<T> {
  return {
    tag,
    is,
    record: (value, packer) => ({ ...nodeRecord(value, packer), ...own.record(value, packer) }),
    begin,
    fill(value, record) {
      own.fill(value, record);
      fillNode(value, record);
    },
  };
}

const nothingOwn = { record: () => ({}), fill: () => {} };

/** a mesh's own: its geometry and its material (or one a group) */
const meshOwn = {
  record: (mesh: Mesh, packer: Packer) => {
    if (mesh.onBeforeRender) throw new Error('a mesh with an onBeforeRender hook (a look\'s) can\'t cross');
    return { geometry: packer.pack(mesh.geometry, 'geometry'), material: packer.pack(mesh.material, 'material') };
  },
  fill: (mesh: Mesh, record: Record<string, Packed>) => {
    mesh.geometry = record.geometry as Geometry;
    mesh.material = record.material as Material;
  },
};

/** a point light's own: its colour, strength, reach and falloff, and its shadow's settings */
const pointLightOwn = {
  record: (light: PointLight) => ({
    color: light.color.toArray(),
    intensity: light.intensity,
    distance: light.distance,
    decay: light.decay,
    shadow: {
      intensity: light.shadow.intensity, bias: light.shadow.bias, normalBias: light.shadow.normalBias,
      radius: light.shadow.radius, mapSize: light.shadow.mapSize.toArray(), autoUpdate: light.shadow.autoUpdate,
      needsUpdate: light.shadow.needsUpdate, near: light.shadow.camera.near, far: light.shadow.camera.far,
      viewOrigin: light.shadow.viewOrigin?.toArray() ?? null,
    },
  }),
  fill: (light: PointLight, record: Record<string, Packed>) => {
    light.color.fromArray(record.color as number[]);
    light.intensity = record.intensity as number;
    light.distance = record.distance as number;
    light.decay = record.decay as number;
    const shadow = record.shadow as Record<string, Packed>;
    light.shadow.intensity = shadow.intensity as number;
    light.shadow.bias = shadow.bias as number;
    light.shadow.normalBias = shadow.normalBias as number;
    light.shadow.radius = shadow.radius as number;
    light.shadow.mapSize.fromArray(shadow.mapSize as number[]);
    light.shadow.autoUpdate = shadow.autoUpdate as boolean;
    light.shadow.needsUpdate = shadow.needsUpdate as boolean;
    light.shadow.camera.near = shadow.near as number;
    light.shadow.camera.far = shadow.far as number;
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.viewOrigin = shadow.viewOrigin ? new Vec3().fromArray(shadow.viewOrigin as number[]) : null;
  },
};

/** an instanced mesh's own: a mesh's, its instances' matrices and tints, and how many are drawn */
const instancedOwn = {
  record: (mesh: InstancedMesh, packer: Packer) => ({
    ...meshOwn.record(mesh, packer),
    instances: packer.pack(mesh.instanceMatrix, 'instanceMatrix'),
    tints: packer.pack(mesh.instanceColor, 'instanceColor'),
    count: mesh.count,
    reach: packer.pack(mesh.boundingSphere, 'boundingSphere'),
  }),
  fill: (mesh: InstancedMesh, record: Record<string, Packed>) => {
    meshOwn.fill(mesh, record);
    mesh.instanceMatrix = record.instances as InstancedAttribute;
    mesh.instanceColor = record.tints as InstancedAttribute | null;
    mesh.count = record.count as number;
    mesh.boundingSphere = record.reach as Sphere | null;
  },
};

/** whether `value` is exactly of `kind` (a subclass not listed has no codec, and is refused) */
const exactly = <T extends object>(kind: abstract new (...args: never[]) => T) =>
  (value: object): value is T => Object.getPrototypeOf(value) === kind.prototype;

const NODE_CODECS: Codec[] = [
  nodeCodec('InstancedMesh', exactly(InstancedMesh), () => new InstancedMesh(new Geometry(), new UnlitMaterial(), 0),
    instancedOwn),
  nodeCodec('Mesh', exactly(Mesh), () => new Mesh(), meshOwn),
  nodeCodec('PointLight', exactly(PointLight), () => new PointLight(), pointLightOwn),
  nodeCodec('Node', exactly(Node), () => new Node(), nothingOwn),
] as Codec[];

// ---- geometry ----

/** an attribute's record: its array (its buffer carried across), its items and how they're read */
function attributeRecord(attribute: Attribute): Record<string, Packed> {
  return {
    name: attribute.name, array: attribute.array, itemSize: attribute.itemSize, normalized: attribute.normalized,
    usage: attribute.usage,
    perMesh: attribute instanceof InstancedAttribute ? attribute.meshPerAttribute : null,
  };
}

/** an attribute made again from its record */
function attributeOf(record: Record<string, Packed>): Attribute {
  const array = record.array as Float32Array;
  const made = record.perMesh === null
    ? new Attribute(array, record.itemSize as number, record.normalized as boolean)
    : new InstancedAttribute(array, record.itemSize as number, record.normalized as boolean, record.perMesh as number);
  made.name = record.name as string;
  made.usage = record.usage as number;
  return made;
}

const GEOMETRY_CODECS: Codec[] = [
  { tag: 'InstancedAttribute', is: exactly(InstancedAttribute), record: attributeRecord, make: attributeOf },
  { tag: 'Attribute', is: exactly(Attribute), record: attributeRecord, make: attributeOf },
  {
    tag: 'Geometry',
    is: (value: object): value is Geometry => value instanceof Geometry,
    record: (geometry: Geometry, packer: Packer) => ({
      instanced: geometry instanceof InstancedGeometry ? geometry.instanceCount : null,
      name: geometry.name,
      type: geometry.type,
      parameters: packer.pack(geometry.parameters, 'parameters'),
      attributes: packer.pack(geometry.attributes, 'attributes'),
      morphs: packer.pack(geometry.morphAttributes, 'morphAttributes'),
      index: packer.pack(geometry.index, 'index'),
      groups: geometry.groups.map((group) => ({ ...group })),
      range: { ...geometry.drawRange },
      box: packer.pack(geometry.boundingBox, 'boundingBox'),
      sphere: packer.pack(geometry.boundingSphere, 'boundingSphere'),
      userData: packer.pack(geometry.userData, 'userData'),
    }),
    make: (record: Record<string, Packed>) => {
      const instanced = record.instanced as number | null;
      const geometry = instanced === null ? new Geometry() : new InstancedGeometry();
      if (geometry instanceof InstancedGeometry) geometry.instanceCount = instanced!;
      geometry.name = record.name as string;
      geometry.type = record.type as string;
      geometry.parameters = record.parameters as Record<string, unknown>;
      for (const [name, attribute] of Object.entries(record.attributes as Record<string, Attribute>)) {
        geometry.setAttribute(name, attribute);
      }
      Object.assign(geometry.morphAttributes, record.morphs);
      if (record.index) geometry.setIndex(record.index as Attribute);
      for (const group of record.groups as Geometry['groups']) {
        geometry.addGroup(group.start, group.count, group.materialIndex);
      }
      const range = record.range as Geometry['drawRange'];
      geometry.setDrawRange(range.start, range.count);
      geometry.boundingBox = record.box as Box3 | null;
      geometry.boundingSphere = record.sphere as Sphere | null;
      geometry.userData = record.userData as Record<string, unknown>;
      return geometry;
    },
  } as Codec<Geometry>,
] as Codec[];

// ---- materials and textures ----

/** a material's own colours and vectors past its watched fields, by its class: read and set through its accessors */
const MATERIAL_COLOURS: Record<string, readonly string[]> = {
  LitMaterial: ['color', 'emissive', 'sheenColor'],
  UnlitMaterial: ['color'],
  LookMaterial: [],
};

/** A codec of a kind of material: its watched fields (`FIELDS`: what it's drawn with, its maps packed), its
 *  colours, its name, its user data and its glow's scale; a look material's uniforms and defines too. */
function materialCodec<T extends Material>(tag: string, kind: new () => T): Codec<T> {
  const colours = MATERIAL_COLOURS[tag];
  return {
    tag,
    is: exactly(kind),
    record: (material, packer) => ({
      fields: packer.pack({ ...(material as unknown as { [FIELDS]: Record<string, unknown> })[FIELDS] }, 'fields'),
      colours: colours.map((name) => (material as unknown as Record<string, Color>)[name].toArray()),
      normalScale: material instanceof LitMaterial ? material.normalScale.toArray() : null,
      name: material.name,
      userData: packer.pack(material.userData, 'userData'),
      glowScale: material.glowScale,
      uniforms: material instanceof LookMaterial ? packer.pack(material.uniforms, 'uniforms') : null,
      defines: material instanceof LookMaterial ? { ...material.defines } : null,
    }),
    make: (record) => {
      const material = new kind();
      const fields = material as unknown as Record<string, unknown>;
      for (const [name, value] of Object.entries(record.fields as Record<string, unknown>)) fields[name] = value;
      colours.forEach((name, i) => (fields[name] as Color).fromArray((record.colours as number[][])[i]));
      if (material instanceof LitMaterial) material.normalScale.fromArray(record.normalScale as number[]);
      if (material instanceof LookMaterial) {
        material.uniforms = record.uniforms as LookMaterial['uniforms'];
        material.defines = record.defines as LookMaterial['defines'];
      }
      material.name = record.name as string;
      material.userData = record.userData as Record<string, unknown>;
      material.glowScale = record.glowScale as number;
      material.version = 0;
      return material;
    },
  };
}

/** what every texture carries past its picture, as `Texture.copy` copies it */
const TEXTURE_FIELDS = ['name', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'generateMipmaps', 'anisotropy',
  'colorSpace', 'flipY', 'format', 'type', 'premultiplyAlpha', 'unpackAlignment', 'rotation'] as const;

/** A codec of a kind of texture: its fields, its placement, its user data and its picture (packed: a canvas by the
 *  page's way of carrying canvases, `pictures` in pack.ts). */
function textureCodec<T extends Texture>(tag: string, kind: new () => T): Codec<T> {
  return {
    tag,
    is: exactly(kind),
    record: (texture, packer) => {
      const record: Record<string, Packed> = {};
      for (const field of TEXTURE_FIELDS) record[field] = texture[field];
      record.repeat = texture.repeat.toArray();
      record.offset = texture.offset.toArray();
      record.center = texture.center.toArray();
      record.userData = packer.pack(texture.userData, 'userData');
      record.image = packer.pack(texture.image, 'image');
      return record;
    },
    make: (record) => {
      const texture = new kind();
      const fields = texture as unknown as Record<string, unknown>;
      for (const field of TEXTURE_FIELDS) fields[field] = record[field];
      texture.repeat.fromArray(record.repeat as number[]);
      texture.offset.fromArray(record.offset as number[]);
      texture.center.fromArray(record.center as number[]);
      texture.userData = record.userData as Record<string, unknown>;
      texture.image = record.image as T['image'];
      texture.needsUpdate = true;
      return texture;
    },
  };
}

const MATERIAL_CODECS: Codec[] = [
  materialCodec('LitMaterial', LitMaterial),
  materialCodec('UnlitMaterial', UnlitMaterial),
  materialCodec('LookMaterial', LookMaterial),
  textureCodec('CanvasTexture', CanvasTexture),
  textureCodec('DataTexture', DataTexture),
  textureCodec('Texture', Texture),
] as Codec[];

// ---- classes of plain fields ----

/** A codec of a class whose instance is its own fields alone (none a closure, none a watched owner): made from its
 *  prototype and its fields as they were. */
export function plainClass<T extends object>(tag: string, kind: abstract new (...args: never[]) => T): Codec<T> {
  return {
    tag,
    is: exactly(kind),
    record: (value, packer) => packer.pack({ ...value }, tag) as Record<string, Packed>,
    make: (record) => Object.assign(Object.create(kind.prototype) as T, record),
  };
}

/** A codec of a rotation that may be watched (`Quat`, `Euler`: a node's own calls back to it as it changes): one
 *  unwatched, its callback the class's own do-nothing, crosses as its numbers and is made afresh; a watched one is its
 *  node's, packed with it, never alone. */
function rotationCodec<T extends { _onChangeCallback: () => void }>(tag: string, kind: new () => T): Codec<T> {
  const unwatched = new kind()._onChangeCallback;
  return {
    tag,
    is: (value): value is T => exactly(kind)(value) && (value as T)._onChangeCallback === unwatched,
    record: (value, packer) => {
      const { _onChangeCallback: _, ...fields } = value;
      return packer.pack(fields, tag) as Record<string, Packed>;
    },
    make: (record) => Object.assign(new kind(), record),
  };
}

const PLAIN_CODECS: Codec[] = ([
  ['Vec2', Vec2], ['Vec3', Vec3], ['Vec4', Vec4], ['Color', Color],
  ['Mat3', Mat3], ['Mat4', Mat4], ['Box2', Box2], ['Box3', Box3], ['Sphere', Sphere], ['Plane', Plane],
  ['Line3', Line3], ['Triangle', Triangle], ['Ellipse', Ellipse], ['Path', Path], ['Outline', Outline],
  ['CatmullRom3', CatmullRom3], ['Line3Curve', Line3Curve], ['Bezier2Curve3', Bezier2Curve3],
  ['Bezier3Curve3', Bezier3Curve3], ['Line2Curve', Line2Curve], ['Bezier2Curve2', Bezier2Curve2],
  ['Bezier3Curve2', Bezier3Curve2], ['Wall', Wall],
] as [string, abstract new (...args: never[]) => object][]).map(([tag, kind]) => plainClass(tag, kind));

/** Every codec, tried in this order: a class before the classes it derives from. */
const ROTATION_CODECS: Codec[] = [rotationCodec('Quat', Quat), rotationCodec('Euler', Euler)] as Codec[];

export const CODECS: readonly Codec[] = [
  ...NODE_CODECS, ...GEOMETRY_CODECS, ...MATERIAL_CODECS, ...ROTATION_CODECS, ...PLAIN_CODECS,
];

/** each codec by its tag */
export const CODEC_BY_TAG: ReadonlyMap<string, Codec> = new Map(CODECS.map((codec) => [codec.tag, codec]));
