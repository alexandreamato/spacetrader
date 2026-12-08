// =============================================================================
// Space Trader - Newspaper Screen
// Displays the local newspaper with a masthead and headlines
// Styled to evoke an old-time newspaper on a dark space background
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import { colors, spacing } from '../theme';
import { useGameStore } from '../store/game-store';

const SERIF_FONT = Platform.OS === 'ios' ? 'Georgia' : 'serif';

export default function NewspaperScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  // Generate once per visit: headlines use random choices, so regenerating
  // on every re-render would make them change while being read.
  const [newspaper] = useState(() => useGameStore.getState().getNewspaper());

  if (!newspaper) {
    return (
      <ScreenContainer>
        <RetroText color={colors.textSecondary} center>
          No newspaper available
        </RetroText>
        <View style={styles.closeButton}>
          <RetroButton
            title="Close"
            onPress={() => navigation.goBack()}
            color={colors.textSecondary}
          />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable>
      {/* Newspaper container styled like old paper */}
      <View style={styles.newspaperContainer}>
        {/* Decorative top rule */}
        <View style={styles.ruleThick} />

        {/* Masthead */}
        <RetroText
          size="title"
          color={colors.textPrimary}
          bold
          center
          style={styles.masthead}
        >
          {newspaper.masthead}
        </RetroText>

        {/* Decorative double rule */}
        <View style={styles.ruleThin} />
        <View style={styles.ruleSpacing} />
        <View style={styles.ruleThin} />

        {/* Headlines */}
        <View style={styles.headlinesContainer}>
          {newspaper.headlines.map((headline, index) => (
            <View key={index} style={styles.headlineItem}>
              <RetroText
                size={index === 0 ? 'xl' : 'lg'}
                color={index === 0 ? '#F5F0E8' : '#D4CFC4'}
                bold={index === 0}
                style={[
                  styles.headlineText,
                  index === 0 && styles.topHeadline,
                ]}
              >
                {headline}
              </RetroText>
              {index < newspaper.headlines.length - 1 && (
                <View style={styles.headlineDivider} />
              )}
            </View>
          ))}
        </View>

        {newspaper.headlines.length === 0 && (
          <RetroText size="md" color={colors.textDim} center style={styles.noNews}>
            Nothing newsworthy today.
          </RetroText>
        )}

        {/* Decorative bottom rule */}
        <View style={styles.ruleThin} />
      </View>

      {/* Close Button */}
      <View style={styles.closeButton}>
        <RetroButton
          title="Close"
          onPress={() => navigation.goBack()}
          color={colors.textSecondary}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  newspaperContainer: {
    marginTop: spacing.lg,
    backgroundColor: '#1A1A24',
    borderWidth: 1,
    borderColor: '#3A3A4A',
    borderRadius: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  masthead: {
    fontFamily: SERIF_FONT,
    marginVertical: spacing.md,
    letterSpacing: 2,
  },
  ruleThick: {
    height: 3,
    backgroundColor: '#6A6A7A',
  },
  ruleThin: {
    height: 1,
    backgroundColor: '#4A4A5A',
  },
  ruleSpacing: {
    height: 2,
  },
  headlinesContainer: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  headlineItem: {
    marginBottom: spacing.sm,
  },
  headlineText: {
    fontFamily: SERIF_FONT,
    lineHeight: 24,
  },
  topHeadline: {
    lineHeight: 30,
    marginBottom: spacing.xs,
  },
  headlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#3A3A4A',
    marginTop: spacing.sm,
  },
  noNews: {
    marginVertical: spacing.xl,
    fontStyle: 'italic',
  },
  closeButton: {
    marginTop: spacing.xl,
    marginBottom: spacing.xxl,
    alignItems: 'center',
  },
});
