// =============================================================================
// Space Trader - System Info Screen
// Shows information about the current system the commander is docked at
// =============================================================================

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import DataRow from '../components/common/DataRow';
import NeonBorder from '../components/common/NeonBorder';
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
  shipTypes,
} from '../engine/data';
import { realDistance } from '../engine/utils';

export default function SystemInfoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { gameState, handleSpecialEvent, setWarpTarget } = useGameStore();

  // Compute nearby systems within fuel range
  const nearbySystems = useMemo(() => {
    if (!gameState) return [];

    const curSystem = gameState.mercenaries[0].curSystem;
    const system = gameState.solarSystems[curSystem];
    const fuelTanks = shipTypes[gameState.ship.type].fuelTanks;
    const fuelRange = gameState.ship.fuel;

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

    // Also check wormholes
    for (let w = 0; w < 3; w++) {
      if (gameState.wormholes[w] === curSystem) {
        const destIdx = gameState.wormholes[w + 3];
        if (!nearby.find(s => s.index === destIdx)) {
          nearby.push({
            index: destIdx,
            name: solarSystemNames[gameState.solarSystems[destIdx].nameIndex] + ' (WH)',
            distance: 0,
          });
        }
      }
      if (gameState.wormholes[w + 3] === curSystem) {
        const destIdx = gameState.wormholes[w];
        if (!nearby.find(s => s.index === destIdx)) {
          nearby.push({
            index: destIdx,
            name: solarSystemNames[gameState.solarSystems[destIdx].nameIndex] + ' (WH)',
            distance: 0,
          });
        }
      }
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

  const hasSpecialEvent = system.special >= 0 && system.special < specialEvents.length;
  const specialEvent = hasSpecialEvent ? specialEvents[system.special] : null;

  return (
    <ScreenContainer scrollable>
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
      {hasSpecialEvent && specialEvent && (
        <NeonBorder color={colors.purple} style={styles.eventBox}>
          <RetroText size="lg" color={colors.purple} bold>
            {specialEvent.title}
          </RetroText>
          <RetroText size="sm" color={colors.textSecondary} style={styles.eventDescription}>
            {specialEvent.questString}
          </RetroText>
          {!specialEvent.justAMessage && (
            <View style={styles.eventButton}>
              <RetroButton
                title="Interact"
                onPress={() => {
                  handleSpecialEvent(system.special);
                }}
                color={colors.purple}
                small
              />
            </View>
          )}
        </NeonBorder>
      )}

      {/* Action Buttons */}
      <View style={styles.buttonRow}>
        <RetroButton
          title="Newspaper"
          onPress={() => navigation.navigate('Newspaper')}
          color={colors.gold}
          small
        />
        <RetroButton
          title="Galactic Chart"
          onPress={() => {
            // Navigate to the Chart tab
            navigation.navigate('Main');
          }}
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
              }}
            />
          ))
        )}
      </View>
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
