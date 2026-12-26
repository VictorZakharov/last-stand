// The day Odo's shop is stocked for while a check counts what his room costs. His four curios change at midnight UTC
// (`stockOf`), and a day's lot is 25 to 89 thousand triangles: by the browser's own day the merchant's room read 441
// thousand triangles one evening and 488 thousand past midnight, and `lab shop` passed or failed by the date.
import { RESTOCK_EVERY } from '../../../src/data/decor';

/** the held day (ms since the epoch, for `holdShopClock`): a middling lot, 60 thousand triangles and 4.5 MB */
export const SHOP_DAY = 20400 * RESTOCK_EVERY;
