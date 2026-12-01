const ROOT = new URL('../../src', import.meta.url).pathname;
const { useGameStore } = await import(`${ROOT}/store/game-store.ts`);
const types = await import(`${ROOT}/engine/types/index.ts`);
const { createShip } = await import(`${ROOT}/engine/utils/ship-helpers.ts`);
const { canWarp } = await import(`${ROOT}/engine/systems/travel.ts`);
const S = () => useGameStore.getState();
const patch = (p: any) => useGameStore.setState({ gameState: { ...S().gameState!, ...p } });
const assert = (c: any, m: string) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
function nearTarget() {
  const gs = S().gameState!; const cur = gs.mercenaries[0].curSystem;
  for (let i = 0; i < gs.solarSystems.length; i++) if (canWarp(gs.ship, cur, i, gs.solarSystems, gs.wormholes)) return i;
  return -1;
}
function finishTrip() {
  for (let k = 0; k < 100; k++) {
    if (S().encounterState) { S().encounterIgnore(); S().clearEncounter(); continue; }
    if (S().travelClicks > 0) { S().processClick(); continue; }
    return S().handleArrival();
  }
}

// Singularity
S().newGame('T', 2, 5, 5, 5, 5);
patch({ canSuperWarp: true });
const cur = S().gameState!.mercenaries[0].curSystem;
S().setWarpTarget((cur + 50) % 120);
assert(S().doWarp({ viaSingularity: true }) === 'ok', 'singularity warp starts');
assert(S().gameState!.canSuperWarp === false, 'singularity used up');
finishTrip();
assert(S().gameState!.mercenaries[0].curSystem !== cur, 'singularity arrived elsewhere');

// Wild without beam laser
S().newGame('T', 2, 5, 5, 5, 5);
patch({ wildStatus: 1 });
S().setWarpTarget(nearTarget());
assert(S().doWarp() === 'wildWontGo', 'wild refuses without beam laser');
assert(S().doWarp({ leaveWild: true }) === 'ok' && S().gameState!.wildStatus === 0, 'leave wild and go');
finishTrip();

// Attack with no weapons
S().newGame('T', 2, 5, 5, 5, 5);
patch({ ship: { ...S().gameState!.ship, weapon: [-1, -1, -1] } });
S().setEncounter(types.EncounterType.PIRATE_ATTACK, createShip(1));
const o = S().encounterAttack();
assert(o.messages[0]?.includes('weapons') && S().encounterState, 'no weapons: attack refused, encounter goes on');
S().clearEncounter();

// Meet a famous captain
S().setEncounter(types.EncounterType.CAPTAIN_AHAB, createShip(7));
const m = S().encounterMeet();
assert(m.length > 0 && !S().encounterState, 'meet captain');

// Post-Marie customs police
S().newGame('T', 2, 5, 5, 5, 5);
S().setWarpTarget(nearTarget()); S().doWarp();
useGameStore.setState({ travelClicks: 0, encounterState: null });
patch({ justLootedMarie: true });
assert(S().handleArrival() === 'encounter' && S().encounterState?.type === types.EncounterType.POST_MARIE_POLICE, 'post-Marie police at arrival');
S().encounterIgnore(); S().clearEncounter();
assert(S().handleArrival() === 'arrived', 'then arrives');

// Reactor meltdown with and without pod
for (const pod of [true, false]) {
  S().newGame('T', 2, 5, 5, 5, 5);
  S().setWarpTarget(nearTarget()); S().doWarp();
  useGameStore.setState({ travelClicks: 0, encounterState: null });
  patch({ reactorStatus: 20, escapePod: pod });
  const r = S().handleArrival();
  assert(r === (pod ? 'pod' : 'destroyed'), `meltdown with pod=${pod} -> ${r}`);
  assert(!S().inTransit, 'not in transit after meltdown');
}

// Moon retirement path
S().newGame('T', 2, 5, 5, 5, 5);
const gs = S().gameState!;
const here = gs.mercenaries[0].curSystem;
const systems = gs.solarSystems.map((x: any, i: number) => i === here ? { ...x, special: types.SpecialEventType.MOON_BOUGHT } : x);
patch({ solarSystems: systems, moonBought: true });
assert(S().getAvailableSpecialEvent() === types.SpecialEventType.MOON_BOUGHT, 'moon event available');
const out = S().doSpecialEvent();
assert(out.endGame === types.EndGameStatus.MOON, 'moon retirement ends game');
const sum = S().endGame(out.endGame!);
assert(sum && sum.score > 0, `moon score ${sum?.score}`);

// Reserve money blocks spending wages
S().newGame('T', 2, 5, 5, 5, 5);
patch({ reserveMoney: true, insurance: true, escapePod: true, credits: 100 });
const before = S().gameState!.credits;
S().buyCargo(0, 50);
assert(S().getSpendable() < 100, `spendable ${S().getSpendable()} < credits with reserve`);
console.log('credits after buy', before, '->', S().gameState!.credits);
