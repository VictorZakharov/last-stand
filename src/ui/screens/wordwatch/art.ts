// Two cuts of the same miniature, wide for choosing a role, narrow beside the board.
import type { Painted } from '../../kit/sheet';

// Paint each scoreboard miniature at twice its layout size, including the narrow cut.
export const skyWidth = () => innerWidth < 1080 ? 68 : 100;
export const skyHeight = 74;

export function horizon(e: Element): Painted {
  const moon = !!e.closest('.moon'), wide = e.classList.contains('ww-team-head');
  const w = wide ? 640 : skyWidth() * 2, h = wide ? 156 : skyHeight * 2;
  return { key: 'ww-horizon-' + w + moon, shared: true, size: [w, h], paint(c) {
    const x = wide ? w - 206 : w * .40;
    const ink = moon ? '#0b1229' : '#32191d';
    const light = moon ? '#e8fcff' : '#fff4b1';
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, moon ? '#101a50' : '#762438');
    sky.addColorStop(.49, moon ? '#4769a9' : '#ef7040');
    sky.addColorStop(.8, moon ? '#b8bdf6' : '#ffda74');
    sky.addColorStop(1, moon ? '#facab4' : '#fff3b1');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(x, 70, 12, x, 70, 126);
    glow.addColorStop(0, moon ? '#c3faffbb' : '#fff86fec');
    glow.addColorStop(1, moon ? '#67a8ff00' : '#ffb33100');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(x, 66);
    if (!wide) c.scale(.85, .85);
    if (!moon) {
      c.fillStyle = '#ffef992f';
      for (let i = 0; i < 32; i++) {
        c.rotate(Math.PI / 16);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -130); c.lineTo(6, -130); c.fill();
      }
    }
    c.fillStyle = light;
    c.beginPath();
    if (moon) {
      c.arc(0, 0, 34, .28 * Math.PI, 1.61 * Math.PI);
      c.bezierCurveTo(-13, -19, -4, 22, 22, 26);
    } else c.arc(0, 0, 37, 0, 2 * Math.PI);
    c.fill();
    c.restore();
    let seed = 132;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w / 5; i++) {
      const a = w * rand(), b = 88 * rand();
      c.fillStyle = moon ? '#fffbe6cd' : '#ffe59060';
      c.fillRect(a, b, moon ? 2 : 12 + 72 * rand(), 1.5);
      if (moon && i % 7 === 0) {
        c.fillRect(a, b - 4, 1.6, 10);
        c.fillRect(a - 3, b, 8, 1.6);
      }
    }
    // The pass opens up under the light. Silhouettes overlap as they get closer.
    const layers = moon ? ['#6265a2', '#364476', '#1a2950', ink] : ['#d66442', '#923839', '#562430', ink];
    layers.forEach((fill, i) => {
      c.fillStyle = fill;
      c.beginPath(); c.moveTo(0, h);
      for (let a = 0; a <= w + 14; a += 10) {
        const d = Math.abs(a - x);
        const peak = Math.min(1, d / 110) * (30 + 19 * Math.sin(a / 24 + i) + 13 * rand());
        c.lineTo(a, 109 + i * 15 - peak - rand() * 6);
      }
      c.lineTo(w, h); c.fill();
    });
    c.fillStyle = ink;
    function spire(a: number, y: number, r: number) {
      c.fillRect(a - r, y, r * 2, 128 - y);
      c.fillRect(a - r - 2, y, r * 2 + 4, 5);
      c.beginPath(); c.moveTo(a - r - 5, y); c.lineTo(a, y - r * 2.6); c.lineTo(a + r + 5, y); c.fill();
      c.fillStyle = '#ffe9a2';
      for (let b = y + 10; b < 98; b += 14) c.fillRect(a - 3, b, 2, 5);
      c.fillStyle = ink;
    }
    c.save();
    const keep = wide ? w - 64 : w * .83;
    if (!wide) {
      c.translate(keep, 112);
      const scale = w / 255;
      c.scale(scale, scale);
      c.translate(-keep, -112);
    }
    c.fillRect(keep - 38, 91, 70, 38);
    spire(keep, 60, 10); spire(keep - 21, 79, 8); spire(keep + 20, 76, 7); spire(keep - 39, 92, 5);
    c.fillRect(keep - 1, 17, 2, 23);
    c.beginPath(); c.moveTo(keep, 17); c.lineTo(keep + 24, 22); c.lineTo(keep, 26); c.fill();
    c.restore();
    for (let a = 0; a < w; a += 4 + 8 * rand()) {
      const height = (18 + rand() * 62) * Math.min(1, Math.abs(a - x) / 130);
      for (let j = 0; j < 6; j++) {
        const y = h - height + j * height * .14, r = height * (.06 + .021 * j);
        c.beginPath(); c.moveTo(a, y); c.lineTo(a - r, y + height * .34); c.lineTo(a + r, y + height * .34); c.fill();
      }
    }
    c.strokeStyle = ink; c.lineWidth = 2;
    const birds = wide ? [[x - 75, 60], [x - 97, 46], [x - 61, 38]] : [[w * .12, 34], [w * .23, 24], [w * .66, 32]];
    for (const [a, b] of birds) {
      c.beginPath(); c.moveTo(a - 9, b - 3);
      c.quadraticCurveTo(a - 3, b - 4, a, b + 2); c.quadraticCurveTo(a + 1, b - 4, a + 8, b - 6); c.stroke();
    }
    if (wide) {
      const shade = c.createLinearGradient(0, 0, x - 48, 0);
      shade.addColorStop(0, ink);
      shade.addColorStop(.58, ink + 'd8');
      shade.addColorStop(1, ink + '00');
      c.fillStyle = shade; c.fillRect(0, 0, w, h);
    }
    if (wide) {
      c.fillStyle = moon ? '#a3caf1' : '#e7ad61';
      c.fillRect(0, h - 2, w, 2);
    }
  } };
}

const paths: Record<string, string> = {
  keeper: 'M14 18a7 7 0 1 0-2-2L3 25v4h5v-4h4v-4z M19 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  reader: 'M9 26l-6-1 4-21 10 2 M12 27l4-21 13 3-4 21z M20 13l3 5-4 3-2-5z',
  rules: 'M16 9Q10 4 2 6v19Q10 23 16 28Q22 23 30 25V6Q22 4 16 9V28 M7 12l4 1 M7 17l4 1 M21 13l4-1 M21 18l4-1',
  book: 'M7 5h19q5 0 3 7h-5 M11 22V9q0-4-4-4T3 12h7 M24 9v15q0 4-4 4H7q-5 0-4-6h14q-1 6 4 6 M15 11h5 M15 16h5',
  smile: 'M3 16a13 13 0 1 0 26 0a13 13 0 1 0-26 0 M11 12v1 M21 12v1 M10 19q6 8 12 0',
  drinks: 'M5 10h17v17H5z M22 13h3q8 0 2 8l-5 2 M6 10q-4-7 4-6q4-4 8 0q8-2 4 6 M11 14v9 M16 14v9',
  leave: 'M15 5H5v22h10 M12 16h17l-7-7 M29 16l-7 7',
  board: 'M4 4h24v24H4z M4 12h24 M4 20h24 M12 4v24 M20 4v24',
  angle: 'M3 22l6-15h14l6 15z M3 26h26 M16 7v15 M7 14h18',
  look: 'M2 15L16 3l14 12 M6 13v15h20V13 M13 28V17h6v11',
};

export function glyph(e: Element): Painted {
  const id = e.getAttribute('data-icon')!;
  const dark = e.parentElement!.matches('.active, .ww-go');
  return { key: 'ww-icon-' + id + dark, shared: true, size: [96, 96], paint(c) {
    c.scale(3, 3);
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = dark ? '#47240f' : '#ffdc9d';
    c.lineWidth = 2.2;
    c.stroke(new Path2D(paths[id]));
  } };
}
