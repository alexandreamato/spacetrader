// =============================================================================
// Space Trader - High Scores Screen
// Displays top 3 high scores with detailed stats
// =============================================================================

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import { difficultyNames, MAXHIGHSCORE } from '../engine/data';
import { EndGameStatus } from '../engine/types';
import { formatScore } from '../engine/systems/scoring';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';

type Props = NativeStackScreenProps<RootStackParamList, 'HighScores'>;

const STATUS_LABELS: Record<number, string> = {
  [EndGameStatus.KILLED]: 'Killed',
  [EndGameStatus.RETIRED]: 'Retired',
  [EndGameStatus.MOON]: 'Moon',
};

const STATUS_COLORS: Record<number, string> = {
  [EndGameStatus.KILLED]: colors.red,
  [EndGameStatus.RETIRED]: colors.gold,
  [EndGameStatus.MOON]: colors.green,
};

const RANK_COLORS = [colors.gold, colors.textSecondary, colors.orange];

export default function HighScoresScreen({ navigation }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const highScores = gameState?.highScores ?? [];

  // Filter out empty/zeroed entries
  const validScores = highScores
    .filter((hs) => hs.name.length > 0 || hs.worth > 0 || hs.days > 0)
    .slice(0, MAXHIGHSCORE);

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        <RetroText size="title" color={colors.gold} bold center>
          High Scores
        </RetroText>

        {validScores.length === 0 ? (
          <View style={styles.emptyContainer}>
            <NeonBorder color={colors.panelBorder} style={styles.emptyPanel}>
              <RetroText size="md" color={colors.textSecondary} center>
                No high scores yet
              </RetroText>
              <RetroText size="sm" color={colors.textDim} center style={styles.emptySubtext}>
                Complete a game to earn your place on the board
              </RetroText>
            </NeonBorder>
          </View>
        ) : (
          <View style={styles.scoresList}>
            {validScores.map((score, index) => {
              const rankColor = RANK_COLORS[index] ?? colors.textSecondary;
              const statusLabel = STATUS_LABELS[score.status] ?? 'Unknown';
              const statusColor = STATUS_COLORS[score.status] ?? colors.textSecondary;

              return (
                <NeonBorder key={index} color={rankColor} style={styles.scoreEntry}>
                  {/* Rank header */}
                  <View style={styles.rankHeader}>
                    <RetroText size="lg" color={rankColor} bold>
                      #{index + 1}
                    </RetroText>
                    <RetroText size="lg" color={colors.textPrimary} bold>
                      {score.name || 'Unknown'}
                    </RetroText>
                  </View>

                  {/* Score details */}
                  <View style={styles.scoreDetails}>
                    <DataRow
                      label="Score"
                      value={formatScore(score.worth)}
                      valueColor={rankColor}
                    />
                    <DataRow
                      label="Difficulty"
                      value={difficultyNames[score.difficulty] ?? 'Unknown'}
                      valueColor={colors.orange}
                    />
                    <DataRow
                      label="Status"
                      value={statusLabel}
                      valueColor={statusColor}
                    />
                    <DataRow
                      label="Days"
                      value={score.days}
                      valueColor={colors.cyan}
                    />
                  </View>
                </NeonBorder>
              );
            })}
          </View>
        )}

        <View style={styles.backButton}>
          <RetroButton
            title="Back"
            onPress={handleBack}
            color={colors.cyan}
            fullWidth
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.lg,
  },
  emptyContainer: {
    marginTop: spacing.xxl,
  },
  emptyPanel: {
    paddingVertical: spacing.xl,
  },
  emptySubtext: {
    marginTop: spacing.sm,
  },
  scoresList: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  scoreEntry: {
    // Styled by NeonBorder
  },
  rankHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  scoreDetails: {
    // DataRows stack vertically
  },
  backButton: {
    marginTop: spacing.xl,
  },
});
