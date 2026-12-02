// What Odo's jewellery is made of (world/decor/: the rings, the brooch, the amulet): a ring as a jeweller makes one,
// a faceted stone with depth, a twisted rope moulding, and satin metals for the fine work. Each piece's tiny parts were
// beads and balls of polished metal, and every one caught the room's fire and bloomed: from play, Kenneth's sapphire
// ring read as "a flower or lollipop on a stick", its band seen edge on, its tray's rim a string of fairy lights.
import { Attribute, Geometry, LitMaterial, Material, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { line, part, turned } from './decorKit';

/** The satin metals: gold, silver and brass for fine work, brushed silver for plate under it. */
interface Satin { gold: LitMaterial; silver: LitMaterial; brass: LitMaterial; brushed: LitMaterial }

let satin: Satin | null = null;
/** Gold and silver for the fine work, satin-polished: polished as the curios' plate is, every bead, link and claw
 *  bloomed into a point of light by the fire; `brushed` for plate under them (a dish, a tray), whose rim caught the
 *  fire as a line of light round it; `brass` for a stand or a box's body, turned and polished, which bloomed whole on
 *  the mantel over the hearth. */
export function satinMetals(): Satin {
  return (satin ??= {
    gold: new LitMaterial({ color: 0xe8b850, metalness: 1, roughness: 0.42, envMapIntensity: 1.05 }),
    silver: new LitMaterial({ color: 0xd8dce4, metalness: 1, roughness: 0.42, envMapIntensity: 1.05 }),
    brass: new LitMaterial({ color: 0xc89a50, metalness: 1, roughness: 0.5, envMapIntensity: 0.9 }),
    brushed: new LitMaterial({ color: 0xb8bcc4, metalness: 0.9, roughness: 0.62, envMapIntensity: 0.8 }),
  });
}

/** A cut stone `r` across its girdle (`long` times that along x: an oval), its table along +y: a brilliant's crown
 *  of two rows of facets over a deep pavilion to a point, each facet flat. */
export function brilliant(r: number, long = 1, sides = 16): Geometry {
  return turned([
    [0, -r * 0.86], [r * 0.55, -r * 0.46], [r, -r * 0.03], [r, r * 0.03], [r * 0.82, r * 0.2], [r * 0.58, r * 0.34],
    [0, r * 0.34],
  ], sides).scale(long, 1, 1).toNonIndexed();
}

/** A ring of `sides` round a circle of radius `R` in the xy plane (its axis z), its section by `section(at, around)`
 *  (`at` the angle round the ring from its top, `around` round the section from its outside): [out from the ring's
 *  middle, along z] in metres. Wound outward. */
export function hoopOf(R: number, rounds: number, sides: number,
  section: (at: number, around: number) => [number, number]): Geometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rounds; i++) {
    const at = (i / rounds) * Math.PI * 2;
    const outX = Math.sin(at), outY = Math.cos(at);
    for (let k = 0; k <= sides; k++) {
      const [out, along] = section(at, (k / sides) * Math.PI * 2);
      positions.push(outX * (R + out), outY * (R + out), along);
    }
  }
  const across = sides + 1;
  for (let i = 0; i < rounds; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * across + k, b = a + across;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** A ring's shape (m): its inside radius, its band's thickness and width at the back, how much narrower its shoulders
 *  grow towards the setting, the stone's radius and its length over its width, its claws, a halo of seed pearls. */
export interface RingShape {
  inside: number; thick: number; wide: number; taper: number;
  stone: number; long: number; claws: number; pearls: number;
}

/** A ring as a jeweller makes one, in `g` with its band's middle at its origin, round the z axis (seen whole from +z),
 *  the setting at its top: the band a polished D in section, round outside and flatter in, narrowing up its shoulders
 *  to the setting; a gallery ring under the stone, claws from the shoulders up past it bent over its girdle; the stone
 *  faceted, its table up; `pearls` seed pearls round its girdle. */
export function jewellersRing(g: Node, o: RingShape, metal: Material, stone: Material, pearl: Material): void {
  const shoulder = (at: number): number => 1 - o.taper * Math.exp(-((at / 0.9) ** 2));
  part(g, hoopOf(o.inside, 72, 14, (at, around) => {
    const across = Math.cos(around);
    const wide = (o.wide / 2) * shoulder(at);
    // (round on the outside, a flatter curve in)
    const out = (o.thick / 2) * (1 + across * (across > 0 ? 1 : 0.55));
    return [out, wide * Math.sin(around)];
  }), metal);
  const top = o.inside + o.thick;
  // (the stone's girdle over the band's top by most of its pavilion, the gallery under it)
  const girdle = top + o.stone * 0.72;
  part(g, brilliant(o.stone, o.long), stone, [0, girdle, 0]);
  const gallery = girdle - o.stone * 0.42;
  const galleryR = o.stone * 0.58;
  part(g, shapes.torus(galleryR, o.thick * 0.22, 6, 20).rotateX(Math.PI / 2).scale(o.long, 1, 1), metal, [0, gallery, 0]);
  const claw = o.thick * 0.2;
  for (let k = 0; k < o.claws; k++) {
    const a = (k + 0.5) * (Math.PI * 2 / o.claws);
    const sx = Math.sin(a), sz = Math.cos(a);
    const foot: [number, number, number] = [sx * o.thick * 0.6, top - o.thick * 0.3, sz * o.wide * 0.25];
    const mid: [number, number, number] = [sx * galleryR * o.long, gallery, sz * galleryR];
    const lip: [number, number, number] = [sx * o.stone * 1.04 * o.long, girdle + o.stone * 0.08, sz * o.stone * 1.04];
    const over: [number, number, number] = [sx * o.stone * 0.86 * o.long, girdle + o.stone * 0.24, sz * o.stone * 0.86];
    line(g, foot, mid, claw, metal, 6);
    line(g, mid, lip, claw, metal, 6);
    line(g, lip, over, claw * 0.85, metal, 6);
    part(g, shapes.sphere(claw * 1.05, 6, 5), metal, over);
  }
  for (let k = 0; k < o.pearls; k++) {
    const a = (k / o.pearls) * Math.PI * 2;
    const at = o.stone * 1.24;
    part(g, shapes.sphere(o.stone * 0.15, 8, 6), pearl,
      [Math.sin(a) * at * o.long, girdle - o.stone * 0.12, Math.cos(a) * at]);
  }
}

/** A twisted rope moulding: two strands wound round each other along a circle of radius `R` (`long` times that
 *  along x: an oval) in the xz plane, the rope `r` thick; built at the origin. */
export function rope(R: number, r: number, long = 1, twists = Math.round(R / r) * 2): Geometry {
  const strand = r * 0.55;
  const rounds = twists * 6, sides = 8;
  const parts: Geometry[] = [];
  for (const phase of [0, Math.PI]) {
    const positions: number[] = [];
    const index: number[] = [];
    const centre = new Vec3(), out = new Vec3(), up = new Vec3(0, 1, 0);
    for (let i = 0; i <= rounds; i++) {
      const at = (i / rounds) * Math.PI * 2;
      const turn = at * twists + phase;
      out.set(Math.sin(at), 0, Math.cos(at));
      const wound = r * 0.45;
      centre.set(Math.sin(at) * R * long, 0, Math.cos(at) * R).addScaledVector(out, Math.cos(turn) * wound)
        .addScaledVector(up, Math.sin(turn) * wound);
      for (let k = 0; k <= sides; k++) {
        const around = (k / sides) * Math.PI * 2;
        positions.push(centre.x + (out.x * Math.cos(around)) * strand, centre.y + Math.sin(around) * strand,
          centre.z + (out.z * Math.cos(around)) * strand);
      }
    }
    const across = sides + 1;
    for (let i = 0; i < rounds; i++) {
      for (let k = 0; k < sides; k++) {
        const a = i * across + k, b = a + across;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new Geometry();
    geo.setAttribute('position', new Attribute(new Float32Array(positions), 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    parts.push(geo);
  }
  const both = new Geometry();
  const a = parts[0].attributes.position.array as Float32Array, b = parts[1].attributes.position.array as Float32Array;
  const joined = new Float32Array(a.length + b.length);
  joined.set(a);
  joined.set(b, a.length);
  both.setAttribute('position', new Attribute(joined, 3));
  const offset = a.length / 3;
  const first = Array.from(parts[0].index!.array as ArrayLike<number>);
  const second = Array.from(parts[1].index!.array as ArrayLike<number>, (v) => v + offset);
  both.setIndex([...first, ...second]);
  both.computeVertexNormals();
  for (const geo of parts) geo.dispose();
  return both;
}
