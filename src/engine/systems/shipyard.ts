// =============================================================================
// Space Trader - TypeScript Port
// Shipyard System (Buy/Sell Ships, Equipment, Fuel, Repairs)
// Ported from ShipPrice.c, BuyShipEvent.c, SellEquipEvent.c, Shipyard.c,
// Fuel.c, Cargo.c in the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  SolarSystem,
  CrewMember,
  ShipTypeId,
  WeaponType,
  ShieldType,
  GadgetType,
} from '../types';

import {
  shipTypes,
  weapons,
  shields,
  gadgets,
  MAXSHIPTYPE,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
  MAXTRADEITEM,
  MAXCREW,
} from '../data';

import {
  createShip,
  hasGadget,
  hasWeapon,
  hasShield,
  getHullStrength,
  getFuelTanks,
  getFuel,
  filledCargoBays,
  totalCargoBays,
  getFirstEmptySlot,
} from '../utils/ship-helpers';

// =============================================================================
// Equipment Categories
// =============================================================================

/**
 * Category of equipment for use in buyEquipment/sellEquipment functions.
 */
export type EquipmentCategory = 'weapon' | 'shield' | 'gadget';

// =============================================================================
// Ship Pricing
// =============================================================================

/**
 * Get the price of a ship type at the current system.
 * A ship is only available if the system's tech level meets the minimum.
 * The price is the base price adjusted by the trader skill discount.
 *
 * Returns 0 if the ship is not available at this system.
 *
 * From original: BASESHIPPRICE(a) = Shiptype[a].Price * (100 - TraderSkill(&Ship)) / 100
 * From DetermineShipPrices: ShipPrice[i] = BASESHIPPRICE(i) - CurrentShipPrice(false)
 *
 * @param shipType       Ship type index (0..MAXSHIPTYPE-1)
 * @param curSystem      Index of the current system
 * @param solarSystems   Array of all solar systems
 * @param traderSkill    Effective trader skill value
 * @returns              Ship base price (before trade-in), or 0 if unavailable
 */
export function getShipPrice(
  shipType: number,
  curSystem: number,
  solarSystems: SolarSystem[],
  traderSkill: number,
): number {
  if (shipType < 0 || shipType >= MAXSHIPTYPE) return 0;

  const system = solarSystems[curSystem];
  const st = shipTypes[shipType];

  // Ship not available at this tech level
  if (st.minTechLevel > system.techLevel) return 0;

  // Base ship price with trader skill discount
  return Math.floor(st.price * (100 - traderSkill) / 100);
}

/**
 * Calculate the trade-in value of the player's current ship.
 * Includes the hull (3/4 of base price, or 1/4 if tribbles), minus repair
 * and fuel costs, plus the sell value of all installed equipment plus the
 * original cost of all cargo on board.
 *
 * From original ShipPrice.c - CurrentShipPrice (with ForInsurance=false):
 *   (Shiptype[Ship.Type].Price * (tribbles > 0 ? 1 : 3)) / 4
 *   - damage repair cost
 *   - missing fuel cost
 *   + equipment sell prices
 *   + cargo buying prices
 *
 * NOTE: the trade-in value uses the undiscounted list price of the current
 * ship; the trader skill discount applies only to the ship being bought
 * (BASESHIPPRICE). The traderSkill parameter is kept for API compatibility.
 *
 * @param ship          Player's ship
 * @param mercenaries   Full mercenary array (unused in price calc, kept for API)
 * @param traderSkill   Unused (kept for API compatibility)
 * @param scarabStatus  Scarab quest status (for hull strength bonus)
 * @param buyingPrice   Original purchase prices for cargo in each slot
 * @returns             Total trade-in value in credits
 */
export function getShipTradeInValue(
  ship: Ship,
  mercenaries: CrewMember[],
  traderSkill: number,
  scarabStatus: number,
  buyingPrice: number[],
): number {
  const st = shipTypes[ship.type];

  // Trade-in value is 3/4 of the list price (1/4 if tribbles aboard)
  const hasTribbles = ship.tribbles > 0;
  let price = Math.floor((st.price * (hasTribbles ? 1 : 3)) / 4);

  // Subtract cost to repair hull damage
  const maxHull = getHullStrength(ship, scarabStatus);
  price -= (maxHull - ship.hull) * st.repairCosts;

  // Subtract cost of missing fuel
  // Original uses Shiptype.FuelTanks (not GetFuelTanks which accounts for compactor)
  price -= (st.fuelTanks - getFuel(ship)) * st.costOfFuel;

  // Add sell value of installed equipment (3/4 of base price each)
  for (let i = 0; i < MAXWEAPON; i++) {
    if (ship.weapon[i] >= 0) {
      price += getEquipmentSellPrice('weapon', ship.weapon[i]);
    }
  }
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] >= 0) {
      price += getEquipmentSellPrice('shield', ship.shield[i]);
    }
  }
  for (let i = 0; i < MAXGADGET; i++) {
    if (ship.gadget[i] >= 0) {
      price += getEquipmentSellPrice('gadget', ship.gadget[i]);
    }
  }

  // Add original purchase price of cargo on board
  for (let i = 0; i < MAXTRADEITEM; i++) {
    price += buyingPrice[i] ?? 0;
  }

  return price;
}

/**
 * Net price to pay for a ship type (new ship price minus trade-in), as in
 * BuyShipEvent.c DetermineShipPrices: 0 means "not sold"; a computed net
 * price of exactly 0 becomes 1 so that it is not mistaken for "not sold".
 * May be negative (you receive money).
 */
export function getNetShipPrice(
  shipType: number,
  curSystem: number,
  solarSystems: SolarSystem[],
  traderSkill: number,
  tradeInValue: number,
): number {
  const basePrice = getShipPrice(shipType, curSystem, solarSystems, traderSkill);
  if (basePrice <= 0) return 0;
  const net = basePrice - tradeInValue;
  return net === 0 ? 1 : net;
}

/** Extra cost of transferring unique equipment to a new ship (BuyShipEvent.c). */
export const LIGHTNING_SHIELD_TRANSFER_COST = 30000;
export const FUEL_COMPACTOR_TRANSFER_COST = 20000;
export const MORGAN_LASER_TRANSFER_COST = 33333;

/**
 * Optional extra state for ship purchases. All fields are optional so
 * existing callers keep working; pass them to get the full original checks.
 */
export interface BuyShipOptions {
  /** Money available to spend (Traveler.c ToSpend). Defaults to credits. */
  toSpend?: number;
  /** Ambassador Jarek on board (1) needs CrewQuarters >= 2. */
  jarekStatus?: number;
  /** Jonathan Wild on board (1) needs CrewQuarters >= 2. */
  wildStatus?: number;
  /** Ship can't be sold with the unstable reactor on board (1..20). */
  reactorStatus?: number;
  /** Player chose to transfer the Lightning Shield (+30000 cr.). */
  transferLightningShield?: boolean;
  /** Player chose to transfer the Fuel Compactor (+20000 cr.). */
  transferFuelCompactor?: boolean;
  /** Player chose to transfer Morgan's Laser (+33333 cr.). */
  transferMorganLaser?: boolean;
}

/** Number of occupied crew slots (commander included), as in BuyShipEvent.c. */
function countCrew(ship: Ship): number {
  let j = 0;
  for (let i = 0; i < MAXCREW; i++) {
    if (ship.crew[i] >= 0) j++;
  }
  return j;
}

/**
 * Check if the player can buy a specific ship type.
 *
 * Requirements (BuyShipEvent.c):
 * - The ship type must be sold here and differ from the current type
 * - If the net price is positive, the player must have no debt
 * - The net price must be affordable (ToSpend)
 * - Passengers (Jarek, Wild) need at least 2 crew quarters
 * - The unstable reactor prevents selling the ship
 * - Current crew must fit in the new ship's quarters
 */
export function canBuyShip(
  shipType: number,
  curSystem: number,
  solarSystems: SolarSystem[],
  credits: number,
  debt: number,
  traderSkill: number,
  tradeInValue: number,
  ship?: Ship,
  options: BuyShipOptions = {},
): boolean {
  if (shipType < 0 || shipType >= MAXSHIPTYPE) return false;
  if (ship && ship.type === shipType) return false;

  const netPrice = getNetShipPrice(shipType, curSystem, solarSystems, traderSkill, tradeInValue);
  if (netPrice === 0) return false;

  if (netPrice > 0 && debt > 0) return false;

  const available = options.toSpend ?? credits;
  if (netPrice > available) return false;

  const st = shipTypes[shipType];
  if ((options.jarekStatus === 1 || options.wildStatus === 1) && st.crewQuarters < 2) return false;

  const reactor = options.reactorStatus ?? 0;
  if (reactor > 0 && reactor < 21) return false;

  if (ship && countCrew(ship) > st.crewQuarters) return false;

  return true;
}

/**
 * Buy a new ship, trading in the old one.
 *
 * From original BuyShipEvent.c: CreateShip + BuyShip. The crew (commander
 * and mercenaries) moves to the new ship; equipment, cargo and tribbles are
 * lost (their value is part of the trade-in). Unique equipment (Lightning
 * Shield, Fuel Compactor, Morgan's Laser) is transferred to slot 0 only if
 * requested via options, the new ship has a slot for it, and the player can
 * afford the transfer fee. Escape pod and insurance are kept.
 *
 * @returns New ship, updated credits, updated scarabStatus, and cleared
 *          buyingPrice; or null if the purchase is not allowed.
 */
export function buyShip(
  shipType: number,
  ship: Ship,
  credits: number,
  debt: number,
  curSystem: number,
  solarSystems: SolarSystem[],
  mercenaries: CrewMember[],
  traderSkill: number,
  tradeInValue: number,
  scarabStatus: number,
  options: BuyShipOptions = {},
): {
  ship: Ship;
  credits: number;
  buyingPrice: number[];
  scarabStatus: number;
} | null {
  if (
    !canBuyShip(
      shipType, curSystem, solarSystems, credits, debt,
      traderSkill, tradeInValue, ship, options,
    )
  ) {
    return null;
  }

  const netPrice = getNetShipPrice(shipType, curSystem, solarSystems, traderSkill, tradeInValue);
  const available = options.toSpend ?? credits;
  const st = shipTypes[shipType];

  // Unique equipment transfers (BuyShipEvent.c): each one is only offered
  // if the new ship has a slot of that kind and the total, this fee
  // included, is affordable. (C left out the fee being added, so a transfer
  // could leave you with negative credits and no debt.)
  let extra = 0;
  let addLightning = false;
  let addCompactor = false;
  let addMorganLaser = false;
  if (
    options.transferLightningShield &&
    hasShield(ship, ShieldType.LIGHTNING_SHIELD) &&
    st.shieldSlots > 0 &&
    netPrice + extra + LIGHTNING_SHIELD_TRANSFER_COST <= available
  ) {
    addLightning = true;
    extra += LIGHTNING_SHIELD_TRANSFER_COST;
  }
  if (
    options.transferFuelCompactor &&
    hasGadget(ship, GadgetType.FUEL_COMPACTOR) &&
    st.gadgetSlots > 0 &&
    netPrice + extra + FUEL_COMPACTOR_TRANSFER_COST <= available
  ) {
    addCompactor = true;
    extra += FUEL_COMPACTOR_TRANSFER_COST;
  }
  if (
    options.transferMorganLaser &&
    hasWeapon(ship, WeaponType.MORGAN_LASER, true) &&
    st.weaponSlots > 0 &&
    netPrice + extra + MORGAN_LASER_TRANSFER_COST <= available
  ) {
    addMorganLaser = true;
    extra += MORGAN_LASER_TRANSFER_COST;
  }

  // Create new ship; crew carries over (C CreateShip leaves Ship.Crew alone)
  const newShip = createShip(shipType);
  newShip.crew = [...ship.crew];
  if (newShip.crew[0] < 0) newShip.crew[0] = 0;

  if (addCompactor) newShip.gadget[0] = GadgetType.FUEL_COMPACTOR;
  if (addLightning) newShip.shield[0] = ShieldType.LIGHTNING_SHIELD;
  if (addMorganLaser) newShip.weapon[0] = WeaponType.MORGAN_LASER;
  newShip.tribbles = 0;

  // Pay the net price plus transfer fees
  const newCredits = credits - netPrice - extra;

  // If you had the Scarab hull upgrade and buy a new ship, you lose it
  const newScarabStatus = scarabStatus === 3 ? 0 : scarabStatus;

  // Clear buying prices (cargo is gone with old ship)
  const newBuyingPrice = new Array(MAXTRADEITEM).fill(0);

  return {
    ship: newShip,
    credits: newCredits,
    buyingPrice: newBuyingPrice,
    scarabStatus: newScarabStatus,
  };
}

// =============================================================================
// Equipment Pricing
// =============================================================================

/**
 * Get the purchase price of a piece of equipment at the current system.
 * Returns 0 if the item is not available (tech level too low, or it's a
 * special item with chance === 0 that is never sold in shops).
 *
 * From original Cargo.c: BasePrice(ItemTechLevel, Price) =
 *   (ItemTechLevel > CURSYSTEM.TechLevel) ? 0 : (Price * (100 - TraderSkill) / 100)
 *
 * @param equipCategory  'weapon', 'shield', or 'gadget'
 * @param equipType      Index within the category's data array
 * @param curSystem      Index of the current system
 * @param solarSystems   Array of all solar systems
 * @param traderSkill    Effective trader skill value
 * @returns              Buy price in credits, or 0 if unavailable
 */
export function getEquipmentPrice(
  equipCategory: EquipmentCategory,
  equipType: number,
  curSystem: number,
  solarSystems: SolarSystem[],
  traderSkill: number,
): number {
  const systemTechLevel = solarSystems[curSystem].techLevel;

  switch (equipCategory) {
    case 'weapon': {
      if (equipType < 0 || equipType >= weapons.length) return 0;
      const wpn = weapons[equipType];
      if (wpn.techLevel > systemTechLevel) return 0;
      if (wpn.chance === 0) return 0; // Special weapons never sold
      return Math.floor(wpn.price * (100 - traderSkill) / 100);
    }
    case 'shield': {
      if (equipType < 0 || equipType >= shields.length) return 0;
      const shd = shields[equipType];
      if (shd.techLevel > systemTechLevel) return 0;
      if (shd.chance === 0) return 0; // Special shields never sold
      return Math.floor(shd.price * (100 - traderSkill) / 100);
    }
    case 'gadget': {
      if (equipType < 0 || equipType >= gadgets.length) return 0;
      const gdt = gadgets[equipType];
      if (gdt.techLevel > systemTechLevel) return 0;
      if (gdt.chance === 0) return 0; // Special gadgets never sold
      return Math.floor(gdt.price * (100 - traderSkill) / 100);
    }
    default:
      return 0;
  }
}

/**
 * Buy a piece of equipment (weapon, shield, or gadget) and install it
 * on the ship.
 *
 * Validates:
 * - Price is positive (item is available)
 * - Player can afford the price
 * - There is an empty slot available
 * - For gadgets (except extra cargo bays), the gadget is not already installed
 *
 * From original Cargo.c: BuyItem
 *
 * @param ship           Player's ship
 * @param equipCategory  'weapon', 'shield', or 'gadget'
 * @param equipType      Index within the category's data array
 * @param price          Purchase price (from getEquipmentPrice)
 * @param credits        Current player credits
 * @param debt           Current debt (purchase refused if > 0, as in BuyItem)
 * @param toSpend        Money available to spend (ToSpend); defaults to credits
 * @returns              Updated ship and credits, or null if purchase fails
 */
export function buyEquipment(
  ship: Ship,
  equipCategory: EquipmentCategory,
  equipType: number,
  price: number,
  credits: number,
  debt: number = 0,
  toSpend?: number,
): { ship: Ship; credits: number } | null {
  if (!(price > 0)) return null;
  // Cargo.c BuyItem: no equipment purchases while in debt
  if (debt > 0) return null;
  if (price > (toSpend ?? credits)) return null;

  // Deep clone ship
  const newShip: Ship = {
    ...ship,
    cargo: [...ship.cargo],
    weapon: [...ship.weapon],
    shield: [...ship.shield],
    shieldStrength: [...ship.shieldStrength],
    gadget: [...ship.gadget],
    crew: [...ship.crew],
  };

  const st = shipTypes[newShip.type];

  switch (equipCategory) {
    case 'weapon': {
      const slot = getFirstEmptySlot(st.weaponSlots, newShip.weapon);
      if (slot < 0) return null;
      newShip.weapon[slot] = equipType;
      break;
    }
    case 'shield': {
      const slot = getFirstEmptySlot(st.shieldSlots, newShip.shield);
      if (slot < 0) return null;
      newShip.shield[slot] = equipType;
      newShip.shieldStrength[slot] = shields[equipType].power;
      break;
    }
    case 'gadget': {
      // Can't have duplicate gadgets except Extra Cargo Bays
      if (
        hasGadget(newShip, equipType) &&
        equipType !== GadgetType.EXTRA_CARGO_BAYS
      ) {
        return null;
      }
      const slot = getFirstEmptySlot(st.gadgetSlots, newShip.gadget);
      if (slot < 0) return null;
      newShip.gadget[slot] = equipType;
      break;
    }
    default:
      return null;
  }

  return {
    ship: newShip,
    credits: credits - price,
  };
}

/**
 * Sell a piece of equipment from the ship.
 *
 * The item is removed and remaining items in the array shift down to
 * fill the gap, matching the original C behavior.
 *
 * For Extra Cargo Bays gadgets, the sale is blocked if removing 5 bays
 * would leave insufficient room for current cargo.
 *
 * From original SellEquipEvent.c
 *
 * @param ship           Player's ship
 * @param equipCategory  'weapon', 'shield', or 'gadget'
 * @param slotIndex      Index within the ship's equipment array
 * @param credits        Current player credits
 * @param japoriDiseaseStatus  Japori quest status (for cargo bay calculation)
 * @param reactorStatus        Reactor quest status (for cargo bay calculation)
 * @returns              Updated ship and credits, or null if sale fails
 */
export function sellEquipment(
  ship: Ship,
  equipCategory: EquipmentCategory,
  slotIndex: number,
  credits: number,
  japoriDiseaseStatus: number,
  reactorStatus: number,
): { ship: Ship; credits: number } | null {
  // Deep clone ship
  const newShip: Ship = {
    ...ship,
    cargo: [...ship.cargo],
    weapon: [...ship.weapon],
    shield: [...ship.shield],
    shieldStrength: [...ship.shieldStrength],
    gadget: [...ship.gadget],
    crew: [...ship.crew],
  };

  let sellPrice = 0;

  switch (equipCategory) {
    case 'weapon': {
      if (slotIndex < 0 || slotIndex >= MAXWEAPON) return null;
      if (newShip.weapon[slotIndex] < 0) return null;
      sellPrice = getEquipmentSellPrice('weapon', newShip.weapon[slotIndex]);
      // Shift remaining items down
      for (let i = slotIndex + 1; i < MAXWEAPON; i++) {
        newShip.weapon[i - 1] = newShip.weapon[i];
      }
      newShip.weapon[MAXWEAPON - 1] = -1;
      break;
    }
    case 'shield': {
      if (slotIndex < 0 || slotIndex >= MAXSHIELD) return null;
      if (newShip.shield[slotIndex] < 0) return null;
      sellPrice = getEquipmentSellPrice('shield', newShip.shield[slotIndex]);
      // Shift remaining items and strengths down
      for (let i = slotIndex + 1; i < MAXSHIELD; i++) {
        newShip.shield[i - 1] = newShip.shield[i];
        newShip.shieldStrength[i - 1] = newShip.shieldStrength[i];
      }
      newShip.shield[MAXSHIELD - 1] = -1;
      newShip.shieldStrength[MAXSHIELD - 1] = 0;
      break;
    }
    case 'gadget': {
      if (slotIndex < 0 || slotIndex >= MAXGADGET) return null;
      if (newShip.gadget[slotIndex] < 0) return null;

      // Block sale of Extra Cargo Bays if it would overflow cargo
      if (newShip.gadget[slotIndex] === GadgetType.EXTRA_CARGO_BAYS) {
        const currentCargo = filledCargoBays(newShip);
        const totalBays = totalCargoBays(newShip, japoriDiseaseStatus, reactorStatus);
        if (currentCargo > totalBays - 5) {
          return null; // Can't sell: cargo won't fit
        }
      }

      sellPrice = getEquipmentSellPrice('gadget', newShip.gadget[slotIndex]);
      // Shift remaining items down
      for (let i = slotIndex + 1; i < MAXGADGET; i++) {
        newShip.gadget[i - 1] = newShip.gadget[i];
      }
      newShip.gadget[MAXGADGET - 1] = -1;
      break;
    }
    default:
      return null;
  }

  return {
    ship: newShip,
    credits: credits + sellPrice,
  };
}

/**
 * Get the sell price of a piece of equipment.
 * Sell price is 3/4 of the base price.
 *
 * From original Cargo.c: BaseSellPrice(Index, Price) = (Index >= 0 ? (Price * 3) / 4 : 0)
 *
 * @param equipCategory  'weapon', 'shield', or 'gadget'
 * @param equipType      Index within the category's data array
 * @returns              Sell price in credits
 */
export function getEquipmentSellPrice(
  equipCategory: EquipmentCategory,
  equipType: number,
): number {
  if (equipType < 0) return 0;

  switch (equipCategory) {
    case 'weapon':
      if (equipType >= weapons.length) return 0;
      return Math.floor(weapons[equipType].price * 3 / 4);
    case 'shield':
      if (equipType >= shields.length) return 0;
      return Math.floor(shields[equipType].price * 3 / 4);
    case 'gadget':
      if (equipType >= gadgets.length) return 0;
      return Math.floor(gadgets[equipType].price * 3 / 4);
    default:
      return 0;
  }
}

// =============================================================================
// Fuel and Repairs
// =============================================================================

/**
 * Buy fuel for the ship.
 * The amount parameter is in credits. Fuel is purchased in whole parsec
 * units at the ship type's cost per unit.
 *
 * From original Fuel.c - BuyFuel:
 *   MaxFuel = (GetFuelTanks() - GetFuel()) * CostOfFuel
 *   Amount = min(Amount, MaxFuel)
 *   Amount = min(Amount, Credits)
 *   Parsecs = Amount / CostOfFuel
 *   Ship.Fuel += Parsecs
 *   Credits -= Parsecs * CostOfFuel
 *
 * @param ship     Player's ship
 * @param amount   Credits to spend on fuel
 * @param credits  Current player credits
 * @returns        Updated ship and credits
 */
export function buyFuel(
  ship: Ship,
  amount: number,
  credits: number,
): { ship: Ship; credits: number } {
  const st = shipTypes[ship.type];
  const maxFuelCost = (getFuelTanks(ship) - getFuel(ship)) * st.costOfFuel;

  let spendAmount = amount;
  if (spendAmount > maxFuelCost) spendAmount = maxFuelCost;
  if (spendAmount > credits) spendAmount = credits;

  const parsecs = Math.floor(spendAmount / st.costOfFuel);
  const actualCost = parsecs * st.costOfFuel;

  if (!(parsecs > 0)) {
    return { ship: { ...ship }, credits };
  }

  return {
    ship: { ...ship, fuel: ship.fuel + parsecs },
    credits: credits - actualCost,
  };
}

/**
 * Buy hull repairs for the ship.
 * The amount parameter is in credits. Repairs are purchased in whole hull
 * points at the ship type's repair cost per point.
 *
 * From original Shipyard.c - BuyRepairs:
 *   MaxRepairs = (GetHullStrength() - Ship.Hull) * RepairCosts
 *   Amount = min(Amount, MaxRepairs)
 *   Amount = min(Amount, Credits)
 *   Percentage = Amount / RepairCosts
 *   Ship.Hull += Percentage
 *   Credits -= Percentage * RepairCosts
 *
 * @param ship          Player's ship
 * @param amount        Credits to spend on repairs
 * @param credits       Current player credits
 * @param scarabStatus  Scarab quest status (for hull strength bonus)
 * @returns             Updated ship and credits
 */
export function buyRepairs(
  ship: Ship,
  amount: number,
  credits: number,
  scarabStatus: number,
): { ship: Ship; credits: number } {
  const st = shipTypes[ship.type];
  const maxHull = getHullStrength(ship, scarabStatus);
  const maxRepairCost = (maxHull - ship.hull) * st.repairCosts;

  let spendAmount = amount;
  if (spendAmount > maxRepairCost) spendAmount = maxRepairCost;
  if (spendAmount > credits) spendAmount = credits;

  const hullPoints = Math.floor(spendAmount / st.repairCosts);
  const actualCost = hullPoints * st.repairCosts;

  if (!(hullPoints > 0)) {
    return { ship: { ...ship }, credits };
  }

  return {
    ship: { ...ship, hull: ship.hull + hullPoints },
    credits: credits - actualCost,
  };
}

// =============================================================================
// Escape Pod
// =============================================================================

/** Price of an escape pod in credits. */
const ESCAPE_POD_PRICE = 2000;

/**
 * Get the price of an escape pod.
 * Always 2000 credits per the original source.
 *
 * @returns  Escape pod price in credits
 */
export function getEscapePodPrice(): number {
  return ESCAPE_POD_PRICE;
}

/**
 * Buy an escape pod. Requires the system to have adequate tech level
 * (same minimum as the cheapest ship, tech level 4) and sufficient credits.
 *
 * From original Shipyard.c: Credits -= 2000; EscapePod = true;
 *
 * @param credits    Current player credits
 * @param escapePod  Whether the player already has an escape pod
 * @returns          Updated credits and escapePod flag, or null if purchase fails
 */
export function buyEscapePod(
  credits: number,
  escapePod: boolean,
  systemTechLevel?: number,
  toSpend?: number,
): { credits: number; escapePod: boolean } | null {
  if (escapePod) return null; // Already have one
  // Shipyard.c: only sold where ships are sold (Flea min tech level)
  if (systemTechLevel !== undefined && systemTechLevel < shipTypes[0].minTechLevel) return null;
  if ((toSpend ?? credits) < ESCAPE_POD_PRICE) return null;

  return {
    credits: credits - ESCAPE_POD_PRICE,
    escapePod: true,
  };
}

// =============================================================================
// Mercenary Hire Price
// =============================================================================

/**
 * Calculate the daily hire price for a mercenary.
 * From original: MERCENARYHIREPRICE(a) = (Pilot + Fighter + Trader + Engineer) * 3
 *
 * @param mercenary  The mercenary crew member
 * @returns          Daily hire cost in credits
 */
export function mercenaryHirePrice(mercenary: CrewMember): number {
  return (mercenary.pilot + mercenary.fighter + mercenary.trader + mercenary.engineer) * 3;
}

// =============================================================================
// Create Flea (after ship destruction with escape pod)
// =============================================================================

/**
 * Creates a Flea ship, used when the player's ship is destroyed and they
 * have an escape pod. The Flea is the cheapest ship with no equipment.
 * From original BuyShipEvent.c: CreateFlea
 */
export function createFlea(): Ship {
  const ship = createShip(ShipTypeId.FLEA);
  ship.crew[0] = 0; // commander stays aboard; mercenaries are dropped
  return ship;
}
