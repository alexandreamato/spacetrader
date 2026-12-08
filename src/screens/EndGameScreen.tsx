// =============================================================================
// Space Trader - End Game Screen
// Shows final score, stats, and options for a new game
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import { difficultyNames } from '../engine/data';
import { EndGameStatus } from '../engine/types';
import { formatScore } from '../engine/systems/scoring';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';

type Props = NativeStackScreenProps<RootStackParamList, 'EndGame'>;

const STATUS_LABELS: Record<number, string> = {
  [EndGameStatus.KILLED]: 'Killed in Action',
  [EndGameStatus.RETIRED]: 'Retired',
  [EndGameStatus.MOON]: 'Retired to Your Moon!',
};

const STATUS_COLORS: Record<number, string> = {
  [EndGameStatus.KILLED]: colors.red,
  [EndGameStatus.RETIRED]: colors.gold,
  [EndGameStatus.MOON]: colors.green,
};

export default function EndGameScreen({ navigation }: Props) {
  // The store already recorded the high score and cleared the saved game;
  // this screen only shows the summary.
  const summary = useGameStore((s) => s.lastEndGame);

  const status = summary?.status ?? EndGameStatus.KILLED;
  const statusLabel = STATUS_LABELS[status] ?? 'Game Over';
  const statusColor = STATUS_COLORS[status] ?? colors.textPrimary;

  const scoreData = summary
    ? {
        formatted: formatScore(summary.score),
        days: summary.days,
        worth: summary.worth,
        difficulty: summary.difficulty,
        name: summary.name,
        kills: summary.policeKills + summary.traderKills + summary.pirateKills,
        pirateKills: summary.pirateKills,
        traderKills: summary.traderKills,
        policeKills: summary.policeKills,
        rank: summary.highScoreRank,
      }
    : null;

  const handleNewGame = () => {
    navigation.reset({
      index: 1,
      routes: [{ name: 'Title' }, { name: 'NewGame' }],
    });
  };

  const handleTitle = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Title' }] });
  };

  const handleHighScores = () => {
    navigation.navigate('HighScores');
  };

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        {/* Status header */}
        <View style={styles.header}>
          <RetroText size="title" color={statusColor} bold center>
            {statusLabel}
          </RetroText>
          {scoreData && (
            <RetroText size="sm" color={colors.textSecondary} center style={styles.nameText}>
              Commander {scoreData.name}
            </RetroText>
          )}
        </View>

        {/* Score display */}
        {scoreData && (
          <NeonBorder color={statusColor} style={styles.scorePanel}>
            <RetroText size="xs" color={colors.textDim} center style={styles.scoreLabel}>
              FINAL SCORE
            </RetroText>
            <RetroText size="title" color={statusColor} bold center>
              {scoreData.formatted}
            </RetroText>
            {scoreData.rank >= 0 && (
              <RetroText size="sm" color={colors.gold} center style={styles.scoreLabel}>
                New high score! Rank #{scoreData.rank + 1}
              </RetroText>
            )}
          </NeonBorder>
        )}

        {/* Stats */}
        {scoreData && (
          <NeonBorder color={colors.panelBorder} style={styles.statsPanel}>
            <RetroText size="xs" color={colors.textDim} style={styles.statsLabel}>
              STATISTICS
            </RetroText>
            <DataRow
              label="Days Played"
              value={scoreData.days}
              valueColor={colors.cyan}
            />
            <DataRow
              label="Net Worth"
              value={`${scoreData.worth.toLocaleString()} cr.`}
              valueColor={colors.gold}
            />
            <DataRow
              label="Difficulty"
              value={difficultyNames[scoreData.difficulty]}
              valueColor={colors.orange}
            />
            <DataRow
              label="Total Kills"
              value={scoreData.kills}
              valueColor={colors.red}
            />
            {scoreData.pirateKills > 0 && (
              <DataRow
                label="  Pirates"
                value={scoreData.pirateKills}
                valueColor={colors.textSecondary}
              />
            )}
            {scoreData.traderKills > 0 && (
              <DataRow
                label="  Traders"
                value={scoreData.traderKills}
                valueColor={colors.textSecondary}
              />
            )}
            {scoreData.policeKills > 0 && (
              <DataRow
                label="  Police"
                value={scoreData.policeKills}
                valueColor={colors.textSecondary}
              />
            )}
          </NeonBorder>
        )}

        {/* Action buttons */}
        <View style={styles.buttonsContainer}>
          <RetroButton
            title="New Game"
            onPress={handleNewGame}
            color={colors.green}
            fullWidth
          />
          <View style={styles.buttonSpacer} />
          <RetroButton
            title="High Scores"
            onPress={handleHighScores}
            color={colors.gold}
            fullWidth
          />
          <View style={styles.buttonSpacer} />
          <RetroButton
            title="Title Screen"
            onPress={handleTitle}
            color={colors.textSecondary}
            fullWidth
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.xl,
  },
  header: {
    marginBottom: spacing.lg,
  },
  nameText: {
    marginTop: spacing.xs,
  },
  scorePanel: {
    marginBottom: spacing.lg,
    paddingVertical: spacing.lg,
  },
  scoreLabel: {
    marginBottom: spacing.xs,
    letterSpacing: 2,
  },
  statsPanel: {
    marginBottom: spacing.xl,
  },
  statsLabel: {
    marginBottom: spacing.sm,
    letterSpacing: 2,
  },
  buttonsContainer: {
    marginTop: spacing.md,
  },
  buttonSpacer: {
    height: spacing.md,
  },
});
