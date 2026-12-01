// =============================================================================
// Space Trader - Settings Screen
// In-game settings with toggle switches and cargo bay selector
// =============================================================================

import React from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { colors, spacing } from '../theme';
import { useGameStore } from '../store/game-store';
import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import NeonBorder from '../components/common/NeonBorder';
import QuantitySelector from '../components/common/QuantitySelector';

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
  const {
    gameState,
    toggleAutoFuel,
    toggleAutoRepair,
    toggleReserveMoney,
    togglePriceDifferences,
    toggleAlwaysInfo,
    toggleAlwaysIgnorePolice,
    toggleAlwaysIgnoreTraders,
    toggleAlwaysIgnorePirates,
    toggleAlwaysIgnoreTradeInOrbit,
    toggleTextualEncounters,
    toggleContinuous,
    toggleAttackFleeing,
    toggleAutoAttack,
    toggleAutoFlee,
    setLeaveEmpty,
  } = useGameStore();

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
            label="Reserve money for expenses"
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
          <View style={styles.separator} />
          <SettingToggle
            label="Always show system info"
            value={gameState.alwaysInfo}
            onToggle={toggleAlwaysInfo}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Show textual encounters"
            value={gameState.textualEncounters}
            onToggle={toggleTextualEncounters}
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

        {/* Section: Combat */}
        <RetroText
          size="xs"
          color={colors.cyan}
          bold
          style={styles.sectionHeader}
        >
          COMBAT
        </RetroText>
        <NeonBorder color={colors.panelBorder} style={styles.settingsGroup}>
          <SettingToggle
            label="Continuous attack/flee"
            value={gameState.continuous}
            onToggle={toggleContinuous}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Attack fleeing ships"
            value={gameState.attackFleeing}
            onToggle={toggleAttackFleeing}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Auto-attack"
            value={gameState.autoAttack}
            onToggle={toggleAutoAttack}
          />
          <View style={styles.separator} />
          <SettingToggle
            label="Auto-flee"
            value={gameState.autoFlee}
            onToggle={toggleAutoFlee}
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
  bottomSpacer: {
    height: spacing.xxl,
  },
});
