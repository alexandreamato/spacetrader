// =============================================================================
// Space Trader - Auto-Save Hook
// Automatically saves game state when the app goes to background
// =============================================================================

import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useGameStore } from '../store/game-store';

export function useAutoSave() {
  const appState = useRef(AppState.currentState);
  const saveGame = useGameStore(state => state.saveGame);
  const gameState = useGameStore(state => state.gameState);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (appState.current.match(/active/) && nextAppState.match(/inactive|background/)) {
        // App going to background - auto-save
        if (gameState) {
          saveGame();
        }
      }
      appState.current = nextAppState;
    });

    return () => subscription.remove();
  }, [saveGame, gameState]);
}
