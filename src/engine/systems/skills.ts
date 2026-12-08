// =============================================================================
// Space Trader - TypeScript Port
// Skills System
// Ported from the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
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
  MAXCREW,
} from '../data';

import { getRandom } from '../utils';
import { hasGadget } from '../utils/ship-helpers';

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
 * Mirrors Skill.c (PilotSkill/FighterSkill/TraderSkill/EngineerSkill):
 * crew[0] is always counted, then crew[1..MAXCREW-1] until the first empty
 * slot. Gadget bonuses are applied once per gadget type (HasGadget), not
 * once per installed copy.
 */
function computeSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  skillType: SkillType,
  difficulty: number,
): number {
  let maxLevel = 0;
  for (let i = 0; i < MAXCREW; i++) {
    const idx = ship.crew[i];
    if (idx === undefined || idx < 0) {
      if (i === 0) continue;
      break;
    }
    const member = mercenaries[idx];
    if (!member) continue;
    const value = getSkillValue(member, skillType);
    if (value > maxLevel) {
      maxLevel = value;
    }
  }

  switch (skillType) {
    case SkillType.PILOT:
      if (hasGadget(ship, GadgetType.NAVIGATING_SYSTEM)) maxLevel += SKILLBONUS;
      if (hasGadget(ship, GadgetType.CLOAKING_DEVICE)) maxLevel += CLOAKBONUS;
      break;
    case SkillType.FIGHTER:
      if (hasGadget(ship, GadgetType.TARGETING_SYSTEM)) maxLevel += SKILLBONUS;
      break;
    case SkillType.ENGINEER:
      if (hasGadget(ship, GadgetType.AUTO_REPAIR_SYSTEM)) maxLevel += SKILLBONUS;
      break;
    case SkillType.TRADER:
    default:
      break;
  }

  return adaptDifficulty(maxLevel, difficulty);
}

// -----------------------------------------------------------------------------
// Public skill functions
// -----------------------------------------------------------------------------

/**
 * Returns the effective trader skill for the player's ship.
 * From Skill.c TraderSkill: once Ambassador Jarek has been delivered
 * (JarekStatus >= 2) the trader skill is permanently increased by 1.
 * Jarek on board (status 1) gives no bonus.
 */
export function traderSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  jarekStatus: number,
  difficulty: number,
): number {
  let maxLevel = 0;
  for (let i = 0; i < MAXCREW; i++) {
    const idx = ship.crew[i];
    if (idx === undefined || idx < 0) {
      if (i === 0) continue;
      break;
    }
    const member = mercenaries[idx];
    if (!member) continue;
    if (member.trader > maxLevel) maxLevel = member.trader;
  }
  if (jarekStatus >= 2) maxLevel++;
  return adaptDifficulty(maxLevel, difficulty);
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

const SKILL_KEYS: (keyof Pick<CrewMember, 'pilot' | 'fighter' | 'trader' | 'engineer'>)[] = [
  'pilot', 'fighter', 'trader', 'engineer',
];

/**
 * Picks a random skill below MAXSKILL and increases it by 1.
 * Ported from Skill.c IncreaseRandomSkill: does nothing when all skills are
 * maxed; otherwise keeps drawing until an eligible skill is hit.
 * Returns the index of the skill that was increased (-1 if none) and the
 * updated commander.
 */
export function increaseRandomSkill(commander: CrewMember): { skill: number; commander: CrewMember } {
  const updated = { ...commander };
  if (SKILL_KEYS.every((k) => updated[k] >= MAXSKILL)) {
    return { skill: -1, commander: updated };
  }

  let skillIdx: number;
  do {
    skillIdx = getRandom(4);
  } while (updated[SKILL_KEYS[skillIdx]] >= MAXSKILL);

  updated[SKILL_KEYS[skillIdx]] = updated[SKILL_KEYS[skillIdx]] + 1;
  return { skill: skillIdx, commander: updated };
}

/**
 * Picks a random skill strictly greater than `amount` and decreases it by
 * `amount` (so the result is always >= 1).
 * Ported from Skill.c DecreaseRandomSkill (including its early return when
 * all skills are at MAXSKILL). Unlike the C code, which would loop forever,
 * this returns unchanged when no skill is above `amount`.
 */
export function decreaseRandomSkill(
  commander: CrewMember,
  amount: number,
): { skill: number; commander: CrewMember } {
  const updated = { ...commander };
  if (SKILL_KEYS.every((k) => updated[k] >= MAXSKILL)) {
    return { skill: -1, commander: updated };
  }
  if (!SKILL_KEYS.some((k) => updated[k] > amount)) {
    return { skill: -1, commander: updated };
  }

  let skillIdx: number;
  do {
    skillIdx = getRandom(4);
  } while (updated[SKILL_KEYS[skillIdx]] <= amount);

  updated[SKILL_KEYS[skillIdx]] = updated[SKILL_KEYS[skillIdx]] - amount;
  return { skill: skillIdx, commander: updated };
}

// -----------------------------------------------------------------------------
// Tonic tweak
// -----------------------------------------------------------------------------

/**
 * Out-of-date skill tonic. Ported from Skill.c TonicTweakRandomSkill:
 * - Difficulty < HARD: +1 to a random skill and -1 to a random skill,
 *   repeated until at least one skill actually changed.
 * - HARD and above: +1 to two random skills, -3 from one random skill.
 */
export function tonicTweakRandomSkill(commander: CrewMember, difficulty: number): CrewMember {
  let updated = { ...commander };

  if (difficulty < Difficulty.HARD) {
    let guard = 0;
    while (
      SKILL_KEYS.every((k) => updated[k] === commander[k]) &&
      guard < 1000
    ) {
      updated = increaseRandomSkill(updated).commander;
      updated = decreaseRandomSkill(updated, 1).commander;
      guard++;
    }
  } else {
    updated = increaseRandomSkill(updated).commander;
    updated = increaseRandomSkill(updated).commander;
    updated = decreaseRandomSkill(updated, 3).commander;
  }

  return updated;
}

// -----------------------------------------------------------------------------
// Nth lowest skill
// -----------------------------------------------------------------------------

/**
 * Returns which skill has the nth lowest value (n is 1-based: 1 = lowest).
 * Ties are resolved in the order Pilot, Fighter, Trader, Engineer.
 * Ported from Skill.c NthLowestSkill. Returns a SkillType (0-based enum),
 * unlike C which returns PILOTSKILL..ENGINEERSKILL (1..4).
 */
export function nthLowestSkill(commander: CrewMember, n: number): SkillType {
  const order: { type: SkillType; value: number }[] = [
    { type: SkillType.PILOT, value: commander.pilot },
    { type: SkillType.FIGHTER, value: commander.fighter },
    { type: SkillType.TRADER, value: commander.trader },
    { type: SkillType.ENGINEER, value: commander.engineer },
  ];
  // Stable sort keeps the Pilot/Fighter/Trader/Engineer tie order.
  const sorted = [...order].sort((a, b) => a.value - b.value);
  const idx = Math.min(Math.max(n, 1), sorted.length) - 1;
  return sorted[idx].type;
}
