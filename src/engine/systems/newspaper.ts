// =============================================================================
// Space Trader - TypeScript Port
// Newspaper System
// Ported from SystemInfoEvent.c (DrawNewspaperForm, addNewsEvent, etc.)
// =============================================================================

import {
  SolarSystem,
  GameState,
  SystemStatus,
  SpecialEventType,
  NewsEvent,
  PoliticalSystemType,
} from '../types';

import {
  solarSystemNames,
  shipTypes,
  politics,
  MAXSOLARSYSTEM,
  MAXTECHLEVEL,
  VILLAINSCORE,
  HEROSCORE,
} from '../data';

import { getRandom, realDistance } from '../utils';

// =============================================================================
// Constants
// =============================================================================

/** Number of newspaper names per political system type */
const MAXMASTHEADS = 3;

/** Number of canned filler stories per political system type */
const MAXSTORIES = 4;

/** Probability factor of a nearby-system story being shown */
const STORYPROBABILITY = Math.floor(50 / MAXTECHLEVEL);

// =============================================================================
// Interfaces
// =============================================================================

export interface NewspaperContent {
  /** The newspaper name/masthead */
  masthead: string;
  /** Array of headline strings */
  headlines: string[];
}

// =============================================================================
// Newspaper Mastheads
// =============================================================================

/**
 * Mastheads indexed by PoliticalSystemType. Each political system has 3
 * possible newspaper names. Names starting with:
 *   "+" are prefixed with the system name (e.g., "+' Times" -> "Sol Times")
 *   "*" are prefixed with "The " + system name (e.g., "*' Herald" -> "The Sol Herald")
 *   Otherwise used as-is.
 *
 * Reconstructed from the original Palm OS string resources
 * (AnarchyMastheadsStringList through TheocracyMastheadsStringList).
 */
const mastheads: string[][] = [
  // 0: ANARCHY
  ["* Anarchy", "+ Absent Government", "* Daily Riot"],
  // 1: CAPITALIST_STATE
  ["* Capitalist", "+ Free Trade Times", "* Stock Market Daily"],
  // 2: COMMUNIST_STATE
  ["* People's Voice", "+ Worker's Daily", "* Proletariat"],
  // 3: CONFEDERACY
  ["* Confederacy Times", "+ Confederate", "* Alliance Post"],
  // 4: CORPORATE_STATE
  ["* Corporate Quarterly", "+ Bottom Line", "* Fiscal Times"],
  // 5: CYBERNETIC_STATE
  ["* Circuit", "+ Neural Net News", "* Digital Times"],
  // 6: DEMOCRACY
  ["* Daily Planet", "+ Democrat", "* Tribune"],
  // 7: DICTATORSHIP
  ["* Diktat", "+ Leader's Voice", "* State Press"],
  // 8: FASCIST_STATE
  ["* Regime", "+ Iron Boot Herald", "* State News"],
  // 9: FEUDAL_STATE
  ["* Town Crier", "+ King's Herald", "* Royal Tribune"],
  // 10: MILITARY_STATE
  ["* War Gazette", "+ Military Tribune", "* Sentinel"],
  // 11: MONARCHY
  ["* Monarch Herald", "+ Royal Times", "* Crown Gazette"],
  // 12: PACIFIST_STATE
  ["* Peace Gazette", "+ Olive Branch", "* Pacifist"],
  // 13: SOCIALIST_STATE
  ["* Socialist Worker", "+ Commune Times", "* Collective"],
  // 14: STATE_OF_SATORI
  ["* Satori", "+ Enlightened Times", "* Inner Light"],
  // 15: TECHNOCRACY
  ["* Tech Times", "+ Innovation Herald", "* Science Tribune"],
  // 16: THEOCRACY
  ["* Prophet", "+ Sacred Herald", "* Faithful Times"],
];

// =============================================================================
// Canned Headlines by Political System Type
// =============================================================================

/**
 * Filler headlines per political system type. These are shown when no
 * "real news" (nearby system statuses) is available.
 *
 * Reconstructed from the original Palm OS string resources
 * (AnarchyHeadlinesStringList through TheocracyHeadlinesStringList).
 * Each political type has MAXSTORIES (4) filler headlines.
 */
const cannedHeadlines: string[][] = [
  // 0: ANARCHY
  [
    "Panic Buying at Local Markets!",
    "Looting Breaks Out Near Shopping District!",
    "Gang Warfare Erupts in Streets!",
    "Chaos Reigns as Government Collapses!",
  ],
  // 1: CAPITALIST_STATE
  [
    "Stocks Climb to New Record Highs!",
    "Corporate Merger Creates Mega-Company!",
    "Free Trade Agreement Signed!",
    "Entrepreneurs Celebrate Business Incentives!",
  ],
  // 2: COMMUNIST_STATE
  [
    "Five-Year Plan Ahead of Schedule!",
    "Workers' Paradise Declared a Success!",
    "Collective Farming Output Up 12%!",
    "State Industries Report Record Output!",
  ],
  // 3: CONFEDERACY
  [
    "Alliance Senate Reaches Accord on Trade!",
    "Member States Pledge Mutual Defense!",
    "Confederate Forces Conduct Training Exercise!",
    "New Member State Welcomed into Alliance!",
  ],
  // 4: CORPORATE_STATE
  [
    "Quarterly Profits Exceed Expectations!",
    "CEO Announces Aggressive Expansion Plans!",
    "Corporate Board Approves New Dividend!",
    "Market Analysis Predicts Growth!",
  ],
  // 5: CYBERNETIC_STATE
  [
    "AI Network Upgrade Complete!",
    "Cybernetic Enhancement Sales Up 30%!",
    "New Neural Interface Protocol Released!",
    "System-Wide Network Efficiency Improved!",
  ],
  // 6: DEMOCRACY
  [
    "Election Results Announced!",
    "Citizens Debate New Environmental Bill!",
    "Opposition Challenges Government Policy!",
    "Voter Turnout Reaches Record High!",
  ],
  // 7: DICTATORSHIP
  [
    "Great Leader Celebrates Anniversary!",
    "State Declares Day of National Unity!",
    "Supreme Commander Visits Frontier!",
    "New Loyalty Oath Required of All Citizens!",
  ],
  // 8: FASCIST_STATE
  [
    "State Approves New Security Measures!",
    "Military Parade Showcases Latest Hardware!",
    "Enemies of the State Rounded Up!",
    "National Pride Rally Draws Record Attendance!",
  ],
  // 9: FEUDAL_STATE
  [
    "Royal Wedding Announced!",
    "Harvest Festival Draws Visitors from Afar!",
    "King Issues New Decree on Land Rights!",
    "Knights Joust for Honor and Glory!",
  ],
  // 10: MILITARY_STATE
  [
    "Military Exercises Conclude Successfully!",
    "Defense Budget Increased by 20%!",
    "General Promoted to Supreme Commander!",
    "New Weapons System Tested Successfully!",
  ],
  // 11: MONARCHY
  [
    "Heir to Throne Announces Betrothal!",
    "Royal Court Celebrates Centennial!",
    "Monarch Issues New Trade Edict!",
    "Court Intrigues Revealed by Insider!",
  ],
  // 12: PACIFIST_STATE
  [
    "Peace Conference Makes Progress!",
    "Demilitarization Plan Moves Forward!",
    "Non-Violence Movement Gains Momentum!",
    "Conflict Resolution Center Opens!",
  ],
  // 13: SOCIALIST_STATE
  [
    "Government Expands Social Programs!",
    "Universal Healthcare System Extended!",
    "Education Budget Doubled!",
    "Workers' Benefits Increased Across Sectors!",
  ],
  // 14: STATE_OF_SATORI
  [
    "Meditation Retreat Attracts Thousands!",
    "Inner Peace Achieved, Masters Report!",
    "Enlightenment Levels Rise Among Citizens!",
    "Ancient Wisdom Texts Rediscovered!",
  ],
  // 15: TECHNOCRACY
  [
    "Breakthrough in Quantum Research!",
    "New Algorithm Revolutionizes Data Processing!",
    "Tech Council Approves Innovation Grant!",
    "Scientists Develop New Alloy Material!",
  ],
  // 16: THEOCRACY
  [
    "High Council Declares Day of Prayer!",
    "New Temple Construction Begins!",
    "Pilgrims Flock to Holy Sites!",
    "Sacred Texts Reinterpreted by Scholars!",
  ],
];

// =============================================================================
// Seeded Random Number Generator
// =============================================================================

/**
 * A simple seeded PRNG for deterministic newspaper generation.
 * The original used RandSeed(WarpSystem, Days) to ensure the same newspaper
 * content is shown for the same system+day combination. Uses a simple
 * linear congruential generator.
 */
function createSeededRng(seed1: number, seed2: number): (max: number) => number {
  let state = ((seed1 + 1) * 31 + (seed2 + 1) * 127) & 0x7fffffff;
  if (state === 0) state = 1;
  return function getSeededRandom(max: number): number {
    // LCG: state = (state * 1103515245 + 12345) mod 2^31
    state = ((state * 1103515245 + 12345) & 0x7fffffff);
    return state % max;
  };
}

// =============================================================================
// Newspaper Name Generation
// =============================================================================

/**
 * Generates the newspaper name (masthead) for a given solar system.
 * Uses the warpSystem modulus to select from the 3 mastheads for the
 * system's political type, then applies prefix codes:
 *   "*" -> "The " + systemName + rest
 *   "+" -> systemName + rest
 *   otherwise -> raw name
 *
 * From original SystemInfoEvent.c - DrawNewspaperForm masthead logic.
 *
 * @param curSystem    Index of the current solar system
 * @param solarSystems Array of all solar systems
 * @returns            The newspaper name string
 */
export function getNewspaperName(
  curSystem: number,
  solarSystems: SolarSystem[],
): string {
  const system = solarSystems[curSystem];
  const systemName = solarSystemNames[system.nameIndex];
  const politicsIndex = Math.min(system.politics, mastheads.length - 1);
  const mastheadOptions = mastheads[politicsIndex];
  const mastheadIdx = curSystem % MAXMASTHEADS;
  const template = mastheadOptions[mastheadIdx];

  if (template.startsWith('*')) {
    return "The " + systemName + template.substring(1);
  } else if (template.startsWith('+')) {
    return systemName + template.substring(1);
  }
  return template;
}

/**
 * Returns the cost to buy a newspaper, which is (difficulty + 1) credits.
 * From original SystemInfoEvent.c - newspaper purchase logic.
 */
export function getNewspaperPrice(difficulty: number): number {
  return difficulty + 1;
}

// =============================================================================
// Headline Generation
// =============================================================================

/**
 * Generates newspaper headlines for the current system. This is a faithful
 * port of DrawNewspaperForm() from the original SystemInfoEvent.c.
 *
 * The headline generation follows this priority order:
 *   1. Special news events (from newsEvents array) - quest completions, etc.
 *   2. System-specific quest status headlines
 *   3. Local system status (war, plague, drought, etc.)
 *   4. Character-specific news (villain/hero)
 *   5. Littering news event
 *   6. Nearby system status reports (within fuel range or via wormhole)
 *   7. Canned filler headlines if no real news was generated
 *
 * @param curSystem     Index of the current solar system
 * @param solarSystems  Array of all solar systems
 * @param gameState     The full game state (for quest statuses, police record, etc.)
 * @returns             Array of headline strings
 */
export function generateHeadlines(
  curSystem: number,
  solarSystems: SolarSystem[],
  gameState: GameState,
): string[] {
  const headlines: string[] = [];
  const system = solarSystems[curSystem];
  const systemName = solarSystemNames[system.nameIndex];
  const newsEvents = gameState.newsEvents;

  // Helper to check if a news event is active
  const isNewsEvent = (event: number): boolean => newsEvents.includes(event);

  // Create seeded RNG for deterministic nearby-system stories
  const seededRandom = createSeededRng(gameState.warpSystem, gameState.days);

  // -------------------------------------------------------------------------
  // 1. Special news events (highest priority)
  // -------------------------------------------------------------------------

  // Captain Huie attacked
  if (isNewsEvent(100)) { // CAPTAINHUIEATTACKED
    headlines.push("Famed Captain Huie Attacked by Brigand!");
  }

  // Experiment performed (fabric rip)
  if (isNewsEvent(NewsEvent.EXPERIMENT_PERFORMED)) {
    headlines.push("Travelers Report Timespace Damage, Warp Problems!");
  }

  // Captain Huie destroyed
  if (isNewsEvent(110)) { // CAPTAINHUIEDESTROYED
    headlines.push("Citizens Mourn Destruction of Captain Huie's Ship!");
  }

  // Captain Ahab attacked
  if (isNewsEvent(102)) { // CAPTAINAHABATTACKED
    headlines.push("Thug Assaults Captain Ahab!");
  }

  // Captain Ahab destroyed
  if (isNewsEvent(112)) { // CAPTAINAHABDESTROYED
    headlines.push("Destruction of Captain Ahab's Ship Causes Anger!");
  }

  // Captain Conrad attacked
  if (isNewsEvent(101)) { // CAPTAINCONRADATTACKED
    headlines.push("Captain Conrad Comes Under Attack By Criminal!");
  }

  // Captain Conrad destroyed
  if (isNewsEvent(111)) { // CAPTAINCONRADDESTROYED
    headlines.push("Captain Conrad's Ship Destroyed by Villain!");
  }

  // Monster killed
  if (isNewsEvent(SpecialEventType.MONSTER_KILLED)) {
    headlines.push("Hero Slays Space Monster! Parade, Honors Planned for Today.");
  }

  // Wild arrested
  if (isNewsEvent(NewsEvent.WILD_ARRESTED)) {
    headlines.push("Notorious Criminal Jonathan Wild Arrested!");
  }

  // Monster threatening (system has MONSTERKILLED special but monster not killed yet)
  if (system.special === SpecialEventType.MONSTER_KILLED && gameState.monsterStatus === 1) {
    headlines.push("Space Monster Threatens Homeworld!");
  }

  // Scarab harassing (system has SCARABDESTROYED special but scarab still active)
  if (system.special === SpecialEventType.SCARAB_DESTROYED && gameState.scarabStatus === 1) {
    headlines.push("Wormhole Travelers Harassed by Unusual Ship!");
  }

  // Experiment stopped
  if (isNewsEvent(SpecialEventType.EXPERIMENT_STOPPED)) {
    headlines.push("Scientists Cancel High-profile Test! Committee to Investigate Design.");
  }

  // Experiment not stopped
  if (isNewsEvent(SpecialEventType.EXPERIMENT_NOT_STOPPED)) {
    headlines.push("Huge Explosion Reported at Research Facility.");
  }

  // Dragonfly quest started
  if (isNewsEvent(SpecialEventType.DRAGONFLY_QUEST)) {
    headlines.push("Experimental Craft Stolen! Critics Demand Security Review.");
  }

  // Scarab quest started
  if (isNewsEvent(SpecialEventType.SCARAB_QUEST)) {
    headlines.push("Security Scandal: Test Craft Confirmed Stolen.");
  }

  // Dragonfly sightings
  if (isNewsEvent(SpecialEventType.FLY_BARATAS)) {
    headlines.push("Investigators Report Strange Craft.");
  }

  if (isNewsEvent(SpecialEventType.FLY_MELINA)) {
    headlines.push("Rumors Continue: Melina Orbitted by Odd Starcraft.");
  }

  if (isNewsEvent(SpecialEventType.FLY_REGULAS)) {
    headlines.push("Strange Ship Observed in Regulas Orbit.");
  }

  // Dragonfly at Zalkon but not yet destroyed
  if (
    system.special === SpecialEventType.DRAGONFLY_DESTROYED &&
    gameState.dragonflyStatus === 4 &&
    !isNewsEvent(SpecialEventType.DRAGONFLY_DESTROYED)
  ) {
    headlines.push("Unidentified Ship: A Threat to Zalkon?");
  }

  // Dragonfly destroyed
  if (isNewsEvent(SpecialEventType.DRAGONFLY_DESTROYED)) {
    headlines.push("Spectacular Display as Stolen Ship Destroyed in Fierce Space Battle.");
  }

  // Scarab destroyed
  if (isNewsEvent(SpecialEventType.SCARAB_DESTROYED)) {
    headlines.push("Wormhole Traffic Delayed as Stolen Craft Destroyed.");
  }

  // Medicine delivery
  if (isNewsEvent(SpecialEventType.MEDICINE_DELIVERY)) {
    headlines.push("Disease Antidotes Arrive! Health Officials Optimistic.");
  }

  // Japori disease
  if (isNewsEvent(SpecialEventType.JAPORI_DISEASE)) {
    headlines.push("Editorial: We Must Help Japori!");
  }

  // Artifact delivery
  if (isNewsEvent(SpecialEventType.ARTIFACT_DELIVERY)) {
    headlines.push("Scientist Adds Alien Artifact to Museum Collection.");
  }

  // Jarek gets out
  if (isNewsEvent(SpecialEventType.JAREK_GETS_OUT)) {
    headlines.push("Ambassador Jarek Returns from Crisis.");
  }

  // Wild gets out
  if (isNewsEvent(SpecialEventType.WILD_GETS_OUT)) {
    headlines.push("Rumors Suggest Known Criminal J. Wild May Come to Kravat!");
  }

  // Gemulon rescued
  if (isNewsEvent(SpecialEventType.GEMULON_RESCUED)) {
    headlines.push("Invasion Imminent! Plans in Place to Repel Hostile Invaders.");
  }

  // Gemulon NOT rescued (invasion devastated)
  if (
    system.special === SpecialEventType.GEMULON_RESCUED &&
    !isNewsEvent(SpecialEventType.GEMULON_RESCUED)
  ) {
    headlines.push("Alien Invasion Devastates Planet!");
  }

  // Alien invasion warning
  if (isNewsEvent(SpecialEventType.ALIEN_INVASION)) {
    headlines.push("Editorial: Who Will Warn Gemulon?");
  }

  // Arrival via singularity
  if (isNewsEvent(NewsEvent.ARRIVAL_VIA_SINGULARITY)) {
    headlines.push("Travelers Claim Sighting of Ship Materializing in Orbit!");
  }

  // -------------------------------------------------------------------------
  // 2. Local system status information
  // -------------------------------------------------------------------------
  if (system.status > 0) {
    switch (system.status) {
      case SystemStatus.WAR:
        headlines.push("War News: Offensives Continue!");
        break;
      case SystemStatus.PLAGUE:
        headlines.push("Plague Spreads! Outlook Grim.");
        break;
      case SystemStatus.DROUGHT:
        headlines.push("No Rain in Sight!");
        break;
      case SystemStatus.BOREDOM:
        headlines.push("Editors: Won't Someone Entertain Us?");
        break;
      case SystemStatus.COLD:
        headlines.push("Cold Snap Continues!");
        break;
      case SystemStatus.CROP_FAILURE:
        headlines.push("Serious Crop Failure! Must We Ration?");
        break;
      case SystemStatus.LACK_OF_WORKERS:
        headlines.push("Jobless Rate at All-Time Low!");
        break;
    }
  }

  // -------------------------------------------------------------------------
  // 3. Character-specific news (based on police record)
  // -------------------------------------------------------------------------
  if (gameState.policeRecordScore <= VILLAINSCORE) {
    const villainHeadlines = [
      `Police Warning: ${gameState.commanderName} Will Dock At ${systemName}!`,
      `Notorious Criminal ${gameState.commanderName} Sighted in ${systemName}!`,
      `Locals Rally to Deny Spaceport Access to ${gameState.commanderName}!`,
      `Terror Strikes Locals on Arrival of ${gameState.commanderName}!`,
    ];
    const idx = seededRandom(villainHeadlines.length);
    headlines.push(villainHeadlines[idx]);
  }

  if (gameState.policeRecordScore >= HEROSCORE) {
    const heroHeadlines = [
      `Locals Welcome Visiting Hero ${gameState.commanderName}!`,
      `Famed Hero ${gameState.commanderName} to Visit System!`,
      `Large Turnout At Spaceport to Welcome ${gameState.commanderName}!`,
    ];
    const idx = seededRandom(heroHeadlines.length);
    headlines.push(heroHeadlines[idx]);
  }

  // -------------------------------------------------------------------------
  // 4. Caught littering
  // -------------------------------------------------------------------------
  if (isNewsEvent(NewsEvent.CAUGHT_LITTERING)) {
    headlines.push(
      `Police Trace Orbiting Space Litter to ${gameState.commanderName}.`
    );
  }

  // -------------------------------------------------------------------------
  // 5. Nearby system status reports
  // -------------------------------------------------------------------------
  let realNews = false;
  const fuelRange = shipTypes[gameState.ship.type].fuelTanks;

  for (let i = 0; i < MAXSOLARSYSTEM && i < solarSystems.length; i++) {
    if (i === curSystem) continue;

    const otherSystem = solarSystems[i];
    const dist = realDistance(
      system.x, system.y,
      otherSystem.x, otherSystem.y,
    );

    const inRange = dist <= fuelRange || wormholeExists(curSystem, i, gameState.wormholes);

    if (inRange && otherSystem.status > 0) {
      const otherName = solarSystemNames[otherSystem.nameIndex];

      // Special stories that always get shown
      if (otherSystem.special === SpecialEventType.MOON_FOR_SALE) {
        headlines.push(`Seller in ${otherName} System has Utopian Moon available.`);
      }
      if (otherSystem.special === SpecialEventType.BUY_TRIBBLE) {
        headlines.push(`Collector in ${otherName} System seeks to purchase Tribbles.`);
      }

      // Probability-based status stories
      const chance = STORYPROBABILITY * system.techLevel + 10 * (5 - gameState.difficulty);
      if (seededRandom(100) <= chance) {
        const prefixes = [
          "Reports of",
          "News of",
          "New Rumors of",
          "Sources say",
          "Notice:",
          "Evidence Suggests",
        ];
        const prefix = prefixes[seededRandom(prefixes.length)];

        let statusText = "";
        switch (otherSystem.status) {
          case SystemStatus.WAR:
            statusText = "Strife and War";
            break;
          case SystemStatus.PLAGUE:
            statusText = "Plague Outbreaks";
            break;
          case SystemStatus.DROUGHT:
            statusText = "Severe Drought";
            break;
          case SystemStatus.BOREDOM:
            statusText = "Terrible Boredom";
            break;
          case SystemStatus.COLD:
            statusText = "Cold Weather";
            break;
          case SystemStatus.CROP_FAILURE:
            statusText = "Crop Failures";
            break;
          case SystemStatus.LACK_OF_WORKERS:
            statusText = "Labor Shortages";
            break;
        }

        if (statusText) {
          headlines.push(`${prefix} ${statusText} in the ${otherName} System.`);
          realNews = true;
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 6. Canned filler headlines (if no real news about nearby systems)
  // -------------------------------------------------------------------------
  if (!realNews) {
    const politicsIndex = Math.min(system.politics, cannedHeadlines.length - 1);
    const stories = cannedHeadlines[politicsIndex];
    const shown: boolean[] = new Array(MAXSTORIES).fill(false);
    const numToShow = 1 + seededRandom(MAXSTORIES);

    for (let i = 0; i < numToShow; i++) {
      const j = seededRandom(MAXSTORIES);
      if (!shown[j]) {
        headlines.push(stories[j]);
        shown[j] = true;
      }
    }
  }

  return headlines;
}

// =============================================================================
// Full Newspaper Generation (convenience wrapper)
// =============================================================================

/**
 * Generates a complete newspaper with masthead and headlines.
 * This is the main entry point for displaying a newspaper.
 *
 * @param curSystem     Index of the current solar system
 * @param solarSystems  Array of all solar systems
 * @param gameState     The full game state
 * @returns             NewspaperContent with masthead and headlines
 */
export function generateNewspaper(
  curSystem: number,
  solarSystems: SolarSystem[],
  gameState: GameState,
): NewspaperContent {
  return {
    masthead: getNewspaperName(curSystem, solarSystems),
    headlines: generateHeadlines(curSystem, solarSystems, gameState),
  };
}

// =============================================================================
// News Event Management
// =============================================================================

/**
 * Adds a news event to the events array (max MAXSPECIALNEWSEVENTS = 5).
 * Returns the updated array.
 *
 * From original SystemInfoEvent.c - addNewsEvent.
 */
export function addNewsEvent(events: number[], event: number): number[] {
  const MAXSPECIALNEWSEVENTS = 5;
  if (events.length >= MAXSPECIALNEWSEVENTS) {
    return events;
  }
  return [...events, event];
}

/**
 * Replaces a news event with another. If originalEvent is -1, just adds
 * the replacement. If the original is found, replaces it in place.
 *
 * From original SystemInfoEvent.c - replaceNewsEvent.
 */
export function replaceNewsEvent(
  events: number[],
  originalEvent: number,
  replacementEvent: number,
): number[] {
  if (originalEvent === -1) {
    return addNewsEvent(events, replacementEvent);
  }

  const updated = [...events];
  for (let i = 0; i < updated.length; i++) {
    if (updated[i] === originalEvent) {
      updated[i] = replacementEvent;
    }
  }
  return updated;
}

/**
 * Resets the news events array, returning an empty array.
 * Called at the start of each new warp.
 *
 * From original SystemInfoEvent.c - resetNewsEvents.
 */
export function resetNewsEvents(): number[] {
  return [];
}

/**
 * Returns the most recently added news event, or -1 if none.
 *
 * From original SystemInfoEvent.c - latestNewsEvent.
 */
export function latestNewsEvent(events: number[]): number {
  if (events.length === 0) return -1;
  return events[events.length - 1];
}

/**
 * Checks if a specific news event is in the events array.
 *
 * From original SystemInfoEvent.c - isNewsEvent.
 */
export function isNewsEvent(events: number[], event: number): boolean {
  return events.includes(event);
}

// =============================================================================
// Internal Helpers
// =============================================================================

/**
 * Checks whether a wormhole exists between two systems.
 * Wormholes are stored as pairs: wormholes[0]<->wormholes[3],
 * wormholes[1]<->wormholes[4], wormholes[2]<->wormholes[5].
 */
function wormholeExists(a: number, b: number, wormholes: number[]): boolean {
  for (let i = 0; i < 3; i++) {
    if (
      (wormholes[i] === a && wormholes[i + 3] === b) ||
      (wormholes[i] === b && wormholes[i + 3] === a)
    ) {
      return true;
    }
  }
  return false;
}
