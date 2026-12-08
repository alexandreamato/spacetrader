// =============================================================================
// Space Trader - Quests Screen
// Shows the list of active quests / special event progress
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
import NeonBorder from '../components/common/NeonBorder';
import { colors, spacing } from '../theme';
import { useGameStore } from '../store/game-store';

export default function QuestsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { getActiveQuests } = useGameStore();

  const quests = getActiveQuests();

  return (
    <ScreenContainer scrollable>
      <RetroText size="title" color={colors.cyan} bold center style={styles.title}>
        Active Quests
      </RetroText>

      {quests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <RetroText size="lg" color={colors.textDim} center>
            No active quests
          </RetroText>
          <RetroText size="sm" color={colors.textDim} center style={styles.emptyHint}>
            Visit systems and interact with special events to start quests.
          </RetroText>
        </View>
      ) : (
        <View style={styles.questList}>
          {quests.map((quest, index) => (
            <NeonBorder key={index} color={colors.purple} style={styles.questCard}>
              <RetroText size="lg" color={colors.purple} bold>
                {quest.title}
              </RetroText>
              <RetroText size="sm" color={colors.textSecondary} style={styles.questDescription}>
                {quest.description}
              </RetroText>
              {quest.system != null && quest.system.length > 0 && (
                <RetroText size="xs" color={colors.cyan} style={styles.questSystem}>
                  Target: {quest.system}
                </RetroText>
              )}
            </NeonBorder>
          ))}
        </View>
      )}

      {/* Back Button */}
      <View style={styles.backButton}>
        <RetroButton
          title="Back"
          onPress={() => navigation.goBack()}
          color={colors.textSecondary}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xxl * 2,
  },
  emptyHint: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  questList: {
    gap: spacing.md,
  },
  questCard: {
    marginBottom: spacing.sm,
  },
  questDescription: {
    marginTop: spacing.sm,
  },
  questSystem: {
    marginTop: spacing.sm,
  },
  backButton: {
    marginTop: spacing.xl,
    marginBottom: spacing.xxl,
    alignItems: 'center',
  },
});
