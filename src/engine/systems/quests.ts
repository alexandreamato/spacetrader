// =============================================================================
// Space Trader - TypeScript Port
// Quest / Special Event System
// Ported from SpecialEvent.c and QuestEvent.c
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  GameState,
  CrewMember,
  SolarSystem,
  SpecialEventType,
  ShieldType,
  GadgetType,
  WeaponType,
  TradeItemType,
  SkillType,
} from '../types';

import {
  specialEvents,
  solarSystemNames,
  shipTypes,
  shields,
  MAXTRADEITEM,
  MAXSOLARSYSTEM,
  MAXCREWMEMBER,
  MAXSKILL,
  COSTMOON,
  CLEANSCORE,
  DUBIOUSSCORE,
  AVERAGEREP,
  ACAMARSYSTEM,
  BARATASSYSTEM,
  DALEDSYSTEM,
  DEVIDIASYSTEM,
  GEMULONSYSTEM,
  JAPORISYSTEM,
  KRAVATSYSTEM,
  MELINASYSTEM,
  NIXSYSTEM,
  OGSYSTEM,
  REGULASSYSTEM,
  UTOPIASYSTEM,
  ZALKONSYSTEM,
  UPGRADEDHULL,
} from '../data';

import { getRandom } from '../utils';
import {
  hasWeapon,
  totalCargoBays,
  filledCargoBays,
  getFirstEmptySlot,
  getHullStrength,
  getFuelTanks,
} from '../utils/ship-helpers';
import { increaseRandomSkill } from './skills';
import { recalculateBuyPrices } from './trading';
import { currentWorth } from './scoring';

// =============================================================================
// Interfaces
// =============================================================================

export interface QuestResult {
  /** Dialog messages to show to the player */
  messages: string[];
  /** State modifications to apply to GameState */
  stateChanges: Partial<GameState>;
  /** Whether the quest/event is now complete */
  questComplete: boolean;
  /** Whether the player must confirm (Yes/No dialog) before the event proceeds */
  requiresConfirmation: boolean;
  /** Positive = costs credits, negative = rewards credits */
  cost: number;
  /**
   * If true, the event was blocked (not enough bays, no slots, etc.) and the
   * system's special should NOT be cleared.
   */
  blocked: boolean;
  /**
   * If set, the current system's special should be changed to this value
   * instead of being cleared. Used for chained events (e.g., DRAGONFLY_DESTROYED
   * chains to INSTALL_LIGHTNING_SHIELD).
   */
  chainToEvent?: number;
  /** MOON_BOUGHT accepted: the game ends with the moon retirement (C: UtopiaForm). */
  retireToMoon?: boolean;
}

export interface QuestInfo {
  /** The quest title for the quest log */
  title: string;
  /** Current status description */
  description: string;
  /** Name of the target system, if applicable */
  system?: string;
}

// =============================================================================
// Check if an Event Can Be Triggered (canDoEvent)
// =============================================================================

/**
 * Determines whether a given special event type can currently be triggered
 * based on the game state. Faithfully ported from DrawSystemInformationForm()
 * in SystemInfoEvent.c, which hides the Special button when conditions are
 * not met.
 *
 * Also enforces the "max 3 open quests" limit for new quest-starting events
 * (from original: if OpenQ > 3, new quest events are hidden).
 */
export function canDoEvent(eventType: number, state: GameState): boolean {
  if (eventType < 0) return false;

  if (isEventHidden(eventType, state)) return false;

  // For new quest-starting events, enforce the max open quests limit
  // (C: else if (OpenQ > 3 && ...) hide).
  if (countOpenQuests(state) > 3) {
    const questStartingEvents: number[] = [
      SpecialEventType.TRIBBLE,
      SpecialEventType.SPACE_MONSTER,
      SpecialEventType.DRAGONFLY_QUEST,
      SpecialEventType.JAPORI_DISEASE,
      SpecialEventType.ALIEN_ARTIFACT,
      SpecialEventType.AMBASSADOR_JAREK,
      SpecialEventType.ALIEN_INVASION,
      SpecialEventType.EXPERIMENT,
      SpecialEventType.TRANSPORT_WILD,
      SpecialEventType.GET_REACTOR,
      SpecialEventType.SCARAB_QUEST,
    ];
    if (questStartingEvents.includes(eventType)) {
      return false;
    }
  }

  return true;
}

/**
 * The first half of the visibility test in DrawSystemInformationForm()
 * (SystemInfoEvent.c): event-specific prerequisites.
 */
function isEventHidden(eventType: number, state: GameState): boolean {
  switch (eventType) {
    case SpecialEventType.BUY_TRIBBLE:
      return state.ship.tribbles <= 0;
    case SpecialEventType.ERASE_RECORD:
      return state.policeRecordScore >= DUBIOUSSCORE;
    case SpecialEventType.CARGO_FOR_SALE:
      return filledCargoBays(state.ship) >
        totalCargoBays(state.ship, state.japoriDiseaseStatus, state.reactorStatus) - 3;
    case SpecialEventType.DRAGONFLY_QUEST:
    case SpecialEventType.ALIEN_ARTIFACT:
    case SpecialEventType.AMBASSADOR_JAREK:
    case SpecialEventType.EXPERIMENT:
      return state.policeRecordScore < DUBIOUSSCORE;
    case SpecialEventType.JAPORI_DISEASE:
      return state.policeRecordScore < DUBIOUSSCORE || state.japoriDiseaseStatus !== 0;
    case SpecialEventType.TRANSPORT_WILD:
      return state.policeRecordScore >= DUBIOUSSCORE;
    case SpecialEventType.GET_REACTOR:
      return state.policeRecordScore >= DUBIOUSSCORE ||
        state.reputationScore < AVERAGEREP ||
        state.reactorStatus !== 0;
    case SpecialEventType.REACTOR_DELIVERED:
      return !(state.reactorStatus > 0 && state.reactorStatus < 21);
    case SpecialEventType.MONSTER_KILLED:
      return state.monsterStatus < 2;
    case SpecialEventType.EXPERIMENT_STOPPED:
      return !(state.experimentStatus >= 1 && state.experimentStatus < 12);
    case SpecialEventType.FLY_BARATAS:
      return state.dragonflyStatus < 1;
    case SpecialEventType.FLY_MELINA:
      return state.dragonflyStatus < 2;
    case SpecialEventType.FLY_REGULAS:
      return state.dragonflyStatus < 3;
    case SpecialEventType.DRAGONFLY_DESTROYED:
      return state.dragonflyStatus < 5;
    case SpecialEventType.SCARAB_QUEST:
      return state.reputationScore < AVERAGEREP || state.scarabStatus !== 0;
    case SpecialEventType.SCARAB_DESTROYED:
    case SpecialEventType.GET_HULL_UPGRADED:
      return state.scarabStatus !== 2;
    case SpecialEventType.MEDICINE_DELIVERY:
      return state.japoriDiseaseStatus !== 1;
    case SpecialEventType.ARTIFACT_DELIVERY:
      return !state.artifactOnBoard;
    case SpecialEventType.JAREK_GETS_OUT:
      return state.jarekStatus !== 1;
    case SpecialEventType.WILD_GETS_OUT:
      return state.wildStatus !== 1;
    case SpecialEventType.GEMULON_RESCUED:
      return !(state.invasionStatus >= 1 && state.invasionStatus <= 7);
    case SpecialEventType.MOON_FOR_SALE:
      return state.moonBought ||
        currentWorth(
          state.credits, state.debt, state.ship, state.moonBought,
          state.buyingPrice, state.scarabStatus,
        ) < Math.trunc((COSTMOON * 4) / 5);
    case SpecialEventType.MOON_BOUGHT:
      return !state.moonBought;
    default:
      return false;
  }
}

/**
 * Price of each special event (positive = cost, negative = reward), from the
 * SpecialEvent table in Global.c. Kept here because index 9 (TRIBBLE, the
 * merchant prince selling a tribble for 1000) and 11 (BUYTRIBBLE, free) are
 * swapped in the data table.
 */
const EVENT_PRICE: number[] = [
  0, 0, 0, 0, -15000, 0, 0, COSTMOON, 3000, 1000, 5000, 0, 0, 0, 1000, 0, 0,
  -1000, -20000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

/** JustAMessage flag of each special event (Global.c): OK button vs Yes/No. */
const EVENT_JUST_A_MESSAGE: boolean[] = [
  true, true, true, true, true, true, false, false, false, false, false, false,
  true, true, false, false, false, true, true, false, false, true, true, false,
  true, false, false, false, true, false, true, true, true, true, true, true, true,
];

/** Price of a special event (positive = cost, negative = reward). */
export function getEventPrice(eventType: number): number {
  return EVENT_PRICE[eventType] ?? 0;
}

/** Whether the event is only a message (OK button) rather than a Yes/No choice. */
export function isEventJustAMessage(eventType: number): boolean {
  return EVENT_JUST_A_MESSAGE[eventType] ?? true;
}

// =============================================================================
// Handle Special Events
// =============================================================================

/**
 * Processes a special event when the player visits a system containing it.
 * Returns a QuestResult describing what messages to show, state changes
 * to apply, and whether player confirmation is needed.
 *
 * Faithfully ported from SpecialEvent.c - SpecialEventFormHandleEvent.
 * The caller is responsible for:
 *   - Checking credits >= cost before applying
 *   - Deducting cost from credits
 *   - Clearing system.special = -1 when !blocked && !chainToEvent
 *   - Setting system.special = chainToEvent when chainToEvent is set
 */
export function handleSpecialEvent(
  eventType: number,
  state: GameState,
): QuestResult {
  const eventData = specialEvents[eventType];
  const defaultResult: QuestResult = {
    messages: eventData ? [eventData.questString] : [],
    stateChanges: {},
    questComplete: false,
    requiresConfirmation: !isEventJustAMessage(eventType),
    cost: getEventPrice(eventType),
    blocked: false,
  };

  switch (eventType) {
    // =========================================================================
    // GET_REACTOR (26) - from original: must check cargo space & Wild conflict
    // =========================================================================
    case SpecialEventType.GET_REACTOR: {
      if (filledCargoBays(state.ship) >
        totalCargoBays(state.ship, state.japoriDiseaseStatus, state.reactorStatus) - 15) {
        return {
          ...defaultResult,
          messages: ["You don't have enough empty cargo bays to carry the reactor."],
          blocked: true,
        };
      }
      // If Wild is aboard, he will refuse to stay (handled by UI layer as a
      // confirmation dialog). For the engine, we note the conflict.
      if (state.wildStatus === 1) {
        return {
          ...defaultResult,
          messages: [
            "Jonathan Wild refuses to stay on a ship with an unstable reactor. " +
            "You must choose between Wild and the reactor.",
          ],
          requiresConfirmation: true,
          // C: if the player says goodbye to Wild, WildStatus = 0, then the
          // reactor is taken on board.
          stateChanges: { reactorStatus: 1, wildStatus: 0 },
        };
      }
      return {
        ...defaultResult,
        messages: [
          "Henry Morgan wants you to deliver an unstable reactor to Nix. " +
          "The reactor will take up cargo space and slowly decay. Will you do it?",
        ],
        stateChanges: { reactorStatus: 1 },
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // REACTOR_DELIVERED (31) - chains to GET_SPECIAL_LASER
    // =========================================================================
    case SpecialEventType.REACTOR_DELIVERED:
      return {
        ...defaultResult,
        messages: [
          "Henry Morgan takes the reactor. He is very pleased and tells you to come " +
          "back for your special laser.",
        ],
        stateChanges: { reactorStatus: 21 },
        chainToEvent: SpecialEventType.GET_SPECIAL_LASER,
      };

    // =========================================================================
    // MONSTER_KILLED (4) - just collect bounty
    // =========================================================================
    case SpecialEventType.MONSTER_KILLED:
      return {
        ...defaultResult,
        messages: [
          "We thank you for destroying the space monster that has been terrorizing " +
          "the traders near Acamar. As a token of our gratitude, we award you 15,000 credits.",
        ],
        // C does not change MonsterStatus here (it stays 2).
        cost: -15000,
        questComplete: true,
      };

    // =========================================================================
    // SCARAB_QUEST (28) - start scarab quest
    // =========================================================================
    case SpecialEventType.SCARAB_QUEST:
      return {
        ...defaultResult,
        messages: [
          "A stolen experimental ship called the Scarab has been spotted at the exit to " +
          "a wormhole. The authorities want it destroyed!",
        ],
        stateChanges: { scarabStatus: 1 },
      };

    // =========================================================================
    // SCARAB_DESTROYED (30) - chains to GET_HULL_UPGRADED
    // =========================================================================
    case SpecialEventType.SCARAB_DESTROYED:
      return {
        ...defaultResult,
        messages: [
          "The notorious Scarab has been destroyed! Captain Renwick thanks you personally.",
        ],
        stateChanges: { scarabStatus: 2 },
        chainToEvent: SpecialEventType.GET_HULL_UPGRADED,
      };

    // =========================================================================
    // GET_HULL_UPGRADED (29) - add 50 to hull, scarabStatus = 3
    // =========================================================================
    case SpecialEventType.GET_HULL_UPGRADED:
      return {
        ...defaultResult,
        messages: [
          "The technicians upgrade your hull for free as thanks for destroying the Scarab!",
        ],
        stateChanges: {
          ship: { ...state.ship, hull: state.ship.hull + UPGRADEDHULL },
          scarabStatus: 3,
        },
        questComplete: true,
      };

    // =========================================================================
    // EXPERIMENT (24) - start experiment quest
    // =========================================================================
    case SpecialEventType.EXPERIMENT:
      return {
        ...defaultResult,
        messages: [
          "While docked, you overhear scientists talking about a dangerous experiment " +
          "at the Daled system. Go there and warn them to stop!",
        ],
        stateChanges: { experimentStatus: 1 },
        requiresConfirmation: true,
      };

    // =========================================================================
    // EXPERIMENT_STOPPED (34) - experiment stopped, get super warp
    // =========================================================================
    case SpecialEventType.EXPERIMENT_STOPPED:
      return {
        ...defaultResult,
        messages: [
          "You warned the scientists at Daled just in time! The dangerous experiment " +
          "has been cancelled. As a reward, you are given a portable singularity device.",
        ],
        stateChanges: {
          experimentStatus: 13,
          canSuperWarp: true,
        },
        questComplete: true,
      };

    // =========================================================================
    // EXPERIMENT_NOT_STOPPED (35) - too late
    // =========================================================================
    case SpecialEventType.EXPERIMENT_NOT_STOPPED:
      return {
        ...defaultResult,
        messages: [
          "You arrived too late! The experiment has created a dangerous singularity " +
          "near Daled. Space-time fabric rips may appear when you travel!",
        ],
        // C changes nothing here: ExperimentStatus must stay 12, otherwise
        // the fabric rip (which requires status 12) would be switched off.
        questComplete: true,
      };

    // =========================================================================
    // ARTIFACT_DELIVERY (18) - deliver artifact, get 20000
    // =========================================================================
    case SpecialEventType.ARTIFACT_DELIVERY:
      return {
        ...defaultResult,
        messages: [
          "Professor Berger is delighted to receive the alien artifact. " +
          "As a reward, he gives you 20,000 credits.",
        ],
        stateChanges: { artifactOnBoard: false },
        cost: -20000,
        questComplete: true,
      };

    // =========================================================================
    // ALIEN_ARTIFACT (19) - pick up artifact
    // =========================================================================
    case SpecialEventType.ALIEN_ARTIFACT:
      return {
        ...defaultResult,
        messages: [
          "A mysterious alien artifact is for sale at this port. Professor Berger " +
          "at some hi-tech system is very interested in it.",
        ],
        stateChanges: { artifactOnBoard: true },
        requiresConfirmation: true,
      };

    // =========================================================================
    // DRAGONFLY progression: FLY_BARATAS (1), FLY_MELINA (2), FLY_REGULAS (3)
    // =========================================================================
    case SpecialEventType.FLY_BARATAS:
      return {
        ...defaultResult,
        messages: ["A strange ship has been spotted in the Baratas system."],
        stateChanges: { dragonflyStatus: state.dragonflyStatus + 1 },
      };

    case SpecialEventType.FLY_MELINA:
      return {
        ...defaultResult,
        messages: ["A weird looking ship has been seen in the Melina system."],
        stateChanges: { dragonflyStatus: state.dragonflyStatus + 1 },
      };

    case SpecialEventType.FLY_REGULAS:
      return {
        ...defaultResult,
        messages: ["A lightning ship has been seen in the Regulas system."],
        stateChanges: { dragonflyStatus: state.dragonflyStatus + 1 },
      };

    // =========================================================================
    // DRAGONFLY_DESTROYED (0) - chains to INSTALL_LIGHTNING_SHIELD
    // =========================================================================
    case SpecialEventType.DRAGONFLY_DESTROYED:
      return {
        ...defaultResult,
        messages: [
          "This is very strange. A tiny little ship, trying to hamper you. " +
          "When you return to Zalkon, you'll find out what's the matter.",
        ],
        chainToEvent: SpecialEventType.INSTALL_LIGHTNING_SHIELD,
      };

    // =========================================================================
    // GEMULON_RESCUED (33) - chains to GET_FUEL_COMPACTOR
    // =========================================================================
    case SpecialEventType.GEMULON_RESCUED:
      return {
        ...defaultResult,
        messages: [
          "You arrived at Gemulon in time to warn them about the alien invasion! " +
          "The people prepare their defenses. You are hailed as a hero!",
        ],
        stateChanges: { invasionStatus: 0 },
        chainToEvent: SpecialEventType.GET_FUEL_COMPACTOR,
      };

    // =========================================================================
    // MEDICINE_DELIVERY (5) - complete Japori quest, increase 2 random skills
    // =========================================================================
    case SpecialEventType.MEDICINE_DELIVERY: {
      const commander = state.mercenaries[0];
      const { commander: cmd1 } = increaseRandomSkill(commander);
      const { commander: cmd2 } = increaseRandomSkill(cmd1);
      const updatedMercenaries = [...state.mercenaries];
      updatedMercenaries[0] = cmd2;

      return {
        ...defaultResult,
        messages: [
          "Thank you for delivering the medicine to Japori! The people of this " +
          "system are very grateful. Your skills have improved from the experience.",
        ],
        stateChanges: {
          japoriDiseaseStatus: 2,
          mercenaries: updatedMercenaries,
        },
        questComplete: true,
      };
    }

    // =========================================================================
    // MOON_FOR_SALE (7) - buy moon for 500000
    // =========================================================================
    case SpecialEventType.MOON_FOR_SALE:
      return {
        ...defaultResult,
        messages: [
          "There is a habitable moon for sale in the Utopia system. " +
          "The price is 500,000 credits. Do you wish to buy it?",
        ],
        stateChanges: { moonBought: true },
        cost: COSTMOON,
        requiresConfirmation: true,
      };

    // =========================================================================
    // MOON_BOUGHT (6) - end game trigger (retire to moon)
    // =========================================================================
    case SpecialEventType.MOON_BOUGHT:
      return {
        ...defaultResult,
        messages: [
          "You have retired to your own moon in the Utopia system. " +
          "Congratulations!",
        ],
        stateChanges: { moonBought: true },
        questComplete: true,
        retireToMoon: true,
      };

    // =========================================================================
    // SKILL_INCREASE (8) - increase random skill for 3000
    // =========================================================================
    case SpecialEventType.SKILL_INCREASE: {
      const commander = state.mercenaries[0];
      const { skill, commander: updatedCommander } = increaseRandomSkill(commander);
      const skillNames = ['piloting', 'fighting', 'trading', 'engineering'];
      const skillName = skill >= 0 ? skillNames[skill] : 'unknown';

      const updatedMercenaries = [...state.mercenaries];
      updatedMercenaries[0] = updatedCommander;

      return {
        ...defaultResult,
        messages: [
          skill >= 0
            ? `The alien increases your ${skillName} skill.`
            : "All your skills are already at their maximum level.",
        ],
        stateChanges: { mercenaries: updatedMercenaries },
        cost: 3000,
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // TRIBBLE (9) - sell tribbles (note: in the original, TRIBBLE=9 is the
    // "buy tribble" event and BUYTRIBBLE=11 is the "sell tribbles" event.
    // The naming is confusingly swapped.)
    // =========================================================================
    case SpecialEventType.TRIBBLE: {
      const updatedShip = { ...state.ship, tribbles: 1 };
      return {
        ...defaultResult,
        messages: [
          "A strange merchant offers you a cute, furry tribble for a very low price.",
        ],
        stateChanges: { ship: updatedShip },
        cost: 1000,
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // BUY_TRIBBLE (11) - alien buys your tribbles
    // =========================================================================
    case SpecialEventType.BUY_TRIBBLE: {
      if (state.ship.tribbles <= 0) {
        return {
          ...defaultResult,
          messages: ["You have no tribbles to sell."],
          blocked: true,
        };
      }
      const payment = Math.floor(state.ship.tribbles / 2);
      const updatedShip = { ...state.ship, tribbles: 0 };
      return {
        ...defaultResult,
        messages: [
          `The alien beams over your tribbles and pays you ${payment} credits.`,
        ],
        stateChanges: { ship: updatedShip },
        cost: -payment,
        questComplete: true,
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // ERASE_RECORD (10) - clean police record for 5000
    // =========================================================================
    case SpecialEventType.ERASE_RECORD:
      return {
        ...defaultResult,
        messages: [
          "A hacker can erase your police record for 5,000 credits. " +
          "Do you want to hire him?",
        ],
        // C: RecalculateSellPrices() removes the 10% criminal markdown.
        stateChanges: {
          policeRecordScore: CLEANSCORE,
          sellPrice: state.sellPrice.map((p) => Math.trunc((p * 100) / 90)),
        },
        cost: 5000,
        requiresConfirmation: true,
      };

    // =========================================================================
    // SPACE_MONSTER (12) - start monster quest
    // =========================================================================
    case SpecialEventType.SPACE_MONSTER: {
      // Clear all other SPACE_MONSTER specials from other systems
      const updatedSystems = state.solarSystems.map((sys, i) => {
        if (sys.special === SpecialEventType.SPACE_MONSTER) {
          return { ...sys, special: -1 };
        }
        return sys;
      });
      return {
        ...defaultResult,
        messages: [
          "A huge space monster has been sighted near Acamar! " +
          "Destroy it and you will be rewarded.",
        ],
        stateChanges: {
          monsterStatus: 1,
          solarSystems: updatedSystems,
        },
      };
    }

    // =========================================================================
    // DRAGONFLY_QUEST (13) - start dragonfly quest
    // =========================================================================
    case SpecialEventType.DRAGONFLY_QUEST: {
      // Clear all other DRAGONFLY specials from other systems
      const updatedSystems = state.solarSystems.map((sys) => {
        if (sys.special === SpecialEventType.DRAGONFLY_QUEST) {
          return { ...sys, special: -1 };
        }
        return sys;
      });
      return {
        ...defaultResult,
        messages: [
          "A small but very powerful ship called a Dragonfly has been terrorizing " +
          "the spacelanes near Baratas. Go destroy it!",
        ],
        stateChanges: {
          dragonflyStatus: 1,
          solarSystems: updatedSystems,
        },
      };
    }

    // =========================================================================
    // AMBASSADOR_JAREK (20) - take Jarek aboard
    // =========================================================================
    case SpecialEventType.AMBASSADOR_JAREK: {
      const crewQuarters = shipTypes[state.ship.type].crewQuarters;
      if (state.ship.crew[crewQuarters - 1] >= 0) {
        return {
          ...defaultResult,
          messages: [
            "You don't have any quarters available for Ambassador Jarek.",
          ],
          blocked: true,
        };
      }
      return {
        ...defaultResult,
        messages: [
          "Ambassador Jarek has been taken on board. Deliver him to Devidia.",
        ],
        stateChanges: { jarekStatus: 1 },
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // TRANSPORT_WILD (25) - take Wild aboard
    // =========================================================================
    case SpecialEventType.TRANSPORT_WILD: {
      const crewQuarters = shipTypes[state.ship.type].crewQuarters;
      if (state.ship.crew[crewQuarters - 1] >= 0) {
        return {
          ...defaultResult,
          messages: [
            "You don't have any quarters available for Jonathan Wild.",
          ],
          blocked: true,
        };
      }
      // Wild requires at least a beam laser
      if (!hasWeapon(state.ship, WeaponType.BEAM_LASER, false)) {
        return {
          ...defaultResult,
          messages: [
            "Jonathan Wild won't get on a ship that isn't armed with at least a beam laser.",
          ],
          blocked: true,
        };
      }
      // Wild won't board if reactor is active
      if (state.reactorStatus > 0 && state.reactorStatus < 21) {
        return {
          ...defaultResult,
          messages: [
            "Jonathan Wild is too afraid of the unstable reactor to board your ship.",
          ],
          blocked: true,
        };
      }
      return {
        ...defaultResult,
        messages: [
          "Jonathan Wild has been taken on board. Deliver him to Kravat.",
        ],
        stateChanges: { wildStatus: 1 },
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // ALIEN_INVASION (21) - start invasion quest
    // =========================================================================
    case SpecialEventType.ALIEN_INVASION:
      return {
        ...defaultResult,
        messages: [
          "You hear rumors that aliens are planning to invade the Gemulon system! " +
          "You must warn them before it's too late!",
        ],
        stateChanges: { invasionStatus: 1 },
        requiresConfirmation: true,
      };

    // =========================================================================
    // GEMULON_INVADED (22) - too late, Gemulon fell
    // =========================================================================
    case SpecialEventType.GEMULON_INVADED:
      return {
        ...defaultResult,
        messages: [
          "Alas, Gemulon has been invaded by aliens. The system has fallen.",
        ],
        stateChanges: { invasionStatus: 8 },
        questComplete: true,
      };

    // =========================================================================
    // JAREK_GETS_OUT (32) - Jarek delivered
    // =========================================================================
    case SpecialEventType.JAREK_GETS_OUT:
      return {
        ...defaultResult,
        messages: [
          "Ambassador Jarek has been safely delivered to the Devidia system. " +
          "He thanks you warmly for the passage.",
        ],
        // C: RecalculateBuyPrices() -- Jarek's haggling computer improves trading.
        stateChanges: {
          jarekStatus: 2,
          buyPrice: recalculateBuyPrices(
            state.mercenaries[0].curSystem, state.solarSystems, state.sellPrice,
            state.ship, state.mercenaries, 2, state.policeRecordScore, state.difficulty,
          ),
        },
        questComplete: true,
      };

    // =========================================================================
    // WILD_GETS_OUT (36) - Wild delivered to Kravat
    // =========================================================================
    case SpecialEventType.WILD_GETS_OUT: {
      // Zeethibal becomes available as mercenary at Kravat.
      // Zeethibal has 10 in player's lowest skill, 8 in next lowest, 5 elsewhere.
      const updatedMercenaries = [...state.mercenaries];
      const commander = updatedMercenaries[0];

      // Build Zeethibal's stats
      const zeethibal: CrewMember = {
        nameIndex: MAXCREWMEMBER - 1,
        pilot: 5,
        fighter: 5,
        trader: 5,
        engineer: 5,
        curSystem: KRAVATSYSTEM,
      };

      // Find 1st and 2nd lowest skills of the commander
      const skills: { type: SkillType; value: number }[] = [
        { type: SkillType.PILOT, value: commander.pilot },
        { type: SkillType.FIGHTER, value: commander.fighter },
        { type: SkillType.TRADER, value: commander.trader },
        { type: SkillType.ENGINEER, value: commander.engineer },
      ];
      skills.sort((a, b) => a.value - b.value);

      // Set 10 for lowest skill, 8 for second lowest
      switch (skills[0].type) {
        case SkillType.PILOT: zeethibal.pilot = 10; break;
        case SkillType.FIGHTER: zeethibal.fighter = 10; break;
        case SkillType.TRADER: zeethibal.trader = 10; break;
        case SkillType.ENGINEER: zeethibal.engineer = 10; break;
      }
      switch (skills[1].type) {
        case SkillType.PILOT: zeethibal.pilot = 8; break;
        case SkillType.FIGHTER: zeethibal.fighter = 8; break;
        case SkillType.TRADER: zeethibal.trader = 8; break;
        case SkillType.ENGINEER: zeethibal.engineer = 8; break;
      }

      // Place Zeethibal at index MAXCREWMEMBER-1 (index 30)
      if (updatedMercenaries.length > MAXCREWMEMBER - 1) {
        updatedMercenaries[MAXCREWMEMBER - 1] = zeethibal;
      }

      // If police record is below clean, bump it up
      const newPoliceRecord = state.policeRecordScore < CLEANSCORE
        ? CLEANSCORE
        : state.policeRecordScore;

      return {
        ...defaultResult,
        messages: [
          "Jonathan Wild has been delivered to the authorities at Kravat. " +
          "They will deal with him from here.",
        ],
        stateChanges: {
          wildStatus: 2,
          mercenaries: updatedMercenaries,
          policeRecordScore: newPoliceRecord,
        },
        questComplete: true,
      };
    }

    // =========================================================================
    // CARGO_FOR_SALE (14) - sealed cargo canisters
    // =========================================================================
    case SpecialEventType.CARGO_FOR_SALE: {
      const cargoType = getRandom(MAXTRADEITEM);
      const updatedShip = { ...state.ship, cargo: [...state.ship.cargo] };
      updatedShip.cargo[cargoType] += 3;

      // Also update the buyingPrice to track cost basis
      const updatedBuyingPrice = [...state.buyingPrice];
      updatedBuyingPrice[cargoType] += getEventPrice(SpecialEventType.CARGO_FOR_SALE);

      return {
        ...defaultResult,
        messages: [
          "A merchant is selling sealed cargo canisters at a bargain price. " +
          "Do you want to buy them for 1,000 credits?",
        ],
        stateChanges: {
          ship: updatedShip,
          buyingPrice: updatedBuyingPrice,
        },
        cost: 1000,
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // INSTALL_LIGHTNING_SHIELD (15)
    // =========================================================================
    case SpecialEventType.INSTALL_LIGHTNING_SHIELD: {
      const newShip = {
        ...state.ship,
        shield: [...state.ship.shield],
        shieldStrength: [...state.ship.shieldStrength],
      };
      const slot = getFirstEmptySlot(shipTypes[newShip.type].shieldSlots, newShip.shield);

      if (slot < 0) {
        return {
          ...defaultResult,
          messages: [
            "You don't have an empty shield slot to install the lightning shield. " +
            "You need to sell a shield first.",
          ],
          blocked: true,
        };
      }

      newShip.shield[slot] = ShieldType.LIGHTNING_SHIELD;
      newShip.shieldStrength[slot] = shields[ShieldType.LIGHTNING_SHIELD].power;
      return {
        ...defaultResult,
        messages: [
          "A lightning shield has been installed on your ship!",
        ],
        stateChanges: { ship: newShip },
        questComplete: true,
      };
    }

    // =========================================================================
    // GET_SPECIAL_LASER (27) - install Morgan's laser
    // =========================================================================
    case SpecialEventType.GET_SPECIAL_LASER: {
      const newShip = { ...state.ship, weapon: [...state.ship.weapon] };
      const slot = getFirstEmptySlot(shipTypes[newShip.type].weaponSlots, newShip.weapon);

      if (slot < 0) {
        return {
          ...defaultResult,
          messages: [
            "You don't have an empty weapon slot to install Morgan's laser. " +
            "You need to sell a weapon first.",
          ],
          blocked: true,
        };
      }

      newShip.weapon[slot] = WeaponType.MORGAN_LASER;
      return {
        ...defaultResult,
        messages: [
          "Henry Morgan installs his special laser on your ship!",
        ],
        stateChanges: { ship: newShip },
        questComplete: true,
      };
    }

    // =========================================================================
    // GET_FUEL_COMPACTOR (23) - install fuel compactor
    // =========================================================================
    case SpecialEventType.GET_FUEL_COMPACTOR: {
      const newShip = {
        ...state.ship,
        gadget: [...state.ship.gadget],
      };
      const slot = getFirstEmptySlot(shipTypes[newShip.type].gadgetSlots, newShip.gadget);

      if (slot < 0) {
        return {
          ...defaultResult,
          messages: [
            "You don't have an empty gadget slot to install the fuel compactor. " +
            "You need to sell a gadget first.",
          ],
          blocked: true,
        };
      }

      newShip.gadget[slot] = GadgetType.FUEL_COMPACTOR;
      // With fuel compactor, refill fuel to new max
      newShip.fuel = getFuelTanks(newShip);

      return {
        ...defaultResult,
        messages: [
          "Captain Renwick thanks you for destroying the Scarab. " +
          "As a reward, he installs a fuel compactor on your ship!",
        ],
        stateChanges: { ship: newShip },
        questComplete: true,
      };
    }

    // =========================================================================
    // JAPORI_DISEASE (16) - pick up medicine
    // =========================================================================
    case SpecialEventType.JAPORI_DISEASE: {
      if (filledCargoBays(state.ship) >
        totalCargoBays(state.ship, state.japoriDiseaseStatus, state.reactorStatus) - 10) {
        return {
          ...defaultResult,
          messages: [
            "You don't have enough empty cargo bays to carry the antidote. " +
            "You need at least 10 free bays.",
          ],
          blocked: true,
        };
      }
      return {
        ...defaultResult,
        messages: [
          "A terrible plague has broken out in the Japori system. " +
          "Deliver antidote within a certain number of days. Will you help?",
        ],
        stateChanges: { japoriDiseaseStatus: 1 },
        requiresConfirmation: true,
      };
    }

    // =========================================================================
    // LOTTERY_WINNER (17) - free 1000 credits
    // =========================================================================
    case SpecialEventType.LOTTERY_WINNER:
      return {
        ...defaultResult,
        messages: ["Congratulations! You just won 1,000 credits in a lottery!"],
        cost: -1000,
        questComplete: true,
      };

    // =========================================================================
    // Default fallback
    // =========================================================================
    default:
      return defaultResult;
  }
}

// =============================================================================
// Active Quest Log
// =============================================================================

/**
 * Returns a list of all currently active quests with their status descriptions,
 * used to populate the quest log screen.
 *
 * Faithfully ported from QuestEvent.c - DrawQuestsForm.
 */
export function getActiveQuests(state: GameState): QuestInfo[] {
  const quests: QuestInfo[] = [];

  // Monster quest
  if (state.monsterStatus === 1) {
    quests.push({
      title: "Space Monster",
      description: "Kill the space monster at Acamar.",
      system: solarSystemNames[ACAMARSYSTEM],
    });
  }

  // Dragonfly quest
  if (state.dragonflyStatus >= 1 && state.dragonflyStatus <= 4) {
    const targets = ['', 'Baratas', 'Melina', 'Regulas', 'Zalkon'];
    quests.push({
      title: "Dragonfly",
      description: `Follow the Dragonfly to ${targets[state.dragonflyStatus]}.`,
      system: targets[state.dragonflyStatus],
    });
  } else if (
    state.solarSystems[ZALKONSYSTEM] &&
    state.solarSystems[ZALKONSYSTEM].special === SpecialEventType.INSTALL_LIGHTNING_SHIELD
  ) {
    quests.push({
      title: "Lightning Shield",
      description: "Get your lightning shield at Zalkon.",
      system: solarSystemNames[ZALKONSYSTEM],
    });
  }

  // Japori disease
  if (state.japoriDiseaseStatus === 1) {
    quests.push({
      title: "Japori Disease",
      description: "Deliver antidote to Japori.",
      system: solarSystemNames[JAPORISYSTEM],
    });
  }

  // Alien artifact
  if (state.artifactOnBoard) {
    quests.push({
      title: "Alien Artifact",
      description: "Deliver the alien artifact to professor Berger at some hi-tech system.",
    });
  }

  // Jonathan Wild
  if (state.wildStatus === 1) {
    quests.push({
      title: "Jonathan Wild",
      description: "Smuggle Jonathan Wild to Kravat.",
      system: solarSystemNames[KRAVATSYSTEM],
    });
  }

  // Ambassador Jarek
  if (state.jarekStatus === 1) {
    quests.push({
      title: "Ambassador Jarek",
      description: "Bring ambassador Jarek to Devidia.",
      system: solarSystemNames[DEVIDIASYSTEM],
    });
  }

  // Alien invasion
  if (state.invasionStatus >= 1 && state.invasionStatus < 7) {
    const daysLeft = 7 - state.invasionStatus;
    const timeStr = state.invasionStatus === 6
      ? "by tomorrow"
      : `within ${daysLeft} day${daysLeft !== 1 ? 's' : ''}`;
    quests.push({
      title: "Alien Invasion",
      description: `Inform Gemulon about alien invasion ${timeStr}.`,
      system: solarSystemNames[GEMULONSYSTEM],
    });
  } else if (
    state.solarSystems[GEMULONSYSTEM] &&
    state.solarSystems[GEMULONSYSTEM].special === SpecialEventType.GET_FUEL_COMPACTOR
  ) {
    quests.push({
      title: "Fuel Compactor",
      description: "Get your fuel compactor at Gemulon.",
      system: solarSystemNames[GEMULONSYSTEM],
    });
  }

  // Dangerous experiment
  if (state.experimentStatus >= 1 && state.experimentStatus < 11) {
    const daysLeft = 11 - state.experimentStatus;
    const timeStr = state.experimentStatus === 10
      ? "by tomorrow"
      : `within ${daysLeft} day${daysLeft !== 1 ? 's' : ''}`;
    quests.push({
      title: "Dangerous Experiment",
      description: `Stop Dr. Fehler's experiment at Daled ${timeStr}.`,
      system: solarSystemNames[DALEDSYSTEM],
    });
  }

  // Morgan's reactor
  if (state.reactorStatus >= 1 && state.reactorStatus < 21) {
    const desc = state.reactorStatus < 2
      ? "Deliver the unstable reactor to Nix for Henry Morgan."
      : "Deliver the unstable reactor to Nix before it consumes all its fuel.";
    quests.push({
      title: "Morgan's Reactor",
      description: desc,
      system: solarSystemNames[NIXSYSTEM],
    });
  }

  // Morgan's special laser
  if (
    state.solarSystems[NIXSYSTEM] &&
    state.solarSystems[NIXSYSTEM].special === SpecialEventType.GET_SPECIAL_LASER
  ) {
    quests.push({
      title: "Morgan's Laser",
      description: "Get your special laser at Nix.",
      system: solarSystemNames[NIXSYSTEM],
    });
  }

  // Scarab quest
  if (state.scarabStatus === 1) {
    quests.push({
      title: "Scarab",
      description: "Find and destroy the Scarab (which is hiding at the exit to a wormhole).",
    });
  }

  // Tribbles
  if (state.ship.tribbles > 0) {
    quests.push({
      title: "Tribbles",
      description: "Get rid of those pesky tribbles.",
    });
  }

  // Moon purchased
  if (state.moonBought) {
    quests.push({
      title: "Moon",
      description: "Claim your moon at Utopia.",
      system: solarSystemNames[UTOPIASYSTEM],
    });
  }

  return quests;
}

// =============================================================================
// Count Open Quests
// =============================================================================

/**
 * Returns the number of currently open quests.
 * Faithfully ported from QuestEvent.c - OpenQuests.
 */
export function countOpenQuests(state: GameState): number {
  let r = 0;

  if (state.monsterStatus === 1) r++;

  if (state.dragonflyStatus >= 1 && state.dragonflyStatus <= 4) {
    r++;
  } else if (
    state.solarSystems[ZALKONSYSTEM] &&
    state.solarSystems[ZALKONSYSTEM].special === SpecialEventType.INSTALL_LIGHTNING_SHIELD
  ) {
    r++;
  }

  if (state.japoriDiseaseStatus === 1) r++;
  if (state.artifactOnBoard) r++;
  if (state.wildStatus === 1) r++;
  if (state.jarekStatus === 1) r++;

  if (state.invasionStatus >= 1 && state.invasionStatus < 7) {
    r++;
  } else if (
    state.solarSystems[GEMULONSYSTEM] &&
    state.solarSystems[GEMULONSYSTEM].special === SpecialEventType.GET_FUEL_COMPACTOR
  ) {
    r++;
  }

  if (state.experimentStatus >= 1 && state.experimentStatus < 11) r++;

  if (state.reactorStatus >= 1 && state.reactorStatus < 21) r++;

  if (
    state.solarSystems[NIXSYSTEM] &&
    state.solarSystems[NIXSYSTEM].special === SpecialEventType.GET_SPECIAL_LASER
  ) {
    r++;
  }

  if (state.scarabStatus === 1) r++;
  if (state.ship.tribbles > 0) r++;
  if (state.moonBought) r++;

  return r;
}
