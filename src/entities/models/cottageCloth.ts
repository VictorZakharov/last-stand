// Garment patterns follow the seams. Only a single wrap of each skirt is painted,
// including the apron, so both always follow the same knees.
import type { Resident } from '../../data/neighbourTalk';
import { canvasOf, ctx2d, toTexture, wool } from '../../core/textures';
import type { Texture } from '../../engine/api/index.ts';

type Pattern = 'comb' | 'apple' | 'madder' | 'glaze' | 'sprig' | 'twill';
type Wearer = Resident | 'linnet' | 'hob';
const dye: Record<Wearer, [Pattern, string, string, string, string]> = {
  bram: ['glaze', '#994c34', '#66301f', '#f2c879', '#72aca5'],
  ena: ['comb', '#1e5850', '#073c42', '#ffda85', '#d58b36'],
  fenn: ['comb', '#8d5927', '#50311e', '#ffd983', '#b69744'],
  hob: ['twill', '#355c61', '#1f3940', '#ecc989', '#932e25'],
  lark: ['apple', '#922f3a', '#521e35', '#f8da99', '#abbf72'],
  linnet: ['sprig', '#286454', '#103937', '#ffdfac', '#a7bc69'],
  mara: ['madder', '#5d2849', '#321a36', '#edb05c', '#d4574a'],
  nessa: ['glaze', '#25576c', '#142f43', '#fbe7b7', '#68bbbc'],
  orrin: ['apple', '#425332', '#232d24', '#d7a855', '#ba4834'],
  pip: ['twill', '#395884', '#1d334e', '#fee3b0', '#cc6443'],
};
const patterns = new Map<string, Texture>();
export function weaving(id: Wearer, skirt = false) {
  const key = id + (skirt ? '-hem' : '-coat');
  const cached = patterns.get(key);
  if (cached) return cached;
  const [pattern, base, shadow, light, accent] = dye[id];
  const canvas = canvasOf(768, 384), c = ctx2d(canvas);
  c.fillStyle = base;
  c.fillRect(0, 0, 768, 384);
  const line = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour; c.fillRect(x, y, w, h);
  };
  const dot = (x: number, y: number, w: number, h: number, angle: number, colour: string) => {
    c.beginPath(); c.ellipse(x, y, w, h, angle, 0, Math.PI * 2); c.fillStyle = colour; c.fill();
  };
  const stitch = (x: number, y: number, r: number, a: number, w: number, colour: string) => {
    c.save(); c.translate(x, y); c.rotate(a); line(-r, -w / 2, r * 2, w, colour); c.restore();
  };
  const motive = (x: number, y: number, s: number) => {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (pattern === 'comb') {
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3); line(-7, -12, 14, 2.6, light);
      }
      dot(0, 0, 4, 6, 0, accent);
      line(-4, -1, 8, 2, shadow);
      for (const d of [-1, 1]) dot(d * 5, -3, 2.8, 4.6, d * 0.66, light);
    } else if (pattern === 'apple' || pattern === 'sprig') {
      stitch(0, -5, 7, -1.2, 2.5, light);
      dot(-4, -8, 6, 2.8, 0.46, id === 'lark' ? accent : '#9fb45a');
      if (pattern === 'apple') {
        for (const d of [-1, 1]) dot(d * 3, 3, 6.3, 8, -d * 0.36, id === 'lark' ? '#f45d41' : accent);
        dot(-4, 0, 1.6, 2.4, 0.35, light);
      } else for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3); dot(6, 0, 5, 2.6, 0, light);
      }
    } else if (pattern === 'glaze') {
      for (const d of [-1, 1]) {
        c.beginPath(); c.arc(d * 7, 0, 6, d > 0 ? 0 : Math.PI, d > 0 ? Math.PI : 2 * Math.PI);
        c.strokeStyle = accent; c.lineWidth = 3; c.stroke();
        dot(d * 7, 0, 2.4, 2.4, 0, light);
      }
      stitch(0, -7, 4, 0.78, 6, light);
    } else {
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        stitch(-5, -5, 6, -0.785, 2.5, light);
        stitch(0, -6, 3, 0.785, 4.5, accent);
      }
      dot(0, 0, 2.2, 2.2, 0, light);
    }
    c.restore();
  };
  if (id === 'pip' || id === 'hob' || id === 'mara') {
    for (let n = 0; n < 768; n += 64) {
      for (const d of [0, 26]) {
        line(n + d, 0, 13, 384, shadow + '83');
        line(0, n + d, 768, 13, shadow + '83');
      }
      line(n + 18, 0, 3, 384, light + 'a3');
      line(0, n + 18, 768, 3, light + 'a3');
      line(n + 48, 0, 5, 384, accent + '88');
    }
  } else {
    c.globalAlpha = 0.23;
    for (let y = 0; y < 384; y += 48) for (let x = y % 96 ? 24 : 0; x < 768; x += 48) motive(x, y, 0.61);
    c.globalAlpha = 1;
  }
  if (skirt) {
    const apron = id === 'mara' ? '#353656' : id === 'nessa' ? '#a35836' : id === 'fenn' ? '#63402a' : id === 'lark' ? '#e9b877' : '#f1d8a5';
    const w = id === 'lark' ? 92 : id === 'fenn' ? 149 : 125;
    const h = id === 'mara' ? 249 : id === 'lark' ? 208 : 276;
    c.save();
    c.translate(384, 0);
    c.beginPath(); c.moveTo(-w, -6); c.lineTo(w, -6); c.lineTo(w - 13, h - 23);
    c.quadraticCurveTo(w - 16, h, w - 42, h); c.lineTo(42 - w, h);
    c.quadraticCurveTo(15 - w, h, 13 - w, h - 23); c.closePath();
    c.strokeStyle = '#14090080'; c.lineWidth = 14; c.stroke();
    c.fillStyle = apron; c.fill(); c.lineWidth = 4; c.strokeStyle = light; c.stroke();
    c.clip();
    for (const y of [h - 49, h - 13]) line(-w, y, 2 * w, 4, shadow);
    line(-w, h - 42, 2 * w, 26, base);
    for (let i = -4; i <= 4; i++) motive(i * 28, h - 29, 0.74);
    if (id === 'nessa' || id === 'fenn') {
      for (let i = 0; i < 95; i++) {
        const k = 2.4 * i, r = (i % 13) * 5;
        dot(-24 + Math.sin(k) * r, 118 + Math.cos(k) * r, 1 + i % 3, i % 6 + 1, k, '#ffe8bb48');
      }
    }
    c.restore();
    for (let k = 0; k < 24; k++) {
      const g = c.createLinearGradient(k * 32, 0, k * 32 + 32, 0);
      g.addColorStop(0, '#170a0838'); g.addColorStop(0.41, '#160b0900'); g.addColorStop(1, '#170a0838');
      c.fillStyle = g; c.fillRect(k * 32, 0, 32, 384);
    }
  }
  const band = skirt ? 341 : 316;
  line(0, band - 7, 768, 46, shadow);
  for (const y of [band - 8, band - 2, band + 31, band + 37]) line(0, y, 768, 2, light);
  for (let i = 0; i < 24; i++) motive(16 + 32 * i, band + 15, 1);
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.58;
  c.drawImage(wool().albedo, 0, 0, 384, 384); c.drawImage(wool().albedo, 384, 0, 384, 384);
  const texture = toTexture(canvas, true);
  patterns.set(key, texture);
  return texture;
}
