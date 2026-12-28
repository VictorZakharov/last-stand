// The royal garden's butterflies, by day: each flutters from flower to flower, rests on one with its wings slowly opening
// and closing, and is off again when the hero comes near; and by night, fireflies drifting over the beds in their place.
import {
  CanvasTexture, Color, DoubleSide, InstancedMesh, LitMaterial, Mat4, Node, Quat, SRGBColorSpace, UnlitMaterial, Vec3, Euler,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, mulberry, TAU } from '../../util';

const COUNT = 48, FIREFLIES = 40;
/** a wing's length (m), larger than life: they're seen from the game's top view */
const WING = 0.125;
const HUES = [0xf08a24, 0xf4d23c, 0x5fa8ee, 0xbfb8a6, 0xc85a9a, 0x7fd0c0];
/** he's fled from within this (m); their pace (m/s) and how long one rests (s) */
const SHY = 1.6, PACE = 1.5, RESTS = 7;

export interface Butterflies {
  update(dt: number, t: number, hero: { x: number; z: number }): void;
  /** how much of the day's light there is (0 by night to 1) */
  hour(day: number): void;
}

/** A wing's picture: pale, for each one's own colour, with a dark edge, veins and spots. */
function wingMap(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  // (its root at the left's middle: a fore wing up and out, a hind wing under it)
  const wing = (inset: number, fill: string): void => {
    g.fillStyle = fill;
    for (const [x, y, w, h, turn] of [[56, 42, 60, 32, -0.5], [42, 90, 45, 27, 0.6]]) {
      g.beginPath();
      g.ellipse(x, y, w - inset, h - inset, turn, 0, TAU);
      g.fill();
    }
  };
  wing(0, '#17120f');
  wing(7, '#ffffff');
  g.strokeStyle = 'rgba(30,20,15,.7)';
  g.lineWidth = 2;
  for (const [x, y] of [[118, 14], [122, 34], [100, 60], [86, 112], [60, 118]]) {
    g.beginPath();
    g.moveTo(0, 66);
    g.lineTo(x - 14, y);
    g.stroke();
  }
  // (half its body and a feeler along the root, the other wing's making it whole)
  g.fillStyle = g.strokeStyle = '#17120f';
  g.beginPath();
  g.ellipse(0, 66, 8, 34, 0, 0, TAU);
  g.fill();
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(1, 34);
  g.quadraticCurveTo(4, 14, 16, 4);
  g.stroke();
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

interface Flyer { at: Vec3; from: Vec3; to: Vec3; flown: number; takes: number; rests: number; facing: number; phase: number }

/** The garden's butterflies and fireflies in `parent`, over the flowers at `spots`. */
export function buildButterflies(parent: Node, spots: readonly (readonly [number, number, number])[]): Butterflies {
  const rng = mulberry(97);
  const spot = (): Vec3 => new Vec3(...spots[Math.floor(rng() * spots.length)]);
  const wings = new InstancedMesh(shapes.plane(WING, WING * 1.25).rotateX(-Math.PI / 2).translate(WING / 2, 0, 0),
    new LitMaterial({ map: wingMap(), alphaTest: 0.4, side: DoubleSide, roughness: 0.8 }), COUNT * 2);
  wings.name = 'butterflies';
  wings.frustumCulled = false;
  const colour = new Color();
  const flyers = Array.from({ length: COUNT }, (_, k): Flyer => {
    colour.set(HUES[k % HUES.length]);
    wings.setColorAt(k * 2, colour);
    wings.setColorAt(k * 2 + 1, colour);
    const at = spot();
    return { at, from: at.clone(), to: at.clone(), flown: 1, takes: 1, rests: rng() * RESTS, facing: rng() * TAU, phase: rng() * TAU };
  });
  const lights = new InstancedMesh(shapes.sphere(0.022, 6, 5), new UnlitMaterial({ color: new Color(0xd8ff6a).multiplyScalar(2) }), FIREFLIES);
  lights.name = 'fireflies';
  lights.frustumCulled = false;
  lights.visible = false;
  const homes = Array.from({ length: FIREFLIES }, () => spot().add(new Vec3(0, 0.5 + rng() * 1.1, 0)));
  parent.add(wings, lights);

  const place = new Mat4(), turn = new Quat(), angles = new Euler(), size = new Vec3(), point = new Vec3();
  const off = (one: Flyer): void => {
    one.from.copy(one.at);
    // (mostly to a flower near by)
    for (let tries = 0; tries < 6; tries++) {
      one.to.copy(spot());
      if (one.to.distanceTo(one.at) < 9) break;
    }
    one.flown = 0;
    one.takes = Math.max(1.2, one.to.distanceTo(one.from) / PACE);
  };

  function fly(dt: number, t: number, hero: { x: number; z: number }): void {
    flyers.forEach((one, k) => {
      const resting = one.flown >= 1;
      let open: number;
      if (resting) {
        one.rests -= dt;
        const near = Math.hypot(hero.x - one.at.x, hero.z - one.at.z) < SHY;
        if (one.rests < 0 || near) {
          off(one);
          one.rests = RESTS * (0.4 + rng());
        }
        open = 0.75 + 0.6 * Math.sin(t * 1.9 + one.phase);
      } else {
        one.flown = Math.min(1, one.flown + dt / one.takes);
        const share = one.flown, ease = share * share * (3 - 2 * share);
        const loose = Math.sin(Math.PI * share);
        const x = one.at.x, z = one.at.z;
        one.at.lerpVectors(one.from, one.to, ease);
        // (never straight: up over the beds, and tumbling as it goes)
        one.at.x += 0.45 * loose * Math.sin(t * 3.1 + one.phase);
        one.at.z += 0.45 * loose * Math.cos(t * 2.6 + one.phase * 2);
        one.at.y += loose * (0.85 + 0.16 * Math.sin(t * 9 + one.phase));
        const dx = one.at.x - x, dz = one.at.z - z;
        if (Math.hypot(dx, dz) > 1e-4) {
          const wanted = Math.atan2(dx, dz);
          one.facing += Math.atan2(Math.sin(wanted - one.facing), Math.cos(wanted - one.facing)) * Math.min(1, dt * 5);
        }
        open = 0.35 + 0.95 * Math.sin(t * 24 + one.phase);
      }
      point.copy(one.at);
      point.y += 0.03;
      for (const side of [0, 1]) {
        angles.set(0, one.facing + side * Math.PI, clamp(open, -0.7, 1.45), 'YXZ');
        // (the far wing is the near one turned about: mirrored, so its fore edge leads too)
        size.set(1, 1, side ? -1 : 1);
        wings.setMatrixAt(k * 2 + side, place.compose(point, turn.setFromEuler(angles), size));
      }
    });
    wings.instanceMatrix.needsUpdate = true;
  }

  function glow(t: number): void {
    homes.forEach((home, k) => {
      point.set(home.x + 1.1 * Math.sin(t * 0.31 + k), home.y + 0.3 * Math.sin(t * 0.7 + k * 2.1), home.z + 1.1 * Math.cos(t * 0.27 + k * 1.7));
      // (each lit and dim in its own time, slowly)
      size.setScalar(Math.max(0.001, Math.sin(t * 0.9 + k * 2.4)));
      lights.setMatrixAt(k, place.compose(point, turn.identity(), size));
    });
    lights.instanceMatrix.needsUpdate = true;
  }

  fly(0, 0, { x: 0, z: 0 });
  return {
    update(dt, t, hero) {
      if (wings.visible) fly(dt, t, hero);
      if (lights.visible) glow(t);
    },
    hour(day) {
      wings.visible = day > 0.25;
      lights.visible = day <= 0.25;
    },
  };
}
