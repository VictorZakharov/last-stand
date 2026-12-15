// Three scored country loaves and a plait of three continuous strands.
import { LitMaterial, floats, type Node } from '../engine/api/index.ts';
import { sphere } from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { group, part, tau, type Paint } from './joineryKit';

function baked() {
  const c = ctx2d(canvasOf(384));
  let seed = 527;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  c.fillStyle = '#fff4e6';
  c.fillRect(0, 0, 384, 384);
  // Scorched blisters with a light lip, and a dusting of flour.
  for (let i = 0; i < 18000; i++) {
    const x = 384 * rand(), y = 384 * rand(), r = .42 + rand() ** 6 * 1.8;
    c.fillStyle = i % 3 ? '#7e360b45' : '#6b32147d';
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
    c.fillStyle = '#fffdeaac';
    c.fillRect(x - r, y - r, 1.4 * r, r);
  }
  return new LitMaterial({ vertexColors: true, roughness: .76, map: textureFromCanvas(c.canvas, true) });
}

let crust: LitMaterial | undefined;
const bell = (u: number) => Math.exp(-u * u);

export function bread(g: Node, m: Paint) {
  const mat = crust ??= baked();
  for (let k = 0; k < 3; k++) {
    const loaf = group(g, -.493 + k * .166, .859, .015);
    loaf.rotation.y = (k - 1) * .042;
    const length = [.218, .268, .207][k];
    const body = sphere(1, 32, 64), p = body.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const t = -p.getY(i), a = (i % 33 / 32 - .25) * tau;
      const x = Math.sin(a), y = Math.cos(a);
      const swell = Math.max(0, 1 - t * t) ** .37 * (1 + .028 * Math.sin(14 * t + k + x * 3) + .018 * Math.cos(7 * a + 24 * t));
      // A slash opens as the dough rises, lifting a toasted ear on one side.
      const pitch = k === 1 ? .43 : .54;
      const u = t - .23 * x + .02 * Math.sin(5 * a + k) + (k === 1 ? pitch / 2 : 0);
      const d = u - Math.round(u / pitch) * pitch;
      const fade = Math.max(0, y) ** 2 * Math.min(1, (1 - Math.abs(t)) * 4);
      const cut = bell(d / .09) * fade, ear = bell((d + .115) / .062) * fade;
      const height = .088 * y * swell - .014 * cut + .011 * ear;
      p.setXYZ(i, .081 * swell * x, Math.max(-.063, height), t * length);
      const gold = (.58 + .22 * y + .09 * Math.sin(a * 6 + k + t * 11) + .05 * Math.sin(i * 41)) * (1 - .48 * ear);
      const flour = .19 * bell((Math.abs(x) - .75) / .18) * Math.max(0, y) * (1 + Math.cos(i * 147));
      colors.push(gold + cut * .39 + flour, gold * .31 + cut * .57 + flour, .04 * gold + .27 * cut + flour);
      if (k !== 1 && y > .48 && Math.abs(t) < .79 && cut < .10 && (i * 79 + k) % 37 < 2) {
        const seed = part(loaf, sphere(.003, 6, 4), m.linen, p.getX(i), height, p.getZ(i));
        seed.scale.set(.86, .63, 1.96);
        seed.rotation.z = -a;
        seed.rotation.y = Math.sin(i * 9);
      }
    }
    body.setAttribute('color', floats(colors, 3));
    body.computeVertexNormals();
    part(loaf, body, mat, 0, 0, 0);
  }
  for (let k = 0; k < 3; k++) {
    const strand = sphere(1, 16, 72), p = strand.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const t = -p.getY(i), a = (i % 17) / 16 * tau, phase = t * 5.65 + k * tau / 3;
      const r = Math.max(0, 1 - t * t) ** .29, lift = Math.sin(2 * phase);
      const h = (.032 * lift + .049 * Math.sin(a)) * r;
      p.setXYZ(i, .276 * t, Math.max(-.064, h), r * (.062 * Math.sin(phase) + .055 * Math.cos(a)));
      const gold = .51 + .23 * Math.sin(a) + .13 * lift + .05 * Math.cos(i * 137);
      colors.push(gold, gold * (.25 + .05 * lift), gold * .035);
    }
    strand.setAttribute('color', floats(colors, 3));
    strand.computeVertexNormals();
    part(g, strand, mat, .363, .886, .193);
  }
}
