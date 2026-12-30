// No shadow updates or graphics preferences in the fight worker.
import type * as Real from '../../../core/quality';

export const applyShadowDetail: typeof Real.applyShadowDetail = () => undefined;
export const qualityLevel: typeof Real.qualityLevel = () => 'high';
