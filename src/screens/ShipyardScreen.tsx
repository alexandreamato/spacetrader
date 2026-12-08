// =============================================================================
// Space Trader - Shipyard Screen
// Fuel, Repairs, Equipment, Ships, and Escape Pod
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
import ProgressBar from '../components/common/ProgressBar';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';
import AlertModal from '../components/common/AlertModal';

import { useGameStore } from '../store/game-store';
import { shipTypes } from '../engine/data';
import {
  getFuelTanks,
  getFuel,
  getHullStrength,
} from '../engine/utils/ship-helpers';
import { getEscapePodPrice } from '../engine/systems/shipyard';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export default function ShipyardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gameState = useGameStore((s) => s.gameState);
  const buyFuelAction = useGameStore((s) => s.buyFuel);
  const buyRepairsAction = useGameStore((s) => s.buyRepairs);
  const buyEscapePodAction = useGameStore((s) => s.buyEscapePod);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  if (!gameState) {
    return (
      <ScreenContainer scrollable>
        <RetroText center color={colors.textSecondary}>
          No active game
        </RetroText>
      </ScreenContainer>
    );
  }

  const ship = gameState.ship;
  const st = shipTypes[ship.type];
  const curFuel = getFuel(ship);
  const maxFuel = getFuelTanks(ship);
  const curHull = ship.hull;
  const maxHull = getHullStrength(ship, gameState.scarabStatus);
  const fuelCost = st.costOfFuel;
  const repairCost = st.repairCosts;
  const fuelNeeded = maxFuel - curFuel;
  const repairsNeeded = maxHull - curHull;
  const fillFuelCost = fuelNeeded * fuelCost;
  const fullRepairCost = repairsNeeded * repairCost;

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const handleBuyFuel = (amount: number) => {
    if (curFuel >= maxFuel) {
      showAlert('Fuel', 'Your fuel tank is already full.');
      return;
    }
    if (gameState.credits <= 0) {
      showAlert('Fuel', 'You do not have enough credits.');
      return;
    }
    buyFuelAction(amount);
  };

  const handleBuyRepairs = (amount: number) => {
    if (curHull >= maxHull) {
      showAlert('Repairs', 'Your hull is already at maximum strength.');
      return;
    }
    if (gameState.credits <= 0) {
      showAlert('Repairs', 'You do not have enough credits.');
      return;
    }
    buyRepairsAction(amount);
  };

  const handleBuyEscapePod = () => {
    if (gameState.escapePod) {
      showAlert('Escape Pod', 'You already have an escape pod.');
      return;
    }
    if (useGameStore.getState().getSpendable() < getEscapePodPrice()) {
      showAlert(
        'Escape Pod',
        `You need ${formatCredits(getEscapePodPrice())} to buy an escape pod.`,
      );
      return;
    }
    const success = buyEscapePodAction();
    showAlert(
      'Escape Pod',
      success
        ? 'You purchased an escape pod.'
        : 'Escape pods are not sold in this system.',
    );
  };

  return (
    <ScreenContainer scrollable>
      {/* Ship Name Header */}
      <View style={styles.shipHeader}>
        <RetroText size="xl" color={colors.cyan} bold center>
          {st.name}
        </RetroText>
        <RetroText size="sm" color={colors.textSecondary} center>
          Docked at Shipyard
        </RetroText>
      </View>

      {/* Fuel Section */}
      <NeonBorder color={colors.gold} style={styles.section}>
        <RetroText size="md" color={colors.gold} bold>
          FUEL
        </RetroText>
        <View style={styles.sectionSpacer} />
        <ProgressBar
          value={curFuel}
          max={maxFuel}
          color={colors.fuel}
          showLabel
          label="Fuel Tank"
        />
        <View style={styles.sectionSpacer} />
        <DataRow
          label="Cost per parsec"
          value={formatCredits(fuelCost)}
          valueColor={colors.textPrimary}
        />
        <DataRow
          label="Full tank cost"
          value={fuelNeeded > 0 ? formatCredits(fillFuelCost) : 'Full'}
          valueColor={fuelNeeded > 0 ? colors.gold : colors.green}
        />
        <View style={styles.buttonGroup}>
          <View style={styles.fuelButton}>
            <RetroButton
              title={`Buy 1 (${formatCredits(fuelCost)})`}
              onPress={() => handleBuyFuel(fuelCost)}
              color={colors.gold}
              small
              disabled={curFuel >= maxFuel || gameState.credits < fuelCost}
            />
          </View>
          <View style={styles.fuelButton}>
            <RetroButton
              title="Fill Tank"
              onPress={() => handleBuyFuel(fillFuelCost)}
              color={colors.gold}
              small
              disabled={fuelNeeded <= 0 || gameState.credits < fuelCost}
            />
          </View>
        </View>
      </NeonBorder>

      {/* Repairs Section */}
      <NeonBorder color={colors.green} style={styles.section}>
        <RetroText size="md" color={colors.green} bold>
          HULL REPAIRS
        </RetroText>
        <View style={styles.sectionSpacer} />
        <ProgressBar
          value={curHull}
          max={maxHull}
          color={curHull < maxHull * 0.3 ? colors.danger : colors.hull}
          showLabel
          label="Hull Strength"
        />
        <View style={styles.sectionSpacer} />
        <DataRow
          label="Cost per point"
          value={formatCredits(repairCost)}
          valueColor={colors.textPrimary}
        />
        <DataRow
          label="Full repair cost"
          value={repairsNeeded > 0 ? formatCredits(fullRepairCost) : 'Perfect'}
          valueColor={repairsNeeded > 0 ? colors.orange : colors.green}
        />
        <View style={styles.buttonGroup}>
          <View style={styles.fuelButton}>
            <RetroButton
              title={`Repair 1 (${formatCredits(repairCost)})`}
              onPress={() => handleBuyRepairs(repairCost)}
              color={colors.green}
              small
              disabled={curHull >= maxHull || gameState.credits < repairCost}
            />
          </View>
          <View style={styles.fuelButton}>
            <RetroButton
              title="Full Repair"
              onPress={() => handleBuyRepairs(fullRepairCost)}
              color={colors.green}
              small
              disabled={repairsNeeded <= 0 || gameState.credits < repairCost}
            />
          </View>
        </View>
      </NeonBorder>

      {/* Equipment Section */}
      <NeonBorder color={colors.purple} style={styles.section}>
        <RetroText size="md" color={colors.purple} bold>
          EQUIPMENT
        </RetroText>
        <View style={styles.sectionSpacer} />
        <RetroText size="sm" color={colors.textSecondary}>
          Buy or sell weapons, shields, and gadgets for your ship.
        </RetroText>
        <View style={styles.sectionSpacer} />
        <View style={styles.buttonGroup}>
          <View style={styles.fuelButton}>
            <RetroButton
              title="Buy Equipment"
              onPress={() => navigation.navigate('Equipment', { mode: 'buy' })}
              color={colors.purple}
              small
            />
          </View>
          <View style={styles.fuelButton}>
            <RetroButton
              title="Sell Equipment"
              onPress={() => navigation.navigate('Equipment', { mode: 'sell' })}
              color={colors.purple}
              small
            />
          </View>
        </View>
      </NeonBorder>

      {/* Ships Section */}
      <NeonBorder color={colors.cyan} style={styles.section}>
        <RetroText size="md" color={colors.cyan} bold>
          NEW SHIPS
        </RetroText>
        <View style={styles.sectionSpacer} />
        <RetroText size="sm" color={colors.textSecondary}>
          Trade in your {st.name} for a different ship. Available ships depend on
          this system's tech level.
        </RetroText>
        <View style={styles.sectionSpacer} />
        <RetroButton
          title="Browse Ships"
          onPress={() => navigation.navigate('BuyShip')}
          color={colors.cyan}
          small
        />
      </NeonBorder>

      {/* Escape Pod Section */}
      <NeonBorder color={colors.orange} style={styles.section}>
        <RetroText size="md" color={colors.orange} bold>
          ESCAPE POD
        </RetroText>
        <View style={styles.sectionSpacer} />
        {gameState.escapePod ? (
          <View style={styles.escapePodStatus}>
            <RetroText size="sm" color={colors.green} bold>
              INSTALLED
            </RetroText>
            <RetroText size="xs" color={colors.textSecondary}>
              You have an escape pod. If your ship is destroyed, you will
              survive in a Flea.
            </RetroText>
          </View>
        ) : (
          <View>
            <RetroText size="sm" color={colors.textSecondary}>
              An escape pod saves your life if your ship is destroyed. You will
              lose your ship and cargo, but survive in a Flea.
            </RetroText>
            <View style={styles.sectionSpacer} />
            <DataRow
              label="Price"
              value={formatCredits(getEscapePodPrice())}
              valueColor={colors.gold}
            />
            <View style={styles.sectionSpacer} />
            <RetroButton
              title={`Buy Escape Pod (${formatCredits(getEscapePodPrice())})`}
              onPress={handleBuyEscapePod}
              color={colors.orange}
              small
              disabled={gameState.credits < getEscapePodPrice()}
            />
          </View>
        )}
      </NeonBorder>

      {/* Credits Display */}
      <View style={styles.creditsBar}>
        <RetroText size="sm" color={colors.textSecondary}>
          Available Credits:
        </RetroText>
        <RetroText size="md" color={colors.gold} bold>
          {formatCredits(gameState.credits)}
        </RetroText>
      </View>

      {/* Alert Modal */}
      <AlertModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  shipHeader: {
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionSpacer: {
    height: spacing.sm,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  fuelButton: {
    flex: 1,
  },
  escapePodStatus: {
    gap: spacing.xs,
  },
  creditsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.panelBorder,
  },
});
