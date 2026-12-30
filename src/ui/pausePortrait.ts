// A turnable portrait of the hero in the space beside Settings. Keep the scene only
// while comparing colours. Neither the live player nor the guide's cached
// portraits are posed, dyed or replaced for this.
import { sceneApart } from '../core/renderer';
import { hairColour } from '../data/heroLooks';
import { headOfPreset } from '../entities/models/head';
import { modelSteps } from '../entities/models/index';
import { heroHead, type HeroHead } from '../entities/models/person/heroHead';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import type { Model } from '../types';
import { TOUCH } from './controlsSheet';
import { drawnNow, staged, type Framed } from './guide/portraitDraw';
import { handedOver } from './guide/portraits';
import { now, reducedMotion } from './kit/motion';
import { onFrame, Panel } from './kit/panel';
import { drawnAt, pressable, unpressable } from './kit/press';
import { TALLEST_SLOT } from './overlay/atlas';
import { uiScales } from './scale';

const STAY = 10;
const FADE = .32;
type Sitter = Framed & { model: Model; head: HeroHead | null };

function* prepare(): Generator<void, Sitter | undefined, undefined> {
  const { cls, heroLook, gear } = G.player;
  const model = yield* modelSteps(cls.model, headOfPreset(cls.model, heroLook.preset));
  const head = heroHead(model);
  let ready = false, come = false;
  try {
    yield;
    head?.setHair(hairColour(heroLook.hair)?.rgb ?? null);
    model.setGear?.(gear);
    yield;
    // Face the cloth towards the viewer, clear of a raised shield.
    // The feet and robe solve against the current world's floor even in
    // this separate scene. At the origin the arena has a raised dais.
    model.root.position.y = groundHeight(0, 0);
    model.reset?.();
    const { scene, camera } = staged(model, .32, true);
    void (head?.ready ?? Promise.resolve()).then(() => { come = true; });
    while (!come) yield;
    yield* handedOver(`hero:${cls.id}`, model.root);
    ready = true;
    return { model, head, scene, camera, center: true, fov: camera.fov, preview: true };
  } finally {
    if (!ready) {
      head?.dispose();
      model.dispose();
    }
  }
}

/** Frame a new pick once, reusing the staged model across picks. */
export function colourPreview(menu: HTMLElement, room: Panel): void {
  const settings = menu.querySelector('[data-pause-page="settings"]')!;
  const box = menu.querySelector('.pause-box')!;
  const picker = menu.querySelector('#hero-colour-settings')!;
  let panel: Panel | undefined;
  let building: ReturnType<typeof prepare> | undefined;
  let sitter: Sitter | undefined;
  let painted: string | null | undefined;
  let applied: string | null | undefined;
  let deadline = 0, tries = 0;
  let fadingOut = false, opacity = 0, sampledAt = 0;
  let drawing = false;
  let angle = 0, shownAngle = 0, aspect = .56;
  let dragging = false, previousX = 0;
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.setAttribute('aria-label', 'Turn the colour preview');
  const begin = (event: PointerEvent) => {
    if (dragging && !event.button) previousX = event.clientX;
  };
  const turn = (event: PointerEvent) => {
    if (!dragging || event.pointerType !== 'mouse') return;
    const delta = event.clientX - previousX;
    previousX = event.clientX;
    angle += delta * Math.PI / Math.max(100, margin() * uiScales.ui - 12);
  };
  const release = () => {
    if (dragging) deadline = now() + STAY;
    dragging = false;
  };
  const here = () => !menu.classList.contains('hidden') && !menu.classList.contains('covered');
  const margin = () => TOUCH() ? 0 : (drawnAt(box)?.x ?? 0) / uiScales.ui;
  const show = () => {
    if (!here() || settings.classList.contains('off') || margin() < 150) return;
    deadline = now() + STAY;
    fadingOut = false;
    if (!panel) {
      panel = new Panel(room, { position: 'absolute' }, { opacity: 0 }, 'ui').show(false);
      const hint = new Panel(panel, { position: 'absolute', inset: ['auto', 0, -22, 0],
        height: 27, alignItems: 'center', justify: 'center' }, {}, 'ui').show(false);
      const key = new Panel(hint, { padding: [4, 10], border: 1 },
        { fill: ['#34210ff4', '#100904f4'], border: '#ac7d43', radius: 6 }, 'ui');
      new Panel(key).say('LMB  ·  Drag to rotate',
        { face: 'body', color: '#ffe5ad', weight: 700, size: 14 });
      pressable({ panel, mirror: handle, keepsFocus: true,
        shows: state => hint.show(state === 'hover'),
        held: on => { if (on) dragging = true; else release(); } });
      window.addEventListener('pointerdown', begin, true);
      window.addEventListener('pointermove', turn, true);
      window.addEventListener('blur', release);
      building = prepare();
    }
  };
  // A pick on the wheel commits on release. For a guest the colour
  // actually worn can arrive later with the host's reply.
  picker.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('.cc-swatch')) show();
  });
  picker.addEventListener('pointerup', (e) => {
    if (e.target instanceof Element && e.target.closest('.cc-disc')) show();
  });
  picker.addEventListener('change', show);

  function stop(): void {
    if (sceneApart.take === draw) sceneApart.take = null;
    building?.return(undefined);
    building = undefined;
    sitter?.head?.dispose();
    sitter?.model.dispose();
    sitter = undefined;
    if (panel) unpressable(panel);
    window.removeEventListener('pointerdown', begin, true);
    window.removeEventListener('pointermove', turn, true);
    window.removeEventListener('blur', release);
    dragging = false;
    angle = shownAngle = opacity = 0;
    panel?.remove();
    panel = undefined;
    drawing = false;
    tries = 0;
    painted = applied = undefined;
  }

  const draw: NonNullable<typeof sceneApart.take> = (width, height, grade) => {
    const subject = sitter;
    if (!subject || !here() || settings.classList.contains('off')) return;
    const colour = G.player.colour;
    try {
      const yaw = angle;
      subject.model.root.rotation.y = yaw;
      if (colour !== applied) {
        subject.model.dye?.apply(subject.model.root, colour);
        applied = colour;
      }
      // (as finely as the picture is near)
      subject.head?.seenFrom(subject.camera.position.length());
      const shot = drawnNow(subject, width, height, grade);
      if (!shot) {
        if (++tries > 60) stop();
        return;
      }
      drawing = true;
      shot.then((canvas) => {
        if (subject !== sitter || !panel) return;
        drawing = false;
        tries = 0;
        if (colour !== G.player.colour || fadingOut) return;
        // The worker can finish several frames after the pick. Start at
        // the first picture and keep the fade through turns and recolours.
        if (painted === undefined) sampledAt = now();
        painted = colour;
        shownAngle = yaw;
        deadline = now() + STAY;
        aspect = canvas.width / canvas.height;
        const side = Math.min(canvas.height, Math.floor((TALLEST_SLOT - 8) / (G.renderer.getPixelRatio() * uiScales.ui)));
        panel.picture('pause-colour-' + yaw + '-' + colour, Math.round(side * aspect), side, (c) => {
          c.save();
          c.drawImage(canvas, 0, 0, Math.round(side * aspect), side);
          c.restore();
        }).show(true);
      }).catch(() => { if (subject === sitter) stop(); });
    } catch (error) {
      console.warn('Could not draw the colour preview', error);
      stop();
    }
  };

  onFrame(() => {
    if (!panel) return;
    const space = margin();
    if (!here() || space < 150) return stop();
    const time = now();
    if (settings.classList.contains('off') || (!dragging && time >= deadline)) fadingOut = true;
    if (painted !== undefined) {
      const step = reducedMotion() ? 1 : Math.max(0, time - sampledAt) / FADE;
      sampledAt = time;
      opacity = fadingOut ? Math.max(0, opacity - step) : Math.min(1, opacity + step);
    }
    if (fadingOut && opacity === 0) return stop();
    const side = Math.min((space - 12) / aspect, innerHeight / uiScales.ui * .77, 675);
    panel.style({ inset: [(innerHeight / uiScales.ui - side) / 2, 'auto', 'auto', (space - side * aspect) / 2],
      width: side * aspect, height: side });
    panel.look({ opacity });
    if (fadingOut || drawing) return;
    if (building) {
      // Use the same incremental mesh preparation as the Guide. Leave
      // the rest of each frame for input and drawing the menu.
      const start = performance.now();
      try {
        do {
          const step = building.next();
          if (step.done) {
            sitter = step.value;
            building = undefined;
            break;
          }
        } while (performance.now() - start < 2);
      } catch (error) {
        console.warn('Could not prepare the colour preview', error);
        stop();
      }
    }
    if (sitter && (painted !== G.player.colour || angle !== shownAngle) && !sceneApart.take) sceneApart.take = draw;
  });
}
