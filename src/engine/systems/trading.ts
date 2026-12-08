// =============================================================================
// Space Trader - TypeScript Port
// Trading System
// Ported from the original Palm OS C source code (Traveler.c, Cargo.c, Skill.c)
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  SolarSystem,
  CrewMember,
  TradeItemType,
  CargoSellOperation,
  EncounterType,
} from '../types';

import {
  MAXTRADEITEM,
  MAXSKILL,
  MAXCREW,
  DEBTTOOLARGE,
  DUBIOUSSCORE,
  tradeItems,
  politics,
  shipTypes,
  weapons,
  shields,
  gadgets,
} from '../data';

import { getRandom } from '../utils';

import { totalCargoBays, filledCargoBays } from '../utils/ship-helpers';

// -----------------------------------------------------------------------------
// Standard Price Calculation
// -----------------------------------------------------------------------------

/**
 * Calculates the standard (average) price of a trade good at a system.
 * Ported from Traveler.c StandardPrice().
 *
 * @param good       - Trade item index (0-9)
 * @param size       - System size (0-4)
 * @param tech       - System tech level (0-7)
 * @param government - Political system index (0-16)
 * @param resources  - Special resource type (-1 = unknown/none, 0-12)
 * @returns            The standard price, or 0 if the item cannot be traded
 */
export function standardPrice(
  good: number,
  size: number,
  tech: number,
  government: number,
  resources: number,
): number {
  const pol = politics[government];
  const item = tradeItems[good];

  // Narcotics and Firearms blocked by political system
  if (good === TradeItemType.NARCOTICS && !pol.drugsOK) return 0;
  if (good === TradeItemType.FIREARMS && !pol.firearmsOK) return 0;

  // Determine base price on tech level of system
  let price = item.priceLowTech + tech * item.priceInc;

  // If a good is highly requested, increase the price
  if (pol.wanted === good) {
    price = Math.floor((price * 4) / 3);
  }

  // High trader activity decreases prices
  price = Math.floor((price * (100 - 2 * pol.strengthTraders)) / 100);

  // Large system = high production decreases prices
  price = Math.floor((price * (100 - size)) / 100);

  // Special resources price adaptation
  if (resources > 0) {
    if (item.cheapResource >= 0 && resources === item.cheapResource) {
      price = Math.floor((price * 3) / 4);
    }
    if (item.expensiveResource >= 0 && resources === item.expensiveResource) {
      price = Math.floor((price * 4) / 3);
    }
  }

  // If a system can't use something, its selling price is zero
  if (tech < item.techUsage) return 0;

  if (price < 0) return 0;

  return price;
}

// -----------------------------------------------------------------------------
// Determine Prices
// -----------------------------------------------------------------------------

/**
 * Determines sell prices for all trade items at a given system.
 * Ported from Traveler.c DeterminePrices() -- the sell-price portion.
 *
 * This sets the base sell prices for the system. Call recalculateBuyPrices()
 * afterwards to compute the corresponding buy prices.
 *
 * @param systemId          - Index of the solar system
 * @param solarSystems      - Array of all solar systems
 * @param policeRecordScore - Commander's police record score. Criminals
 *                            (score < DUBIOUSSCORE) get only 90% of the price
 *                            when selling, as in the original. Callers must
 *                            pass it; omitting it assumes a non-criminal.
 * @returns                   Object with sellPrice array (length 10)
 */
export function determinePrices(
  systemId: number,
  solarSystems: SolarSystem[],
  policeRecordScore: number = DUBIOUSSCORE,
): { sellPrice: number[] } {
  const system = solarSystems[systemId];
  const sellPrice: number[] = new Array(MAXTRADEITEM).fill(0);

  for (let i = 0; i < MAXTRADEITEM; i++) {
    let basePrice = standardPrice(
      i,
      system.size,
      system.techLevel,
      system.politics,
      system.specialResources,
    );

    if (basePrice <= 0) {
      sellPrice[i] = 0;
      continue;
    }

    // In case of a special status, adapt price accordingly
    if (tradeItems[i].doublePriceStatus >= 0) {
      if (system.status === tradeItems[i].doublePriceStatus) {
        basePrice = (basePrice * 3) >> 1;
      }
    }

    // Randomize price a bit
    basePrice =
      basePrice +
      getRandom(tradeItems[i].variance) -
      getRandom(tradeItems[i].variance);

    // Should never happen
    if (basePrice <= 0) {
      sellPrice[i] = 0;
      continue;
    }

    sellPrice[i] = basePrice;
    if (policeRecordScore < DUBIOUSSCORE) {
      // Criminals have to pay off an intermediary
      sellPrice[i] = Math.floor((sellPrice[i] * 90) / 100);
    }
  }

  return { sellPrice };
}

// -----------------------------------------------------------------------------
// Recalculate Sell Prices
// -----------------------------------------------------------------------------

/**
 * After erasure of the police record, selling prices must be recalculated
 * (the criminal 90% intermediary cut no longer applies).
 * Ported from Skill.c RecalculateSellPrices().
 */
export function recalculateSellPrices(sellPrice: number[]): number[] {
  return sellPrice.map((p) => Math.floor((p * 100) / 90));
}

// -----------------------------------------------------------------------------
// Recalculate Buy Prices
// -----------------------------------------------------------------------------

/**
 * Recalculates buy prices with trader skill markup.
 * Ported from Skill.c RecalculateBuyPrices() and integrates TraderSkill().
 *
 * The buy price is derived from the sell price plus a trader skill-based
 * markup (1-12%). Criminals pay an additional 10% intermediary fee.
 *
 * @param systemId          - Index of the solar system
 * @param solarSystems      - Array of all solar systems
 * @param sellPrice         - Current sell prices array (length 10)
 * @param ship              - Commander's ship
 * @param mercenaries       - Array of all crew members
 * @param jarekStatus       - Jarek quest status (affects trader skill)
 * @param policeRecordScore - Commander's police record score
 * @param difficulty        - Current game difficulty (0-4)
 * @returns                   New buy price array (length 10)
 */
export function recalculateBuyPrices(
  systemId: number,
  solarSystems: SolarSystem[],
  sellPrice: number[],
  ship: Ship,
  mercenaries: CrewMember[],
  jarekStatus: number,
  policeRecordScore: number,
  difficulty: number,
): number[] {
  const system = solarSystems[systemId];
  const pol = politics[system.politics];
  const buyPrice: number[] = new Array(MAXTRADEITEM).fill(0);

  // Compute trader skill inline (from Skill.c TraderSkill + AdaptDifficulty)
  let maxTrader = mercenaries[ship.crew[0]].trader;
  for (let c = 1; c < MAXCREW; c++) {
    if (ship.crew[c] < 0) break;
    if (mercenaries[ship.crew[c]].trader > maxTrader) {
      maxTrader = mercenaries[ship.crew[c]].trader;
    }
  }
  // Jarek bonus: if Jarek is on board (status >= 2), +1 to trader
  if (jarekStatus >= 2) {
    maxTrader++;
  }
  // Adapt to difficulty
  let traderSkillValue: number;
  if (difficulty === 0 || difficulty === 1) {
    traderSkillValue = maxTrader + 1; // BEGINNER or EASY
  } else if (difficulty === 4) {
    traderSkillValue = Math.max(1, maxTrader - 1); // IMPOSSIBLE
  } else {
    traderSkillValue = maxTrader; // NORMAL or HARD
  }

  for (let i = 0; i < MAXTRADEITEM; i++) {
    if (system.techLevel < tradeItems[i].techProduction) {
      buyPrice[i] = 0;
    } else if (
      (i === TradeItemType.NARCOTICS && !pol.drugsOK) ||
      (i === TradeItemType.FIREARMS && !pol.firearmsOK)
    ) {
      buyPrice[i] = 0;
    } else {
      if (policeRecordScore < DUBIOUSSCORE) {
        buyPrice[i] = Math.floor((sellPrice[i] * 100) / 90);
      } else {
        buyPrice[i] = sellPrice[i];
      }
      // BuyPrice = SellPrice + 1 to 12% (depending on trader skill; minimum 1, max 12)
      buyPrice[i] = Math.floor(
        (buyPrice[i] * (103 + (MAXSKILL - traderSkillValue))) / 100,
      );
      if (buyPrice[i] <= sellPrice[i]) {
        buyPrice[i] = sellPrice[i] + 1;
      }
    }
  }

  return buyPrice;
}

// -----------------------------------------------------------------------------
// Buy Cargo
// -----------------------------------------------------------------------------

/**
 * Buys a quantity of cargo at a system.
 * Ported from Cargo.c BuyCargo().
 *
 * @param index               - Trade item index (0-9)
 * @param amount              - Desired quantity to buy (999 = buy max)
 * @param ship                - Commander's ship (will be cloned)
 * @param buyPrice            - Current buy prices
 * @param buyingPrice         - Running total of prices paid per item
 * @param credits             - Current credits
 * @param debt                - Current debt
 * @param systemQty           - Available quantities at the system
 * @param leaveEmpty          - Number of cargo bays to leave empty
 * @param japoriDiseaseStatus - Japori quest status (affects cargo bays)
 * @param reactorStatus       - Reactor quest status (affects cargo bays)
 * @param spendable           - ToSpend(): credits available after reserving
 *                              money for mercenaries/insurance when the
 *                              "reserve money" option is on (defaults to credits)
 * @returns                     Updated state, or null if purchase is impossible
 */
export function buyCargo(
  index: number,
  amount: number,
  ship: Ship,
  buyPrice: number[],
  buyingPrice: number[],
  credits: number,
  debt: number,
  systemQty: number[],
  leaveEmpty: number,
  japoriDiseaseStatus: number,
  reactorStatus: number,
  spendable: number = credits,
): {
  ship: Ship;
  credits: number;
  buyingPrice: number[];
  systemQty: number[];
} | null {
  // Debt too large to buy
  if (debt > DEBTTOOLARGE) return null;

  // Nothing available or no buy price
  if (systemQty[index] <= 0 || buyPrice[index] <= 0) return null;

  const bays = totalCargoBays(ship, japoriDiseaseStatus, reactorStatus);
  const filled = filledCargoBays(ship);

  // No empty bays (accounting for leaveEmpty)
  if (bays - filled - leaveEmpty <= 0) return null;

  // Can't afford even one
  if (spendable < buyPrice[index]) return null;

  let toBuy = Math.min(amount, systemQty[index]);
  toBuy = Math.min(toBuy, bays - filled - leaveEmpty);
  toBuy = Math.min(toBuy, Math.floor(spendable / buyPrice[index]));

  if (toBuy <= 0) return null;

  const newShip: Ship = {
    ...ship,
    cargo: [...ship.cargo],
  };
  const newBuyingPrice = [...buyingPrice];
  const newSystemQty = [...systemQty];

  newShip.cargo[index] += toBuy;
  const newCredits = credits - toBuy * buyPrice[index];
  newBuyingPrice[index] += toBuy * buyPrice[index];
  newSystemQty[index] -= toBuy;

  return {
    ship: newShip,
    credits: newCredits,
    buyingPrice: newBuyingPrice,
    systemQty: newSystemQty,
  };
}

// -----------------------------------------------------------------------------
// Sell Cargo
// -----------------------------------------------------------------------------

/**
 * Sells, dumps, or jettisons cargo.
 * Ported from Cargo.c SellCargo().
 *
 * @param index             - Trade item index (0-9)
 * @param amount            - Desired quantity (999 = all)
 * @param ship              - Commander's ship (will be cloned)
 * @param sellPrice         - Current sell prices
 * @param buyingPrice       - Running total of prices paid per item
 * @param credits           - Current credits
 * @param operation         - SELL_CARGO, DUMP_CARGO, or JETTISON_CARGO
 * @param difficulty        - Current game difficulty (0-4)
 * @param policeRecordScore - Commander's police record score
 * @param spendable         - ToSpend() (defaults to credits); limits dumping
 * @returns                   Updated state
 */
export function sellCargo(
  index: number,
  amount: number,
  ship: Ship,
  sellPrice: number[],
  buyingPrice: number[],
  credits: number,
  operation: number,
  difficulty: number,
  policeRecordScore: number,
  spendable: number = credits,
): {
  ship: Ship;
  credits: number;
  buyingPrice: number[];
  policeRecordScore: number;
  caughtLittering: boolean;
} {
  const newShip: Ship = {
    ...ship,
    cargo: [...ship.cargo],
  };
  const newBuyingPrice = [...buyingPrice];
  let newCredits = credits;
  let newPoliceRecord = policeRecordScore;
  let caughtLittering = false;

  if (newShip.cargo[index] <= 0) {
    return {
      ship: newShip,
      credits: newCredits,
      buyingPrice: newBuyingPrice,
      policeRecordScore: newPoliceRecord,
      caughtLittering,
    };
  }

  if (sellPrice[index] <= 0 && operation === CargoSellOperation.SELL_CARGO) {
    return {
      ship: newShip,
      credits: newCredits,
      buyingPrice: newBuyingPrice,
      policeRecordScore: newPoliceRecord,
      caughtLittering,
    };
  }

  let toSell = Math.min(amount, newShip.cargo[index]);

  if (operation === CargoSellOperation.DUMP_CARGO) {
    // Dumping costs money: 5 * (difficulty + 1) per unit
    const dumpCost = 5 * (difficulty + 1);
    toSell = Math.min(toSell, Math.floor(Math.max(0, spendable) / dumpCost));
  }

  // Adjust the average buying price proportionally
  newBuyingPrice[index] = Math.floor(
    (newBuyingPrice[index] * (newShip.cargo[index] - toSell)) /
      newShip.cargo[index],
  );

  newShip.cargo[index] -= toSell;

  if (operation === CargoSellOperation.SELL_CARGO) {
    newCredits += toSell * sellPrice[index];
  }

  if (operation === CargoSellOperation.DUMP_CARGO) {
    newCredits -= toSell * 5 * (difficulty + 1);
  }

  if (operation === CargoSellOperation.JETTISON_CARGO) {
    // Chance of getting caught littering
    if (getRandom(10) < difficulty + 1) {
      if (newPoliceRecord > DUBIOUSSCORE) {
        newPoliceRecord = DUBIOUSSCORE;
      } else {
        newPoliceRecord--;
      }
      caughtLittering = true;
    }
  }

  return {
    ship: newShip,
    credits: newCredits,
    buyingPrice: newBuyingPrice,
    policeRecordScore: newPoliceRecord,
    caughtLittering,
  };
}

// -----------------------------------------------------------------------------
// Plunder Cargo
// -----------------------------------------------------------------------------

/**
 * Plunders cargo from a defeated opponent's ship.
 * Ported from Cargo.c PlunderCargo().
 *
 * @param index               - Trade item index (0-9)
 * @param amount              - Desired quantity to plunder (999 = all)
 * @param ship                - Commander's ship (will be cloned)
 * @param opponent            - Opponent's ship (will be cloned)
 * @param japoriDiseaseStatus - Japori quest status
 * @param reactorStatus       - Reactor quest status
 * @returns                     Updated ships
 */
export function plunderCargo(
  index: number,
  amount: number,
  ship: Ship,
  opponent: Ship,
  japoriDiseaseStatus: number,
  reactorStatus: number,
): { ship: Ship; opponent: Ship } {
  const newShip: Ship = {
    ...ship,
    cargo: [...ship.cargo],
  };
  const newOpponent: Ship = {
    ...opponent,
    cargo: [...opponent.cargo],
  };

  if (newOpponent.cargo[index] <= 0) {
    return { ship: newShip, opponent: newOpponent };
  }

  const bays = totalCargoBays(newShip, japoriDiseaseStatus, reactorStatus);
  const filled = filledCargoBays(newShip);
  const freeBays = bays - filled;

  if (freeBays <= 0) {
    return { ship: newShip, opponent: newOpponent };
  }

  let toPlunder = Math.min(amount, newOpponent.cargo[index]);
  toPlunder = Math.min(toPlunder, freeBays);

  newShip.cargo[index] += toPlunder;
  newOpponent.cargo[index] -= toPlunder;

  return { ship: newShip, opponent: newOpponent };
}

// -----------------------------------------------------------------------------
// Equipment Pricing
// -----------------------------------------------------------------------------

/**
 * Calculates the buy price of equipment (weapon, shield, or gadget).
 * Ported from Cargo.c BasePrice().
 *
 * @param itemTechLevel    - Tech level required for the item
 * @param price            - Base catalogue price
 * @param systemTechLevel  - Tech level of the current system
 * @param traderSkillValue - Effective trader skill value
 * @returns                  Adjusted price, or 0 if the system's tech level is too low
 */
export function basePrice(
  itemTechLevel: number,
  price: number,
  systemTechLevel: number,
  traderSkillValue: number,
): number {
  if (itemTechLevel > systemTechLevel) return 0;
  return Math.floor((price * (100 - traderSkillValue)) / 100);
}

/**
 * Calculates the sell-back price of equipment.
 * Ported from Cargo.c BaseSellPrice().
 *
 * @param index - Slot index (-1 = nothing installed)
 * @param price - Base catalogue price
 * @returns       75% of the base price, or 0 if nothing is installed
 */
export function baseSellPrice(index: number, price: number): number {
  return index >= 0 ? Math.floor((price * 3) / 4) : 0;
}

// -----------------------------------------------------------------------------
// Money Available to Spend
// -----------------------------------------------------------------------------

/**
 * Returns how much money the commander can spend, optionally reserving
 * funds for daily mercenary pay and insurance costs.
 * Ported from Traveler.c ToSpend().
 *
 * @param credits         - Current credits
 * @param reserveMoney    - Whether to reserve money for daily costs
 * @param mercenaryMoney  - Daily mercenary cost
 * @param insuranceMoney  - Daily insurance cost
 * @returns                 Spendable credits
 */
export function toSpend(
  credits: number,
  reserveMoney: boolean,
  mercenaryMoney: number,
  insuranceMoney: number,
): number {
  if (!reserveMoney) return credits;
  return Math.max(0, credits - mercenaryMoney - insuranceMoney);
}

// -----------------------------------------------------------------------------
// Tradeable Items Checks
// -----------------------------------------------------------------------------

/**
 * Checks if a ship has any tradeable items given the current system prices.
 * Used to determine if a trader encounter can trade in orbit.
 * Ported from Cargo.c HasTradeableItems().
 *
 * @param ship              - The ship to check
 * @param systemIndex       - Index of the current solar system
 * @param solarSystems      - Array of all solar systems
 * @param buyPrice          - Current system buy prices
 * @param sellPrice         - Current system sell prices
 * @param operation         - TRADER_SELL (24) or TRADER_BUY (25)
 * @param policeRecordScore - Commander's police record score
 * @returns                   True if any tradeable items exist
 */
export function hasTradeableItems(
  ship: Ship,
  buyPrice: number[],
  sellPrice: number[],
  operation: number,
  policeRecordScore: number,
): boolean {
  for (let i = 0; i < MAXTRADEITEM; i++) {
    let thisRet = false;

    if (
      ship.cargo[i] > 0 &&
      operation === EncounterType.TRADER_SELL &&
      buyPrice[i] > 0
    ) {
      thisRet = true;
    } else if (
      ship.cargo[i] > 0 &&
      operation === EncounterType.TRADER_BUY &&
      sellPrice[i] > 0
    ) {
      thisRet = true;
    }

    // Criminals can only buy or sell illegal goods;
    // non-criminals cannot buy or sell such items
    if (
      policeRecordScore < DUBIOUSSCORE &&
      i !== TradeItemType.FIREARMS &&
      i !== TradeItemType.NARCOTICS
    ) {
      thisRet = false;
    } else if (
      policeRecordScore >= DUBIOUSSCORE &&
      (i === TradeItemType.FIREARMS || i === TradeItemType.NARCOTICS)
    ) {
      thisRet = false;
    }

    if (thisRet) return true;
  }

  return false;
}

/**
 * Picks a random tradeable item from a ship that can be traded at the current
 * system. First attempts random selection, then falls back to sequential scan.
 * Ported from Cargo.c GetRandomTradeableItem().
 *
 * @param ship              - The ship to check
 * @param buyPrice          - Current system buy prices
 * @param sellPrice         - Current system sell prices
 * @param operation         - TRADER_SELL (24) or TRADER_BUY (25)
 * @param policeRecordScore - Commander's police record score
 * @returns                   Index of the tradeable item (0-9)
 */
export function getRandomTradeableItem(
  ship: Ship,
  buyPrice: number[],
  sellPrice: number[],
  operation: number,
  policeRecordScore: number,
): number {
  let j = -1;

  // Try random selection up to 10 times
  for (let i = 0; i < 10; i++) {
    j = getRandom(MAXTRADEITEM);

    const isTradeable = isItemTradeable(
      ship,
      j,
      buyPrice,
      sellPrice,
      operation,
      policeRecordScore,
    );
    if (isTradeable) return j;

    j = -1;
  }

  // Fall back to sequential search
  for (j = 0; j < MAXTRADEITEM; j++) {
    const isTradeable = isItemTradeable(
      ship,
      j,
      buyPrice,
      sellPrice,
      operation,
      policeRecordScore,
    );
    if (isTradeable) return j;
  }

  // Should never happen if hasTradeableItems was checked first
  return 0;
}

/**
 * Helper: checks if a specific item on a ship is tradeable at the current
 * system given the player's police record.
 */
function isItemTradeable(
  ship: Ship,
  itemIndex: number,
  buyPrice: number[],
  sellPrice: number[],
  operation: number,
  policeRecordScore: number,
): boolean {
  const hasCargo = ship.cargo[itemIndex] > 0;
  if (!hasCargo) return false;

  const canTrade =
    (operation === EncounterType.TRADER_SELL && buyPrice[itemIndex] > 0) ||
    (operation === EncounterType.TRADER_BUY && sellPrice[itemIndex] > 0);
  if (!canTrade) return false;

  // Criminal check: criminals trade only illegal goods, non-criminals only legal
  const isIllegal =
    itemIndex === TradeItemType.FIREARMS ||
    itemIndex === TradeItemType.NARCOTICS;

  if (policeRecordScore < DUBIOUSSCORE && !isIllegal) return false;
  if (policeRecordScore >= DUBIOUSSCORE && isIllegal) return false;

  return true;
}
