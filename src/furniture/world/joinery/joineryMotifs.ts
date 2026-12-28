// Repeated motifs for the joiner's linen, glazes and veneers. One repeat fits a 512-square tile.
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function textileGrain(image: ImageData, depth: number): void {
  const side = image.width;
  let seed = 173;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    const x = (i >> 2) % side, y = Math.floor(i / (side * 4));
    const grain = (seed >>> 24) * depth / 255 + ((x + y * 2) % 4 === 0 ? depth * .36 : 0);
    for (let j = i; j < i + 3; j++) image.data[j] -= grain;
  }
}

const tau = 2 * Math.PI;
const blade = 'M0 0 Q-17 -20 0 -47 Q16 -17 0 0 M0 -3 L-1 -22 L1 -37 Z';

// A two-colour palmette. Keep the veins open so the ground shows through the leaves.
function plume(c: Pen, ink: string, light: string) {
  const leaf = new Path2D(blade);
  c.save();
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.fillStyle = ink;
    c.fill(new Path2D('M0 0 C6 -24 66 -15 44 -63 C75 -26 33 -16 25 -12 Q49 -17 57 -3 Q36 -12 0 0'));
    c.fill(new Path2D('M2 -6 Q4 -51 37 -62 Q20 -37 33 -41 Q45 -39 2 -6'));
    c.fillStyle = light;
    c.fill(new Path2D('M7 -13 Q11 -34 28 -53 Q17 -39 17 -26 Z'));
    c.beginPath();
    c.arc(39, -25, 5, 0, tau);
    c.fill();
    c.restore();
  }
  c.translate(0, -12);
  c.scale(.85, 1.55);
  c.fillStyle = light;
  c.fill(leaf, 'evenodd');
  c.restore();
}

export function damask(c: Pen, velvet: boolean) {
  c.fillStyle = velvet ? '#ece5de' : '#661e2e';
  c.fillRect(0, 0, 512, 512);
  const repeat = velvet ? 128 : 256;
  for (let i = -1; i <= 1024 / repeat; i++) for (let j = 0; j <= 512 / repeat; j++) {
    c.save();
    c.translate(j * repeat + (i % 2) * repeat / 2, i * repeat / 2);
    c.scale(repeat / 256, repeat / 256);
    for (let k = 0; k < 2; k++) {
      c.rotate(Math.PI);
      c.lineWidth = velvet ? 5 : 4;
      c.strokeStyle = velvet ? '#b99f96' : '#ce944b';
      c.stroke(new Path2D('M-128 0 C-114 -79 -26 -41 0 -128 C26 -41 114 -79 128 0'));
      c.fillStyle = velvet ? '#fffaf0' : '#edc885';
      c.fill(new Path2D('M-126 0 Q-114 -46 -57 -47 Q-100 -32 -126 0'));
      plume(c, velvet ? '#bea9a0' : '#b76543', velvet ? '#fffaf6' : '#f1c17a');
    }
    c.restore();
  }
  if (!velvet) border(c, '#2d4140', '#efcb88');
}

function border(c: Pen, ground: string, line: string) {
  c.save();
  for (let j = 0; j < 2; j++) {
    c.fillStyle = ground;
    c.fillRect(0, 0, 62, 512);
    c.fillStyle = line;
    for (const x of [3, 10, 51, 59]) c.fillRect(x, 0, 3, 512);
    for (let y = 0; y < 512; y += 32) {
      c.save();
      c.translate(32, y + 16);
      c.rotate(tau / 8);
      c.fillRect(-12, -12, 24, 24);
      c.fillStyle = ground;
      c.fillRect(-8, -8, 16, 16);
      c.fillStyle = line;
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
    c.translate(512, 0);
    c.scale(-1, 1);
  }
  c.restore();
}

export function medallion(c: Pen, china: boolean) {
  const ink = china ? '#234274' : '#d5a361', pale = china ? '#628cc0' : '#ffe0a1';
  c.translate(256, 256);
  c.fillStyle = china ? '#efe4cf' : '#123e46';
  c.fillRect(-256, -256, 512, 512);
  for (const r of [49, 56, 159, 167, 218, 225, 243]) {
    c.lineWidth = r === 218 ? 7 : 3;
    c.strokeStyle = ink;
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
  }
  for (let j = 0; j < 12; j++) {
    c.rotate(tau / 12);
    c.save();
    c.translate(0, -57);
    c.scale(.73, 1.11);
    plume(c, ink, pale);
    c.restore();
    c.save();
    c.translate(0, -163);
    c.scale(.82, .52);
    plume(c, pale, ink);
    c.restore();
    c.fillStyle = ink;
    c.fill(new Path2D('M0 0 Q-16 -29 0 -46 Q14 -22 0 0'));
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(tau / 4);
    c.save();
    c.translate(-228, -228);
    c.rotate(3 * tau / 8);
    plume(c, ink, pale);
    c.restore();
  }
}

// Repeats round a turned body, including across its seam.
export function spray(c: Pen, glaze: boolean) {
  c.fillStyle = glaze ? '#e9dfcb' : '#512918';
  c.fillRect(0, 0, 512, 512);
  const ink = glaze ? '#23447f' : '#d18a46';
  const light = glaze ? '#5e88b2' : '#f1c785';
  c.strokeStyle = ink;
  c.lineWidth = 4;
  for (let j = 0; j < 4; j++) {
    c.save();
    c.translate(64 + j * 128, 256);
    c.scale(.98, 2.2);
    plume(c, ink, light);
    c.rotate(Math.PI);
    c.scale(.8, .57);
    plume(c, light, ink);
    c.restore();
  }
  c.stroke(new Path2D('M0 260 Q64 200 128 260 T256 260 T384 260 T512 260'));
  c.fillStyle = ink;
  for (const y of [11, 24, 51, 72, 385, 395, 432, 499]) c.fillRect(0, y, 512, 7);
}

export function folio(c: Pen) {
  c.fillStyle = '#e0bc81';
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = '#8d572d';
  for (const r of [9, 15, 23]) c.strokeRect(r, r, 512 - r * 2, 512 - r * 2);
  c.font = 'italic bold 94px Georgia';
  c.fillStyle = '#9a352a';
  c.fillText('A', 48, 123);
  c.strokeStyle = '#503122';
  c.lineWidth = 2.5;
  for (let i = 0; i < 13; i++) {
    const y = 62 + i * 30;
    c.beginPath();
    c.moveTo(i < 3 ? 125 : 49, y);
    for (let x = i < 3 ? 125 : 49; x < 435 - (i * 79 % 53) - (i % 4 === 3 ? 108 : 0); x += 6) {
      if ((x + i) % 43 < 6) c.moveTo(x + 5, y);
      else c.bezierCurveTo(x + 2, y - 26 * Math.cos(x + i), x + 3, y + 9, x + 7, y - 3);
    }
    c.stroke();
  }
  c.stroke(new Path2D('M267 469 Q331 390 300 451 T358 450 Q208 474 400 465'));
}

export function veins(c: Pen) {
  const shade = c.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, '#fffed1');
  shade.addColorStop(.55, '#ccd489');
  shade.addColorStop(1, '#536b49');
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#ffefba9a';
  c.fillRect(250, 0, 12, 512);
  c.strokeStyle = '#fffcd999';
  c.lineWidth = 5;
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(256, i * 42 + 42);
    c.quadraticCurveTo(256 + s * 160, i * 42, 256 + s * 255, i * 42 - 80);
    c.stroke();
  }
}
