// Uninterrupted footage of each input. No pose scoring.
import { dazedField } from '../../../src/fx/dazed';
import { frameParts } from '../../../src/perf/sceneParts';
import { screenShakeOn, setScreenShake } from '../../../src/core/screenShake';
import { CAMERA } from '../../../src/data/balance';
import { time } from '../../../src/dev/index';
import { render, cameraYaw, turnBy, setZoom, settleCamera, showOverlays, showPanels } from '../../../src/core/renderer';
import type { Lab, Pictured, Report } from './lab';
import { clearLane, waysOf } from './lanes';
import { bindKnown } from './cast';
import { canvasOf, readOpaque } from './pixels';
import { playInto } from '../../../src/core/audio';
import { wavBytes } from './soundMeasure';
import { aimInView, CleaveInputs } from './cleaveInputs';
import { Vec3 } from './sceneApi';

export interface Take {
  encounter: 'study' | 'near' | 'angles' | 'all';
  quarter: boolean;
  plain: boolean;
}

function capture(lab: Lab, index: number, controls: CleaveInputs, plain: boolean, quality: number): Pictured {
  const hidden = plain ? frameParts().filter(p => /^(the particles |what's blended:)/.test(p.name)
    && /\(\d+\)$/.test(p.name)) : [];
  const drawing = lab.drawing;
  try {
    lab.drawing = true;
    showPanels(false);
    showOverlays(false);
    for (const part of hidden) part.change(false);
    if (plain) dazedField.clear();
    render();
    const frame = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
    controls.paint(frame, true);
    return { label: String(index).padStart(4, '0'), notes: [], tiles: [
      { view: 'fight', width: frame.width, height: frame.height, png: frame.toDataURL('image/jpeg', quality) },
    ] };
  } finally {
    for (const part of hidden) part.change(true);
    showOverlays(true);
    showPanels(true);
    lab.drawing = drawing;
  }
}

export async function showcase(lab: Lab, options: Take): Promise<Report & { audio: string }> {
  // Initial bearing in degrees, centre distance, one held press or two taps.
  const marks: [number, number, boolean][] = options.encounter === 'all'
    ? [[0, 2.06, false], [0, 1.29, true], [-65, 1.65, false], [60, 2.31, false], [168, 2.06, false]]
    : options.encounter === 'angles' ? [[-65, 1.65, false], [60, 2.31, false], [168, 2.06, false]]
    : options.encounter === 'near' ? [[0, 1.29, false], [0, 1.29, true]] : [[0, 2.06, false], [0, 2.06, true]];
  const factor = options.quarter ? 4 : 1, length = 126;
  const frames = marks.length * length;
  // The server receives a single JSON string. At 0.96 the 1,260
  // images of a full quarter-speed reel exceeded Node's string limit.
  const quality = options.quarter && marks.length > 3 ? 0.88 : 0.96;
  const rate = 48000, end = frames * (options.quarter ? 4 : 1);
  const scale = time.scale;
  const shake = screenShakeOn();
  const audio = new OfflineAudioContext(2, rate * end / 60, rate);
  let rendered: Promise<AudioBuffer> | undefined;
  let restore: (() => void) | undefined;
  const advance = async (i: number) => {
    if (!i) { restore = playInto(audio); return; }
    const boundary = audio.suspend(i / 60);
    if (rendered) void audio.resume();
    else rendered = audio.startRendering();
    await boundary;
  };
  try {
    if (options.plain) setScreenShake(false);
    const step = options.plain ? async () => {} : advance;
    const moments: Pictured[] = [];
    const lines: string[] = [];
    for (const [angle, distance, hold] of marks) {
      time.scale = 1;
      await lab.showOn({ width: 1280, height: 720, ratio: 1 });
      await lab.setup({ gear: 'oneHanded', weapon: 'Sword', wear: ['chest', 'hands'], rarity: 'legendary' });
      const lane = clearLane([12, 14], 0, { long: 15, wide: 5 });
      const { forward, left } = waysOf(lane.facing);
      const base = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, 5);
      const hero = lab.player, start = lane.facing + angle * Math.PI / 180;
      hero.place(base, start);
      const tapOnly = options.encounter === 'near' && !hold;
      turnBy(lane.facing - (hold || tapOnly ? 1.36 : 2.15) - cameraYaw());
      setZoom(CAMERA.minZoom);
      settleCamera(hero.pos);
      bindKnown('cleave');
      const foe = lab.spawnFoe('brute', base.clone().addScaledVector(forward, distance), { facing: lane.facing + Math.PI });
      foe.rooted = foe.cd = 20;
      await lab.until(() => !foe.spawning, 180, 'no Brute');
      hero.place(base, start);
      const initial = base.clone().addScaledVector(new Vec3(Math.sin(start), 0, Math.cos(start)), 1.4);
      const controls = new CleaveInputs(hold ? 'Sword  /  Hold' : 'Sword  /  Tap', options.quarter, true);
      time.scale = 1 / factor;
      const life = foe.life;
      for (let tick = 0; tick < length * factor; tick++) {
        await step(lines.length * length * factor + tick);
        const t = tick / factor;
        const to = t < 48 && angle ? initial : foe.pos.clone().addScaledVector(left, Math.max(0, 1 - t / 45) * 0.52);
        const input = { aim: aimInView(hero.pos, to), keys: [],
          m0: hold ? t >= 9 && t < 43 : (t >= 9 && t < 14) || (!tapOnly && t >= 60 && t < 65) };
        const before = foe.life;
        await lab.step(1, () => input);
        controls.read(t, input, lab, foe.life < before);
        if (!options.quarter || tick % 2 === 0) moments.push(capture(lab, moments.length, controls, options.plain, quality));
      }
      lines.push((tapOnly ? 'Draw only, ' : hold ? 'Hold, ' : 'Draw then attack, ') + angle + ' degrees, ' + distance + 'm, life change ' + (life - foe.life).toFixed(2));
    }
    const result = { text: lines.join('\n'), moments, problems: [] };
    if (options.plain) return { ...result, audio: '' };
    void audio.resume();
    const buffer = await rendered!;
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const bytes = wavBytes(channels, rate);
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return { ...result, audio: btoa(text) };
  } finally {
    time.scale = scale;
    if (options.plain) setScreenShake(shake);
    restore?.();
  }
}
