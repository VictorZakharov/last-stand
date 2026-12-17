// Inlined before the game module runs. Paint the supplied artwork once at its native size.
// From here to the gust, only the compositor works, even while a boot step owns the main thread.
type LoadingWindow = Window & { ldSmoke?: (root: HTMLElement) => Promise<void> };

export function installLoadingArt(): void {
  (window as LoadingWindow).ldSmoke = paintLoading;
  void paintLoading(document.getElementById('loading')!);
}

async function paintLoading(root: HTMLElement): Promise<void> {
  const source = root.querySelector('img')!;
  const scene = root.querySelector<HTMLElement>('.ld-logo')!;
  const back = root.querySelector<HTMLElement>('.ld-back')!;
  try { await source.decode(); } catch {
    root.classList.add('no-art');
    return;
  }
  if (!root.isConnected) return;
  const shield = scene.querySelector<HTMLCanvasElement>('.ld-shield')!;
  const line = scene.querySelector<HTMLCanvasElement>('.ld-window canvas')!;
  const ctx = shield.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const art = ctx.getImageData(0, 0, shield.width, shield.height);
  const pixels = art.data;

  // Separate sky from crest along the rim of the dial and the silhouette of the wordmark.
  // Feather the dark perimeter so a portrait layout can move the two banners to the corners.
  const fade = (distance: number): number => Math.max(0, Math.min(1, distance));
  for (let y = 0; y < art.height; y++) {
    const radius = Math.sqrt(Math.max(0, 425 ** 2 - (y - 412) ** 2));
    const reach = Math.max(radius, 135);
    const top = fade(y / 20), bottom = fade((877 - y) / 77);
    for (let x = 0; x < art.width; x++) {
      const dx = Math.abs(x - 836);
      const title = fade((625 - dx) / 48) * fade(Math.min(y - 175, 570 - y) / 100);
      const edge = Math.max(fade((reach - dx) / 55), title);
      pixels[(y * art.width + x) * 4 + 3] = 255 * edge * top * bottom;
    }
  }
  // The gold is already in the picture. Span its narrow footprint with the background above
  // and below it, leaving the sword intact. The moving window puts back those exact pixels.
  const strip = line.getContext('2d')!;
  strip.drawImage(source, 310, 452, line.width, line.height, 0, 0, line.width, line.height);
  for (let x = 310; x < 1350; x++) {
    if (x > 802 && x < 881) continue;
    const jewel = Math.min(Math.abs(x - 777), Math.abs(x - 904));
    const half = Math.max(13, 24 - jewel * .45, 17 - Math.abs(x - 1292) * .5);
    const a = 476 - Math.ceil(half), b = 477 + Math.ceil(half);
    for (let y = a + 1; y < b; y++) {
      const t = (y - a) / (b - a);
      for (let c = 0; c < 3; c++) {
        const i = x * 4 + c, row = art.width * 4;
        pixels[i + y * row] = pixels[i + a * row] * (1 - t) + pixels[i + b * row] * t;
      }
    }
  }
  ctx.putImageData(art, 0, 0);
  for (const [i, flag] of back.querySelectorAll<HTMLElement>('.ld-flag').entries()) {
    cloth(source, flag, i === 1);
  }
  for (const [i, smoke] of back.querySelectorAll<HTMLCanvasElement>('.ld-smoke').entries()) {
    haze(source, smoke, i === 1);
  }
  for (let i = 0; i < 64; i++) {
    const ember = document.createElement('i');
    ember.className = 'ld-ember';
    ember.style.left = (i * 61.803 % 100) + '%';
    ember.style.top = (8 + (i * 53 % 103)) + '%';
    ember.style.setProperty('--dx', ((i * 17 % 13) - 4) + 'vw');
    ember.style.animationDuration = (4 + i * 1.71 % 5) + 's';
    ember.style.animationDelay = -(i * 2.37 % 11) + 's';
    back.append(ember);
  }
  for (const [x, y, delay] of [[372, 290, 0], [839, 151, 2.6], [1154, 306, 1.3], [602, 435, 3.4]]) {
    const flare = document.createElement('i');
    flare.className = 'ld-flare';
    flare.style.cssText = `left:${100 * x / art.width}%;top:${100 * y / art.height}%;animation-delay:-${delay}s`;
    scene.append(flare);
  }
  root.classList.add('painted');
}

// Consecutive strips share their endpoints through the whole wave. A second, tighter ripple
// runs through the fold as the free end lifts, the anchored edge barely moving.
function cloth(source: HTMLImageElement, flag: HTMLElement, right: boolean): void {
  const width = right ? 320 : 448, height = right ? 424 : 400;
  const left = right ? 1352 : 0, top = right ? 240 : 0;
  const step = 16;
  const wave = (x: number, phase: number): number => {
    const u = right ? 1 - x / width : x / width;
    // The upper banner enters through the top edge. Keep its upper end pinned there.
    const weight = right ? .18 + .82 * u : .12 + .88 * Math.sin(Math.PI * u);
    return weight * (.049 * Math.sin(phase - u * 7) + .015 * Math.sin(phase * 2 - u * 11));
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (let x = 0; x < width; x += step) {
    const strip = document.createElement('canvas');
    strip.width = step + 1; strip.height = height;
    strip.style.left = x / width * 100 + '%';
    strip.style.width = strip.width / width * 100 + '%';
    const ctx = strip.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(source, -left - x, -top);
    // Keep the red fabric alone. Black sky moving with it would draw a rectangle over the haze.
    const image = ctx.getImageData(0, 0, strip.width, height);
    const rgba = image.data;
    for (let i = 0; i < rgba.length; i += 4) {
      const y = Math.floor(i / 4 / strip.width);
      const across = x + i / 4 % strip.width;
      const inside = right ? across + y > 255 && across * .7 + y < 528 : across + y < 495;
      const red = rgba[i] - rgba[i + 1] * 2;
      rgba[i + 3] = inside ? Math.max(0, red - 4) * 17 : 0;
    }
    ctx.putImageData(image, 0, 0);
    flag.append(strip);
    if (still) continue;
    const frames = Array.from({ length: 41 }, (_, i) => {
      const phase = i * Math.PI / 20;
      const rise = wave(x, phase);
      const slope = (wave(x + step, phase) - rise) * height / step;
      return { transform: `translateY(${rise * 100}%) skewY(${Math.atan(slope)}rad)` };
    });
    strip.animate(frames, { duration: right ? 3800 : 4600, iterations: Infinity });
  }
}

// Drifting banks from the smoke along the lower edge, softened at the edges and lit from below.
function haze(source: HTMLImageElement, smoke: HTMLCanvasElement, right: boolean): void {
  const ctx = smoke.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, right ? 1132 : 0, 670, 540, 271, 0, 0, 600, 300);
  // Sparks drift separately. Don't magnify their bright cores along with the smoke.
  const image = ctx.getImageData(0, 0, smoke.width, smoke.height);
  const rgba = image.data;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i] <= 78) continue;
    const dim = 78 / rgba[i];
    for (let c = 0; c < 3; c++) rgba[i + c] *= dim;
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.scale(2, 1);
  const edge = ctx.createRadialGradient(150, 150, 60, 150, 150, 150);
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, 'transparent');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 300, 300);
  smoke.classList.add('on');
}
