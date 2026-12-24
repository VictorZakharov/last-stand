// The game's own modules a full browser is tested through (fullBrowser.test.ts), opened together so they share one
// copy of what's waiting. Nothing of the game imports this.
export { CLASSES } from '../data/classes/index';
export {
  cloudCredit, cloudStatus, initCloud, linkByUpload, linkPlan, pendingConflicts, resolve, slotForCopy, syncNow, uploadOrder,
} from './cloud';
export { discover } from '../game/discovered';
export { seeIntro } from '../game/biomeIntroSeen';
export { makeItem } from './items';
export { oweBank, owedTo } from './keptBanks';
export { bankItems, eraseProfiles, loadProfile, peekProfile, saveClass, savedClass, saveProfile } from './profile';
export { setSaveSlot } from './saveSlots';
export { rearrangeSlots, slotEmpty } from './slotData';
export { anyUnstored, storeRefused } from './unstored';
