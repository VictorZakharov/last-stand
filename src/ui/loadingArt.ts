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
  const ctx = shield.getContext('2d', { willReadFrequently: true })!;
  // The reference has example labels below the dial. The page supplies the live ones.
  ctx.drawImage(source, 0, 0, shield.width, 812, 0, 0, shield.width, 812);
  const art = ctx.getImageData(0, 0, shield.width, shield.height);
  const pixels = art.data;

  // Separate sky from crest along the rim of the dial and the silhouette of the wordmark.
  // Feather the dark perimeter so a portrait layout can move the two banners to the corners.
  const fade = (distance: number): number => Math.max(0, Math.min(1, distance));
  for (let y = 0; y < art.height; y++) {
    const top = fade(y / 20), bottom = fade((812 - y) / 10);
    const sky = fade((714 - y) / 118);
    const titleBand = fade(Math.min(y - 272, 507 - y) / 32);
    const staffWidth = 52 + 48 * fade((258 - y) / 96);
    const bowHeight = fade(Math.min(y - 60, 752 - y) / 38);
    for (let x = 0; x < art.width; x++) {
      const dx = Math.abs(x - 836);
      const title = fade((651 - dx) / 38) * titleBand * fade((x - 215) / 28);
      // The crystal, foot of the staff and both recurves reach beyond the dial.
      const staff = fade(Math.min(staffWidth - Math.abs(x - 503), 759 - y) / 32);
      const bow = fade((141 - Math.abs(x - 1152)) / 36) * bowHeight;
      const radius = Math.sqrt(dx * dx + (y - 412) ** 2);
      // Let smoke show through the dark gaps in the dial while keeping the tracery lit.
      const red = pixels[(y * art.width + x) * 4];
      const metal = fade((red - 14) / 36);
      const dial = fade((460 - radius) / 204) + metal * fade((457 - radius) / 46);
      const edge = Math.max(fade(dial), title, staff, bow);
      // Below the weapons keep the fine gold arc, fading out the painted smoke behind it.
      pixels[(y * art.width + x) * 4 + 3] = 255 * edge * top * bottom * Math.max(sky, fade((red - 47) / 34));
    }
  }
  // The gold is already in the picture. Span its narrow footprint with the background above
  // and below it, leaving the sword intact. Each window reveals its own side of the same
  // strip so the gust can still take the whole engraving from either canvas.
  const lines = scene.querySelectorAll<HTMLCanvasElement>('.ld-window canvas');
  const strip = ctx.createImageData(lines[0].width, lines[0].height);
  for (let x = 244; x < 244 + strip.width; x++) {
    if (x >= 798 && x < 878) continue;
    const jewel = Math.min(Math.abs(x - 780), Math.abs(x - 894));
    const half = Math.max(11, 20 - Math.floor(jewel * .5));
    const a = 475 - half, b = 475 + half;
    for (let y = a + 1; y < b; y++) {
      const t = (y - a) / (b - a);
      // Keep the dark sky transparent at the ends. An opaque rectangle cuts into moving smoke.
      const dest = ((y - 450) * strip.width + x - 244) * 4;
      const src = (y * art.width + x) * 4;
      strip.data[dest + 3] = 255 * fade(Math.min(y - a, b - y) / 5) * fade((pixels[src] - 15) / 30);
      for (let c = 0; c < 3; c++) {
        strip.data[dest + c] = pixels[src + c];
        const i = x * 4 + c, row = art.width * 4;
        pixels[i + y * row] = pixels[i + a * row] * (1 - t) + pixels[i + b * row] * t;
      }
    }
  }
  for (const line of lines) line.getContext('2d')!.putImageData(strip, 0, 0);
  ctx.putImageData(art, 0, 0);
  for (const [i, flag] of back.querySelectorAll<HTMLElement>('.ld-flag').entries()) {
    cloth(source, flag, i === 1);
  }
  for (const [i, smoke] of back.querySelectorAll<HTMLCanvasElement>('.ld-smoke').entries()) {
    haze(source, smoke, i === 1);
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    smokePlumes(back);
    sparks(back);
  }
  for (const [x, y, delay, kind] of [
    [331, 317, 0], [835, 166, 2.6], [1311, 316, 1.3], [726, 423, 3.4], [499, 98, 1.9, 'crystal'],
  ] as const) {
    const flare = document.createElement('i');
    flare.className = kind ? 'ld-flare ' + kind : 'ld-flare';
    flare.style.cssText = `left:${100 * x / art.width}%;top:${100 * y / art.height}%;animation-delay:-${delay}s`;
    scene.append(flare);
  }
  root.classList.add('painted');
}

// Cut across the weave, perpendicular to the diagonal running from the loose end to the
// attachment. The normal of this axis points down and right, so a gust bows the cloth out
// instead of shearing the painted folds vertically. One shared position per seam, at every key.
function cloth(source: HTMLImageElement, flag: HTMLElement, right: boolean): void {
  const width = right ? 320 : 448, height = right ? 424 : 400;
  const fabric = document.createElement('canvas');
  fabric.width = width; fabric.height = height;
  const ctx = fabric.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, right ? width - source.naturalWidth : 0, right ? -280 : 0);
  const image = ctx.getImageData(0, 0, width, height);
  const rgba = image.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const y = Math.floor(i / 4 / width), x = i / 4 % width;
    const inside = right ? x + y > (x < 115 ? 395 : 332) && x + y < 530 : x + y < 366;
    const red = rgba[i] - rgba[i + 1] * 2;
    rgba[i + 3] = inside ? Math.max(0, red - 4) * 17 : 0;
    // Keep the lit folds opaque. Adjacent strips overlap by a pixel to cover raster rounding,
    // and translucent highlights would draw a bright seam down every join.
    rgba[i] *= 1.12;
  }
  ctx.putImageData(image, 0, 0);

  const length = (width + height) * Math.SQRT1_2;
  const band = right ? 212 : 340, count = right ? 26 : 30;
  const axis = document.createElement('div');
  axis.style.cssText = `width:${100 * length / width}%;aspect-ratio:${length}/${band}`;
  flag.append(axis);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = length / count;
  const duration = right ? 8700 : 10200;
  const keys = 96;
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
    const frames = Array.from({ length: keys + 1 }, (_, i) => {
      const t = 2 * Math.PI * i / keys;
      const rise = billow(1 - j / count, t, right);
      const slope = (billow(1 - (j + 1) / count, t, right) - rise) / step;
      return { transform: `translateY(${rise * 100 / band}%) skewY(${Math.atan(slope)}rad)` };
    });
    strip.animate(frames, { duration, iterations: Infinity });
  }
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


// Drifting banks from the smoke along the lower edge, softened at the edges and lit from below.
function haze(source: HTMLImageElement, smoke: HTMLCanvasElement, right: boolean): void {
  const ctx = smoke.getContext('2d', { willReadFrequently: true })!;
  // Sample the open sky either side of the tip, above the two footer links.
  ctx.filter = 'blur(9px)';
  ctx.drawImage(source, right ? 1131 : 0, 730, 540, 168, 0, 0, 600, 300);
  ctx.filter = 'none';
  // Roll off the painted sparks into the surrounding glow. A hard cutoff leaves dark holes.
  const image = ctx.getImageData(0, 0, smoke.width, smoke.height);
  const rgba = image.data;
  for (let i = 0; i < rgba.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const glow = Math.max(0, rgba[i + c] - 5);
      const knee = c === 0 ? 52 : 37;
      rgba[i + c] = 1.2 * (glow < knee ? glow : knee + 12 * (1 - Math.exp((knee - glow) / 12)));
    }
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

// Two heights of drifting smoke. Bake the eddies once at low resolution. Different scales
// of the same noise add fine wisps to each billow without large live filters on a phone.
function smokePlumes(back: HTMLElement): void {
  const cloud = document.createElement('canvas');
  cloud.width = 320; cloud.height = 224;
  const ctx = cloud.getContext('2d', { willReadFrequently: true })!;
  const noise = document.createElement('canvas');
  noise.width = noise.height = 128;
  const g = noise.getContext('2d')!;
  const grain = g.createImageData(128, 128);
  let seed = 71249;
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223;
    grain.data[i] = seed >>> 24;
    grain.data[i + 3] = 255;
  }
  g.putImageData(grain, 0, 0);
  for (const [index, [x, y, size, seconds]] of [
    [5, 90, 56, 9], [95, 85, 60, 11], [48, 110, 74, 13],
    [8, 29, 52, 15], [88, 24, 68, 17], [52, 4, 62, 19],
  ].entries()) {
    const plume = document.createElement('canvas');
    plume.width = cloud.width; plume.height = cloud.height;
    plume.className = 'ld-plume';
    const warm = index < 3;
    plume.style.cssText = `left:${x}%;top:${y}%;width:${size}%;animation-duration:${seconds}s;`
      + `animation-delay:-${seconds * (.24 + index * .31)}s;--wind:${index % 2 ? -1 : 1}`;
    for (let octave = 0; octave < 5; octave++) {
      ctx.globalAlpha = octave === 0 ? 1 : .38 - .06 * octave;
      const span = 6 << octave;
      ctx.drawImage(noise, 3 + index * 5, 11 + index * 7, span, span * .7, 0, 0, cloud.width, cloud.height);
    }
    const billows = ctx.getImageData(0, 0, cloud.width, cloud.height);
    const pixels = billows.data;
    // Bend the broad banks into thinner, curling strands before the compositor carries them.
    const density = new Uint8Array(cloud.width * cloud.height);
    for (let i = 0; i < density.length; i++) density[i] = pixels[i * 4];
    for (let i = 0; i < pixels.length; i += 4) {
      const dx = i / 4 % cloud.width / (cloud.width / 2) - 1;
      const dy = Math.floor(i / 4 / cloud.width) / (cloud.height / 2) - 1;
      const falloff = Math.max(0, 1 - dx * dx - dy * dy);
      const curl = 11 * Math.sin(7 * dx + dy * 4 + index) + 4 * Math.sin(15 * dx - dy * 7);
      const sample = density[i / 4 + Math.round(curl * falloff) * cloud.width];
      const light = warm ? Math.max(0, dy + .5) : 0;
      pixels[i + 3] = Math.max(0, sample - 98) * falloff * (warm ? 1.42 : 1.12);
      pixels[i] = 138 + 80 * light;
      pixels[i + 1] = 127 - 50 * light;
      pixels[i + 2] = 124 - 84 * light;
    }
    plume.getContext('2d')!.putImageData(billows, 0, 0);
    back.append(plume);
  }
}

// Distant pinpricks hang in the air. Brighter cinders lift in the updraft from the two
// hot corners and bank with it. Negative delays give the first paint a sky already in motion.
function sparks(back: HTMLElement): void {
  for (let i = 0; i < 100; i++) {
    const ember = document.createElement('i');
    const hot = i % 3 === 0;
    const spread = i * 61.803 % 100;
    const x = hot ? (i % 2 ? spread * .32 : 100 - spread * .32) : spread;
    const y = hot ? 80 + i * 17 % 29 : 9 + i * 53 % 103;
    const wind = (x < 50 ? 1 : -1) * (5 + i * 7 % 12);
    const duration = hot ? 3 + i * .83 % 3 : 5 + i * 1.71 % 6;
    ember.className = hot ? 'ld-ember hot' : 'ld-ember';
    ember.style.cssText = `left:${x}%;top:${y}%;--wind:${wind}vw;--bend:${i * 11 % 9 - 4}vw;`
      + `animation-duration:${duration}s;animation-delay:-${duration * (i * .379 % 1)}s`;
    back.append(ember);
  }
}
