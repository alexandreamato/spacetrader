// =============================================================================
// Space Trader - Zustand Game Store
// A single store that wraps the pure game engine and provides state + actions
// for the React Native UI layer.
// =============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  GameState,
  Ship,
} from '../engine/types';

import {
  CargoSellOperation,
  Difficulty,
  EncounterType,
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
} from '../engine/systems/trading';
import { isCloaked } from '../engine/systems/combat';
import {
  doWarp,
  arrival,
  handleTribbleGrowth,
  canWarp,
} from '../engine/systems/travel';
import {
  determineEncounter,
  getEncounterActions,
  getEncounterText,
  getOpponentLabel,
  isPoliceEncounter,
} from '../engine/systems/encounters';
import type { EncounterResult } from '../engine/systems/encounters';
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
  maxLoan,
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
} from '../engine/systems/quests';
import type { QuestInfo, QuestResult } from '../engine/systems/quests';
import { currentWorth as calcCurrentWorth } from '../engine/systems/scoring';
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
} from '../engine/data';
import { getRandom } from '../engine/utils';
import { totalCargoBays, filledCargoBays } from '../engine/utils/ship-helpers';

// Persistence layer
import {
  saveGameToStorage,
  loadGameFromStorage,
  deleteSavedGame,
} from './persistence';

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

/** Screens the UI can navigate to. */
export type GameScreen =
  | 'title'
  | 'newGame'
  | 'systemInfo'
  | 'galacticChart'
  | 'shortRangeChart'
  | 'buyGoods'
  | 'sellGoods'
  | 'shipyard'
  | 'buyShip'
  | 'buyEquipment'
  | 'sellEquipment'
  | 'personnel'
  | 'bank'
  | 'status'
  | 'quests'
  | 'encounter'
  | 'newspaper'
  | 'specialEvent'
  | 'endGame';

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

  /** Load a saved game from AsyncStorage. Sets isLoaded when complete. */
  loadGame: () => Promise<void>;

  /** Persist the current game state to AsyncStorage. */
  saveGame: () => Promise<void>;

  /** Delete the saved game and reset the store. */
  clearGame: () => Promise<void>;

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

  /** Start a warp to the target system. Returns false if warp is not possible. */
  doWarp: () => boolean;

  /** Process one travel click (check for encounters). Returns true if encounter. */
  processClick: () => boolean;

  /** Process arrival at the destination system. */
  handleArrival: () => void;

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
  buyShip: (shipType: number) => boolean;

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

  // ---------------------------------------------------------------------------
  // Quest actions
  // ---------------------------------------------------------------------------

  /** Process a special event at the current system. */
  handleSpecialEvent: (eventType: number) => QuestResult | null;

  /** Get a list of active quests. */
  getActiveQuests: () => QuestInfo[];

  // ---------------------------------------------------------------------------
  // Newspaper
  // ---------------------------------------------------------------------------

  /** Generate newspaper content for the current system. */
  getNewspaper: () => NewspaperContent | null;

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
            set({ gameState: pod.gameState, encounterState: null, travelClicks: 0 });
            outcome.wentToMain = true;
          } else {
            set({ gameState: gs, encounterState: null });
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
      messages: [],

      // -----------------------------------------------------------------------
      // Game lifecycle
      // -----------------------------------------------------------------------

      newGame: (name, difficulty, pilot, fighter, trader, engineer) => {
        const gs = startNewGame(name, difficulty, pilot, fighter, trader, engineer);
        set({ gameState: gs, encounterState: null, travelClicks: 0, messages: [] });
      },

      loadGame: async () => {
        const gs = await loadGameFromStorage();
        set({ gameState: gs, isLoaded: true, encounterState: null, travelClicks: 0 });
      },

      saveGame: async () => {
        const { gameState } = get();
        if (gameState) {
          await saveGameToStorage(gameState);
        }
      },

      clearGame: async () => {
        await deleteSavedGame();
        set({ gameState: null, encounterState: null, travelClicks: 0, messages: [] });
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
          },
          messages: msgs,
        });
      },

      determinePrices: () => {
        const { gameState } = get();
        if (!gameState) return;

        const curSystem = getCommanderSystem(gameState);
        const { sellPrice } = determinePrices(curSystem, gameState.solarSystems);
        const buyPrice = recalculateBuyPrices(
          curSystem,
          gameState.solarSystems,
          sellPrice,
          gameState.ship,
          gameState.mercenaries,
          gameState.jarekStatus,
          gameState.policeRecordScore,
          gameState.difficulty,
        );

        set({
          gameState: {
            ...gameState,
            sellPrice,
            buyPrice,
          },
        });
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

      doWarp: () => {
        const { gameState } = get();
        if (!gameState) return false;

        const curSystem = getCommanderSystem(gameState);
        if (!canWarp(
          gameState.ship,
          curSystem,
          gameState.warpSystem,
          gameState.solarSystems,
          gameState.wormholes,
        )) {
          return false;
        }

        const result = doWarp(gameState);

        if (result.error) {
          set({ messages: [...get().messages, result.error] });
          return false;
        }

        set({
          gameState: result.state,
          travelClicks: result.state.clicks,
          messages: result.messages,
          encounterState: null,
        });

        return true;
      },

      processClick: () => {
        const { gameState, travelClicks } = get();
        if (!gameState || travelClicks <= 0) return false;

        const newClicks = travelClicks - 1;

        // Determine if an encounter occurs at this click
        const curWorth = get().getCurrentWorth();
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

          const actions = getEncounterActions(encounter.encounterType);
          const destSystemName = solarSystemNames[
            gameState.solarSystems[gameState.warpSystem].nameIndex
          ];
          const playerEngSkill = getEngineerSkill(gameState);
          // Approximate opponent engineer skill from mercenaries array slot 31
          const oppEngSkill = updatedGs.mercenaries.length > 31
            ? updatedGs.mercenaries[31].engineer : 3;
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

        set({ travelClicks: newClicks });
        return false;
      },

      handleArrival: () => {
        const { gameState } = get();
        if (!gameState) return;

        let updatedState = arrival(gameState);

        // Handle tribble growth on arrival
        const tribbleResult = handleTribbleGrowth(updatedState.ship, updatedState.difficulty);
        updatedState = {
          ...updatedState,
          ship: tribbleResult.ship,
        };

        // Determine prices at the new system
        const curSystem = getCommanderSystem(updatedState);
        const { sellPrice } = determinePrices(curSystem, updatedState.solarSystems);
        const newBuyPrice = recalculateBuyPrices(
          curSystem,
          updatedState.solarSystems,
          sellPrice,
          updatedState.ship,
          updatedState.mercenaries,
          updatedState.jarekStatus,
          updatedState.policeRecordScore,
          updatedState.difficulty,
        );

        updatedState = {
          ...updatedState,
          sellPrice,
          buyPrice: newBuyPrice,
        };

        const msgs = [...get().messages, ...tribbleResult.messages];

        set({
          gameState: updatedState,
          travelClicks: 0,
          encounterState: null,
          messages: msgs,
        });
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
        const oppEngSkill = gameState && gameState.mercenaries.length > 31
          ? gameState.mercenaries[31].engineer : 3;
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

        const trans = attackTransition(
          encounterState.type,
          gameState.policeRecordScore,
          gameState.reputationScore,
          encounterState.opponent,
          gameState.newsEvents,
        );

        const oppCrew = gameState.mercenaries.length > 31
          ? gameState.mercenaries[31]
          : { pilot: 3, fighter: 3, engineer: 3 };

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

        const oppCrew = gameState.mercenaries.length > 31
          ? gameState.mercenaries[31]
          : { pilot: 3, fighter: 3, engineer: 3 };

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
            gameState: arrest.gameState,
            encounterState: null,
            travelClicks: 0,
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
            gameState: arrest.gameState,
            encounterState: null,
            travelClicks: 0,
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
        const delta = encounterState.type >= 20 && encounterState.type <= 29
          ? PLUNDERTRADERSCORE
          : PLUNDERPIRATESCORE;
        set({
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
            gameState: arrest.gameState,
            encounterState: null,
            travelClicks: 0,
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
            opponent.cargo[itemIndex] = traded;
            credits += traded * price;
          }
        }

        set({
          encounterState: { ...encounterState, opponent },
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

      buyShip: (shipType) => {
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
        );

        if (!result) return false;

        set({
          gameState: {
            ...gameState,
            ship: result.ship,
            credits: result.credits,
            buyingPrice: result.buyingPrice,
            scarabStatus: result.scarabStatus,
            escapePod: false,
            insurance: false,
            noClaim: 0,
          },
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

        const result = buyEscapePod(gameState.credits, gameState.escapePod);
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

      // -----------------------------------------------------------------------
      // Quests
      // -----------------------------------------------------------------------

      handleSpecialEvent: (eventType) => {
        const { gameState } = get();
        if (!gameState) return null;

        const result = handleSpecialEvent(eventType, gameState);
        if (!result) return null;

        // Apply the state changes returned by the quest system
        const updatedGs = { ...gameState, ...result.stateChanges };

        set({
          gameState: updatedGs,
          messages: [...get().messages, ...result.messages],
        });

        return result;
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
        return generateNewspaper(curSystem, gameState.solarSystems, gameState);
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
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist the gameState -- transient UI state should not be persisted
      partialize: (state) => ({
        gameState: state.gameState,
      }),
      onRehydrateStorage: () => {
        return (_state, error) => {
          if (!error) {
            // Mark as loaded after rehydration completes
            useGameStore.setState({ isLoaded: true });
          }
        };
      },
    },
  ),
);
