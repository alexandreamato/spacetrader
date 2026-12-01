// =============================================================================
// Space Trader - TypeScript Port
// Galaxy Generator (StartNewGame)
// Ported from the original Palm OS C source code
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
} from '../types';

import {
  MAXSOLARSYSTEM,
  MAXWORMHOLE,
  MAXCREWMEMBER,
  MAXTRADEITEM,
  MAXVERYRAREENCOUNTER,
  GALAXYWIDTH,
  GALAXYHEIGHT,
  MINDISTANCE,
  CLOSEDISTANCE,
  FABRICRIPINITIALPROBABILITY,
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
  const sys = systems[index];

  for (let i = 0; i < MAXTRADEITEM; i++) {
    const item = tradeItems[i];

    if (sys.techLevel < item.techProduction) {
      // System tech level too low to produce this item
      sys.qty[i] = 0;
    } else {
      // Base quantity depends on system size
      sys.qty[i] = ((9 + getRandom(5)) - Math.abs(item.techTopProduction - sys.techLevel)) *
        (1 + sys.size);

      // If the system's politics wanted good matches this item, boost quantity
      if (politics[sys.politics].wanted === i) {
        sys.qty[i] = (sys.qty[i] * 4) / 3;
      }

      // Special resource bonus/penalty
      if (sys.specialResources === item.cheapResource) {
        sys.qty[i] = (sys.qty[i] * 4) / 3;
      }
      if (sys.specialResources === item.expensiveResource) {
        sys.qty[i] = (sys.qty[i] * 3) / (4 + getRandom(1));
      }

      // Status effect: war/plague/etc can affect specific items
      if (sys.status > 0) {
        if (item.doublePriceStatus === sys.status) {
          sys.qty[i] = sys.qty[i] / 5;
        }
      }

      // Floor to integer
      sys.qty[i] = Math.floor(sys.qty[i]);

      // Ensure non-negative
      if (sys.qty[i] < 0) {
        sys.qty[i] = 0;
      }
    }
  }
}

// -----------------------------------------------------------------------------
// Helper: distance check for system placement
// -----------------------------------------------------------------------------

/**
 * Checks if a position (x, y) has a minimum distance from all existing systems.
 */
function tooCloseToOther(
  systems: SolarSystem[],
  count: number,
  x: number,
  y: number,
  minDist: number,
): boolean {
  for (let i = 0; i < count; i++) {
    if (sqrDistance(x, y, systems[i].x, systems[i].y) < sqr(minDist)) {
      return true;
    }
  }
  return false;
}

/**
 * Checks if a position (x, y) has at least one neighbor within closeDist.
 */
function hasCloseNeighbor(
  systems: SolarSystem[],
  count: number,
  x: number,
  y: number,
  closeDist: number,
): boolean {
  for (let i = 0; i < count; i++) {
    if (sqrDistance(x, y, systems[i].x, systems[i].y) <= sqr(closeDist)) {
      return true;
    }
  }
  return false;
}

// -----------------------------------------------------------------------------
// StartNewGame - Main Galaxy Generator
// -----------------------------------------------------------------------------

/**
 * Generates the complete initial game state for a new game of Space Trader.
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

  // Place the first 6 systems in a 3x2 grid pattern (for wormhole endpoints)
  for (let i = 0; i < MAXWORMHOLE; i++) {
    const x = Math.floor(
      ((CLOSEDISTANCE / 2) - getRandom(CLOSEDISTANCE)) +
      ((GALAXYWIDTH * (1 + 2 * (i % 3))) / 6),
    );
    const y = Math.floor(
      ((CLOSEDISTANCE / 2) - getRandom(CLOSEDISTANCE)) +
      ((GALAXYHEIGHT * (i < 3 ? 1 : 3)) / 4),
    );

    const politicsType = getRandom(17);
    let techLevel = getRandom(8);

    // Filter tech level to be within the political system's min/max
    if (techLevel < politics[politicsType].minTechLevel) {
      techLevel = politics[politicsType].minTechLevel;
    }
    if (techLevel > politics[politicsType].maxTechLevel) {
      techLevel = politics[politicsType].maxTechLevel;
    }

    systems.push({
      nameIndex: i,
      x: Math.max(0, Math.min(GALAXYWIDTH - 1, x)),
      y: Math.max(0, Math.min(GALAXYHEIGHT - 1, y)),
      techLevel,
      politics: politicsType,
      status: getRandom(100) < 15 ? 1 + getRandom(7) : SystemStatus.UNEVENTFUL,
      specialResources: getRandom(5) >= 3 ? 1 + getRandom(12) : SpecialResource.NOTHING_SPECIAL,
      size: getRandom(5),
      qty: new Array(MAXTRADEITEM).fill(0),
      countDown: 0,
      visited: false,
      special: -1,
    });
  }

  // Place the remaining systems randomly
  for (let i = MAXWORMHOLE; i < MAXSOLARSYSTEM; i++) {
    let x: number;
    let y: number;
    let attempts = 0;

    do {
      x = 1 + getRandom(GALAXYWIDTH - 2);
      y = 1 + getRandom(GALAXYHEIGHT - 2);
      attempts++;
      // Safety valve: after many attempts relax constraints
      if (attempts > 1000) break;
    } while (
      tooCloseToOther(systems, systems.length, x, y, MINDISTANCE + 1) ||
      !hasCloseNeighbor(systems, systems.length, x, y, CLOSEDISTANCE)
    );

    const politicsType = getRandom(17);
    let techLevel = getRandom(8);

    if (techLevel < politics[politicsType].minTechLevel) {
      techLevel = politics[politicsType].minTechLevel;
    }
    if (techLevel > politics[politicsType].maxTechLevel) {
      techLevel = politics[politicsType].maxTechLevel;
    }

    systems.push({
      nameIndex: i,
      x,
      y,
      techLevel,
      politics: politicsType,
      status: getRandom(100) < 15 ? 1 + getRandom(7) : SystemStatus.UNEVENTFUL,
      specialResources: getRandom(5) >= 3 ? 1 + getRandom(12) : SpecialResource.NOTHING_SPECIAL,
      size: getRandom(5),
      qty: new Array(MAXTRADEITEM).fill(0),
      countDown: 0,
      visited: false,
      special: -1,
    });
  }

  // =========================================================================
  // Step 2: Randomize positions by swapping pairs
  // =========================================================================
  for (let i = 0; i < MAXSOLARSYSTEM; i++) {
    const j = getRandom(MAXSOLARSYSTEM);
    // Swap x, y coordinates between system i and j
    const tmpX = systems[i].x;
    const tmpY = systems[i].y;
    systems[i].x = systems[j].x;
    systems[i].y = systems[j].y;
    systems[j].x = tmpX;
    systems[j].y = tmpY;
  }

  // =========================================================================
  // Step 3: Initialize wormholes (circular chain) and randomize order
  // =========================================================================
  // The first 6 systems are the wormhole endpoints (indices 0-5)
  const wormholes: number[] = [0, 1, 2, 3, 4, 5];

  // Shuffle wormhole indices
  for (let i = 0; i < MAXWORMHOLE; i++) {
    const j = getRandom(MAXWORMHOLE);
    const tmp = wormholes[i];
    wormholes[i] = wormholes[j];
    wormholes[j] = tmp;
  }

  // =========================================================================
  // Step 4: Initialize mercenaries
  // =========================================================================
  const mercenaries: CrewMember[] = [];

  // Commander at index 0
  mercenaries.push({
    nameIndex: 0,
    pilot: pilotSkill,
    fighter: fighterSkill,
    trader: traderSkill,
    engineer: engineerSkill,
    curSystem: 0, // Will be set later to starting system
  });

  // Generate remaining mercenaries (indices 1 through MAXCREWMEMBER)
  const usedSystems: Set<number> = new Set();
  usedSystems.add(KRAVATSYSTEM); // Don't place mercenaries at Kravat

  for (let i = 1; i <= MAXCREWMEMBER; i++) {
    // Pick a unique system for this mercenary
    let sys: number;
    do {
      sys = getRandom(MAXSOLARSYSTEM);
    } while (usedSystems.has(sys));
    usedSystems.add(sys);

    mercenaries.push({
      nameIndex: i,
      pilot: randomSkill(),
      fighter: randomSkill(),
      trader: randomSkill(),
      engineer: randomSkill(),
      curSystem: sys,
    });
  }

  // Zeethibal: the last mercenary is placed at system 255 (not a real system)
  mercenaries[MAXCREWMEMBER].curSystem = 255;

  // =========================================================================
  // Step 5: Place fixed special events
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

  // =========================================================================
  // Step 6: Place dynamic quest events
  // =========================================================================

  // Scarab: placed at a wormhole system
  systems[wormholes[getRandom(MAXWORMHOLE)]].special = SpecialEventType.SCARAB_QUEST;

  // Reactor: at a system that is >= 70 distance from Nix
  placeEventFarFrom(systems, SpecialEventType.GET_REACTOR, NIXSYSTEM, 70);

  // Alien artifact: at a hi-tech system (techLevel 7)
  placeEventAtTechLevel(systems, SpecialEventType.ALIEN_ARTIFACT, 7);

  // Alien invasion: at a system >= 70 distance from Gemulon
  placeEventFarFrom(systems, SpecialEventType.ALIEN_INVASION, GEMULONSYSTEM, 70);

  // Experiment: at a system >= 70 distance from Daled
  placeEventFarFrom(systems, SpecialEventType.EXPERIMENT, DALEDSYSTEM, 70);

  // =========================================================================
  // Step 7: Place random (non-fixed) events
  // =========================================================================
  // Random events start at MOON_FOR_SALE (index 7) and go through the end
  // of non-fixed events. ENDFIXED marks the boundary.
  for (let eventIdx = SpecialEventType.MOON_FOR_SALE; eventIdx < specialEvents.length; eventIdx++) {
    const event = specialEvents[eventIdx];

    // Skip events that have occurrence 0 (they are placed by fixed/dynamic logic)
    if (event.occurrence === 0) continue;

    // Place this event 'occurrence' times on random systems
    for (let count = 0; count < event.occurrence; count++) {
      let sysIdx: number;
      let attempts = 0;
      do {
        sysIdx = getRandom(MAXSOLARSYSTEM);
        attempts++;
        if (attempts > 1000) break;
      } while (systems[sysIdx].special !== -1);

      if (systems[sysIdx].special === -1) {
        systems[sysIdx].special = eventIdx;
      }
    }
  }

  // =========================================================================
  // Step 8: Initialize trade items for each system
  // =========================================================================
  for (let i = 0; i < MAXSOLARSYSTEM; i++) {
    initializeTradeitems(systems, i, difficulty);
  }

  // =========================================================================
  // Step 9: Select starting system
  // =========================================================================
  // The starting system must be:
  //   - Agricultural (techLevel 1)
  //   - Tech level between 1 and 5 (inclusive)
  //   - Have at least 3 reachable systems within Gnat fuel range (14 parsecs)
  const gnatFuelRange = shipTypes[ShipTypeId.GNAT].fuelTanks;
  let startSystem = 0;

  for (let i = 0; i < MAXSOLARSYSTEM; i++) {
    if (systems[i].techLevel !== 1) continue; // Agricultural
    if (systems[i].techLevel < 1 || systems[i].techLevel > 5) continue;

    // Count reachable systems
    let reachable = 0;
    for (let j = 0; j < MAXSOLARSYSTEM; j++) {
      if (i === j) continue;
      if (realDistance(systems[i].x, systems[i].y, systems[j].x, systems[j].y) <= gnatFuelRange) {
        reachable++;
      }
    }

    if (reachable >= 3) {
      startSystem = i;
      break;
    }
  }

  // Mark starting system as visited and clear its special event
  systems[startSystem].visited = true;
  systems[startSystem].special = -1;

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
    buyPrice: new Array(MAXTRADEITEM).fill(0),
    sellPrice: new Array(MAXTRADEITEM).fill(0),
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
    fabricRipProbability: FABRICRIPINITIALPROBABILITY,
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

// -----------------------------------------------------------------------------
// Dynamic event placement helpers
// -----------------------------------------------------------------------------

/**
 * Places a special event at a system that is at least `minDist` real distance
 * from the reference system, and that doesn't already have a special event.
 */
function placeEventFarFrom(
  systems: SolarSystem[],
  eventType: SpecialEventType,
  refSystem: number,
  minDist: number,
): void {
  let attempts = 0;
  let sysIdx: number;

  do {
    sysIdx = getRandom(MAXSOLARSYSTEM);
    attempts++;
    if (attempts > 1000) break;
  } while (
    systems[sysIdx].special !== -1 ||
    realDistance(
      systems[sysIdx].x,
      systems[sysIdx].y,
      systems[refSystem].x,
      systems[refSystem].y,
    ) < minDist
  );

  systems[sysIdx].special = eventType;
}

/**
 * Places a special event at a system with a specific tech level,
 * that doesn't already have a special event.
 */
function placeEventAtTechLevel(
  systems: SolarSystem[],
  eventType: SpecialEventType,
  techLevel: number,
): void {
  let attempts = 0;
  let sysIdx: number;

  do {
    sysIdx = getRandom(MAXSOLARSYSTEM);
    attempts++;
    if (attempts > 1000) break;
  } while (
    systems[sysIdx].special !== -1 ||
    systems[sysIdx].techLevel !== techLevel
  );

  systems[sysIdx].special = eventType;
}
