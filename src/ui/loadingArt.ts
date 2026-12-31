// Inlined before the game module runs. Paint the supplied artwork once at its native size.
// From here to the gust, only the compositor works, even while a boot step owns the main thread.
type LoadingWindow = Window & { ldSmoke?: (root: HTMLElement) => Promise<void> };

export function installLoadingArt(): void {
  (window as LoadingWindow).ldSmoke = paintLoading;
  const root = document.getElementById('loading')!;
  const art = paintLoading(root);
  // Start on the inline screen while the game module downloads. Hand its current
  // destination to startLoading without cancelling a compositor transition.
  const fill = root.querySelector<HTMLElement>('.ld-fill')!;
  // Establish the empty position before either the artwork or the module loads.
  // Otherwise the first update can become the initial style, with no transition.
  let progress = Number(getComputedStyle(fill).getPropertyValue('--p'));
  const downloading = (): void => {
    if (root.hasAttribute('data-started') || root.classList.contains('failed')) return;
    progress += (0.35 - progress) * 0.22;
    root.style.setProperty('--travel', '1400ms linear');
    root.style.setProperty('--p', String(progress));
    fill.addEventListener('transitionend', downloading, { once: true });
  };
  downloading();
  // During a cross-document Play zoom the new page may be ready before the art decodes.
  // Leave direct visits alone and never hold navigation on a stalled image.
  window.addEventListener('pagereveal', event => {
    if (!event.viewTransition) return;
    const classes = document.documentElement.classList;
    classes.add('preparing-scene');
    const resume = () => classes.remove('preparing-scene');
    const timeout = setTimeout(resume, 1500);
    void art.finally(() => { clearTimeout(timeout); resume(); });
  }, { once: true });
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
  const ctx = shield.getContext('2d', { willReadFrequently: true })!;
  // The reference has example labels below the dial. The page supplies the live ones.
  ctx.drawImage(source, 0, 0, shield.width, 812, 0, 0, shield.width, 812);
  const art = ctx.getImageData(0, 0, shield.width, shield.height);
  const pixels = art.data;
  const w = art.width;

  // Separate sky from crest along the rim of the dial and the silhouette of the wordmark.
  // Feather the dark perimeter so a portrait layout can move the two banners to the corners.
  // Rows y >= 812 were not drawn and stay transparent; skip Math.sqrt outside the dial annulus.
  for (let y = 0; y < 812; y++) {
    const top = y < 20 ? y / 20 : 1;
    const bottom = y > 802 ? (812 - y) / 10 : 1;
    const tb = 255 * top * bottom;
    const sky = y <= 596 ? 1 : y >= 714 ? 0 : (714 - y) / 118;
    const tMin = y - 270 < 524 - y ? y - 270 : 524 - y;
    const titleBand = tMin <= 0 ? 0 : tMin >= 32 ? 1 : tMin / 32;
    const bMin = y - 58 < 324 - y ? y - 58 : 324 - y;
    const bowBand = bMin <= 0 ? 0 : bMin >= 42 ? 1 : bMin / 42;
    const dy = y - 412;
    const dy2 = dy * dy;
    let off = y * w * 4;
    for (let x = 0; x < w; x++, off += 4) {
      const dx = x < 835 ? 835 - x : x - 835;
      let title = 0;
      if (titleBand > 0 && x > 215 && dx < 656) {
        const tx = dx <= 618 ? 1 : (656 - dx) / 38;
        const tl = x >= 260 ? 1 : (x - 215) / 45;
        title = tx * titleBand * tl;
      }
      let bow = 0;
      if (bowBand > 0 && dx < 441) {
        bow = (dx <= 397 ? 1 : (441 - dx) / 44) * bowBand;
      }
      let edge = title > bow ? title : bow;
      const red = pixels[off];
      if (edge < 1) {
        const r2 = dx * dx + dy2;
        if (r2 <= 65536) {
          edge = 1;
        } else if (r2 < 211600) {
          const radius = Math.sqrt(r2);
          let dial = (460 - radius) / 204;
          if (red > 14 && radius < 457) {
            const metal = red >= 50 ? 1 : (red - 14) / 36;
            const ring = radius <= 411 ? 1 : (457 - radius) / 46;
            dial += metal * ring;
          }
          if (dial > 1) dial = 1;
          if (dial > edge) edge = dial;
        }
      }
      if (edge <= 0) {
        pixels[off + 3] = 0;
        continue;
      }
      let tail = sky;
      if (tail < 1 && red > 47) {
        const g = red >= 81 ? 1 : (red - 47) / 34;
        if (g > tail) tail = g;
      }
      pixels[off + 3] = tb * edge * tail;
    }
  }
  // Leave the unlit bronze in the crest. Only the illuminated metal travels through
  // the two windows. The socket and the stone touch, but the stone lights separately.
  const lines = scene.querySelectorAll<HTMLCanvasElement>('.ld-window canvas');
  const strip = ctx.createImageData(lines[0].width, lines[0].height);
  const crystal = scene.querySelector<HTMLCanvasElement>('.ld-crystal')!;
  const gem = ctx.createImageData(crystal.width, crystal.height);
  for (let x = 295; x < 1443; x++) {
    if (x >= 818 && x < 852) continue; // the sword is in front of the staff
    const stone = x >= 1383;
    const layer = stone ? gem : strip;
    const half = x >= 1332 ? 31 : x < 375 ? 17 : 13;
    const xBase = x - (stone ? 1383 : 295);
    for (let y = 477 - half; y <= 477 + half; y++) {
      const src = (y * w + x) * 4;
      const dest = ((y - 445) * layer.width + xBase) * 4;
      const red = pixels[src], green = pixels[src + 1], blue = pixels[src + 2];
      // Keep the dark sky between the filigree transparent, including the painted smoke.
      const hi = red > blue ? red : blue;
      const metal = hi <= 16 ? 0 : hi >= 50 ? 1 : (hi - 16) / 34;
      layer.data[dest] = red * (stone ? 1 : 1.26);
      layer.data[dest + 1] = green * (stone ? 1.15 : 1.32);
      layer.data[dest + 2] = blue * (stone ? 1.32 : 1.08);
      layer.data[dest + 3] = 255 * metal;
      const shade = 1 - metal * (stone ? .74 : .68);
      pixels[src] *= shade;
      pixels[src + 1] *= shade;
      pixels[src + 2] *= shade;
    }
  }
  // Bake the warm staff halo once into the strip canvases instead of running a live CSS
  // filter: drop-shadow pass on every frame of the progress transition.
  const rawStrip = document.createElement('canvas');
  rawStrip.width = strip.width; rawStrip.height = strip.height;
  // Keep strip, line, and crystal CPU-backed so `logoWind.prepareBlow` never hits an 80+ ms GPU readback Finish.
  rawStrip.getContext('2d', { willReadFrequently: true })!.putImageData(strip, 0, 0);
  for (const line of lines) {
    const lg = line.getContext('2d', { willReadFrequently: true })!;
    lg.clearRect(0, 0, line.width, line.height);
    lg.save();
    lg.shadowColor = '#ff7c24a8';
    lg.shadowBlur = 6;
    lg.drawImage(rawStrip, 0, 0);
    lg.restore();
  }
  crystal.getContext('2d', { willReadFrequently: true })!.putImageData(gem, 0, 0);
  ctx.putImageData(art, 0, 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const [i, flag] of back.querySelectorAll<HTMLElement>('.ld-flag').entries()) {
    cloth(source, flag, i === 1, reduced);
  }
  for (const [i, smoke] of back.querySelectorAll<HTMLCanvasElement>('.ld-smoke').entries()) {
    haze(source, smoke, i === 1);
  }
  if (!reduced) {
    smokePlumes(back);
    sparks(back);
  }
  const flares = document.createDocumentFragment();
  for (const [x, y, delay] of [[320, 318, 0], [835, 166, 2.6], [1301, 316, 1.3], [460, 247, 3.4]]) {
    const flare = document.createElement('i');
    flare.className = 'ld-flare';
    flare.style.cssText = `left:${100 * x / w}%;top:${100 * y / art.height}%;animation-delay:-${delay}s`;
    flares.append(flare);
  }
  scene.append(flares);
  root.classList.add('painted');
}

// Cut across the weave, perpendicular to the diagonal running from the loose end to the
// attachment. The normal of this axis points down and right, so a gust bows the cloth out
// instead of shearing the painted folds vertically. One shared position per seam, at every key.
function cloth(source: HTMLImageElement, flag: HTMLElement, right: boolean, still: boolean): void {
  const width = right ? 320 : 448, height = right ? 424 : 400;
  const fabric = document.createElement('canvas');
  fabric.width = width; fabric.height = height;
  const ctx = fabric.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, right ? width - source.naturalWidth : 0, right ? -280 : 0);
  const image = ctx.getImageData(0, 0, width, height);
  const rgba = image.data;
  for (let y = 0, off = 0; y < height; y++) {
    for (let x = 0; x < width; x++, off += 4) {
      const sum = x + y;
      const inside = right ? sum > (x < 115 ? 395 : 332) && sum < 530 : sum < 366;
      const red = rgba[off] - rgba[off + 1] * 2;
      rgba[off + 3] = inside && red > 4 ? (red - 4) * 17 : 0;
      // Keep the lit folds opaque. Adjacent strips overlap by a pixel to cover raster rounding,
      // and translucent highlights would draw a bright seam down every join.
      rgba[off] *= 1.12;
    }
  }
  ctx.putImageData(image, 0, 0);

  const length = (width + height) * Math.SQRT1_2;
  // 8 left + 6 right strips (14 total instead of 56) stay piecewise-linear to <1 px while
  // cutting ~80 compositor layers and 10x fewer WAAPI keyframes.
  const band = right ? 212 : 340, count = right ? 6 : 8;
  const axis = document.createElement('div');
  axis.style.cssText = `width:${100 * length / width}%;aspect-ratio:${length}/${band}`;
  const step = length / count;
  const duration = right ? 8700 : 10200;
  const keys = 36;
  for (let j = 0; j < count; j++) {
    const strip = document.createElement('canvas');
    strip.width = Math.ceil(step + 1); strip.height = band;
    strip.style.left = j * 100 / count + '%';
    strip.style.width = strip.width / length * 100 + '%';
    const g = strip.getContext('2d')!;
    g.translate(-j * step, band / 2);
    g.rotate(Math.PI / 4);
    g.drawImage(fabric, 0, -height);
    axis.append(strip);
    if (still) continue;
    const frames = new Array<{ transform: string }>(keys + 1);
    const u0 = 1 - j / count, u1 = 1 - (j + 1) / count;
    for (let i = 0; i <= keys; i++) {
      const t = 2 * Math.PI * i / keys;
      const rise = billow(u0, t, right);
      const slope = (billow(u1, t, right) - rise) / step;
      frames[i] = { transform: `translateY(${(rise * 100 / band).toFixed(3)}%) skewY(${Math.atan(slope).toFixed(4)}rad)` };
    }
    strip.animate(frames, { duration, iterations: Infinity });
  }
  flag.append(axis);
}

// u runs downwind. Both ends of the upper sash leave the frame, the lower one's tip hangs free.
// Wind arrives in gusts. The long swell leads, the short folds travel faster along the edge.
function billow(u: number, t: number, right: boolean): number {
  const loose = right ? Math.sin(Math.max(0, u - .22) * 2) ** 2 : Math.sin(Math.PI * u) ** 2;
  const gust = .78 + .22 * Math.sin(t * 2 - u * 4);
  const phase = 3 * t - 7 * u + .52 * Math.sin(t - u * 3);
  const swell = (right ? 25 : 33) * Math.sin(phase);
  const curl = 9 * Math.sin(5 * t - 14 * u + .8 * Math.sin(phase));
  const flutter = 3.5 * Math.sin(9 * t - 22 * u);
  return loose * (gust * (swell + curl + flutter) + 7 * Math.sin(t - 3 * u));
}

// Soft-knee tone rolloff LUTs so haze avoids Math.exp per channel per pixel.
function makeKneeLut(knee: number): Uint8Array {
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    const glow = v > 5 ? v - 5 : 0;
    const mapped = 1.2 * (glow < knee ? glow : knee + 12 * (1 - Math.exp((knee - glow) / 12)));
    lut[v] = mapped > 255 ? 255 : mapped;
  }
  return lut;
}
const HAZE_R = makeKneeLut(52);
const HAZE_GB = makeKneeLut(37);

// Drifting banks from the smoke along the lower edge, softened at the edges and lit from below.
// Downsample to 120x60 first so bilinear filtering softens painted sparks without a 50 ms CPU blur.
function haze(source: HTMLImageElement, smoke: HTMLCanvasElement, right: boolean): void {
  const sw = 120, sh = 60;
  const small = document.createElement('canvas');
  small.width = sw; small.height = sh;
  const sc = small.getContext('2d', { willReadFrequently: true })!;
  sc.drawImage(source, right ? 1131 : 0, 730, 540, 168, 0, 0, sw, sh);
  const image = sc.getImageData(0, 0, sw, sh);
  const rgba = image.data;
  const cx = sw * 0.5, cy = sh * 0.5;
  for (let y = 0, off = 0; y < sh; y++) {
    const dy = (y + 0.5 - cy) / cy;
    const dy2 = dy * dy;
    for (let x = 0; x < sw; x++, off += 4) {
      const dx = (x + 0.5 - cx) / cx;
      const dist = Math.sqrt(dx * dx + dy2);
      const mask = dist <= 0.4 ? 1 : dist >= 1 ? 0 : (1 - dist) / 0.6;
      rgba[off] = HAZE_R[rgba[off]];
      rgba[off + 1] = HAZE_GB[rgba[off + 1]];
      rgba[off + 2] = HAZE_GB[rgba[off + 2]];
      rgba[off + 3] = 255 * mask;
    }
  }
  sc.putImageData(image, 0, 0);
  const ctx = smoke.getContext('2d')!;
  ctx.clearRect(0, 0, smoke.width, smoke.height);
  ctx.drawImage(small, 0, 0, smoke.width, smoke.height);
  smoke.classList.add('on');
}

// Two heights of drifting smoke. Bake the eddies once at low resolution (160x112, 4 plumes).
// Bilinear scaling softens the clouds while cutting boot CPU and GPU fragment overdraw.
function smokePlumes(back: HTMLElement): void {
  const cw = 160, ch = 112;
  const cloud = document.createElement('canvas');
  cloud.width = cw; cloud.height = ch;
  const ctx = cloud.getContext('2d', { willReadFrequently: true })!;
  const noise = document.createElement('canvas');
  noise.width = noise.height = 128;
  // CPU-backed to match `cloud` (`willReadFrequently: true`): GPU-backed `noise` forced ~890 ms of sync GPU Finish
  // readbacks during cold Dawn startup on `ctx.drawImage(noise, ...)`.
  const g = noise.getContext('2d', { willReadFrequently: true })!;
  const grain = g.createImageData(128, 128);
  let seed = 71249;
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223;
    grain.data[i] = seed >>> 24;
    grain.data[i + 3] = 255;
  }
  g.putImageData(grain, 0, 0);
  const density = new Uint8Array(cw * ch);
  const frag = document.createDocumentFragment();
  for (const [index, [x, y, size, seconds]] of [
    [10, 88, 60, 10], [90, 86, 62, 12],
    [14, 24, 58, 15], [84, 22, 64, 18],
  ].entries()) {
    const plume = document.createElement('canvas');
    plume.width = cw; plume.height = ch;
    plume.className = index % 2 ? 'ld-plume r' : 'ld-plume';
    const warm = index < 2;
    plume.style.cssText = `left:${x}%;top:${y}%;width:${size}%;animation-duration:${seconds}s;`
      + `animation-delay:-${seconds * (.24 + index * .31)}s`;
    for (let octave = 0; octave < 5; octave++) {
      ctx.globalAlpha = octave === 0 ? 1 : .38 - .06 * octave;
      const span = 6 << octave;
      ctx.drawImage(noise, 3 + index * 5, 11 + index * 7, span, span * .7, 0, 0, cw, ch);
    }
    const billows = ctx.getImageData(0, 0, cw, ch);
    const pixels = billows.data;
    for (let i = 0; i < density.length; i++) density[i] = pixels[i * 4];
    const halfW = cw * 0.5, halfH = ch * 0.5;
    for (let py = 0, p = 0, off = 0; py < ch; py++) {
      const dy = py / halfH - 1;
      const dy2 = dy * dy;
      const light = warm && dy > -0.5 ? dy + 0.5 : 0;
      const rCol = 138 + 80 * light;
      const gCol = 127 - 50 * light;
      const bCol = 124 - 84 * light;
      const scaleA = warm ? 1.42 : 1.12;
      for (let px = 0; px < cw; px++, p++, off += 4) {
        const dx = px / halfW - 1;
        const falloff = 1 - dx * dx - dy2;
        if (falloff <= 0) {
          pixels[off + 3] = 0;
          continue;
        }
        const curl = 5.5 * Math.sin(7 * dx + dy * 4 + index) + 2 * Math.sin(15 * dx - dy * 7);
        const sy = py + Math.round(curl * falloff);
        const sample = sy >= 0 && sy < ch ? density[sy * cw + px] : 0;
        pixels[off] = rCol;
        pixels[off + 1] = gCol;
        pixels[off + 2] = bCol;
        pixels[off + 3] = sample > 98 ? (sample - 98) * falloff * scaleA : 0;
      }
    }
    plume.getContext('2d')!.putImageData(billows, 0, 0);
    frag.append(plume);
  }
  back.append(frag);
}

// Bake glowing embers onto 6 compositor canvas layers (2 left updraft, 2 right updraft, 2 ambient)
// instead of 100 individual DOM elements with blurred box-shadows and custom-property keyframes.
// Cuts ~94 compositor layers and eliminates ~1.5 ms/frame of main-thread UpdateLayoutTree.
function drawSpark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hot: boolean, angle: number): void {
  const glowR = r * (hot ? 4.8 : 3.6);
  const grad = ctx.createRadialGradient(x, y, 0, x, y, glowR);
  if (hot) {
    grad.addColorStop(0, '#fff2c2cc');
    grad.addColorStop(0.2, '#ff680088');
    grad.addColorStop(0.5, '#ff430030');
    grad.addColorStop(1, '#ff410000');
  } else {
    grad.addColorStop(0, '#ffe4a4b0');
    grad.addColorStop(0.24, '#ff580060');
    grad.addColorStop(0.55, '#ff43001e');
    grad.addColorStop(1, '#ff430000');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = hot ? '#fff6ce' : '#ffe7ac';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (hot ? 0.36 : 0.55), r * (hot ? 1.15 : 0.85), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function sparks(back: HTMLElement): void {
  const specs: { cls: string; w: number; h: number; count: number; hot: boolean; dur: number; delay: number; seed: number }[] = [
    { cls: 'ld-sparks l', w: 300, h: 350, count: 16, hot: true, dur: 4.6, delay: 0, seed: 11 },
    { cls: 'ld-sparks l', w: 300, h: 350, count: 16, hot: true, dur: 4.6, delay: -2.3, seed: 29 },
    { cls: 'ld-sparks r', w: 300, h: 350, count: 16, hot: true, dur: 5.0, delay: -1.1, seed: 47 },
    { cls: 'ld-sparks r', w: 300, h: 350, count: 16, hot: true, dur: 5.0, delay: -3.6, seed: 67 },
    { cls: 'ld-sparks a', w: 512, h: 288, count: 26, hot: false, dur: 7.4, delay: -1.2, seed: 89 },
    { cls: 'ld-sparks a', w: 512, h: 288, count: 26, hot: false, dur: 7.4, delay: -4.9, seed: 113 },
  ];
  const frag = document.createDocumentFragment();
  for (const s of specs) {
    const cv = document.createElement('canvas');
    cv.width = s.w; cv.height = s.h;
    cv.className = s.cls;
    cv.style.cssText = `animation-duration:${s.dur}s;animation-delay:${s.delay}s`;
    const g = cv.getContext('2d')!;
    const pad = 16;
    for (let i = 0; i < s.count; i++) {
      const k = i + s.seed;
      const u = (k * 0.6180339887) % 1;
      const v = ((k * 0.3819660113 + i * 0.17) % 1);
      const x = pad + u * (s.w - pad * 2);
      const y = pad + v * (s.h - pad * 2);
      const r = s.hot ? 0.78 + (k * 0.37 % 1) * 0.6 : 0.62 + (k * 0.53 % 1) * 0.45;
      const angle = ((k * 17) % 40 - 20) * Math.PI / 180;
      drawSpark(g, x, y, r, s.hot, angle);
    }
    frag.append(cv);
  }
  back.append(frag);
}
