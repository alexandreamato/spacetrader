// =============================================================================
// Space Trader - End Game Screen
// Shows final score, stats, and options for a new game
// =============================================================================

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import { difficultyNames } from '../engine/data';
import { EndGameStatus } from '../engine/types';
import { getScore, formatScore } from '../engine/systems/scoring';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';

type Props = NativeStackScreenProps<RootStackParamList, 'EndGame'>;

const STATUS_LABELS: Record<number, string> = {
  [EndGameStatus.KILLED]: 'Killed in Action',
  [EndGameStatus.RETIRED]: 'Retired',
  [EndGameStatus.MOON]: 'Bought a Moon!',
};

const STATUS_COLORS: Record<number, string> = {
  [EndGameStatus.KILLED]: colors.red,
  [EndGameStatus.RETIRED]: colors.gold,
  [EndGameStatus.MOON]: colors.green,
};

export default function EndGameScreen({ route, navigation }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const clearGame = useGameStore((s) => s.clearGame);
  const getCurrentWorth = useGameStore((s) => s.getCurrentWorth);

  const status = route.params.status;
  const statusLabel = STATUS_LABELS[status] ?? 'Game Over';
  const statusColor = STATUS_COLORS[status] ?? colors.textPrimary;

  const scoreData = useMemo(() => {
    if (!gameState) return null;

    const worth = getCurrentWorth();
    const score = getScore(status, gameState.days, worth, gameState.difficulty);
    const formatted = formatScore(score);

    return {
      score,
      formatted,
      days: gameState.days,
      worth,
      difficulty: gameState.difficulty,
      name: gameState.commanderName,
      kills: gameState.policeKills + gameState.traderKills + gameState.pirateKills,
      pirateKills: gameState.pirateKills,
      traderKills: gameState.traderKills,
      policeKills: gameState.policeKills,
    };
  }, [gameState, status, getCurrentWorth]);

  const handleNewGame = async () => {
    await clearGame();
    navigation.navigate('NewGame');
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
