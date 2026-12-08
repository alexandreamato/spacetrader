// =============================================================================
// Space Trader - TypeScript Port
// Ship Helper Functions
// Ported from the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import { Ship, GadgetType } from '../types';
import {
  shipTypes,
  weapons,
  shields,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
} from '../data';

// -----------------------------------------------------------------------------
// Ship Creation
// -----------------------------------------------------------------------------

/**
 * Create a new empty ship of the given type, with all equipment slots
 * set to -1 (empty) and cargo zeroed out.
 */
export function createShip(type: number): Ship {
  const shipType = shipTypes[type];
  return {
    type,
    cargo: new Array(10).fill(0),
    weapon: new Array(3).fill(-1),
    shield: new Array(3).fill(-1),
    shieldStrength: new Array(3).fill(0),
    gadget: new Array(3).fill(-1),
    crew: new Array(3).fill(-1),
    fuel: shipType.fuelTanks,
    hull: shipType.hullStrength,
    tribbles: 0,
  };
}

// -----------------------------------------------------------------------------
// Equipment Checks
// -----------------------------------------------------------------------------

/**
 * Check if a ship has a specific gadget installed.
 */
export function hasGadget(ship: Ship, gadgetType: number): boolean {
  for (let i = 0; i < MAXGADGET; i++) {
    if (ship.gadget[i] === gadgetType) return true;
  }
  return false;
}

/**
 * Check if a ship has a specific weapon installed.
 * If exactCompare is false, also returns true for weapons stronger than
 * the requested type.
 */
export function hasWeapon(ship: Ship, weaponType: number, exactCompare: boolean = true): boolean {
  for (let i = 0; i < MAXWEAPON; i++) {
    if (ship.weapon[i] < 0) continue;
    if (ship.weapon[i] === weaponType || (!exactCompare && ship.weapon[i] > weaponType)) return true;
  }
  return false;
}

/**
 * Check if a ship has a specific shield installed.
 */
export function hasShield(ship: Ship, shieldType: number): boolean {
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] === shieldType) return true;
  }
  return false;
}

// -----------------------------------------------------------------------------
// Cargo
// -----------------------------------------------------------------------------

/**
 * Total cargo bays available on a ship, accounting for extra-cargo-bay
 * gadgets and space consumed by quest items (Japori disease, reactor).
 */
export function totalCargoBays(ship: Ship, japoriDiseaseStatus: number, reactorStatus: number): number {
  let bays = shipTypes[ship.type].cargoBays;

  for (let i = 0; i < MAXGADGET; i++) {
    if (ship.gadget[i] === GadgetType.EXTRA_CARGO_BAYS) bays += 5;
  }

  // Japori disease samples take 10 bays
  if (japoriDiseaseStatus === 1) bays -= 10;

  // Unstable reactor takes variable space as it decays
  if (reactorStatus > 0 && reactorStatus < 21) {
    bays -= (5 + 10 - Math.floor((reactorStatus - 1) / 2));
  }

  return bays;
}

/**
 * Number of cargo bays currently filled.
 */
export function filledCargoBays(ship: Ship): number {
  return ship.cargo.reduce((sum, qty) => sum + qty, 0);
}

// -----------------------------------------------------------------------------
// Fuel
// -----------------------------------------------------------------------------

/**
 * Get maximum fuel capacity (with fuel compactor bonus).
 */
export function getFuelTanks(ship: Ship): number {
  return hasGadget(ship, GadgetType.FUEL_COMPACTOR) ? 18 : shipTypes[ship.type].fuelTanks;
}

/**
 * Get current fuel, clamped to max tank capacity.
 */
export function getFuel(ship: Ship): number {
  return Math.min(ship.fuel, getFuelTanks(ship));
}

// -----------------------------------------------------------------------------
// Equipment Slots
// -----------------------------------------------------------------------------

/**
 * Get the index of the first empty slot (-1 value) in an equipment array.
 * Returns -1 if no empty slot is available.
 */
export function getFirstEmptySlot(maxSlots: number, items: number[]): number {
  for (let i = 0; i < maxSlots; i++) {
    if (items[i] < 0) return i;
  }
  return -1;
}

/**
 * Check if a ship has any empty equipment slots (weapon, shield, or gadget).
 */
export function anyEmptySlots(ship: Ship): boolean {
  const st = shipTypes[ship.type];
  return getFirstEmptySlot(st.weaponSlots, ship.weapon) >= 0 ||
         getFirstEmptySlot(st.shieldSlots, ship.shield) >= 0 ||
         getFirstEmptySlot(st.gadgetSlots, ship.gadget) >= 0;
}

// -----------------------------------------------------------------------------
// Hull & Combat
// -----------------------------------------------------------------------------

/**
 * Get hull strength, including the Scarab upgrade bonus (+50) when
 * the quest is complete (scarabStatus === 3).
 */
export function getHullStrength(ship: Ship, scarabStatus: number): number {
  const base = shipTypes[ship.type].hullStrength;
  return scarabStatus === 3 ? base + 50 : base;
}

/**
 * Total weapon power of all installed weapons, optionally filtered to a
 * weapon type range [minWeapon, maxWeapon]. Pass -1 to ignore a bound.
 */
export function totalWeapons(ship: Ship, minWeapon: number = -1, maxWeapon: number = -1): number {
  let total = 0;
  for (let i = 0; i < MAXWEAPON; i++) {
    if (ship.weapon[i] < 0) continue;
    if (minWeapon >= 0 && ship.weapon[i] < minWeapon) continue;
    if (maxWeapon >= 0 && ship.weapon[i] > maxWeapon) continue;
    total += weapons[ship.weapon[i]].power;
  }
  return total;
}

/**
 * Total maximum shield power of all installed shields.
 */
export function totalShields(ship: Ship): number {
  let total = 0;
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] < 0) continue;
    total += shields[ship.shield[i]].power;
  }
  return total;
}

/**
 * Total current shield strength (actual remaining strength, not max).
 */
export function totalShieldStrength(ship: Ship): number {
  let total = 0;
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] < 0) continue;
    total += ship.shieldStrength[i];
  }
  return total;
}
