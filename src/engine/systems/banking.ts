// =============================================================================
// Space Trader - TypeScript Port
// Banking System
// Ported from the original Palm OS C source code (Bank.c, Money.c, Traveler.c)
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  CrewMember,
} from '../types';

import {
  CLEANSCORE,
  COSTMOON,
  MAXCREW,
  MAXCREWMEMBER,
  MAXTRADEITEM,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
  shipTypes,
  weapons,
  shields,
  gadgets,
} from '../data';

import { getHullStrength, getFuel, hasGadget } from '../utils/ship-helpers';
import { baseSellPrice } from './trading';

// -----------------------------------------------------------------------------
// Maximum Loan
// -----------------------------------------------------------------------------

/**
 * Calculates the maximum loan a commander can take.
 * Ported from Bank.c MaxLoan().
 *
 * A commander with a clean (or better) police record can borrow up to 25,000 cr.
 * based on their net worth, with a minimum of 1,000. Commanders with a dubious
 * or worse record can only borrow 500 cr.
 *
 * @param credits            - Current credits
 * @param debt               - Current debt
 * @param policeRecordScore  - Commander's police record score
 * @returns                    Maximum allowed loan amount
 */
export function maxLoan(
  credits: number,
  debt: number,
  policeRecordScore: number,
): number {
  if (policeRecordScore >= CLEANSCORE) {
    // CurrentWorth is needed to calculate the max loan. The original C code
    // calls CurrentWorth() which includes ship price + credits - debt + moon.
    // Since we want to keep this function simple and the caller may not have
    // the full ship price, we accept credits and debt as a proxy.
    // The original formula: min(25000, max(1000, (CurrentWorth()/10/500)*500))
    // We'll compute a simplified worth from credits - debt as a floor estimate.
    // However, the original code actually calls CurrentWorth() which factors
    // in the ship. For a faithful port, we accept a currentWorth parameter
    // via the overloaded version below.
    return Math.min(
      25000,
      Math.max(1000, Math.floor((credits - debt) / 10 / 500) * 500),
    );
  }
  return 500;
}

/**
 * Calculates the maximum loan using the full net worth value.
 * This is the faithful port of Bank.c MaxLoan() which uses CurrentWorth().
 *
 * @param policeRecordScore  - Commander's police record score
 * @param currentWorthValue  - Commander's current net worth
 * @returns                    Maximum allowed loan amount
 */
export function maxLoanFromWorth(
  policeRecordScore: number,
  currentWorthValue: number,
): number {
  if (policeRecordScore >= CLEANSCORE) {
    return Math.min(
      25000,
      Math.max(1000, Math.floor(currentWorthValue / 10 / 500) * 500),
    );
  }
  return 500;
}

// -----------------------------------------------------------------------------
// Get a Loan
// -----------------------------------------------------------------------------

/**
 * Takes out a loan from the bank.
 * Ported from Bank.c GetLoan().
 *
 * The actual loan amount is clamped to (maxAmount - currentDebt).
 *
 * @param amount    - Desired loan amount
 * @param maxAmount - Maximum loan allowed (from maxLoan())
 * @param debt      - Current debt
 * @returns           Updated credits delta and new debt
 */
export function getLoan(
  amount: number,
  maxAmount: number,
  debt: number,
): { creditsDelta: number; newDebt: number } {
  const loanAmount = Math.floor(Math.min(maxAmount - debt, amount));

  if (!(loanAmount > 0)) {
    return { creditsDelta: 0, newDebt: debt };
  }

  return {
    creditsDelta: loanAmount,
    newDebt: debt + loanAmount,
  };
}

// -----------------------------------------------------------------------------
// Pay Back Loan
// -----------------------------------------------------------------------------

/**
 * Pays back part or all of a loan.
 * Ported from Bank.c PayBack().
 *
 * @param amount  - Desired repayment amount
 * @param credits - Current credits
 * @param debt    - Current debt
 * @returns         Updated credits and debt
 */
export function payBack(
  amount: number,
  credits: number,
  debt: number,
): { credits: number; debt: number } {
  let payAmount = Math.min(debt, amount);
  payAmount = Math.min(payAmount, credits);
  if (!(payAmount > 0)) {
    return { credits, debt };
  }
  payAmount = Math.floor(payAmount);

  return {
    credits: credits - payAmount,
    debt: debt - payAmount,
  };
}

// -----------------------------------------------------------------------------
// Calculate Interest
// -----------------------------------------------------------------------------

/**
 * Calculates daily interest on the commander's debt.
 * Ported from Money.c PayInterest().
 *
 * Interest is 10% of the outstanding debt per day (minimum 1 cr.).
 * If the commander cannot pay the interest from credits, the shortfall
 * is added to the debt.
 *
 * @param debt - Current debt
 * @returns      The daily interest amount (minimum 1 if debt > 0, otherwise 0)
 */
export function calculateInterest(debt: number): number {
  if (debt <= 0) return 0;
  return Math.max(1, Math.floor(debt / 10));
}

/**
 * Applies daily interest on the commander's debt, deducting from credits.
 * Ported from Money.c PayInterest().
 *
 * @param credits - Current credits
 * @param debt    - Current debt
 * @returns         Updated credits and debt
 */
export function payInterest(
  credits: number,
  debt: number,
): { credits: number; debt: number } {
  if (debt <= 0) {
    return { credits, debt };
  }

  const incDebt = Math.max(1, Math.floor(debt / 10));

  if (credits > incDebt) {
    return {
      credits: credits - incDebt,
      debt,
    };
  }

  return {
    credits: 0,
    debt: debt + (incDebt - credits),
  };
}

// -----------------------------------------------------------------------------
// Calculate Insurance
// -----------------------------------------------------------------------------

/**
 * Calculates the daily insurance premium.
 * Ported from Traveler.c InsuranceMoney().
 *
 * The premium is based on the ship's value (without cargo) and is reduced
 * by a no-claim bonus (up to 90%).
 *
 * @param ship         - Commander's ship
 * @param noClaim      - Number of no-claim days
 * @param scarabStatus - Scarab quest status (affects hull strength)
 * @returns              Daily insurance cost in credits
 */
export function calculateInsurance(
  ship: Ship,
  noClaim: number,
  scarabStatus: number = 0,
): number {
  // CurrentShipPriceWithoutCargo(true); scarabStatus matters because the
  // upgraded hull changes the repair-cost deduction.
  const shipPriceForInsurance = currentShipPriceWithoutCargo(ship, scarabStatus, true);

  return Math.max(
    1,
    Math.floor(
      (Math.floor((shipPriceForInsurance * 5) / 2000) *
        (100 - Math.min(noClaim, 90))) /
        100,
    ),
  );
}

/**
 * Calculates the daily insurance premium from a pre-computed ship price.
 * Use this if you already have the ship price without cargo.
 *
 * @param insurance             - Whether the commander has insurance
 * @param shipPriceWithoutCargo - Current ship value without cargo
 * @param noClaim               - Number of no-claim days
 * @returns                       Daily insurance cost in credits
 */
export function insuranceMoney(
  insurance: boolean,
  shipPriceWithoutCargo: number,
  noClaim: number,
): number {
  if (!insurance) return 0;

  return Math.max(
    1,
    Math.floor(
      (Math.floor((shipPriceWithoutCargo * 5) / 2000) *
        (100 - Math.min(noClaim, 90))) /
        100,
    ),
  );
}

// -----------------------------------------------------------------------------
// Pay Insurance
// -----------------------------------------------------------------------------

/**
 * Pays the daily insurance premium.
 * Returns updated credits after paying insurance.
 *
 * @param ship    - Commander's ship
 * @param noClaim - Number of no-claim days
 * @param credits - Current credits
 * @returns         Updated credits after paying insurance
 */
export function payInsurance(
  ship: Ship,
  noClaim: number,
  credits: number,
  scarabStatus: number = 0,
): { credits: number; noClaim: number } {
  const premium = calculateInsurance(ship, noClaim, scarabStatus);
  return {
    credits: credits - premium,
    noClaim: noClaim + 1,
  };
}

// -----------------------------------------------------------------------------
// Mercenary Money
// -----------------------------------------------------------------------------

/**
 * Calculates the daily pay for all hired mercenaries on the ship.
 * Ported from Traveler.c MercenaryMoney() and MERCENARYHIREPRICE macro.
 *
 * Mercenary pay is (pilot + fighter + trader + engineer) * 3 per crew member.
 * Only crew slots 1 and 2 are mercenaries (slot 0 is the commander).
 *
 * @param ship        - Commander's ship
 * @param mercenaries - Array of all crew members
 * @returns             Total daily mercenary cost
 */
export function mercenaryMoney(
  ship: Ship,
  mercenaries: CrewMember[],
  wildStatus: number = 0,
): number {
  let toPay = 0;

  for (let i = 1; i < MAXCREW; i++) {
    const crewIndex = ship.crew[i];
    // MERCENARYHIREPRICE: crew index >= MAXCREWMEMBER is free once Wild
    // has been delivered (WildStatus == 2).
    if (crewIndex >= MAXCREWMEMBER && wildStatus === 2) continue;
    if (crewIndex >= 0 && crewIndex < mercenaries.length) {
      const m = mercenaries[crewIndex];
      toPay += (m.pilot + m.fighter + m.trader + m.engineer) * 3;
    }
  }

  return toPay;
}

// -----------------------------------------------------------------------------
// Wormhole Tax
// -----------------------------------------------------------------------------

/**
 * Calculates the tax for traveling through a wormhole.
 * Ported from Traveler.c WormholeTax().
 *
 * The cost is 25 times the ship's fuel cost per unit.
 *
 * @param shipType - The ship type index
 * @returns          Wormhole travel tax
 */
export function wormholeTax(shipType: number): number {
  return shipTypes[shipType].costOfFuel * 25;
}

// -----------------------------------------------------------------------------
// Current Ship Price (Without Cargo)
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
export function currentShipPriceWithoutCargo(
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
export function currentShipPrice(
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
// Show Bank
// -----------------------------------------------------------------------------

/**
 * Returns bank display information for the UI.
 * Ported from Bank.c ShowBank().
 *
 * @param debt    - Current debt
 * @param credits - Current credits
 * @returns         Display-ready bank information
 */
export function showBank(
  debt: number,
  credits: number,
): {
  currentDebt: number;
  currentCredits: number;
  hasDebt: boolean;
} {
  return {
    currentDebt: debt,
    currentCredits: credits,
    hasDebt: debt > 0,
  };
}

// -----------------------------------------------------------------------------
// Current Worth
// -----------------------------------------------------------------------------

/**
 * Calculates the commander's total net worth.
 * Ported from Money.c CurrentWorth().
 *
 * Worth = ship value + credits - debt + (moon value if purchased).
 *
 * @param shipPrice  - Current ship price (with or without cargo, as appropriate)
 * @param credits    - Current credits
 * @param debt       - Current debt
 * @param moonBought - Whether the commander has purchased a moon
 * @returns            Total net worth
 */
export function currentWorth(
  shipPrice: number,
  credits: number,
  debt: number,
  moonBought: boolean,
): number {
  return shipPrice + credits - debt + (moonBought ? COSTMOON : 0);
}
