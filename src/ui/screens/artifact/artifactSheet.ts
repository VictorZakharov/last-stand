// An artifact found drawn by the engine (ui/kit's sheet; #973), shared with its page: Hollis's
// circlet in the modals' frame, gold for a reward, its picture (the page's inline SVG, drawn), its name, what it does,
// where it's kept and the hunt complete, and its button (a finger's height on touch). The page's `#artifact` is
// `artifact.ts`'s markup, written and listened to there as before. Sizes are px of the lobby's scale.
import { safeInsets } from '../../kit/safeArea';
import { skipMargin } from '../../holdToSkip';
import { uiScales } from '../../scale';
import { SHORT } from '../../controlsSheet';
import { ART, SMALL_ART, artifact } from '../../panelStyles';
import { DIALOG_ART } from '../../dialogArt';
import { drawModal, finger } from '../../modalSheet';
import { mirrored } from '../../kit/mirrored';
import type { Sheet } from '../../kit/sheet';

const CARD: Sheet = [
  ...DIALOG_ART,
  ...mirrored(artifact),
  { at: '#artifact .af-box', look: { fill: ['#452609', '#0d0906'] } },
  { at: '.af-art', picture: () => {
    const { width, height } = SHORT() ? SMALL_ART : ART;
    return [width, height];
  } },
];

// Stack the subtitles above the prompt when the screen is too narrow for both.
const stackCaption = () => innerWidth - 2 * skipMargin() < 320;
const size = (portion: number, least: number) => finger(Math.max(least, Math.min(innerWidth, innerHeight) * portion));
const FILM: Sheet = [
  { at: '#hollis-scene', box: () => ({
    width: finger(innerWidth), height: finger(innerHeight), justify: 'end',
    padding: [0, 0, finger(safeInsets().bottom + (stackCaption() ? 82 * uiScales.hud : innerHeight * (SHORT() ? 0.02 : 0.04))), 0],
  }), look: { fill: 'rgba(0,0,0,0)' } },
  // Extend only the shade past the frame. Filtering a stretched picture at its bounds
  // samples the empty atlas beside it and lets a strip of the scene show through.
  { at: '.hs-shade', hits: false, box: { position: 'absolute', inset: '-10%' },
    paint: () => ({
      key: 'ledger shade', size: [32, 144], paint: (c) => {
        const fade = c.createLinearGradient(0, 12, 0, 132);
        fade.addColorStop(0.015, '#000');
        fade.addColorStop(0.045, '#000e');
        fade.addColorStop(0.095, '#0007');
        fade.addColorStop(0.15, '#0001');
        fade.addColorStop(0.19, 'transparent');
        fade.addColorStop(0.65, 'transparent');
        fade.addColorStop(0.71, '#0001');
        fade.addColorStop(0.81, '#0008');
        fade.addColorStop(0.90, '#000e');
        fade.addColorStop(0.975, '#000');
        c.fillStyle = fade;
        c.fillRect(0, 0, 32, 144);
      },
    }) },
  { at: '.hs-caption', flex: true, box: () => ({ direction: 'column', gap: SHORT() ? 2 : 6,
    width: finger(stackCaption() ? innerWidth - 2 * Math.max(12, safeInsets().left, safeInsets().right) : innerWidth - 2 * skipMargin()),
    maxWidth: 43 * size(0.027, 15) }), text: { align: 'center' } },
  { at: '.hs-caption strong', text: () => ({ face: 'display', size: size(0.0165, 11), weight: 700,
    line: 1.2, upper: true, color: '#ffd28a', spacing: 1.8, align: 'center' }) },
  { at: '.hs-caption div', text: () => ({ size: size(0.027, 15), line: 1.25, weight: 500,
    color: '#fff2d1', align: 'center' }) },
];

/** The artifact's card drawn by the engine from now on, the page's own out of sight. */
export function drawArtifact(): void {
  drawModal('artifact', CARD);
  drawModal('hollis-scene', FILM);
}
