// A single carved walnut rail around the green playing field. Keep the four rails
// and their mitres on one print so the brass strands stay continuous at the corners.
import { LitMaterial, Mesh, Node, UnlitMaterial } from '../../../engine/api/index.ts';
import { box, plane } from '../../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { rim } from './layout';

/** One reversible star print for the whole deck. It never sees a word or seal. */
export function cardBack(): UnlitMaterial {
  const canvas = canvasOf(216, 96), c = ctx2d(canvas);
  const paper = c.createLinearGradient(0, 0, 0, 96);
  paper.addColorStop(0, '#c49252');
  paper.addColorStop(.4, '#f5db9e');
  paper.addColorStop(1, '#bf8947');
  c.fillStyle = paper;
  c.fillRect(0, 0, 216, 96);
  c.translate(108, 48);
  c.strokeStyle = '#71401e';
  c.lineWidth = 3;
  c.strokeRect(-104, -44, 208, 88);
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(-99, -39, 198, 78, 17);
  c.stroke();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.fillStyle = '#925322';
    c.beginPath();
    c.moveTo(34, 0); c.lineTo(68, -3); c.lineTo(89, 0); c.lineTo(68, 3); c.fill();
    c.translate(69, 0);
    c.rotate(Math.PI / 4);
    c.fillRect(-5, -5, 10, 10);
    c.restore();
  }
  c.fillStyle = '#133c37';
  c.beginPath();
  c.arc(0, 0, 32, 0, 2 * Math.PI);
  c.fill();
  c.strokeStyle = '#efbf66';
  c.beginPath();
  c.arc(0, 0, 28, 0, 2 * Math.PI);
  c.stroke();
  c.fillStyle = '#ffdf90';
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.lineTo(26, 0); c.lineTo(8, 8);
    c.rotate(Math.PI / 2);
  }
  c.fill();
  return new UnlitMaterial({ map: textureFromCanvas(canvas), color: 0xc8bda9 });
}

export function frame(w: number, h: number, home = false): Node {
  const width = w + 2 * rim, height = h + 2 * rim;
  const W = Math.round(width * 2000), H = Math.round(height * 2000);
  const canvas = canvasOf(W, H), c = ctx2d(canvas);
  const cloth = c.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * .57);
  cloth.addColorStop(0, home ? '#354f77' : '#21564c');
  cloth.addColorStop(1, home ? '#101b32' : '#082421');
  c.fillStyle = cloth;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#a98e54';
  c.lineWidth = 2;
  c.strokeRect(60, 60, W - 120, H - 120);
  const metal = home ? ['#715039', '#ffefc7', '#c69757', '#533421'] : ['#6a321b', '#ffdfa0', '#ac6128', '#542511'];
  c.lineWidth = 3;
  for (let side = 0; side < 4; side++) {
    const run = side % 2 ? H : W;
    c.save();
    c.translate([0, W, W, 0][side], [0, 0, H, H][side]);
    c.rotate(side * Math.PI / 2);
    // Cut equal 45° mitres. The old fourth rail covered the end of the first.
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(run, 0);
    c.lineTo(run - 56, 56);
    c.lineTo(56, 56);
    c.closePath();
    c.clip();
    const wood = c.createLinearGradient(0, 0, 0, 56);
    const stains = home ? ['#091325', '#59729a', '#253c61', '#14213a', '#354974', '#0b1221']
      : ['#1a100f', '#a15228', '#5d2918', '#341811', '#693017', '#130908'];
    stains.forEach((tone, i) => wood.addColorStop(i / 5, tone));
    c.fillStyle = wood;
    c.fillRect(0, 0, run, 56);
    for (const y of [4, 44]) {
      const band = c.createLinearGradient(0, y, 0, y + 10);
      metal.forEach((tone, i) => band.addColorStop(i / 3, tone));
      c.fillStyle = band;
      c.fillRect(0, y, run, 10);
    }
    const pairs = Math.round((run - 140) / 104), step = (run - 140) / pairs;
    for (let n = 0; n < pairs; n++) {
      const x = 70 + n * step;
      if (home) {
        c.strokeStyle = '#dfbc82';
        c.beginPath();
        c.moveTo(x, 29);
        c.lineTo(x + step * .32, 29);
        c.lineTo(x + step / 2, 18);
        c.lineTo(x + step * .68, 29);
        c.lineTo(x + step / 2, 40);
        c.lineTo(x + step * .32, 29);
        c.moveTo(x + step * .68, 29);
        c.lineTo(x + step, 29);
        c.stroke();
        c.fillStyle = '#b6dcff';
        c.beginPath();
        c.arc(x + step / 2, 29, 4, 0, Math.PI * 2);
        c.fill();
        continue;
      }
      for (const k of [-1, 1]) {
        c.strokeStyle = k > 0 ? '#ffcd73' : '#bf833c';
        c.beginPath();
        c.moveTo(x, 29);
        c.bezierCurveTo(x + step * .32, 29 - 15 * k, x + step * .68, 29 - 15 * k, x + step, 29);
        c.stroke();
      }
      c.fillStyle = '#e7ae56';
      c.beginPath();
      c.ellipse(x + step / 2, 29, 7, 3, 0, 0, 2 * Math.PI);
      c.fill();
    }
    c.restore();
  }
  // Recess a square brass socket in each joint. Even its bevel stays on
  // the wood, inside both the outer lip and the fine rule on the cloth.
  for (const x of [29, W - 29]) for (const y of [29, H - 29]) {
    c.save();
    c.translate(x, y);
    const gilt = c.createLinearGradient(-20, -22, 22, 21);
    ['#fff2bd', '#df9e48', '#955122', '#f7ce78'].forEach((tone, i) => gilt.addColorStop(i / 3, tone));
    for (const [r, fill] of [[27, '#301609'], [24, gilt], [18, '#462010']] as const) {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(-r, -r, r * 2, r * 2, 5);
      c.fill();
    }
    c.rotate(Math.PI / 4);
    c.fillStyle = gilt;
    c.fillRect(-11, -11, 22, 22);
    c.fillStyle = home ? '#284e89' : '#0b5548';
    c.fillRect(-8, -8, 16, 16);
    c.fillStyle = home ? '#b7e0ff' : '#75d9b3';
    c.fillRect(-7, -7, 5, 13);
    c.restore();
  }
  const base = new Node();
  const rail = new Mesh(box(width, .016, height), new LitMaterial({ color: 0x592914 }));
  rail.position.y = -.010;
  // Only cards carry lettering. The sharp pass orders faces by their centres,
  // so a marked cloth would paint over the far rows in an angled view.
  const face = new Mesh(plane(width, height), new UnlitMaterial({ map: textureFromCanvas(canvas) }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = -.001;
  base.add(rail, face);
  return base;
}
