// =============================================================================
// Space Trader - TypeScript Port
// Travel System
// Ported from Traveler.c in the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  SolarSystem,
  CrewMember,
  GameState,
  Difficulty,
  TradeItemType,
  ShipTypeId,
  WeaponType,
  SystemStatus,
  SpecialEventType,
  PoliticalSystemType,
  ShieldType,
  NewsEvent,
} from '../types';

import {
  shipTypes,
  shields,
  tradeItems,
  politics,
  MAXTRADEITEM,
  MAXSHIELD,
  MAXWORMHOLE,
  MAXSOLARSYSTEM,
  MAXCREW,
  MAXCREWMEMBER,
  OGSYSTEM,
  MAXTRIBBLES,
  DEBTTOOLARGE,
  DUBIOUSSCORE,
  CLEANSCORE,
  FABRICRIPINITIALPROBABILITY,
  startCountdown,
  GEMULONSYSTEM,
  DALEDSYSTEM,
} from '../data';

import { getRandom, realDistance } from '../utils';

import {
  hasWeapon,
  getFuelTanks,
  getFuel,
  getHullStrength,
  getFirstEmptySlot,
} from '../utils/ship-helpers';

import { currentShipPriceWithoutCargo } from './banking';
import { buyFuel, buyRepairs } from './shipyard';
import { addNewsEvent, addSystemSpecialNewsEvents } from './newspaper';

// -----------------------------------------------------------------------------
// Wormhole Functions
// -----------------------------------------------------------------------------

/**
 * Check if a system is a wormhole endpoint.
 * Returns true if the given system index appears in the wormholes array.
 *
 * @param system     System index to check
 * @param wormholes  Array of 6 system indices forming the wormhole chain
 * @returns          True if this system is a wormhole endpoint
 */
export function isWormhole(system: number, wormholes: number[]): boolean {
  for (let i = 0; i < MAXWORMHOLE; i++) {
    if (wormholes[i] === system) return true;
  }
  return false;
}

/**
 * Given a system that is a wormhole entry, returns the destination system
 * index. Wormholes form a circular chain: [0]->[1]->[2]->...->[5]->[0].
 * Returns -1 if the given system is not a wormhole entry.
 *
 * @param curSystem  The current system index
 * @param wormholes  Array of 6 system indices forming the wormhole chain
 * @returns          Destination system index, or -1 if not a wormhole
 */
export function getWormholeDestination(curSystem: number, wormholes: number[]): number {
  for (let i = 0; i < MAXWORMHOLE; i++) {
    if (wormholes[i] === curSystem) {
      return wormholes[(i + 1) % MAXWORMHOLE];
    }
  }
  return -1;
}

/**
 * Checks if a wormhole exists between two specific systems.
 * Ported from WormholeExists(a, b) in Traveler.c.
 *
 * The wormhole chain is circular: wormholes[i] -> wormholes[i+1].
 * The last wormhole wraps around to wormholes[0].
 *
 * @param a          Source system index
 * @param b          Destination system index (if < 0, checks if any wormhole exists from a)
 * @param wormholes  Array of 6 system indices forming the wormhole chain
 * @returns          True if a wormhole connects system a to system b
 */
export function wormholeExists(a: number, b: number, wormholes: number[]): boolean {
  let i = 0;
  while (i < MAXWORMHOLE) {
    if (wormholes[i] === a) break;
    i++;
  }

  if (i < MAXWORMHOLE) {
    if (b < 0) return true;
    if (i < MAXWORMHOLE - 1) {
      if (wormholes[i + 1] === b) return true;
    } else {
      if (wormholes[0] === b) return true;
    }
  }

  return false;
}

// -----------------------------------------------------------------------------
// Distance and Fuel Functions
// -----------------------------------------------------------------------------

/**
 * Calculate the distance in parsecs between two systems.
 * Uses the real (integer) distance formula: floor(sqrt(dx^2 + dy^2)).
 *
 * @param curSystem     Current system index
 * @param destSystem    Destination system index
 * @param solarSystems  Array of all solar systems
 * @returns             Distance in parsecs
 */
export function getWarpDistance(
  curSystem: number,
  destSystem: number,
  solarSystems: SolarSystem[],
): number {
  const cur = solarSystems[curSystem];
  const dest = solarSystems[destSystem];
  return realDistance(cur.x, cur.y, dest.x, dest.y);
}

/**
 * Calculate the fuel cost for warping between two systems.
 * For normal travel, the fuel cost equals the distance.
 * For wormhole travel, the fuel cost is 0 (wormhole tax is paid in credits).
 *
 * @param curSystem     Current system index
 * @param destSystem    Destination system index
 * @param solarSystems  Array of all solar systems
 * @returns             Fuel units required
 */
export function getFuelCost(
  curSystem: number,
  destSystem: number,
  solarSystems: SolarSystem[],
): number {
  return getWarpDistance(curSystem, destSystem, solarSystems);
}

/**
 * Check if warp to the destination system is possible.
 * A warp is possible if the ship has enough fuel to reach the destination,
 * or if a wormhole connects the two systems.
 *
 * @param ship          Player's ship
 * @param curSystem     Current system index
 * @param destSystem    Destination system index
 * @param solarSystems  Array of all solar systems
 * @param wormholes     Array of wormhole system indices
 * @returns             True if warp is possible
 */
export function canWarp(
  ship: Ship,
  curSystem: number,
  destSystem: number,
  solarSystems: SolarSystem[],
  wormholes: number[],
): boolean {
  if (curSystem === destSystem) return false;

  // Wormhole always works (no fuel needed)
  if (wormholeExists(curSystem, destSystem, wormholes)) return true;

  // Normal warp: check fuel
  const distance = getWarpDistance(curSystem, destSystem, solarSystems);
  return distance > 0 && distance <= getFuel(ship);
}

/**
 * Get all systems within the ship's current fuel range, including
 * wormhole destinations.
 *
 * @param curSystem     Current system index
 * @param ship          Player's ship
 * @param solarSystems  Array of all solar systems
 * @param wormholes     Array of wormhole system indices
 * @returns             Array of reachable system indices
 */
export function getReachableSystems(
  curSystem: number,
  ship: Ship,
  solarSystems: SolarSystem[],
  wormholes: number[],
): number[] {
  const reachable: number[] = [];
  const fuel = getFuel(ship);

  for (let i = 0; i < MAXSOLARSYSTEM; i++) {
    if (i === curSystem) continue;

    // Check wormhole
    if (wormholeExists(curSystem, i, wormholes)) {
      reachable.push(i);
      continue;
    }

    // Check fuel range
    const distance = getWarpDistance(curSystem, i, solarSystems);
    if (distance > 0 && distance <= fuel) {
      reachable.push(i);
    }
  }

  return reachable;
}

// -----------------------------------------------------------------------------
// Change Quantities
// -----------------------------------------------------------------------------

/**
 * After a warp, the quantities of items available in systems change slightly.
 * After the countdown of a solar system has reached zero, the quantities are
 * re-initialized. This ensures that it's not worth just traveling between
 * two neighboring systems repeatedly.
 *
 * Ported from ChangeQuantities in Traveler.c.
 *
 * @param solarSystems  Array of all solar systems
 * @param difficulty    Current game difficulty
 * @returns             Updated solar systems array
 */
export function changeQuantities(
  solarSystems: SolarSystem[],
  difficulty: number,
): SolarSystem[] {
  const updated = solarSystems.map((system, idx) => {
    if (system.countDown <= 0) return system;

    const newSystem = { ...system, qty: [...system.qty] };
    newSystem.countDown--;

    // C: if (CountDown > STARTCOUNTDOWN) clamp; else if (<= 0) reinit; else drift.
    // Clamping consumes the turn (no quantity drift), as in the original.
    if (newSystem.countDown > startCountdown(difficulty)) {
      newSystem.countDown = startCountdown(difficulty);
    } else if (newSystem.countDown <= 0) {
      initializeTradeItems(newSystem, idx, solarSystems, difficulty);
    } else {
      for (let j = 0; j < MAXTRADEITEM; j++) {
        if (
          (j === TradeItemType.NARCOTICS && !politics[system.politics].drugsOK) ||
          (j === TradeItemType.FIREARMS && !politics[system.politics].firearmsOK) ||
          system.techLevel < tradeItems[j].techProduction
        ) {
          newSystem.qty[j] = 0;
          continue;
        }
        newSystem.qty[j] = newSystem.qty[j] + getRandom(5) - getRandom(5);
        if (newSystem.qty[j] < 0) newSystem.qty[j] = 0;
      }
    }

    return newSystem;
  });

  return updated;
}

/**
 * Initialize trade item quantities for a solar system.
 * Ported from InitializeTradeitems in Traveler.c.
 */
function initializeTradeItems(
  system: SolarSystem,
  index: number,
  solarSystems: SolarSystem[],
  difficulty: number,
): void {
  for (let i = 0; i < MAXTRADEITEM; i++) {
    if (
      (i === TradeItemType.NARCOTICS && !politics[system.politics].drugsOK) ||
      (i === TradeItemType.FIREARMS && !politics[system.politics].firearmsOK) ||
      system.techLevel < tradeItems[i].techProduction
    ) {
      system.qty[i] = 0;
      continue;
    }

    // Note: original C code uses SolarSystem[i].Size (trade item index as system index
    // for size lookup) - this is a known bug in the original code, replicated faithfully
    const sizeSystem = i < solarSystems.length ? solarSystems[i] : system;
    system.qty[i] =
      (9 + getRandom(5) - Math.abs(tradeItems[i].techTopProduction - system.techLevel)) *
      (1 + sizeSystem.size);

    if (i === TradeItemType.ROBOTS || i === TradeItemType.NARCOTICS) {
      system.qty[i] = Math.trunc((system.qty[i] * (5 - difficulty)) / (6 - difficulty)) + 1;
    }

    if (tradeItems[i].cheapResource >= 0) {
      if (system.specialResources === tradeItems[i].cheapResource) {
        system.qty[i] = Math.trunc((system.qty[i] * 4) / 3);
      }
    }

    if (tradeItems[i].expensiveResource >= 0) {
      if (system.specialResources === tradeItems[i].expensiveResource) {
        system.qty[i] = (system.qty[i] * 3) >> 2; // C uses >> 2
      }
    }

    if (tradeItems[i].doublePriceStatus >= 0) {
      if (system.status === tradeItems[i].doublePriceStatus) {
        system.qty[i] = Math.trunc(system.qty[i] / 5); // C truncates toward zero
      }
    }

    system.qty[i] = system.qty[i] - getRandom(10) + getRandom(10);
    if (system.qty[i] < 0) system.qty[i] = 0;
  }
}

// -----------------------------------------------------------------------------
// Shuffle System Statuses
// -----------------------------------------------------------------------------

/**
 * Status of solar systems may change over time.
 * Ported from ShuffleStatus in Traveler.c.
 */
function shuffleStatus(solarSystems: SolarSystem[]): SolarSystem[] {
  return solarSystems.map((system) => {
    if (system.status > 0) {
      if (getRandom(100) < 15) {
        return { ...system, qty: [...system.qty], status: SystemStatus.UNEVENTFUL };
      }
    } else if (getRandom(100) < 15) {
      return { ...system, qty: [...system.qty], status: 1 + getRandom(7) };
    }
    return system;
  });
}

// -----------------------------------------------------------------------------
// Tribble Growth
// -----------------------------------------------------------------------------

/**
 * Handle tribble growth and interaction with cargo on arrival.
 * Ported from the tribble handling in Travel() in Traveler.c.
 *
 * @param ship          Player's ship
 * @param difficulty    Current game difficulty (unused; kept for API compatibility)
 * @param reactorStatus Morgan's reactor status: an active reactor irradiates the tribbles
 * @param buyingPrice   Cargo cost basis; scaled down when tribbles eat food/narcotics
 * @returns             Updated ship, cost basis and messages
 */
export function handleTribbleGrowth(
  ship: Ship,
  difficulty: number,
  reactorStatus: number = 0,
  buyingPrice?: number[],
): { ship: Ship; messages: string[]; buyingPrice?: number[] } {
  void difficulty;
  const messages: string[] = [];

  if (ship.tribbles <= 0) {
    return { ship, messages, buyingPrice };
  }

  const s: Ship = {
    ...ship,
    cargo: [...ship.cargo],
    weapon: [...ship.weapon],
    shield: [...ship.shield],
    shieldStrength: [...ship.shieldStrength],
    gadget: [...ship.gadget],
    crew: [...ship.crew],
  };
  const bp = buyingPrice ? [...buyingPrice] : undefined;

  const previousTribbles = s.tribbles;
  let foodOnBoard = false;

  if (s.tribbles > 0 && reactorStatus > 0 && reactorStatus < 21) {
    // C: radiation from the Ion Reactor kills half of the tribbles
    s.tribbles = Math.trunc(s.tribbles / 2);
    if (s.tribbles < 10) {
      s.tribbles = 0;
      messages.push('The radiation from the Ion Reactor is deadly to Tribbles. All of the Tribbles on board your ship have died.');
    } else {
      messages.push('The radiation from the Ion Reactor seems to be deadly to Tribbles. Half the Tribbles on board died.');
    }
  } else if (s.tribbles > 0 && s.cargo[TradeItemType.NARCOTICS] > 0) {
    s.tribbles = 1 + getRandom(3);
    const j = 1 + getRandom(3);
    const i = Math.min(j, s.cargo[TradeItemType.NARCOTICS]);
    if (bp) {
      bp[TradeItemType.NARCOTICS] = Math.trunc(
        (bp[TradeItemType.NARCOTICS] * (s.cargo[TradeItemType.NARCOTICS] - i)) /
          s.cargo[TradeItemType.NARCOTICS],
      );
    }
    s.cargo[TradeItemType.NARCOTICS] -= i;
    s.cargo[TradeItemType.FURS] += i;
    messages.push('Tribbles ate your narcotics, and it killed most of them. At least the furs remained.');
  } else if (s.tribbles > 0 && s.cargo[TradeItemType.FOOD] > 0) {
    s.tribbles += 100 + getRandom(s.cargo[TradeItemType.FOOD] * 100);
    const i = getRandom(s.cargo[TradeItemType.FOOD]);
    if (bp) {
      bp[TradeItemType.FOOD] = Math.trunc(
        (bp[TradeItemType.FOOD] * i) / s.cargo[TradeItemType.FOOD],
      );
    }
    s.cargo[TradeItemType.FOOD] = i;
    messages.push('You find that, instead of food, some of your cargo bays contain only tribbles!');
    foodOnBoard = true;
  }

  if (s.tribbles > 0 && s.tribbles < MAXTRIBBLES) {
    s.tribbles += 1 + getRandom(
      Math.max(1, s.tribbles >> (foodOnBoard ? 0 : 1)),
    );
  }

  if (s.tribbles > MAXTRIBBLES) {
    s.tribbles = MAXTRIBBLES;
  }

  if (
    (previousTribbles < 100 && s.tribbles >= 100) ||
    (previousTribbles < 1000 && s.tribbles >= 1000) ||
    (previousTribbles < 10000 && s.tribbles >= 10000) ||
    (previousTribbles < 50000 && s.tribbles >= 50000)
  ) {
    if (s.tribbles >= MAXTRIBBLES) {
      messages.push('You\'ve got a dangerous number of tribbles on board!');
    } else {
      messages.push(`You've got ${s.tribbles} tribbles on board!`);
    }
  }

  return { ship: s, messages, buyingPrice: bp };
}

// -----------------------------------------------------------------------------
// Increment Days
// -----------------------------------------------------------------------------

/**
 * Ported from IncDays in Traveler.c. Messages produced by the day change
 * (the experiment being performed) are appended to `messages`.
 */
export function incDays(state: GameState, amount: number, messages: string[] = []): GameState {
  const s = { ...state };
  s.days += amount;

  if (s.invasionStatus > 0 && s.invasionStatus < 8) {
    s.invasionStatus += amount;
    if (s.invasionStatus >= 8) {
      s.solarSystems = s.solarSystems.map((sys, idx) => {
        if (idx === GEMULONSYSTEM) {
          return {
            ...sys,
            qty: [...sys.qty],
            special: SpecialEventType.GEMULON_INVADED,
            techLevel: 0,
            politics: PoliticalSystemType.ANARCHY,
          };
        }
        return sys;
      });
    }
  }

  if (s.reactorStatus > 0 && s.reactorStatus < 21) {
    s.reactorStatus += amount;
    if (s.reactorStatus > 20) {
      s.reactorStatus = 20;
    }
  }

  if (s.experimentStatus > 0 && s.experimentStatus < 12) {
    s.experimentStatus += amount;
    if (s.experimentStatus > 11) {
      s.fabricRipProbability = FABRICRIPINITIALPROBABILITY;
      s.solarSystems = s.solarSystems.map((sys, idx) => {
        if (idx === DALEDSYSTEM) {
          return {
            ...sys,
            qty: [...sys.qty],
            special: SpecialEventType.EXPERIMENT_NOT_STOPPED,
          };
        }
        return sys;
      });
      // in case Amount > 1
      s.experimentStatus = 12;
      messages.push(
        'The galaxy is abuzz with news of a terrible malfunction in Dr. Fehler\'s laboratory. ' +
        'Evidently, he was not warned in time and he performed his experiment... with disastrous results!',
      );
      s.newsEvents = addNewsEvent(s.newsEvents, NewsEvent.EXPERIMENT_PERFORMED);
    }
  } else if (s.experimentStatus === 12 && s.fabricRipProbability > 0) {
    s.fabricRipProbability -= amount;
  }

  return s;
}

// -----------------------------------------------------------------------------
// Pay Interest (internal)
// Ported from PayInterest in Money.c.
// -----------------------------------------------------------------------------

function payInterest(
  credits: number,
  debt: number,
): { credits: number; debt: number } {
  if (debt <= 0) return { credits, debt };

  const incDebt = Math.max(1, Math.floor(debt / 10));
  if (credits > incDebt) {
    return { credits: credits - incDebt, debt };
  } else {
    return { credits: 0, debt: debt + (incDebt - credits) };
  }
}

// -----------------------------------------------------------------------------
// Mercenary Wages
// Ported from MercenaryMoney / MERCENARYHIREPRICE in Traveler.c / spacetrader.h.
// -----------------------------------------------------------------------------

/**
 * Daily wages owed to hired crew. MERCENARYHIREPRICE(a) is 0 for a < 0 and,
 * once Wild has been delivered (WildStatus == 2), for the special crew member
 * at index >= MAXCREWMEMBER (Zeethibal works for free); everyone else costs
 * (pilot + fighter + trader + engineer) * 3.
 */
export function getMercenaryWages(
  ship: Ship,
  mercenaries: CrewMember[],
  wildStatus: number,
): number {
  let toPay = 0;
  for (let i = 1; i < MAXCREW; i++) {
    const crewIdx = ship.crew[i];
    if (crewIdx < 0 || crewIdx >= mercenaries.length) continue;
    if (crewIdx >= MAXCREWMEMBER && wildStatus === 2) continue;
    const merc = mercenaries[crewIdx];
    toPay += (merc.pilot + merc.fighter + merc.trader + merc.engineer) * 3;
  }
  return toPay;
}

// -----------------------------------------------------------------------------
// Insurance Cost
// Ported from InsuranceMoney in Traveler.c.
// -----------------------------------------------------------------------------

/**
 * Daily insurance premium: based on CurrentShipPriceWithoutCargo(true),
 * which includes the resale value of all equipment.
 */
export function getInsuranceCost(state: GameState): number {
  if (!state.insurance) return 0;
  const shipPrice = currentShipPriceWithoutCargo(state.ship, state.scarabStatus, true);
  return Math.max(
    1,
    Math.trunc(
      (Math.trunc((shipPrice * 5) / 2000) * (100 - Math.min(state.noClaim, 90))) / 100,
    ),
  );
}

// -----------------------------------------------------------------------------
// Wormhole Tax (internal)
// Ported from WormholeTax in Traveler.c.
// -----------------------------------------------------------------------------

function getWormholeTax(
  curSystem: number,
  destSystem: number,
  wormholes: number[],
  shipType: number,
): number {
  if (wormholeExists(curSystem, destSystem, wormholes)) {
    return shipTypes[shipType].costOfFuel * 25;
  }
  return 0;
}

// -----------------------------------------------------------------------------
// Execute Warp (doWarp)
// -----------------------------------------------------------------------------

/** Result of executing a warp. */
export interface DoWarpResult {
  state: GameState;
  messages: string[];
  error?: string;
  /**
   * Set when Wild is aboard without a beam laser: the caller should ask the
   * player whether to leave Wild behind and, if so, call doWarp again with
   * `leaveWild: true` (C: WildWontGoAlert).
   */
  wildWontGo?: boolean;
}

export interface DoWarpOptions {
  /** Warp via the Portable Singularity (C: DoWarp(true)). No costs, no day passes. */
  viaSingularity?: boolean;
  /** Player agreed to say goodbye to Jonathan Wild when the ship is not armed. */
  leaveWild?: boolean;
}

/**
 * Execute the warp: pay wormhole tax, wages and insurance, consume fuel,
 * pay interest, increment days, handle countdown timers, restore shields,
 * drift police record score, change quantities and possibly fly through a
 * timespace fabric rip.
 *
 * Ported from DoWarp in Traveler.c plus the start of Travel() (fabric rip).
 *
 * @param gameState  Current full game state
 * @param options    Singularity / Wild options
 * @returns          Updated game state with messages
 */
export function doWarp(gameState: GameState, options: DoWarpOptions = {}): DoWarpResult {
  const messages: string[] = [];
  const viaSingularity = !!options.viaSingularity;
  let s = deepCloneState(gameState);

  const curSystem = s.mercenaries[0].curSystem;
  const warpSystem = s.warpSystem;

  // --- Precondition: Wild requires beam laser or better ---
  if (s.wildStatus === 1) {
    if (!hasWeapon(s.ship, WeaponType.BEAM_LASER, false)) {
      if (!options.leaveWild) {
        return {
          state: gameState,
          messages: [],
          error: 'Jonathan Wild won\'t go with you if you don\'t have at least a beam laser.',
          wildWontGo: true,
        };
      }
      s.wildStatus = 0;
      messages.push('Jonathan Wild leaves your ship and goes into hiding.');
    }
  }

  // --- Precondition: Debt too large ---
  if (s.debt > DEBTTOOLARGE) {
    return {
      state: gameState,
      messages: [],
      error: 'Your debt is too large. You are not allowed to leave this system until your debt is lowered.',
    };
  }

  // --- Check mercenary wages ---
  const mercWages = getMercenaryWages(s.ship, s.mercenaries, s.wildStatus);
  if (mercWages > s.credits) {
    return {
      state: gameState,
      messages: [],
      error: 'You don\'t have enough credits to pay your mercenaries.',
    };
  }

  // --- Check insurance ---
  const insuranceCost = getInsuranceCost(s);
  if (s.insurance && insuranceCost + mercWages > s.credits) {
    return {
      state: gameState,
      messages: [],
      error: 'You can\'t pay for insurance and mercenaries.',
    };
  }

  // --- Check wormhole tax ---
  const wormholeTax = getWormholeTax(curSystem, warpSystem, s.wormholes, s.ship.type);
  if (insuranceCost + mercWages + wormholeTax > s.credits) {
    return {
      state: gameState,
      messages: [],
      error: 'You don\'t have enough credits to pay the wormhole tax.',
    };
  }

  // --- Deduct costs (not when using the singularity) ---
  if (!viaSingularity) {
    s.credits -= wormholeTax;
    s.credits -= mercWages;
    s.credits -= insuranceCost;
  } else {
    // The Portable Singularity works only once (WarpFormEvent.c).
    s.canSuperWarp = false;
  }

  // --- Restore shields to full ---
  for (let i = 0; i < MAXSHIELD; i++) {
    if (s.ship.shield[i] < 0) break;
    s.ship.shieldStrength[i] = shields[s.ship.shield[i]].power;
  }

  // --- Set countdown on current system ---
  s.solarSystems[curSystem] = {
    ...s.solarSystems[curSystem],
    qty: [...s.solarSystems[curSystem].qty],
    countDown: startCountdown(s.difficulty),
  };

  // --- Calculate distance and consume fuel ---
  if (wormholeExists(curSystem, warpSystem, s.wormholes) || viaSingularity) {
    s.arrivedViaWormhole = true;
  } else {
    const distance = getWarpDistance(curSystem, warpSystem, s.solarSystems);
    s.ship.fuel -= Math.min(distance, getFuel(s.ship));
    s.arrivedViaWormhole = false;
  }

  // --- Reset news events ---
  s.newsEvents = [];

  if (!viaSingularity) {
    // normal warp: pay interest and increment days
    const interestResult = payInterest(s.credits, s.debt);
    s.credits = interestResult.credits;
    s.debt = interestResult.debt;

    s = incDays(s, 1, messages);

    if (s.insurance) {
      s.noClaim++;
    }
  } else {
    s.newsEvents = addNewsEvent(s.newsEvents, NewsEvent.ARRIVAL_VIA_SINGULARITY);
  }

  // --- Reset per-trip flags ---
  s.clicks = 21;
  s.raided = false;
  s.inspected = false;
  s.litterWarning = false;

  // --- Monster hull regeneration (5% per warp, capped) ---
  s.monsterHull = Math.floor((s.monsterHull * 105) / 100);
  if (s.monsterHull > shipTypes[ShipTypeId.SPACE_MONSTER].hullStrength) {
    s.monsterHull = shipTypes[ShipTypeId.SPACE_MONSTER].hullStrength;
  }

  // --- Police record score drift ---
  if (s.days % 3 === 0) {
    if (s.policeRecordScore > CLEANSCORE) {
      s.policeRecordScore--;
    }
  }
  if (s.policeRecordScore < DUBIOUSSCORE) {
    if (s.difficulty <= Difficulty.NORMAL) {
      s.policeRecordScore++;
    } else if (s.days % s.difficulty === 0) {
      s.policeRecordScore++;
    }
  }

  s.possibleToGoThroughRip = true;

  // Markets advance only on arrival (Arrival: ShuffleStatus, then
  // ChangeQuantities), so the in-flight quote is taken before either.

  // --- Start of Travel(): if timespace is ripped, we may switch the warp system ---
  if (
    s.possibleToGoThroughRip &&
    s.experimentStatus === 12 && s.fabricRipProbability > 0 &&
    (getRandom(100) < s.fabricRipProbability ||
      s.fabricRipProbability === FABRICRIPINITIALPROBABILITY)
  ) {
    messages.push(
      'You have flown through a tear in the timespace continuum caused by Dr. Fehler\'s ' +
      'failed experiment. You may not have reached your planned destination!',
    );
    s.warpSystem = getRandom(MAXSOLARSYSTEM);
  }
  s.possibleToGoThroughRip = false;

  return { state: s, messages };
}

// -----------------------------------------------------------------------------
// In-flight repairs (one travel click)
// -----------------------------------------------------------------------------

/**
 * Engineer repairs done on every travel click (start of the while-loop in
 * Travel(), Traveler.c). Hull is repaired first; any overflow, doubled,
 * goes into the shields in slot order.
 */
export function travelClickRepairs(
  ship: Ship,
  engineerSkill: number,
  scarabStatus: number,
): Ship {
  const s: Ship = { ...ship, shieldStrength: [...ship.shieldStrength] };
  const maxHull = getHullStrength(s, scarabStatus);
  let repairs = getRandom(engineerSkill) >> 1;
  s.hull += repairs;
  if (s.hull > maxHull) {
    repairs = s.hull - maxHull;
    s.hull = maxHull;
  } else {
    repairs = 0;
  }

  // Shields are easier to repair
  repairs = 2 * repairs;
  for (let i = 0; i < MAXSHIELD; i++) {
    if (s.shield[i] < 0) break;
    s.shieldStrength[i] += repairs;
    const power = shields[s.shield[i]].power;
    if (s.shieldStrength[i] > power) {
      repairs = s.shieldStrength[i] - power;
      s.shieldStrength[i] = power;
    } else {
      repairs = 0;
    }
  }
  return s;
}

// -----------------------------------------------------------------------------
// Arrival
// Ported from Arrival in Traveler.c.
// -----------------------------------------------------------------------------

/**
 * Handles arrival at the destination system (C Arrival()): updates commander
 * location, resets the newspaper flag, marks the system visited and sets the
 * news flags for the system's special event (SystemInfoEvent.c frmOpenEvent).
 * Statuses are shuffled and then quantities changed, in that order, as in
 * C; prices are determined by the caller.
 */
export function arrival(gameState: GameState): GameState {
  const s = deepCloneState(gameState);

  s.solarSystems = shuffleStatus(s.solarSystems);
  s.solarSystems = changeQuantities(s.solarSystems, s.difficulty);

  s.mercenaries[0] = { ...s.mercenaries[0], curSystem: s.warpSystem };

  s.solarSystems[s.warpSystem] = {
    ...s.solarSystems[s.warpSystem],
    qty: [...s.solarSystems[s.warpSystem].qty],
    visited: true,
  };

  s.alreadyPaidForNewspaper = false;
  s.newsEvents = addSystemSpecialNewsEvents(s);

  return s;
}

/** Result of the complete arrival sequence. */
export interface ProcessArrivalResult {
  state: GameState;
  messages: string[];
  /**
   * The reactor melted down on arrival. reactorStatus is already reset to 0;
   * the caller must run EscapeWithPod() if state.escapePod, otherwise the
   * ship is destroyed (game over).
   */
  reactorMeltdown: boolean;
}

/**
 * The complete end of Travel() in Traveler.c after the last click: arrival
 * bookkeeping, debt warning, reactor warnings and meltdown, tribbles
 * (including irradiation), engineer hull repair on arrival, automatic fuel
 * and repairs, the Og easter egg and the negative-cargo clamp.
 * Prices must still be determined by the caller afterwards.
 *
 * Use this instead of arrival() + handleTribbleGrowth().
 */
export function processArrival(
  gameState: GameState,
  engineerSkill: number,
): ProcessArrivalResult {
  const messages: string[] = [];
  let s = arrival(gameState);

  // Check for Large Debt
  if (s.debt >= 75000) {
    messages.push('Your debt is getting too large. Reduce it quickly or your ship will be put on a chain!');
  }

  // Reactor warnings
  if (s.reactorStatus === 2) {
    messages.push('The Reactor was unstable to begin with. Now, it seems that it\'s rapidly consuming fuel. It is not clear what will happen if it runs out -- but you have no reason to suspect it will be anything good.');
  } else if (s.reactorStatus === 16) {
    messages.push('The Ion Reactor is emitting a shrill whine, and it\'s shaking. The display indicates that it is suffering from fuel starvation.');
  } else if (s.reactorStatus === 18) {
    messages.push('The Ion Reactor is smoking and making loud noises. The display warns that the core is close to the melting temperature.');
  }

  if (s.reactorStatus === 20) {
    messages.push('Just as you approach the docking bay, the reactor explodes into a huge radioactive fireball!');
    s.reactorStatus = 0;
    return { state: s, messages, reactorMeltdown: true };
  }

  // Tribbles
  const trib = handleTribbleGrowth(s.ship, s.difficulty, s.reactorStatus, s.buyingPrice);
  s.ship = trib.ship;
  if (trib.buyingPrice) s.buyingPrice = trib.buyingPrice;
  messages.push(...trib.messages);
  s.tribbleMessage = false;

  // Engineer repairs on arrival
  const maxHull = getHullStrength(s.ship, s.scarabStatus);
  s.ship = { ...s.ship, hull: Math.min(maxHull, s.ship.hull + getRandom(engineerSkill)) };

  let tryAutoRepair = true;
  if (s.autoFuel) {
    const fuel = buyFuel(s.ship, 999, s.credits);
    s.ship = fuel.ship;
    s.credits = fuel.credits;
    if (getFuel(s.ship) < getFuelTanks(s.ship)) {
      if (s.autoRepair && s.ship.hull < maxHull) {
        messages.push('You don\'t have enough money to get a full tank or full hull repairs.');
        tryAutoRepair = false;
      } else {
        messages.push('You don\'t have enough money to get a full tank.');
      }
    }
  }

  if (s.autoRepair && tryAutoRepair) {
    const rep = buyRepairs(s.ship, 9999, s.credits, s.scarabStatus);
    s.ship = rep.ship;
    s.credits = rep.credits;
    if (s.ship.hull < maxHull) {
      messages.push('You don\'t have enough money to get your hull fully repaired.');
    }
  }

  // Easter egg: exactly one of every trade good at Og gives a lightning shield
  if (s.mercenaries[0].curSystem === OGSYSTEM) {
    let i = 0;
    while (i < MAXTRADEITEM) {
      if (s.ship.cargo[i] !== 1) break;
      ++i;
    }
    if (i >= MAXTRADEITEM) {
      messages.push('Congratulations! An eccentric Easter Bunny decides to exchange your trade goods for a special present!');
      const slot = getFirstEmptySlot(shipTypes[s.ship.type].shieldSlots, s.ship.shield);
      if (slot >= 0) {
        const shield = [...s.ship.shield];
        const shieldStrength = [...s.ship.shieldStrength];
        shield[slot] = ShieldType.LIGHTNING_SHIELD;
        shieldStrength[slot] = shields[ShieldType.LIGHTNING_SHIELD].power;
        s.ship = {
          ...s.ship,
          shield,
          shieldStrength,
          cargo: new Array(MAXTRADEITEM).fill(0),
        };
        s.buyingPrice = new Array(MAXTRADEITEM).fill(0);
      }
    }
  }

  // It seems a glitch may cause cargo bays to become negative
  if (s.ship.cargo.some((c) => c < 0)) {
    s.ship = { ...s.ship, cargo: s.ship.cargo.map((c) => (c < 0 ? 0 : c)) };
  }

  s = { ...s };
  return { state: s, messages, reactorMeltdown: false };
}


// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/** Deep clone game state to ensure immutability. */
function deepCloneState(state: GameState): GameState {
  return {
    ...state,
    buyPrice: [...state.buyPrice],
    sellPrice: [...state.sellPrice],
    shipPrice: [...state.shipPrice],
    buyingPrice: [...state.buyingPrice],
    newsEvents: [...state.newsEvents],
    highScores: state.highScores.map((hs) => ({ ...hs })),
    wormholes: [...state.wormholes],
    ship: {
      ...state.ship,
      cargo: [...state.ship.cargo],
      weapon: [...state.ship.weapon],
      shield: [...state.ship.shield],
      shieldStrength: [...state.ship.shieldStrength],
      gadget: [...state.ship.gadget],
      crew: [...state.ship.crew],
    },
    opponent: {
      ...state.opponent,
      cargo: [...state.opponent.cargo],
      weapon: [...state.opponent.weapon],
      shield: [...state.opponent.shield],
      shieldStrength: [...state.opponent.shieldStrength],
      gadget: [...state.opponent.gadget],
      crew: [...state.opponent.crew],
    },
    mercenaries: state.mercenaries.map((m) => ({ ...m })),
    solarSystems: state.solarSystems.map((ss) => ({
      ...ss,
      qty: [...ss.qty],
    })),
  };
}
