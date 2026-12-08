// =============================================================================
// Space Trader - Warp Screen
// Pre-warp confirmation and travel loop
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { EndGameStatus } from '../engine/types';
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

/** Clicks in a full trip (DoWarp sets Clicks = 21). */
const TRIP_CLICKS = 21;

export default function WarpScreen({ navigation }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const travelClicks = useGameStore((s) => s.travelClicks);
  const encounterState = useGameStore((s) => s.encounterState);
  const messages = useGameStore((s) => s.messages);
  const doWarp = useGameStore((s) => s.doWarp);
  const clearMessages = useGameStore((s) => s.clearMessages);
  const isFocused = useIsFocused();

  // A game restored mid-trip opens this screen already traveling.
  const [phase, setPhase] = useState<WarpPhase>(() =>
    useGameStore.getState().inTransit ? 'traveling' : 'confirm',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Jonathan Wild refuses to fly without a beam laser: options to retry with.
  const [wildPrompt, setWildPrompt] = useState<{ viaSingularity?: boolean } | null>(null);
  const [singularityPrompt, setSingularityPrompt] = useState(false);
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

  // No going back once the ship has left (and no swipe-back mid-trip).
  useLayoutEffect(() => {
    navigation.setOptions({
      headerBackVisible: phase === 'confirm',
      gestureEnabled: phase === 'confirm',
      title: phase === 'confirm' ? 'Warp' : phase === 'traveling' ? 'In Transit' : 'Arrived',
    });
  }, [navigation, phase]);

  // Travel loop: runs only while this screen is focused, so it pauses while
  // an encounter is on screen and resumes when the player returns.
  useEffect(() => {
    if (phase !== 'traveling' || !isFocused || encounterState) return;

    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const store = useGameStore.getState();
      if (store.encounterState) return;

      if (store.travelClicks <= 0) {
        const outcome = store.handleArrival();
        if (outcome === 'encounter') {
          navigation.navigate('Encounter');
        } else if (outcome === 'destroyed') {
          store.endGame(EndGameStatus.KILLED);
          navigation.reset({ index: 0, routes: [{ name: 'EndGame' }] });
        } else {
          setPhase('arrived');
        }
        return;
      }

      if (store.processClick()) {
        navigation.navigate('Encounter');
        return;
      }
      tickTimerRef.current = setTimeout(tick, 80);
    };

    tickTimerRef.current = setTimeout(tick, 200);
    return () => {
      cancelled = true;
      if (tickTimerRef.current) clearTimeout(tickTimerRef.current);
    };
  }, [phase, isFocused, encounterState, navigation]);

  // Start travel
  const startWarp = (options: { viaSingularity?: boolean; leaveWild?: boolean } = {}) => {
    clearMessages();
    const result = doWarp(options);
    if (result === 'wildWontGo') {
      setWildPrompt(options);
      return;
    }
    if (result === 'error') {
      const storeMessages = useGameStore.getState().messages;
      setErrorMessage(
        storeMessages.length > 0
          ? storeMessages[storeMessages.length - 1]
          : 'Cannot warp to this destination.',
      );
      clearMessages();
      return;
    }
    setPhase('traveling');
  };
  const handleStartWarp = () => startWarp();
  const handleSingularity = () => setSingularityPrompt(true);

  const handleArrivalDone = () => {
    clearMessages();
    navigation.popTo('Main');
  };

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
            {gameState.canSuperWarp && warpSystemIdx !== curSystemIdx && (
              <View style={styles.singularityButton}>
                <RetroButton
                  title="Use Singularity"
                  onPress={handleSingularity}
                  color={colors.purple}
                  fullWidth
                />
              </View>
            )}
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
                value={TRIP_CLICKS - Math.min(travelClicks, TRIP_CLICKS)}
                max={TRIP_CLICKS}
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

      <AlertModal
        visible={wildPrompt != null}
        title="Jonathan Wild"
        message="Jonathan Wild isn't willing to go with you if you are not armed with at least a beam laser. Do you want to leave him behind?"
        onClose={() => setWildPrompt(null)}
        buttons={[
          { text: 'Stay', onPress: () => setWildPrompt(null), color: colors.textSecondary },
          {
            text: 'Say goodbye',
            onPress: () => {
              const opts = wildPrompt ?? {};
              setWildPrompt(null);
              startWarp({ ...opts, leaveWild: true });
            },
            color: colors.red,
          },
        ]}
      />

      <AlertModal
        visible={singularityPrompt}
        title="Portable Singularity"
        message={`Use the Portable Singularity to jump straight to ${destName}? It can only be used once.`}
        onClose={() => setSingularityPrompt(false)}
        buttons={[
          { text: 'No', onPress: () => setSingularityPrompt(false), color: colors.textSecondary },
          {
            text: 'Jump',
            onPress: () => {
              setSingularityPrompt(false);
              startWarp({ viaSingularity: true });
            },
            color: colors.purple,
          },
        ]}
      />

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
  singularityButton: {
    marginTop: spacing.md,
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
