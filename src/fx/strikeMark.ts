// What shows where a weapon lands: a slash of light along the way the blade went, splinters thrown on ahead of it, and
// sparks that carry on the blow's way and fall. It was a flower of twelve spokes, the same for every weapon and way
// (from the owner: "visual effects from strikes are not triple A, they look a bit like slop"). A mace's is a
// burst, longest ahead, in a puff of dust. The mark is a mesh a form, turned to the eye round the blow's own way; each form has a few
// shapes, so no two blows in a row look alike.
import { floats, Geometry, Mat4, Mesh, Vec3, type Node } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { mulberry, rand } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { col, debris, particles, smokePuff } from './particles';

export type MarkForm = 'cut' | 'crush';

export const STRIKE_MARK = tunable('strikeMark', {
  /** how long it's seen (s), how much of its length it opens with, and how bright */
  life: 0.13, opens: 0.35, light: 1,
  /** ...and how much of that through his eyes: with the wound under them, a chain's marks flashed three times a second */
  eyes: 0.45,
  /** sparks a mark of size 1 throws, how fast (m/s), and how wide of the blow's way (0: along it) */
  sparks: 16, speed: 7.5, spread: 0.42,
});
/** the shapes made of each form, and how many marks are drawn at once at the most (a sweep through a whole wave) */
const SHAPES = 4, MOST = 8;

const made = new Map<string, Geometry>();

/** A form's mesh: x along the blow, y across it, flat. Its colours are its light, bright along each ray's middle. */
function shapeOf(form: MarkForm, which: number): Geometry {
  const key = `${form} ${which}`, old = made.get(key);
  if (old) return old;
  const random = mulberry(97 + which * 31 + (form === 'crush' ? 7 : 0));
  const xyz: number[] = [], rgb: number[] = [], index: number[] = [];
  const ray = (from: [number, number], to: [number, number], wide: number, light: number, bend = 0, fat = 0.5): void => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]], long = Math.hypot(dx, dy) || 1, parts = 10;
    for (let j = 0; j <= parts; j++) {
      const t = j / parts, k = xyz.length / 3;
      const bow = Math.sin(t * Math.PI) * bend, w = wide * Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(fat))) ** 0.8;
      const x = from[0] + dx * t - dy / long * bow, y = from[1] + dy * t + dx / long * bow;
      for (const side of [-1, 0, 1]) {
        xyz.push(x - dy / long * w * side, y + dx / long * w * side, 0);
        const power = side ? 0 : light * (0.35 + 0.65 * Math.sin(t * Math.PI));
        rgb.push(power, power, power);
      }
      if (j) for (let n = k; n < k + 2; n++) index.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
    }
  };
  if (form === 'cut') {
    // (the slash, its glow round it, and a second line just off it: short, for the weapon's trail tells the cut. Longer and
    // brighter than the trail, it was a star laid over it)
    const bend = (random() - 0.5) * 0.14;
    ray([-0.5, 0], [0.8, 0], 0.13, 0.5, bend, 0.45);
    ray([-0.6, 0], [0.9, 0], 0.032, 3.2, bend, 0.45);
    const off = (random() < 0.5 ? -1 : 1) * (0.07 + random() * 0.05);
    ray([-0.2, off], [0.6, off * 1.7], 0.013, 1.8, bend);
  }
  // (the splinters: on ahead of a cut, all round a crush but longest ahead)
  const count = form === 'cut' ? 9 : 22;
  for (let i = 0; i < count; i++) {
    const wide = form === 'cut' ? 0.6 : Math.PI;
    const way = form === 'cut' ? (random() - 0.5) * 2 * wide : (i + random() * 0.8) / count * 2 * wide;
    const ahead = 0.5 + 0.5 * Math.cos(way), from = 0.1 + random() * 0.22;
    const long = (0.12 + 0.62 * random() ** 1.6) * (form === 'cut' ? 0.6 : 0.45 + 0.65 * ahead);
    ray([Math.cos(way) * from, Math.sin(way) * from], [Math.cos(way) * (from + long), Math.sin(way) * (from + long)],
      (0.009 + random() * 0.011) * (form === 'cut' ? 0.6 : 2.4), 2.6, 0, form === 'cut' ? 0.3 : 0.2);
  }
  // (a crush's weight: a few broad short blades of light at its middle, or it was a star of needles)
  if (form === 'crush') for (let i = 0; i < 7; i++) {
    const way = (i + random() * 0.7) / 7 * Math.PI * 2, long = 0.26 + 0.2 * random();
    ray([0, 0], [Math.cos(way) * long, Math.sin(way) * long], 0.06 + random() * 0.03, 1.3, 0, 0.35);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(xyz, 3));
  g.setAttribute('color', floats(rgb, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.userData.shared = true;
  made.set(key, g);
  return g;
}

/** A mark's mesh, unlit until it's posed (also the boot's warm-up's). */
export function markMesh(form: MarkForm, colour: number, which = 0): Mesh<Geometry, ReturnType<typeof additive>> {
  const material = additive(colour, 1, 0);
  material.vertexColors = true;
  const mesh = new Mesh(shapeOf(form, which), material);
  mesh.name = `strike ${form}`;
  return mesh;
}

/** Every mark there is, for the loading screen's warm-up: made at the first blow, it was the slowest frame of the fight. */
export function strikeMarkSamples(): Mesh[] {
  const forms: MarkForm[] = ['cut', 'crush'];
  return forms.flatMap((form) => Array.from({ length: SHAPES }, (_, which) => markMesh(form, 0xffcd7e, which)));
}

export interface Struck {
  form: MarkForm;
  /** where it landed and the way the weapon went (a unit vector) */
  at: Vec3;
  way: Vec3;
  /** the line it cuts over the body (`cutLine`), if not the way it went: the slash lies along it */
  line?: Vec3;
  colour: number;
  /** 1 a quick one-handed cut's */
  size: number;
  /** the body or joint struck: the mark goes with it */
  on?: Node;
  /** the light of what's thrown off, and the colour of its chips (none: no chips) */
  chips?: number;
  /** how much dust a crush throws, of its own (1; a flurry's less, or it hangs in a cloud that hides them) */
  dust?: number;
}

const _eye = new Vec3(), _along = new Vec3(), _across = new Vec3(), _out = new Vec3(), _turn = new Mat4();
let shown = 0, last = 0;

/** Sparks on the blow's way from `at`, `count` of them. */
function throwSparks(at: Vec3, way: Vec3, colour: number, count: number, size: number, wide: number): void {
  const hot = col(colour, 3.4), cold = col(0xff4a0c, 0.5);
  for (let i = 0; i < count; i++) {
    // (most near the blow's way and fast, a few astray and slow)
    const stray = Math.random() ** 1.7 * wide, speed = STRIKE_MARK.speed * rand(0.35, 1.25) * (1 - stray * 0.45);
    const side = (): number => (Math.random() - 0.5) * 2 * stray;
    particles.glow.spawn({
      x: at.x, y: at.y, z: at.z,
      vx: (way.x + side()) * speed, vy: (way.y + side()) * speed + rand(0.2, 2.4), vz: (way.z + side()) * speed,
      life: rand(0.18, 0.55), size: rand(0.022, 0.06) * size, sizeEnd: 0.004, color: hot, colorEnd: cold, gravity: 13, drag: 2.2,
    });
  }
}

/** A blow shown where it landed. */
export function strikeMark({ form, at, way, line, colour, size, on, chips, dust = 1 }: Struck): void {
  if (shown >= MOST) return;
  const crushed = form === 'crush';
  throwSparks(at, way, colour, Math.round(STRIKE_MARK.sparks * Math.min(2.2, size)), Math.min(1.5, 0.8 + size * 0.3),
    STRIKE_MARK.spread * (crushed ? 2.2 : 1));
  const seen = G.player?.eyes ? STRIKE_MARK.eyes : 1;
  // (one soft flash behind it, gone in a few frames)
  particles.glow.spawn({ x: at.x, y: at.y, z: at.z, life: 0.09, age: 0.01, size: 0.75 * size, sizeEnd: 0.3 * size, color: col(colour, 0.5 * seen) });
  if (crushed) {
    for (let i = 0; i < Math.round(dust * (4 + Math.round(3 * size))); i++) {
      const speed = rand(1, 5);
      particles.smoke.spawn({ x: at.x, y: at.y, z: at.z, vx: way.x * speed + rand(-1, 1), vy: way.y * speed * 0.4 + rand(-0.2, 1), vz: way.z * speed + rand(-1, 1),
        life: rand(0.35, 0.65), size: 0.16 * size, sizeEnd: 0.6 * size, color: col(0xa79a86), alpha: 0.28, drag: 4 });
    }
  }
  if (chips !== undefined) {
    for (let i = 0; i < 3 + Math.round(2 * size); i++) {
      const speed = rand(1.5, 5);
      particles.smoke.spawn({ x: at.x, y: at.y, z: at.z, vx: way.x * speed + rand(-1.2, 1.2), vy: rand(0.5, 3.5), vz: way.z * speed + rand(-1.2, 1.2),
        life: rand(0.4, 0.8), size: rand(0.025, 0.07), sizeEnd: 0.03, color: col(chips), alpha: 1, gravity: 16, drag: 0.6 });
    }
  }
  last = (last + 1 + Math.floor(Math.random() * (SHAPES - 1))) % SHAPES;
  const mesh = markMesh(form, colour, last), flipped = Math.random() < 0.5 ? -1 : 1;
  const from = on?.getWorldPosition(new Vec3()), now = new Vec3(), place = at.clone(), along = (line ?? way).clone().normalize();
  shown++;
  G.scene.add(mesh);
  let gone = 0;
  const pose = (): void => {
    const t = Math.min(1, gone / STRIKE_MARK.life), open = 1 - (1 - Math.min(1, t * 2.6)) ** 3;
    if (on && from) place.copy(at).add(on.getWorldPosition(now).sub(from));
    // (flat to the eye, as far as the blow's way lets it turn: struck straight at or from the eye, it is seen aslant)
    _eye.subVectors(G.camera.position, place).normalize();
    _along.copy(along).addScaledVector(_eye, -along.dot(_eye) * 0.6).normalize();
    _across.crossVectors(_eye, _along).normalize();
    _out.crossVectors(_along, _across);
    mesh.quaternion.setFromRotationMatrix(_turn.makeBasis(_along, _across, _out));
    mesh.position.copy(place).addScaledVector(_eye, 0.12 * size);
    const long = size * 0.72 * (STRIKE_MARK.opens + (1 - STRIKE_MARK.opens) * open);
    mesh.scale.set(long, flipped * (crushed ? long : size * 0.72 * (1 - 0.8 * t * t)), 1);
    mesh.material.opacity = STRIKE_MARK.light * seen * (1 - t) ** 1.4;
  };
  pose();
  addEffect({
    update(dt) { gone += dt; pose(); return gone < STRIKE_MARK.life; },
    dispose() { shown--; G.scene.remove(mesh); mesh.material.dispose(); },
  });
}

/** A heavy blow come down on the ground: dust driven out low all round it, and chips of stone. (Not the shockwave's ring:
 *  flat and even, it read as a hoop laid on the paving.) */
export function groundStruck(x: number, z: number, size: number): void {
  const y = groundHeight(x, z);
  const puffs = Math.round(18 * size), turned = rand(0, 6.28);
  for (let i = 0; i < puffs; i++) {
    const round = turned + (i + rand(-0.4, 0.4)) / puffs * Math.PI * 2, out = rand(5, 9) * size, sin = Math.sin(round), cos = Math.cos(round);
    particles.smoke.spawn({ x: x + sin * 0.3 * size, y: y + 0.1, z: z + cos * 0.3 * size, vx: sin * out, vy: rand(0.1, 0.5), vz: cos * out,
      life: rand(0.45, 0.8), size: 0.22 * size, sizeEnd: rand(0.7, 1.1) * size, color: col(0x8d8272), alpha: 0.32, drag: 5 });
  }
  smokePuff({ x, y: y + 0.05, z }, { count: Math.round(7 * size), color: 0x6b6256, alpha: 0.3, size: 0.45 * size, sizeEnd: 1.5 * size, life: 0.75, speed: 2.4, rise: 0.5 });
  debris({ x, y, z }, { count: Math.round(8 * size), color: 0x5c554b, speed: 3.2, size: 0.07, life: 0.7, ground: y });
}
