// Illustrations on the large surfaces of Odo's workshop pieces.
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function border(c: Pen, colour: string) {
  c.save();
  for (let k = 0; k < 4; k++) {
    c.fillStyle = colour;
    for (const y of [5, 13, 32, 37]) c.fillRect(y, y, 512 - 2 * y, 2);
    for (let i = 0; i < 24; i++) {
      c.save();
      c.translate(26 + 20 * i, 23);
      c.rotate(tau / 8);
      c.fillRect(-5, -5, 10, 10);
      c.restore();
    }
    c.translate(512, 0);
    c.rotate(tau / 4);
  }
  c.restore();
}

export function tapestry(c: Pen) {
  const sky = c.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#11253c');
  sky.addColorStop(.49, '#356164');
  sky.addColorStop(1, '#0f3331');
  c.fillStyle = sky;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = '#e9be69';
  c.beginPath();
  c.arc(270, 194, 102, 0, tau);
  c.fill();
  for (let i = 0; i < 90; i++) {
    c.fillStyle = '#f8d894';
    c.fillRect(48 + (i * 139) % 411, 48 + i * 73 % 204, i % 4 + 1, 3);
  }
  for (let i = 0; i < 58; i++) {
    const x = 46 + i * 7.36;
    const h = 133 + Math.sin(i * 7.45) * 36 + 150 * Math.pow(Math.abs(i / 29 - 1), 3);
    c.fillStyle = i % 3 ? '#1f4741' : '#183734';
    c.fillRect(x, 435 - h, 4, h);
    for (let k = 0; k < 7; k++) {
      const y = 428 - h + k * 15;
      c.fill(new Path2D(`M${x} ${y} l${8 + k * 3} 42 h${-16 - k * 6}Z`));
    }
  }
  c.fillStyle = '#dfae5f';
  c.fill(new Path2D('M128 265 Q156 257 186 267 Q245 285 281 220 L307 180 L324 185 L367 209 L359 221 L320 218 L310 274 Q308 302 275 315 L277 361 L296 402 L281 402 L255 358 L247 324 L191 320 L170 350 L184 407 L170 407 L151 347 L158 316 Q122 303 139 277 L114 247Z'));
  c.fillStyle = '#ffde95';
  c.fill(new Path2D('M157 298 Q241 333 304 213 L290 288 L267 312 L201 316Z M289 194 L260 165 L295 178Z'));
  c.fillStyle = '#412017';
  c.fillRect(325, 198, 7, 6);
  c.strokeStyle = '#ffdf9d';
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.stroke(new Path2D('M309 192 Q248 144 230 73 M256 133 L196 115 L172 81 M219 120 L208 80 M272 152 L279 91 M307 190 Q367 167 368 97 M361 141 L395 121 L414 88 M353 157 L332 114'));
  for (let i = 0; i < 40; i++) {
    const x = 51 + i * 10.3, y = 438 - 19 * Math.sin(i * 1.51);
    c.fillStyle = i % 2 ? '#c87841' : '#edbe6c';
    c.fill(new Path2D(`M${x} ${y} q-22 -12 -16 -32 q17 9 16 32 q3 -21 14 -27 q1 16 -14 27`));
  }
  border(c, '#e2b567');
  c.fillStyle = '#171a323d';
  for (let y = 0; y < 512; y += 3) c.fillRect(0, y, 512, 1);
}

export function seaChart(c: Pen) {
  // Portolan on vellum. Coastlines and their depth contours share one engraved outline.
  c.save();
  c.scale(2, 2);
  let seed = 7127;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
  const wash = c.createRadialGradient(213, 198, 20, 245, 260, 339);
  wash.addColorStop(0, '#b7c9b2'); wash.addColorStop(.77, '#739f98'); wash.addColorStop(1, '#416968');
  c.fillStyle = '#dbbb7c'; c.fillRect(0, 0, 512, 512);
  c.save(); c.beginPath(); c.rect(21, 21, 470, 470); c.clip();
  c.fillStyle = wash; c.fillRect(0, 0, 512, 512);
  c.lineWidth = .52;
  for (const [x, y] of [[74, 330], [290, 97], [433, 419]]) {
    for (let i = 0; i < 32; i++) {
      c.strokeStyle = i % 4 ? '#293f444d' : '#84392275';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 700 * Math.cos(tau * i / 32), y + 700 * Math.sin(tau * i / 32)); c.stroke();
    }
  }
  for (let i = 0; i < 830; i++) {
    const x = rand() * 512, y = rand() * 512;
    c.strokeStyle = i % 3 ? '#fcefc379' : '#2244425e';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y - 1.9, x + 6, y); c.stroke();
  }
  const land = new Path2D();
  function coast(points: number[][]) {
    land.moveTo(points[0][0], points[0][1]);
    const rough = (x: number, y: number, a: number, b: number, n: number) => {
      if (!n) { land.lineTo(a, b); return; }
      const u = (rand() - .5) * .58, mx = (x + a) / 2 + (b - y) * u, my = (y + b) / 2 - (a - x) * u;
      rough(x, y, mx, my, n - 1); rough(mx, my, a, b, n - 1);
    };
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [a, b] = points[i];
      rough(x, y, a, b, 5);
    }
    land.closePath();
  }
  coast([[-20, -30], [245, -20], [225, 55], [154, 93], [186, 127], [221, 134], [187, 174], [129, 158],
    [114, 199], [70, 209], [93, 257], [51, 277], [-25, 242]]);
  coast([[372, -20], [351, 67], [303, 93], [351, 127], [392, 109], [446, 164], [412, 207], [460, 229], [550, 181], [535, -20]]);
  coast([[-26, 400], [75, 374], [128, 360], [165, 398], [191, 414], [235, 404], [273, 424], [325, 514], [6, 542]]);
  coast([[260, 235], [290, 263], [263, 294], [242, 322], [195, 334], [208, 277], [237, 271]]);
  for (const [x, y, w] of [[194, 239, 10], [178, 257, 7], [273, 333, 6], [292, 313, 12], [312, 279, 7], [300, 144, 8], [157, 206, 4]]) {
    coast([[x - w, y], [x, y - w], [x + w, y], [x, y + w * 1.4]]);
  }
  c.lineJoin = 'round';
  for (const width of [16, 12, 8, 5, 2]) {
    c.lineWidth = width; c.strokeStyle = width === 2 ? '#483b26' : width % 8 ? '#f5e6b3' : '#446863';
    c.stroke(land);
  }
  c.fillStyle = '#efce87'; c.fill(land);
  c.save(); c.clip(land);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 512, y = rand() * 512, d = rand() * 6 + 2;
    c.fillStyle = '#59492d39'; c.fillRect(x, y, d, .72);
  }
  for (const [x, y] of [[43, 161], [128, 40], [388, 53], [470, 146], [155, 455], [248, 285]]) {
    for (let i = 0; i < 17; i++) {
      const a = x + 43 * Math.sin(i / 5) + rand() * 21, b = y + 3.4 * i, h = 5 + rand() * 12;
      c.beginPath(); c.moveTo(a - h, b); c.lineTo(a, b - h); c.lineTo(a + h, b);
      c.lineWidth = .86; c.fillStyle = '#e0af67'; c.fill(); c.strokeStyle = '#6b452b'; c.stroke();
      c.fillStyle = '#8a603e'; c.lineTo(a, b - h); c.lineTo(a + 1, b - 2); c.fill();
    }
  }
  c.restore();
  // Pencil hatching around the ridges and small groups of pine trees toward the coasts.
  for (const [cx, cy] of [[75, 48], [44, 118], [90, 136], [376, 78], [449, 113], [224, 435], [72, 388]]) {
    for (let i = 0; i < 15; i++) {
      const x = cx + rand() * 44, y = cy + rand() * 28, h = 4 + rand() * 8;
      c.fillStyle = i % 2 ? '#42624b' : '#617753';
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + h * .39, y); c.lineTo(x - h * .39, y); c.fill();
      c.fillStyle = '#6b431e'; c.fillRect(x, y, 1, 2);
    }
  }
  for (const [x, y] of [[99, 196], [373, 104], [124, 373], [223, 308]]) {
    for (const j of [-1, 0, 1]) {
      const a = x + j * 6, b = y - (j ? 9 : 15);
      c.fillStyle = '#633922'; c.fillRect(a, b, 6, y - b);
      c.fillStyle = '#f7e1ac'; c.fillRect(a + 1, b + 1, 3, y - b - 1);
      c.fillStyle = '#922a20'; c.beginPath(); c.moveTo(a - 1, b);
      c.lineTo(a + 3, b - 6); c.lineTo(a + 7, b); c.fill();
    }
  }
  const itinerary = new Path2D('M125 309 Q97 249 131 212 T237 187 Q293 195 322 289 Q380 312 422 220');
  c.lineWidth = 3; c.strokeStyle = '#f4dfa7'; c.stroke(itinerary);
  c.lineWidth = 2; c.strokeStyle = '#a32c20'; c.setLineDash([5, 3]); c.stroke(itinerary); c.setLineDash([]);
  for (const [x, y, w] of [[126, 309, 1], [235, 187, .74], [325, 289, .86]]) {
    c.save(); c.translate(x, y); c.scale(w, w);
    c.fillStyle = '#643c26'; c.fill(new Path2D('M-17 -5 L14 -5 L7 1 H-9 Z M-2 -31 H0 V-4 H-2Z'));
    c.fillStyle = '#fff1c1'; c.lineWidth = 1;
    const sail = new Path2D('M-4 -27 Q-15 -19 -12 -9 L-4 -9 Z M2 -28 Q14 -20 12 -8 L2 -8 Z');
    c.fill(sail); c.stroke(sail); c.restore();
  }
  c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#f9dc9a'; c.fillStyle = '#25150d';
  for (const [word, x, y] of [['North Reach', 104, 104], ['Westhaven', 90, 436], ['Amber Isles', 241, 291]] as const) {
    c.font = 'italic bold 17px Georgia'; c.strokeText(word, x, y); c.fillText(word, x, y);
  }
  c.fillStyle = '#142a31'; c.font = 'italic bold 18px Georgia'; c.fillText('The Narrows', 224, 369);
  c.fillStyle = '#f0d18d'; c.fillRect(282, 385, 78, 31);
  c.strokeStyle = '#59351c'; c.lineWidth = 1.7; c.strokeRect(282, 385, 78, 31);
  c.fillStyle = '#412112'; c.font = 'bold 10px Georgia'; c.fillText('LEAGUES', 321, 399);
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#ffe9b0' : '#582d1b'; c.fillRect(291 + i * 6, 405, 6, 4);
  }
  c.restore();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = '#452c1d'; c.fillRect(7, 7, 498, 2); c.fillRect(20, 20, 472, 1.6);
    for (let j = 0; j < 48; j++) {
      c.fillStyle = j % 2 ? '#f7df9a' : '#803a29'; c.fillRect(16 + j * 10, 11, 10, 7);
    }
    c.translate(512, 0); c.rotate(tau / 4);
  }
  c.restore();
}

export function sailcloth(c: Pen) {
  c.fillStyle = '#bea77d';
  c.fillRect(0, 0, 512, 512);
  for (let k = 0; k <= 512; k += 64) {
    c.fillStyle = '#675738a4';
    c.fillRect(k, 0, 3, 512);
    c.fillStyle = '#efdbae';
    c.fillRect(k + 4, 0, 2, 512);
  }
  for (const y of [8, 23, 482, 497]) {
    c.fillStyle = '#8e2f27';
    c.fillRect(0, y, 512, 8);
  }
  c.translate(256, 256);
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8);
    c.fillStyle = '#81402e';
    c.fill(new Path2D('M0 -43 L-24 -80 L0 -160 L24 -80 Z'));
  }
  c.fillStyle = '#24464e';
  c.beginPath();
  c.arc(0, 0, 54, 0, tau);
  c.fill();
}

export function copperwork(c: Pen) {
  c.fillStyle = '#66341b';
  c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 2; j++) {
    c.fillStyle = '#f6c778';
    for (const y of [9, 33, 86, 101]) c.fillRect(0, y, 512, 6);
    for (let i = 0; i < 32; i++) c.fillRect(i * 16, 49, 8, 24);
    c.translate(0, 512);
    c.scale(1, -1);
  }
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate(32 + i * 64, 256);
    c.scale(.71, 2.98);
    c.fillStyle = '#ecb665';
    c.fill(new Path2D('M0 -46 C-50 16 -28 23 0 46 C28 23 50 16 0 -46Z'));
    c.fillStyle = '#19544d';
    c.fill(new Path2D('M0 -33 Q-45 10 0 32 Q45 10 0 -33'));
    c.fillStyle = '#ffdd83';
    c.fill(new Path2D('M0 -19 L11 1 L0 19 L-11 1Z'));
    c.restore();
  }
}
