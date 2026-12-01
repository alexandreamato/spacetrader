// =============================================================================
// Space Trader - Warp Screen
// Pre-warp confirmation and travel loop
// =============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import {
  solarSystemNames,
  techLevelNames,
  politics,
  shipTypes,
  DEBTTOOLARGE,
} from '../engine/data';
import { realDistance } from '../engine/utils';
import { getFuel } from '../engine/utils/ship-helpers';
import { wormholeExists } from '../engine/systems/travel';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';
import ProgressBar from '../components/common/ProgressBar';
import AlertModal from '../components/common/AlertModal';

type Props = NativeStackScreenProps<RootStackParamList, 'Warp'>;

type WarpPhase = 'confirm' | 'traveling' | 'arrived';

export default function WarpScreen({ navigation }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const travelClicks = useGameStore((s) => s.travelClicks);
  const encounterState = useGameStore((s) => s.encounterState);
  const messages = useGameStore((s) => s.messages);
  const doWarp = useGameStore((s) => s.doWarp);
  const processClick = useGameStore((s) => s.processClick);
  const handleArrival = useGameStore((s) => s.handleArrival);
  const clearMessages = useGameStore((s) => s.clearMessages);

  const [phase, setPhase] = useState<WarpPhase>('confirm');
  const [totalClicks, setTotalClicks] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const travelingRef = useRef(false);
  const tickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const curSystemIdx = gameState ? gameState.mercenaries[0].curSystem : 0;
  const warpSystemIdx = gameState?.warpSystem ?? 0;
  const ship = gameState?.ship;
  const fuel = ship ? getFuel(ship) : 0;

  const curSys = gameState?.solarSystems[curSystemIdx];
  const destSys = gameState?.solarSystems[warpSystemIdx];
  const destName = destSys ? solarSystemNames[destSys.nameIndex] : 'Unknown';
  const destTech = destSys ? techLevelNames[destSys.techLevel] : 'Unknown';
  const destPolitics = destSys ? politics[destSys.politics].name : 'Unknown';

  const distance = curSys && destSys
    ? realDistance(curSys.x, curSys.y, destSys.x, destSys.y)
    : 0;

  const isWormhole = gameState
    ? wormholeExists(curSystemIdx, warpSystemIdx, gameState.wormholes)
    : false;
  const fuelCost = isWormhole ? 0 : distance;

  // Warnings
  const warnings: string[] = [];
  if (gameState && gameState.debt > DEBTTOOLARGE) {
    warnings.push('Your debt is too large to leave!');
  }
  if (!isWormhole && fuelCost > fuel) {
    warnings.push('Not enough fuel for this trip!');
  }
  if (gameState && gameState.debt > 0) {
    warnings.push(`You have a debt of ${gameState.debt.toLocaleString()} cr.`);
  }

  const canWarp = gameState
    ? (isWormhole || fuelCost <= fuel) && gameState.debt <= DEBTTOOLARGE
    : false;

  // Travel tick loop
  const processTravelTick = useCallback(() => {
    if (!travelingRef.current) return;

    const currentClicks = useGameStore.getState().travelClicks;
    if (currentClicks <= 0) {
      // Arrived
      travelingRef.current = false;
      handleArrival();
      setPhase('arrived');
      return;
    }

    const hasEncounter = processClick();
    if (hasEncounter) {
      travelingRef.current = false;
      navigation.navigate('Encounter');
      return;
    }

    // Schedule next tick
    tickTimerRef.current = setTimeout(processTravelTick, 80);
  }, [processClick, handleArrival, navigation]);

  // Start travel
  const handleStartWarp = () => {
    clearMessages();
    const success = doWarp();
    if (!success) {
      const storeMessages = useGameStore.getState().messages;
      if (storeMessages.length > 0) {
        setErrorMessage(storeMessages[storeMessages.length - 1]);
      } else {
        setErrorMessage('Cannot warp to this destination.');
      }
      return;
    }

    const clicks = useGameStore.getState().travelClicks;
    setTotalClicks(clicks);
    setPhase('traveling');
    travelingRef.current = true;
    // Start the travel loop
    tickTimerRef.current = setTimeout(processTravelTick, 100);
  };

  // Resume travel after encounter (when returning from Encounter screen)
  useEffect(() => {
    if (phase === 'traveling' && !travelingRef.current && !encounterState) {
      const currentClicks = useGameStore.getState().travelClicks;
      if (currentClicks > 0) {
        travelingRef.current = true;
        tickTimerRef.current = setTimeout(processTravelTick, 200);
      } else {
        handleArrival();
        setPhase('arrived');
      }
    }
  }, [phase, encounterState, processTravelTick, handleArrival]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      travelingRef.current = false;
      if (tickTimerRef.current) {
        clearTimeout(tickTimerRef.current);
      }
    };
  }, []);

  const handleArrivalDone = () => {
    navigation.navigate('Main');
  };

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText center color={colors.textSecondary}>No active game</RetroText>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        {/* Confirmation phase */}
        {phase === 'confirm' && (
          <>
            <RetroText size="lg" color={colors.cyan} bold center>
              Warp to {destName}
            </RetroText>

            <NeonBorder color={colors.cyan} style={styles.infoPanel}>
              <DataRow label="Destination" value={destName} valueColor={colors.cyan} />
              <DataRow label="Tech Level" value={destTech} />
              <DataRow label="Government" value={destPolitics} />
              <DataRow
                label="Distance"
                value={`${distance} parsecs`}
                valueColor={distance <= fuel || isWormhole ? colors.green : colors.red}
              />
              <DataRow
                label="Fuel Cost"
                value={isWormhole ? 'Wormhole (free)' : `${fuelCost} units`}
                valueColor={isWormhole ? colors.purple : colors.gold}
              />
              <DataRow
                label="Current Fuel"
                value={`${fuel} units`}
                valueColor={colors.gold}
              />
              {isWormhole && (
                <DataRow
                  label="Wormhole Tax"
                  value={`${shipTypes[gameState.ship.type].costOfFuel * 25} cr.`}
                  valueColor={colors.orange}
                />
              )}
            </NeonBorder>

            {warnings.length > 0 && (
              <NeonBorder color={colors.orange} style={styles.warningPanel}>
                {warnings.map((warning, i) => (
                  <RetroText key={i} size="sm" color={colors.orange}>
                    {warning}
                  </RetroText>
                ))}
              </NeonBorder>
            )}

            <View style={styles.buttonRow}>
              <View style={styles.buttonWrapper}>
                <RetroButton
                  title="Cancel"
                  onPress={() => navigation.goBack()}
                  color={colors.textSecondary}
                  fullWidth
                />
              </View>
              <View style={styles.buttonWrapper}>
                <RetroButton
                  title="Warp!"
                  onPress={handleStartWarp}
                  color={canWarp ? colors.green : colors.textDim}
                  disabled={!canWarp}
                  fullWidth
                />
              </View>
            </View>
          </>
        )}

        {/* Traveling phase */}
        {phase === 'traveling' && (
          <View style={styles.travelingContainer}>
            <RetroText size="xl" color={colors.cyan} bold center>
              Warping...
            </RetroText>
            <RetroText size="md" color={colors.textSecondary} center style={styles.travelSubtext}>
              En route to {destName}
            </RetroText>

            <NeonBorder color={colors.cyan} style={styles.progressPanel}>
              <RetroText size="sm" color={colors.textSecondary} style={styles.clicksLabel}>
                Travel Progress
              </RetroText>
              <ProgressBar
                value={totalClicks - travelClicks}
                max={totalClicks}
                color={colors.cyan}
                height={10}
                showLabel
                label="Distance"
              />
              <RetroText size="xs" color={colors.textDim} center style={styles.clicksText}>
                {travelClicks} clicks remaining
              </RetroText>
            </NeonBorder>
          </View>
        )}

        {/* Arrived phase */}
        {phase === 'arrived' && (
          <View style={styles.arrivedContainer}>
            <RetroText size="xl" color={colors.green} bold center>
              Arrived!
            </RetroText>
            <RetroText size="md" color={colors.textSecondary} center style={styles.travelSubtext}>
              Welcome to {destName}
            </RetroText>

            {messages.length > 0 && (
              <NeonBorder color={colors.gold} style={styles.messagesPanel}>
                {messages.map((msg, i) => (
                  <RetroText key={i} size="sm" color={colors.gold} style={styles.messageText}>
                    {msg}
                  </RetroText>
                ))}
              </NeonBorder>
            )}

            <View style={styles.arrivalButton}>
              <RetroButton
                title="Continue"
                onPress={handleArrivalDone}
                color={colors.green}
                fullWidth
              />
            </View>
          </View>
        )}
      </View>

      {/* Error modal */}
      <AlertModal
        visible={errorMessage != null}
        title="Cannot Warp"
        message={errorMessage ?? ''}
        onClose={() => setErrorMessage(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.lg,
  },
  infoPanel: {
    marginTop: spacing.lg,
  },
  warningPanel: {
    marginTop: spacing.md,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: spacing.xl,
  },
  buttonWrapper: {
    flex: 1,
  },
  travelingContainer: {
    paddingTop: spacing.xxl,
  },
  travelSubtext: {
    marginTop: spacing.sm,
  },
  progressPanel: {
    marginTop: spacing.xl,
  },
  clicksLabel: {
    marginBottom: spacing.sm,
  },
  clicksText: {
    marginTop: spacing.sm,
  },
  arrivedContainer: {
    paddingTop: spacing.xxl,
  },
  messagesPanel: {
    marginTop: spacing.lg,
  },
  messageText: {
    marginBottom: spacing.xs,
  },
  arrivalButton: {
    marginTop: spacing.xl,
  },
});
