// Headless smoke test: drives the zustand store through many simulated games.
// Run: npx tsx --require ./register.cjs smoke.mts [games]
const ROOT = new URL('../../src', import.meta.url).pathname;

const { useGameStore } = await import(`${ROOT}/store/game-store.ts`);
const { setRandomSource, seededRandom, realDistance } = await import(`${ROOT}/engine/utils/index.ts`);
const { canWarp } = await import(`${ROOT}/engine/systems/travel.ts`);
const data = await import(`${ROOT}/engine/data/index.ts`);
const types = await import(`${ROOT}/engine/types/index.ts`);
const helpers = await import(`${ROOT}/engine/utils/ship-helpers.ts`);

const GAMES = Number(process.argv[2] ?? 200);
const TRIPS = 40;

let rng: () => number = Math.random;
const rand = (n: number) => Math.floor(rng() * n);
const pick = <T,>(a: T[]): T => a[rand(a.length)];

const stats: Record<string, number> = {};
const bump = (k: string) => { stats[k] = (stats[k] ?? 0) + 1; };
const failures: string[] = [];

function S() { return useGameStore.getState(); }

function checkInvariants(where: string) {
  const gs = S().gameState;
  if (!gs) return;
  const nums: [string, number][] = [
    ['credits', gs.credits], ['debt', gs.debt], ['fuel', gs.ship.fuel], ['hull', gs.ship.hull],
    ['days', gs.days], ['policeRecord', gs.policeRecordScore], ['reputation', gs.reputationScore],
    ['tribbles', gs.ship.tribbles],
  ];
  gs.ship.cargo.forEach((c: number, i: number) => nums.push([`cargo${i}`, c]));
  gs.ship.shieldStrength.forEach((c: number, i: number) => nums.push([`shield${i}`, c]));
  gs.buyPrice.forEach((c: number, i: number) => nums.push([`buyPrice${i}`, c]));
  gs.sellPrice.forEach((c: number, i: number) => nums.push([`sellPrice${i}`, c]));
  gs.buyingPrice.forEach((c: number, i: number) => nums.push([`buyingPrice${i}`, c]));
  for (const [k, v] of nums) {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${where}: ${k} is ${v}`);
  }
  if (gs.credits < 0) throw new Error(`${where}: negative credits ${gs.credits}`);
  if (gs.debt < 0) throw new Error(`${where}: negative debt ${gs.debt}`);
  if (gs.ship.cargo.some((c: number) => c < 0)) throw new Error(`${where}: negative cargo ${gs.ship.cargo}`);
  if (gs.ship.fuel < 0) throw new Error(`${where}: negative fuel`);
  const maxHull = helpers.getHullStrength(gs.ship, gs.scarabStatus);
  if (gs.ship.hull > maxHull) throw new Error(`${where}: hull ${gs.ship.hull} > max ${maxHull}`);
  const bays = helpers.totalCargoBays(gs.ship, gs.japoriDiseaseStatus, gs.reactorStatus);
  if (helpers.filledCargoBays(gs.ship) > bays + 0) bump('overfilled-bays(' + where + ')');
  if (gs.mercenaries[0].curSystem < 0 || gs.mercenaries[0].curSystem >= data.MAXSOLARSYSTEM) {
    throw new Error(`${where}: bad curSystem`);
  }
}

function dockedActions() {
  const st = S();
  const gs = st.gameState!;
  const r = rng();
  // Trade
  for (let k = 0; k < 3; k++) {
    const i = rand(data.MAXTRADEITEM);
    if (gs && rng() < 0.6) st.buyCargo(i, 1 + rand(20));
    checkInvariants('buyCargo');
  }
  const g2 = S().gameState!;
  for (let i = 0; i < data.MAXTRADEITEM; i++) {
    if (g2.ship.cargo[i] > 0 && rng() < 0.5) {
      const op = rng() < 0.9 ? types.CargoSellOperation.SELL_CARGO
        : rng() < 0.5 ? types.CargoSellOperation.DUMP_CARGO : types.CargoSellOperation.JETTISON_CARGO;
      S().sellCargo(i, 1 + rand(g2.ship.cargo[i]), op);
      checkInvariants('sellCargo');
    }
  }
  if (r < 0.1) { S().getLoan(100 + rand(2000)); bump('loan'); checkInvariants('loan'); }
  if (r > 0.8 && S().gameState!.debt > 0) { S().payBack(rand(S().gameState!.debt + 1)); checkInvariants('payBack'); }
  if (rng() < 0.2) {
    const cat = pick(['weapon', 'shield', 'gadget'] as const);
    const n = cat === 'weapon' ? data.MAXWEAPONTYPE : cat === 'shield' ? data.MAXSHIELDTYPE : data.MAXGADGETTYPE;
    if (S().buyEquipment(cat, rand(n))) bump('buyEquipment');
    checkInvariants('buyEquipment');
  }
  if (rng() < 0.05) {
    const cat = pick(['weapon', 'shield', 'gadget'] as const);
    if (S().sellEquipment(cat, rand(3))) bump('sellEquipment');
    checkInvariants('sellEquipment');
  }
  if (rng() < 0.1) {
    if (S().buyShip(rand(data.MAXSHIPTYPE), { lightningShield: rng() < 0.5, fuelCompactor: rng() < 0.5, morganLaser: rng() < 0.5 })) bump('buyShip');
    checkInvariants('buyShip');
  }
  if (rng() < 0.1) { if (S().buyEscapePod()) bump('escapePod'); checkInvariants('pod'); }
  if (rng() < 0.1) { S().setInsurance(rng() < 0.8); checkInvariants('insurance'); }
  if (rng() < 0.1) { S().toggleReserveMoney(); }
  if (rng() < 0.1) {
    const gs3 = S().gameState!;
    const here = gs3.mercenaries
      .map((m: any, i: number) => ({ m, i }))
      .filter(({ m, i }: any) => i > 0 && i < data.MAXCREWMEMBER && m.curSystem === gs3.mercenaries[0].curSystem);
    if (here.length && S().hireMercenary(pick(here).i)) bump('hire');
    if (rng() < 0.3) S().fireMercenary(1 + rand(2));
    checkInvariants('personnel');
  }
  if (rng() < 0.3) {
    S().buyFuel(rand(500));
    S().buyRepairs(rand(500));
    checkInvariants('fuel/repair');
  }
  if (rng() < 0.2) {
    const paid = S().payForNewspaper();
    if (paid) { const a = S().getNewspaper(); const b = S().getNewspaper(); if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('newspaper not stable'); }
  }
  // Special event
  const ev = S().getAvailableSpecialEvent();
  if (ev >= 0 && rng() < 0.8) {
    const out = S().doSpecialEvent();
    bump(out.done ? `event${ev}` : `event${ev}-refused`);
    checkInvariants(`event${ev}`);
    if (out.endGame != null) {
      S().endGame(out.endGame);
      bump('moon-end');
      return 'ended';
    }
  }
  return 'ok';
}

/** Resolve the current encounter with random legal actions, as the UI would. */
function resolveEncounter(): 'continue' | 'main' | 'dead' {
  for (let round = 0; round < 300; round++) {
    const st = S();
    const enc = st.encounterState;
    if (!enc) return 'continue';
    const gs = st.gameState!;
    const action = pick(enc.actions as string[]);
    bump(`act:${action}`);
    let outcome: any = null;
    switch (action) {
      case 'Attack': outcome = st.encounterAttack(); break;
      case 'Flee': outcome = st.encounterFlee(); break;
      case 'Submit': outcome = st.encounterSubmit(); break;
      case 'Surrender': outcome = st.encounterSurrender(); break;
      case 'Yield': outcome = st.encounterYield(); break;
      case 'Bribe': {
        const offer = st.encounterBribeOffer();
        if (!offer.error && gs.credits >= offer.amount) { st.encounterBribePay(offer.amount); st.clearEncounter(); return 'continue'; }
        continue;
      }
      case 'Ignore': st.encounterIgnore(); return 'continue';
      case 'Board':
      case 'Plunder': {
        if (action === 'Plunder') st.encounterPlunderStart();
        for (let k = 0; k < 3; k++) st.encounterPlunder(rand(data.MAXTRADEITEM), 1 + rand(10));
        checkInvariants('plunder');
        st.clearEncounter();
        return 'continue';
      }
      case 'Drink': st.encounterDrink(); st.clearEncounter(); return 'continue';
      case 'Meet': st.encounterMeet(); st.clearEncounter(); return 'continue';
      case 'Trade': {
        const offer = st.encounterTradeOffer();
        if (offer) st.encounterTradeExecute(offer.itemIndex, 1 + rand(10), offer.price);
        checkInvariants('trade');
        st.clearEncounter();
        return 'continue';
      }
      default: throw new Error(`unknown action ${action}`);
    }
    checkInvariants(`encounter ${action}`);
    if (outcome.playerDestroyed) return 'dead';
    if (outcome.wentToMain) return 'main';
    if (outcome.encounterOver) { S().clearEncounter(); return 'continue'; }
  }
  throw new Error('encounter never ended (300 rounds)');
}

function travel(): 'arrived' | 'dead' {
  for (let step = 0; step < 500; step++) {
    const st = S();
    if (st.encounterState) {
      const r = resolveEncounter();
      if (r === 'dead') return 'dead';
      if (r === 'main') { bump('trip-ended-arrest-or-pod'); return 'arrived'; }
      continue;
    }
    if (st.travelClicks > 0) {
      st.processClick();
      checkInvariants('processClick');
      continue;
    }
    const out = st.handleArrival();
    checkInvariants('arrival');
    bump(`arrival:${out}`);
    if (out === 'encounter') continue;
    if (out === 'destroyed') { S().endGame(types.EndGameStatus.KILLED); return 'dead'; }
    if (S().inTransit) throw new Error('still inTransit after arrival');
    return 'arrived';
  }
  throw new Error('trip never arrived (500 steps)');
}

function playGame(seed: number) {
  rng = seededRandom(seed * 7919 + 1);
  setRandomSource(seededRandom(seed));
  const difficulty = seed % 5;
  const sk = [1, 1, 1, 1];
  for (let p = 0; p < 16; p++) {
    let i = rand(4);
    while (sk[i] >= 10) i = (i + 1) % 4;
    sk[i]++;
  }
  S().newGame(`Cmdr${seed}`, difficulty, sk[0], sk[1], sk[2], sk[3]);
  checkInvariants('newGame');
  // Every other game starts rich so shipyard, equipment and quests get exercised.
  if (seed % 2 === 0) {
    const g = S().gameState!;
    useGameStore.setState({ gameState: { ...g, credits: 50000 + rand(2000000) } });
    bump('rich');
  }

  for (let trip = 0; trip < TRIPS; trip++) {
    if (dockedActions() === 'ended') return;
    const gs = S().gameState!;
    const cur = gs.mercenaries[0].curSystem;
    let targets: number[] = [];
    for (let i = 0; i < data.MAXSOLARSYSTEM; i++) {
      if (canWarp(gs.ship, cur, i, gs.solarSystems, gs.wormholes)) targets.push(i);
    }
    if (gs.canSuperWarp && rng() < 0.3) {
      S().setWarpTarget(rand(data.MAXSOLARSYSTEM));
      const r = S().doWarp({ viaSingularity: true });
      bump(`singularity:${r}`);
      if (r === 'ok') { if (travel() === 'dead') { bump('killed'); return; } continue; }
    }
    if (targets.length === 0) {
      S().buyFuel(100000);
      const g2 = S().gameState!;
      targets = [];
      for (let i = 0; i < data.MAXSOLARSYSTEM; i++) {
        if (canWarp(g2.ship, cur, i, g2.solarSystems, g2.wormholes)) targets.push(i);
      }
      if (targets.length === 0) { bump('stranded'); break; }
    }
    S().setWarpTarget(pick(targets));
    let r = S().doWarp();
    if (r === 'wildWontGo') { bump('wildWontGo'); r = S().doWarp({ leaveWild: true }); }
    if (r !== 'ok') {
      bump('warp-refused:' + (S().messages.at(-1) ?? '?'));
      S().clearMessages();
      // Try to fix money problems and continue
      S().payBack(S().gameState!.credits);
      continue;
    }
    checkInvariants('doWarp');
    if (travel() === 'dead') { bump('killed'); return; }
    S().clearMessages();
  }
  if (S().gameState) {
    const sum = S().endGame(types.EndGameStatus.RETIRED);
    if (!sum || !Number.isFinite(sum.score)) throw new Error('bad retire summary');
    bump('retired');
  }
}

for (let seed = 1; seed <= GAMES; seed++) {
  try {
    playGame(seed);
  } catch (e: any) {
    failures.push(`seed ${seed}: ${e?.stack?.split('\n').slice(0, 4).join(' | ') ?? e}`);
    S().clearGame();
  }
}
setRandomSource(Math.random);

const hs = S().highScores;
console.log('high scores:', hs.length, hs.map((h: any) => h.name).join(','));
console.log(JSON.stringify(stats, null, 1));
console.log(`failures: ${failures.length}/${GAMES}`);
for (const f of failures.slice(0, 25)) console.log(f);
process.exit(0);
