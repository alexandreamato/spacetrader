// =============================================================================
// Space Trader - TypeScript Port
// Travel System
// Ported from Traveler.c in the original Palm OS C source code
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
} from '../utils/ship-helpers';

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

    if (newSystem.countDown > startCountdown(difficulty)) {
      newSystem.countDown = startCountdown(difficulty);
    }

    if (newSystem.countDown <= 0) {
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
      system.qty[i] = Math.floor((system.qty[i] * (5 - difficulty)) / (6 - difficulty)) + 1;
    }

    if (tradeItems[i].cheapResource >= 0) {
      if (system.specialResources === tradeItems[i].cheapResource) {
        system.qty[i] = Math.floor((system.qty[i] * 4) / 3);
      }
    }

    if (tradeItems[i].expensiveResource >= 0) {
      if (system.specialResources === tradeItems[i].expensiveResource) {
        system.qty[i] = Math.floor((system.qty[i] * 3) / 4);
      }
    }

    if (tradeItems[i].doublePriceStatus >= 0) {
      if (system.status === tradeItems[i].doublePriceStatus) {
        system.qty[i] = Math.floor(system.qty[i] / 5);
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
 * Ported from the tribble handling in Traveler.c (lines 2267-2321).
 *
 * @param ship        Player's ship
 * @param difficulty  Current game difficulty
 * @returns           Updated ship and messages
 */
export function handleTribbleGrowth(
  ship: Ship,
  difficulty: number,
): { ship: Ship; messages: string[] } {
  const messages: string[] = [];

  if (ship.tribbles <= 0) {
    return { ship, messages };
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

  const previousTribbles = s.tribbles;
  let foodOnBoard = false;

  if (s.tribbles > 0 && s.cargo[TradeItemType.NARCOTICS] > 0) {
    s.tribbles = 1 + getRandom(3);
    const j = 1 + getRandom(3);
    const narcRemoved = Math.min(j, s.cargo[TradeItemType.NARCOTICS]);
    s.cargo[TradeItemType.NARCOTICS] -= narcRemoved;
    s.cargo[TradeItemType.FURS] += narcRemoved;
    messages.push('The tribbles ate your narcotics and died!');
  } else if (s.tribbles > 0 && s.cargo[TradeItemType.FOOD] > 0) {
    s.tribbles += 100 + getRandom(s.cargo[TradeItemType.FOOD] * 100);
    const remaining = getRandom(s.cargo[TradeItemType.FOOD]);
    s.cargo[TradeItemType.FOOD] = remaining;
    messages.push('The tribbles ate some of your food and multiplied!');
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

  return { ship: s, messages };
}

// -----------------------------------------------------------------------------
// Increment Days (internal)
// -----------------------------------------------------------------------------

/**
 * Ported from IncDays in Traveler.c.
 */
function incDays(state: GameState, amount: number): GameState {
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
      s.experimentStatus = 12;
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
// Mercenary Wages (internal)
// Ported from MercenaryMoney in Traveler.c.
// -----------------------------------------------------------------------------

function getMercenaryWages(
  ship: Ship,
  mercenaries: CrewMember[],
  wildStatus: number,
): number {
  let toPay = 0;
  for (let i = 1; i < 3; i++) {
    const crewIdx = ship.crew[i];
    if (crewIdx >= 0) {
      if (crewIdx >= mercenaries.length) continue;
      if (wildStatus === 2) continue;
      const merc = mercenaries[crewIdx];
      toPay += (merc.pilot + merc.fighter + merc.trader + merc.engineer) * 3;
    }
  }
  return toPay;
}

// -----------------------------------------------------------------------------
// Insurance Cost (internal)
// Ported from InsuranceMoney in Traveler.c.
// -----------------------------------------------------------------------------

function getInsuranceCost(
  insurance: boolean,
  shipPriceNoInsurance: number,
  noClaim: number,
): number {
  if (!insurance) return 0;
  return Math.max(
    1,
    Math.floor(
      Math.floor((shipPriceNoInsurance * 5) / 2000) *
      (100 - Math.min(noClaim, 90)) / 100,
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
}

/**
 * Execute the warp: consume fuel, increment days, handle countdown timers,
 * pay interest on debt, advance insurance no-claim, change quantities in
 * systems, handle reactor decay, restore shields, drift police record score.
 *
 * Ported from DoWarp in Traveler.c.
 *
 * @param gameState  Current full game state
 * @returns          Updated game state with messages
 */
export function doWarp(gameState: GameState): DoWarpResult {
  const messages: string[] = [];
  let s = deepCloneState(gameState);

  const curSystem = s.mercenaries[0].curSystem;
  const warpSystem = s.warpSystem;

  // --- Precondition: Wild requires beam laser or better ---
  if (s.wildStatus === 1) {
    if (!hasWeapon(s.ship, WeaponType.BEAM_LASER, false)) {
      return {
        state: gameState,
        messages: [],
        error: 'Jonathan Wild won\'t go with you if you don\'t have at least a beam laser.',
      };
    }
  }

  // --- Precondition: Debt too large ---
  if (s.debt > DEBTTOOLARGE) {
    return {
      state: gameState,
      messages: [],
      error: 'Your debt is too large. You cannot leave this system.',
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
  const insuranceCost = getInsuranceCost(s.insurance, getApproxShipPrice(s), s.noClaim);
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

  // --- Deduct costs ---
  s.credits -= wormholeTax;
  s.credits -= mercWages;
  s.credits -= insuranceCost;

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
  const viaWormhole = wormholeExists(curSystem, warpSystem, s.wormholes);

  if (viaWormhole) {
    s.arrivedViaWormhole = true;
  } else {
    const distance = getWarpDistance(curSystem, warpSystem, s.solarSystems);
    s.ship.fuel -= Math.min(distance, getFuel(s.ship));
    s.arrivedViaWormhole = false;
  }

  // --- Reset news events ---
  s.newsEvents = [];

  // --- Pay interest and increment days ---
  const interestResult = payInterest(s.credits, s.debt);
  s.credits = interestResult.credits;
  s.debt = interestResult.debt;

  s = incDays(s, 1);

  if (s.insurance) {
    s.noClaim++;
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

  // --- Change quantities and shuffle statuses ---
  s.solarSystems = changeQuantities(s.solarSystems, s.difficulty);
  s.solarSystems = shuffleStatus(s.solarSystems);

  return { state: s, messages };
}

// -----------------------------------------------------------------------------
// Arrival
// Ported from Arrival in Traveler.c.
// -----------------------------------------------------------------------------

/**
 * Handles arrival at the destination system.
 * Updates commander location, marks system visited.
 */
export function arrival(gameState: GameState): GameState {
  const s = deepCloneState(gameState);

  s.mercenaries[0] = { ...s.mercenaries[0], curSystem: s.warpSystem };

  s.solarSystems[s.warpSystem] = {
    ...s.solarSystems[s.warpSystem],
    qty: [...s.solarSystems[s.warpSystem].qty],
    visited: true,
  };

  s.alreadyPaidForNewspaper = false;

  return s;
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/** Approximate ship price for insurance calculation. */
function getApproxShipPrice(state: GameState): number {
  const st = shipTypes[state.ship.type];
  let price = Math.floor((st.price * 3) / 4);
  price -= (st.hullStrength - state.ship.hull) * st.repairCosts;
  price -= (st.fuelTanks - state.ship.fuel) * st.costOfFuel;
  return Math.max(0, price);
}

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
