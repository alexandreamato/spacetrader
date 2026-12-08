// =============================================================================
// Space Trader - TypeScript Port
// Combat System
// Ported from Encounter.c in the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  Difficulty,
  ShipTypeId,
  WeaponType,
  GadgetType,
} from '../types';

import {
  shipTypes,
  weapons,
  shields,
  MAXWEAPON,
  MAXSHIELD,
} from '../data';

import { getRandom } from '../utils';

import {
  totalWeapons,
  hasGadget,
  getHullStrength,
} from '../utils/ship-helpers';

// -----------------------------------------------------------------------------
// Execute an attack
// -----------------------------------------------------------------------------

/**
 * Executes a single attack round from attacker against defender.
 * Faithfully ported from the ExecuteAttack function in Encounter.c.
 *
 * @param attacker               The attacking ship
 * @param defender               The defending ship (will be mutated via returned copy)
 * @param attackerFighterSkill   Effective fighter skill of the attacker
 * @param attackerEngineerSkill  Effective engineer skill of the attacker
 * @param defenderPilotSkill     Effective pilot skill of the defender
 * @param defenderEngineerSkill  Effective engineer skill of the defender
 * @param flees                  Whether the defender is currently fleeing
 * @param commanderUnderAttack   True if the player's ship is the defender
 * @param difficulty             Current game difficulty
 * @param reactorStatus          Current reactor quest status
 * @param scarabStatus           Current scarab quest status
 * @returns                      Whether a hit occurred and the updated defender ship
 */
export function executeAttack(
  attacker: Ship,
  defender: Ship,
  attackerFighterSkill: number,
  attackerEngineerSkill: number,
  defenderPilotSkill: number,
  defenderEngineerSkill: number,
  flees: boolean,
  commanderUnderAttack: boolean,
  difficulty: number,
  reactorStatus: number,
  scarabStatus: number,
): { hit: boolean; defender: Ship } {
  // Clone the defender so we don't mutate the input
  const def: Ship = {
    ...defender,
    cargo: [...defender.cargo],
    weapon: [...defender.weapon],
    shield: [...defender.shield],
    shieldStrength: [...defender.shieldStrength],
    gadget: [...defender.gadget],
    crew: [...defender.crew],
  };

  // On BEGINNER difficulty, if the commander is under attack and fleeing,
  // the attacker never hits
  if (difficulty === Difficulty.BEGINNER && commanderUnderAttack && flees) {
    return { hit: false, defender: def };
  }

  // Hit check: compare attacker's accuracy against defender's evasion
  // The fleeing multiplier doubles the defender's evasion chance
  const fleeMultiplier = flees ? 2 : 1;
  if (
    getRandom(attackerFighterSkill + shipTypes[defender.type].size) <
    fleeMultiplier * getRandom(5 + Math.floor(defenderPilotSkill / 2))
  ) {
    return { hit: false, defender: def };
  }

  // Calculate base damage
  let damage: number;

  if (defender.type === ShipTypeId.SCARAB) {
    // Against Scarab, only pulse lasers and Morgan's laser work
    const pulseAndMorganPower =
      totalWeapons(attacker, WeaponType.PULSE_LASER, WeaponType.PULSE_LASER) +
      totalWeapons(attacker, WeaponType.MORGAN_LASER, WeaponType.MORGAN_LASER);
    if (pulseAndMorganPower <= 0) {
      return { hit: false, defender: def };
    }
    damage = getRandom(
      Math.floor((pulseAndMorganPower * (100 + 2 * attackerEngineerSkill)) / 100),
    );
  } else {
    const weaponPower = totalWeapons(attacker);
    if (weaponPower <= 0) {
      return { hit: false, defender: def };
    }
    damage = getRandom(
      Math.floor((weaponPower * (100 + 2 * attackerEngineerSkill)) / 100),
    );
  }

  if (damage <= 0) {
    return { hit: false, defender: def };
  }

  // Reactor status boost: when the commander is being attacked and has the
  // reactor on board, damage is amplified based on difficulty.
  // In the original C code, this applies when commander is under attack.
  if (commanderUnderAttack && reactorStatus > 0 && reactorStatus < 21) {
    if (difficulty < Difficulty.NORMAL) {
      damage = Math.floor(damage * (1 + (difficulty + 1) * 0.25));
    } else {
      damage = Math.floor(damage * (1 + (difficulty + 1) * 0.33));
    }
  }

  // Deplete shields first
  for (let i = 0; i < MAXSHIELD; i++) {
    if (def.shield[i] < 0) continue;
    if (def.shieldStrength[i] <= 0) continue;

    if (damage <= def.shieldStrength[i]) {
      def.shieldStrength[i] -= damage;
      damage = 0;
      break;
    } else {
      damage -= def.shieldStrength[i];
      def.shieldStrength[i] = 0;
    }
  }

  // Apply remaining damage to hull
  if (damage > 0) {
    // Defender's engineer skill reduces hull damage
    let hullDamage = damage - getRandom(defenderEngineerSkill);
    if (hullDamage <= 0) {
      hullDamage = 1; // Minimum 1 damage if shields are down
    }

    // Cap maximum damage per shot to prevent one-shot kills. When the
    // commander's hull was upgraded at the end of the Scarab quest
    // (ScarabStatus == 3), C caps against GetHullStrength() (base + 50).
    const hullStrength = commanderUnderAttack
      ? getHullStrength(def, scarabStatus)
      : shipTypes[def.type].hullStrength;
    const maxDamagePerShot = Math.floor(
      hullStrength /
        (commanderUnderAttack
          ? Math.max(1, Difficulty.IMPOSSIBLE - difficulty)
          : 2),
    );
    if (hullDamage > maxDamagePerShot) {
      hullDamage = maxDamagePerShot;
    }

    def.hull = Math.max(0, def.hull - hullDamage);
  }

  return { hit: true, defender: def };
}

// -----------------------------------------------------------------------------
// Get bounty for destroying a ship
// -----------------------------------------------------------------------------

/**
 * Calculates the bounty reward for destroying an enemy ship.
 * Based on the ship's total value (ship + equipment price).
 * Ported from the bounty calculation in Encounter.c.
 *
 * @param shipPrice  Total price of the destroyed ship
 * @returns          Bounty in credits (25-2500, in multiples of 25)
 */
export function getBounty(shipPrice: number): number {
  let bounty = Math.floor(shipPrice / 200);
  bounty = Math.floor(bounty / 25) * 25;
  if (bounty <= 0) bounty = 25;
  if (bounty > 2500) bounty = 2500;
  return bounty;
}

// -----------------------------------------------------------------------------
// Check if ship is cloaked from opponent
// -----------------------------------------------------------------------------

/**
 * Determines if a ship is effectively cloaked from its opponent.
 * Requires the cloaking device gadget AND superior engineer skill.
 *
 * @param ship                  The ship that may be cloaked
 * @param opponent              The opposing ship
 * @param shipEngineerSkill     Engineer skill of the ship's crew
 * @param opponentEngineerSkill Engineer skill of the opponent's crew
 * @returns                     True if the ship is cloaked
 */
export function isCloaked(
  ship: Ship,
  opponent: Ship,
  shipEngineerSkill: number,
  opponentEngineerSkill: number,
): boolean {
  return (
    hasGadget(ship, GadgetType.CLOAKING_DEVICE) &&
    shipEngineerSkill > opponentEngineerSkill
  );
}

// -----------------------------------------------------------------------------
// Calculate enemy ship price
// -----------------------------------------------------------------------------

/**
 * Calculates the total estimated price/value of an enemy ship, used for
 * bounty calculation and worth assessment. Considers the base ship price,
 * all installed weapons and shields, and the crew's skill level.
 * Ported from EnemyShipPrice in the original C source.
 *
 * @param ship            The enemy ship
 * @param pilotSkill      Pilot skill of the enemy crew
 * @param engineerSkill   Engineer skill of the enemy crew
 * @param fighterSkill    Fighter skill of the enemy crew
 * @returns               Estimated total ship value in credits
 */
export function enemyShipPrice(
  ship: Ship,
  pilotSkill: number,
  engineerSkill: number,
  fighterSkill: number,
): number {
  let price = shipTypes[ship.type].price;

  // Add weapon prices
  for (let i = 0; i < MAXWEAPON; i++) {
    if (ship.weapon[i] >= 0) {
      price += weapons[ship.weapon[i]].price;
    }
  }

  // Add shield prices
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] >= 0) {
      price += shields[ship.shield[i]].price;
    }
  }

  // Scale by crew skills
  price = Math.floor(
    (price * (2 * pilotSkill + engineerSkill + 3 * fighterSkill)) / 60,
  );

  return price;
}

// -----------------------------------------------------------------------------
// Scoop cargo
// -----------------------------------------------------------------------------

/**
 * Determines if cargo can be scooped after destroying a ship, and which
 * trade item is floating in space. On higher difficulties, scooping is
 * less likely.
 *
 * @param difficulty  Current game difficulty
 * @returns           Whether scooping is possible and which item index (0-9)
 */
export function scoop(difficulty: number): { canScoop: boolean; itemIndex: number } {
  // On NORMAL or higher, there's a random chance scooping fails
  if (difficulty >= Difficulty.NORMAL && getRandom(difficulty) !== 1) {
    return { canScoop: false, itemIndex: -1 };
  }

  // Pick a trade item, biased toward lower-indexed (cheaper) items
  let d = getRandom(10);
  if (d >= 5) {
    d = getRandom(10);
  }

  return { canScoop: true, itemIndex: d };
}
