// Shared brasswork for the square and cross boards. Each convex corner
// has a bronze shoe. The inside elbows of the cross have fluted fans.
import { CanvasTexture, LitMaterial, SRGBColorSpace, type Node } from '../engine/api/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { sphere } from '../engine/api/shapes/index.ts';
import { Facets } from './chessPieces';
import { gemCut, part, turned } from './decorKit';

const metal = (color: number) => new LitMaterial({
  color, metalness: .7, roughness: .66, envMapIntensity: .4,
});
const brass = metal(0xb58a48), antique = metal(0x6f4a26), recess = metal(0x2a1b14);
const jewel = (color: number) =>
  new LitMaterial({ color, roughness: .34, envMapIntensity: .5, flatShading: true });
const stones = [0xa62431, 0x285698, 0x167856, 0x8f9bad].map(jewel);
const pearl = jewel(0x9c8a72), onyx = jewel(0x28181a);

let lettering: LitMaterial | undefined;

// A single cut-out atlas leaves real wood showing between the brass marks.
// Each row is one chair's edge, with the three outlying files on either end.
function atlas() {
  if (lettering) return lettering;
  const c = canvasOf(1536, 512), g = ctx2d(c);
  const gold = g.createLinearGradient(0, 0, 1536, 0);
  for (let k = 0; k <= 16; k++) gold.addColorStop(k / 16, k % 2 ? '#8f6a37' : '#b8925a');
  g.font = 'bold 30px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let side = 0; side < 4; side++) {
    g.save();
    g.translate(0, 64 + 128 * side);
    for (let i = 0; i < 14; i++) {
      const index = side === 1 || side === 2 ? 13 - i : i;
      const x = 96 * i + 48;
      g.fillStyle = gold;
      g.fillText(side % 2 ? String(index + 1) : 'abcdefghijklmn'[index], x, 1);
      // A pair of tapered leaves between letters, with a fine gilt spine.
      for (const s of [-1, 1]) {
        g.save();
        g.translate(x, 0);
        g.scale(s, 1);
        g.fill(new Path2D('M18 0 Q25 -9 37 -6 Q30 -6 26 -2 L47 0 L26 2 Q30 6 37 6 Q25 9 18 0'));
        g.restore();
      }
    }
    g.restore();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  lettering = new LitMaterial({ map, alphaTest: .38, roughness: .8, envMapIntensity: .06 });
  return lettering;
}

function engravings(files: number, cell: number, end: number, half: number) {
  const inset = .012, flat = .0178;
  const f = new Facets();
  for (let side = 0; side < 4; side++) {
    const c = Math.cos(side * Math.PI / 2), s = Math.sin(side * Math.PI / 2);
    const stamp = (x: number, z: number, slot: number, r: number, px: number) => {
      const point = (a: number, b: number) => {
        // Crop the empty top and bottom of the atlas cell before turning the corners.
        const u = x + r * a, v = z + r * b * .45;
        return f.corner([c*u - s*v, flat, s*u + c*v], [0, 1, 0],
          [(slot + a * px) / 1536, 1 - (64 + 128 * side + b * px * .45) / 512]);
      };
      f.quad(point(-1,-1), point(1,-1), point(1,1), point(-1,1), [0,1,0]);
    };
    for (let i = 0; i < files; i++) {
      const x = (i - (files - 1) / 2) * cell;
      const outside = Math.abs(x) > half;
      // Short rails begin beyond the inside corner, so centre the inscription
      // in the exposed length of the rail rather than under the moulding.
      const shift = outside ? Math.sign(x) * inset : 0;
      // The far and left rails run backwards in the atlas. Skip n–i and
      // the corresponding ranks on an eight-file board.
      const tile = side === 1 || side === 2 ? i + 14 - files : i;
      stamp(x + shift, (outside ? half : end) + inset, 96*tile + 48, cell * 5/12, 45);
    }
  }
  return f.geometry();
}

// A continuous stepped lip. Sweep the cross instead of overlapping strips
// at the four internal corners. The lower bead projects past the hardwood.
function binding(g: Node, end: number, half: number) {
  const edge = (a: number, b: number, c: number, d: number, mat: LitMaterial) => {
    const f = new Facets();
    for (const sign of [-1, 1]) for (const across of [true, false]) {
      const n = Math.hypot(b-d, a-c);
      const normal = [across ? 0 : sign*(d-b)/n, (a-c)/n, across ? sign*(d-b)/n : 0] as const;
      const strip = (inn: number, out: number, z: number, dir: number) => {
        const v = (t: number, dx: number, y: number) => {
          const x = (t + dx * Math.sign(t)) * dir, p = (z + dx) * sign;
          return f.corner(across ? [x/1000, y/1000, p/1000] : [p/1000, y/1000, x/1000], normal, [0,0]);
        };
        f.quad(v(inn,a,b), v(out,a,b), v(out,c,d), v(inn,c,d), normal);
      };
      strip(-half, half, end, 1);
      if (end > half) for (const s of [-1,1]) strip(half, end, half, s);
    }
    part(g, f.geometry(), mat);
  };
  edge(23, .4, 25.2, 1.5, antique);
  edge(25.2, 1.5, 25.2, 3.1, brass);
  edge(25.2, 3.1, 24.95, 4.2, antique);
  edge(24.95, 4.2, 24.95, 6, recess);
  edge(24.95, 6, 23.8, 6.5, brass);
  edge(23.8, 11, 25.05, 11.6, antique);
  edge(25.05, 11.6, 25.05, 12.6, brass);
  edge(25.05, 12.6, 23.8, 13.2, antique);
}

// Concentric courses of scalloped metal. The flutes rise toward their
// centre line, catching the light independently as the camera turns.
function casting(g: Node, x: number, z: number, fan: boolean, sx = 1, sz = 1) {
  const sweep = fan ? Math.PI / 2 : Math.PI * 2, steps = fan ? 40 : 64;
  const course = (r: number, y: number, R: number, Y: number, mat: LitMaterial, flute = 0) => {
    const f = new Facets();
    const v = (i: number, radius: number, height: number) => {
      const a = i * sweep / steps, u = sx*Math.cos(a), w = sz*Math.sin(a);
      const wave = Math.sin(i * Math.PI / 8) ** 2;
      const d = radius * (fan ? 1 - .23*Math.sin(a*2) + .08*wave : 1 + .085*wave);
      const n = Math.hypot(y-Y, R-r);
      return f.corner([(x+u*d)/1000, (height + flute*wave)/1000, (z+w*d)/1000],
        [u*(y-Y)/n, (R-r)/n, w*(y-Y)/n], [0,0]);
    };
    for (let i=0; i<steps; i++) {
      const a = (i+.5) * sweep / steps;
      f.quad(v(i,r,y), v(i+1,r,y), v(i+1,R,Y), v(i,R,Y),
        [sx*Math.cos(a)*(y-Y), R-r, sz*Math.sin(a)*(y-Y)]);
    }
    part(g, f.geometry(), mat);
  };
  // The narrowest radius must enclose the diagonal of the lower bead.
  const size = fan ? 35 : 14.65;
  course(0, 17.85, size*.85, 17.85, recess);
  course(size*.85, 17.85, size*.92, 18.4, brass);
  course(size*.92, 18.4, size, 17, antique);
  course(size, 17, size, 15, antique);
  course(size, 15, size*1.025, 14.5, brass);
  course(size*1.025, 14.5, size*1.025, 13.5, brass);
  course(size*1.025, 13.5, size, 13, antique);
  course(size, 13, size, 6.5, recess);
  course(size, 6.5, size, 5, antique);
  for (let i = 4; i < steps; i += 8) {
    const a = i * sweep / steps;
    const r = size * (1.085 - (fan ? .23*Math.sin(a*2) : 0));
    const stud = sphere(.00155, 8, 5).scale(1,1.28,.68);
    part(g, stud, brass, [(x+sx*r*Math.cos(a))/1000, .00975, (z+sz*r*Math.sin(a))/1000],
      [0, Math.atan2(sx*Math.cos(a), sz*Math.sin(a)), 0]);
  }
  course(size, 5, size*1.025, 4, brass);
  course(size*1.025, 4, size*1.025, 2, antique);
  course(size*1.025, 2, size*.96, .3, brass);
  course(size*.96, .3, size*.96, 0, recess);
  // Raised leaves sit in dark channels. Their fold runs down the middle
  // and the two facets catch the lamp differently from opposing seats.
  const leaves = new Facets();
  for (let i = 4; i < steps; i += 8) {
    const a = i * sweep / steps;
    const length = size * (fan ? 1 - .23*Math.sin(a*2) : 1);
    const v = (angle: number, d: number, h: number, tilt: number) => {
      const u = a + angle*sweep/steps;
      return leaves.corner([(x + sx*length*d*Math.cos(u))/1000, h/1000, (z + sz*length*d*Math.sin(u))/1000],
        [-sx*tilt*Math.sin(a), .8, sz*tilt*Math.cos(a)], [0,0]);
    };
    for (const side of [-1,1]) {
      const base = v(0, fan ? .08 : .48, 17.7, side*.6);
      const fold = v(0,.69,19.8,side*.6);
      const edge = v(side*3,.69,17.65,side*.6);
      const tip = v(0,.88,17.7,side*.6);
      leaves.triangle(base, fold, edge, [0,1,0]);
      leaves.triangle(fold, edge, tip, [0,1,0]);
    }
  }
  part(g, leaves.geometry(), brass);
  if (fan) {
    // The radial ends disappear inside the neighbouring rails below
    // their shoulders. Cap the short exposed edge of the raised fan.
    for (const edge of [0, steps]) {
      const f = new Facets(), normal = [edge ? -sx : 0, 0, edge ? 0 : -sz] as const;
      const v = (d: number, y: number) => f.corner([(x+(edge ? 0 : sx*d))/1000, y/1000,
        (z+(edge ? sz*d : 0))/1000], normal, [0,0]);
      f.quad(v(0,16), v(size,16), v(size,17.1), v(0,18), normal);
      part(g, f.geometry(), antique);
    }
  }
}

export function fittings(g: Node, cell: number, files: 8 | 14) {
  const cross = files === 14;
  const end = cell * files / 2, half = cell * 4;
  part(g, engravings(files, cell, end, half), atlas());
  // Castings and bead sections below are in millimetres.
  corners(g, end * 1000, half * 1000, cross);
}

function corners(g: Node, end: number, half: number, cross: boolean) {
  binding(g,end,half);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (cross) casting(g, sx*(half+19), sz*(half+19), true, sx, sz);
    for (const across of [true, false]) {
      if (!cross && !across) continue;
      const x = sx*((across ? half : end) + 15.4), z = sz*((across ? end : half) + 15.4);
      casting(g,x,z,false);
      const army = across ? (sz > 0 ? 0 : 2) : (sx > 0 ? 3 : 1);
      const stone = cross ? stones[army] : sz > 0 ? pearl : onyx;
      const centre: [number, number, number] = [x/1000, .018, z/1000];
      part(g, turned([[.008,0],[.008,.0008],[.0072,.0016],[.0065,.0016],[.006,.0026],[0,.0026]], 16), brass, centre);
      part(g, gemCut(.0055), stone, [centre[0], .0208, centre[2]], [0,Math.PI/8,0]);
      for (let j=0; j<8; j++) {
        const a = Math.PI/4 * (j+.5);
        part(g, sphere(.0009, 8, 4), antique, [centre[0]+.0094*Math.cos(a),.01955,centre[2]+.0094*Math.sin(a)]);
      }
    }
  }
}
