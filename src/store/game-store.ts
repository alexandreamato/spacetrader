// =============================================================================
// Space Trader - Zustand Game Store
// A single store that wraps the pure game engine and provides state + actions
// for the React Native UI layer.
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  GameState,
  HighScore,
  Ship,
} from '../engine/types';

import {
  CargoSellOperation,
  Difficulty,
  EncounterType,
  EndGameStatus,
  SpecialEventType,
  TradeItemType,
  WeaponType,
  ShieldType,
  ShipTypeId,
} from '../engine/types';

// Engine systems
import { startNewGame } from '../engine/systems/galaxy-generator';
import {
  buyCargo,
  sellCargo,
  determinePrices,
  recalculateBuyPrices,
  plunderCargo,
  getRandomTradeableItem,
  toSpend as calcToSpend,
} from '../engine/systems/trading';
import { isCloaked } from '../engine/systems/combat';
import {
  doWarp,
  processArrival,
  travelClickRepairs,
  canWarp,
  getMercenaryWages,
  getInsuranceCost,
} from '../engine/systems/travel';
import {
  determineEncounter,
  getEncounterActions,
  getEncounterText,
  getOpponentLabel,
  isPoliceEncounter,
  generatePostMariePoliceEncounter,
  getOpponentSkills,
} from '../engine/systems/encounters';
import {
  attackTransition,
  fleeTransition,
  executeAction,
  submitToInspection,
  getBribeAmount,
  pirateRaid,
  arrested,
  escapeWithPod,
  applyScoop,
  bumpCaptainNewsToDestroyed,
} from '../engine/systems/encounter-actions';
import type { ExecuteActionResult } from '../engine/systems/encounter-actions';
import {
  getLoan,
  payBack,
  maxLoanFromWorth,
} from '../engine/systems/banking';
import {
  buyShip,
  buyEquipment,
  sellEquipment,
  buyFuel,
  buyRepairs,
  buyEscapePod,
  getShipTradeInValue,
  getEquipmentPrice,
} from '../engine/systems/shipyard';
import type { EquipmentCategory } from '../engine/systems/shipyard';
import {
  handleSpecialEvent,
  getActiveQuests,
  canDoEvent,
  getEventPrice,
} from '../engine/systems/quests';
import type { QuestInfo } from '../engine/systems/quests';
import { currentWorth as calcCurrentWorth, getScore } from '../engine/systems/scoring';
import {
  traderSkill,
  pilotSkill,
  fighterSkill,
  engineerSkill,
  increaseRandomSkill,
  decreaseRandomSkill,
} from '../engine/systems/skills';
import { generateNewspaper } from '../engine/systems/newspaper';
import type { NewspaperContent } from '../engine/systems/newspaper';

// Data tables
import {
  solarSystemNames,
  DUBIOUSSCORE,
  MAXSKILL,
  MAXSHIELD,
  MAXWEAPON,
  tradeItems,
  shipTypes,
  politics,
  DANGEROUSREP,
  PSYCHOPATHSCORE,
  PLUNDERTRADERSCORE,
  PLUNDERPIRATESCORE,
  MAXHIGHSCORE,
  MAXCREW,
  specialEvents,
} from '../engine/data';
import { getRandom, withSeededRandom } from '../engine/utils';
import {
  totalCargoBays,
  filledCargoBays,
  getHullStrength,
  totalWeapons,
} from '../engine/utils/ship-helpers';

// =============================================================================
// Store Types
// =============================================================================

/** Transient encounter state tracked outside of GameState. */
export interface EncounterState {
  type: number;
  opponent: Ship;
  actions: string[];
  encounterText: string;
  actionText: string;
  opponentLabel: string;
  /** The plunder penalty was already applied (survives a restart mid-plunder). */
  plunderPenaltyPaid?: boolean;
}

/** Result of an encounter action that may end the encounter or the trip. */
export interface EncounterOutcome {
  messages: string[];
  /** The encounter ended; travel should resume. */
  encounterOver: boolean;
  /** The player was destroyed without an escape pod (game over). */
  playerDestroyed: boolean;
  /** The trip ended at the destination (arrested or escape pod). */
  wentToMain: boolean;
}

/** What happened when the ship reached the end of its trip. */
export type ArrivalOutcome =
  /** Docked normally at the destination. */
  | 'arrived'
  /** One last encounter before docking (post-Marie Celeste customs police). */
  | 'encounter'
  /** The reactor melted down and the escape pod saved the commander. */
  | 'pod'
  /** The reactor melted down without an escape pod: game over. */
  | 'destroyed';

/** Summary of a finished game, kept in memory for the end-game screen. */
export interface EndGameSummary {
  status: number;
  score: number;
  name: string;
  days: number;
  worth: number;
  difficulty: number;
  policeKills: number;
  traderKills: number;
  pirateKills: number;
  /** Position in the high score table (0-based), or -1 if it didn't qualify. */
  highScoreRank: number;
}

/** Result of interacting with the current system's special event. */
export interface SpecialEventOutcome {
  /** Messages to show the player afterwards (may be empty). */
  messages: string[];
  /** The event was carried out (and removed from the system). */
  done: boolean;
  /** If set, the game ends with this status (retiring to the moon). */
  endGame?: number;
}

/** Unique equipment the player chose to move to a newly bought ship. */
export interface BuyShipTransfers {
  lightningShield?: boolean;
  fuelCompactor?: boolean;
  morganLaser?: boolean;
}

export interface GameStore {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** Full game state, or null when no active game. */
  gameState: GameState | null;

  /** Whether the persisted state has been loaded from storage. */
  isLoaded: boolean;

  /** Current encounter details during warp travel. */
  encounterState: EncounterState | null;

  /** Remaining travel clicks during warp (counts down from 21 to 0). */
  travelClicks: number;

  /** True from the moment the ship leaves until it docks at the destination. */
  inTransit: boolean;

  /** High score table, kept across games (top MAXHIGHSCORE entries). */
  highScores: HighScore[];

  /** Summary of the game that just ended (not persisted). */
  lastEndGame: EndGameSummary | null;

  /** Messages to display to the user (from warp, encounters, quests, etc.). */
  messages: string[];

  // ---------------------------------------------------------------------------
  // Game lifecycle actions
  // ---------------------------------------------------------------------------

  /** Start a new game with the given commander parameters. */
  newGame: (
    name: string,
    difficulty: number,
    pilot: number,
    fighter: number,
    trader: number,
    engineer: number,
  ) => void;

  /** Abandon the current game (the persisted copy is cleared too). */
  clearGame: () => void;

  /**
   * End the current game (killed, retired or moon): records the high score,
   * stores the summary in lastEndGame and clears the saved game.
   */
  endGame: (status: number) => EndGameSummary | null;

  // ---------------------------------------------------------------------------
  // Trading actions
  // ---------------------------------------------------------------------------

  /** Buy trade goods at the current system. */
  buyCargo: (itemIndex: number, quantity: number) => void;

  /** Sell, dump, or jettison trade goods. */
  sellCargo: (itemIndex: number, quantity: number, operation: CargoSellOperation) => void;

  /** Recalculate buy/sell prices at the commander's current system. */
  determinePrices: () => void;

  // ---------------------------------------------------------------------------
  // Travel actions
  // ---------------------------------------------------------------------------

  /** Set the target system for warping. */
  setWarpTarget: (systemIndex: number) => void;

  /**
   * Start a warp to the target system. 'wildWontGo' means Jonathan Wild
   * refuses to come without a beam laser: ask, then retry with leaveWild.
   * On 'error' the reason is the last entry of `messages`.
   */
  doWarp: (options?: { viaSingularity?: boolean; leaveWild?: boolean }) => 'ok' | 'error' | 'wildWontGo';

  /** Process one travel click (check for encounters). Returns true if encounter. */
  processClick: () => boolean;

  /**
   * Finish the trip: may trigger the post-Marie police encounter, then docks
   * at the destination (prices, tribbles, auto-fuel/repair, reactor).
   */
  handleArrival: () => ArrivalOutcome;

  // ---------------------------------------------------------------------------
  // Encounter actions
  // ---------------------------------------------------------------------------

  /** Set the current encounter state. */
  setEncounter: (type: number, opponent: Ship) => void;

  /** Player attacks during an encounter (full combat round with retaliation). */
  encounterAttack: () => EncounterOutcome;

  /** Player flees during an encounter (opponent gets a shot, then flee roll). */
  encounterFlee: () => EncounterOutcome;

  /** Player submits to a police inspection. */
  encounterSubmit: () => EncounterOutcome;

  /** Computes the bribe demanded by the police, or an error message. */
  encounterBribeOffer: () => { amount: number; error: string | null };

  /** Pays the bribe; returns a result message. */
  encounterBribePay: (amount: number) => string;

  /** Player surrenders during an encounter. */
  encounterSurrender: () => EncounterOutcome;

  /** Player ignores during an encounter. */
  encounterIgnore: () => void;

  /** Applies the police-record penalty of plundering (call once per encounter). */
  encounterPlunderStart: () => void;

  /** Plunder cargo from the opponent (surrendered ship or Marie Celeste). */
  encounterPlunder: (itemIndex: number, amount: number) => void;

  /** Drink from a floating bottle. Returns a message describing the effect. */
  encounterDrink: () => string;

  /** Meet with a famous captain. Returns a message describing the result. */
  encounterMeet: () => string;

  /** Yield illegal goods to the customs police. Returns the outcome. */
  encounterYield: () => EncounterOutcome;

  /** Generate the offer for a trade-in-orbit encounter, or null if none. */
  encounterTradeOffer: () => { itemIndex: number; price: number } | null;

  /** Execute an orbit trade. Returns a message describing the deal. */
  encounterTradeExecute: (itemIndex: number, quantity: number, price: number) => string;

  /** Clear the current encounter. */
  clearEncounter: () => void;

  // ---------------------------------------------------------------------------
  // Shipyard actions
  // ---------------------------------------------------------------------------

  /** Buy a new ship, trading in the current one. */
  buyShip: (shipType: number, transfers?: BuyShipTransfers) => boolean;

  /** Buy a piece of equipment. */
  buyEquipment: (category: EquipmentCategory, type: number) => boolean;

  /** Sell a piece of equipment. */
  sellEquipment: (category: EquipmentCategory, slotIndex: number) => boolean;

  /** Buy fuel (amount in credits). */
  buyFuel: (amount: number) => void;

  /** Buy hull repairs (amount in credits). */
  buyRepairs: (amount: number) => void;

  /** Buy an escape pod. */
  buyEscapePod: () => boolean;

  // ---------------------------------------------------------------------------
  // Banking actions
  // ---------------------------------------------------------------------------

  /** Take out a loan from the bank. */
  getLoan: (amount: number) => void;

  /** Pay back part or all of a loan. */
  payBack: (amount: number) => void;

  /** Buy (requires an escape pod) or stop ship insurance. */
  setInsurance: (on: boolean) => boolean;

  // ---------------------------------------------------------------------------
  // Quest actions
  // ---------------------------------------------------------------------------

  /** Whether the current system has a special event the player can do now. */
  getAvailableSpecialEvent: () => number;

  /** Carry out the current system's special event (after the player agreed). */
  doSpecialEvent: () => SpecialEventOutcome;

  /** Get a list of active quests. */
  getActiveQuests: () => QuestInfo[];

  // ---------------------------------------------------------------------------
  // Newspaper
  // ---------------------------------------------------------------------------

  /** Generate newspaper content for the current system. */
  getNewspaper: () => NewspaperContent | null;

  /** Pay for the newspaper (once per visit). Returns false if unaffordable. */
  payForNewspaper: () => boolean;

  // ---------------------------------------------------------------------------
  // Personnel
  // ---------------------------------------------------------------------------

  /** Hire a mercenary into the first free crew slot. */
  hireMercenary: (mercIndex: number) => boolean;

  /** Fire the crew member in the given slot (slot 0 is the commander). */
  fireMercenary: (crewSlot: number) => void;

  // ---------------------------------------------------------------------------
  // Settings toggles
  // ---------------------------------------------------------------------------

  toggleAutoFuel: () => void;
  toggleAutoRepair: () => void;
  toggleReserveMoney: () => void;
  togglePriceDifferences: () => void;
  toggleAlwaysInfo: () => void;
  toggleAlwaysIgnorePolice: () => void;
  toggleAlwaysIgnoreTraders: () => void;
  toggleAlwaysIgnorePirates: () => void;
  toggleAlwaysIgnoreTradeInOrbit: () => void;
  toggleTextualEncounters: () => void;
  toggleContinuous: () => void;
  toggleAttackFleeing: () => void;
  toggleAutoAttack: () => void;
  toggleAutoFlee: () => void;

  /** Set the number of cargo bays to leave empty. */
  setLeaveEmpty: (value: number) => void;

  // ---------------------------------------------------------------------------
  // Utility
  // ---------------------------------------------------------------------------

  /** Clear transient messages. */
  clearMessages: () => void;

  /** Push a message to the messages array. */
  addMessage: (msg: string) => void;

  /** Compute the commander's current net worth. */
  getCurrentWorth: () => number;

  /** Credits available to spend (ToSpend: respects the reserve-money option). */
  getSpendable: () => number;
}

// =============================================================================
// Helper: get the commander's current system index
// =============================================================================

function getCommanderSystem(gs: GameState): number {
  return gs.mercenaries[0].curSystem;
}

// =============================================================================
// Helper: compute effective skills
// =============================================================================

function getTraderSkill(gs: GameState): number {
  return traderSkill(gs.ship, gs.mercenaries, gs.jarekStatus, gs.difficulty);
}

function getPilotSkill(gs: GameState): number {
  return pilotSkill(gs.ship, gs.mercenaries, gs.difficulty);
}

function getFighterSkill(gs: GameState): number {
  return fighterSkill(gs.ship, gs.mercenaries, gs.difficulty);
}

function getEngineerSkill(gs: GameState): number {
  return engineerSkill(gs.ship, gs.mercenaries, gs.difficulty);
}

function worthOf(gs: GameState): number {
  return calcCurrentWorth(
    gs.credits,
    gs.debt,
    gs.ship,
    gs.moonBought,
    gs.buyingPrice,
    gs.scarabStatus,
  );
}

/** Recompute buy/sell prices at the commander's current system. */
function withLocalPrices(gs: GameState): GameState {
  const curSystem = getCommanderSystem(gs);
  const { sellPrice } = determinePrices(curSystem, gs.solarSystems, gs.policeRecordScore);
  const buyPrice = recalculateBuyPrices(
    curSystem,
    gs.solarSystems,
    sellPrice,
    gs.ship,
    gs.mercenaries,
    gs.jarekStatus,
    gs.policeRecordScore,
    gs.difficulty,
  );
  return { ...gs, sellPrice, buyPrice };
}

/** Recompute only the buy prices (after a trader-skill or record change). */
function withBuyPrices(gs: GameState): GameState {
  const curSystem = getCommanderSystem(gs);
  const buyPrice = recalculateBuyPrices(
    curSystem,
    gs.solarSystems,
    gs.sellPrice,
    gs.ship,
    gs.mercenaries,
    gs.jarekStatus,
    gs.policeRecordScore,
    gs.difficulty,
  );
  return { ...gs, buyPrice };
}

/**
 * ToSpend() in Traveler.c: with the "reserve money" option on, the money
 * needed for the next warp's wages and insurance is kept aside.
 */
function spendableOf(gs: GameState): number {
  return calcToSpend(
    gs.credits,
    gs.reserveMoney,
    getMercenaryWages(gs.ship, gs.mercenaries, gs.wildStatus),
    getInsuranceCost(gs),
  );
}

/** Opponent skills as Skill.c computes them for the Opponent ship. */
function opponentSkillsOf(gs: GameState, opponent: Ship) {
  return getOpponentSkills(opponent, gs.mercenaries, gs.difficulty);
}

function scoreOf(hs: HighScore): number {
  return getScore(hs.status, hs.days, hs.worth, hs.difficulty);
}

/**
 * Insert an entry into the high score table (sorted best first, as in
 * EndOfGame in Traveler.c). Returns the new table and the entry's rank,
 * or -1 if it didn't make the table.
 */
function insertHighScore(
  table: HighScore[],
  entry: HighScore,
): { table: HighScore[]; rank: number } {
  const score = scoreOf(entry);
  const sorted = [...table].sort((a, b) => scoreOf(b) - scoreOf(a));
  // Same tie-breaks as EndOfGame: on equal score, higher worth wins, then more days.
  let rank = sorted.findIndex((hs) => {
    const other = scoreOf(hs);
    return score > other ||
      (score === other && entry.worth > hs.worth) ||
      (score === other && entry.worth === hs.worth && entry.days > hs.days);
  });
  if (rank < 0) rank = sorted.length;
  if (rank >= MAXHIGHSCORE) return { table: sorted.slice(0, MAXHIGHSCORE), rank: -1 };
  sorted.splice(rank, 0, entry);
  return { table: sorted.slice(0, MAXHIGHSCORE), rank };
}

// =============================================================================
// Store Creation
// =============================================================================

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => {
      // ---------------------------------------------------------------------
      // Applies the result of a combat round (ExecuteAction) to the game
      // state: kills, bounty, scoop, reputation, quest statuses, and the
      // terminal flows (escape pod, destruction, escape).
      // ---------------------------------------------------------------------
      const applyOutcome = (result: ExecuteActionResult): EncounterOutcome => {
        const { gameState, encounterState } = get();
        const messages: string[] = [];
        if (!gameState || !encounterState) {
          return { messages, encounterOver: false, playerDestroyed: false, wentToMain: false };
        }

        let gs: GameState = {
          ...gameState,
          ship: result.playerShip,
          opponent: result.opponent,
          policeKills: gameState.policeKills + result.policeKillsDelta,
          traderKills: gameState.traderKills + result.traderKillsDelta,
          pirateKills: gameState.pirateKills + result.pirateKillsDelta,
          policeRecordScore: gameState.policeRecordScore + result.policeRecordDelta,
          newsEvents: result.newsAttackedEvent === -2
            ? bumpCaptainNewsToDestroyed(gameState.newsEvents)
            : gameState.newsEvents,
          monsterHull: result.monsterHull ?? gameState.monsterHull,
          monsterStatus: result.monsterStatus ?? gameState.monsterStatus,
          dragonflyStatus: result.dragonflyStatus ?? gameState.dragonflyStatus,
          scarabStatus: result.scarabStatus ?? gameState.scarabStatus,
        };

        // Reputation: famous captain kills set/raise it, plus the universal
        // increment of 1 + (opponent type >> 1) from the original.
        let rep = gs.reputationScore;
        if (result.reputationSet != null) {
          rep = rep < result.reputationSet ? result.reputationSet : rep + 100;
        }
        gs = { ...gs, reputationScore: rep + result.reputationDelta };

        if (result.bothDestroyed) {
          messages.push('Both ships have been destroyed.');
        } else if (result.playerDestroyed) {
          messages.push('Your ship has been destroyed.');
        } else if (result.opponentDestroyed) {
          if (result.showBounty && result.bounty > 0) {
            messages.push(`You earned a bounty of ${result.bounty.toLocaleString()} credits.`);
          } else {
            messages.push('You destroyed the opponent.');
          }
        } else if (result.message.length > 0) {
          messages.push(result.message);
        }

        // Bounty credits are awarded for pirate kills regardless of record.
        if (result.bounty > 0) {
          gs = { ...gs, credits: gs.credits + result.bounty };
        }

        // Scoop a floating cargo canister after a kill.
        if (result.scoopItem >= 0 && result.opponentDestroyed) {
          const scooped = applyScoop(
            gs.ship, result.scoopItem, gs.japoriDiseaseStatus, gs.reactorStatus,
          );
          if (scooped.cargo[result.scoopItem] > gs.ship.cargo[result.scoopItem]) {
            gs = { ...gs, ship: scooped };
            messages.push(`You scoop a canister of ${tradeItems[result.scoopItem].name}.`);
          }
        }

        const outcome: EncounterOutcome = {
          messages,
          encounterOver: false,
          playerDestroyed: false,
          wentToMain: false,
        };

        if (result.bothDestroyed || result.playerDestroyed) {
          if (gs.escapePod) {
            const pod = escapeWithPod(gs);
            outcome.messages.push(...pod.messages);
            set({
              gameState: withLocalPrices(pod.gameState),
              encounterState: null,
              travelClicks: 0,
              inTransit: false,
            });
            outcome.wentToMain = true;
          } else {
            // Game over: record the score and drop the save right away, so
            // quitting the app now can't resume a destroyed ship.
            set({ gameState: gs, encounterState: null });
            get().endGame(EndGameStatus.KILLED);
            outcome.playerDestroyed = true;
          }
          return outcome;
        }

        if (result.opponentDestroyed || result.playerEscaped || result.opponentEscaped) {
          set({ gameState: gs, encounterState: null });
          outcome.encounterOver = true;
          return outcome;
        }

        // Encounter continues: the opponent may now flee or surrender.
        set({ gameState: gs });
        get().setEncounter(result.encounterType, result.opponent);
        return outcome;
      };

      return {
      // -----------------------------------------------------------------------
      // Initial state
      // -----------------------------------------------------------------------
      gameState: null,
      isLoaded: false,
      encounterState: null,
      travelClicks: 0,
      inTransit: false,
      highScores: [],
      lastEndGame: null,
      messages: [],

      // -----------------------------------------------------------------------
      // Game lifecycle
      // -----------------------------------------------------------------------

      newGame: (name, difficulty, pilot, fighter, trader, engineer) => {
        const gs = startNewGame(name, difficulty, pilot, fighter, trader, engineer);
        set({
          gameState: gs,
          encounterState: null,
          travelClicks: 0,
          inTransit: false,
          lastEndGame: null,
          messages: [],
        });
      },

      clearGame: () => {
        set({
          gameState: null,
          encounterState: null,
          travelClicks: 0,
          inTransit: false,
          messages: [],
        });
      },

      endGame: (status) => {
        const { gameState, highScores } = get();
        if (!gameState) return null;

        const worth = worthOf(gameState);
        const entry: HighScore = {
          name: gameState.commanderName,
          status,
          days: gameState.days,
          worth,
          difficulty: gameState.difficulty,
        };
        const { table, rank } = insertHighScore(highScores, entry);
        const summary: EndGameSummary = {
          status,
          score: scoreOf(entry),
          name: gameState.commanderName,
          days: gameState.days,
          worth,
          difficulty: gameState.difficulty,
          policeKills: gameState.policeKills,
          traderKills: gameState.traderKills,
          pirateKills: gameState.pirateKills,
          highScoreRank: rank,
        };

        // The game is over: drop the save so "Continue" can't resurrect it.
        set({
          gameState: null,
          encounterState: null,
          travelClicks: 0,
          inTransit: false,
          messages: [],
          highScores: table,
          lastEndGame: summary,
        });
        return summary;
      },

      // -----------------------------------------------------------------------
      // Trading
      // -----------------------------------------------------------------------

      buyCargo: (itemIndex, quantity) => {
        const { gameState } = get();
        if (!gameState) return;

        const curSystem = getCommanderSystem(gameState);
        const result = buyCargo(
          itemIndex,
          quantity,
          gameState.ship,
          gameState.buyPrice,
          gameState.buyingPrice,
          gameState.credits,
          gameState.debt,
          gameState.solarSystems[curSystem].qty,
          gameState.leaveEmpty,
          gameState.japoriDiseaseStatus,
          gameState.reactorStatus,
          spendableOf(gameState),
        );

        if (result) {
          const updatedSystems = [...gameState.solarSystems];
          updatedSystems[curSystem] = {
            ...updatedSystems[curSystem],
            qty: result.systemQty,
          };

          set({
            gameState: {
              ...gameState,
              ship: result.ship,
              credits: result.credits,
              buyingPrice: result.buyingPrice,
              solarSystems: updatedSystems,
            },
          });
        }
      },

      sellCargo: (itemIndex, quantity, operation) => {
        const { gameState } = get();
        if (!gameState) return;

        const result = sellCargo(
          itemIndex,
          quantity,
          gameState.ship,
          gameState.sellPrice,
          gameState.buyingPrice,
          gameState.credits,
          operation,
          gameState.difficulty,
          gameState.policeRecordScore,
          spendableOf(gameState),
        );

        const msgs = [...get().messages];
        if (result.caughtLittering) {
          msgs.push('You were caught littering and your police record has been adjusted.');
        }

        set({
          gameState: {
            ...gameState,
            ship: result.ship,
            credits: result.credits,
            buyingPrice: result.buyingPrice,
            policeRecordScore: result.policeRecordScore,
            // The one-time littering warning (Cargo.c) has been shown.
            litterWarning:
              gameState.litterWarning || operation === CargoSellOperation.JETTISON_CARGO,
          },
          messages: msgs,
        });
      },

      determinePrices: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: withLocalPrices(gameState) });
      },

      // -----------------------------------------------------------------------
      // Travel
      // -----------------------------------------------------------------------

      setWarpTarget: (systemIndex) => {
        const { gameState } = get();
        if (!gameState) return;

        set({
          gameState: {
            ...gameState,
            warpSystem: systemIndex,
          },
        });
      },

      doWarp: (options = {}) => {
        const { gameState } = get();
        if (!gameState) return 'error';
        // A fast double tap on Warp must not start (and charge for) a second trip.
        if (get().inTransit) return 'error';

        const curSystem = getCommanderSystem(gameState);
        // The Portable Singularity can reach any system, regardless of fuel.
        if (options.viaSingularity) {
          if (!gameState.canSuperWarp || gameState.warpSystem === curSystem) return 'error';
        } else if (!canWarp(
          gameState.ship,
          curSystem,
          gameState.warpSystem,
          gameState.solarSystems,
          gameState.wormholes,
        )) {
          return 'error';
        }

        const result = doWarp(gameState, options);

        if (result.wildWontGo) {
          return 'wildWontGo';
        }
        if (result.error) {
          set({ messages: [...get().messages, result.error] });
          return 'error';
        }

        // result.state.warpSystem may differ from the chosen target: a rip
        // in the timespace fabric can send the ship elsewhere.
        // As DoWarp ends with DeterminePrices(WarpSystem): trades in orbit use
        // the destination's market, not the one being left. Docking
        // (handleArrival) determines them again, as Arrival does in C.
        const dest = result.state.warpSystem;
        const { sellPrice } = determinePrices(
          dest, result.state.solarSystems, result.state.policeRecordScore);
        const buyPrice = recalculateBuyPrices(
          dest,
          result.state.solarSystems,
          sellPrice,
          result.state.ship,
          result.state.mercenaries,
          result.state.jarekStatus,
          result.state.policeRecordScore,
          result.state.difficulty,
        );
        set({
          gameState: { ...result.state, sellPrice, buyPrice },
          travelClicks: result.state.clicks,
          inTransit: true,
          messages: result.messages,
          encounterState: null,
        });

        return 'ok';
      },

      processClick: () => {
        const { gameState: gs0, travelClicks } = get();
        if (!gs0 || travelClicks <= 0) return false;

        const newClicks = travelClicks - 1;
        // Travel() handles clicks 20 down to 1 and leaves the loop at 0:
        // no repair and no encounter roll on the arrival click.
        if (newClicks <= 0) {
          set({ travelClicks: 0 });
          return false;
        }

        // The engineer patches up hull and shields on every click (Travel()).
        const gameState: GameState = {
          ...gs0,
          ship: travelClickRepairs(gs0.ship, getEngineerSkill(gs0), gs0.scarabStatus),
        };

        // Determine if an encounter occurs at this click
        const curWorth = worthOf(gameState);
        const encounter = determineEncounter(
          newClicks,
          gameState.warpSystem,
          gameState.solarSystems,
          gameState.difficulty,
          gameState.ship,
          gameState.mercenaries,
          gameState.policeRecordScore,
          gameState.reputationScore,
          gameState.monsterStatus,
          gameState.monsterHull,
          gameState.dragonflyStatus,
          gameState.scarabStatus,
          gameState.invasionStatus,
          gameState.wildStatus,
          gameState.artifactOnBoard,
          gameState.days,
          gameState.veryRareEncounter,
          gameState.raided,
          gameState.inspected,
          gameState.arrivedViaWormhole,
          gameState.alwaysIgnorePolice,
          gameState.alwaysIgnorePirates,
          gameState.alwaysIgnoreTraders,
          gameState.alwaysIgnoreTradeInOrbit,
          curWorth,
          getPilotSkill(gameState),
          getEngineerSkill(gameState),
          getTraderSkill(gameState),
          gameState.buyPrice,
          gameState.sellPrice,
        );

        if (encounter) {
          // Update mercenaries if the encounter generated opponent crew data
          const updatedGs = { ...gameState };
          if (encounter.mercenaries) {
            updatedGs.mercenaries = encounter.mercenaries;
          }
          if (encounter.veryRareEncounter !== undefined) {
            updatedGs.veryRareEncounter = encounter.veryRareEncounter;
          }
          updatedGs.opponent = encounter.opponent;
          updatedGs.encounterType = encounter.encounterType;
          // Generating a police inspection already counts as inspected.
          if (encounter.inspected) updatedGs.inspected = true;

          const actions = getEncounterActions(encounter.encounterType);
          const destSystemName = solarSystemNames[
            gameState.solarSystems[gameState.warpSystem].nameIndex
          ];
          const playerEngSkill = getEngineerSkill(gameState);
          const oppEngSkill = opponentSkillsOf(updatedGs, encounter.opponent).engineer;
          const cloaked = isCloaked(
            gameState.ship, encounter.opponent, playerEngSkill, oppEngSkill,
          );
          const { encounterText, actionText } = getEncounterText(
            encounter.encounterType,
            encounter.opponent,
            newClicks,
            destSystemName,
            cloaked,
            gameState.policeRecordScore,
          );
          const opponentLabel = getOpponentLabel(
            encounter.encounterType,
            encounter.opponent.type,
          );

          set({
            gameState: updatedGs,
            travelClicks: newClicks,
            encounterState: {
              type: encounter.encounterType,
              opponent: encounter.opponent,
              actions,
              encounterText,
              actionText,
              opponentLabel,
            },
          });

          return true;
        }

        set({ gameState, travelClicks: newClicks });
        return false;
      },

      handleArrival: () => {
        const { gameState } = get();
        if (!gameState) return 'arrived';

        // "Just when you thought you were gonna get away with it...": after
        // looting the Marie Celeste the customs police intercept you right
        // before arrival (end of Travel() in Traveler.c).
        if (gameState.justLootedMarie) {
          const enc = generatePostMariePoliceEncounter(
            gameState.difficulty,
            gameState.policeRecordScore,
            worthOf(gameState),
            gameState.warpSystem,
            gameState.solarSystems,
            gameState.mercenaries,
            gameState.wildStatus,
          );
          set({
            gameState: {
              ...gameState,
              justLootedMarie: false,
              mercenaries: enc.mercenaries ?? gameState.mercenaries,
            },
            travelClicks: 0,
          });
          get().setEncounter(enc.encounterType, enc.opponent);
          return 'encounter';
        }

        const msgs = [...get().messages];

        // Arrival, warnings, reactor, tribbles, repairs, auto-fuel/repair,
        // Og easter egg (end of Travel() in Traveler.c).
        const arrivalResult = processArrival(gameState, getEngineerSkill(gameState));
        const gs = arrivalResult.state;
        msgs.push(...arrivalResult.messages);

        // Periodic loan reminder (RemindLoans in the original, every 5 days).
        if (gs.debt > 0 && gs.debt < 75000 && gs.days % 5 === 0) {
          msgs.push(`You have a debt of ${gs.debt.toLocaleString()} credits.`);
        }

        if (arrivalResult.reactorMeltdown) {
          if (gs.escapePod) {
            const pod = escapeWithPod(gs);
            set({
              gameState: withLocalPrices(pod.gameState),
              travelClicks: 0,
              inTransit: false,
              encounterState: null,
              messages: [...msgs, ...pod.messages],
            });
            return 'pod';
          }
          set({
            gameState: gs,
            travelClicks: 0,
            inTransit: false,
            encounterState: null,
            messages: [...msgs, 'Your ship has been destroyed.'],
          });
          return 'destroyed';
        }

        set({
          gameState: withLocalPrices(gs),
          travelClicks: 0,
          inTransit: false,
          encounterState: null,
          messages: msgs,
        });
        return 'arrived';
      },

      // -----------------------------------------------------------------------
      // Encounter
      // -----------------------------------------------------------------------

      setEncounter: (type, opponent) => {
        const actions = getEncounterActions(type);
        const { gameState, travelClicks } = get();

        const destSystemName = gameState
          ? solarSystemNames[gameState.solarSystems[gameState.warpSystem].nameIndex]
          : 'Unknown';
        const playerEngSkill = gameState ? getEngineerSkill(gameState) : 0;
        const oppEngSkill = gameState ? opponentSkillsOf(gameState, opponent).engineer : 0;
        const cloaked = gameState
          ? isCloaked(gameState.ship, opponent, playerEngSkill, oppEngSkill)
          : false;

        const { encounterText, actionText } = getEncounterText(
          type,
          opponent,
          travelClicks,
          destSystemName,
          cloaked,
          gameState?.policeRecordScore ?? 0,
        );
        const opponentLabel = getOpponentLabel(type, opponent.type);

        set({
          encounterState: { type, opponent, actions, encounterText, actionText, opponentLabel },
        });

        if (gameState) {
          set({
            gameState: {
              ...gameState,
              encounterType: type,
              opponent,
            },
          });
        }
      },

      encounterAttack: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) {
          return { messages: [], encounterOver: false, playerDestroyed: false, wentToMain: false };
        }

        // NoWeaponsAlert (Encounter.c): nothing happens, the encounter goes on.
        if (totalWeapons(gameState.ship) <= 0) {
          return {
            messages: ["You don't have any weapons! You can't attack."],
            encounterOver: false,
            playerDestroyed: false,
            wentToMain: false,
          };
        }

        const trans = attackTransition(
          encounterState.type,
          gameState.policeRecordScore,
          gameState.reputationScore,
          encounterState.opponent,
          gameState.newsEvents,
        );

        const oppCrew = opponentSkillsOf(gameState, encounterState.opponent);

        set({
          gameState: {
            ...gameState,
            policeRecordScore: trans.policeRecordScore,
            newsEvents: trans.newsEvents,
          },
        });

        const result = executeAction({
          encounterType: trans.encounterType,
          commanderFlees: false,
          playerShip: gameState.ship,
          opponent: encounterState.opponent,
          playerPilot: getPilotSkill(gameState),
          playerFighter: getFighterSkill(gameState),
          playerEngineer: getEngineerSkill(gameState),
          oppPilot: oppCrew.pilot,
          oppFighter: oppCrew.fighter,
          oppEngineer: oppCrew.engineer,
          difficulty: gameState.difficulty,
          reactorStatus: gameState.reactorStatus,
          scarabStatus: gameState.scarabStatus,
          policeRecordScore: trans.policeRecordScore,
        });

        return applyOutcome(result);
      },

      encounterFlee: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) {
          return { messages: [], encounterOver: false, playerDestroyed: false, wentToMain: false };
        }

        const trans = fleeTransition(
          encounterState.type,
          gameState.policeRecordScore,
          gameState.difficulty,
        );
        if (trans.policeRecordScore !== gameState.policeRecordScore) {
          set({
            gameState: { ...gameState, policeRecordScore: trans.policeRecordScore },
          });
        }

        const oppCrew = opponentSkillsOf(gameState, encounterState.opponent);

        const result = executeAction({
          encounterType: trans.encounterType,
          commanderFlees: true,
          playerShip: gameState.ship,
          opponent: encounterState.opponent,
          playerPilot: getPilotSkill(gameState),
          playerFighter: getFighterSkill(gameState),
          playerEngineer: getEngineerSkill(gameState),
          oppPilot: oppCrew.pilot,
          oppFighter: oppCrew.fighter,
          oppEngineer: oppCrew.engineer,
          difficulty: gameState.difficulty,
          reactorStatus: gameState.reactorStatus,
          scarabStatus: gameState.scarabStatus,
          policeRecordScore: trans.policeRecordScore,
        });

        return applyOutcome(result);
      },

      encounterSubmit: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) {
          return { messages: [], encounterOver: false, playerDestroyed: false, wentToMain: false };
        }

        const worth = calcCurrentWorth(
          gameState.credits,
          gameState.debt,
          gameState.ship,
          gameState.moonBought,
          gameState.buyingPrice,
          gameState.scarabStatus,
        );

        // Jonathan Wild on board means arrest.
        if (gameState.wildStatus === 1) {
          const arrest = arrested(gameState, worth);
          set({
            gameState: withLocalPrices(arrest.gameState),
            encounterState: null,
            travelClicks: 0,
            inTransit: false,
          });
          return {
            messages: arrest.messages,
            encounterOver: false,
            playerDestroyed: false,
            wentToMain: true,
          };
        }

        const insp = submitToInspection(
          gameState.ship,
          gameState.buyingPrice,
          worth,
          gameState.difficulty,
        );

        // Pay the fine, or go into debt for it.
        let credits = gameState.credits;
        let debt = gameState.debt;
        if (insp.fine > 0) {
          if (credits >= insp.fine) {
            credits -= insp.fine;
          } else {
            debt += insp.fine - credits;
            credits = 0;
          }
        }

        const messages = [...insp.messages];

        // The police confiscate the illegal reactor.
        let reactorStatus = gameState.reactorStatus;
        if (reactorStatus > 0 && reactorStatus < 21) {
          reactorStatus = 0;
          messages.push('The police confiscate the Ion Reactor.');
        }

        set({
          gameState: {
            ...gameState,
            ship: insp.ship,
            buyingPrice: insp.buyingPrice,
            credits,
            debt,
            reactorStatus,
            inspected: true,
            policeRecordScore: gameState.policeRecordScore + insp.policeRecordDelta,
          },
          encounterState: null,
        });

        return {
          messages,
          encounterOver: true,
          playerDestroyed: false,
          wentToMain: false,
        };
      },

      encounterBribeOffer: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) {
          return { amount: 0, error: 'There is no one to bribe.' };
        }

        const pol = politics[gameState.solarSystems[gameState.warpSystem].politics];
        if (pol.bribeLevel <= 0) {
          return { amount: 0, error: 'The police here cannot be bribed.' };
        }
        if (encounterState.type === EncounterType.POST_MARIE_POLICE) {
          return { amount: 0, error: 'These customs officers cannot be bribed.' };
        }

        const worth = calcCurrentWorth(
          gameState.credits,
          gameState.debt,
          gameState.ship,
          gameState.moonBought,
          gameState.buyingPrice,
          gameState.scarabStatus,
        );

        const amount = getBribeAmount(
          worth,
          gameState.difficulty,
          pol.bribeLevel,
          gameState.wildStatus,
          gameState.reactorStatus,
        );

        return { amount, error: null };
      },

      encounterBribePay: (amount) => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return '';

        if (gameState.credits < amount) {
          return "You don't have enough credits for the bribe.";
        }

        set({
          gameState: { ...gameState, credits: gameState.credits - amount },
          encounterState: null,
        });

        return `You pay ${amount.toLocaleString()} credits. The police let you go.`;
      },

      encounterSurrender: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) {
          return { messages: [], encounterOver: false, playerDestroyed: false, wentToMain: false };
        }

        const worth = calcCurrentWorth(
          gameState.credits,
          gameState.debt,
          gameState.ship,
          gameState.moonBought,
          gameState.buyingPrice,
          gameState.scarabStatus,
        );

        // Surrendering to a mantis: they only want the artifact.
        if (encounterState.opponent.type === ShipTypeId.MANTIS) {
          if (gameState.artifactOnBoard) {
            set({
              gameState: { ...gameState, artifactOnBoard: false },
              encounterState: null,
            });
            return {
              messages: ['The aliens take the alien artifact and let you go.'],
              encounterOver: true,
              playerDestroyed: false,
              wentToMain: false,
            };
          }
          return {
            messages: ['The aliens do not accept your surrender.'],
            encounterOver: false,
            playerDestroyed: false,
            wentToMain: false,
          };
        }

        // Surrendering to the police means arrest.
        if (isPoliceEncounter(encounterState.type) ||
            encounterState.type === EncounterType.POST_MARIE_POLICE) {
          if (gameState.policeRecordScore <= PSYCHOPATHSCORE) {
            return {
              messages: ['The police do not accept your surrender.'],
              encounterOver: false,
              playerDestroyed: false,
              wentToMain: false,
            };
          }
          const arrest = arrested(gameState, worth);
          set({
            gameState: withLocalPrices(arrest.gameState),
            encounterState: null,
            travelClicks: 0,
            inTransit: false,
          });
          return {
            messages: arrest.messages,
            encounterOver: false,
            playerDestroyed: false,
            wentToMain: true,
          };
        }

        // Surrendering to pirates (or the Scarab): they raid your ship.
        const raid = pirateRaid(
          gameState.ship,
          gameState.buyingPrice,
          encounterState.opponent,
          worth,
        );

        let credits = gameState.credits;
        let debt = gameState.debt;
        if (raid.blackmail > 0) {
          if (credits >= raid.blackmail) {
            credits -= raid.blackmail;
          } else {
            debt += raid.blackmail - credits;
            credits = 0;
          }
        }

        const messages = [...raid.messages];
        let wildStatus = gameState.wildStatus;
        if (wildStatus === 1 &&
            shipTypes[encounterState.opponent.type].crewQuarters > 1) {
          wildStatus = 0;
          messages.push('Jonathan Wild hops onto the pirate ship.');
        } else if (wildStatus === 1) {
          messages.push('Jonathan Wild stays aboard your ship.');
        }
        if (gameState.reactorStatus > 0 && gameState.reactorStatus < 21) {
          messages.push('The pirates are puzzled by the Ion Reactor and leave it alone.');
        }

        set({
          gameState: {
            ...gameState,
            ship: raid.ship,
            buyingPrice: raid.buyingPrice,
            credits,
            debt,
            wildStatus,
            raided: true,
          },
          encounterState: null,
        });

        return {
          messages,
          encounterOver: true,
          playerDestroyed: false,
          wentToMain: false,
        };
      },

      encounterIgnore: () => {
        const { encounterState } = get();
        if (!encounterState) return;
        set({ encounterState: null });
      },

      encounterPlunderStart: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return;

        // Plundering hurts your police record (once per encounter).
        // Ported from the EncounterPlunderButton handler: trader victims
        // cost 2 points, anything else (pirates, Marie Celeste) costs 1.
        if (encounterState.plunderPenaltyPaid) return;
        const delta = encounterState.type >= 20 && encounterState.type <= 29
          ? PLUNDERTRADERSCORE
          : PLUNDERPIRATESCORE;
        set({
          encounterState: { ...encounterState, plunderPenaltyPaid: true },
          gameState: {
            ...gameState,
            policeRecordScore: gameState.policeRecordScore + delta,
          },
        });
      },

      encounterPlunder: (itemIndex, amount) => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return;

        const result = plunderCargo(
          itemIndex,
          amount,
          gameState.ship,
          encounterState.opponent,
          gameState.japoriDiseaseStatus,
          gameState.reactorStatus,
        );

        // Boarding the Marie Celeste and taking its narcotics flags the
        // post-Marie police encounter (JustLootedMarie in the original).
        const tookNarcotics =
          result.ship.cargo[TradeItemType.NARCOTICS] >
          gameState.ship.cargo[TradeItemType.NARCOTICS];
        const justLootedMarie =
          gameState.justLootedMarie ||
          (encounterState.type === EncounterType.MARIE_CELESTE && tookNarcotics);

        set({
          encounterState: { ...encounterState, opponent: result.opponent },
          gameState: {
            ...gameState,
            ship: result.ship,
            opponent: result.opponent,
            justLootedMarie,
          },
        });
      },

      encounterDrink: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return '';

        const original = gameState.mercenaries[0];
        let commander = { ...original };

        if (encounterState.type === EncounterType.BOTTLE_GOOD) {
          // Good tonic: +2 random skills on beginner-normal, +1 otherwise.
          commander = increaseRandomSkill(commander).commander;
          if (gameState.difficulty < Difficulty.HARD) {
            commander = increaseRandomSkill(commander).commander;
          }
        } else {
          // Out of date tonic: on beginner-normal, +1/-1 until something
          // changes; on hard+, +2 to random skills and -3 from one skill.
          if (gameState.difficulty < Difficulty.HARD) {
            let updated = commander;
            let tries = 0;
            do {
              updated = decreaseRandomSkill(
                increaseRandomSkill(commander).commander,
                1,
              ).commander;
              tries++;
            } while (
              updated.pilot === commander.pilot &&
              updated.fighter === commander.fighter &&
              updated.trader === commander.trader &&
              updated.engineer === commander.engineer &&
              tries < 25
            );
            commander = updated;
          } else {
            commander = increaseRandomSkill(commander).commander;
            commander = increaseRandomSkill(commander).commander;
            commander = decreaseRandomSkill(commander, 3).commander;
          }
        }

        const mercenaries = [...gameState.mercenaries];
        mercenaries[0] = commander;

        // Trader skill may have changed: keep buy prices in sync.
        const curSystem = getCommanderSystem(gameState);
        const buyPrice = recalculateBuyPrices(
          curSystem,
          gameState.solarSystems,
          gameState.sellPrice,
          gameState.ship,
          mercenaries,
          gameState.jarekStatus,
          gameState.policeRecordScore,
          gameState.difficulty,
        );

        set({
          gameState: { ...gameState, mercenaries, buyPrice },
          encounterState: null,
        });

        return encounterState.type === EncounterType.BOTTLE_GOOD
          ? 'You quaff the Skill Tonic. You feel invigorated!'
          : 'You quaff the Skill Tonic. It tastes rather strange...';
      },

      encounterMeet: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return '';

        const commander = { ...gameState.mercenaries[0] };
        const ship: Ship = {
          ...gameState.ship,
          weapon: [...gameState.ship.weapon],
          shield: [...gameState.ship.shield],
          shieldStrength: [...gameState.ship.shieldStrength],
        };

        // Two skill points on beginner-normal, one otherwise.
        const bonus = gameState.difficulty < Difficulty.HARD ? 2 : 1;
        let message: string;

        if (encounterState.type === EncounterType.CAPTAIN_AHAB) {
          // Trade the last reflective shield for piloting training.
          for (let i = MAXSHIELD - 1; i >= 0; i--) {
            if (ship.shield[i] === ShieldType.REFLECTIVE_SHIELD) {
              for (let m = i + 1; m < MAXSHIELD; m++) {
                ship.shield[m - 1] = ship.shield[m];
                ship.shieldStrength[m - 1] = ship.shieldStrength[m];
              }
              ship.shield[MAXSHIELD - 1] = -1;
              ship.shieldStrength[MAXSHIELD - 1] = 0;
              break;
            }
          }
          commander.pilot = Math.min(MAXSKILL, commander.pilot + bonus);
          message = 'Captain Ahab teaches you piloting tricks in exchange for your reflective shield.';
        } else if (encounterState.type === EncounterType.CAPTAIN_CONRAD) {
          // Trade the last military laser for engineering training.
          for (let i = MAXWEAPON - 1; i >= 0; i--) {
            if (ship.weapon[i] === WeaponType.MILITARY_LASER) {
              for (let m = i + 1; m < MAXWEAPON; m++) {
                ship.weapon[m - 1] = ship.weapon[m];
              }
              ship.weapon[MAXWEAPON - 1] = -1;
              break;
            }
          }
          commander.engineer = Math.min(MAXSKILL, commander.engineer + bonus);
          message = 'Captain Conrad teaches you engineering secrets in exchange for your military laser.';
        } else if (encounterState.type === EncounterType.CAPTAIN_HUIE) {
          // Trade the last military laser for trading training.
          for (let i = MAXWEAPON - 1; i >= 0; i--) {
            if (ship.weapon[i] === WeaponType.MILITARY_LASER) {
              for (let m = i + 1; m < MAXWEAPON; m++) {
                ship.weapon[m - 1] = ship.weapon[m];
              }
              ship.weapon[MAXWEAPON - 1] = -1;
              break;
            }
          }
          commander.trader = Math.min(MAXSKILL, commander.trader + bonus);
          message = 'Captain Huie teaches you trading tips in exchange for your military laser.';
        } else {
          message = 'The captain has nothing to offer you.';
        }

        const mercenaries = [...gameState.mercenaries];
        mercenaries[0] = commander;

        // Trader skill may have changed (Captain Huie).
        const curSystem = getCommanderSystem(gameState);
        const buyPrice = recalculateBuyPrices(
          curSystem,
          gameState.solarSystems,
          gameState.sellPrice,
          ship,
          mercenaries,
          gameState.jarekStatus,
          gameState.policeRecordScore,
          gameState.difficulty,
        );

        set({
          gameState: { ...gameState, ship, mercenaries, buyPrice },
          encounterState: null,
        });

        return message;
      },

      encounterYield: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) {
          return { messages: [], encounterOver: false, playerDestroyed: false, wentToMain: false };
        }

        // Jonathan Wild or an illegal reactor on board means arrest
        // (ported from the EncounterYieldButton handler in Encounter.c).
        if (gameState.wildStatus === 1 ||
            (gameState.reactorStatus > 0 && gameState.reactorStatus < 21)) {
          const worth = calcCurrentWorth(
            gameState.credits,
            gameState.debt,
            gameState.ship,
            gameState.moonBought,
            gameState.buyingPrice,
            gameState.scarabStatus,
          );
          const arrest = arrested(gameState, worth);
          set({
            gameState: withLocalPrices(arrest.gameState),
            encounterState: null,
            travelClicks: 0,
            inTransit: false,
          });
          return {
            messages: arrest.messages,
            encounterOver: false,
            playerDestroyed: false,
            wentToMain: true,
          };
        }

        const ship: Ship = {
          ...gameState.ship,
          cargo: [...gameState.ship.cargo],
        };
        ship.cargo[TradeItemType.NARCOTICS] = 0;
        ship.cargo[TradeItemType.FIREARMS] = 0;

        // Police record becomes dubious, if it wasn't already.
        const policeRecordScore = gameState.policeRecordScore > DUBIOUSSCORE
          ? DUBIOUSSCORE
          : gameState.policeRecordScore;

        set({
          gameState: { ...gameState, ship, policeRecordScore },
          encounterState: null,
        });

        return {
          messages: ['You hand over the illegal goods. The police confiscate them and let you go.'],
          encounterOver: true,
          playerDestroyed: false,
          wentToMain: false,
        };
      },

      encounterTradeOffer: () => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return null;

        const traderSells = encounterState.type === EncounterType.TRADER_SELL;
        const sourceShip = traderSells ? encounterState.opponent : gameState.ship;
        const operation = traderSells
          ? EncounterType.TRADER_SELL
          : EncounterType.TRADER_BUY;

        const itemIndex = getRandomTradeableItem(
          sourceShip,
          gameState.buyPrice,
          gameState.sellPrice,
          operation,
          gameState.policeRecordScore,
        );

        const item = tradeItems[itemIndex];
        const isIllegal =
          itemIndex === TradeItemType.NARCOTICS ||
          itemIndex === TradeItemType.FIREARMS;
        const roll = getRandom(100);

        let price: number;
        if (traderSells) {
          // Trader sells to you (ported from Encounter.c, TRADERSELL branch).
          let p = gameState.buyPrice[itemIndex];
          if (isIllegal) {
            p = Math.floor(p * (roll <= 45 ? 1.1 : 0.8));
          } else {
            p = Math.floor(p * (roll <= 10 ? 1.1 : 0.9));
          }
          price = Math.floor(p / item.roundOff) * item.roundOff;
        } else {
          // Trader buys from you (ported from Encounter.c, TRADERBUY branch).
          let p = gameState.sellPrice[itemIndex];
          if (isIllegal) {
            p = Math.floor(p * (roll <= 45 ? 0.8 : 1.1));
          } else {
            p = Math.floor(p * (roll <= 10 ? 0.9 : 1.1));
          }
          price = (Math.floor(p / item.roundOff) + 1) * item.roundOff;
        }

        if (price < item.minTradePrice) price = item.minTradePrice;
        if (price > item.maxTradePrice) price = item.maxTradePrice;

        return { itemIndex, price };
      },

      encounterTradeExecute: (itemIndex, quantity, price) => {
        const { gameState, encounterState } = get();
        if (!gameState || !encounterState) return '';

        const item = tradeItems[itemIndex];
        const ship: Ship = { ...gameState.ship, cargo: [...gameState.ship.cargo] };
        const opponent: Ship = {
          ...encounterState.opponent,
          cargo: [...encounterState.opponent.cargo],
        };
        const buyingPrice = [...gameState.buyingPrice];
        let credits = gameState.credits;
        let traded = 0;

        if (encounterState.type === EncounterType.TRADER_SELL) {
          // You buy from the trader.
          const freeBays =
            totalCargoBays(ship, gameState.japoriDiseaseStatus, gameState.reactorStatus) -
            filledCargoBays(ship);
          traded = Math.min(
            quantity,
            opponent.cargo[itemIndex],
            Math.floor(credits / price),
            freeBays,
          );
          if (traded > 0) {
            ship.cargo[itemIndex] += traded;
            opponent.cargo[itemIndex] -= traded;
            buyingPrice[itemIndex] += traded * price;
            credits -= traded * price;
          }
        } else {
          // You sell to the trader (capacity of the trader's ship is fudged,
          // as in the original).
          traded = Math.min(
            quantity,
            ship.cargo[itemIndex],
            shipTypes[opponent.type].cargoBays,
          );
          if (traded > 0) {
            buyingPrice[itemIndex] = Math.floor(
              (buyingPrice[itemIndex] * (ship.cargo[itemIndex] - traded)) /
                ship.cargo[itemIndex],
            );
            ship.cargo[itemIndex] -= traded;
            // As in Encounter.c: Opponent.Cargo[i] = j (not +=).
            opponent.cargo[itemIndex] = traded;
            credits += traded * price;
          }
        }

        // One deal per encounter, as in C: the encounter is resolved in the
        // same update as the trade, so a restart before Continue cannot
        // reopen it and offer a second deal.
        set({
          encounterState: null,
          gameState: { ...gameState, ship, opponent, credits, buyingPrice },
        });

        if (traded <= 0) {
          return 'No deal was made.';
        }
        const unitWord = traded === 1 ? 'unit' : 'units';
        return encounterState.type === EncounterType.TRADER_SELL
          ? `You bought ${traded} ${unitWord} of ${item.name} for ${(traded * price).toLocaleString()} cr.`
          : `You sold ${traded} ${unitWord} of ${item.name} for ${(traded * price).toLocaleString()} cr.`;
      },

      clearEncounter: () => {
        set({ encounterState: null });
      },

      // -----------------------------------------------------------------------
      // Shipyard
      // -----------------------------------------------------------------------

      buyShip: (shipType, transfers = {}) => {
        const { gameState } = get();
        if (!gameState) return false;

        const curSystem = getCommanderSystem(gameState);
        const skill = getTraderSkill(gameState);
        const tradeIn = getShipTradeInValue(
          gameState.ship,
          gameState.mercenaries,
          skill,
          gameState.scarabStatus,
          gameState.buyingPrice,
        );

        const result = buyShip(
          shipType,
          gameState.ship,
          gameState.credits,
          gameState.debt,
          curSystem,
          gameState.solarSystems,
          gameState.mercenaries,
          skill,
          tradeIn,
          gameState.scarabStatus,
          {
            toSpend: spendableOf(gameState),
            jarekStatus: gameState.jarekStatus,
            wildStatus: gameState.wildStatus,
            reactorStatus: gameState.reactorStatus,
            transferLightningShield: transfers.lightningShield,
            transferFuelCompactor: transfers.fuelCompactor,
            transferMorganLaser: transfers.morganLaser,
          },
        );

        if (!result) return false;

        set({
          gameState: withBuyPrices({
            ...gameState,
            ship: result.ship,
            credits: result.credits,
            buyingPrice: result.buyingPrice,
            scarabStatus: result.scarabStatus,
            // Escape pod and insurance stay (only CreateFlea resets them).
          }),
        });
        return true;
      },

      buyEquipment: (category, type) => {
        const { gameState } = get();
        if (!gameState) return false;

        const curSystem = getCommanderSystem(gameState);
        const skill = getTraderSkill(gameState);
        const price = getEquipmentPrice(
          category,
          type,
          curSystem,
          gameState.solarSystems,
          skill,
        );

        const result = buyEquipment(
          gameState.ship,
          category,
          type,
          price,
          gameState.credits,
          gameState.debt,
          spendableOf(gameState),
        );

        if (!result) return false;

        set({
          gameState: {
            ...gameState,
            ship: result.ship,
            credits: result.credits,
          },
        });
        return true;
      },

      sellEquipment: (category, slotIndex) => {
        const { gameState } = get();
        if (!gameState) return false;

        const result = sellEquipment(
          gameState.ship,
          category,
          slotIndex,
          gameState.credits,
          gameState.japoriDiseaseStatus,
          gameState.reactorStatus,
        );

        if (!result) return false;

        set({
          gameState: {
            ...gameState,
            ship: result.ship,
            credits: result.credits,
          },
        });
        return true;
      },

      buyFuel: (amount) => {
        const { gameState } = get();
        if (!gameState) return;

        const result = buyFuel(gameState.ship, amount, gameState.credits);

        set({
          gameState: {
            ...gameState,
            ship: result.ship,
            credits: result.credits,
          },
        });
      },

      buyRepairs: (amount) => {
        const { gameState } = get();
        if (!gameState) return;

        const result = buyRepairs(
          gameState.ship,
          amount,
          gameState.credits,
          gameState.scarabStatus,
        );

        set({
          gameState: {
            ...gameState,
            ship: result.ship,
            credits: result.credits,
          },
        });
      },

      buyEscapePod: () => {
        const { gameState } = get();
        if (!gameState) return false;

        const result = buyEscapePod(
          gameState.credits,
          gameState.escapePod,
          gameState.solarSystems[getCommanderSystem(gameState)].techLevel,
          spendableOf(gameState),
        );
        if (!result) return false;

        set({
          gameState: {
            ...gameState,
            credits: result.credits,
            escapePod: result.escapePod,
          },
        });
        return true;
      },

      // -----------------------------------------------------------------------
      // Banking
      // -----------------------------------------------------------------------

      getLoan: (amount) => {
        const { gameState } = get();
        if (!gameState) return;

        const curWorth = get().getCurrentWorth();
        const maxAmount = maxLoanFromWorth(
          gameState.policeRecordScore,
          curWorth,
        );

        const result = getLoan(amount, maxAmount, gameState.debt);

        set({
          gameState: {
            ...gameState,
            credits: gameState.credits + result.creditsDelta,
            debt: result.newDebt,
          },
        });
      },

      payBack: (amount) => {
        const { gameState } = get();
        if (!gameState) return;

        const result = payBack(amount, gameState.credits, gameState.debt);

        set({
          gameState: {
            ...gameState,
            credits: result.credits,
            debt: result.debt,
          },
        });
      },

      setInsurance: (on) => {
        const { gameState } = get();
        if (!gameState) return false;
        if (on) {
          if (!gameState.escapePod) return false;
          set({ gameState: { ...gameState, insurance: true } });
        } else {
          // Stopping the insurance loses the no-claim discount (Bank.c).
          set({ gameState: { ...gameState, insurance: false, noClaim: 0 } });
        }
        return true;
      },

      // -----------------------------------------------------------------------
      // Quests
      // -----------------------------------------------------------------------

      getAvailableSpecialEvent: () => {
        const { gameState } = get();
        if (!gameState) return -1;
        const special = gameState.solarSystems[getCommanderSystem(gameState)].special;
        if (special < 0 || special >= specialEvents.length) return -1;
        return canDoEvent(special, gameState) ? special : -1;
      },

      doSpecialEvent: () => {
        const { gameState } = get();
        const none: SpecialEventOutcome = { messages: [], done: false };
        if (!gameState) return none;

        const curSystem = getCommanderSystem(gameState);
        const eventType = gameState.solarSystems[curSystem].special;
        if (eventType < 0 || eventType >= specialEvents.length) return none;
        if (!canDoEvent(eventType, gameState)) return none;

        // Retiring to your moon ends the game (Utopia form).
        if (eventType === SpecialEventType.MOON_BOUGHT) {
          return { messages: [], done: true, endGame: EndGameStatus.MOON };
        }

        // ToSpend() < Price in SpecialEvent.c, checked before anything else.
        const price = getEventPrice(eventType);
        if (price > 0 && spendableOf(gameState) < price) {
          return {
            messages: ["You don't have enough money for this."],
            done: false,
          };
        }

        const result = handleSpecialEvent(eventType, gameState);
        if (result.retireToMoon) {
          return { messages: [], done: true, endGame: EndGameStatus.MOON };
        }

        if (result.blocked) {
          return { messages: result.messages, done: false };
        }

        const messages: string[] = [];
        let gs: GameState = { ...gameState, ...result.stateChanges };

        // Accepting the reactor while carrying Jonathan Wild: the engine sets
        // wildStatus to 0; tell the player (WildLeavesShipAlert).
        if (eventType === SpecialEventType.GET_REACTOR && gameState.wildStatus === 1) {
          messages.push('Jonathan Wild leaves your ship.');
        }

        gs = { ...gs, credits: gs.credits - result.cost };

        // Remove (or chain) the special event at this system.
        const solarSystems = [...gs.solarSystems];
        solarSystems[curSystem] = {
          ...solarSystems[curSystem],
          special: result.chainToEvent ?? -1,
        };
        gs = { ...gs, solarSystems };

        // Skills, passengers or police record may have changed.
        gs = withBuyPrices(gs);

        // The engine phrases offers as questions; only keep the outcome text.
        messages.unshift(...result.messages.filter((m) => !m.trim().endsWith('?')));
        if (messages.length === 0 && result.cost > 0) {
          messages.push(`You pay ${result.cost.toLocaleString()} credits.`);
        }
        set({ gameState: gs });
        return { messages, done: true };
      },

      getActiveQuests: () => {
        const { gameState } = get();
        if (!gameState) return [];
        return getActiveQuests(gameState);
      },

      // -----------------------------------------------------------------------
      // Newspaper
      // -----------------------------------------------------------------------

      getNewspaper: () => {
        const { gameState } = get();
        if (!gameState) return null;

        const curSystem = getCommanderSystem(gameState);
        // Same paper for the same day and system, however often it's opened.
        return withSeededRandom(gameState.days * 1000 + curSystem + 1, () =>
          generateNewspaper(curSystem, gameState.solarSystems, gameState),
        );
      },

      payForNewspaper: () => {
        const { gameState } = get();
        if (!gameState) return false;
        if (gameState.alreadyPaidForNewspaper) return true;
        const price = gameState.difficulty + 1;
        if (spendableOf(gameState) < price) return false;
        set({
          gameState: {
            ...gameState,
            credits: gameState.credits - price,
            alreadyPaidForNewspaper: true,
          },
        });
        return true;
      },

      // -----------------------------------------------------------------------
      // Personnel
      // -----------------------------------------------------------------------

      hireMercenary: (mercIndex) => {
        const { gameState } = get();
        if (!gameState) return false;
        const quarters = Math.min(MAXCREW, shipTypes[gameState.ship.type].crewQuarters);
        const crew = [...gameState.ship.crew];
        if (crew.includes(mercIndex)) return false;
        // Passengers (Jarek, Wild) occupy a crew quarter too.
        const passengers =
          (gameState.jarekStatus === 1 ? 1 : 0) + (gameState.wildStatus === 1 ? 1 : 0);
        const slot = crew.findIndex((c, i) => i < quarters - passengers && c < 0);
        if (slot < 0) return false;
        crew[slot] = mercIndex;
        set({
          gameState: withBuyPrices({
            ...gameState,
            ship: { ...gameState.ship, crew },
          }),
        });
        return true;
      },

      fireMercenary: (crewSlot) => {
        const { gameState } = get();
        if (!gameState || crewSlot <= 0) return;
        const crew = [...gameState.ship.crew];
        if (crewSlot >= crew.length || crew[crewSlot] < 0) return;
        // Remove and shift the remaining crew down (FireMercenary in Merchant.c).
        crew.splice(crewSlot, 1);
        crew.push(-1);
        set({
          gameState: withBuyPrices({
            ...gameState,
            ship: { ...gameState.ship, crew },
          }),
        });
      },

      // -----------------------------------------------------------------------
      // Settings toggles
      // -----------------------------------------------------------------------

      toggleAutoFuel: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, autoFuel: !gameState.autoFuel } });
      },

      toggleAutoRepair: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, autoRepair: !gameState.autoRepair } });
      },

      toggleReserveMoney: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, reserveMoney: !gameState.reserveMoney } });
      },

      togglePriceDifferences: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, priceDifferences: !gameState.priceDifferences } });
      },

      toggleAlwaysInfo: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, alwaysInfo: !gameState.alwaysInfo } });
      },

      toggleAlwaysIgnorePolice: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, alwaysIgnorePolice: !gameState.alwaysIgnorePolice } });
      },

      toggleAlwaysIgnoreTraders: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, alwaysIgnoreTraders: !gameState.alwaysIgnoreTraders } });
      },

      toggleAlwaysIgnorePirates: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, alwaysIgnorePirates: !gameState.alwaysIgnorePirates } });
      },

      toggleAlwaysIgnoreTradeInOrbit: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, alwaysIgnoreTradeInOrbit: !gameState.alwaysIgnoreTradeInOrbit } });
      },

      toggleTextualEncounters: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, textualEncounters: !gameState.textualEncounters } });
      },

      toggleContinuous: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, continuous: !gameState.continuous } });
      },

      toggleAttackFleeing: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, attackFleeing: !gameState.attackFleeing } });
      },

      toggleAutoAttack: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, autoAttack: !gameState.autoAttack } });
      },

      toggleAutoFlee: () => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, autoFlee: !gameState.autoFlee } });
      },

      setLeaveEmpty: (value) => {
        const { gameState } = get();
        if (!gameState) return;
        set({ gameState: { ...gameState, leaveEmpty: value } });
      },

      // -----------------------------------------------------------------------
      // Utility
      // -----------------------------------------------------------------------

      clearMessages: () => {
        set({ messages: [] });
      },

      addMessage: (msg) => {
        set({ messages: [...get().messages, msg] });
      },

      getSpendable: () => {
        const { gameState } = get();
        return gameState ? spendableOf(gameState) : 0;
      },

      getCurrentWorth: () => {
        const { gameState } = get();
        if (!gameState) return 0;
        return calcCurrentWorth(
          gameState.credits,
          gameState.debt,
          gameState.ship,
          gameState.moonBought,
          gameState.buyingPrice,
          gameState.scarabStatus,
        );
      },
      };
    },
    {
      name: 'space-trader-game-store',
      version: 1,
      // v0 only stored { gameState }; the new fields fall back to defaults.
      migrate: (persisted) => persisted as Partial<GameStore>,
      storage: createJSONStorage(() => AsyncStorage),
      // Persist the game plus the in-flight trip (so a game saved mid-warp or
      // mid-encounter resumes there) and the high score table. Messages and
      // the end-of-game summary are transient.
      partialize: (state) => ({
        gameState: state.gameState,
        encounterState: state.encounterState,
        travelClicks: state.travelClicks,
        inTransit: state.inTransit,
        highScores: state.highScores,
      }),
      onRehydrateStorage: () => {
        return () => {
          // Mark as loaded even if reading the save failed, so the title
          // screen never waits forever.
          useGameStore.setState({ isLoaded: true });
        };
      },
    },
  ),
);
