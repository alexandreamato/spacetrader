// =============================================================================
// Space Trader - System Info Screen
// Shows information about the current system the commander is docked at
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import DataRow from '../components/common/DataRow';
import NeonBorder from '../components/common/NeonBorder';
import AlertModal from '../components/common/AlertModal';
import { colors, spacing } from '../theme';
import { useGameStore } from '../store/game-store';
import {
  solarSystemNames,
  techLevelNames,
  systemSizeNames,
  specialResourceNames,
  statusNames,
  politics,
  specialEvents,
} from '../engine/data';
import { realDistance } from '../engine/utils';
import { getFuel, filledCargoBays, totalCargoBays } from '../engine/utils/ship-helpers';
import { SpecialEventType } from '../engine/types';
import { getWormholeDestination } from '../engine/systems/travel';
import { isEventJustAMessage } from '../engine/systems/quests';
import { PlanetImage } from '../components/art/Art';

export default function SystemInfoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gameState = useGameStore((s) => s.gameState);
  const setWarpTarget = useGameStore((s) => s.setWarpTarget);
  const getAvailableSpecialEvent = useGameStore((s) => s.getAvailableSpecialEvent);
  const doSpecialEvent = useGameStore((s) => s.doSpecialEvent);
  const payForNewspaper = useGameStore((s) => s.payForNewspaper);
  const endGame = useGameStore((s) => s.endGame);

  const [specialOpen, setSpecialOpen] = useState(false);
  // Morgan's reactor with Jonathan Wild aboard: ask first (WildWontStayOnboardAlert).
  const [wildPrompt, setWildPrompt] = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);

  // Compute nearby systems within fuel range
  const nearbySystems = useMemo(() => {
    if (!gameState) return [];

    const curSystem = gameState.mercenaries[0].curSystem;
    const system = gameState.solarSystems[curSystem];
    const fuelRange = getFuel(gameState.ship);

    const nearby: { index: number; name: string; distance: number }[] = [];

    for (let i = 0; i < gameState.solarSystems.length; i++) {
      if (i === curSystem) continue;
      const other = gameState.solarSystems[i];
      const dist = realDistance(system.x, system.y, other.x, other.y);
      if (dist <= fuelRange && dist > 0) {
        nearby.push({
          index: i,
          name: solarSystemNames[other.nameIndex],
          distance: dist,
        });
      }
    }

    // A wormhole here leads one way, to the next system in the chain.
    const whDest = getWormholeDestination(curSystem, gameState.wormholes);
    if (whDest >= 0) {
      nearby.push({
        index: whDest,
        name: solarSystemNames[gameState.solarSystems[whDest].nameIndex] + ' (WH)',
        distance: 0,
      });
    }

    nearby.sort((a, b) => a.distance - b.distance);
    return nearby;
  }, [gameState]);

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText color={colors.textSecondary} center>
          No active game
        </RetroText>
      </ScreenContainer>
    );
  }

  const curSystem = gameState.mercenaries[0].curSystem;
  const system = gameState.solarSystems[curSystem];
  const systemName = solarSystemNames[system.nameIndex];
  const techLevel = techLevelNames[system.techLevel] ?? 'Unknown';
  const government = politics[system.politics]?.name ?? 'Unknown';
  const resource = specialResourceNames[system.specialResources] ?? 'Nothing special';
  const size = systemSizeNames[system.size] ?? 'Unknown';
  const status = statusNames[system.status] ?? 'under no particular pressure';

  // Only offer the event when its prerequisites are met (SystemInfoEvent.c).
  const specialIndex = getAvailableSpecialEvent();
  const specialEvent = specialIndex >= 0 ? specialEvents[specialIndex] : null;

  const handleSpecialYes = () => {
    if (
      gameState &&
      specialIndex === SpecialEventType.GET_REACTOR &&
      gameState.wildStatus === 1 &&
      // Without room for the reactor the engine refuses first, as in C.
      filledCargoBays(gameState.ship) <=
        totalCargoBays(gameState.ship, gameState.japoriDiseaseStatus, gameState.reactorStatus) - 15
    ) {
      setSpecialOpen(false);
      setWildPrompt(true);
      return;
    }
    handleSpecialAccept();
  };

  const handleSpecialAccept = () => {
    setSpecialOpen(false);
    const outcome = doSpecialEvent();
    if (outcome.endGame != null) {
      endGame(outcome.endGame);
      navigation.reset({ index: 0, routes: [{ name: 'EndGame' }] });
      return;
    }
    if (outcome.messages.length > 0) {
      setNotice({
        title: specialEvent?.title ?? 'Special Event',
        message: outcome.messages.join('\n\n'),
      });
    }
  };

  const handleNewspaper = () => {
    if (!payForNewspaper()) {
      setNotice({
        title: 'Newspaper',
        message: `You can't afford the ${gameState.difficulty + 1} credits for a newspaper.`,
      });
      return;
    }
    navigation.navigate('Newspaper');
  };

  return (
    <ScreenContainer scrollable>
      <View style={{ alignItems: 'center' }}>
        <PlanetImage resource={system.specialResources} seed={curSystem} size={220} />
      </View>

      {/* System Name */}
      <RetroText size="title" color={colors.cyan} bold center style={styles.systemName}>
        {systemName}
      </RetroText>

      {/* System Data */}
      <View style={styles.section}>
        <DataRow label="Tech Level" value={techLevel} valueColor={colors.blue} />
        <DataRow label="Government" value={government} valueColor={colors.textPrimary} />
        <DataRow label="Resources" value={resource} valueColor={colors.gold} />
        <DataRow label="Size" value={size} valueColor={colors.textPrimary} />
        <DataRow
          label="Status"
          value={system.status === 0 ? 'Stable' : status}
          valueColor={system.status === 0 ? colors.green : colors.warning}
        />
      </View>

      {/* Special Event */}
      {specialEvent && (
        <NeonBorder color={colors.purple} style={styles.eventBox}>
          <RetroText size="lg" color={colors.purple} bold>
            {specialEvent.title}
          </RetroText>
          <View style={styles.eventButton}>
            <RetroButton
              title="Special"
              onPress={() => setSpecialOpen(true)}
              color={colors.purple}
              small
            />
          </View>
        </NeonBorder>
      )}

      {/* Action Buttons */}
      <View style={styles.buttonRow}>
        <RetroButton
          title={gameState.alreadyPaidForNewspaper ? 'Newspaper' : `Newspaper (${gameState.difficulty + 1} cr.)`}
          onPress={handleNewspaper}
          color={colors.gold}
          small
        />
        <RetroButton
          title="Galactic Chart"
          onPress={() => navigation.navigate('GalacticChart')}
          color={colors.cyan}
          small
        />
      </View>

      {/* Nearby Systems */}
      <View style={styles.section}>
        <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
          Nearby Systems (in fuel range)
        </RetroText>

        {nearbySystems.length === 0 ? (
          <RetroText size="sm" color={colors.textDim} style={styles.emptyText}>
            No systems within fuel range. Buy more fuel.
          </RetroText>
        ) : (
          nearbySystems.map((sys) => (
            <DataRow
              key={sys.index}
              label={sys.name}
              value={sys.distance > 0 ? `${sys.distance} parsecs` : 'Wormhole'}
              valueColor={colors.textSecondary}
              onPress={() => {
                setWarpTarget(sys.index);
                navigation.navigate('Warp');
              }}
            />
          ))
        )}
      </View>

      {/* Special event dialog (SpecialEvent.c): Yes/No, or OK for messages */}
      <AlertModal
        visible={specialOpen && specialEvent != null}
        title={specialEvent?.title ?? ''}
        message={specialEvent?.questString ?? ''}
        onClose={() => setSpecialOpen(false)}
        buttons={
          isEventJustAMessage(specialIndex)
            ? [{ text: 'OK', onPress: handleSpecialAccept, color: colors.green }]
            : [
                { text: 'No', onPress: () => setSpecialOpen(false), color: colors.red },
                { text: 'Yes', onPress: handleSpecialYes, color: colors.green },
              ]
        }
      />

      <AlertModal
        visible={wildPrompt}
        title="Wild Won't Stay"
        message={`Jonathan Wild won't stay aboard a ship carrying an unstable reactor. If you take the reactor, he leaves your ship here at ${systemName}.`}
        onClose={() => setWildPrompt(false)}
        buttons={[
          { text: 'Keep Wild', onPress: () => setWildPrompt(false), color: colors.textSecondary },
          {
            text: 'Say Goodbye',
            onPress: () => {
              setWildPrompt(false);
              handleSpecialAccept();
            },
            color: colors.red,
          },
        ]}
      />

      <AlertModal
        visible={notice != null}
        title={notice?.title ?? ''}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  systemName: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    marginBottom: spacing.sm,
  },
  eventBox: {
    marginBottom: spacing.lg,
  },
  eventDescription: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  eventButton: {
    marginTop: spacing.sm,
    alignItems: 'flex-start',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  emptyText: {
    marginTop: spacing.sm,
    fontStyle: 'italic',
  },
});
