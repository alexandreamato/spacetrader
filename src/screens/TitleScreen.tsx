// =============================================================================
// Space Trader - Title Screen
// Dramatic launch screen with neon title and game options
// =============================================================================

import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { hasSavedGame } from '../store/persistence';
import { colors, spacing } from '../theme';
import RetroButton from '../components/common/RetroButton';
import RetroText from '../components/common/RetroText';

type Props = NativeStackScreenProps<RootStackParamList, 'Title'>;

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export default function TitleScreen({ navigation }: Props) {
  const { loadGame } = useGameStore();
  const [savedGameExists, setSavedGameExists] = useState(false);

  useEffect(() => {
    hasSavedGame().then((exists) => {
      setSavedGameExists(exists);
    });
  }, []);

  const handleNewGame = () => {
    navigation.navigate('NewGame');
  };

  const handleContinue = async () => {
    await loadGame();
    navigation.navigate('Main');
  };

  const handleHighScores = () => {
    navigation.navigate('HighScores');
  };

  return (
    <View style={styles.container}>
      {/* Star field decorative dots */}
      <View style={styles.starField}>
        {Array.from({ length: 30 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.star,
              {
                top: `${(i * 37 + 13) % 100}%` as unknown as number,
                left: `${(i * 53 + 7) % 100}%` as unknown as number,
                opacity: 0.2 + (i % 5) * 0.15,
                width: i % 3 === 0 ? 2 : 1,
                height: i % 3 === 0 ? 2 : 1,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.content}>
        {/* Title section */}
        <View style={styles.titleSection}>
          <RetroText
            size="xs"
            color={colors.textDim}
            center
            style={styles.topAccent}
          >
            {'- - - * * * - - -'}
          </RetroText>

          <RetroText
            color={colors.cyan}
            bold
            center
            style={styles.mainTitle}
          >
            SPACE
          </RetroText>
          <RetroText
            color={colors.cyan}
            bold
            center
            style={styles.mainTitle}
          >
            TRADER
          </RetroText>

          <View style={styles.subtitleContainer}>
            <View style={styles.divider} />
            <RetroText
              size="sm"
              color={colors.textSecondary}
              center
              style={styles.subtitle}
            >
              A Classic Trading Adventure
            </RetroText>
            <View style={styles.divider} />
          </View>

          <RetroText
            size="xs"
            color={colors.textDim}
            center
            style={styles.version}
          >
            v2.0
          </RetroText>
        </View>

        {/* Button section */}
        <View style={styles.buttonSection}>
          <View style={styles.buttonWrapper}>
            <RetroButton
              title="New Game"
              onPress={handleNewGame}
              color={colors.cyan}
              fullWidth
            />
          </View>

          {savedGameExists && (
            <View style={styles.buttonWrapper}>
              <RetroButton
                title="Continue"
                onPress={handleContinue}
                color={colors.green}
                fullWidth
              />
            </View>
          )}

          <View style={styles.buttonWrapper}>
            <RetroButton
              title="High Scores"
              onPress={handleHighScores}
              color={colors.purple}
              fullWidth
            />
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <RetroText size="xs" color={colors.textDim} center>
            Based on the original PalmOS game
          </RetroText>
          <RetroText size="xs" color={colors.textDim} center>
            by Pieter Spronck
          </RetroText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0E1A',
  },
  starField: {
    ...StyleSheet.absoluteFillObject,
  },
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  topAccent: {
    marginBottom: spacing.lg,
    letterSpacing: 4,
  },
  mainTitle: {
    fontSize: 48,
    letterSpacing: 12,
    fontFamily: MONO_FONT,
    textShadowColor: 'rgba(0, 240, 255, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
    lineHeight: 56,
  },
  subtitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.panelBorder,
  },
  subtitle: {
    marginHorizontal: spacing.md,
    letterSpacing: 1,
  },
  version: {
    letterSpacing: 2,
    marginTop: spacing.xs,
  },
  buttonSection: {
    width: '100%',
    maxWidth: 280,
    marginBottom: spacing.xxl,
  },
  buttonWrapper: {
    marginBottom: spacing.md,
  },
  footer: {
    position: 'absolute',
    bottom: 48,
    alignItems: 'center',
  },
});
