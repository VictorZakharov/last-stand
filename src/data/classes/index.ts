// Registry of playable classes. Add a new class by creating a data file next
// to mage.ts, a model in entities/models/, and any new skill impls.
import type { ClassDef } from '../../types.ts';
import mage from './mage.ts';
import warrior from './warrior.ts';
import ranger from './ranger.ts';

export const CLASSES: Record<string, ClassDef> = { mage, warrior, ranger };
export const CLASS_IDS = Object.keys(CLASSES);
export const DEFAULT_CLASS = 'mage';
