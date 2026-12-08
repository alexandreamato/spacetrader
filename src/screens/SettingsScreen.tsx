// =============================================================================
// Space Trader - Settings Screen
// In-game settings with toggle switches and cargo bay selector
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { colors, spacing } from '../theme';
import { useGameStore } from '../store/game-store';
import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import NeonBorder from '../components/common/NeonBorder';
import QuantitySelector from '../components/common/QuantitySelector';
import RetroButton from '../components/common/RetroButton';
import AlertModal from '../components/common/AlertModal';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { EndGameStatus } from '../engine/types';

// ---------------------------------------------------------------------------
// SettingToggle - inline component for a labeled toggle switch
// ---------------------------------------------------------------------------

interface SettingToggleProps {
  label: string;
  value: boolean;
  onToggle: () => void;
}

function SettingToggle({ label, value, onToggle }: SettingToggleProps) {
  return (
    <View style={styles.settingRow}>
      <RetroText
        size="sm"
        color={colors.textSecondary}
        style={styles.settingLabel}
      >
        {label}
      </RetroText>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{
          false: colors.panelLight,
          true: `${colors.cyan}66`,
        }}
        thumbColor={value ? colors.cyan : colors.textDim}
        ios_backgroundColor={colors.panelLight}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// SettingsScreen
// ---------------------------------------------------------------------------

export default function SettingsScreen() {
  // Options without an implemented effect in this port (always-info,
  // textual encounters, continuous/auto attack and flee) are
  // not shown.
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    gameState,
    toggleAutoFuel,
    toggleAutoRepair,
    toggleReserveMoney,
    togglePriceDifferences,
    toggleAlwaysIgnorePolice,
    toggleAlwaysIgnoreTraders,
    toggleAlwaysIgnorePirates,
    toggleAlwaysIgnoreTradeInOrbit,
    setLeaveEmpty,
    endGame,
  } = useGameStore();
  const [confirm, setConfirm] = useState<'retire' | 'new' | null>(null);

  const handleConfirm = () => {
    const what = confirm;
    setConfirm(null);
    if (what === 'retire') {
      endGame(EndGameStatus.RETIRED);
      navigation.reset({ index: 0, routes: [{ name: 'EndGame' }] });
    } else if (what === 'new') {
      // The current game stays saved until the new one is started.
      navigation.reset({
        index: 1,
        routes: [{ name: 'Title' }, { name: 'NewGame' }],
      });
    }
  };

  if (!gameState) {
    return (
      <ScreenContainer>
        <View style={styles.emptyContainer}>
          <RetroText size="lg" color={colors.textDim} center>
            No active game
          </RetroText>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        {/* Section: Automation */}
        <RetroText
          size="xs"
          color={colors.cyan}
          bold
          style={styles.sectionHeader}
        >
          AUTOMATION
        </RetroText>
        <NeonBorder color={colors.panelBorder} style={styles.settingsGroup}>
          <SettingToggle
            label="Auto-fuel on arrival"
            value={gameState.autoFuel}
            onToggle={toggleAutoFuel}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Auto-repair on arrival"
            value={gameState.autoRepair}
            onToggle={toggleAutoRepair}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Reserve money for wages and insurance"
            value={gameState.reserveMoney}
            onToggle={toggleReserveMoney}
          />
        </NeonBorder>

        {/* Section: Display */}
        <RetroText
          size="xs"
          color={colors.cyan}
          bold
          style={styles.sectionHeader}
        >
          DISPLAY
        </RetroText>
        <NeonBorder color={colors.panelBorder} style={styles.settingsGroup}>
          <SettingToggle
            label="Show price differences"
            value={gameState.priceDifferences}
            onToggle={togglePriceDifferences}
          />
        </NeonBorder>

        {/* Section: Auto-ignore */}
        <RetroText
          size="xs"
          color={colors.cyan}
          bold
          style={styles.sectionHeader}
        >
          AUTO-IGNORE
        </RetroText>
        <NeonBorder color={colors.panelBorder} style={styles.settingsGroup}>
          <SettingToggle
            label="Auto-ignore police"
            value={gameState.alwaysIgnorePolice}
            onToggle={toggleAlwaysIgnorePolice}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Auto-ignore traders"
            value={gameState.alwaysIgnoreTraders}
            onToggle={toggleAlwaysIgnoreTraders}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Auto-ignore pirates"
            value={gameState.alwaysIgnorePirates}
            onToggle={toggleAlwaysIgnorePirates}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Auto-ignore trade offers in orbit"
            value={gameState.alwaysIgnoreTradeInOrbit}
            onToggle={toggleAlwaysIgnoreTradeInOrbit}
          />
        </NeonBorder>

        {/* Section: Cargo */}
        <RetroText
          size="xs"
          color={colors.cyan}
          bold
          style={styles.sectionHeader}
        >
          CARGO
        </RetroText>
        <NeonBorder color={colors.panelBorder} style={styles.settingsGroup}>
          <View style={styles.cargoRow}>
            <RetroText
              size="sm"
              color={colors.textSecondary}
              style={styles.cargoLabel}
            >
              Leave Empty Cargo Bays
            </RetroText>
            <QuantitySelector
              value={gameState.leaveEmpty}
              min={0}
              max={10}
              onChange={setLeaveEmpty}
            />
          </View>
        </NeonBorder>

        {/* Section: Game */}
        <RetroText
          size="xs"
          color={colors.cyan}
          bold
          style={styles.sectionHeader}
        >
          GAME
        </RetroText>
        <View style={styles.gameButtons}>
          <RetroButton
            title="Retire"
            onPress={() => setConfirm('retire')}
            color={colors.gold}
            fullWidth
          />
          <RetroButton
            title="New Game"
            onPress={() => setConfirm('new')}
            color={colors.red}
            fullWidth
          />
          <RetroButton
            title="About & How to Play"
            onPress={() => navigation.navigate('About')}
            color={colors.textSecondary}
            fullWidth
          />
        </View>

        <AlertModal
          visible={confirm != null}
          title={confirm === 'retire' ? 'Retire' : 'New Game'}
          message={
            confirm === 'retire'
              ? 'Are you sure you want to retire? This ends the game and records your score.'
              : 'Starting a new game will erase your current commander. Are you sure?'
          }
          onClose={() => setConfirm(null)}
          buttons={[
            { text: 'Cancel', onPress: () => setConfirm(null), color: colors.textSecondary },
            {
              text: confirm === 'retire' ? 'Retire' : 'New Game',
              onPress: handleConfirm,
              color: colors.red,
            },
          ]}
        />

        {/* Bottom spacing */}
        <View style={styles.bottomSpacer} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeader: {
    letterSpacing: 2,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  settingsGroup: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  settingLabel: {
    flex: 1,
    marginRight: spacing.md,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.panelBorder,
  },
  cargoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  cargoLabel: {
    flex: 1,
    marginRight: spacing.md,
  },
  gameButtons: {
    gap: spacing.md,
  },
  bottomSpacer: {
    height: spacing.xxl,
  },
});
