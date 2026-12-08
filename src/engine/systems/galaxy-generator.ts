// =============================================================================
// Space Trader - TypeScript Port
// Galaxy Generator (StartNewGame)
// Ported from the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  GameState,
  Ship,
  SolarSystem,
  CrewMember,
  Difficulty,
  SpecialEventType,
  ShipTypeId,
  WeaponType,
  PoliticalSystemType,
  SystemStatus,
  SpecialResource,
  TradeItemType,
} from '../types';

import {
  MAXSOLARSYSTEM,
  MAXWORMHOLE,
  MAXCREWMEMBER,
  MAXTRADEITEM,
  MAXSPECIALEVENT,
  MAXTECHLEVEL,
  MAXPOLITICS,
  MAXRESOURCES,
  MAXSIZE,
  MAXSTATUS,
  GALAXYWIDTH,
  GALAXYHEIGHT,
  MINDISTANCE,
  CLOSEDISTANCE,
  ENDFIXED,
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
  CLEANSCORE,
  HARMLESSREP,
  politics,
  tradeItems,
  shipTypes,
  specialEvents,
} from '../data';

import { getRandom, sqrDistance, realDistance, sqr } from '../utils';
import { randomSkill } from './skills';
import { determinePrices, recalculateBuyPrices } from './trading';

// -----------------------------------------------------------------------------
// Trade Item Initialization
// -----------------------------------------------------------------------------

/**
 * Initializes the trade item quantities for a given solar system based on
 * its tech level, politics, size, special resources, and status.
 *
 * @param systems    The full array of solar systems
 * @param index      Index of the system to initialize
 * @param difficulty Current game difficulty
 */
export function initializeTradeitems(
  systems: SolarSystem[],
  index: number,
  difficulty: number,
): void {
  // Faithful port of Traveler.c InitializeTradeitems() (integer arithmetic).
  const sys = systems[index];
  const pol = politics[sys.politics];

  for (let i = 0; i < MAXTRADEITEM; i++) {
    const item = tradeItems[i];

    if (
      (i === TradeItemType.NARCOTICS && !pol.drugsOK) ||
      (i === TradeItemType.FIREARMS && !pol.firearmsOK) ||
      sys.techLevel < item.techProduction
    ) {
      sys.qty[i] = 0;
      continue;
    }

    // The original uses SolarSystem[i].Size (trade item index used as the
    // system index). Replicated faithfully, as in travel.ts; systems not yet
    // generated count as size 0 (zero-initialised globals in the original).
    const sizeSystem = systems[i];
    const size = sizeSystem ? sizeSystem.size : 0;
    let qty =
      (9 + getRandom(5) - Math.abs(item.techTopProduction - sys.techLevel)) *
      (1 + size);

    // Because of the enormous profits possible, there shouldn't be too many
    // robots or narcotics available
    if (i === TradeItemType.ROBOTS || i === TradeItemType.NARCOTICS) {
      qty = Math.trunc((qty * (5 - difficulty)) / (6 - difficulty)) + 1;
    }

    if (item.cheapResource >= 0 && sys.specialResources === item.cheapResource) {
      qty = Math.trunc((qty * 4) / 3);
    }

    if (item.expensiveResource >= 0 && sys.specialResources === item.expensiveResource) {
      qty = (qty * 3) >> 2;
    }

    if (item.doublePriceStatus >= 0 && sys.status === item.doublePriceStatus) {
      qty = Math.trunc(qty / 5);
    }

    qty = qty - getRandom(10) + getRandom(10);

    sys.qty[i] = qty < 0 ? 0 : qty;
  }
}

// -----------------------------------------------------------------------------
// StartNewGame - Main Galaxy Generator
// -----------------------------------------------------------------------------

/**
 * Generates the complete initial game state for a new game of Space Trader.
 * Faithful port of Traveler.c StartNewGame() plus the price determination and
 * lottery placement done when the New Commander form is closed.
 *
 * @param commanderName  The player's chosen name
 * @param difficulty     Selected difficulty level
 * @param pilotSkill     Commander's initial pilot skill
 * @param fighterSkill   Commander's initial fighter skill
 * @param traderSkill    Commander's initial trader skill
 * @param engineerSkill  Commander's initial engineer skill
 * @returns              A fully initialized GameState object
 */
export function startNewGame(
  commanderName: string,
  difficulty: number,
  pilotSkill: number,
  fighterSkill: number,
  traderSkill: number,
  engineerSkill: number,
): GameState {
  // =========================================================================
  // Step 1: Generate solar systems
  // =========================================================================
  const systems: SolarSystem[] = [];
  const wormholes: number[] = [];

  let i = 0;
  while (i < MAXSOLARSYSTEM) {
    let x: number;
    let y: number;
    if (i < MAXWORMHOLE) {
      // Place the first systems somewhere in the centre
      x = ((CLOSEDISTANCE >> 1) - getRandom(CLOSEDISTANCE)) +
        Math.trunc((GALAXYWIDTH * (1 + 2 * (i % 3))) / 6);
      y = ((CLOSEDISTANCE >> 1) - getRandom(CLOSEDISTANCE)) +
        Math.trunc((GALAXYHEIGHT * (i < 3 ? 1 : 3)) / 4);
      wormholes[i] = i;
    } else {
      x = 1 + getRandom(GALAXYWIDTH - 2);
      y = 1 + getRandom(GALAXYHEIGHT - 2);
    }

    let closeFound = false;
    let redo = false;
    if (i >= MAXWORMHOLE) {
      for (let j = 0; j < i; j++) {
        const d2 = sqrDistance(systems[j].x, systems[j].y, x, y);
        // Minimum distance between any two systems not to be accepted
        if (d2 <= sqr(MINDISTANCE + 1)) {
          redo = true;
          break;
        }
        // There should be at least one system which is close enough
        if (d2 < sqr(CLOSEDISTANCE)) closeFound = true;
      }
    }
    if (redo) continue;
    if (i >= MAXWORMHOLE && !closeFound) continue;

    const techLevel = getRandom(MAXTECHLEVEL);
    const politicsType = getRandom(MAXPOLITICS);
    if (politics[politicsType].minTechLevel > techLevel) continue;
    if (politics[politicsType].maxTechLevel < techLevel) continue;

    const specialResources =
      getRandom(5) >= 3 ? 1 + getRandom(MAXRESOURCES - 1) : SpecialResource.NOTHING_SPECIAL;
    const size = getRandom(MAXSIZE);
    const status =
      getRandom(100) < 15 ? 1 + getRandom(MAXSTATUS - 1) : SystemStatus.UNEVENTFUL;

    systems[i] = {
      nameIndex: i,
      x,
      y,
      techLevel,
      politics: politicsType,
      status,
      specialResources,
      size,
      qty: new Array(MAXTRADEITEM).fill(0),
      countDown: 0,
      visited: false,
      special: -1,
    };

    initializeTradeitems(systems, i, difficulty);

    i++;
  }

  // =========================================================================
  // Step 2: Randomize the system locations a bit more, otherwise the systems
  // with the first names in the alphabet are all in the centre. Wormholes
  // follow their (central) coordinates.
  // =========================================================================
  for (i = 0; i < MAXSOLARSYSTEM; i++) {
    let d = 0;
    while (d < MAXWORMHOLE) {
      if (wormholes[d] === i) break;
      d++;
    }
    const j = getRandom(MAXSOLARSYSTEM);
    if (wormholes.includes(j)) continue;
    const tmpX = systems[i].x;
    const tmpY = systems[i].y;
    systems[i].x = systems[j].x;
    systems[i].y = systems[j].y;
    systems[j].x = tmpX;
    systems[j].y = tmpY;
    if (d < MAXWORMHOLE) wormholes[d] = j;
  }

  // Randomize wormhole order
  for (i = 0; i < MAXWORMHOLE; i++) {
    const j = getRandom(MAXWORMHOLE);
    const tmp = wormholes[i];
    wormholes[i] = wormholes[j];
    wormholes[j] = tmp;
  }

  // =========================================================================
  // Step 3: Initialize mercenaries
  // =========================================================================
  const mercenaries: CrewMember[] = [];

  // Commander at index 0
  mercenaries[0] = {
    nameIndex: 0,
    pilot: pilotSkill,
    fighter: fighterSkill,
    trader: traderSkill,
    engineer: engineerSkill,
    curSystem: 0, // Set below to the starting system
  };

  i = 1;
  while (i <= MAXCREWMEMBER) {
    const sys = getRandom(MAXSOLARSYSTEM);
    let redo = false;
    // Not more than one mercenary per system
    for (let j = 1; j < i; j++) {
      if (mercenaries[j].curSystem === sys) {
        redo = true;
        break;
      }
    }
    // Can't have another mercenary on Kravat, since Zeethibal could be there
    if (sys === KRAVATSYSTEM) redo = true;
    if (redo) continue;

    mercenaries[i] = {
      nameIndex: i,
      pilot: randomSkill(),
      fighter: randomSkill(),
      trader: randomSkill(),
      engineer: randomSkill(),
      curSystem: sys,
    };
    i++;
  }

  // Special individual: Zeethibal (Jonathan Wild's nephew) is not for hire yet
  mercenaries[MAXCREWMEMBER - 1].curSystem = 255;
  // Slot MAXCREWMEMBER holds opponent "super stats" in encounters; the
  // original never lists it for hire, so keep it out of every system.
  mercenaries[MAXCREWMEMBER].curSystem = 255;

  // =========================================================================
  // Step 4: Place fixed special events
  // =========================================================================
  systems[ACAMARSYSTEM].special = SpecialEventType.MONSTER_KILLED;
  systems[BARATASSYSTEM].special = SpecialEventType.FLY_BARATAS;
  systems[MELINASYSTEM].special = SpecialEventType.FLY_MELINA;
  systems[REGULASSYSTEM].special = SpecialEventType.FLY_REGULAS;
  systems[ZALKONSYSTEM].special = SpecialEventType.DRAGONFLY_DESTROYED;
  systems[JAPORISYSTEM].special = SpecialEventType.MEDICINE_DELIVERY;
  systems[UTOPIASYSTEM].special = SpecialEventType.MOON_BOUGHT;
  systems[DEVIDIASYSTEM].special = SpecialEventType.JAREK_GETS_OUT;
  systems[KRAVATSYSTEM].special = SpecialEventType.WILD_GETS_OUT;

  // Assign a wormhole location endpoint for the Scarab. It's possible that
  // ALL wormhole destinations are already taken. In that case, we don't
  // offer the Scarab quest.
  // The original's loop condition used && between "taken" and "is Gemulon/
  // Daled/Nix", so a wormhole at Gemulon, Daled or Nix was accepted and its
  // SCARABDESTROYED special then overwritten below, leaving a Scarab quest
  // that can never be completed. Implement the evident intent instead.
  let freeWormhole = false;
  let k = 0;
  let j = getRandom(MAXWORMHOLE);
  while (
    (systems[wormholes[j]].special !== -1 ||
      wormholes[j] === GEMULONSYSTEM ||
      wormholes[j] === DALEDSYSTEM ||
      wormholes[j] === NIXSYSTEM) &&
    k < 20
  ) {
    j = getRandom(MAXWORMHOLE);
    k++;
  }
  if (k < 20) {
    freeWormhole = true;
    systems[wormholes[j]].special = SpecialEventType.SCARAB_DESTROYED;
  }

  // Morgan's reactor: closest free system at least 70 parsecs from Nix.
  // (The original compared the distance d instead of the index i with
  // Gemulon/Daled, so the reactor could land there and be overwritten.)
  let d = 999;
  k = -1;
  for (i = 0; i < MAXSOLARSYSTEM; i++) {
    const dist = realDistance(
      systems[NIXSYSTEM].x, systems[NIXSYSTEM].y, systems[i].x, systems[i].y,
    );
    if (dist >= 70 && dist < d && systems[i].special < 0 &&
        i !== GEMULONSYSTEM && i !== DALEDSYSTEM) {
      k = i;
      d = dist;
    }
  }
  if (k >= 0) {
    systems[k].special = SpecialEventType.GET_REACTOR;
    systems[NIXSYSTEM].special = SpecialEventType.REACTOR_DELIVERED;
  }

  // Artifact delivery destination: a free hi-tech system
  let alienArtifactAvailable = true;
  i = 0;
  while (i < MAXSOLARSYSTEM) {
    d = 1 + getRandom(MAXSOLARSYSTEM - 1);
    if (systems[d].special < 0 && systems[d].techLevel >= MAXTECHLEVEL - 1 &&
        d !== GEMULONSYSTEM && d !== DALEDSYSTEM) {
      systems[d].special = SpecialEventType.ARTIFACT_DELIVERY;
      break;
    }
    i++;
  }
  if (i >= MAXSOLARSYSTEM) alienArtifactAvailable = false;

  // Alien invasion: closest free system at least 70 parsecs from Gemulon.
  // (The original tested the previous best k instead of i against Daled.)
  d = 999;
  k = -1;
  for (i = 0; i < MAXSOLARSYSTEM; i++) {
    const dist = realDistance(
      systems[GEMULONSYSTEM].x, systems[GEMULONSYSTEM].y, systems[i].x, systems[i].y,
    );
    if (dist >= 70 && dist < d && systems[i].special < 0 &&
        i !== DALEDSYSTEM && i !== GEMULONSYSTEM) {
      k = i;
      d = dist;
    }
  }
  if (k >= 0) {
    systems[k].special = SpecialEventType.ALIEN_INVASION;
    systems[GEMULONSYSTEM].special = SpecialEventType.GEMULON_RESCUED;
  }

  // Dangerous experiment: closest free system at least 70 parsecs from Daled
  d = 999;
  k = -1;
  for (i = 0; i < MAXSOLARSYSTEM; i++) {
    const dist = realDistance(
      systems[DALEDSYSTEM].x, systems[DALEDSYSTEM].y, systems[i].x, systems[i].y,
    );
    if (dist >= 70 && dist < d && systems[i].special < 0) {
      k = i;
      d = dist;
    }
  }
  if (k >= 0) {
    systems[k].special = SpecialEventType.EXPERIMENT;
    systems[DALEDSYSTEM].special = SpecialEventType.EXPERIMENT_STOPPED;
  }

  // =========================================================================
  // Step 5: Place random (non-fixed) events
  // =========================================================================
  for (let ev = SpecialEventType.MOON_FOR_SALE; ev < MAXSPECIALEVENT - ENDFIXED; ev++) {
    let occurrence = specialEvents[ev].occurrence;
    if (ev === SpecialEventType.ALIEN_ARTIFACT && !alienArtifactAvailable) occurrence = 0;
    for (let n = 0; n < occurrence; n++) {
      let redo = true;
      while (redo) {
        d = 1 + getRandom(MAXSOLARSYSTEM - 1);
        if (systems[d].special < 0) {
          if (freeWormhole || ev !== SpecialEventType.SCARAB_QUEST) {
            systems[d].special = ev;
          }
          redo = false;
        }
      }
    }
  }

  // =========================================================================
  // Step 6: Select starting system
  // =========================================================================
  const gnatFuelRange = shipTypes[ShipTypeId.GNAT].fuelTanks;
  let startSystem = 0;
  for (i = 0; i < 200; i++) {
    startSystem = getRandom(MAXSOLARSYSTEM);
    const cur = systems[startSystem];
    if (cur.special >= 0) continue;

    // Seek at least an agricultural planet as start planet (but not too hi-tech)
    if (i < 100 && (cur.techLevel <= 0 || cur.techLevel >= 6)) continue;

    // Make sure at least three other systems can be reached
    let reachable = 0;
    for (j = 0; j < MAXSOLARSYSTEM; j++) {
      if (j === startSystem) continue;
      if (sqrDistance(systems[j].x, systems[j].y, cur.x, cur.y) <= sqr(gnatFuelRange)) {
        reachable++;
        if (reachable >= 3) break;
      }
    }
    if (reachable < 3) continue;

    break;
  }

  // Lottery winner on Beginner/Easy (done when the New Commander form closes)
  if (difficulty < Difficulty.NORMAL && systems[startSystem].special < 0) {
    systems[startSystem].special = SpecialEventType.LOTTERY_WINNER;
  }

  // The System Information screen marks the system as visited
  systems[startSystem].visited = true;

  // Set commander's current system
  mercenaries[0].curSystem = startSystem;

  // =========================================================================
  // Step 10: Create starting ship (Gnat)
  // =========================================================================
  const startShip: Ship = {
    type: ShipTypeId.GNAT,
    cargo: new Array(MAXTRADEITEM).fill(0),
    weapon: [WeaponType.PULSE_LASER, -1, -1],
    shield: [-1, -1, -1],
    shieldStrength: [0, 0, 0],
    gadget: [-1, -1, -1],
    crew: [0, -1, -1], // Commander is crew[0]
    fuel: shipTypes[ShipTypeId.GNAT].fuelTanks,
    hull: shipTypes[ShipTypeId.GNAT].hullStrength,
    tribbles: 0,
  };

  // Create an empty opponent ship placeholder
  const emptyOpponent: Ship = {
    type: 0,
    cargo: new Array(MAXTRADEITEM).fill(0),
    weapon: [-1, -1, -1],
    shield: [-1, -1, -1],
    shieldStrength: [0, 0, 0],
    gadget: [-1, -1, -1],
    crew: [-1, -1, -1],
    fuel: 0,
    hull: 0,
    tribbles: 0,
  };

  // =========================================================================
  // Determine prices at the starting system (done in the original when the
  // New Commander form is closed). Police record starts clean.
  // =========================================================================
  const { sellPrice: initialSellPrice } = determinePrices(
    startSystem, systems, CLEANSCORE,
  );
  const initialBuyPrice = recalculateBuyPrices(
    startSystem, systems, initialSellPrice, startShip, mercenaries,
    0, CLEANSCORE, difficulty,
  );

  // =========================================================================
  // Build the complete initial GameState
  // =========================================================================
  const gameState: GameState = {
    // Financial
    credits: 1000,
    debt: 0,
    days: 0,

    // Navigation
    warpSystem: startSystem,
    selectedShipType: -1,
    galacticChartSystem: startSystem,

    // Prices (initialized empty; will be computed on first system visit)
    buyPrice: initialBuyPrice,
    sellPrice: initialSellPrice,
    shipPrice: new Array(MAXTRADEITEM).fill(0),
    buyingPrice: new Array(MAXTRADEITEM).fill(0),

    // Combat stats
    policeKills: 0,
    traderKills: 0,
    pirateKills: 0,
    policeRecordScore: CLEANSCORE,
    reputationScore: HARMLESSREP,

    // Settings
    autoFuel: false,
    autoRepair: false,
    reserveMoney: false,
    priceDifferences: false,
    alwaysInfo: false,
    alwaysIgnorePolice: false,
    alwaysIgnoreTraders: false,
    alwaysIgnorePirates: false,
    alwaysIgnoreTradeInOrbit: false,
    textualEncounters: false,
    continuous: false,
    attackFleeing: false,
    autoAttack: false,
    autoFlee: false,

    // Encounter state
    clicks: 0,
    encounterType: 0,
    raided: false,
    inspected: false,

    // Quest statuses
    monsterStatus: 0,
    dragonflyStatus: 0,
    japoriDiseaseStatus: 0,
    jarekStatus: 0,
    invasionStatus: 0,
    experimentStatus: 0,
    wildStatus: 0,
    reactorStatus: 0,
    scarabStatus: 0,
    monsterHull: shipTypes[ShipTypeId.SPACE_MONSTER].hullStrength,

    // Moon
    moonBought: false,

    // Ships
    ship: startShip,
    opponent: emptyOpponent,
    commanderName,
    mercenaries,
    solarSystems: systems,

    // Misc state
    escapePod: false,
    insurance: false,
    noClaim: 0,
    wormholes,
    difficulty,
    artifactOnBoard: false,
    leaveEmpty: 0,
    tribbleMessage: false,

    // Fabric rip / warp
    fabricRipProbability: 0, // Set when the experiment is performed
    veryRareEncounter: 0,
    canSuperWarp: false,
    possibleToGoThroughRip: false,

    // Tracking
    trackedSystem: -1,

    // Newspaper
    alreadyPaidForNewspaper: false,
    newsEvents: [],

    // Misc flags
    gameLoaded: true,
    litterWarning: false,
    justLootedMarie: false,
    arrivedViaWormhole: false,

    // High scores (start empty)
    highScores: [],
  };

  return gameState;
}
