// =============================================================================
// Space Trader - TypeScript Port
// Scoring System
// Ported from the original Palm OS C source code (Traveler.c, Money.c)
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  EndGameStatus,
  HighScore,
} from '../types';

import {
  policeRecords,
  reputations,
  MAXPOLICERECORD,
  MAXREPUTATION,
  MAXTRADEITEM,
  COSTMOON,
  shipTypes,
  weapons,
  shields,
  gadgets,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
  MAXHIGHSCORE,
} from '../data';

import { getHullStrength, getFuel } from '../utils/ship-helpers';
import { baseSellPrice } from './trading';

// -----------------------------------------------------------------------------
// Current Worth
// -----------------------------------------------------------------------------

/**
 * Calculates the commander's total net worth.
 * Ported from Money.c CurrentWorth().
 *
 * Worth = currentShipPrice(false) + credits - debt + (COSTMOON if moonBought).
 *
 * The ship parameter is used to compute the full ship value including
 * equipment and cargo (via buying prices).
 *
 * @param credits    - Current credits
 * @param debt       - Current debt
 * @param ship       - Commander's ship
 * @param moonBought - Whether the commander has purchased a moon
 * @param buyingPrice - Running totals of what was paid for each cargo type (length 10)
 * @param scarabStatus - Scarab quest status (affects hull strength)
 * @returns            Total net worth
 */
export function currentWorth(
  credits: number,
  debt: number,
  ship: Ship,
  moonBought: boolean,
  buyingPrice: number[] = new Array(MAXTRADEITEM).fill(0),
  scarabStatus: number = 0,
): number {
  const shipPrice = currentShipPrice(ship, buyingPrice, scarabStatus, false);
  return shipPrice + credits - debt + (moonBought ? COSTMOON : 0);
}

// -----------------------------------------------------------------------------
// Ship Price Helpers (used for worth calculation)
// -----------------------------------------------------------------------------

/**
 * Determines the current value of a ship without its cargo.
 * Ported from ShipPrice.c CurrentShipPriceWithoutCargo().
 *
 * @param ship           - The ship to value
 * @param scarabStatus   - Scarab quest status (affects hull strength)
 * @param forInsurance   - If true, tribble-infested ships keep normal value
 * @returns                Ship value in credits
 */
function currentShipPriceWithoutCargo(
  ship: Ship,
  scarabStatus: number,
  forInsurance: boolean,
): number {
  const st = shipTypes[ship.type];

  // Trade-in value is three-fourths the original price
  // If tribbles are on board and this is not for insurance, value is 1/4
  let curPrice = Math.floor(
    (st.price * (ship.tribbles > 0 && !forInsurance ? 1 : 3)) / 4,
  );

  // Subtract repair costs
  const hullMax = getHullStrength(ship, scarabStatus);
  curPrice -= (hullMax - ship.hull) * st.repairCosts;

  // Subtract costs to fill tank with fuel
  curPrice -= (st.fuelTanks - getFuel(ship)) * st.costOfFuel;

  // Add 2/3 of the price of each item of equipment
  for (let i = 0; i < MAXWEAPON; i++) {
    if (ship.weapon[i] >= 0) {
      curPrice += baseSellPrice(ship.weapon[i], weapons[ship.weapon[i]].price);
    }
  }
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] >= 0) {
      curPrice += baseSellPrice(ship.shield[i], shields[ship.shield[i]].price);
    }
  }
  for (let i = 0; i < MAXGADGET; i++) {
    if (ship.gadget[i] >= 0) {
      curPrice += baseSellPrice(ship.gadget[i], gadgets[ship.gadget[i]].price);
    }
  }

  return curPrice;
}

/**
 * Determines the current value of a ship including its cargo.
 * Ported from ShipPrice.c CurrentShipPrice().
 *
 * @param ship           - The ship to value
 * @param buyingPrice    - Running totals of what was paid for each cargo type
 * @param scarabStatus   - Scarab quest status (affects hull strength)
 * @param forInsurance   - If true, tribble-infested ships keep normal value
 * @returns                Ship value in credits (including cargo)
 */
function currentShipPrice(
  ship: Ship,
  buyingPrice: number[],
  scarabStatus: number,
  forInsurance: boolean,
): number {
  let curPrice = currentShipPriceWithoutCargo(ship, scarabStatus, forInsurance);
  for (let i = 0; i < MAXTRADEITEM; i++) {
    curPrice += buyingPrice[i];
  }
  return curPrice;
}

// -----------------------------------------------------------------------------
// Calculate Score
// -----------------------------------------------------------------------------

/**
 * Calculates the final game score.
 * Ported from Traveler.c GetScore().
 *
 * The score depends on how the game ended (killed, retired, or bought a moon),
 * the number of days played, the commander's net worth, and the difficulty level.
 *
 * Worth above 1,000,000 is soft-capped: only 10% of the excess counts.
 *
 * @param endStatus - How the game ended (KILLED=0, RETIRED=1, MOON=2)
 * @param days      - Number of days elapsed
 * @param worth     - Commander's net worth at end of game
 * @param difficulty - Difficulty level (0-4)
 * @returns           Numeric score (divide by 50 for percentage display)
 */
export function getScore(
  endStatus: number,
  days: number,
  worth: number,
  difficulty: number,
): number {
  // C long division truncates toward zero (worth can be negative when the
  // commander dies in debt), so use Math.trunc rather than Math.floor.
  const w = Math.trunc(worth);

  // Soft cap on worth above 1M
  const cappedWorth =
    w < 1000000
      ? w
      : 1000000 + Math.trunc((w - 1000000) / 10);

  if (endStatus === EndGameStatus.KILLED) {
    return (difficulty + 1) * Math.trunc((cappedWorth * 90) / 50000);
  }

  if (endStatus === EndGameStatus.RETIRED) {
    return (difficulty + 1) * Math.trunc((cappedWorth * 95) / 50000);
  }

  // MOON ending
  let d = (difficulty + 1) * 100 - days;
  if (d < 0) d = 0;

  return (difficulty + 1) * Math.trunc((cappedWorth + d * 1000) / 500);
}

// -----------------------------------------------------------------------------
// Format Score
// -----------------------------------------------------------------------------

/**
 * Formats a numeric score as a percentage string.
 * Ported from Traveler.c EndOfGame() score display logic.
 *
 * The score is divided by 50 for the integer part, and the remainder
 * is divided by 5 for the decimal part.
 *
 * @param score - Numeric score from getScore()
 * @returns       Formatted string like "12.3%"
 */
export function formatScore(score: number): string {
  // C: (a / 50) "." ((a % 50) / 5) with truncating division. Negative
  // scores are rendered with a single leading minus sign.
  const abs = Math.abs(Math.trunc(score));
  const integer = Math.trunc(abs / 50);
  const decimal = Math.trunc((abs % 50) / 5);
  return `${score < 0 ? '-' : ''}${integer}.${decimal}%`;
}

// -----------------------------------------------------------------------------
// High Scores
// -----------------------------------------------------------------------------

/**
 * Inserts a finished game into the high score table.
 * Ported from Traveler.c EndOfGame(): the new entry goes before the first
 * entry it beats (higher score; or equal score and higher worth; or equal
 * score and worth and more days) or into the first empty slot. The table
 * keeps MAXHIGHSCORE entries.
 *
 * @returns The new table and the rank (0-based) of the new entry, or -1
 *          if it did not make the list (table returned unchanged).
 */
export function addHighScore(
  highScores: HighScore[],
  entry: HighScore,
): { highScores: HighScore[]; rank: number } {
  const table: HighScore[] = [];
  for (let i = 0; i < MAXHIGHSCORE; i++) {
    const hs = highScores[i];
    table.push(hs ? { ...hs } : { name: '', status: 0, days: 0, worth: 0, difficulty: 0 });
  }

  const a = getScore(entry.status, entry.days, entry.worth, entry.difficulty);
  for (let i = 0; i < MAXHIGHSCORE; i++) {
    const hs = table[i];
    const b = getScore(hs.status, hs.days, hs.worth, hs.difficulty);
    if (
      a > b ||
      (a === b && entry.worth > hs.worth) ||
      (a === b && entry.worth === hs.worth && entry.days > hs.days) ||
      hs.name === ''
    ) {
      table.splice(i, 0, { ...entry });
      table.length = MAXHIGHSCORE;
      return { highScores: table, rank: i };
    }
  }
  return { highScores: table, rank: -1 };
}

// -----------------------------------------------------------------------------
// Police Record Name
// -----------------------------------------------------------------------------

/**
 * Returns the descriptive name for a police record score.
 * The police records array is sorted by ascending minScore; we find the
 * highest entry whose minScore does not exceed the given score.
 *
 * @param score - Commander's police record score
 * @returns       Name such as "Clean", "Criminal", "Hero", etc.
 */
export function getPoliceRecordName(score: number): string {
  let name = policeRecords[0].name;

  for (let i = 0; i < MAXPOLICERECORD; i++) {
    if (score >= policeRecords[i].minScore) {
      name = policeRecords[i].name;
    }
  }

  return name;
}

// -----------------------------------------------------------------------------
// Reputation Name
// -----------------------------------------------------------------------------

/**
 * Returns the descriptive name for a reputation score.
 * The reputations array is sorted by ascending minScore; we find the
 * highest entry whose minScore does not exceed the given score.
 *
 * @param score - Commander's reputation score
 * @returns       Name such as "Harmless", "Competent", "Elite", etc.
 */
export function getReputationName(score: number): string {
  let name = reputations[0].name;

  for (let i = 0; i < MAXREPUTATION; i++) {
    if (score >= reputations[i].minScore) {
      name = reputations[i].name;
    }
  }

  return name;
}
