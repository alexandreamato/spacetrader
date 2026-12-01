// Persistence check: play a game to mid-trip, then read back what was saved.
const ROOT = new URL('../../src', import.meta.url).pathname;
const { useGameStore } = await import(`${ROOT}/store/game-store.ts`);
const AsyncStorage = (await import('./stub-cjs.cjs')).default;
const S = () => useGameStore.getState();
S().newGame('Persist', 2, 5, 5, 5, 5);
const gs = S().gameState!;
const cur = gs.mercenaries[0].curSystem;
let target = -1;
const { canWarp } = await import(`${ROOT}/engine/systems/travel.ts`);
for (let i = 0; i < gs.solarSystems.length; i++) if (canWarp(gs.ship, cur, i, gs.solarSystems, gs.wormholes)) { target = i; break; }
S().setWarpTarget(target);
console.log('warp', S().doWarp());
for (let k = 0; k < 5 && !S().encounterState; k++) S().processClick();
await new Promise((r) => setTimeout(r, 50));
const raw = await AsyncStorage.getItem('space-trader-game-store');
const saved = JSON.parse(raw!);
console.log('saved version', saved.version, 'keys', Object.keys(saved.state));
console.log('inTransit', saved.state.inTransit, 'clicks', saved.state.travelClicks, 'enc', !!saved.state.encounterState, 'credits', saved.state.gameState.credits);
// Rehydrate into a reset store
useGameStore.setState({ gameState: null, inTransit: false, travelClicks: 0, encounterState: null });
await AsyncStorage.setItem('space-trader-game-store', raw!);
await useGameStore.persist.rehydrate();
console.log('rehydrated enc', S().encounterState?.opponentLabel);
console.log('rehydrated inTransit', S().inTransit, 'clicks', S().travelClicks, 'game', !!S().gameState, 'isLoaded', S().isLoaded);
S().endGame(1);
await new Promise((r) => setTimeout(r, 50));
const raw2 = JSON.parse((await AsyncStorage.getItem('space-trader-game-store'))!);
console.log('after endGame saved gameState', raw2.state.gameState, 'highScores', raw2.state.highScores.length);
