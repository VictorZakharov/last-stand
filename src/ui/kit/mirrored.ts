// Use the same responsive rules as the page's CSS, without consulting browser layout.
import { panelRules, type PanelRule } from '../../engine/pkg/runtime/panelSheet';
import { mediaQuery, TOUCH } from '../controlsSheet';
import { accent } from '../diagFrame';
import { finger, windowShare } from '../modalSheet';
import { SMALL_VIEW } from '../panelStyles';
import type { Sheet } from './sheet';
import { INK, INK_DIM } from './theme';

const short = mediaQuery(SMALL_VIEW);
export function mirrored(rules: PanelRule[]): Sheet {
  return panelRules(rules, {
    short, touch: TOUCH, width: () => windowShare(1).w, pixels: finger,
    color: c => c === 'var(--accent)' ? accent() : c === 'var(--ink)' ? INK : c === 'var(--ink-dim)' ? INK_DIM : c,
  });
}
