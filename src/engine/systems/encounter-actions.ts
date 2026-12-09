// =============================================================================
// Space Trader - TypeScript Port
// Encounter Actions (attack rounds, fleeing, inspection, bribery, surrender,
// arrest and escape pod)
// Faithfully ported from Encounter.c in the original Palm OS C source code
// (Space Trader 1.2.0 by Pieter Spronck)
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  GameState,
  Difficulty,
  EncounterType,
  ShipTypeId,
  TradeItemType,
  GadgetType,
  SpecialEventType,
  PoliticalSystemType,
  NewsEvent,
} from '../types';

import {
  shipTypes,
  MAXSHIPTYPE,
  MAXTRADEITEM,
  MAXGADGET,
  CRIMINALSCORE,
  DUBIOUSSCORE,
  VILLAINSCORE,
  PSYCHOPATHSCORE,
  CLEANSCORE,
  DANGEROUSREP,
  ELITEREP,
  ATTACKPOLICESCORE,
  ATTACKTRADERSCORE,
  KILLPOLICESCORE,
  KILLTRADERSCORE,
  KILLPIRATESCORE,
  CAUGHTWITHWILDSCORE,
  TRAFFICKING,
  FLEEFROMINSPECTION,
  GEMULONSYSTEM,
  DALEDSYSTEM,
  FABRICRIPINITIALPROBABILITY,
} from '../data';

import { getRandom } from '../utils';
import {
  createShip,
  totalWeapons,
  totalCargoBays,
  filledCargoBays,
} from '../utils/ship-helpers';
import { executeAttack, scoop, getBounty, enemyShipPrice } from './combat';
import { currentShipPrice, currentShipPriceWithoutCargo, payInterest } from './banking';
import { addNewsEvent, replaceNewsEvent } from './newspaper';
import { arrival } from './travel';
import {
  isPoliceEncounter,
  isPirateEncounter,
  isTraderEncounter,
  isMonsterEncounter,
  isDragonflyEncounter,
  isScarabEncounter,
  isFamousEncounter,
} from './encounters';

// =============================================================================
// Attack transition (what happens when the player presses Attack)
// =============================================================================

export interface AttackTransitionResult {
  encounterType: number;
  policeRecordScore: number;
  newsEvents: number[];
}

/**
 * Determines the new encounter type and police record effects of pressing the
 * Attack button, before any shots are fired.
 * Ported from the EncounterAttackButton handler in Encounter.c.
 */
export function attackTransition(
  encounterType: number,
  policeRecordScore: number,
  reputationScore: number,
  opponent: Ship,
  newsEvents: number[],
): AttackTransitionResult {
  let type = encounterType;
  let record = policeRecordScore;
  let events = newsEvents;

  if (isPoliceEncounter(type) || type === EncounterType.POST_MARIE_POLICE) {
    if (record > CRIMINALSCORE) {
      record = CRIMINALSCORE;
    }
    record += ATTACKPOLICESCORE;
    if (type === EncounterType.POLICE_IGNORE ||
        type === EncounterType.POLICE_INSPECTION ||
        type === EncounterType.POST_MARIE_POLICE) {
      type = EncounterType.POLICE_ATTACK;
    }
  } else if (isPirateEncounter(type)) {
    if (type === EncounterType.PIRATE_IGNORE) {
      type = EncounterType.PIRATE_ATTACK;
    }
  } else if (isTraderEncounter(type)) {
    if (type === EncounterType.TRADER_IGNORE ||
        type === EncounterType.TRADER_BUY ||
        type === EncounterType.TRADER_SELL) {
      if (record >= CLEANSCORE) {
        record = DUBIOUSSCORE;
      } else {
        record += ATTACKTRADERSCORE;
      }
    }
    if (type !== EncounterType.TRADER_FLEE) {
      if (totalWeapons(opponent) <= 0) {
        type = EncounterType.TRADER_FLEE;
      } else if (
        getRandom(ELITEREP) <=
        Math.floor((reputationScore * 10) / (1 + opponent.type))
      ) {
        type = EncounterType.TRADER_FLEE;
      } else {
        type = EncounterType.TRADER_ATTACK;
      }
    }
  } else if (isMonsterEncounter(type)) {
    if (type === EncounterType.SPACE_MONSTER_IGNORE) {
      type = EncounterType.SPACE_MONSTER_ATTACK;
    }
  } else if (isDragonflyEncounter(type)) {
    if (type === EncounterType.DRAGONFLY_IGNORE) {
      type = EncounterType.DRAGONFLY_ATTACK;
    }
  } else if (isScarabEncounter(type)) {
    if (type === EncounterType.SCARAB_IGNORE) {
      type = EncounterType.SCARAB_ATTACK;
    }
  } else if (isFamousEncounter(type)) {
    if (record > VILLAINSCORE) {
      record = VILLAINSCORE;
    }
    record += ATTACKTRADERSCORE;
    // News: the captain is reported attacked (bumped to "destroyed" on a kill).
    let attackedEvent = -1;
    if (type === EncounterType.CAPTAIN_HUIE) attackedEvent = 100;
    else if (type === EncounterType.CAPTAIN_CONRAD) attackedEvent = 101;
    else if (type === EncounterType.CAPTAIN_AHAB) attackedEvent = 102;
    if (attackedEvent >= 0) {
      events = addNewsEvent(events, attackedEvent);
    }
    type = EncounterType.FAMOUS_CAPTAIN_ATTACK;
  }

  return { encounterType: type, policeRecordScore: record, newsEvents: events };
}

// =============================================================================
// Flee transition (pressing Flee during a police encounter)
// =============================================================================

export interface FleeTransitionResult {
  encounterType: number;
  policeRecordScore: number;
}

/**
 * Applies the police-record consequences of fleeing from a police inspection
 * or the post-Marie Celeste customs police.
 * Ported from the EncounterFleeButton handler in Encounter.c.
 */
export function fleeTransition(
  encounterType: number,
  policeRecordScore: number,
  difficulty: number,
): FleeTransitionResult {
  let type = encounterType;
  let record = policeRecordScore;

  if (type === EncounterType.POLICE_INSPECTION) {
    type = EncounterType.POLICE_ATTACK;
    if (record > DUBIOUSSCORE) {
      record = DUBIOUSSCORE - (difficulty < Difficulty.NORMAL ? 0 : 1);
    } else {
      record += FLEEFROMINSPECTION;
    }
  } else if (type === EncounterType.POST_MARIE_POLICE) {
    type = EncounterType.POLICE_ATTACK;
    if (record >= CRIMINALSCORE) {
      record = CRIMINALSCORE;
    } else {
      record += ATTACKPOLICESCORE;
    }
  }

  return { encounterType: type, policeRecordScore: record };
}

// =============================================================================
// Execute a combat action round (attack or flee)
// =============================================================================

export interface ExecuteActionInput {
  encounterType: number;
  commanderFlees: boolean;
  playerShip: Ship;
  opponent: Ship;
  playerPilot: number;
  playerFighter: number;
  playerEngineer: number;
  oppPilot: number;
  oppFighter: number;
  oppEngineer: number;
  difficulty: number;
  reactorStatus: number;
  scarabStatus: number;
  policeRecordScore: number;
}

export interface ExecuteActionResult {
  /** Encounter type after the round (opponent may start fleeing/surrendering) */
  encounterType: number;
  playerShip: Ship;
  opponent: Ship;
  commanderGotHit: boolean;
  opponentGotHit: boolean;
  opponentDestroyed: boolean;
  playerDestroyed: boolean;
  bothDestroyed: boolean;
  playerEscaped: boolean;
  opponentEscaped: boolean;
  /** Bounty credits earned (non-mantis pirate kill) */
  bounty: number;
  policeKillsDelta: number;
  traderKillsDelta: number;
  pirateKillsDelta: number;
  policeRecordDelta: number;
  /** Famous captain kill: reputation is set to this value instead of a delta */
  reputationSet: number | null;
  reputationDelta: number;
  /** Space monster hull to persist when fleeing from it */
  monsterHull: number | null;
  monsterStatus: number | null;
  dragonflyStatus: number | null;
  scarabStatus: number | null;
  /** News event bump for famous captain kills (attacked -> destroyed) */
  newsAttackedEvent: number | null;
  /** Scooped cargo item index (-1 = none) */
  scoopItem: number;
  /** Whether the bounty should be announced (record was clean enough) */
  showBounty: boolean;
  /** Summary lines describing the round */
  message: string;
}

/**
 * Executes one round of combat after the player presses Attack or Flee.
 * Faithfully ported from ExecuteAction() in Encounter.c.
 */
export function executeAction(input: ExecuteActionInput): ExecuteActionResult {
  const {
    commanderFlees,
    difficulty,
    reactorStatus,
    scarabStatus,
    policeRecordScore,
  } = input;

  let type = input.encounterType;
  const prevType = type;
  let playerShip = input.playerShip;
  let opponent = input.opponent;

  const opponentHullBefore = opponent.hull;
  const shipHullBefore = playerShip.hull;

  let commanderGotHit = false;
  let opponentGotHit = false;

  // --- Fire shots: the opponent shoots first when it is attacking ---
  if (type === EncounterType.PIRATE_ATTACK ||
      type === EncounterType.POLICE_ATTACK ||
      type === EncounterType.TRADER_ATTACK ||
      type === EncounterType.SPACE_MONSTER_ATTACK ||
      type === EncounterType.DRAGONFLY_ATTACK ||
      type === EncounterType.POST_MARIE_POLICE ||
      type === EncounterType.SCARAB_ATTACK ||
      type === EncounterType.FAMOUS_CAPTAIN_ATTACK) {
    const r = executeAttack(
      opponent, playerShip,
      input.oppFighter, input.oppEngineer,
      input.playerPilot, input.playerEngineer,
      commanderFlees, true,
      difficulty, reactorStatus, scarabStatus,
    );
    commanderGotHit = r.hit;
    playerShip = r.defender;
  }

  // --- Player fires back (unless fleeing) ---
  if (!commanderFlees) {
    const opponentFleeing =
      type === EncounterType.POLICE_FLEE ||
      type === EncounterType.TRADER_FLEE ||
      type === EncounterType.PIRATE_FLEE;
    const r = executeAttack(
      playerShip, opponent,
      input.playerFighter, input.playerEngineer,
      input.oppPilot, input.oppEngineer,
      opponentFleeing, false,
      difficulty, reactorStatus, scarabStatus,
    );
    opponentGotHit = r.hit;
    opponent = r.defender;
  }

  const result: ExecuteActionResult = {
    encounterType: type,
    playerShip,
    opponent,
    commanderGotHit,
    opponentGotHit,
    opponentDestroyed: false,
    playerDestroyed: false,
    bothDestroyed: false,
    playerEscaped: false,
    opponentEscaped: false,
    bounty: 0,
    policeKillsDelta: 0,
    traderKillsDelta: 0,
    pirateKillsDelta: 0,
    policeRecordDelta: 0,
    reputationSet: null,
    reputationDelta: 0,
    monsterHull: null,
    monsterStatus: null,
    dragonflyStatus: null,
    scarabStatus: null,
    newsAttackedEvent: null,
    scoopItem: -1,
    showBounty: false,
    message: '',
  };

  // =========================================================================
  // Determine whether someone gets destroyed
  // =========================================================================
  if (playerShip.hull <= 0 && opponent.hull <= 0) {
    result.bothDestroyed = true;
    result.message = 'Both ships have been destroyed.';
    return result;
  }

  if (opponent.hull <= 0) {
    result.opponentDestroyed = true;

    if (isPoliceEncounter(type)) {
      result.policeKillsDelta = 1;
      result.policeRecordDelta += KILLPOLICESCORE;
    } else if (isFamousEncounter(type)) {
      // Caller sets rep to DANGEROUSREP if below it, otherwise adds 100.
      result.reputationSet = DANGEROUSREP;
      // Caller bumps the "attacked" news event to "destroyed" (+10).
      result.newsAttackedEvent = -2; // sentinel: find latest attacked event
    } else if (isPirateEncounter(type)) {
      if (opponent.type !== ShipTypeId.MANTIS) {
        result.bounty = getBounty(
          enemyShipPrice(opponent, input.oppPilot, input.oppEngineer, input.oppFighter),
        );
        result.policeRecordDelta += KILLPIRATESCORE;
        const s = scoop(difficulty);
        if (s.canScoop) result.scoopItem = s.itemIndex;
      }
      result.showBounty = policeRecordScore >= DUBIOUSSCORE;
      result.pirateKillsDelta = 1;
    } else if (isTraderEncounter(type)) {
      result.traderKillsDelta = 1;
      result.policeRecordDelta += KILLTRADERSCORE;
      const s = scoop(difficulty);
      if (s.canScoop) result.scoopItem = s.itemIndex;
    } else if (isMonsterEncounter(type)) {
      result.pirateKillsDelta = 1;
      result.policeRecordDelta += KILLPIRATESCORE;
      result.monsterStatus = 2;
    } else if (isDragonflyEncounter(type)) {
      result.pirateKillsDelta = 1;
      result.policeRecordDelta += KILLPIRATESCORE;
      result.dragonflyStatus = 5;
    } else if (isScarabEncounter(type)) {
      result.pirateKillsDelta = 1;
      result.policeRecordDelta += KILLPIRATESCORE;
      result.scarabStatus = 2;
    }

    result.reputationDelta += 1 + (opponent.type >> 1);
    result.message = 'The opponent is destroyed.';
    return result;
  }

  if (playerShip.hull <= 0) {
    result.playerDestroyed = true;
    result.message = 'Your ship has been destroyed.';
    return result;
  }

  // =========================================================================
  // Determine whether someone gets away
  // =========================================================================
  if (commanderFlees) {
    if (difficulty === Difficulty.BEGINNER) {
      result.playerEscaped = true;
    } else if (
      (getRandom(7) + Math.floor(input.playerPilot / 3)) * 2 >=
      getRandom(input.oppPilot) * (2 + difficulty)
    ) {
      result.playerEscaped = true;
    }
    if (result.playerEscaped) {
      if (isMonsterEncounter(type)) {
        result.monsterHull = opponent.hull;
      }
      result.message = commanderGotHit
        ? 'You escaped, but your ship sustained damage.'
        : 'You escaped.';
      result.encounterType = type;
      return result;
    }
  } else if (
    type === EncounterType.POLICE_FLEE ||
    type === EncounterType.TRADER_FLEE ||
    type === EncounterType.PIRATE_FLEE ||
    type === EncounterType.TRADER_SURRENDER ||
    type === EncounterType.PIRATE_SURRENDER
  ) {
    if (
      getRandom(input.playerPilot) * 4 <=
      getRandom(7 + Math.floor(input.oppPilot / 3)) * 2
    ) {
      result.opponentEscaped = true;
      result.message = 'Your opponent got away.';
      result.encounterType = type;
      return result;
    }
  }

  // =========================================================================
  // Determine whether the opponent's behavior changes
  // =========================================================================
  if (opponent.hull < opponentHullBefore) {
    if (isPoliceEncounter(type)) {
      if (opponent.hull < Math.floor(opponentHullBefore / 2)) {
        if (playerShip.hull < Math.floor(shipHullBefore / 2)) {
          if (getRandom(10) > 5) {
            type = EncounterType.POLICE_FLEE;
          }
        } else {
          type = EncounterType.POLICE_FLEE;
        }
      }
    } else if (type === EncounterType.POST_MARIE_POLICE) {
      type = EncounterType.POLICE_ATTACK;
    } else if (isPirateEncounter(type)) {
      if (opponent.hull < Math.floor((opponentHullBefore * 2) / 3)) {
        if (playerShip.hull < Math.floor((shipHullBefore * 2) / 3)) {
          if (getRandom(10) > 3) {
            type = EncounterType.PIRATE_FLEE;
          }
        } else {
          type = EncounterType.PIRATE_FLEE;
          // C: Opponent.Type < MAXSHIPTYPE, so the Mantis never surrenders.
          if (getRandom(10) > 8 && opponent.type < MAXSHIPTYPE) {
            type = EncounterType.PIRATE_SURRENDER;
          }
        }
      }
    } else if (isTraderEncounter(type)) {
      if (opponent.hull < Math.floor((opponentHullBefore * 2) / 3)) {
        type = getRandom(10) > 3
          ? EncounterType.TRADER_SURRENDER
          : EncounterType.TRADER_FLEE;
      } else if (opponent.hull < Math.floor((opponentHullBefore * 9) / 10)) {
        if (playerShip.hull < Math.floor((shipHullBefore * 2) / 3)) {
          // If you get damaged a lot, the trader tends to keep shooting
          if (getRandom(10) > 7) {
            type = EncounterType.TRADER_FLEE;
          }
        } else if (playerShip.hull < Math.floor((shipHullBefore * 9) / 10)) {
          if (getRandom(10) > 3) {
            type = EncounterType.TRADER_FLEE;
          }
        } else {
          type = EncounterType.TRADER_FLEE;
        }
      }
    }
  }

  result.encounterType = type;

  // =========================================================================
  // Compose the summary message (mirrors the text lines drawn in Encounter.c)
  // =========================================================================
  const lines: string[] = [];
  if (commanderGotHit) {
    lines.push('The opponent hits you.');
  } else if (
    prevType !== EncounterType.POLICE_FLEE &&
    prevType !== EncounterType.TRADER_FLEE &&
    prevType !== EncounterType.PIRATE_FLEE
  ) {
    lines.push('The opponent missed you.');
  }
  if (opponentGotHit) {
    lines.push('You hit the opponent.');
  } else if (!commanderFlees) {
    lines.push('You missed the opponent.');
  }
  if (prevType === EncounterType.POLICE_FLEE ||
      prevType === EncounterType.TRADER_FLEE ||
      prevType === EncounterType.PIRATE_FLEE) {
    lines.push("The opponent didn't get away.");
  }
  if (commanderFlees) {
    lines.push('The opponent is still following you.');
  }
  if (type !== prevType) {
    if (type === EncounterType.POLICE_FLEE ||
        type === EncounterType.TRADER_FLEE ||
        type === EncounterType.PIRATE_FLEE) {
      lines.push('Your opponent starts fleeing.');
    } else if (type === EncounterType.TRADER_SURRENDER ||
               type === EncounterType.PIRATE_SURRENDER) {
      lines.push('Your opponent hails that he surrenders to you.');
    }
  }
  result.message = lines.join(' ');

  return result;
}

// =============================================================================
// Submit to police inspection
// =============================================================================

export interface InspectionResult {
  ship: Ship;
  buyingPrice: number[];
  fine: number;
  confiscated: boolean;
  policeRecordDelta: number;
  messages: string[];
}

/**
 * Resolves submitting to a police inspection.
 * Ported from the EncounterSubmitButton handler in Encounter.c.
 * Wild/reactor arrest cases are handled by the caller (arrested()).
 */
export function submitToInspection(
  ship: Ship,
  buyingPrice: number[],
  currentWorth: number,
  difficulty: number,
): InspectionResult {
  const newShip: Ship = { ...ship, cargo: [...ship.cargo] };
  const newBuyingPrice = [...buyingPrice];
  const messages: string[] = [];
  let fine = 0;
  let policeRecordDelta = 0;
  const confiscated =
    newShip.cargo[TradeItemType.FIREARMS] > 0 ||
    newShip.cargo[TradeItemType.NARCOTICS] > 0;

  if (confiscated) {
    // Illegal goods are impounded and you are fined.
    newShip.cargo[TradeItemType.FIREARMS] = 0;
    newBuyingPrice[TradeItemType.FIREARMS] = 0;
    newShip.cargo[TradeItemType.NARCOTICS] = 0;
    newBuyingPrice[TradeItemType.NARCOTICS] = 0;

    // C computes CurrentWorth() after clearing the goods and their cost, so
    // the impounded cargo does not count toward the fine.
    const worthAfter = currentWorth -
      buyingPrice[TradeItemType.FIREARMS] - buyingPrice[TradeItemType.NARCOTICS];
    fine = Math.floor(
      worthAfter / ((Difficulty.IMPOSSIBLE + 2 - difficulty) * 10),
    );
    if (fine % 50 !== 0) {
      fine += 50 - (fine % 50);
    }
    fine = Math.max(100, Math.min(fine, 10000));

    messages.push(
      `The police discover illegal goods on board. The goods are impounded and you are fined ${fine.toLocaleString()} credits.`,
    );
    policeRecordDelta += TRAFFICKING;
  } else {
    // No illegal goods: the police increase your lawfulness record.
    messages.push('The police find no illegal goods on board.');
    policeRecordDelta -= TRAFFICKING;
  }

  return {
    ship: newShip,
    buyingPrice: newBuyingPrice,
    fine,
    confiscated,
    policeRecordDelta,
    messages,
  };
}

// =============================================================================
// Bribe calculation
// =============================================================================

/**
 * Calculates the bribe amount demanded by the police.
 * Ported from the EncounterBribeButton handler in Encounter.c.
 */
export function getBribeAmount(
  currentWorth: number,
  difficulty: number,
  bribeLevel: number,
  wildStatus: number,
  reactorStatus: number,
): number {
  let bribe = Math.floor(
    currentWorth /
      ((10 + 5 * (Difficulty.IMPOSSIBLE - difficulty)) * bribeLevel),
  );
  if (bribe % 100 !== 0) {
    bribe += 100 - (bribe % 100);
  }
  if (wildStatus === 1 || (reactorStatus > 0 && reactorStatus < 21)) {
    bribe *= difficulty <= Difficulty.NORMAL ? 2 : 3;
  }
  return Math.max(100, Math.min(bribe, 10000));
}

// =============================================================================
// Pirate raid (surrendering to pirates)
// =============================================================================

export interface PirateRaidResult {
  ship: Ship;
  buyingPrice: number[];
  /** Blackmail payment when no cargo was found (0 = cargo was taken) */
  blackmail: number;
  messages: string[];
}

/**
 * Resolves surrendering to pirates: they raid your cargo, or extort credits
 * when there is nothing to steal.
 * Ported from the EncounterSurrenderButton handler in Encounter.c.
 */
export function pirateRaid(
  ship: Ship,
  buyingPrice: number[],
  opponent: Ship,
  currentWorth: number,
): PirateRaidResult {
  const newShip: Ship = { ...ship, cargo: [...ship.cargo] };
  const newBuyingPrice = [...buyingPrice];
  const messages: string[] = [];
  let blackmail = 0;

  const totalCargo = newShip.cargo.reduce((a, b) => a + b, 0);

  if (totalCargo <= 0) {
    blackmail = Math.min(25000, Math.max(500, Math.floor(currentWorth / 20)));
    messages.push(
      `The pirates find no cargo on board your ship, but they extort ${blackmail.toLocaleString()} credits from you.`,
    );
  } else {
    messages.push('The pirates board your ship and steal your cargo.');

    let bays = shipTypes[opponent.type].cargoBays;
    for (let i = 0; i < MAXGADGET; i++) {
      if (opponent.gadget[i] === GadgetType.EXTRA_CARGO_BAYS) {
        bays += 5;
      }
    }
    for (let i = 0; i < MAXTRADEITEM; i++) {
      bays -= opponent.cargo[i];
    }

    if (bays >= totalCargo) {
      // Pirates steal everything.
      for (let i = 0; i < MAXTRADEITEM; i++) {
        newShip.cargo[i] = 0;
        newBuyingPrice[i] = 0;
      }
    } else {
      // Pirates steal a lot.
      while (bays > 0) {
        const i = getRandom(MAXTRADEITEM);
        if (newShip.cargo[i] > 0) {
          newBuyingPrice[i] = Math.floor(
            (newBuyingPrice[i] * (newShip.cargo[i] - 1)) / newShip.cargo[i],
          );
          newShip.cargo[i] -= 1;
          bays -= 1;
        }
      }
    }
  }

  return { ship: newShip, buyingPrice: newBuyingPrice, blackmail, messages };
}

// =============================================================================
// IncDays (Traveler.c) — local copy, since travel.ts does not export it
// =============================================================================

/**
 * Advances the calendar like IncDays() in Traveler.c: besides the day count,
 * the alien invasion, the reactor countdown and the Daled experiment all
 * advance by the same amount. Arrested() and EscapeWithPod() call IncDays(),
 * so time spent in prison or in the pod must move these quests along too.
 */
function incDays(state: GameState, amount: number): GameState {
  const s: GameState = { ...state, days: state.days + amount };

  if (s.invasionStatus > 0 && s.invasionStatus < 8) {
    s.invasionStatus += amount;
    if (s.invasionStatus >= 8) {
      s.solarSystems = s.solarSystems.map((sys, idx) =>
        idx === GEMULONSYSTEM
          ? {
              ...sys,
              special: SpecialEventType.GEMULON_INVADED,
              techLevel: 0,
              politics: PoliticalSystemType.ANARCHY,
            }
          : sys,
      );
    }
  }

  if (s.reactorStatus > 0 && s.reactorStatus < 21) {
    s.reactorStatus = Math.min(20, s.reactorStatus + amount);
  }

  if (s.experimentStatus > 0 && s.experimentStatus < 12) {
    s.experimentStatus += amount;
    if (s.experimentStatus > 11) {
      s.fabricRipProbability = FABRICRIPINITIALPROBABILITY;
      s.solarSystems = s.solarSystems.map((sys, idx) =>
        idx === DALEDSYSTEM
          ? { ...sys, special: SpecialEventType.EXPERIMENT_NOT_STOPPED }
          : sys,
      );
      s.experimentStatus = 12;
      s.newsEvents = addNewsEvent(s.newsEvents, NewsEvent.EXPERIMENT_PERFORMED);
    }
  } else if (s.experimentStatus === 12 && s.fabricRipProbability > 0) {
    s.fabricRipProbability -= amount;
  }

  return s;
}

// =============================================================================
// Arrested
// =============================================================================

export interface ArrestedResult {
  gameState: GameState;
  messages: string[];
}

/**
 * Resolves being arrested by the police.
 * Faithfully ported from Arrested() in Encounter.c.
 */
export function arrested(
  gameState: GameState,
  currentWorth: number,
): ArrestedResult {
  let s: GameState = { ...gameState };
  const messages: string[] = [];

  // C long arithmetic truncates toward zero (matters for negative worth).
  let fine =
    (1 +
      Math.trunc(
        Math.trunc((currentWorth * Math.min(80, -s.policeRecordScore)) / 100) / 500,
      )) *
    500;
  if (s.wildStatus === 1) {
    fine = Math.trunc(fine * 1.05);
  }
  const imprisonment = Math.max(30, -s.policeRecordScore);

  messages.push('You are arrested!');
  messages.push(
    `You are convicted to ${imprisonment} days in prison and a fine of ${fine.toLocaleString()} credits.`,
  );

  const ship: Ship = { ...s.ship, cargo: [...s.ship.cargo], crew: [...s.ship.crew] };
  let buyingPrice = [...s.buyingPrice];

  if (ship.cargo[TradeItemType.NARCOTICS] > 0 ||
      ship.cargo[TradeItemType.FIREARMS] > 0) {
    messages.push('Your illegal goods are impounded.');
    ship.cargo[TradeItemType.NARCOTICS] = 0;
    ship.cargo[TradeItemType.FIREARMS] = 0;
    buyingPrice[TradeItemType.NARCOTICS] = 0;
    buyingPrice[TradeItemType.FIREARMS] = 0;
  }

  let insurance = s.insurance;
  let noClaim = s.noClaim;
  if (insurance) {
    messages.push('You lose your insurance.');
    insurance = false;
    noClaim = 0;
  }

  if (ship.crew[1] >= 0) {
    messages.push('Your mercenaries leave you.');
    for (let i = 1; i < ship.crew.length; i++) {
      ship.crew[i] = -1;
    }
  }

  let japoriDiseaseStatus = s.japoriDiseaseStatus;
  if (japoriDiseaseStatus === 1) {
    messages.push('The antidote is removed from your ship.');
    japoriDiseaseStatus = 2;
  }

  let jarekStatus = s.jarekStatus;
  if (jarekStatus === 1) {
    messages.push('Ambassador Jarek is taken home.');
    jarekStatus = 0;
  }

  let wildStatus = s.wildStatus;
  let newsEvents = [...s.newsEvents];
  if (wildStatus === 1) {
    messages.push('Jonathan Wild is arrested.');
    newsEvents = addNewsEvent(newsEvents, 90); // WILDARRESTED
    wildStatus = 0;
  }

  let reactorStatus = s.reactorStatus;
  if (reactorStatus > 0 && reactorStatus < 21) {
    messages.push('The police confiscate the Ion Reactor.');
    reactorStatus = 0;
  }

  s = {
    ...s,
    ship,
    buyingPrice,
    insurance,
    noClaim,
    japoriDiseaseStatus,
    jarekStatus,
    wildStatus,
    reactorStatus,
    newsEvents,
  };

  // Arrival at the destination system, then serve the sentence.
  s = arrival(s);
  s = incDays(s, imprisonment);

  let credits = s.credits;
  let debt = s.debt;
  let escapePod = s.escapePod;
  let newShip = s.ship;

  if (credits >= fine) {
    credits -= fine;
  } else {
    // Your ship is sold to pay the fine; you get a Flea instead.
    credits += currentShipPrice(s.ship, buyingPrice, s.scarabStatus, true);
    if (credits >= fine) {
      credits -= fine;
    } else {
      credits = 0;
    }
    messages.push('Your ship is sold to pay the fine.');

    if (newShip.tribbles > 0) {
      messages.push('Your tribbles are sold along with the ship.');
      newShip = { ...newShip, tribbles: 0 };
    }

    messages.push('You receive a Flea.');
    newShip = createShip(ShipTypeId.FLEA);
    newShip.crew[0] = 0; // commander
    // CreateShip() also zeroes BuyingPrice[]: the cargo went with the ship.
    buyingPrice = new Array(MAXTRADEITEM).fill(0);
    escapePod = false;
    insurance = false;
    noClaim = 0;
  }

  // Police record becomes dubious.
  s = { ...s, policeRecordScore: DUBIOUSSCORE };

  // Pay off as much debt as possible.
  if (debt > 0) {
    if (credits >= debt) {
      credits -= debt;
      debt = 0;
    } else {
      debt -= credits;
      credits = 0;
    }
  }

  // Interest accrues during imprisonment.
  for (let i = 0; i < imprisonment; i++) {
    const r = payInterest(credits, debt);
    credits = r.credits;
    debt = r.debt;
  }

  s = {
    ...s,
    ship: newShip,
    buyingPrice,
    credits,
    debt,
    insurance,
    noClaim,
    escapePod,
  };

  return { gameState: s, messages };
}

// =============================================================================
// Escape with escape pod
// =============================================================================

export interface EscapePodResult {
  gameState: GameState;
  messages: string[];
}

/**
 * Resolves escaping a destroyed ship with an escape pod.
 * Faithfully ported from EscapeWithPod() in Encounter.c.
 */
export function escapeWithPod(gameState: GameState): EscapePodResult {
  let s: GameState = { ...gameState };
  const messages: string[] = [];

  messages.push('You activate your escape pod and are rescued.');

  let scarabStatus = s.scarabStatus;
  if (scarabStatus === 3) {
    scarabStatus = 0;
  }

  s = { ...s, scarabStatus };
  s = arrival(s);

  let reactorStatus = s.reactorStatus;
  if (reactorStatus > 0 && reactorStatus < 21) {
    messages.push('The Ion Reactor is destroyed.');
    reactorStatus = 0;
  }

  let japoriDiseaseStatus = s.japoriDiseaseStatus;
  if (japoriDiseaseStatus === 1) {
    messages.push('The antidote is destroyed.');
    japoriDiseaseStatus = 0;
  }

  let artifactOnBoard = s.artifactOnBoard;
  if (artifactOnBoard) {
    messages.push('The alien artifact is lost.');
    artifactOnBoard = false;
  }

  let jarekStatus = s.jarekStatus;
  if (jarekStatus === 1) {
    messages.push('Ambassador Jarek is taken home.');
    jarekStatus = 0;
  }

  let wildStatus = s.wildStatus;
  let policeRecordScore = s.policeRecordScore;
  let newsEvents = [...s.newsEvents];
  if (wildStatus === 1) {
    messages.push('Jonathan Wild is arrested.');
    policeRecordScore += CAUGHTWITHWILDSCORE;
    newsEvents = addNewsEvent(newsEvents, 90); // WILDARRESTED
    wildStatus = 0;
  }

  if (s.ship.tribbles > 0) {
    messages.push('Your tribbles do not survive.');
  }

  let credits = s.credits;
  let debt = s.debt;
  if (s.insurance) {
    messages.push('Your insurance pays for the lost ship.');
    credits += currentShipPriceWithoutCargo(s.ship, scarabStatus, true);
  }

  messages.push('A new Flea is built for you.');

  // The flea costs 500 credits.
  if (credits > 500) {
    credits -= 500;
  } else {
    debt += 500 - credits;
    credits = 0;
  }

  const ship = createShip(ShipTypeId.FLEA);
  ship.crew[0] = 0; // commander

  s = {
    ...s,
    ship,
    // CreateFlea() -> CreateShip() zeroes BuyingPrice[] (cargo is lost).
    buyingPrice: new Array(MAXTRADEITEM).fill(0),
    credits,
    debt,
    reactorStatus,
    japoriDiseaseStatus,
    artifactOnBoard,
    jarekStatus,
    wildStatus,
    policeRecordScore,
    newsEvents,
    escapePod: false, // the pod was used
    insurance: false,
    noClaim: 0,
  };
  s = incDays(s, 3);

  return { gameState: s, messages };
}

// =============================================================================
// Scoop a floating cargo canister after a kill
// =============================================================================

/**
 * Applies scooping of a cargo canister: one unit of the item is added if
 * there is a free cargo bay. Returns the updated ship and whether it worked.
 */
export function applyScoop(
  ship: Ship,
  itemIndex: number,
  japoriDiseaseStatus: number,
  reactorStatus: number,
): Ship {
  if (itemIndex < 0) return ship;
  const bays = totalCargoBays(ship, japoriDiseaseStatus, reactorStatus);
  const filled = filledCargoBays(ship);
  if (filled >= bays) return ship;
  const newShip: Ship = { ...ship, cargo: [...ship.cargo] };
  newShip.cargo[itemIndex] += 1;
  return newShip;
}

// =============================================================================
// Bump famous-captain news event from "attacked" to "destroyed"
// =============================================================================

/**
 * Finds the latest captain-attacked news event (100-102) and replaces it
 * with the corresponding destroyed event (+10).
 * Ported from replaceNewsEvent(latestNewsEvent(), latestNewsEvent() + 10).
 */
export function bumpCaptainNewsToDestroyed(events: number[]): number[] {
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i] >= 100 && events[i] <= 102) {
      return replaceNewsEvent(events, events[i], events[i] + 10);
    }
  }
  return events;
}
