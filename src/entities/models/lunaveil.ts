// Lunaveil, a crowned dusk moth. The wings close over a low, open heart after the last echo,
// shear forward like two sickles for Moonshear, and lift in a high V before Starfall.
import { DoubleSide } from '../../engine/api/index.ts';
import type { AnimState, Model } from '../../types';
import { createKit } from '../../core/materials';
import { ECHO, FLOCK, FLOCK_TIME, SHEAR, STARS } from '../../data/foes/lunaveil';
import { sculptSteps } from './form/lay';
import { Sculpt } from './shapes';
import { built } from './steps';
import { mothRig } from './sculpts/bosses/lunaveil/rig';

function ease(x: number): number {
  const s = Math.max(0, Math.min(1, x));
  return s * s * (3 - 2 * s);
}

export function buildLunaveil(): Model {
  const rig = mothRig();
  const { root, body, head, tail, heart, sides } = rig;
  const kit = createKit(0x80fff2);
  const shell = kit.std({ vertexColors: true, roughness: 0.35, metalness: 0.18 });
  const down = kit.std({ vertexColors: true, roughness: 0.96 });
  const silk = kit.std({ vertexColors: true, side: DoubleSide, roughness: 0.48, emissive: 0x121331 });
  const moon = kit.glow(0x7afff7, 1.4);
  const ember = kit.std({ color: 0xffbc54, metalness: 0.26, roughness: 0.2, emissive: 0xff8539 });
  const sculpt = new Sculpt('lunaveil').glow(moon).glow(ember);
  built(sculptSteps(sculpt, 'lunaveil', rig, { shell, down, silk, moon, ember }));

  function animate({ t, boss, action, dead, hit, move }: AnimState): void {
    const fall = ease(dead), phase = boss?.phase ? 1 : 0;
    const open = boss?.weak ?? 0;
    const fold = ease(open / 0.21) * ease((ECHO.weak - open) / 0.22);
    const beat = t * 6.8;
    let lift = 0, slash = 0, flare = 0, stroke = 0;
    if (action?.name === 'echoes') {
      const time = action.t * (ECHO.warn + (1 + phase) * ECHO.delay + ECHO.weak);
      for (let i = 0; i < 2 + phase; i++) {
        const dt = time - i * ECHO.delay;
        stroke += ease(dt / 0.13) * (1 - ease((dt - 0.13) / 0.41));
      }
    } else if (action?.name === 'moonshear') {
      const time = action.t * (SHEAR.warn + (2 + phase) * SHEAR.delay + SHEAR.recover);
      flare = ease(time / 0.48) * (1 - ease((time - SHEAR.warn + 0.24) / 0.25));
      slash = ease((time - SHEAR.warn + 0.24) / 0.24) * (1 - ease((time - SHEAR.warn - 0.25) / 0.63));
    } else if (action?.name === 'flock') {
      const time = action.t * FLOCK_TIME;
      lift = ease(time / FLOCK.gather) * (1 - ease((time - FLOCK.gather) / 0.18));
      stroke = ease((time - FLOCK.gather) / 0.18) * (1 - ease((time - FLOCK.gather - 0.18) / 0.36));
    } else if (action?.name === 'starfall') {
      const time = action.t * (STARS.warn + STARS.recover);
      lift = ease(time / 0.92) * (1 - ease((time - STARS.warn + 0.29) / 0.32));
      stroke = ease((time - STARS.warn + 0.29) / 0.29) * (1 - ease((time - STARS.warn) / 0.57));
    }
    const spread = 1 - Math.max(lift, stroke, fold, flare, slash, fall);
    const sway = Math.sin(t * 2.1);
    body.position.y = (2.1 + 0.115 * Math.sin(beat - 0.9) * spread + 0.72 * lift
      - 0.29 * stroke - 0.53 * fold - 0.21 * slash) * (1 - 0.82 * fall);
    body.rotation.set(-0.15 + move * 0.31 + stroke * 0.31 - lift * 0.37 + slash * 0.41
      - hit * 0.28 - fall * 1.35, 0.09 * sway * spread, 0.065 * sway * spread + 0.33 * fall);
    head.rotation.set(-0.09 - 0.13 * move + 0.55 * fold + 0.39 * lift - 0.22 * slash, -0.12 * sway, 0.08 * sway);
    tail.rotation.set(0.12 * Math.cos(beat - 0.71) + 0.52 * fold - 0.39 * lift, 0.22 * sway, 0);
    heart.scale.setScalar(0.61 + 0.06 * Math.sin(t * 5) + fold * 0.84);
    heart.rotation.y = t * 1.8;
    ember.emissiveIntensity = 0.56 + fold * 2.2 + lift * 0.9;
    moon.emissiveIntensity = 1.3 + phase * 0.85 + 0.7 * flare;
    for (const { upper, lower, plate, feeler, claws, s } of sides) {
      const sweep = 0.24 + 0.91 * fold + fall + flare * 0.54 - slash * 1.3 - 0.36 * lift;
      const flap = (0.51 + move * 0.13) * spread;
      upper.rotation.y = s * (sweep + flap * Math.sin(beat) - 0.68 * stroke);
      lower.rotation.y = s * (sweep * 0.81 + flap * Math.sin(beat - 0.69) - 0.32 * stroke);
      upper.rotation.z = s * (0.05 * Math.cos(beat) + phase * 0.09 + 0.46 * lift - 0.53 * stroke - 0.32 * slash);
      lower.rotation.z = s * (0.07 * Math.cos(beat - 0.42) - 0.18 * lift + 0.31 * fold + 0.19 * stroke);
      plate.rotation.z = s * 0.95 * fold;
      feeler.rotation.x = 0.12 * Math.cos(beat - 0.77) + 0.48 * stroke;
      feeler.rotation.z = s * (0.1 * sway + 0.3 * lift - 0.23 * fold);
      claws.rotation.x = -0.18 + 0.14 * Math.sin(beat - 1) - 0.81 * slash + 0.49 * lift;
      claws.rotation.z = s * (0.17 * Math.cos(beat - 0.41) - 0.45 * fold + 0.38 * lift);
    }
  }
  return { root, kit, height: 3.68, head, animate, dispose() { kit.dispose(); } };
}
