// =============================================================================
// Space Trader - Commander Status Screen
// Shows commander stats, skills, police record, reputation, and net worth
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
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
import { difficultyNames, CLEANSCORE } from '../engine/data';
import { getPoliceRecordName, getReputationName } from '../engine/systems/scoring';
import { formatCredits } from '../engine/utils';

export default function CommanderStatusScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { gameState, getCurrentWorth } = useGameStore();

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText color={colors.textSecondary} center>
          No active game
        </RetroText>
      </ScreenContainer>
    );
  }

  const commander = gameState.mercenaries[0];
  const difficultyName = difficultyNames[gameState.difficulty] ?? 'Unknown';
  const policeRecordName = getPoliceRecordName(gameState.policeRecordScore);
  const reputationName = getReputationName(gameState.reputationScore);
  const worth = getCurrentWorth();

  // Determine police record color: green for clean+, red for below clean
  const policeRecordColor =
    gameState.policeRecordScore >= CLEANSCORE ? colors.green : colors.red;

  return (
    <ScreenContainer scrollable>
      {/* Commander Name */}
      <RetroText size="title" color={colors.cyan} bold center style={styles.commanderName}>
        Cmdr. {gameState.commanderName}
      </RetroText>

      {/* Difficulty */}
      <DataRow label="Difficulty" value={difficultyName} valueColor={colors.textPrimary} />

      {/* Skills Section */}
      <View style={styles.section}>
        <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
          Skills
        </RetroText>
        <DataRow label="Pilot" value={commander.pilot} valueColor={colors.blue} />
        <DataRow label="Fighter" value={commander.fighter} valueColor={colors.red} />
        <DataRow label="Trader" value={commander.trader} valueColor={colors.gold} />
        <DataRow label="Engineer" value={commander.engineer} valueColor={colors.green} />
      </View>

      {/* Record & Reputation */}
      <View style={styles.section}>
        <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
          Record
        </RetroText>
        <DataRow
          label="Police Record"
          value={policeRecordName}
          valueColor={policeRecordColor}
        />
        <DataRow
          label="Reputation"
          value={reputationName}
          valueColor={colors.orange}
        />
      </View>

      {/* Game Info */}
      <View style={styles.section}>
        <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
          Status
        </RetroText>
        <DataRow label="Days" value={gameState.days} valueColor={colors.textPrimary} />
        <DataRow
          label="Current Worth"
          value={formatCredits(worth)}
          valueColor={colors.green}
        />
        <DataRow
          label="Credits"
          value={formatCredits(gameState.credits)}
          valueColor={colors.gold}
        />
        {gameState.debt > 0 && (
          <DataRow
            label="Debt"
            value={formatCredits(gameState.debt)}
            valueColor={colors.red}
          />
        )}
      </View>

      {/* Kill Stats */}
      <NeonBorder color={colors.panelBorder} style={styles.statsBox}>
        <RetroText size="sm" color={colors.textSecondary} bold style={styles.statsTitle}>
          Kills
        </RetroText>
        <View style={styles.killsRow}>
          <View style={styles.killStat}>
            <RetroText size="xs" color={colors.textDim}>Police</RetroText>
            <RetroText size="lg" color={colors.red} bold>{gameState.policeKills}</RetroText>
          </View>
          <View style={styles.killStat}>
            <RetroText size="xs" color={colors.textDim}>Traders</RetroText>
            <RetroText size="lg" color={colors.orange} bold>{gameState.traderKills}</RetroText>
          </View>
          <View style={styles.killStat}>
            <RetroText size="xs" color={colors.textDim}>Pirates</RetroText>
            <RetroText size="lg" color={colors.green} bold>{gameState.pirateKills}</RetroText>
          </View>
        </View>
      </NeonBorder>

      {/* Navigation Buttons */}
      <View style={styles.buttonRow}>
        <RetroButton
          title="Quests"
          onPress={() => navigation.navigate('Quests')}
          color={colors.purple}
        />
        <RetroButton
          title="Ship"
          onPress={() => navigation.navigate('ShipInfo', { shipType: gameState.ship.type })}
          color={colors.cyan}
        />
      </View>

      <View style={styles.buttonRow}>
        <RetroButton
          title="Bank"
          onPress={() => navigation.navigate('Bank')}
          color={colors.gold}
        />
        <RetroButton
          title="Options"
          onPress={() => navigation.navigate('Settings')}
          color={colors.textSecondary}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  commanderName: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  section: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    marginBottom: spacing.xs,
  },
  statsBox: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  statsTitle: {
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  killsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  killStat: {
    alignItems: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.md,
    gap: spacing.md,
  },
});
