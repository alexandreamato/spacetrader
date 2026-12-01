// =============================================================================
// Space Trader - TypeScript Port
// Skills System
// Ported from the original Palm OS C source code
// =============================================================================

import {
  Ship,
  CrewMember,
  SkillType,
  Difficulty,
  GadgetType,
} from '../types';

import {
  SKILLBONUS,
  CLOAKBONUS,
  MAXSKILL,
  shipTypes,
} from '../data';

import { getRandom } from '../utils';

// -----------------------------------------------------------------------------
// Adapt skill level to difficulty
// -----------------------------------------------------------------------------

/**
 * Adjusts a skill level based on the current difficulty setting.
 * - BEGINNER or EASY: level + 1
 * - NORMAL or HARD: level (unchanged)
 * - IMPOSSIBLE: max(1, level - 1)
 */
export function adaptDifficulty(level: number, difficulty: number): number {
  if (difficulty === Difficulty.BEGINNER || difficulty === Difficulty.EASY) {
    return level + 1;
  }
  if (difficulty === Difficulty.IMPOSSIBLE) {
    return Math.max(1, level - 1);
  }
  return level;
}

// -----------------------------------------------------------------------------
// Core skill accessors
// -----------------------------------------------------------------------------

/**
 * Helper: gets the raw value of a specific skill from a crew member.
 */
function getSkillValue(member: CrewMember, skillType: SkillType): number {
  switch (skillType) {
    case SkillType.PILOT:
      return member.pilot;
    case SkillType.FIGHTER:
      return member.fighter;
    case SkillType.TRADER:
      return member.trader;
    case SkillType.ENGINEER:
      return member.engineer;
    default:
      return 0;
  }
}

/**
 * Generic helper: computes effective skill for the ship by taking the max
 * among all crew members, adding gadget bonuses, and adapting to difficulty.
 *
 * @param ship         The player's ship
 * @param mercenaries  Full mercenary array (indexed by ship.crew entries)
 * @param skillType    Which skill to compute
 * @param difficulty   Current difficulty level
 * @returns            The effective (adapted) skill level
 */
function computeSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  skillType: SkillType,
  difficulty: number,
): number {
  const shipTypeData = shipTypes[ship.type];

  // Find the maximum skill value among all crew members on the ship
  let maxLevel = 0;
  for (let i = 0; i < shipTypeData.crewQuarters; i++) {
    if (ship.crew[i] >= 0 && ship.crew[i] < mercenaries.length) {
      const member = mercenaries[ship.crew[i]];
      const value = getSkillValue(member, skillType);
      if (value > maxLevel) {
        maxLevel = value;
      }
    }
  }

  // Add gadget bonuses
  for (let i = 0; i < shipTypeData.gadgetSlots; i++) {
    if (ship.gadget[i] === -1) continue;

    switch (skillType) {
      case SkillType.PILOT:
        // Cloaking device gives pilot bonus
        if (ship.gadget[i] === GadgetType.CLOAKING_DEVICE) {
          maxLevel += CLOAKBONUS;
        }
        // Navigating system also gives pilot bonus
        if (ship.gadget[i] === GadgetType.NAVIGATING_SYSTEM) {
          maxLevel += SKILLBONUS;
        }
        break;
      case SkillType.FIGHTER:
        if (ship.gadget[i] === GadgetType.TARGETING_SYSTEM) {
          maxLevel += SKILLBONUS;
        }
        break;
      case SkillType.TRADER:
        // No gadget bonus for trader
        break;
      case SkillType.ENGINEER:
        if (ship.gadget[i] === GadgetType.AUTO_REPAIR_SYSTEM) {
          maxLevel += SKILLBONUS;
        }
        break;
    }
  }

  return adaptDifficulty(maxLevel, difficulty);
}

// -----------------------------------------------------------------------------
// Public skill functions
// -----------------------------------------------------------------------------

/**
 * Returns the effective trader skill for the player's ship.
 * Jarek acts as an extra trader crew member (skill 8) if aboard.
 */
export function traderSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  jarekStatus: number,
  difficulty: number,
): number {
  // If Jarek is on board (status 1 = on board), he contributes a trader skill of 8
  if (jarekStatus === 1) {
    const shipTypeData = shipTypes[ship.type];
    let maxLevel = 0;

    // Check existing crew
    for (let i = 0; i < shipTypeData.crewQuarters; i++) {
      if (ship.crew[i] >= 0 && ship.crew[i] < mercenaries.length) {
        const member = mercenaries[ship.crew[i]];
        if (member.trader > maxLevel) {
          maxLevel = member.trader;
        }
      }
    }

    // Jarek's trader skill is 8
    if (8 > maxLevel) {
      maxLevel = 8;
    }

    return adaptDifficulty(maxLevel, difficulty);
  }

  return computeSkill(ship, mercenaries, SkillType.TRADER, difficulty);
}

/**
 * Returns the effective fighter skill for the player's ship.
 */
export function fighterSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  difficulty: number,
): number {
  return computeSkill(ship, mercenaries, SkillType.FIGHTER, difficulty);
}

/**
 * Returns the effective pilot skill for the player's ship.
 */
export function pilotSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  difficulty: number,
): number {
  return computeSkill(ship, mercenaries, SkillType.PILOT, difficulty);
}

/**
 * Returns the effective engineer skill for the player's ship.
 */
export function engineerSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  difficulty: number,
): number {
  return computeSkill(ship, mercenaries, SkillType.ENGINEER, difficulty);
}

// -----------------------------------------------------------------------------
// Random skill generation
// -----------------------------------------------------------------------------

/**
 * Generates a random mercenary skill value: 1 + getRandom(5) + getRandom(6).
 * Yields a value from 1 to 11.
 */
export function randomSkill(): number {
  return 1 + getRandom(5) + getRandom(6);
}

// -----------------------------------------------------------------------------
// Commander skill modification
// -----------------------------------------------------------------------------

/**
 * Picks a random skill and increases it by 1 (up to MAXSKILL).
 * Returns the index of the skill that was increased and the updated commander.
 */
export function increaseRandomSkill(commander: CrewMember): { skill: number; commander: CrewMember } {
  const updated = { ...commander };
  const skills: (keyof Pick<CrewMember, 'pilot' | 'fighter' | 'trader' | 'engineer'>)[] = [
    'pilot', 'fighter', 'trader', 'engineer',
  ];

  // Pick a random skill that is below MAXSKILL
  let attempts = 0;
  let skillIdx: number;
  do {
    skillIdx = getRandom(4);
    attempts++;
    // Safety: if all skills are maxed, just return without change
    if (attempts > 20) {
      return { skill: -1, commander: updated };
    }
  } while (updated[skills[skillIdx]] >= MAXSKILL);

  updated[skills[skillIdx]] = updated[skills[skillIdx]] + 1;
  return { skill: skillIdx, commander: updated };
}

/**
 * Picks a random skill and decreases it by `amount` (minimum 1).
 * Returns the index of the skill that was decreased and the updated commander.
 */
export function decreaseRandomSkill(
  commander: CrewMember,
  amount: number,
): { skill: number; commander: CrewMember } {
  const updated = { ...commander };
  const skills: (keyof Pick<CrewMember, 'pilot' | 'fighter' | 'trader' | 'engineer'>)[] = [
    'pilot', 'fighter', 'trader', 'engineer',
  ];

  // Pick a random skill that is above 1
  let attempts = 0;
  let skillIdx: number;
  do {
    skillIdx = getRandom(4);
    attempts++;
    if (attempts > 20) {
      return { skill: -1, commander: updated };
    }
  } while (updated[skills[skillIdx]] <= 1);

  updated[skills[skillIdx]] = Math.max(1, updated[skills[skillIdx]] - amount);
  return { skill: skillIdx, commander: updated };
}

// -----------------------------------------------------------------------------
// Tonic tweak
// -----------------------------------------------------------------------------

/**
 * Space trader tonic: randomly tweaks the commander's skills.
 * On NORMAL+ difficulty, one skill may go down; on easier, all go up.
 */
export function tonicTweakRandomSkill(commander: CrewMember, difficulty: number): CrewMember {
  let updated = { ...commander };
  const skills: (keyof Pick<CrewMember, 'pilot' | 'fighter' | 'trader' | 'engineer'>)[] = [
    'pilot', 'fighter', 'trader', 'engineer',
  ];

  // On harder difficulties, there's a chance a skill decreases
  if (difficulty >= Difficulty.NORMAL) {
    // Randomly pick one skill to decrease
    const downIdx = getRandom(4);
    if (updated[skills[downIdx]] > 1) {
      updated[skills[downIdx]] = updated[skills[downIdx]] - 1;
    }
  }

  // Randomly pick one skill to increase
  const upIdx = getRandom(4);
  if (updated[skills[upIdx]] < MAXSKILL) {
    updated[skills[upIdx]] = updated[skills[upIdx]] + 1;
  }

  return updated;
}

// -----------------------------------------------------------------------------
// Nth lowest skill
// -----------------------------------------------------------------------------

/**
 * Returns the value of the Nth lowest skill (0-indexed) of the commander.
 * n=0 returns the lowest skill, n=3 returns the highest.
 */
export function nthLowestSkill(commander: CrewMember, n: number): number {
  const values = [
    commander.pilot,
    commander.fighter,
    commander.trader,
    commander.engineer,
  ];
  values.sort((a, b) => a - b);
  return values[Math.min(n, values.length - 1)];
}
