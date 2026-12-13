// A game against Odo at the tavern.
import { villagerGame } from '../uiVillagerChess';

export default {
  order: 258,
  ...villagerGame('odo', true),
};
