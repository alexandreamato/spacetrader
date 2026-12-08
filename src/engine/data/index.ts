// =============================================================================
// Space Trader - TypeScript Port
// Data Tables
// Ported from the original Palm OS C source code
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import {
  ShipTypeData,
  TradeItemData,
  PoliticsData,
  WeaponData,
  ShieldData,
  GadgetData,
  SpecialEventData,
  PoliceRecordData,
  ReputationData,
  Ship,
} from '../types';

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

export const MAXTRADEITEM = 10;
export const MAXSHIPTYPE = 10; // buyable ships
export const MAXWEAPONTYPE = 3;
export const MAXSHIELDTYPE = 2;
export const MAXGADGETTYPE = 5;
export const MAXWEAPON = 3;
export const MAXSHIELD = 3;
export const MAXGADGET = 3;
export const MAXCREW = 3;
export const MAXCREWMEMBER = 31;
export const MAXSOLARSYSTEM = 120;
export const MAXWORMHOLE = 6;
export const MAXSKILL = 10;
export const MAXSKILLTYPE = 4;
export const SKILLBONUS = 3;
export const CLOAKBONUS = 2;
export const MAXTRIBBLES = 100000;
export const UPGRADEDHULL = 50;
export const MAXRANGE = 20;
export const MAXPOLITICS = 17;
export const MAXTECHLEVEL = 8;
export const MAXSIZE = 5;
export const MAXSTATUS = 8;
export const MAXRESOURCES = 13;
export const MAXPOLICERECORD = 10;
export const MAXREPUTATION = 9;
export const MAXDIFFICULTY = 5;
export const MAXSPECIALEVENT = 37;
export const ENDFIXED = 7;
export const COSTMOON = 500000;
export const MAXHIGHSCORE = 3;
export const MAXVERYRAREENCOUNTER = 6;
export const CHANCEOFVERYRAREENCOUNTER = 5;
export const CHANCEOFTRADEINORBIT = 100;
export const GALAXYWIDTH = 150;
export const GALAXYHEIGHT = 110;
export const MINDISTANCE = 6;
export const CLOSEDISTANCE = 13;
export const WORMHOLEDISTANCE = 3;
export const DEBTWARNING = 75000;
export const DEBTTOOLARGE = 100000;
export const FABRICRIPINITIALPROBABILITY = 25;
export const TRIBBLESONSCREEN = 31;

// Police record score thresholds
export const PSYCHOPATHSCORE = -70;
export const VILLAINSCORE = -30;
export const CRIMINALSCORE = -10;
export const DUBIOUSSCORE = -5;
export const CLEANSCORE = 0;
export const LAWFULSCORE = 5;
export const TRUSTEDSCORE = 10;
export const HELPERSCORE = 25;
export const HEROSCORE = 75;

// Score changes
export const ATTACKPOLICESCORE = -3;
export const KILLPOLICESCORE = -6;
export const CAUGHTWITHWILDSCORE = -4;
export const ATTACKTRADERSCORE = -2;
export const PLUNDERTRADERSCORE = -2;
export const KILLTRADERSCORE = -4;
export const ATTACKPIRATESCORE = 0;
export const KILLPIRATESCORE = 1;
export const PLUNDERPIRATESCORE = -1;
export const TRAFFICKING = -1;
export const FLEEFROMINSPECTION = -2;
export const TAKEMARIENARCOTICS = -4;

// Reputation thresholds
export const HARMLESSREP = 0;
export const MOSTLYHARMLESSREP = 10;
export const POORREP = 20;
export const AVERAGEREP = 40;
export const ABOVEAVERAGEREP = 80;
export const COMPETENTREP = 150;
export const DANGEROUSREP = 300;
export const DEADLYREP = 600;
export const ELITEREP = 1500;

// Special system indices
export const ACAMARSYSTEM = 0;
export const BARATASSYSTEM = 6;
export const DALEDSYSTEM = 17;
export const DEVIDIASYSTEM = 22;
export const GEMULONSYSTEM = 32;
export const JAPORISYSTEM = 41;
export const KRAVATSYSTEM = 50;
export const MELINASYSTEM = 59;
export const NIXSYSTEM = 67;
export const OGSYSTEM = 70;
export const REGULASSYSTEM = 82;
export const SOLSYSTEM = 92;
export const UTOPIASYSTEM = 109;
export const ZALKONSYSTEM = 118;

// Start countdown
export const startCountdown = (difficulty: number): number => 3 + difficulty;

// -----------------------------------------------------------------------------
// Ship Types (15 total: 10 buyable + 5 special)
// -----------------------------------------------------------------------------

export const shipTypes: ShipTypeData[] = [
  //                       name            cargo  wpn shd gad crew fuel tech fuelCost  price      bounty occ  hull    pol  pir  trd  repair size
  { name: "Flea",          cargoBays: 10,  weaponSlots: 0, shieldSlots: 0, gadgetSlots: 0, crewQuarters: 1, fuelTanks: 20, minTechLevel: 4, costOfFuel: 1,  price: 2000,     bounty: 5,    occurrence: 2,  hullStrength: 25,  police: -1, pirates: -1, traders: 0,  repairCosts: 1,  size: 0 },
  { name: "Gnat",          cargoBays: 15,  weaponSlots: 1, shieldSlots: 0, gadgetSlots: 1, crewQuarters: 1, fuelTanks: 14, minTechLevel: 5, costOfFuel: 2,  price: 10000,    bounty: 50,   occurrence: 28, hullStrength: 100, police: 0,  pirates: 0,  traders: 0,  repairCosts: 1,  size: 1 },
  { name: "Firefly",       cargoBays: 20,  weaponSlots: 1, shieldSlots: 1, gadgetSlots: 1, crewQuarters: 1, fuelTanks: 17, minTechLevel: 5, costOfFuel: 3,  price: 25000,    bounty: 75,   occurrence: 20, hullStrength: 100, police: 0,  pirates: 0,  traders: 0,  repairCosts: 1,  size: 1 },
  { name: "Mosquito",      cargoBays: 15,  weaponSlots: 2, shieldSlots: 1, gadgetSlots: 1, crewQuarters: 1, fuelTanks: 13, minTechLevel: 5, costOfFuel: 5,  price: 30000,    bounty: 100,  occurrence: 20, hullStrength: 100, police: 0,  pirates: 1,  traders: 0,  repairCosts: 1,  size: 1 },
  { name: "Bumblebee",     cargoBays: 25,  weaponSlots: 1, shieldSlots: 2, gadgetSlots: 2, crewQuarters: 2, fuelTanks: 15, minTechLevel: 5, costOfFuel: 7,  price: 60000,    bounty: 125,  occurrence: 15, hullStrength: 100, police: 1,  pirates: 1,  traders: 0,  repairCosts: 1,  size: 2 },
  { name: "Beetle",        cargoBays: 50,  weaponSlots: 0, shieldSlots: 1, gadgetSlots: 1, crewQuarters: 3, fuelTanks: 14, minTechLevel: 5, costOfFuel: 10, price: 80000,    bounty: 50,   occurrence: 3,  hullStrength: 50,  police: -1, pirates: -1, traders: 0,  repairCosts: 1,  size: 2 },
  { name: "Hornet",        cargoBays: 20,  weaponSlots: 3, shieldSlots: 2, gadgetSlots: 1, crewQuarters: 2, fuelTanks: 16, minTechLevel: 6, costOfFuel: 15, price: 100000,   bounty: 200,  occurrence: 6,  hullStrength: 150, police: 2,  pirates: 3,  traders: 1,  repairCosts: 2,  size: 3 },
  { name: "Grasshopper",   cargoBays: 30,  weaponSlots: 2, shieldSlots: 2, gadgetSlots: 3, crewQuarters: 3, fuelTanks: 15, minTechLevel: 6, costOfFuel: 15, price: 150000,   bounty: 300,  occurrence: 2,  hullStrength: 150, police: 3,  pirates: 4,  traders: 2,  repairCosts: 3,  size: 3 },
  { name: "Termite",       cargoBays: 60,  weaponSlots: 1, shieldSlots: 3, gadgetSlots: 2, crewQuarters: 3, fuelTanks: 13, minTechLevel: 7, costOfFuel: 20, price: 225000,   bounty: 300,  occurrence: 2,  hullStrength: 200, police: 4,  pirates: 5,  traders: 3,  repairCosts: 4,  size: 4 },
  { name: "Wasp",          cargoBays: 35,  weaponSlots: 3, shieldSlots: 2, gadgetSlots: 2, crewQuarters: 3, fuelTanks: 14, minTechLevel: 7, costOfFuel: 20, price: 300000,   bounty: 500,  occurrence: 2,  hullStrength: 200, police: 5,  pirates: 6,  traders: 4,  repairCosts: 5,  size: 4 },
  // Non-buyable ships (special encounters)
  { name: "Space monster",  cargoBays: 0,  weaponSlots: 3, shieldSlots: 0, gadgetSlots: 0, crewQuarters: 1, fuelTanks: 1,  minTechLevel: 8, costOfFuel: 1,  price: 500000,   bounty: 0,    occurrence: 0,  hullStrength: 500, police: 8,  pirates: 8,  traders: 8 , repairCosts: 1,  size: 4 },
  { name: "Dragonfly",      cargoBays: 0,  weaponSlots: 2, shieldSlots: 3, gadgetSlots: 2, crewQuarters: 1, fuelTanks: 1,  minTechLevel: 8, costOfFuel: 1,  price: 500000,   bounty: 0,    occurrence: 0,  hullStrength: 10,  police: 8,  pirates: 8,  traders: 8 , repairCosts: 1,  size: 1 },
  { name: "Mantis",          cargoBays: 0,  weaponSlots: 3, shieldSlots: 1, gadgetSlots: 3, crewQuarters: 3, fuelTanks: 1,  minTechLevel: 8, costOfFuel: 1,  price: 500000,   bounty: 0,    occurrence: 0,  hullStrength: 300, police: 8,  pirates: 8,  traders: 8 , repairCosts: 1,  size: 2 },
  { name: "Scarab",          cargoBays: 20, weaponSlots: 2, shieldSlots: 0, gadgetSlots: 0, crewQuarters: 2, fuelTanks: 1,  minTechLevel: 8, costOfFuel: 1,  price: 500000,   bounty: 0,    occurrence: 0,  hullStrength: 400, police: 8,  pirates: 8,  traders: 8 , repairCosts: 1,  size: 3 },
  { name: "Bottle",          cargoBays: 0,  weaponSlots: 0, shieldSlots: 0, gadgetSlots: 0, crewQuarters: 0, fuelTanks: 1,  minTechLevel: 8, costOfFuel: 1,  price: 100,      bounty: 0,    occurrence: 0,  hullStrength: 10,  police: 8,  pirates: 8,  traders: 8 , repairCosts: 1,  size: 1 },
];

// -----------------------------------------------------------------------------
// Trade Items (10)
// -----------------------------------------------------------------------------

export const tradeItems: TradeItemData[] = [
  //                      name         techProd techUse techTop priceLow priceInc var  dblStatus cheapRes   expRes    minPrice maxPrice roundOff
  { name: "Water",       techProduction: 0, techUsage: 0, techTopProduction: 2, priceLowTech: 30,   priceInc: +3,  variance: 4,  doublePriceStatus: 3,  cheapResource: 4,  expensiveResource: 3,  minTradePrice: 30,   maxTradePrice: 50,   roundOff: 1 },
  { name: "Furs",        techProduction: 0, techUsage: 0, techTopProduction: 0, priceLowTech: 250,  priceInc: +10, variance: 10, doublePriceStatus: 5,  cheapResource: 7,  expensiveResource: 8,  minTradePrice: 230,  maxTradePrice: 280,  roundOff: 5 },
  { name: "Food",        techProduction: 1, techUsage: 0, techTopProduction: 1, priceLowTech: 100,  priceInc: +5,  variance: 5,  doublePriceStatus: 6,  cheapResource: 5,  expensiveResource: 6,  minTradePrice: 90,   maxTradePrice: 160,  roundOff: 5 },
  { name: "Ore",         techProduction: 2, techUsage: 2, techTopProduction: 3, priceLowTech: 350,  priceInc: +20, variance: 10, doublePriceStatus: 1,  cheapResource: 1,  expensiveResource: 2,  minTradePrice: 350,  maxTradePrice: 420,  roundOff: 10 },
  { name: "Games",       techProduction: 3, techUsage: 1, techTopProduction: 6, priceLowTech: 250,  priceInc: -10, variance: 5,  doublePriceStatus: 4,  cheapResource: 11, expensiveResource: -1, minTradePrice: 160,  maxTradePrice: 270,  roundOff: 5 },
  { name: "Firearms",    techProduction: 3, techUsage: 1, techTopProduction: 5, priceLowTech: 1250, priceInc: -75, variance: 100, doublePriceStatus: 1, cheapResource: 12, expensiveResource: -1, minTradePrice: 600,  maxTradePrice: 1100, roundOff: 25 },
  { name: "Medicine",    techProduction: 4, techUsage: 1, techTopProduction: 6, priceLowTech: 650,  priceInc: -20, variance: 10, doublePriceStatus: 2,  cheapResource: 10, expensiveResource: -1, minTradePrice: 400,  maxTradePrice: 700,  roundOff: 25 },
  { name: "Machines",    techProduction: 4, techUsage: 3, techTopProduction: 5, priceLowTech: 900,  priceInc: -30, variance: 5,  doublePriceStatus: 7,  cheapResource: -1, expensiveResource: -1, minTradePrice: 600,  maxTradePrice: 800,  roundOff: 25 },
  { name: "Narcotics",   techProduction: 5, techUsage: 0, techTopProduction: 5, priceLowTech: 3500, priceInc: -125, variance: 150, doublePriceStatus: 4,  cheapResource: 9, expensiveResource: -1, minTradePrice: 2000, maxTradePrice: 3000, roundOff: 50 },
  { name: "Robots",      techProduction: 6, techUsage: 4, techTopProduction: 7, priceLowTech: 5000, priceInc: -150, variance: 100, doublePriceStatus: 7,  cheapResource: -1, expensiveResource: -1, minTradePrice: 3500, maxTradePrice: 5000, roundOff: 100 },
];

// -----------------------------------------------------------------------------
// Weapons (4)
// -----------------------------------------------------------------------------

export const weapons: WeaponData[] = [
  { name: "Pulse laser",    power: 15, price: 2000,  techLevel: 5, chance: 50 },
  { name: "Beam laser",     power: 25, price: 12500, techLevel: 6, chance: 35 },
  { name: "Military laser", power: 35, price: 35000, techLevel: 7, chance: 15 },
  { name: "Morgan's laser", power: 85, price: 50000, techLevel: 8, chance: 0  },
];

// -----------------------------------------------------------------------------
// Shields (3)
// -----------------------------------------------------------------------------

export const shields: ShieldData[] = [
  { name: "Energy shield",     power: 100, price: 5000,  techLevel: 5, chance: 70 },
  { name: "Reflective shield", power: 200, price: 20000, techLevel: 6, chance: 30 },
  { name: "Lightning shield",  power: 350, price: 45000, techLevel: 8, chance: 0  },
];

// -----------------------------------------------------------------------------
// Gadgets (6)
// -----------------------------------------------------------------------------

export const gadgets: GadgetData[] = [
  { name: "5 extra cargo bays", price: 2500,   techLevel: 4, chance: 35 },
  { name: "Auto-repair system", price: 7500,   techLevel: 5, chance: 20 },
  { name: "Navigating system",  price: 15000,  techLevel: 6, chance: 20 },
  { name: "Targeting system",   price: 25000,  techLevel: 6, chance: 20 },
  { name: "Cloaking device",    price: 100000, techLevel: 7, chance: 5  },
  { name: "Fuel compactor",     price: 30000,  techLevel: 8, chance: 0  },
];

// -----------------------------------------------------------------------------
// Political Systems (17)
// -----------------------------------------------------------------------------

export const politics: PoliticsData[] = [
  //                         name                  reactIll strPol strPir strTrd minTech maxTech bribe  drugs  guns   wanted
  { name: "Anarchy",         reactionIllegal: 0,  strengthPolice: 0, strengthPirates: 7, strengthTraders: 1, minTechLevel: 0, maxTechLevel: 5, bribeLevel: 7, drugsOK: true,  firearmsOK: true,  wanted: 2 },
  { name: "Capitalist State", reactionIllegal: 2, strengthPolice: 3, strengthPirates: 2, strengthTraders: 7, minTechLevel: 4, maxTechLevel: 7, bribeLevel: 1, drugsOK: true,  firearmsOK: true,  wanted: 3 },
  { name: "Communist State",  reactionIllegal: 6, strengthPolice: 6, strengthPirates: 4, strengthTraders: 4, minTechLevel: 1, maxTechLevel: 5, bribeLevel: 5, drugsOK: true,  firearmsOK: true,  wanted: -1 },
  { name: "Confederacy",      reactionIllegal: 5, strengthPolice: 4, strengthPirates: 3, strengthTraders: 5, minTechLevel: 1, maxTechLevel: 6, bribeLevel: 3, drugsOK: true,  firearmsOK: true,  wanted: 4 },
  { name: "Corporate State",  reactionIllegal: 2, strengthPolice: 6, strengthPirates: 2, strengthTraders: 7, minTechLevel: 4, maxTechLevel: 7, bribeLevel: 2, drugsOK: true,  firearmsOK: true,  wanted: 9 },
  { name: "Cybernetic State", reactionIllegal: 0, strengthPolice: 7, strengthPirates: 7, strengthTraders: 5, minTechLevel: 6, maxTechLevel: 7, bribeLevel: 0, drugsOK: false, firearmsOK: false, wanted: 3 },
  { name: "Democracy",        reactionIllegal: 4, strengthPolice: 3, strengthPirates: 2, strengthTraders: 5, minTechLevel: 3, maxTechLevel: 7, bribeLevel: 2, drugsOK: true,  firearmsOK: true,  wanted: 4 },
  { name: "Dictatorship",     reactionIllegal: 3, strengthPolice: 4, strengthPirates: 5, strengthTraders: 3, minTechLevel: 0, maxTechLevel: 7, bribeLevel: 2, drugsOK: true,  firearmsOK: true,  wanted: -1 },
  { name: "Fascist State",    reactionIllegal: 7, strengthPolice: 7, strengthPirates: 7, strengthTraders: 1, minTechLevel: 4, maxTechLevel: 7, bribeLevel: 0, drugsOK: false, firearmsOK: true,  wanted: 7 },
  { name: "Feudal State",     reactionIllegal: 1, strengthPolice: 1, strengthPirates: 6, strengthTraders: 2, minTechLevel: 0, maxTechLevel: 3, bribeLevel: 6, drugsOK: true,  firearmsOK: true,  wanted: 5 },
  { name: "Military State",   reactionIllegal: 7, strengthPolice: 7, strengthPirates: 0, strengthTraders: 6, minTechLevel: 2, maxTechLevel: 7, bribeLevel: 0, drugsOK: false, firearmsOK: true,  wanted: 9 },
  { name: "Monarchy",         reactionIllegal: 3, strengthPolice: 4, strengthPirates: 3, strengthTraders: 4, minTechLevel: 0, maxTechLevel: 5, bribeLevel: 4, drugsOK: true,  firearmsOK: true,  wanted: 6 },
  { name: "Pacifist State",   reactionIllegal: 7, strengthPolice: 2, strengthPirates: 1, strengthTraders: 5, minTechLevel: 0, maxTechLevel: 3, bribeLevel: 1, drugsOK: true,  firearmsOK: false, wanted: -1 },
  { name: "Socialist State",  reactionIllegal: 4, strengthPolice: 2, strengthPirates: 5, strengthTraders: 3, minTechLevel: 0, maxTechLevel: 5, bribeLevel: 6, drugsOK: true,  firearmsOK: true,  wanted: -1 },
  { name: "State of Satori",  reactionIllegal: 0, strengthPolice: 1, strengthPirates: 1, strengthTraders: 1, minTechLevel: 0, maxTechLevel: 1, bribeLevel: 0, drugsOK: false, firearmsOK: false, wanted: -1 },
  { name: "Technocracy",      reactionIllegal: 1, strengthPolice: 6, strengthPirates: 3, strengthTraders: 6, minTechLevel: 4, maxTechLevel: 7, bribeLevel: 2, drugsOK: true,  firearmsOK: true,  wanted: 0 },
  { name: "Theocracy",        reactionIllegal: 5, strengthPolice: 6, strengthPirates: 1, strengthTraders: 4, minTechLevel: 0, maxTechLevel: 4, bribeLevel: 0, drugsOK: true,  firearmsOK: true,  wanted: 8 },
];

// -----------------------------------------------------------------------------
// Police Records (10)
// -----------------------------------------------------------------------------

export const policeRecords: PoliceRecordData[] = [
  { name: "Psycho",   minScore: -100 },
  { name: "Villain",  minScore: -70  },
  { name: "Criminal", minScore: -30  },
  { name: "Crook",    minScore: -10  },
  { name: "Dubious",  minScore: -5   },
  { name: "Clean",    minScore: 0    },
  { name: "Lawful",   minScore: 5    },
  { name: "Trusted",  minScore: 10   },
  { name: "Liked",    minScore: 25   },
  { name: "Hero",     minScore: 75   },
];

// -----------------------------------------------------------------------------
// Reputation (9)
// -----------------------------------------------------------------------------

export const reputations: ReputationData[] = [
  { name: "Harmless",       minScore: 0    },
  { name: "Mostly harmless", minScore: 10  },
  { name: "Poor",           minScore: 20   },
  { name: "Average",        minScore: 40   },
  { name: "Above average",  minScore: 80   },
  { name: "Competent",      minScore: 150  },
  { name: "Dangerous",      minScore: 300  },
  { name: "Deadly",         minScore: 600  },
  { name: "Elite",          minScore: 1500 },
];

// -----------------------------------------------------------------------------
// String Arrays
// -----------------------------------------------------------------------------

export const solarSystemNames: string[] = [
  "Acamar",      // 0
  "Adahn",       // 1
  "Aldea",       // 2
  "Andevian",    // 3
  "Antedi",      // 4
  "Balosnee",    // 5
  "Baratas",     // 6
  "Brax",        // 7
  "Bretel",      // 8
  "Calondia",    // 9
  "Campor",      // 10
  "Capelle",     // 11
  "Carzon",      // 12
  "Castor",      // 13
  "Cestus",      // 14
  "Cheron",      // 15
  "Courteney",   // 16
  "Daled",       // 17
  "Damast",      // 18
  "Davlos",      // 19
  "Deneb",       // 20
  "Deneva",      // 21
  "Devidia",     // 22
  "Draylon",     // 23
  "Drema",       // 24
  "Endor",       // 25
  "Esmee",       // 26
  "Exo",         // 27
  "Ferris",      // 28
  "Festen",      // 29
  "Fourmi",      // 30
  "Frolix",      // 31
  "Gemulon",     // 32
  "Guinifer",    // 33
  "Hades",       // 34
  "Hamlet",      // 35
  "Helena",      // 36
  "Hulst",       // 37
  "Iodine",      // 38
  "Iralius",     // 39
  "Janus",       // 40
  "Japori",      // 41
  "Jarada",      // 42
  "Jason",       // 43
  "Kaylon",      // 44
  "Khefka",      // 45
  "Kira",        // 46
  "Klaatu",      // 47
  "Klaestron",   // 48
  "Korma",       // 49
  "Kravat",      // 50
  "Krios",       // 51
  "Laertes",     // 52
  "Largo",       // 53
  "Lave",        // 54
  "Ligon",       // 55
  "Lowry",       // 56
  "Magrat",      // 57
  "Malcoria",    // 58
  "Melina",      // 59
  "Mentar",      // 60
  "Merik",       // 61
  "Mintaka",     // 62
  "Montor",      // 63
  "Mordan",      // 64
  "Myrthe",      // 65
  "Nelvana",     // 66
  "Nix",         // 67
  "Nyle",        // 68
  "Odet",        // 69
  "Og",          // 70
  "Omega",       // 71
  "Omphalos",    // 72
  "Orias",       // 73
  "Othello",     // 74
  "Parade",      // 75
  "Penthara",    // 76
  "Picard",      // 77
  "Pollux",      // 78
  "Quator",      // 79
  "Rakhar",      // 80
  "Ran",         // 81
  "Regulas",     // 82
  "Relva",       // 83
  "Rhymus",      // 84
  "Rochani",     // 85
  "Rubicum",     // 86
  "Rutia",       // 87
  "Sarpeidon",   // 88
  "Sefalla",     // 89
  "Seltrice",    // 90
  "Sigma",       // 91
  "Sol",         // 92
  "Somari",      // 93
  "Stakoron",    // 94
  "Styris",      // 95
  "Talani",      // 96
  "Tamus",       // 97
  "Tantalos",    // 98
  "Tanuga",      // 99
  "Tarchannen",  // 100
  "Terosa",      // 101
  "Thera",       // 102
  "Titan",       // 103
  "Torin",       // 104
  "Triacus",     // 105
  "Turkana",     // 106
  "Tyrus",       // 107
  "Umberlee",    // 108
  "Utopia",      // 109
  "Vadera",      // 110
  "Vagra",       // 111
  "Vandor",      // 112
  "Ventax",      // 113
  "Xenon",       // 114
  "Xerxes",      // 115
  "Yew",         // 116
  "Yojimbo",     // 117
  "Zalkon",      // 118
  "Zuul",        // 119
];

export const mercenaryNames: string[] = [
  "Commander",  // 0 - placeholder for the player
  "Alyssa",     // 1
  "Armatur",    // 2
  "Bentos",     // 3
  "C2U2",       // 4
  "Chi'Ti",     // 5
  "Crystal",    // 6
  "Dane",       // 7
  "Deirdre",    // 8
  "Doc",        // 9
  "Draco",      // 10
  "Iranda",     // 11
  "Jeremiah",   // 12
  "Jujubal",    // 13
  "Krydon",     // 14
  "Luis",       // 15
  "Mercedez",   // 16
  "Milete",     // 17
  "Muri-L",     // 18
  "Mystyc",     // 19
  "Nandi",      // 20
  "Orestes",    // 21
  "Pancho",     // 22
  "PS37",       // 23
  "Quarck",     // 24
  "Sosumi",     // 25
  "Uma",        // 26
  "Wesley",     // 27
  "Wonton",     // 28
  "Yorvick",    // 29
  "Zeethibal",  // 30 - anagram for Elizabeth; Jonathan Wild's nephew
];

export const techLevelNames: string[] = [
  "Pre-agricultural",
  "Agricultural",
  "Medieval",
  "Renaissance",
  "Early Industrial",
  "Industrial",
  "Post-industrial",
  "Hi-tech",
];

export const systemSizeNames: string[] = [
  "Tiny",
  "Small",
  "Medium",
  "Large",
  "Huge",
];

export const difficultyNames: string[] = [
  "Beginner",
  "Easy",
  "Normal",
  "Hard",
  "Impossible",
];

export const activityNames: string[] = [
  "Absent",
  "Minimal",
  "Few",
  "Some",
  "Moderate",
  "Many",
  "Abundant",
  "Swarms",
];

export const specialResourceNames: string[] = [
  "Nothing special",
  "Mineral rich",
  "Mineral poor",
  "Desert",
  "Lots of water",
  "Rich soil",
  "Poor soil",
  "Rich fauna",
  "Lifeless",
  "Weird mushrooms",
  "Lots of herbs",
  "Artistic",
  "Warlike",
];

export const statusNames: string[] = [
  "under no particular pressure",
  "at war",
  "ravaged by a plague",
  "suffering from a drought",
  "suffering from extreme boredom",
  "suffering from a cold spell",
  "suffering from a crop failure",
  "lacking enough workers",
];

// -----------------------------------------------------------------------------
// Special Events (37)
// -----------------------------------------------------------------------------

export const specialEvents: SpecialEventData[] = [
  // 0: DRAGONFLY_DESTROYED
  {
    title: "Dragonfly Destroyed",
    questString: "This is very very very strange. A tiny little ship, trying to hamper you. When you arrive at Zalkon, you'll find out what's the matter.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 1: FLY_BARATAS
  {
    title: "Strange Ship",
    questString: "A strange ship has been seen in the Baratas system.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 2: FLY_MELINA
  {
    title: "Weird Ship",
    questString: "A weird looking ship has been seen in the Melina system.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 3: FLY_REGULAS
  {
    title: "Lightning Ship",
    questString: "A lightning ship has been seen in the Regulas system.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 4: MONSTER_KILLED
  {
    title: "Monster Killed",
    questString: "A huge space monster has been killing traders near Acamar.",
    price: -15000,
    occurrence: 0,
    justAMessage: true,
  },
  // 5: MEDICINE_DELIVERY
  {
    title: "Medicine Delivery",
    questString: "The medicine you delivered to Japori has saved many lives.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 6: MOON_BOUGHT
  {
    title: "Retirement",
    questString: "You bought a moon in the Utopia system. Retire there to win the game.",
    price: 0,
    occurrence: 0,
    justAMessage: false, // Yes/No: retiring ends the game (Global.c)
  },
  // 7: MOON_FOR_SALE
  {
    title: "Moon for Sale",
    questString: "There is a moon for sale in the Utopia system.",
    price: COSTMOON,
    occurrence: 4,
    justAMessage: false,
  },
  // 8: SKILL_INCREASE
  {
    title: "Skill Increase",
    questString: "An alien is offering to increase your skills in exchange for a small fee.",
    price: 3000,
    occurrence: 3,
    justAMessage: false,
  },
  // 9: TRIBBLE (sells you a tribble; titled "Merchant Prince" in the original)
  {
    title: "Merchant Prince",
    questString: "A strange merchant offers you a cute furry tribble for a low price.",
    price: 1000,
    occurrence: 1,
    justAMessage: false,
  },
  // 10: ERASE_RECORD
  {
    title: "Erase Record",
    questString: "A shady guy offers to erase your police record for a price.",
    price: 5000,
    occurrence: 3,
    justAMessage: false,
  },
  // 11: BUY_TRIBBLE (alien buys your tribbles)
  {
    title: "Tribble Buyer",
    questString: "An alien is willing to buy tribbles for a good price.",
    price: 0,
    occurrence: 3,
    justAMessage: false,
  },
  // 12: SPACE_MONSTER
  {
    title: "Space Monster",
    questString: "A huge space monster has been sighted near Acamar!",
    price: 0,
    occurrence: 1,
    justAMessage: true,
  },
  // 13: DRAGONFLY_QUEST
  {
    title: "Dragonfly",
    questString: "A small but very powerful ship called a Dragonfly has been terrorizing the spacelanes near Baratas. Go destroy it!",
    price: 0,
    occurrence: 1,
    justAMessage: true,
  },
  // 14: CARGO_FOR_SALE
  {
    title: "Cargo for Sale",
    questString: "A merchant is selling sealed cargo canisters at a bargain price.",
    price: 1000,
    occurrence: 3,
    justAMessage: false,
  },
  // 15: INSTALL_LIGHTNING_SHIELD
  {
    title: "Lightning Shield",
    questString: "An engineer at this spaceport has developed a new type of shield technology: the Lightning Shield.",
    price: 0,
    occurrence: 0,
    justAMessage: false,
  },
  // 16: JAPORI_DISEASE
  {
    title: "Japori Disease",
    questString: "A terrible disease has broken out in the Japori system. Deliver medicine within a certain number of days.",
    price: 0,
    occurrence: 1,
    justAMessage: false,
  },
  // 17: LOTTERY_WINNER
  {
    title: "Lottery Winner",
    questString: "You just won the lottery!",
    price: -1000,
    occurrence: 0,
    justAMessage: true,
  },
  // 18: ARTIFACT_DELIVERY
  {
    title: "Artifact Delivered",
    questString: "The alien artifact has been delivered to Professor Berger.",
    price: -20000,
    occurrence: 0,
    justAMessage: true,
  },
  // 19: ALIEN_ARTIFACT
  {
    title: "Alien Artifact",
    questString: "A mysterious alien artifact is for sale at this port. Prof. Berger at some other system is very interested.",
    price: 0,
    occurrence: 1,
    justAMessage: false,
  },
  // 20: AMBASSADOR_JAREK
  {
    title: "Ambassador Jarek",
    questString: "An ambassador named Jarek is looking for a ship to take him to Devidia.",
    price: 0,
    occurrence: 1,
    justAMessage: false,
  },
  // 21: ALIEN_INVASION
  {
    title: "Alien Invasion",
    questString: "Aliens are planning an invasion of the Gemulon system! Warn them within a certain number of days!",
    price: 0,
    occurrence: 0, // placed by StartNewGame (closest system >= 70 from Gemulon)
    justAMessage: true,
  },
  // 22: GEMULON_INVADED
  {
    title: "Gemulon Invaded",
    questString: "Alas, Gemulon has been invaded by aliens.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 23: GET_FUEL_COMPACTOR
  {
    title: "Fuel Compactor",
    questString: "You will receive a special fuel compactor for destroying the Scarab.",
    price: 0,
    occurrence: 0,
    justAMessage: false,
  },
  // 24: EXPERIMENT
  {
    title: "Dangerous Experiment",
    questString: "While docked at this spaceport you overhear that a dangerous experiment is about to begin at the Daled system.",
    price: 0,
    occurrence: 0, // placed by StartNewGame (closest system >= 70 from Daled)
    justAMessage: true,
  },
  // 25: TRANSPORT_WILD
  {
    title: "Jonathan Wild",
    questString: "The notorious criminal Jonathan Wild wants to use your ship to go to Kravat.",
    price: 0,
    occurrence: 1,
    justAMessage: false,
  },
  // 26: GET_REACTOR
  {
    title: "Morgan's Reactor",
    questString: "Henry Morgan wants you to deliver an unstable reactor to Nix.",
    price: 0,
    occurrence: 0, // placed by StartNewGame (closest system >= 70 from Nix)
    justAMessage: false,
  },
  // 27: GET_SPECIAL_LASER
  {
    title: "Install Morgan's Laser",
    questString: "Henry Morgan will give you a special laser if you deliver the reactor.",
    price: 0,
    occurrence: 0,
    justAMessage: false,
  },
  // 28: SCARAB_QUEST
  {
    title: "Scarab Stolen",
    questString: "A stolen ship called the Scarab has been seen in the Og system.",
    price: 0,
    occurrence: 1,
    justAMessage: true,
  },
  // 29: GET_HULL_UPGRADED
  {
    title: "Upgrade Hull",
    questString: "You got your hull upgraded for free!",
    price: 0,
    occurrence: 0,
    justAMessage: false,
  },
  // 30: SCARAB_DESTROYED
  {
    title: "Scarab Destroyed",
    questString: "The notorious Scarab has been destroyed. Captain Renwick thanks you.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 31: REACTOR_DELIVERED
  {
    title: "Reactor Delivered",
    questString: "Henry Morgan thanks you for the reactor. He gives you his special laser.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 32: JAREK_GETS_OUT
  {
    title: "Jarek Gets Out",
    questString: "Ambassador Jarek has been safely delivered to Devidia.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 33: GEMULON_RESCUED
  {
    title: "Gemulon Rescued",
    questString: "The people of Gemulon are saved! You are a hero.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 34: EXPERIMENT_STOPPED
  {
    title: "Experiment Stopped",
    questString: "You managed to warn the scientists at Daled just in time. The dangerous experiment has been stopped.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 35: EXPERIMENT_NOT_STOPPED
  {
    title: "Experiment Failed",
    questString: "You arrived too late. The experiment has created a singularity near Daled!",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
  // 36: WILD_GETS_OUT
  {
    title: "Wild Gets Out",
    questString: "Jonathan Wild has been delivered to the authorities at Kravat.",
    price: 0,
    occurrence: 0,
    justAMessage: true,
  },
];

// -----------------------------------------------------------------------------
// Pre-built Ships (Factory Functions)
// -----------------------------------------------------------------------------

/**
 * Creates a default Space Monster ship for the encounter near Acamar.
 * The space monster has 3 military lasers and full hull strength.
 */
export function createSpaceMonsterShip(): Ship {
  return {
    type: 10, // ShipTypeId.SPACE_MONSTER
    cargo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    weapon: [2, 2, 2],    // 3x Military laser
    shield: [-1, -1, -1],
    shieldStrength: [0, 0, 0],
    gadget: [-1, -1, -1],
    crew: [MAXCREWMEMBER, -1, -1], // super stats
    fuel: 1,
    hull: 500,
    tribbles: 0,
  };
}

/**
 * Creates a default Dragonfly ship for the quest encounters.
 * The dragonfly has a military laser, a pulse laser and three lightning shields.
 */
export function createDragonflyShip(): Ship {
  return {
    type: 11, // ShipTypeId.DRAGONFLY
    cargo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    weapon: [2, 0, -1],   // Military laser, Pulse laser
    shield: [2, 2, 2],    // Three lightning shields
    shieldStrength: [350, 350, 350],
    gadget: [1, 3, -1],   // Auto-repair system, Targeting system
    crew: [MAXCREWMEMBER, -1, -1], // super stats
    fuel: 1,
    hull: 10,
    tribbles: 0,
  };
}

/**
 * Creates a default Scarab ship for the quest encounter at Og.
 * The scarab has 2 military lasers and full hull.
 */
export function createScarabShip(): Ship {
  return {
    type: 13, // ShipTypeId.SCARAB
    cargo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    weapon: [2, 2, -1],   // 2x Military laser
    shield: [-1, -1, -1],
    shieldStrength: [0, 0, 0],
    gadget: [-1, -1, -1],
    crew: [MAXCREWMEMBER, -1, -1], // super stats
    fuel: 1,
    hull: 400,
    tribbles: 0,
  };
}
