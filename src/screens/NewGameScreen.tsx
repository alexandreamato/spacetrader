// =============================================================================
// Space Trader - New Game Screen
// Character creation with name, difficulty, and skill point allocation
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import { difficultyNames, MAXSKILL } from '../engine/data';
import ScreenContainer from '../components/layout/ScreenContainer';
import RetroButton from '../components/common/RetroButton';
import RetroText from '../components/common/RetroText';
import NeonBorder from '../components/common/NeonBorder';
import QuantitySelector from '../components/common/QuantitySelector';

type Props = NativeStackScreenProps<RootStackParamList, 'NewGame'>;

// The four skills start at 1 and add up to 2 * MAXSKILL = 20, leaving 16
// points to distribute (NewCommanderForm in Traveler.c).
const TOTAL_SKILL_POINTS = 2 * MAXSKILL;
const DEFAULT_SKILL = 1;
const MIN_SKILL = 1;

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const DIFFICULTY_COLORS: string[] = [
  colors.green,    // Beginner
  colors.cyan,     // Easy
  colors.blue,     // Normal
  colors.orange,   // Hard
  colors.red,      // Impossible
];

interface SkillRowProps {
  label: string;
  value: number;
  maxValue: number;
  onChange: (value: number) => void;
}

function SkillRow({ label, value, maxValue, onChange }: SkillRowProps) {
  return (
    <View style={styles.skillRow}>
      <RetroText size="sm" color={colors.textSecondary} style={styles.skillLabel}>
        {label}
      </RetroText>
      <QuantitySelector
        value={value}
        min={MIN_SKILL}
        max={maxValue}
        onChange={onChange}
      />
    </View>
  );
}

export default function NewGameScreen({ navigation }: Props) {
  const newGame = useGameStore((s) => s.newGame);

  const [name, setName] = useState('');
  const [difficulty, setDifficulty] = useState(2); // Normal
  const [pilot, setPilot] = useState(DEFAULT_SKILL);
  const [fighter, setFighter] = useState(DEFAULT_SKILL);
  const [trader, setTrader] = useState(DEFAULT_SKILL);
  const [engineer, setEngineer] = useState(DEFAULT_SKILL);

  const usedPoints = pilot + fighter + trader + engineer;
  const remainingPoints = TOTAL_SKILL_POINTS - usedPoints;

  // Each skill can go up to min(MAXSKILL, current + remaining)
  const maxForSkill = (current: number) =>
    Math.min(MAXSKILL, current + remainingPoints);

  const canStart = name.trim().length > 0 && remainingPoints === 0;

  const handleStartGame = () => {
    newGame(name.trim(), difficulty, pilot, fighter, trader, engineer);
    // Replace the title/new-game screens so "back" can't leave the game.
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenContainer scrollable>
        <View style={styles.content}>
        {/* Commander Name */}
        <View style={styles.section}>
          <RetroText size="sm" color={colors.textSecondary} style={styles.sectionLabel}>
            Commander Name
          </RetroText>
          <NeonBorder color={colors.cyan} style={styles.inputBorder}>
            <TextInput
              style={styles.textInput}
              value={name}
              onChangeText={setName}
              placeholder="Enter your name..."
              placeholderTextColor={colors.textDim}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={20}
              returnKeyType="done"
            />
          </NeonBorder>
        </View>

        {/* Difficulty */}
        <View style={styles.section}>
          <RetroText size="sm" color={colors.textSecondary} style={styles.sectionLabel}>
            Difficulty
          </RetroText>
          <View style={styles.difficultyRow}>
            {difficultyNames.map((diffName, index) => (
              <View key={diffName} style={styles.difficultyButtonWrapper}>
                <RetroButton
                  title={diffName}
                  onPress={() => setDifficulty(index)}
                  color={
                    difficulty === index
                      ? DIFFICULTY_COLORS[index]
                      : colors.textDim
                  }
                  small
                />
              </View>
            ))}
          </View>
        </View>

        {/* Skill Points */}
        <View style={styles.section}>
          <RetroText size="sm" color={colors.textSecondary} style={styles.sectionLabel}>
            Skill Points
          </RetroText>

          <NeonBorder
            color={remainingPoints === 0 ? colors.green : colors.cyan}
            style={styles.skillsContainer}
          >
            <View style={styles.remainingRow}>
              <RetroText size="sm" color={colors.textSecondary}>
                Remaining Points
              </RetroText>
              <RetroText
                size="lg"
                color={remainingPoints === 0 ? colors.green : colors.gold}
                bold
              >
                {remainingPoints}
              </RetroText>
            </View>

            <View style={styles.separator} />

            <SkillRow
              label="Pilot"
              value={pilot}
              maxValue={maxForSkill(pilot)}
              onChange={setPilot}
            />

            <SkillRow
              label="Fighter"
              value={fighter}
              maxValue={maxForSkill(fighter)}
              onChange={setFighter}
            />

            <SkillRow
              label="Trader"
              value={trader}
              maxValue={maxForSkill(trader)}
              onChange={setTrader}
            />

            <SkillRow
              label="Engineer"
              value={engineer}
              maxValue={maxForSkill(engineer)}
              onChange={setEngineer}
            />
          </NeonBorder>
        </View>

        {/* Start Button */}
        <View style={styles.startSection}>
          <RetroButton
            title="Start Game"
            onPress={handleStartGame}
            color={colors.green}
            disabled={!canStart}
            fullWidth
          />
          {!canStart && (
            <RetroText
              size="xs"
              color={colors.textDim}
              center
              style={styles.hint}
            >
              {name.trim().length === 0
                ? 'Enter a commander name to continue'
                : `Allocate all skill points (${remainingPoints} remaining)`}
            </RetroText>
          )}
        </View>
      </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  content: {
    paddingVertical: spacing.lg,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionLabel: {
    marginBottom: spacing.sm,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  inputBorder: {
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  textInput: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  difficultyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  difficultyButtonWrapper: {
    marginHorizontal: 4,
    marginVertical: 4,
  },
  skillsContainer: {
    paddingVertical: spacing.md,
  },
  remainingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.sm,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.panelBorder,
    marginVertical: spacing.sm,
  },
  skillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  skillLabel: {
    width: 90,
    letterSpacing: 1,
  },
  startSection: {
    marginTop: spacing.lg,
    marginBottom: spacing.xxl,
  },
  hint: {
    marginTop: spacing.sm,
  },
});
