// Check a real grip and each seated gesture with the camera off and on. Film Think both ways at 960×540.
import { G } from '../../../../src/state';
import { Quat, Vec3 } from '../sceneApi';
import { emotePlaying } from '../../../../src/game/emotes';
import { chessMatch } from '../../../../src/net/chessMatch';
import { boardWorld, piecesMoving } from '../../../../src/world/chessTable';
import { cameraGliding } from '../../../../src/ui/screens/chess/chessShot';
import { boxOf, type Pictured } from '../lab';
import { caught, type Steps } from '../uiKit';
import { screenShown, SCREEN_CANARY } from '../uiScreens';
import { closeChess, sitAtBoard } from './chess';
import { checkGrip, mouse } from './chessReach';

const el = (selector: string) => document.querySelector<HTMLButtonElement>('#chess ' + selector)!;

const GESTURES = ['wave', 'cheer', 'clap', 'think', 'nod', 'shake'];

/** Number keys and release over a button must address the same six choices in a single group. */
function checkPicker(camera: boolean | null): void {
  const picker = el('.ch-picker');
  const groups = picker.querySelectorAll('.ch-gestures');
  const buttons = Array.from(picker.querySelectorAll<HTMLButtonElement>('.ch-gesture'));
  if (groups.length !== 1 || buttons.length !== GESTURES.length ||
      buttons.some((button, index) => button.parentElement !== groups[0] || button.tagName !== 'BUTTON' ||
        button.dataset.emote !== GESTURES[index])) {
    throw Error('Expected one group of choices in shortcut order: ' + GESTURES.join(', '));
  }
  if (picker.querySelector('.ch-cam-state') ||
      buttons.some(button => /fixed view|cam (on|off)/i.test(button.textContent ?? ''))) {
    throw Error('Found a separate camera label on a gesture');
  }
  const heading = camera === null ? 'Emotes' : 'Reaction cam';
  if (el('#ch-preview-title').textContent !== heading) throw Error('Picker heading should be ' + heading);
  const toggles = picker.querySelectorAll('.ch-reaction-cam');
  if (toggles.length !== 1 || toggles[0].tagName !== 'BUTTON' ||
      toggles[0].classList.contains('hidden') !== (camera === null)) {
    throw Error('The picker should offer one camera switch only when a preview is available');
  }
  if (camera !== null && (toggles[0].textContent !== (camera ? 'On' : 'Off') ||
      toggles[0].getAttribute('aria-pressed') !== String(camera))) {
    throw Error('Reaction camera should be ' + (camera ? 'on' : 'off'));
  }
}

let pictures: Pictured[];
const STATE: Steps = {
  order: 200,
  async open(lab) {
    pictures = [];
    await sitAtBoard(lab);
    await lab.step(30);
    const film = innerWidth === 960 && innerHeight === 540;
    let count = 0;
    let recording = false;
    const record = async () => {
      if (recording) pictures.push(await lab.screenNow('gesture-' + String(count++).padStart(3, '0')));
    };
    const button = el('.ch-react');
    if (button.disabled) throw new Error('Seated emote button not ready');
    const controls = ['.ch-react', '.ch-eye', '.ch-min', '.ch-pause'].map(s => boxOf(el(s)));
    if (controls.some((b, i) => !b.width || (i > 0 && controls[i - 1].left + controls[i - 1].width > b.left))) {
      throw new Error('Seated controls missing or overlapping');
    }
    pictures.push(await lab.screen('chess-controls'));
    const tapX = async (open: boolean) => {
      await lab.press('KeyX');
      await lab.step(4);
      if (el('.ch-picker').classList.contains('hidden') === open ||
          !document.getElementById('emotes')!.classList.contains('hidden')) {
        throw new Error('Expected seated picker ' + (open ? 'open' : 'closed') + ' with ' + el('.ch-box').className);
      }
    };
    await tapX(true);
    const cam = el('.ch-reaction-cam');
    checkPicker(null);
    await tapX(false);
    await lab.clickOn(el('.ch-min'));
    await lab.step(20);
    if (!el('.ch-box').classList.contains('ch-small')) throw new Error('Minimize did not take');
    await tapX(true);
    await tapX(false);
    await lab.step(24, () => ({ keys: ['x'] }));
    if (el('.ch-picker').classList.contains('hidden')) throw new Error('Holding X did not open seated emotes');
    const outside = new Vec3(-0.99, 0.99, 0.5).unproject(G.camera);
    await lab.step(4, () => ({ aim: outside }));
    if (!el('.ch-picker').classList.contains('hidden') || emotePlaying()) throw new Error('X missed cancellation');
    if (!el('.ch-box').classList.contains('ch-small')) throw new Error('X expanded the minimized panel');
    await lab.clickOn(el('.ch-min'));
    await lab.step(20);
    for (const [code, view] of [['Digit2', 'top'], ['Digit1', 'seat']]) {
      await lab.press(code);
      await lab.step(20);
      if (!el('[data-view="' + view + '"]').classList.contains('on')) throw new Error('Camera missed ' + code);
    }
    mouse('pointerdown', 'd2');
    mouse('pointermove', 'd4');
    await lab.step(64);
    checkGrip('d2', 'd4');
    button.click();
    await tapX(false);
    if (!button.disabled || !el('.ch-picker').classList.contains('hidden') || emotePlaying()) {
      throw new Error('Could emote while holding a pawn');
    }
    checkGrip('d2', 'd4');
    pictures.push(await lab.screenNow('chess-grip-lock'));
    mouse('pointerup');
    await lab.until(() => !piecesMoving() && !button.disabled, 180, 'Emote button stayed locked');
    if (chessMatch()?.game.last) throw new Error('A cancelled grip made a move');
    await lab.reduceMotion(false);
    const joints = G.player.model.joints!;
    await tapX(true);
    checkPicker(false);
    pictures.push(await lab.screen('chess-cam-off'));
    await tapX(false);
    for (const [index, id] of [...GESTURES, ...GESTURES].entries()) {
      const preview = index >= GESTURES.length;
      if (index === GESTURES.length) {
        await tapX(true);
        await lab.clickOn(cam);
        checkPicker(true);
        await tapX(false);
      }
      recording = film && id === 'think';
      const seat = G.camera.position.clone(), facing = G.camera.quaternion.clone();
      if (id === 'wave') {
        await lab.step(24, () => ({ keys: ['x'] }));
        const b = boxOf(el('[data-emote="wave"]'));
        const aim = new Vec3((2 * b.left + b.width) / innerWidth - 1, 1 - (2 * b.top + b.height) / innerHeight, 0.5);
        await lab.step(1, () => ({ aim: aim.unproject(G.camera) }));
      } else if (id === 'cheer') {
        await tapX(true);
        await lab.press('Digit2');
        await lab.step(1);
      } else {
        await lab.clickOn(button);
        if (!recording) await lab.step(21);
        if (el('.ch-picker').classList.contains('hidden')) throw new Error('Emotes did not open');
        checkPicker(preview);
        for (let i = 0; i < (recording ? 14 : 9); i++) {
          await record();
          await lab.step(4);
        }
        await lab.clickOn(el('[data-emote="' + id + '"]'));
      }
      let seen = false;
      const angle = () => id === 'shake' ? joints.neck.rotation.y + joints.head.rotation.y
        : joints.neck.rotation.x + joints.head.rotation.x;
      let min = Infinity, max = -Infinity;
      const gaze = new Quat(), current = new Quat();
      let playingSamples = 0, held = 0;
      // Think lasts 3.4 seconds. Allow for both camera glides before checking the return to Seat.
      for (let i = 0; i < (preview ? 110 : 65); i++) {
        await lab.step(4);
        const gliding = cameraGliding(performance.now());
        if (
          !preview &&
          (gliding || G.camera.position.distanceTo(seat) > 0.001 || G.camera.quaternion.angleTo(facing) > 0.001)
        ) {
          throw new Error(id + ' moved the camera');
        }
        if (preview && i === 16 && !gliding) throw new Error(id + ' rushed the preview');
        if (preview && G.camera.position.distanceTo(seat) > 1.65) throw new Error(id + ' left the table');
        if (preview && gliding && emotePlaying() === id) throw new Error(id + ' played during travel');
        if (!G.player.sitting.sat || chessMatch()?.game.last) throw new Error(id + ' changed the seat or game');
        const l = joints.handL.getWorldPosition(new Vec3()), r = joints.handR.getWorldPosition(new Vec3());
        const neck = joints.neck.getWorldPosition(new Vec3());
        if (emotePlaying() === id) {
          // After the hand reaches the chin, check the whole head in world space, including any idle turn.
          if (id === 'think' && playingSamples >= 8) {
            joints.head.getWorldQuaternion(current);
            if (held++ === 0) gaze.copy(current);
            if (gaze.angleTo(current) > 0.01) throw new Error('Head moved during Think');
          }
          playingSamples++;
          min = Math.min(min, angle());
          max = Math.max(max, angle());
        }
        const pose =
          id === 'think'
            ? r.distanceTo(joints.head.getWorldPosition(new Vec3())) < 0.24 && l.y < neck.y
            : id === 'nod'
              ? max - min > 0.3
              : id === 'shake'
                ? max - min > 0.85
                : id === 'clap'
                  ? l.distanceTo(r) < 0.14
                  : r.y > neck.y && (id === 'wave' || l.y > neck.y);
        if (
          !seen &&
          (preview || i > 3) &&
          pose &&
          emotePlaying() === id &&
          el(preview ? '[data-view="room"]' : '[data-view="seat"]').classList.contains('on')
        ) {
          if (preview) {
            if (innerWidth / innerHeight > 1.6 && G.camera.fov > 62) throw Error('Wide reaction lens ' + G.camera.fov);
            const board = boardWorld(), far = board.clone().multiplyScalar(2).sub(neck).setY(neck.y);
            const box = boxOf(el('.ch-box'));
            const width = innerWidth > innerHeight ? box.left : innerWidth;
            const height = innerWidth > innerHeight ? innerHeight : box.top;
            for (const [p, lo, hi] of [[neck, .04, .36], [board, .35, .65], [far, .64, .96]] as const) {
              const q = p.clone().project(G.camera);
              const x = ((1 + q.x) * innerWidth) / (2 * width),
                y = ((1 - q.y) * innerHeight) / (2 * height);
              if (x < lo || x > hi || y < 0 || y > 1)
                throw Error(id + ' framing at ' + x + ', ' + y + ' expected ' + lo + '–' + hi);
            }
          }
          seen = true;
          pictures.push(await lab.screenNow('chess-' + (preview ? '' : 'still-') + id));
        }
        await record();
      }
      if (id === 'think' && held < 35) throw new Error('Think ended before the sustained hold');
      if (
        !seen ||
        emotePlaying() ||
        cameraGliding(performance.now()) ||
        !el('[data-view="seat"]').classList.contains('on')
      ) {
        throw new Error('Missed ' + id + ' or Seat return');
      }
    }
    await lab.step(1, () => ({ keys: ['x'] }));
    await lab.step(24);
  },
  pictures: async () => pictures,
  check: (canary, lab) => screenShown('chess', {
    named: 'Chess emotes', root: '#chess', box: '#chess .ch-picker',
    controls: '#chess .ch-gesture, #chess .ch-back, #chess .ch-reaction-cam', least: 8,
  }, canary, lab),
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    await lab.clickOn(el('.ch-reaction-cam'));
    checkPicker(false);
    await lab.clickOn(el('.ch-back'));
    await lab.step(22);
    if (!el('.ch-picker').classList.contains('hidden')) throw new Error('Back did not close reactions');
    await lab.reduceMotion(true);
    await closeChess(lab);
  },
};
export default STATE;
