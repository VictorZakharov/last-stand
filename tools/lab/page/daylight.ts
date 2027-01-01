// The same village frame with different daylight. Like photo mode, refresh the light without advancing the clock.
import { DAY, START_SPOTS } from '../../../src/data/village';
import { heldVoices } from '../../../src/core/audio';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import { RUST } from '../../../src/engine';
import { frameDrawn } from './clipFrame';
import {
  RAIN_PREVIEW, rainAtHome, rainCamera, rainContacts, rainHair, shelterFilm, wetSquare, wetStones,
} from './rainPreview';
import { seenNow } from './seen';
import { heldHour, holdHour } from '../../../src/game/clock';
import { G } from '../../../src/state';
import { NOON, villageDaylight } from '../../../src/world/village';
import { tileOf } from './hallGlow';
import type { Lab, Pictured, Report } from './lab';
import { drawFrame, drawNow, lightLine, lightOf } from './light';
import { viewBy } from './villageHallCull';
import { standAt } from './villageShots';
import { checkTwilight, twilightFrames } from './villageTwilight';

/** Which extra frames to draw at each spot. */
export interface DaylightOptions {
  palettes: boolean;
  showers?: boolean;
  rainwalk?: boolean;
  film?: boolean;
  twilight: boolean;
  canary: boolean;
}

type Daylight = typeof NOON;

// The village before the daylight lift. Keep the reference independent of the game's tuning.
const BEFORE: Daylight = {
  fog: 0xb4cce0, sky: [0.16, 0.38, 0.78], hemi: 0xd8e8ff, ground: 0x4a5a28, hemiI: 1.45,
  light: 0xfff4e2, lightI: 4, env: 0.75, adapt: 2.3, eyes: 1,
};

// Only these pictures vary the palette. Nothing here is shipped with the game.
const ALTERNATIVES: Record<string, Daylight> = {
  linen: {
    ...BEFORE, fog: 0xc5dbea, sky: [0.20, 0.46, 0.88], hemi: 0xeaf4ff, ground: 0xa19876, hemiI: 2.2,
    light: 0xfff2d9, lightI: 4.25,
  },
  honey: {
    ...BEFORE, fog: 0xf5dcb6, sky: [0.30, 0.46, 0.75], hemi: 0xffedce, ground: 0xc49050, hemiI: 2.35,
    light: 0xffd793, lightI: 5.5,
  },
  alpine: {
    ...BEFORE, fog: 0xafdcff, sky: [0.10, 0.40, 1], hemi: 0xbedfff, ground: 0x869ec2, hemiI: 2.65,
    light: 0xe6f6ff, lightI: 4.6,
  },
  peach: {
    ...BEFORE, fog: 0xffd6c8, sky: [0.42, 0.43, 0.83], hemi: 0xffddda, ground: 0xc78b77, hemiI: 2.55,
    light: 0xffd4bc, lightI: 5.1,
  },
  mint: {
    ...BEFORE, fog: 0xb2e8d9, sky: [0.12, 0.58, 0.77], hemi: 0xd2ffed, ground: 0x89af77, hemiI: 2.15,
    light: 0xf5ffe7, lightI: 4.1,
  },
  lilac: {
    ...BEFORE, fog: 0xdad4fc, sky: [0.29, 0.32, 0.86], hemi: 0xd8d5ff, ground: 0xb38ab9, hemiI: 2.7,
    light: 0xffefd5, lightI: 4.3,
  },
  buttercup: {
    ...BEFORE, fog: 0xe6eed1, sky: [0.19, 0.52, 0.78], hemi: 0xfff9d0, ground: 0xbabd70, hemiI: 2.45,
    light: 0xffeba4, lightI: 5,
  },
};

/** Apply the palette exactly as the village does at the held hour. */
function lit(lab: Lab, palette: Daylight) {
  Object.assign(NOON, palette);
  G.arena.update(0, G.time);
  return drawFrame(lab);
}

const brighter = (mean: number, before: number) => mean > before * 1.02;

/** Measure each palette on the same frame, keeping the canary out of the pictures. */
export async function compareDaylight(lab: Lab, options: DaylightOptions): Promise<Report> {
  if (options.twilight) return twilightFrames(lab);
  if (options.showers) {
    const saved = heldHour();
    const spot = START_SPOTS[0];
    const moments: Pictured[] = [];
    const problems: string[] = [];
    const lines: string[] = [];
    await lab.setup({ view: 'third' });
    const slider = document.querySelector<HTMLInputElement>('#opt-weather');
    if (!slider) throw new Error('Missing village weather slider');
    const previous = slider.valueAsNumber;
    const choose = (index: number) => {
      slider.valueAsNumber = index;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    };
    try {
      choose(0);
      await standAt(lab, ...spot.at, spot.facing, 17);
      // The trip back from the arena uses the pause panel. Hide it only once we are in the village.
      showOverlays(false);
      showPanels(false);
      await lab.settle(42);
      if (options.rainwalk) {
        choose(5);
        const { rainWalk } = await import('./rainWalk');
        return await rainWalk(lab, !!options.film, () => choose(1));
      }
      if (options.film) {
        for (const [i, stop] of RAIN_PREVIEW.entries()) {
          choose(stop.index);
          const until = RAIN_PREVIEW[i + 1]?.at ?? 10.5;
          for (let frame = stop.at * 30; frame < until * 30; frame++) {
            await lab.step(2);
            if (frame >= 90 && frame < 180) rainCamera('barrel');
            if (frame >= 180 && frame < 258) rainCamera('bench');
            moments.push(frameDrawn(lab, 'rain-' + frame, 720));
          }
        }
        await shelterFilm(lab, choose, moments);
        return { text: 'Rain and leaving shelter at 30 fps', moments, problems };
      }
      const baseline = heldVoices();
      rainContacts(lines, problems);
      const levels: number[] = [];
      const close = (view: 'barrel' | 'bench', label: string) => {
        rainCamera(view);
        drawNow(lab);
        const canvas = drawFrame(lab);
        if (view === 'bench') {
          const light = lightOf(canvas);
          lines.push(label + ' paving ' + lightLine(light));
          if (light.nearWhite > 0.005) problems.push(label + ' glare around the bench');
        }
        moments.push({ label: view + '-' + label, tiles: [tileOf(view, canvas)], notes: [] });
      };
      for (const [label, minute, wet] of [['before', -22, false], ['shower', 0, true],
        ['drying', 11, false], ['after', 22, false]] as const) {
        const hour = 17 + (17 + minute) / 60;
        holdHour(hour);
        G.arena.setHour(hour);
        await lab.step(12);
        const rain = G.arena.shownGroup().getObjectByName('passing shower');
        if (!rain || rain.visible !== wet) problems.push(label + ' precipitation disagrees with the clock');
        moments.push({ label, tiles: [tileOf(label, drawFrame(lab))], notes: [] });
        const water = G.arena.shownGroup().getObjectByName('rain barrel water');
        if (!water) throw new Error('Missing water in the yard barrel');
        levels.push(water.position.y);
        if (label !== 'after') close('barrel', label);
      }
      lines.push('Barrel water in cm ' + levels.map(y => (100 * y).toFixed(1)).join(', '));
      if (!(levels[0] < levels[1] && levels[1] < levels[2] && levels[2] < 0.84 && levels[3] < levels[2])) {
        problems.push('The barrel must fill below the rim and drain after the shower');
      }
      // A dry hour held still. The slider alone must change the rain, and Auto must clear it again.
      const labels = ['Auto', 'Clear', 'Overcast', 'Drizzle', 'Rain', 'Downpour'];
      for (const index of [1, 2, 3, 4, 5, 0]) {
        choose(index);
        await lab.step(3);
        const label = labels[index];
        const rain = G.arena.shownGroup().getObjectByName('passing shower');
        if (!rain || rain.visible !== (index >= 3)) problems.push(label + ' did not set precipitation');
        if (heldVoices() - baseline !== Number(index >= 3)) problems.push(label + ' rain voice count');
        if (document.querySelector('#opt-weather-value')?.textContent !== label) problems.push(label + ' not shown');
        if (index !== 0) moments.push({ label: 'slider-' + label, tiles: [tileOf(label, drawFrame(lab))], notes: [] });
        if (index >= 3 && RUST.backend === 'webgpu') {
          const frame = await seenNow(lab);
          const pixels = frame.shown(mesh => mesh === rain).pixels;
          lines.push(label + ' pixels ' + pixels);
          if (!pixels) problems.push(label + ' drew no drops');
          if (options.canary && index === 5 && rain) {
            rain.visible = false;
            const hidden = await seenNow(lab);
            if (hidden.shown(mesh => mesh === rain).pixels) problems.push('Counted rain behind a hidden mesh');
            rain.visible = true;
          }
        }
        if (index === 1) close('bench', 'dry');
        if (index === 5) {
          const start = rainHair(lab, moments, 'start');
          await lab.settle(265);
          const soaked = rainHair(lab, moments, 'wet');
          lines.push('Hair in rain ' + start.toFixed(2) + ' to ' + soaked.toFixed(2));
          if (!(soaked > start && soaked > 0.8)) problems.push('Exposed hair stayed dry');
          close('bench', 'wet');
          if (options.canary) wetStones(lab, moments, lines, problems);
          wetSquare();
          moments.push({ label: 'pools-day', tiles: [tileOf('day', drawFrame(lab))], notes: [] });
          await viewBy(lab, 'top');
          moments.push({ label: 'Above', tiles: [tileOf('top', drawFrame(lab))], notes: [] });
          await standAt(lab, ...spot.at, spot.facing, 0);
          moments.push({ label: 'Night', tiles: [tileOf('night', drawFrame(lab))], notes: [] });
          close('bench', 'night');
          wetSquare();
          moments.push({ label: 'pools-night', tiles: [tileOf('night', drawFrame(lab))], notes: [] });
          await rainAtHome(lab, choose, lines, problems);
          await standAt(lab, ...spot.at, spot.facing, 17 + 39 / 60);
        }
      }
      lines.push('Square at 16:55, 17:17 and 17:39. All six weather settings on ' + RUST.backend);
      return { text: lines.join('\n'), problems, moments };
    } finally {
      showOverlays(true);
      showPanels(true);
      choose(previous);
      holdHour(saved);
    }
  }
  const game = { ...NOON };
  const hour = heldHour();
  const palettes = { before: BEFORE, game, ...(options.palettes ? ALTERNATIVES : {}) };
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  // The moon also crosses high over the horizon. Only the sun may reduce bloom and mist.
  let previous = villageDaylight(0);
  for (let minute = 0; minute <= 24 * 60; minute++) {
    const at = minute / 60, share = villageDaylight(at);
    const night = at <= DAY.dawn || at >= DAY.dusk;
    if (!(share >= 0 && share <= 1) || (night && share !== 0) || Math.abs(share - previous) > 0.02) {
      problems.push('Unexpected daylight at minute ' + minute + ': ' + share);
      break;
    }
    previous = share;
  }
  await lab.setup({ view: 'third' });
  try {
    for (const place of ['square', 'cottages', 'overhead']) {
      const spot = START_SPOTS[place === 'cottages' ? 1 : 0];
      await standAt(lab, ...spot.at, spot.facing, 12);
      if (place === 'overhead') await viewBy(lab, 'top');
      if (G.arena.place !== 'village' || heldHour() !== 12) throw new Error('Expected the village at noon');
      if (G.arena.villageDaylight !== 1) problems.push('Village daylight did not reach full strength at noon');
      drawFrame(lab);
      let reference = 0;
      for (const [name, palette] of Object.entries(palettes)) {
        const label = place + '-' + name;
        const frame = lit(lab, palette);
        const light = lightOf(frame);
        if (!(light.mean > 0)) problems.push(label + ' has no light');
        if (name === 'before') reference = light.mean;
        else if (!brighter(light.mean, reference)) problems.push(label + ' barely changed or became darker');
        lines.push(label + ' ' + lightLine(light));
        moments.push({ label, tiles: [tileOf(place, frame)], notes: [] });
      }
      if (options.canary) {
        const dark = lightOf(lit(lab, { ...BEFORE, hemiI: 0.1, lightI: 0.2 }));
        if (brighter(dark.mean, reference) || dark.mean >= reference) problems.push(place + ' missed a dim noon');
      }
      Object.assign(NOON, game);
    }
    // Vary the sunlight on a frozen moonlit scene. This also exercises the actual sky uniforms.
    const spot = START_SPOTS[0];
    await standAt(lab, ...spot.at, spot.facing, 0);
    if (G.arena.villageDaylight !== 0) problems.push('Daylight reached the village at midnight');
    drawFrame(lab);
    const night = lightOf(lit(lab, game));
    const check = lightOf(lit(lab, { ...game, sky: [4, 0, 0], lightI: 50, hemiI: 20 }));
    if (!(night.mean > 0) || Math.abs(night.mean - check.mean) > 0.0001) {
      problems.push('Changing the sun altered the midnight frame');
    }
    lines.push('midnight ' + lightLine(night));
    Object.assign(NOON, game);
    await checkTwilight(lab, lines, problems, options.canary);
  } finally {
    Object.assign(NOON, game);
    holdHour(hour);
  }
  return { text: lines.join('\n'), problems, moments };
}
