// =============================================================================
// Space Trader - Title Screen
// Dramatic launch screen with neon title and game options
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { TITLE_ART } from '../components/art/Art';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import RetroButton from '../components/common/RetroButton';
import RetroText from '../components/common/RetroText';
import AlertModal from '../components/common/AlertModal';
import appConfig from '../../app.json';

type Props = NativeStackScreenProps<RootStackParamList, 'Title'>;

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const APP_VERSION = appConfig.expo.version;

export default function TitleScreen({ navigation }: Props) {
  const isLoaded = useGameStore((s) => s.isLoaded);
  const hasGame = useGameStore((s) => s.gameState != null);
  const [confirmNew, setConfirmNew] = useState(false);

  const handleNewGame = () => {
    if (hasGame) {
      // Starting over overwrites the saved commander: ask first.
      setConfirmNew(true);
      return;
    }
    navigation.navigate('NewGame');
  };

  const handleContinue = () => {
    // The saved game is restored by the store on launch. Rebuild the stack
    // so a game saved mid-trip or mid-encounter resumes where it was, and
    // the title screen is not left underneath the game.
    const { inTransit, encounterState } = useGameStore.getState();
    const routes: { name: 'Main' | 'Warp' | 'Encounter' }[] = [{ name: 'Main' }];
    if (inTransit || encounterState) routes.push({ name: 'Warp' });
    if (encounterState) routes.push({ name: 'Encounter' });
    navigation.reset({ index: routes.length - 1, routes });
  };

  const handleHighScores = () => {
    navigation.navigate('HighScores');
  };

  return (
    <View style={styles.container}>
      <Image source={TITLE_ART} style={styles.art} resizeMode="cover" accessible={false} />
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
            v{APP_VERSION}
          </RetroText>
        </View>

        {/* Button section */}
        <View style={styles.buttonSection}>
          <View style={styles.buttonWrapper}>
            <RetroButton
              title="New Game"
              onPress={handleNewGame}
              color={colors.cyan}
              disabled={!isLoaded}
              fullWidth
            />
          </View>

          {isLoaded && hasGame && (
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

          <View style={styles.buttonWrapper}>
            <RetroButton
              title="About"
              onPress={() => navigation.navigate('About')}
              color={colors.textSecondary}
              fullWidth
            />
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <RetroText size="xs" color={colors.textSecondary} center>
            by Alexandre Amato
          </RetroText>
          <RetroText size="xs" color={colors.textSecondary} center>
            Based on Space Trader for Palm OS by Pieter Spronck
          </RetroText>
        </View>
      </View>

      <AlertModal
        visible={confirmNew}
        title="New Game"
        message="Starting a new game will erase your current commander. Are you sure?"
        onClose={() => setConfirmNew(false)}
        buttons={[
          {
            text: 'Cancel',
            onPress: () => setConfirmNew(false),
            color: colors.textSecondary,
          },
          {
            text: 'New Game',
            onPress: () => {
              setConfirmNew(false);
              navigation.navigate('NewGame');
            },
            color: colors.red,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0E1A',
  },
  art: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  starField: {
    ...StyleSheet.absoluteFill,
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
    textShadowRadius: 10,
    lineHeight: 56,
    paddingHorizontal: 24,
    backgroundColor: 'transparent',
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
    bottom: 40,
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(5, 7, 15, 0.72)',
  },
});
