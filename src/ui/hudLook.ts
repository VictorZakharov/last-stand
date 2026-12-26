// Compact overlays stay translucent over combat. Use the dialog's warm light
// without the full binding, which needs 20 px at each corner.
import type { PanelLook } from '../engine/ui';

export const HUD_INSET: PanelLook = {
  fill: ['#291b10ed', '#0d0906eb'], border: '#af8049b8', radius: 6,
  shadow: { blur: 12, y: 4, color: 'rgba(0,0,0,.55)' },
};

export const HUD_KEY: PanelLook = {
  fill: ['#4a2d12', '#1a1008'], border: '#bb8c52', radius: 5,
};

/** The small buttons around the edges of the screen, lit above the icon. */
export const HUD_ROUND: PanelLook = {
  fill: ['#513317ee', '#100a06de'], radial: { y: .24, stop: .84 },
  radius: 999, border: '#c3945b', shadow: { blur: 5, y: 2, color: 'rgba(0,0,0,.6)' },
};
