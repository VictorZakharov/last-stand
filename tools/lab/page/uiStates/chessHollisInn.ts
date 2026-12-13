// A game against Hollis at the tavern.
import { villagerGame } from '../uiVillagerChess';

export default {
  order: 259,
  ...villagerGame('hollis', true),
};
