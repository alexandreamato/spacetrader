// =============================================================================
// Space Trader - TypeScript Port
// Types and Enums
// Ported from the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

// -----------------------------------------------------------------------------
// Enums
// -----------------------------------------------------------------------------

export enum Difficulty {
  BEGINNER = 0,
  EASY = 1,
  NORMAL = 2,
  HARD = 3,
  IMPOSSIBLE = 4,
}

export enum TradeItemType {
  WATER = 0,
  FURS = 1,
  FOOD = 2,
  ORE = 3,
  GAMES = 4,
  FIREARMS = 5,
  MEDICINE = 6,
  MACHINERY = 7,
  NARCOTICS = 8,
  ROBOTS = 9,
}

export enum ShipTypeId {
  FLEA = 0,
  GNAT = 1,
  FIREFLY = 2,
  MOSQUITO = 3,
  BUMBLEBEE = 4,
  BEETLE = 5,
  HORNET = 6,
  GRASSHOPPER = 7,
  TERMITE = 8,
  WASP = 9,
  SPACE_MONSTER = 10,
  DRAGONFLY = 11,
  MANTIS = 12,
  SCARAB = 13,
  BOTTLE = 14,
}

export enum WeaponType {
  PULSE_LASER = 0,
  BEAM_LASER = 1,
  MILITARY_LASER = 2,
  MORGAN_LASER = 3,
}

export enum ShieldType {
  ENERGY_SHIELD = 0,
  REFLECTIVE_SHIELD = 1,
  LIGHTNING_SHIELD = 2,
}

export enum GadgetType {
  EXTRA_CARGO_BAYS = 0,
  AUTO_REPAIR_SYSTEM = 1,
  NAVIGATING_SYSTEM = 2,
  TARGETING_SYSTEM = 3,
  CLOAKING_DEVICE = 4,
  FUEL_COMPACTOR = 5,
}

export enum SkillType {
  PILOT = 0,
  FIGHTER = 1,
  TRADER = 2,
  ENGINEER = 3,
}

export enum SystemStatus {
  UNEVENTFUL = 0,
  WAR = 1,
  PLAGUE = 2,
  DROUGHT = 3,
  BOREDOM = 4,
  COLD = 5,
  CROP_FAILURE = 6,
  LACK_OF_WORKERS = 7,
}

export enum PoliticalSystemType {
  ANARCHY = 0,
  CAPITALIST_STATE = 1,
  COMMUNIST_STATE = 2,
  CONFEDERACY = 3,
  CORPORATE_STATE = 4,
  CYBERNETIC_STATE = 5,
  DEMOCRACY = 6,
  DICTATORSHIP = 7,
  FASCIST_STATE = 8,
  FEUDAL_STATE = 9,
  MILITARY_STATE = 10,
  MONARCHY = 11,
  PACIFIST_STATE = 12,
  SOCIALIST_STATE = 13,
  STATE_OF_SATORI = 14,
  TECHNOCRACY = 15,
  THEOCRACY = 16,
}

export enum SpecialResource {
  NOTHING_SPECIAL = 0,
  MINERAL_RICH = 1,
  MINERAL_POOR = 2,
  DESERT = 3,
  LOTS_OF_WATER = 4,
  RICH_SOIL = 5,
  POOR_SOIL = 6,
  RICH_FAUNA = 7,
  LIFELESS = 8,
  WEIRD_MUSHROOMS = 9,
  LOTS_OF_HERBS = 10,
  ARTISTIC = 11,
  WARLIKE = 12,
}

export enum SystemSize {
  TINY = 0,
  SMALL = 1,
  MEDIUM = 2,
  LARGE = 3,
  HUGE = 4,
}

export enum EncounterType {
  // Police encounters
  POLICE_INSPECTION = 0,
  POLICE_IGNORE = 1,
  POLICE_ATTACK = 2,
  POLICE_FLEE = 3,

  // Pirate encounters
  PIRATE_ATTACK = 10,
  PIRATE_FLEE = 11,
  PIRATE_IGNORE = 12,
  PIRATE_SURRENDER = 13,

  // Trader encounters
  TRADER_IGNORE = 20,
  TRADER_FLEE = 21,
  TRADER_ATTACK = 22,
  TRADER_SURRENDER = 23,
  TRADER_SELL = 24,
  TRADER_BUY = 25,
  TRADER_NO_TRADE = 26,

  // Special monsters
  SPACE_MONSTER_ATTACK = 30,
  SPACE_MONSTER_IGNORE = 31,
  DRAGONFLY_ATTACK = 40,
  DRAGONFLY_IGNORE = 41,
  MANTIS_ATTACK = 50,
  SCARAB_ATTACK = 60,
  SCARAB_IGNORE = 61,

  // Famous captains
  FAMOUS_CAPTAIN = 70,
  FAMOUS_CAPTAIN_ATTACK = 71,
  CAPTAIN_AHAB = 72,
  CAPTAIN_CONRAD = 73,
  CAPTAIN_HUIE = 74,

  // Special encounters
  MARIE_CELESTE = 80,
  BOTTLE_OLD = 81,
  BOTTLE_GOOD = 82,
  POST_MARIE_POLICE = 83,
}

export enum SpecialEventType {
  DRAGONFLY_DESTROYED = 0,
  FLY_BARATAS = 1,
  FLY_MELINA = 2,
  FLY_REGULAS = 3,
  MONSTER_KILLED = 4,
  MEDICINE_DELIVERY = 5,
  MOON_BOUGHT = 6,
  MOON_FOR_SALE = 7,
  SKILL_INCREASE = 8,
  TRIBBLE = 9,
  ERASE_RECORD = 10,
  BUY_TRIBBLE = 11,
  SPACE_MONSTER = 12,
  DRAGONFLY_QUEST = 13,
  CARGO_FOR_SALE = 14,
  INSTALL_LIGHTNING_SHIELD = 15,
  JAPORI_DISEASE = 16,
  LOTTERY_WINNER = 17,
  ARTIFACT_DELIVERY = 18,
  ALIEN_ARTIFACT = 19,
  AMBASSADOR_JAREK = 20,
  ALIEN_INVASION = 21,
  GEMULON_INVADED = 22,
  GET_FUEL_COMPACTOR = 23,
  EXPERIMENT = 24,
  TRANSPORT_WILD = 25,
  GET_REACTOR = 26,
  GET_SPECIAL_LASER = 27,
  SCARAB_QUEST = 28,
  GET_HULL_UPGRADED = 29,
  SCARAB_DESTROYED = 30,
  REACTOR_DELIVERED = 31,
  JAREK_GETS_OUT = 32,
  GEMULON_RESCUED = 33,
  EXPERIMENT_STOPPED = 34,
  EXPERIMENT_NOT_STOPPED = 35,
  WILD_GETS_OUT = 36,
}

export enum EndGameStatus {
  KILLED = 0,
  RETIRED = 1,
  MOON = 2,
}

export enum CargoSellOperation {
  SELL_CARGO = 1,
  DUMP_CARGO = 2,
  JETTISON_CARGO = 3,
}

export enum NewsEvent {
  WILD_ARRESTED = 90,
  CAUGHT_LITTERING = 91,
  EXPERIMENT_PERFORMED = 92,
  ARRIVAL_VIA_SINGULARITY = 93,
}

export enum VeryRareEncounter {
  MARIE_CELESTE_VR = 0,
  CAPTAIN_AHAB_VR = 1,
  CAPTAIN_CONRAD_VR = 2,
  CAPTAIN_HUIE_VR = 3,
  BOTTLE_OLD_VR = 4,
  BOTTLE_GOOD_VR = 5,
}

// -----------------------------------------------------------------------------
// Interfaces
// -----------------------------------------------------------------------------

export interface Ship {
  type: number;
  cargo: number[];          // length 10
  weapon: number[];         // length 3, -1 = empty
  shield: number[];         // length 3, -1 = empty
  shieldStrength: number[]; // length 3
  gadget: number[];         // length 3, -1 = empty
  crew: number[];           // length 3, -1 = empty (index into mercenaries)
  fuel: number;
  hull: number;
  tribbles: number;
}

export interface ShipTypeData {
  name: string;
  cargoBays: number;
  weaponSlots: number;
  shieldSlots: number;
  gadgetSlots: number;
  crewQuarters: number;
  fuelTanks: number;
  minTechLevel: number;
  costOfFuel: number;
  price: number;
  bounty: number;
  occurrence: number;
  hullStrength: number;
  police: number;       // -1 = never
  pirates: number;      // -1 = never
  traders: number;      // -1 = never
  repairCosts: number;
  size: number;
}

export interface SolarSystem {
  nameIndex: number;
  techLevel: number;
  politics: number;
  status: number;
  x: number;
  y: number;
  specialResources: number;
  size: number;
  qty: number[];        // length 10
  countDown: number;
  visited: boolean;
  special: number;      // -1 = none
}

export interface TradeItemData {
  name: string;
  techProduction: number;
  techUsage: number;
  techTopProduction: number;
  priceLowTech: number;
  priceInc: number;
  variance: number;
  doublePriceStatus: number;    // -1 = none
  cheapResource: number;        // -1 = none
  expensiveResource: number;    // -1 = none
  minTradePrice: number;
  maxTradePrice: number;
  roundOff: number;
}

export interface PoliticsData {
  name: string;
  reactionIllegal: number;
  strengthPolice: number;
  strengthPirates: number;
  strengthTraders: number;
  minTechLevel: number;
  maxTechLevel: number;
  bribeLevel: number;
  drugsOK: boolean;
  firearmsOK: boolean;
  wanted: number;       // trade item index or -1
}

export interface WeaponData {
  name: string;
  power: number;
  price: number;
  techLevel: number;
  chance: number;
}

export interface ShieldData {
  name: string;
  power: number;
  price: number;
  techLevel: number;
  chance: number;
}

export interface GadgetData {
  name: string;
  price: number;
  techLevel: number;
  chance: number;
}

export interface CrewMember {
  nameIndex: number;
  pilot: number;
  fighter: number;
  trader: number;
  engineer: number;
  curSystem: number;
}

export interface SpecialEventData {
  title: string;
  questString: string;
  price: number;
  occurrence: number;
  justAMessage: boolean;
}

export interface PoliceRecordData {
  name: string;
  minScore: number;
}

export interface ReputationData {
  name: string;
  minScore: number;
}

export interface HighScore {
  name: string;
  status: number;
  days: number;
  worth: number;
  difficulty: number;
}

export interface GameState {
  credits: number;
  debt: number;
  days: number;
  warpSystem: number;
  selectedShipType: number;
  buyPrice: number[];               // length 10
  sellPrice: number[];              // length 10
  shipPrice: number[];              // length 10 (buyable ships)
  galacticChartSystem: number;
  policeKills: number;
  traderKills: number;
  pirateKills: number;
  policeRecordScore: number;
  reputationScore: number;
  autoFuel: boolean;
  autoRepair: boolean;
  clicks: number;
  encounterType: number;
  raided: boolean;
  monsterStatus: number;
  dragonflyStatus: number;
  japoriDiseaseStatus: number;
  moonBought: boolean;
  monsterHull: number;
  commanderName: string;
  ship: Ship;
  opponent: Ship;
  mercenaries: CrewMember[];        // length 32 (index 0 = commander)
  solarSystems: SolarSystem[];      // length 120
  escapePod: boolean;
  insurance: boolean;
  noClaim: number;
  inspected: boolean;
  alwaysIgnoreTraders: boolean;
  wormholes: number[];              // length 6
  difficulty: number;
  buyingPrice: number[];            // length 10
  artifactOnBoard: boolean;
  reserveMoney: boolean;
  priceDifferences: boolean;
  leaveEmpty: number;
  tribbleMessage: boolean;
  alwaysInfo: boolean;
  alwaysIgnorePolice: boolean;
  alwaysIgnorePirates: boolean;
  textualEncounters: boolean;
  jarekStatus: number;
  invasionStatus: number;
  continuous: boolean;
  attackFleeing: boolean;
  experimentStatus: number;
  fabricRipProbability: number;
  veryRareEncounter: number;
  wildStatus: number;
  reactorStatus: number;
  trackedSystem: number;
  scarabStatus: number;
  alwaysIgnoreTradeInOrbit: boolean;
  alreadyPaidForNewspaper: boolean;
  gameLoaded: boolean;
  litterWarning: boolean;
  autoAttack: boolean;
  autoFlee: boolean;
  justLootedMarie: boolean;
  arrivedViaWormhole: boolean;
  canSuperWarp: boolean;
  possibleToGoThroughRip: boolean;
  newsEvents: number[];
  highScores: HighScore[];
}
