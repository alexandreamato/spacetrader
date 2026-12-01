// =============================================================================
// Space Trader - Save/Load Persistence Layer
// Uses @react-native-async-storage/async-storage for React Native / Expo
// =============================================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameState } from '../engine/types';

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const STORAGE_KEY = '@SpaceTrader:savedGame';
const SAVE_VERSION = 1;

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

interface SaveData {
  version: number;
  timestamp: number;
  gameState: GameState;
}

// -----------------------------------------------------------------------------
// Save
// -----------------------------------------------------------------------------

/**
 * Serialize the game state and persist it to AsyncStorage.
 * Includes a version number and timestamp for compatibility tracking.
 */
export async function saveGameToStorage(state: GameState): Promise<void> {
  const saveData: SaveData = {
    version: SAVE_VERSION,
    timestamp: Date.now(),
    gameState: state,
  };

  const serialized = JSON.stringify(saveData);
  await AsyncStorage.setItem(STORAGE_KEY, serialized);
}

// -----------------------------------------------------------------------------
// Load
// -----------------------------------------------------------------------------

/**
 * Load game state from AsyncStorage and deserialize it.
 * Returns null if no saved game exists or if the save format is incompatible.
 */
export async function loadGameFromStorage(): Promise<GameState | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);

  if (raw === null) {
    return null;
  }

  try {
    const saveData: SaveData = JSON.parse(raw);

    // Version compatibility check
    if (saveData.version !== SAVE_VERSION) {
      // Future: add migration logic here
      return null;
    }

    if (!saveData.gameState) {
      return null;
    }

    return saveData.gameState;
  } catch {
    // Corrupted data
    return null;
  }
}

// -----------------------------------------------------------------------------
// Delete
// -----------------------------------------------------------------------------

/**
 * Clear the saved game from AsyncStorage.
 */
export async function deleteSavedGame(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

// -----------------------------------------------------------------------------
// Check
// -----------------------------------------------------------------------------

/**
 * Check if a saved game exists in AsyncStorage.
 * Does not parse the full data -- only checks for key existence.
 */
export async function hasSavedGame(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw !== null;
}
