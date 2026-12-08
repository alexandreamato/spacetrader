// =============================================================================
// Space Trader - TypeScript Port
// Encounter System
// Faithfully ported from Traveler.c and Encounter.c in the original Palm OS
// C source code (Space Trader 1.2.0 by Pieter Spronck)
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  Ship,
  SolarSystem,
  CrewMember,
  Difficulty,
  EncounterType,
  ShipTypeId,
  WeaponType,
  ShieldType,
  GadgetType,
  VeryRareEncounter,
  TradeItemType,
  SpecialEventType,
} from '../types';

import {
  shipTypes,
  weapons,
  shields,
  gadgets,
  politics,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
  MAXSHIELDTYPE,
  MAXWEAPONTYPE,
  MAXGADGETTYPE,
  MAXSHIPTYPE,
  MAXTRADEITEM,
  MAXSKILL,
  SKILLBONUS,
  CLOAKBONUS,
  MAXCREWMEMBER,
  MAXCREW,
  MAXVERYRAREENCOUNTER,
  CHANCEOFVERYRAREENCOUNTER,
  CHANCEOFTRADEINORBIT,
  PSYCHOPATHSCORE,
  VILLAINSCORE,
  CRIMINALSCORE,
  DUBIOUSSCORE,
  CLEANSCORE,
  LAWFULSCORE,
  AVERAGEREP,
  DANGEROUSREP,
  ELITEREP,
  ACAMARSYSTEM,
  BARATASSYSTEM,
  GEMULONSYSTEM,
  KRAVATSYSTEM,
  MELINASYSTEM,
  OGSYSTEM,
  REGULASSYSTEM,
  ZALKONSYSTEM,
} from '../data';

import { getRandom } from '../utils';

import {
  createShip,
  totalWeapons,
  hasGadget,
  hasWeapon,
  hasShield,
  filledCargoBays,
  totalCargoBays,
} from '../utils/ship-helpers';

import { isCloaked } from './combat';
import { adaptDifficulty } from './skills';
import { hasTradeableItems as hasTradeableItemsAtPrices } from './trading';

// =============================================================================
// Opponent type constants (used by generateOpponent, matching the C source)
// =============================================================================

/** Opponent type code for police ships */
const OPP_POLICE = 0;
/** Opponent type code for pirate ships */
const OPP_PIRATE = 10;
/** Opponent type code for trader ships */
const OPP_TRADER = 20;
/** Opponent type code for mantis ships */
const OPP_MANTIS = 50;
/** Opponent type code for famous captain ships */
const OPP_FAMOUS_CAPTAIN = 70;

// =============================================================================
// Interfaces
// =============================================================================

export interface EncounterResult {
  encounterType: number;
  opponent: Ship;
  /** Updated veryRareEncounter bitmask if a very rare encounter was consumed */
  veryRareEncounter?: number;
  /** Updated mercenaries array (opponent crew at MAXCREWMEMBER) */
  mercenaries?: CrewMember[];
  /**
   * True when this encounter is a police inspection. In Travel() the C code
   * sets Inspected = true as soon as the inspection is generated (not only
   * when the player submits), so bribing or fleeing also prevents a second
   * inspection during the same trip. The caller must persist this.
   */
  inspected?: boolean;
}

// =============================================================================
// Encounter type category helpers (matching C macros)
// =============================================================================

/** Returns true if the encounter type is a police encounter (0..9). */
export function isPoliceEncounter(et: number): boolean {
  return et >= 0 && et <= 9;
}

/** Returns true if the encounter type is a pirate encounter (10..19). */
export function isPirateEncounter(et: number): boolean {
  return et >= 10 && et <= 19;
}

/** Returns true if the encounter type is a trader encounter (20..29). */
export function isTraderEncounter(et: number): boolean {
  return et >= 20 && et <= 29;
}

/** Returns true if the encounter type is a space monster encounter (30..39). */
export function isMonsterEncounter(et: number): boolean {
  return et >= 30 && et <= 39;
}

/** Returns true if the encounter type is a dragonfly encounter (40..49). */
export function isDragonflyEncounter(et: number): boolean {
  return et >= 40 && et <= 49;
}

/** Returns true if the encounter type is a scarab encounter (60..69). */
export function isScarabEncounter(et: number): boolean {
  return et >= 60 && et <= 69;
}

/** Returns true if the encounter type is a famous captain encounter (70..79). */
export function isFamousEncounter(et: number): boolean {
  return et >= 70 && et <= 79;
}

// =============================================================================
// STRENGTHPOLICE macro (adapts police encounter chance to criminal record)
// =============================================================================

/**
 * Calculates effective police strength for a system, adapting to the
 * player's criminal record. Psychopaths see 3x police; villains 2x.
 * Ported from the STRENGTHPOLICE macro in spacetrader.h.
 */
function strengthPolice(
  warpSystem: number,
  solarSystems: SolarSystem[],
  policeRecordScore: number,
): number {
  const base = politics[solarSystems[warpSystem].politics].strengthPolice;
  if (policeRecordScore < PSYCHOPATHSCORE) {
    return 3 * base;
  } else if (policeRecordScore < VILLAINSCORE) {
    return 2 * base;
  }
  return base;
}

// =============================================================================
// Generate an opponent ship
// =============================================================================

/**
 * Generates a fully equipped opponent ship based on encounter category.
 * Faithfully ported from GenerateOpponent() in Traveler.c.
 *
 * @param opponentType       OPP_POLICE, OPP_PIRATE, OPP_TRADER, OPP_MANTIS,
 *                           or OPP_FAMOUS_CAPTAIN
 * @param difficulty         Current game difficulty
 * @param policeRecordScore  Player's police record score
 * @param currentWorth       Player's current net worth
 * @param warpSystem         Destination system index
 * @param solarSystems       Full array of solar systems
 * @param mercenaries        Full mercenary array (mutated: opponent crew at MAXCREWMEMBER)
 * @param wildStatus         Wild quest status
 * @returns                  A fully equipped enemy Ship and updated mercenaries
 */
export function generateOpponent(
  opponentType: number,
  difficulty: number,
  policeRecordScore: number,
  currentWorth: number,
  warpSystem: number,
  solarSystems: SolarSystem[],
  mercenaries: CrewMember[],
  wildStatus: number,
): { ship: Ship; mercenaries: CrewMember[] } {
  // Clone mercenaries so we can write opponent crew skills
  const mercs = mercenaries.map(m => ({ ...m }));

  // Ensure the mercenaries array is large enough for the opponent crew slot
  while (mercs.length <= MAXCREWMEMBER) {
    mercs.push({
      nameIndex: mercs.length,
      pilot: 1,
      fighter: 1,
      trader: 1,
      engineer: 1,
      curSystem: 0,
    });
  }

  const ship = createShip(0); // will be overwritten

  // --- Famous captain: fixed ship configuration ---
  if (opponentType === OPP_FAMOUS_CAPTAIN) {
    ship.type = MAXSHIPTYPE - 1; // Wasp (index 9)
    for (let i = 0; i < MAXSHIELD; i++) {
      ship.shield[i] = ShieldType.REFLECTIVE_SHIELD;
      ship.shieldStrength[i] = shields[ShieldType.REFLECTIVE_SHIELD].power;
    }
    for (let i = 0; i < MAXWEAPON; i++) {
      ship.weapon[i] = WeaponType.MILITARY_LASER;
    }
    ship.gadget[0] = GadgetType.TARGETING_SYSTEM;
    ship.gadget[1] = GadgetType.NAVIGATING_SYSTEM;
    for (let i = 2; i < MAXGADGET; i++) {
      ship.gadget[i] = -1;
    }
    ship.hull = shipTypes[MAXSHIPTYPE - 1].hullStrength;
    ship.fuel = shipTypes[MAXSHIPTYPE - 1].fuelTanks;

    // These guys are bad-ass!
    ship.crew[0] = MAXCREWMEMBER;
    mercs[MAXCREWMEMBER].pilot = MAXSKILL;
    mercs[MAXCREWMEMBER].fighter = MAXSKILL;
    mercs[MAXCREWMEMBER].trader = MAXSKILL;
    mercs[MAXCREWMEMBER].engineer = MAXSKILL;

    for (let i = 1; i < MAXCREW; i++) {
      ship.crew[i] = -1;
    }
    for (let i = 0; i < MAXTRADEITEM; i++) {
      ship.cargo[i] = 0;
    }
    ship.tribbles = 0;

    return { ship, mercenaries: mercs };
  }

  // --- Determine number of "tries" for equipment quality ---
  let tries = 1;

  if (opponentType === OPP_MANTIS) {
    tries = 1 + difficulty;
  }

  // Police try harder for villains/psychopaths/Wild transporters
  if (opponentType === OPP_POLICE) {
    if (policeRecordScore < VILLAINSCORE && wildStatus !== 1) {
      tries = 3;
    } else if (policeRecordScore < PSYCHOPATHSCORE || wildStatus === 1) {
      tries = 5;
    }
    tries = Math.max(1, tries + difficulty - Difficulty.NORMAL);
  }

  // Pirates become better when you get richer
  if (opponentType === OPP_PIRATE) {
    tries = 1 + Math.trunc(currentWorth / 100000);
    tries = Math.max(1, tries + difficulty - Difficulty.NORMAL);
  }

  // --- Select ship type via repeated random selection (best of N tries) ---
  let bestType = (opponentType === OPP_TRADER) ? 0 : 1;

  const k = (difficulty >= Difficulty.NORMAL) ? difficulty - Difficulty.NORMAL : 0;

  for (let j = 0; j < tries; j++) {
    let redo = true;
    while (redo) {
      const d = getRandom(100);
      let i = 0;
      let sum = shipTypes[0].occurrence;

      while (sum < d) {
        if (i >= MAXSHIPTYPE - 1) break;
        i++;
        sum += shipTypes[i].occurrence;
      }

      // Check if ship is appropriate for this opponent type
      if (opponentType === OPP_POLICE &&
          (shipTypes[i].police < 0 ||
           politics[solarSystems[warpSystem].politics].strengthPolice + k < shipTypes[i].police)) {
        continue;
      }
      if (opponentType === OPP_PIRATE &&
          (shipTypes[i].pirates < 0 ||
           politics[solarSystems[warpSystem].politics].strengthPirates + k < shipTypes[i].pirates)) {
        continue;
      }
      if (opponentType === OPP_TRADER &&
          (shipTypes[i].traders < 0 ||
           politics[solarSystems[warpSystem].politics].strengthTraders + k < shipTypes[i].traders)) {
        continue;
      }

      redo = false;

      if (i > bestType) {
        bestType = i;
      }
    }
  }

  ship.type = bestType;

  if (opponentType === OPP_MANTIS) {
    ship.type = ShipTypeId.MANTIS; // 12
  } else {
    // For non-mantis, recalculate tries for equipment based on worth
    tries = Math.max(1, Math.trunc(currentWorth / 150000) + difficulty - Difficulty.NORMAL);
  }

  const st = shipTypes[ship.type];

  // --- Determine gadgets ---
  let numGadgets: number;
  if (st.gadgetSlots <= 0) {
    numGadgets = 0;
  } else if (difficulty <= Difficulty.HARD) {
    numGadgets = getRandom(st.gadgetSlots + 1);
    if (numGadgets < st.gadgetSlots) {
      if (tries > 4) {
        numGadgets++;
      } else if (tries > 2) {
        numGadgets += getRandom(2);
      }
    }
  } else {
    numGadgets = st.gadgetSlots;
  }
  numGadgets = Math.min(numGadgets, st.gadgetSlots);

  for (let i = 0; i < numGadgets; i++) {
    let e = 0;
    let f = 0;
    while (e < tries) {
      const roll = getRandom(100);
      let j = 0;
      let sum = gadgets[0].chance;
      while (roll >= sum) {
        if (j >= MAXGADGETTYPE - 1) break;
        j++;
        sum += gadgets[j].chance;
      }
      if (!hasGadget(ship, j)) {
        if (j > f) f = j;
      }
      e++;
    }
    ship.gadget[i] = f;
  }
  for (let i = numGadgets; i < MAXGADGET; i++) {
    ship.gadget[i] = -1;
  }

  // --- Determine cargo bays (including extra bays gadget) ---
  let bays = st.cargoBays;
  for (let i = 0; i < MAXGADGET; i++) {
    if (ship.gadget[i] === GadgetType.EXTRA_CARGO_BAYS) {
      bays += 5;
    }
  }

  // --- Fill cargo bays ---
  for (let i = 0; i < MAXTRADEITEM; i++) {
    ship.cargo[i] = 0;
  }

  if (bays > 5) {
    let cargoTotal: number;
    if (difficulty >= Difficulty.NORMAL) {
      const m = 3 + getRandom(bays - 5);
      cargoTotal = Math.min(m, 15);
    } else {
      cargoTotal = bays;
    }
    if (opponentType === OPP_POLICE) {
      cargoTotal = 0;
    }
    if (opponentType === OPP_PIRATE) {
      if (difficulty < Difficulty.NORMAL) {
        cargoTotal = Math.floor((cargoTotal * 4) / 5);
      } else {
        cargoTotal = Math.floor(cargoTotal / difficulty);
      }
    }
    if (cargoTotal < 1) cargoTotal = 1;

    let filled = 0;
    while (filled < cargoTotal) {
      const j = getRandom(MAXTRADEITEM);
      let amount = 1 + getRandom(10 - j);
      if (filled + amount > cargoTotal) {
        amount = cargoTotal - filled;
      }
      ship.cargo[j] += amount;
      filled += amount;
    }
  }

  // --- Fill fuel tanks ---
  ship.fuel = st.fuelTanks;

  // --- No tribbles ---
  ship.tribbles = 0;

  // --- Fill weapon slots ---
  let numWeapons: number;
  if (st.weaponSlots <= 0) {
    numWeapons = 0;
  } else if (st.weaponSlots <= 1) {
    numWeapons = 1;
  } else if (difficulty <= Difficulty.HARD) {
    numWeapons = 1 + getRandom(st.weaponSlots);
    if (numWeapons < st.weaponSlots) {
      if (tries > 4 && difficulty >= Difficulty.HARD) {
        numWeapons++;
      } else if (tries > 3 || difficulty >= Difficulty.HARD) {
        numWeapons += getRandom(2);
      }
    }
  } else {
    numWeapons = st.weaponSlots;
  }
  numWeapons = Math.min(numWeapons, st.weaponSlots);

  for (let i = 0; i < numWeapons; i++) {
    let e = 0;
    let f = 0;
    while (e < tries) {
      const roll = getRandom(100);
      let j = 0;
      let sum = weapons[0].chance;
      while (roll >= sum) {
        if (j >= MAXWEAPONTYPE - 1) break;
        j++;
        sum += weapons[j].chance;
      }
      if (j > f) f = j;
      e++;
    }
    ship.weapon[i] = f;
  }
  for (let i = numWeapons; i < MAXWEAPON; i++) {
    ship.weapon[i] = -1;
  }

  // --- Fill shield slots ---
  let numShields: number;
  if (st.shieldSlots <= 0) {
    numShields = 0;
  } else if (difficulty <= Difficulty.HARD) {
    numShields = getRandom(st.shieldSlots + 1);
    if (numShields < st.shieldSlots) {
      if (tries > 3) {
        numShields++;
      } else if (tries > 1) {
        numShields += getRandom(2);
      }
    }
  } else {
    numShields = st.shieldSlots;
  }
  numShields = Math.min(numShields, st.shieldSlots);

  for (let i = 0; i < numShields; i++) {
    let e = 0;
    let f = 0;
    while (e < tries) {
      const roll = getRandom(100);
      let j = 0;
      let sum = shields[0].chance;
      while (roll >= sum) {
        if (j >= MAXSHIELDTYPE - 1) break;
        j++;
        sum += shields[j].chance;
      }
      if (j > f) f = j;
      e++;
    }
    ship.shield[i] = f;

    // Determine shield strength: best of 5 random rolls
    let bestStrength = 0;
    for (let r = 0; r < 5; r++) {
      const s = 1 + getRandom(shields[ship.shield[i]].power);
      if (s > bestStrength) bestStrength = s;
    }
    ship.shieldStrength[i] = bestStrength;
  }
  for (let i = numShields; i < MAXSHIELD; i++) {
    ship.shield[i] = -1;
    ship.shieldStrength[i] = 0;
  }

  // --- Set hull strength ---
  // If there are shields, the hull will probably be stronger
  if (ship.shield[0] >= 0 && getRandom(10) <= 7) {
    ship.hull = st.hullStrength;
  } else {
    let bestHull = 0;
    for (let r = 0; r < 5; r++) {
      const h = 1 + getRandom(st.hullStrength);
      if (h > bestHull) bestHull = h;
    }
    ship.hull = bestHull;
  }

  if (opponentType === OPP_MANTIS || opponentType === OPP_FAMOUS_CAPTAIN) {
    ship.hull = st.hullStrength;
  }

  // --- Set the crew ---
  ship.crew[0] = MAXCREWMEMBER;
  mercs[MAXCREWMEMBER].pilot = 1 + getRandom(MAXSKILL);
  mercs[MAXCREWMEMBER].fighter = 1 + getRandom(MAXSKILL);
  mercs[MAXCREWMEMBER].trader = 1 + getRandom(MAXSKILL);
  mercs[MAXCREWMEMBER].engineer = 1 + getRandom(MAXSKILL);

  // If warping to Kravat with Wild, police have elite engineers
  if (warpSystem === KRAVATSYSTEM && wildStatus === 1 && getRandom(10) < difficulty + 1) {
    mercs[MAXCREWMEMBER].engineer = MAXSKILL;
  }

  // Additional crew members
  let numCrew: number;
  if (difficulty <= Difficulty.HARD) {
    numCrew = 1 + getRandom(st.crewQuarters);
    if (difficulty >= Difficulty.HARD && numCrew < st.crewQuarters) {
      numCrew++;
    }
  } else {
    numCrew = st.crewQuarters;
  }
  numCrew = Math.min(numCrew, st.crewQuarters);

  for (let i = 1; i < numCrew; i++) {
    ship.crew[i] = getRandom(MAXCREWMEMBER);
  }
  for (let i = numCrew; i < MAXCREW; i++) {
    ship.crew[i] = -1;
  }

  return { ship, mercenaries: mercs };
}

// =============================================================================
// Determine encounter during travel
// =============================================================================

/**
 * Determines what encounter (if any) occurs at a given click during travel.
 * Faithfully ported from the Travel() function in Traveler.c.
 *
 * This function handles the encounter determination for a single click. The
 * caller is expected to call this in a loop from click 20 down to 1, handling
 * repairs and other per-click logic.
 *
 * @param click                Current click number (20 down to 1)
 * @param warpSystem           Index of the destination system
 * @param solarSystems         Full array of solar systems
 * @param difficulty           Current game difficulty
 * @param ship                 Player's ship
 * @param mercenaries          Full mercenary array
 * @param policeRecordScore    Player's police record score
 * @param reputationScore      Player's reputation score
 * @param monsterStatus        Space monster quest status
 * @param monsterHull          Space monster's current hull
 * @param dragonflyStatus      Dragonfly quest status
 * @param scarabStatus         Scarab quest status
 * @param invasionStatus       Alien invasion quest status
 * @param wildStatus           Wild quest status
 * @param artifactOnBoard      Whether the alien artifact is on board
 * @param days                 Current game day count
 * @param veryRareEncounter    Bitmask of already-seen very rare encounters
 * @param raided               Whether player has been raided this trip
 * @param inspected            Whether player has been inspected this trip
 * @param arrivedViaWormhole   Whether traveling via wormhole
 * @param alwaysIgnorePolice   User preference to skip police ignore/flee encounters
 * @param alwaysIgnorePirates  User preference to skip pirate ignore/flee encounters
 * @param alwaysIgnoreTraders  User preference to skip trader ignore/flee encounters
 * @param alwaysIgnoreTradeInOrbit  User preference to skip trade-in-orbit encounters
 * @param currentWorth         Player's current net worth
 * @param commanderPilot       Commander's pilot skill (for captain conditions)
 * @param commanderEngineer    Commander's engineer skill (for captain conditions)
 * @param commanderTrader      Commander's trader skill (for captain conditions)
 * @returns                    EncounterResult or null if no encounter
 */
export function determineEncounter(
  click: number,
  warpSystem: number,
  solarSystems: SolarSystem[],
  difficulty: number,
  ship: Ship,
  mercenaries: CrewMember[],
  policeRecordScore: number,
  reputationScore: number,
  monsterStatus: number,
  monsterHull: number,
  dragonflyStatus: number,
  scarabStatus: number,
  invasionStatus: number,
  wildStatus: number,
  artifactOnBoard: boolean,
  days: number,
  veryRareEncounter: number,
  raided: boolean,
  inspected: boolean,
  arrivedViaWormhole: boolean,
  alwaysIgnorePolice: boolean,
  alwaysIgnorePirates: boolean,
  alwaysIgnoreTraders: boolean,
  alwaysIgnoreTradeInOrbit: boolean,
  currentWorth: number,
  commanderPilot: number,
  commanderEngineer: number,
  commanderTrader: number,
  buyPrice?: number[],
  sellPrice?: number[],
): EncounterResult | null {
  const destSystem = solarSystems[warpSystem];

  // The famous-captain conditions in Travel() test the commander's own raw
  // skill (COMMANDER.Pilot < 10 etc.), not the effective ship skill with
  // gadget bonuses and difficulty adaptation. Read it from the commander's
  // mercenary record (Mercenary[0]) so callers passing effective skills do
  // not wrongly suppress Ahab/Conrad/Huie.
  const commander = mercenaries[0];
  if (commander) {
    commanderPilot = commander.pilot;
    commanderEngineer = commander.engineer;
    commanderTrader = commander.trader;
  }

  // =========================================================================
  // Quest encounters at specific clicks
  // =========================================================================

  // Encounter with space monster near Acamar (at click 1)
  if (click === 1 && warpSystem === ACAMARSYSTEM && monsterStatus === 1) {
    const monster = createSpaceMonsterShip(monsterHull);
    const mercs = ensureMercsArray(mercenaries);
    mercs[monster.crew[0]].pilot = 8 + difficulty;
    mercs[monster.crew[0]].fighter = 8 + difficulty;
    mercs[monster.crew[0]].trader = 1;
    mercs[monster.crew[0]].engineer = 1 + difficulty;

    const playerEngSkill = shipEngineerSkill(ship, mercenaries, difficulty);
    const oppEngSkill = shipEngineerSkill(monster, mercs, difficulty);
    const et = isCloaked(ship, monster, playerEngSkill, oppEngSkill)
      ? EncounterType.SPACE_MONSTER_IGNORE
      : EncounterType.SPACE_MONSTER_ATTACK;

    return { encounterType: et, opponent: monster, mercenaries: mercs };
  }

  // Encounter with the stolen Scarab (at click 20, via wormhole, at Og)
  if (click === 20 &&
      solarSystems[warpSystem].special === SpecialEventType.SCARAB_DESTROYED &&
      scarabStatus === 1 && arrivedViaWormhole) {
    const scarab = createScarabShip();
    const mercs = ensureMercsArray(mercenaries);
    mercs[scarab.crew[0]].pilot = 5 + difficulty;
    mercs[scarab.crew[0]].fighter = 6 + difficulty;
    mercs[scarab.crew[0]].trader = 1;
    mercs[scarab.crew[0]].engineer = 6 + difficulty;

    const playerEngSkill = shipEngineerSkill(ship, mercenaries, difficulty);
    const oppEngSkill = shipEngineerSkill(scarab, mercs, difficulty);
    const et = isCloaked(ship, scarab, playerEngSkill, oppEngSkill)
      ? EncounterType.SCARAB_IGNORE
      : EncounterType.SCARAB_ATTACK;

    return { encounterType: et, opponent: scarab, mercenaries: mercs };
  }

  // Encounter with the Dragonfly at Zalkon (at click 1, dragonflyStatus 4)
  if (click === 1 && warpSystem === ZALKONSYSTEM && dragonflyStatus === 4) {
    const dragonfly = createDragonflyShip();
    const mercs = ensureMercsArray(mercenaries);
    mercs[dragonfly.crew[0]].pilot = 4 + difficulty;
    mercs[dragonfly.crew[0]].fighter = 6 + difficulty;
    mercs[dragonfly.crew[0]].trader = 1;
    mercs[dragonfly.crew[0]].engineer = 6 + difficulty;

    const playerEngSkill = shipEngineerSkill(ship, mercenaries, difficulty);
    const oppEngSkill = shipEngineerSkill(dragonfly, mercs, difficulty);
    const et = isCloaked(ship, dragonfly, playerEngSkill, oppEngSkill)
      ? EncounterType.DRAGONFLY_IGNORE
      : EncounterType.DRAGONFLY_ATTACK;

    return { encounterType: et, opponent: dragonfly, mercenaries: mercs };
  }

  // =========================================================================
  // Determine encounter probability
  // =========================================================================

  let pirate = false;
  let trader = false;
  let police = false;
  let mantis = false;

  // Check for Mantis encounters near Gemulon during invasion
  if (warpSystem === GEMULONSYSTEM && invasionStatus > 7) {
    if (getRandom(10) > 4) {
      mantis = true;
    }
  } else {
    // Normal encounter determination
    let encounterTest = getRandom(44 - (2 * difficulty));

    // Encounters are half as likely if you're in a Flea
    if (ship.type === ShipTypeId.FLEA) {
      encounterTest *= 2;
    }

    const destPolitics = politics[destSystem.politics];

    if (encounterTest < destPolitics.strengthPirates && !raided) {
      // When you've already been raided, other pirates have little to gain
      pirate = true;
    } else if (encounterTest < destPolitics.strengthPirates +
               strengthPolice(warpSystem, solarSystems, policeRecordScore)) {
      police = true;
    } else if (encounterTest < destPolitics.strengthPirates +
               strengthPolice(warpSystem, solarSystems, policeRecordScore) +
               destPolitics.strengthTraders) {
      trader = true;
    } else if (wildStatus === 1 && warpSystem === KRAVATSYSTEM) {
      // Swarms of cops near Kravat when transporting Wild
      const rareEnc = getRandom(100);
      if (difficulty <= Difficulty.EASY && rareEnc < 25) {
        police = true;
      } else if (difficulty === Difficulty.NORMAL && rareEnc < 33) {
        police = true;
      } else if (difficulty > Difficulty.NORMAL && rareEnc < 50) {
        police = true;
      }
    }

    // Mantis attracted to artifact
    if (!trader && !police && !pirate) {
      if (artifactOnBoard && getRandom(20) <= 3) {
        mantis = true;
      }
    }
  }

  // =========================================================================
  // Process police encounter
  // =========================================================================
  if (police) {
    const gen = generateOpponent(OPP_POLICE, difficulty, policeRecordScore,
      currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
    const opponent = gen.ship;
    const mercs = gen.mercenaries;

    const playerEngSkill = shipEngineerSkill(ship, mercenaries, difficulty);
    const oppEngSkill = shipEngineerSkill(opponent, mercs, difficulty);

    let et = EncounterType.POLICE_IGNORE;
    // C sets Inspected = true together with POLICEINSPECTION in the three
    // record-based branches below (not for the "lousy ship" conversion).
    let markInspected = false;

    // If you are cloaked, they don't see you
    if (isCloaked(ship, opponent, playerEngSkill, oppEngSkill)) {
      et = EncounterType.POLICE_IGNORE;
    } else if (policeRecordScore < DUBIOUSSCORE) {
      // Criminal: police tend to attack
      if (totalWeapons(opponent) <= 0) {
        if (isCloaked(opponent, ship, oppEngSkill, playerEngSkill)) {
          et = EncounterType.POLICE_IGNORE;
        } else {
          et = EncounterType.POLICE_FLEE;
        }
      }
      if (reputationScore < AVERAGEREP) {
        et = EncounterType.POLICE_ATTACK;
      } else if (getRandom(ELITEREP) > Math.floor(reputationScore / (1 + opponent.type))) {
        et = EncounterType.POLICE_ATTACK;
      } else if (isCloaked(opponent, ship, oppEngSkill, playerEngSkill)) {
        et = EncounterType.POLICE_IGNORE;
      } else {
        et = EncounterType.POLICE_FLEE;
      }
    } else if (policeRecordScore >= DUBIOUSSCORE &&
               policeRecordScore < CLEANSCORE && !inspected) {
      // Dubious record: police inspect
      et = EncounterType.POLICE_INSPECTION;
      markInspected = true;
    } else if (policeRecordScore < LAWFULSCORE) {
      // Clean-ish record: 1 in (12-difficulty) chance of inspection
      if (getRandom(12 - difficulty) < 1 && !inspected) {
        et = EncounterType.POLICE_INSPECTION;
        markInspected = true;
      }
    } else {
      // Lawful record: 1 in 40 chance of inspection
      if (getRandom(40) === 1 && !inspected) {
        et = EncounterType.POLICE_INSPECTION;
        markInspected = true;
      }
    }

    // If in a lousy ship, police won't flee even with fearsome reputation
    if (et === EncounterType.POLICE_FLEE && opponent.type > ship.type) {
      if (policeRecordScore < DUBIOUSSCORE) {
        et = EncounterType.POLICE_ATTACK;
      } else {
        et = EncounterType.POLICE_INSPECTION;
      }
    }

    // If they ignore you and you can't see them, no encounter
    if (et === EncounterType.POLICE_IGNORE &&
        isCloaked(opponent, ship, oppEngSkill, playerEngSkill)) {
      return null;
    }

    // User preference: auto-ignore police
    if (alwaysIgnorePolice &&
        (et === EncounterType.POLICE_IGNORE || et === EncounterType.POLICE_FLEE)) {
      return null;
    }

    return {
      encounterType: et,
      opponent,
      mercenaries: mercs,
      ...(markInspected ? { inspected: true } : {}),
    };
  }

  // =========================================================================
  // Process pirate/mantis encounter
  // =========================================================================
  if (pirate || mantis) {
    let gen: { ship: Ship; mercenaries: CrewMember[] };
    if (mantis) {
      gen = generateOpponent(OPP_MANTIS, difficulty, policeRecordScore,
        currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
    } else {
      gen = generateOpponent(OPP_PIRATE, difficulty, policeRecordScore,
        currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
    }
    const opponent = gen.ship;
    const mercs = gen.mercenaries;

    const playerEngSkill = shipEngineerSkill(ship, mercenaries, difficulty);
    const oppEngSkill = shipEngineerSkill(opponent, mercs, difficulty);

    let et: number;

    // If you have a cloak, they don't see you
    if (isCloaked(ship, opponent, playerEngSkill, oppEngSkill)) {
      et = EncounterType.PIRATE_IGNORE;
    }
    // Pirates will mostly attack, but cowardly ones flee from high reputation
    else if (opponent.type >= 7 ||
             getRandom(ELITEREP) > Math.floor((reputationScore * 4) / (1 + opponent.type))) {
      et = EncounterType.PIRATE_ATTACK;
    } else {
      et = EncounterType.PIRATE_FLEE;
    }

    // Mantis always attacks
    if (mantis) {
      et = EncounterType.PIRATE_ATTACK;
    }

    // If pirates are in a better ship, they won't flee
    if (et === EncounterType.PIRATE_FLEE && opponent.type > ship.type) {
      et = EncounterType.PIRATE_ATTACK;
    }

    // If they ignore/flee and you can't see them, no encounter
    if ((et === EncounterType.PIRATE_IGNORE || et === EncounterType.PIRATE_FLEE) &&
        isCloaked(opponent, ship, oppEngSkill, playerEngSkill)) {
      return null;
    }

    // User preference: auto-ignore pirates
    if (alwaysIgnorePirates &&
        (et === EncounterType.PIRATE_IGNORE || et === EncounterType.PIRATE_FLEE)) {
      return null;
    }

    return { encounterType: et, opponent, mercenaries: mercs };
  }

  // =========================================================================
  // Process trader encounter
  // =========================================================================
  if (trader) {
    const gen = generateOpponent(OPP_TRADER, difficulty, policeRecordScore,
      currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
    const opponent = gen.ship;
    const mercs = gen.mercenaries;

    const playerEngSkill = shipEngineerSkill(ship, mercenaries, difficulty);
    const oppEngSkill = shipEngineerSkill(opponent, mercs, difficulty);

    let et = EncounterType.TRADER_IGNORE;

    // If you are cloaked, they don't see you
    if (isCloaked(ship, opponent, playerEngSkill, oppEngSkill)) {
      et = EncounterType.TRADER_IGNORE;
    }
    // If you're a criminal, traders tend to flee
    else if (policeRecordScore <= CRIMINALSCORE) {
      if (getRandom(ELITEREP) <= Math.floor((reputationScore * 10) / (1 + opponent.type))) {
        if (isCloaked(opponent, ship, oppEngSkill, playerEngSkill)) {
          et = EncounterType.TRADER_IGNORE;
        } else {
          et = EncounterType.TRADER_FLEE;
        }
      }
    }

    // Will there be trade in orbit?
    if (et === EncounterType.TRADER_IGNORE && getRandom(1000) < CHANCEOFTRADEINORBIT) {
      // HasTradeableItems() in Cargo.c only counts goods with a price in the
      // current market that match the commander's record (criminals trade
      // only illegal goods, others only legal ones). Fall back to "any
      // cargo" only when the caller does not provide the price tables.
      const canTrade = (sh: Ship, op: number): boolean =>
        buyPrice && sellPrice
          ? hasTradeableItemsAtPrices(sh, buyPrice, sellPrice, op, policeRecordScore)
          : hasTradeableItems(sh);
      if (filledCargoBays(ship) < totalCargoBays(ship, 0, 0) &&
          canTrade(opponent, EncounterType.TRADER_SELL)) {
        et = EncounterType.TRADER_SELL;
      }
      // We fudge on whether the trader has capacity for what he's buying
      if (canTrade(ship, EncounterType.TRADER_BUY) && et !== EncounterType.TRADER_SELL) {
        et = EncounterType.TRADER_BUY;
      }
    }

    // If they ignore/flee and you can't see them, no encounter
    if ((et === EncounterType.TRADER_IGNORE || et === EncounterType.TRADER_FLEE ||
         et === EncounterType.TRADER_SELL || et === EncounterType.TRADER_BUY) &&
        isCloaked(opponent, ship, oppEngSkill, playerEngSkill)) {
      return null;
    }

    // User preference: auto-ignore traders
    if (alwaysIgnoreTraders &&
        (et === EncounterType.TRADER_IGNORE || et === EncounterType.TRADER_FLEE)) {
      return null;
    }

    // User preference: auto-ignore trade in orbit
    if (alwaysIgnoreTradeInOrbit &&
        (et === EncounterType.TRADER_BUY || et === EncounterType.TRADER_SELL)) {
      return null;
    }

    return { encounterType: et, opponent, mercenaries: mercs };
  }

  // =========================================================================
  // Very rare random encounters
  // =========================================================================
  if (days > 10 && getRandom(1000) < CHANCEOFVERYRAREENCOUNTER) {
    const rareEncounter = getRandom(MAXVERYRAREENCOUNTER);

    const haveMilitaryLaser = hasWeapon(ship, WeaponType.MILITARY_LASER, true);
    const haveReflectiveShield = hasShield(ship, ShieldType.REFLECTIVE_SHIELD);

    // VeryRareEncounter bitmask uses powers of 2: 1=Marie, 2=Ahab, 4=Conrad,
    // 8=Huie, 16=BottleOld, 32=BottleGood
    const alreadyBit = 1 << rareEncounter;

    switch (rareEncounter) {
      case VeryRareEncounter.MARIE_CELESTE_VR:
        if (!(veryRareEncounter & alreadyBit)) {
          const gen = generateOpponent(OPP_TRADER, difficulty, policeRecordScore,
            currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
          const opp = gen.ship;
          // Clear all cargo and fill with narcotics
          for (let i = 0; i < MAXTRADEITEM; i++) {
            opp.cargo[i] = 0;
          }
          opp.cargo[TradeItemType.NARCOTICS] = Math.min(shipTypes[opp.type].cargoBays, 5);
          return {
            encounterType: EncounterType.MARIE_CELESTE,
            opponent: opp,
            veryRareEncounter: veryRareEncounter | alreadyBit,
            mercenaries: gen.mercenaries,
          };
        }
        break;

      case VeryRareEncounter.CAPTAIN_AHAB_VR:
        if (haveReflectiveShield && commanderPilot < MAXSKILL &&
            policeRecordScore > CRIMINALSCORE &&
            !(veryRareEncounter & alreadyBit)) {
          const gen = generateOpponent(OPP_FAMOUS_CAPTAIN, difficulty,
            policeRecordScore, currentWorth, warpSystem, solarSystems,
            mercenaries, wildStatus);
          return {
            encounterType: EncounterType.CAPTAIN_AHAB,
            opponent: gen.ship,
            veryRareEncounter: veryRareEncounter | alreadyBit,
            mercenaries: gen.mercenaries,
          };
        }
        break;

      case VeryRareEncounter.CAPTAIN_CONRAD_VR:
        if (haveMilitaryLaser && commanderEngineer < MAXSKILL &&
            policeRecordScore > CRIMINALSCORE &&
            !(veryRareEncounter & alreadyBit)) {
          const gen = generateOpponent(OPP_FAMOUS_CAPTAIN, difficulty,
            policeRecordScore, currentWorth, warpSystem, solarSystems,
            mercenaries, wildStatus);
          return {
            encounterType: EncounterType.CAPTAIN_CONRAD,
            opponent: gen.ship,
            veryRareEncounter: veryRareEncounter | alreadyBit,
            mercenaries: gen.mercenaries,
          };
        }
        break;

      case VeryRareEncounter.CAPTAIN_HUIE_VR:
        if (haveMilitaryLaser && commanderTrader < MAXSKILL &&
            policeRecordScore > CRIMINALSCORE &&
            !(veryRareEncounter & alreadyBit)) {
          const gen = generateOpponent(OPP_FAMOUS_CAPTAIN, difficulty,
            policeRecordScore, currentWorth, warpSystem, solarSystems,
            mercenaries, wildStatus);
          return {
            encounterType: EncounterType.CAPTAIN_HUIE,
            opponent: gen.ship,
            veryRareEncounter: veryRareEncounter | alreadyBit,
            mercenaries: gen.mercenaries,
          };
        }
        break;

      case VeryRareEncounter.BOTTLE_OLD_VR:
        if (!(veryRareEncounter & alreadyBit)) {
          const gen = generateOpponent(OPP_TRADER, difficulty, policeRecordScore,
            currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
          gen.ship.type = ShipTypeId.BOTTLE;
          gen.ship.hull = 10;
          return {
            encounterType: EncounterType.BOTTLE_OLD,
            opponent: gen.ship,
            veryRareEncounter: veryRareEncounter | alreadyBit,
            mercenaries: gen.mercenaries,
          };
        }
        break;

      case VeryRareEncounter.BOTTLE_GOOD_VR:
        if (!(veryRareEncounter & alreadyBit)) {
          const gen = generateOpponent(OPP_TRADER, difficulty, policeRecordScore,
            currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
          gen.ship.type = ShipTypeId.BOTTLE;
          gen.ship.hull = 10;
          return {
            encounterType: EncounterType.BOTTLE_GOOD,
            opponent: gen.ship,
            veryRareEncounter: veryRareEncounter | alreadyBit,
            mercenaries: gen.mercenaries,
          };
        }
        break;
    }
  }

  // No encounter this click
  return null;
}

// =============================================================================
// Action availability queries
// =============================================================================

/**
 * Whether the player can attack in this encounter.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canAttack(encounterType: number): boolean {
  switch (encounterType) {
    case EncounterType.POLICE_INSPECTION:
    case EncounterType.POLICE_ATTACK:
    case EncounterType.POLICE_FLEE:
    case EncounterType.POLICE_IGNORE:
    case EncounterType.PIRATE_ATTACK:
    case EncounterType.PIRATE_FLEE:
    case EncounterType.PIRATE_IGNORE:
    case EncounterType.PIRATE_SURRENDER:
    case EncounterType.TRADER_IGNORE:
    case EncounterType.TRADER_FLEE:
    case EncounterType.TRADER_ATTACK:
    case EncounterType.TRADER_SURRENDER:
    case EncounterType.TRADER_SELL:
    case EncounterType.TRADER_BUY:
    case EncounterType.SPACE_MONSTER_ATTACK:
    case EncounterType.SPACE_MONSTER_IGNORE:
    case EncounterType.DRAGONFLY_ATTACK:
    case EncounterType.DRAGONFLY_IGNORE:
    case EncounterType.MANTIS_ATTACK:
    case EncounterType.SCARAB_ATTACK:
    case EncounterType.SCARAB_IGNORE:
    case EncounterType.FAMOUS_CAPTAIN:
    case EncounterType.FAMOUS_CAPTAIN_ATTACK:
    case EncounterType.CAPTAIN_AHAB:
    case EncounterType.CAPTAIN_CONRAD:
    case EncounterType.CAPTAIN_HUIE:
    case EncounterType.POST_MARIE_POLICE:
      return true;
    default:
      return false;
  }
}

/**
 * Whether the player can flee in this encounter.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canFlee(encounterType: number): boolean {
  switch (encounterType) {
    case EncounterType.POLICE_INSPECTION:
    case EncounterType.POLICE_ATTACK:
    case EncounterType.PIRATE_ATTACK:
    case EncounterType.TRADER_ATTACK:
    case EncounterType.SPACE_MONSTER_ATTACK:
    case EncounterType.DRAGONFLY_ATTACK:
    case EncounterType.MANTIS_ATTACK:
    case EncounterType.SCARAB_ATTACK:
    case EncounterType.FAMOUS_CAPTAIN_ATTACK:
    case EncounterType.POST_MARIE_POLICE:
      return true;
    default:
      return false;
  }
}

/**
 * Whether the player can ignore this encounter.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canIgnore(encounterType: number): boolean {
  switch (encounterType) {
    case EncounterType.POLICE_FLEE:
    case EncounterType.POLICE_IGNORE:
    case EncounterType.PIRATE_FLEE:
    case EncounterType.PIRATE_IGNORE:
    case EncounterType.TRADER_IGNORE:
    case EncounterType.TRADER_FLEE:
    case EncounterType.TRADER_SELL:
    case EncounterType.TRADER_BUY:
    case EncounterType.SPACE_MONSTER_IGNORE:
    case EncounterType.DRAGONFLY_IGNORE:
    case EncounterType.SCARAB_IGNORE:
    case EncounterType.FAMOUS_CAPTAIN:
    case EncounterType.CAPTAIN_AHAB:
    case EncounterType.CAPTAIN_CONRAD:
    case EncounterType.CAPTAIN_HUIE:
    case EncounterType.MARIE_CELESTE:
    case EncounterType.BOTTLE_OLD:
    case EncounterType.BOTTLE_GOOD:
      return true;
    default:
      return false;
  }
}

/**
 * Whether the player can surrender in this encounter.
 * Surrender is available when police or pirates are attacking.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canSurrender(encounterType: number): boolean {
  switch (encounterType) {
    case EncounterType.POLICE_ATTACK:
    case EncounterType.PIRATE_ATTACK:
    case EncounterType.SCARAB_ATTACK:
      return true;
    default:
      return false;
  }
}

/**
 * Whether the player can submit to inspection.
 * Only available during police inspection encounters.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canSubmit(encounterType: number): boolean {
  return encounterType === EncounterType.POLICE_INSPECTION;
}

/**
 * Whether the player can bribe the opponent.
 * Available during police inspection and post-Marie police encounters.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canBribe(encounterType: number): boolean {
  return encounterType === EncounterType.POLICE_INSPECTION ||
         encounterType === EncounterType.POST_MARIE_POLICE;
}

/**
 * Whether the player can yield (give up narcotics from the Marie Celeste).
 * Only available during the post-Marie police encounter.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canYield(encounterType: number): boolean {
  return encounterType === EncounterType.POST_MARIE_POLICE;
}

/**
 * Whether the player can plunder the defeated opponent.
 * Available when the opponent has surrendered.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canPlunder(encounterType: number): boolean {
  return encounterType === EncounterType.TRADER_SURRENDER ||
         encounterType === EncounterType.PIRATE_SURRENDER;
}

/**
 * Whether the player can board the drifting ship (Marie Celeste).
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canBoard(encounterType: number): boolean {
  return encounterType === EncounterType.MARIE_CELESTE;
}

/**
 * Whether the player can meet with a famous captain.
 * Available for Ahab, Conrad, and Huie encounters.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canMeet(encounterType: number): boolean {
  return encounterType === EncounterType.CAPTAIN_AHAB ||
         encounterType === EncounterType.CAPTAIN_CONRAD ||
         encounterType === EncounterType.CAPTAIN_HUIE;
}

/**
 * Whether the player can drink from the bottle.
 * Available for bottle encounters.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canDrink(encounterType: number): boolean {
  return encounterType === EncounterType.BOTTLE_OLD ||
         encounterType === EncounterType.BOTTLE_GOOD;
}

/**
 * Whether the player can trade with the trader.
 * Available for trader sell and buy encounters.
 * Ported from the EncounterButtons logic in Encounter.c.
 */
export function canTrade(encounterType: number): boolean {
  return encounterType === EncounterType.TRADER_SELL ||
         encounterType === EncounterType.TRADER_BUY;
}

// =============================================================================
// Get available actions for an encounter type
// =============================================================================

/**
 * Returns the list of player action strings available for a given encounter
 * type. These map to the button labels in the encounter screen.
 * Ported from EncounterButtons() in Encounter.c.
 *
 * @param encounterType  The current encounter type
 * @returns              Array of action name strings
 */
export function getEncounterActions(encounterType: number): string[] {
  switch (encounterType) {
    case EncounterType.POLICE_INSPECTION:
      return ['Attack', 'Flee', 'Submit', 'Bribe'];

    case EncounterType.POST_MARIE_POLICE:
      return ['Attack', 'Flee', 'Yield', 'Bribe'];

    case EncounterType.POLICE_FLEE:
    case EncounterType.TRADER_FLEE:
    case EncounterType.PIRATE_FLEE:
      return ['Attack', 'Ignore'];

    case EncounterType.PIRATE_ATTACK:
    case EncounterType.POLICE_ATTACK:
    case EncounterType.SCARAB_ATTACK:
      return ['Attack', 'Flee', 'Surrender'];

    case EncounterType.FAMOUS_CAPTAIN_ATTACK:
      return ['Attack', 'Flee'];

    case EncounterType.TRADER_ATTACK:
    case EncounterType.SPACE_MONSTER_ATTACK:
    case EncounterType.DRAGONFLY_ATTACK:
    case EncounterType.MANTIS_ATTACK:
      return ['Attack', 'Flee'];

    case EncounterType.TRADER_IGNORE:
    case EncounterType.POLICE_IGNORE:
    case EncounterType.PIRATE_IGNORE:
    case EncounterType.SPACE_MONSTER_IGNORE:
    case EncounterType.DRAGONFLY_IGNORE:
    case EncounterType.SCARAB_IGNORE:
      return ['Attack', 'Ignore'];

    case EncounterType.TRADER_SURRENDER:
    case EncounterType.PIRATE_SURRENDER:
      return ['Attack', 'Plunder'];

    case EncounterType.MARIE_CELESTE:
      return ['Board', 'Ignore'];

    case EncounterType.CAPTAIN_AHAB:
    case EncounterType.CAPTAIN_CONRAD:
    case EncounterType.CAPTAIN_HUIE:
      return ['Attack', 'Ignore', 'Meet'];

    case EncounterType.BOTTLE_OLD:
    case EncounterType.BOTTLE_GOOD:
      return ['Drink', 'Ignore'];

    case EncounterType.TRADER_SELL:
    case EncounterType.TRADER_BUY:
      return ['Attack', 'Ignore', 'Trade'];

    default:
      return ['Ignore'];
  }
}

// =============================================================================
// Get encounter description/text
// =============================================================================

/**
 * Returns a human-readable description of the current encounter.
 * Ported from DrawEncounterForm() and EncounterDisplayNextAction() in Encounter.c.
 *
 * @param encounterType   The current encounter type
 * @param opponent        The opponent ship
 * @param clicks          Remaining clicks to destination
 * @param destSystemName  Name of the destination system
 * @param isCloakedFromOpponent  Whether the player ship is cloaked from the opponent
 * @param policeRecordScore  Player's police record (used for initial police attack text)
 * @returns               Object with encounterText and actionText strings
 */
export function getEncounterText(
  encounterType: number,
  opponent: Ship,
  clicks: number,
  destSystemName: string,
  isCloakedFromOpponent: boolean,
  policeRecordScore: number,
): { encounterText: string; actionText: string } {
  const opponentName = shipTypes[opponent.type].name.toLowerCase();

  // --- Encounter text (what you see) ---
  let encounterText: string;

  if (encounterType === EncounterType.POST_MARIE_POLICE) {
    encounterText = 'You encounter the Customs Police.';
  } else {
    const clickWord = clicks === 1 ? 'click' : 'clicks';
    let prefix = `At ${clicks} ${clickWord} from ${destSystemName}, you encounter `;

    if (isPoliceEncounter(encounterType)) {
      prefix += `a police ${opponentName}.`;
    } else if (isPirateEncounter(encounterType)) {
      if (opponent.type === ShipTypeId.MANTIS) {
        prefix += `an alien ${opponentName}.`;
      } else {
        prefix += `a pirate ${opponentName}.`;
      }
    } else if (isTraderEncounter(encounterType)) {
      prefix += `a trader ${opponentName}.`;
    } else if (isMonsterEncounter(encounterType)) {
      prefix += 'a space monster.';
    } else if (isDragonflyEncounter(encounterType)) {
      prefix += 'the Dragonfly.';
    } else if (isScarabEncounter(encounterType)) {
      prefix += `a stolen ${opponentName}.`;
    } else if (encounterType === EncounterType.MARIE_CELESTE) {
      prefix += 'a drifting ship.';
    } else if (encounterType === EncounterType.CAPTAIN_AHAB) {
      prefix += 'the famous Captain Ahab.';
    } else if (encounterType === EncounterType.CAPTAIN_CONRAD) {
      prefix += 'Captain Conrad.';
    } else if (encounterType === EncounterType.CAPTAIN_HUIE) {
      prefix += 'Captain Huie.';
    } else if (encounterType === EncounterType.BOTTLE_OLD ||
               encounterType === EncounterType.BOTTLE_GOOD) {
      prefix += 'a floating bottle.';
    } else if (isFamousEncounter(encounterType)) {
      prefix += `a famous captain's ${opponentName}.`;
    } else {
      prefix += `a ${opponentName}.`;
    }

    encounterText = prefix;
  }

  // --- Action text (what the opponent does next) ---
  let actionText: string;

  if (encounterType === EncounterType.POLICE_INSPECTION) {
    actionText = 'The police summon you to submit to an inspection.';
  } else if (encounterType === EncounterType.POST_MARIE_POLICE) {
    actionText = '"We know you removed illegal goods from the Marie Celeste. You must give them up at once!"';
  } else if (encounterType === EncounterType.POLICE_ATTACK &&
             policeRecordScore > CRIMINALSCORE) {
    // First display: they hail wanting surrender
    actionText = 'The police hail they want you to surrender.';
  } else if (encounterType === EncounterType.POLICE_FLEE ||
             encounterType === EncounterType.TRADER_FLEE ||
             encounterType === EncounterType.PIRATE_FLEE) {
    actionText = 'Your opponent is fleeing.';
  } else if (encounterType === EncounterType.PIRATE_ATTACK ||
             encounterType === EncounterType.POLICE_ATTACK ||
             encounterType === EncounterType.TRADER_ATTACK ||
             encounterType === EncounterType.SPACE_MONSTER_ATTACK ||
             encounterType === EncounterType.DRAGONFLY_ATTACK ||
             encounterType === EncounterType.SCARAB_ATTACK ||
             encounterType === EncounterType.FAMOUS_CAPTAIN_ATTACK ||
             encounterType === EncounterType.MANTIS_ATTACK) {
    actionText = 'Your opponent attacks.';
  } else if (encounterType === EncounterType.TRADER_IGNORE ||
             encounterType === EncounterType.POLICE_IGNORE ||
             encounterType === EncounterType.SPACE_MONSTER_IGNORE ||
             encounterType === EncounterType.DRAGONFLY_IGNORE ||
             encounterType === EncounterType.PIRATE_IGNORE ||
             encounterType === EncounterType.SCARAB_IGNORE) {
    if (isCloakedFromOpponent) {
      actionText = "It doesn't notice you.";
    } else {
      actionText = 'It ignores you.';
    }
  } else if (encounterType === EncounterType.TRADER_SELL ||
             encounterType === EncounterType.TRADER_BUY) {
    actionText = 'You are hailed with an offer to trade goods.';
  } else if (encounterType === EncounterType.TRADER_SURRENDER ||
             encounterType === EncounterType.PIRATE_SURRENDER) {
    actionText = 'Your opponent hails that he surrenders to you.';
  } else if (encounterType === EncounterType.MARIE_CELESTE) {
    actionText = 'The Marie Celeste appears to be completely abandoned.';
  } else if (isFamousEncounter(encounterType) &&
             encounterType !== EncounterType.FAMOUS_CAPTAIN_ATTACK) {
    actionText = 'The Captain requests a brief meeting with you.';
  } else if (encounterType === EncounterType.BOTTLE_OLD ||
             encounterType === EncounterType.BOTTLE_GOOD) {
    actionText = "It appears to be a rare bottle of Captain Marmoset's Skill Tonic!";
  } else {
    actionText = '';
  }

  return { encounterText, actionText };
}

/**
 * Returns a short label describing the opponent faction in combat messages.
 * Used for "The X hits you" / "You hit the X" messages during combat rounds.
 */
export function getOpponentLabel(encounterType: number, opponentType: number): string {
  if (isPoliceEncounter(encounterType)) return 'police ship';
  if (isPirateEncounter(encounterType)) {
    if (opponentType === ShipTypeId.MANTIS) return 'alien ship';
    return 'pirate ship';
  }
  if (isTraderEncounter(encounterType)) return 'trader ship';
  if (isMonsterEncounter(encounterType)) return 'monster';
  if (isDragonflyEncounter(encounterType)) return 'Dragonfly';
  if (isScarabEncounter(encounterType)) return 'Scarab';
  if (isFamousEncounter(encounterType)) return 'Captain';
  return 'opponent';
}

// =============================================================================
// Special encounter ship creation helpers
// =============================================================================

/**
 * Creates a space monster ship with the given hull (from monsterHull tracking).
 * The space monster has 3 military lasers and no shields.
 */
function createSpaceMonsterShip(hull?: number): Ship {
  const ship = createShip(ShipTypeId.SPACE_MONSTER);
  ship.weapon[0] = WeaponType.MILITARY_LASER;
  ship.weapon[1] = WeaponType.MILITARY_LASER;
  ship.weapon[2] = WeaponType.MILITARY_LASER;
  ship.crew[0] = MAXCREWMEMBER;
  ship.hull = hull ?? shipTypes[ShipTypeId.SPACE_MONSTER].hullStrength;
  return ship;
}

/**
 * Creates a Dragonfly ship for the quest encounter.
 * The dragonfly has military+pulse lasers and three lightning shields.
 */
function createDragonflyShip(): Ship {
  const ship = createShip(ShipTypeId.DRAGONFLY);
  // Global.c: one military laser, one pulse laser, three lightning shields,
  // an auto-repair system and a targeting system.
  ship.weapon[0] = WeaponType.MILITARY_LASER;
  ship.weapon[1] = WeaponType.PULSE_LASER;
  for (let i = 0; i < MAXSHIELD; i++) {
    ship.shield[i] = ShieldType.LIGHTNING_SHIELD;
    ship.shieldStrength[i] = shields[ShieldType.LIGHTNING_SHIELD].power;
  }
  ship.gadget[0] = GadgetType.AUTO_REPAIR_SYSTEM;
  ship.gadget[1] = GadgetType.TARGETING_SYSTEM;
  ship.crew[0] = MAXCREWMEMBER;
  ship.hull = shipTypes[ShipTypeId.DRAGONFLY].hullStrength;
  return ship;
}

/**
 * Creates a Scarab ship for the quest encounter at Og.
 * The scarab has 2 military lasers and full hull.
 */
function createScarabShip(): Ship {
  const ship = createShip(ShipTypeId.SCARAB);
  ship.weapon[0] = WeaponType.MILITARY_LASER;
  ship.weapon[1] = WeaponType.MILITARY_LASER;
  ship.crew[0] = MAXCREWMEMBER;
  ship.hull = shipTypes[ShipTypeId.SCARAB].hullStrength;
  return ship;
}

// =============================================================================
// Tradeable items check (for trade-in-orbit encounters)
// =============================================================================

/**
 * Checks whether a ship has any cargo items.
 * Simplified version of HasTradeableItems from the original C source.
 * The full trade eligibility check (tech levels, legal status) is handled
 * at the UI layer when the actual trade occurs.
 *
 * @param ship  The ship whose cargo to check
 * @returns     True if there are any cargo items on board
 */
function hasTradeableItems(ship: Ship): boolean {
  for (let i = 0; i < MAXTRADEITEM; i++) {
    if (ship.cargo[i] > 0) {
      return true;
    }
  }
  return false;
}

// =============================================================================
// Helper: ensure mercenaries array is large enough
// =============================================================================

/**
 * Clones and extends the mercenaries array to ensure it has at least
 * MAXCREWMEMBER+1 entries (for the opponent crew slot).
 */
function ensureMercsArray(mercenaries: CrewMember[]): CrewMember[] {
  const mercs = mercenaries.map(m => ({ ...m }));
  while (mercs.length <= MAXCREWMEMBER) {
    mercs.push({
      nameIndex: mercs.length,
      pilot: 1,
      fighter: 1,
      trader: 1,
      engineer: 1,
      curSystem: 0,
    });
  }
  return mercs;
}

// =============================================================================
// Helpers: effective skills of any ship (player or opponent)
// =============================================================================

/**
 * Highest raw value of one skill among a ship's crew. Mirrors the crew loop
 * of PilotSkill()/FighterSkill()/EngineerSkill() in Skill.c: Crew[0] first,
 * then the other berths until the first empty one.
 */
function maxCrewSkill(
  ship: Ship,
  mercenaries: CrewMember[],
  key: 'pilot' | 'fighter' | 'trader' | 'engineer',
): number {
  let max = 0;
  for (let i = 0; i < MAXCREW; i++) {
    const idx = ship.crew[i];
    if (idx < 0) {
      if (i === 0) continue;
      break;
    }
    const m = mercenaries[idx];
    if (m && m[key] > max) max = m[key];
  }
  return max;
}

/**
 * Effective engineer skill of a ship, as EngineerSkill() in Skill.c: best
 * crew engineer, +SKILLBONUS with an auto-repair system, adapted to the
 * difficulty. Used for the Cloaked() comparisons, which in C always compare
 * the full EngineerSkill() of both ships (gadget bonus included).
 */
function shipEngineerSkill(ship: Ship, mercenaries: CrewMember[], difficulty: number): number {
  let skill = maxCrewSkill(ship, mercenaries, 'engineer');
  if (hasGadget(ship, GadgetType.AUTO_REPAIR_SYSTEM)) skill += SKILLBONUS;
  return adaptDifficulty(skill, difficulty);
}

/**
 * Effective pilot, fighter and engineer skills of an opponent ship, exactly
 * as PilotSkill()/FighterSkill()/EngineerSkill() compute them in Skill.c for
 * the Opponent: best value over all opponent crew (Crew[0] is the generated
 * captain at Mercenary[MAXCREWMEMBER], the others are random mercenaries),
 * plus gadget bonuses (navigating +3 and cloaking +2 to pilot, targeting +3
 * to fighter, auto-repair +3 to engineer), adapted to the difficulty.
 *
 * These are the values ExecuteAttack(), the flee/escape rolls and
 * EnemyShipPrice() (bounty) use for the opponent.
 */
export function getOpponentSkills(
  opponent: Ship,
  mercenaries: CrewMember[],
  difficulty: number,
): { pilot: number; fighter: number; engineer: number } {
  let pilot = maxCrewSkill(opponent, mercenaries, 'pilot');
  if (hasGadget(opponent, GadgetType.NAVIGATING_SYSTEM)) pilot += SKILLBONUS;
  if (hasGadget(opponent, GadgetType.CLOAKING_DEVICE)) pilot += CLOAKBONUS;
  let fighter = maxCrewSkill(opponent, mercenaries, 'fighter');
  if (hasGadget(opponent, GadgetType.TARGETING_SYSTEM)) fighter += SKILLBONUS;
  return {
    pilot: adaptDifficulty(pilot, difficulty),
    fighter: adaptDifficulty(fighter, difficulty),
    engineer: shipEngineerSkill(opponent, mercenaries, difficulty),
  };
}

// =============================================================================
// Post-Marie Celeste police encounter
// =============================================================================

/**
 * Generates the post-Marie Celeste police encounter that occurs after
 * arrival if the player looted the Marie Celeste.
 * Ported from the end of Travel() in Traveler.c.
 *
 * @param difficulty         Current difficulty
 * @param policeRecordScore  Player's police record
 * @param currentWorth       Player's current worth
 * @param warpSystem         Destination system
 * @param solarSystems       Solar systems array
 * @param mercenaries        Mercenaries array
 * @param wildStatus         Wild quest status
 * @returns                  EncounterResult for the post-Marie police encounter
 */
export function generatePostMariePoliceEncounter(
  difficulty: number,
  policeRecordScore: number,
  currentWorth: number,
  warpSystem: number,
  solarSystems: SolarSystem[],
  mercenaries: CrewMember[],
  wildStatus: number,
): EncounterResult {
  const gen = generateOpponent(OPP_POLICE, difficulty, policeRecordScore,
    currentWorth, warpSystem, solarSystems, mercenaries, wildStatus);
  return {
    encounterType: EncounterType.POST_MARIE_POLICE,
    opponent: gen.ship,
    mercenaries: gen.mercenaries,
  };
}

// =============================================================================
// Re-export opponent type constants for use by callers
// =============================================================================

export {
  OPP_POLICE,
  OPP_PIRATE,
  OPP_TRADER,
  OPP_MANTIS,
  OPP_FAMOUS_CAPTAIN,
};
