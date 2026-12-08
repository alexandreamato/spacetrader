// =============================================================================
// Space Trader - Sell Cargo Screen
// Dedicated sell screen with Sell, Dump, and Jettison options
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import AlertModal from '../components/common/AlertModal';
import QuantitySelector from '../components/common/QuantitySelector';

import { useGameStore } from '../store/game-store';
import { CargoSellOperation } from '../engine/types';
import { tradeItems, MAXTRADEITEM, DUBIOUSSCORE } from '../engine/data';
import { totalCargoBays, filledCargoBays } from '../engine/utils/ship-helpers';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

interface CargoItemRow {
  index: number;
  name: string;
  sellPrice: number;
  cargoQty: number;
}

export default function SellCargoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gameState = useGameStore((s) => s.gameState);
  const sellCargoAction = useGameStore((s) => s.sellCargo);

  const [selectedItem, setSelectedItem] = useState<number | null>(null);
  const [selectedQty, setSelectedQty] = useState(1);
  const [modalOperation, setModalOperation] = useState<CargoSellOperation>(
    CargoSellOperation.SELL_CARGO,
  );
  const [qtyModalVisible, setQtyModalVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText center color={colors.textSecondary}>
          No active game
        </RetroText>
      </ScreenContainer>
    );
  }

  const ship = gameState.ship;
  const totalBays = totalCargoBays(
    ship,
    gameState.japoriDiseaseStatus,
    gameState.reactorStatus,
  );
  const usedBays = filledCargoBays(ship);

  // Build cargo item rows (only items in cargo)
  const cargoRows: CargoItemRow[] = [];
  for (let i = 0; i < MAXTRADEITEM; i++) {
    if (ship.cargo[i] > 0) {
      cargoRows.push({
        index: i,
        name: tradeItems[i].name,
        sellPrice: gameState.sellPrice[i],
        cargoQty: ship.cargo[i],
      });
    }
  }

  const openQtyModal = (
    itemIndex: number,
    operation: CargoSellOperation,
  ) => {
    setSelectedItem(itemIndex);
    setSelectedQty(ship.cargo[itemIndex]);
    setModalOperation(operation);
    setQtyModalVisible(true);
  };

  const handleConfirmSell = () => {
    if (selectedItem === null || selectedQty <= 0) {
      setQtyModalVisible(false);
      return;
    }

    const doSell = () => {
      sellCargoAction(selectedItem!, selectedQty, modalOperation);
      setQtyModalVisible(false);
      setSelectedItem(null);
    };

    if (modalOperation === CargoSellOperation.DUMP_CARGO) {
      setQtyModalVisible(false);
      setConfirmMessage(
        `Dumping cargo costs money and is detected by police. Dump ${selectedQty} ${tradeItems[selectedItem].name}?`,
      );
      setPendingAction(() => doSell);
      setConfirmVisible(true);
    } else if (
      modalOperation === CargoSellOperation.JETTISON_CARGO &&
      gameState.policeRecordScore > DUBIOUSSCORE &&
      !gameState.litterWarning
    ) {
      // One-time littering warning for players with a decent record (Cargo.c).
      setQtyModalVisible(false);
      setConfirmMessage(
        "Dumping cargo in space is considered littering. If the police track you down, they'll fine you and your police record will suffer. Do you really want to jettison your cargo?",
      );
      setPendingAction(() => doSell);
      setConfirmVisible(true);
    } else {
      doSell();
    }
  };

  const handleConfirmAction = () => {
    if (pendingAction) {
      pendingAction();
    }
    setConfirmVisible(false);
    setPendingAction(null);
    setSelectedItem(null);
  };

  const getOperationLabel = (op: CargoSellOperation): string => {
    switch (op) {
      case CargoSellOperation.SELL_CARGO:
        return 'Sell';
      case CargoSellOperation.DUMP_CARGO:
        return 'Dump';
      case CargoSellOperation.JETTISON_CARGO:
        return 'Jettison';
      default:
        return 'Sell';
    }
  };

  const getOperationColor = (op: CargoSellOperation): string => {
    switch (op) {
      case CargoSellOperation.SELL_CARGO:
        return colors.green;
      case CargoSellOperation.DUMP_CARGO:
        return colors.orange;
      case CargoSellOperation.JETTISON_CARGO:
        return colors.red;
      default:
        return colors.green;
    }
  };

  const renderCargoItem = ({ item }: { item: CargoItemRow }) => {
      const sellAvailable = item.sellPrice > 0;

      return (
        <NeonBorder
          color={colors.panelBorder}
          style={styles.itemCard}
        >
          <View style={styles.itemHeader}>
            <RetroText size="md" color={colors.textPrimary} bold>
              {item.name}
            </RetroText>
            <RetroText size="sm" color={colors.cyan} bold>
              x{item.cargoQty}
            </RetroText>
          </View>

          <View style={styles.itemPriceRow}>
            <RetroText size="sm" color={colors.textSecondary}>
              Sell Price:
            </RetroText>
            <RetroText
              size="sm"
              color={sellAvailable ? colors.green : colors.textDim}
              bold
            >
              {sellAvailable ? formatCredits(item.sellPrice) : 'Not traded here'}
            </RetroText>
          </View>

          <View style={styles.buttonRow}>
            <View style={styles.buttonWrapper}>
              <RetroButton
                title="Sell"
                onPress={() =>
                  openQtyModal(item.index, CargoSellOperation.SELL_CARGO)
                }
                color={colors.green}
                small
                disabled={!sellAvailable}
              />
            </View>
            <View style={styles.buttonWrapper}>
              <RetroButton
                title="Dump"
                onPress={() =>
                  openQtyModal(item.index, CargoSellOperation.DUMP_CARGO)
                }
                color={colors.orange}
                small
              />
            </View>
            <View style={styles.buttonWrapper}>
              <RetroButton
                title="Jettison"
                onPress={() =>
                  openQtyModal(item.index, CargoSellOperation.JETTISON_CARGO)
                }
                color={colors.red}
                small
              />
            </View>
          </View>
        </NeonBorder>
      );
  };

  const getMaxQty = (): number => {
    if (selectedItem === null) return 0;
    return ship.cargo[selectedItem] || 0;
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <RetroText size="lg" color={colors.cyan} bold>
          Sell Cargo
        </RetroText>
        <RetroText size="sm" color={colors.textSecondary}>
          Bays: {usedBays}/{totalBays}
        </RetroText>
      </View>

      {/* Cargo List */}
      <FlatList
        data={cargoRows}
        keyExtractor={(item) => `cargo-${item.index}`}
        renderItem={renderCargoItem}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <RetroText size="md" color={colors.textDim} center>
              Your cargo hold is empty.
            </RetroText>
          </View>
        }
      />

      {/* Bottom Credits */}
      <View style={styles.bottomBar}>
        <RetroText size="sm" color={colors.textSecondary}>
          Credits:
        </RetroText>
        <RetroText size="sm" color={colors.gold} bold>
          {formatCredits(gameState.credits)}
        </RetroText>
      </View>

      {/* Quantity Selector Modal */}
      {qtyModalVisible && selectedItem !== null && (
        <AlertModal
          visible={qtyModalVisible}
          title={`${getOperationLabel(modalOperation)} ${tradeItems[selectedItem].name}`}
          message={
            modalOperation === CargoSellOperation.SELL_CARGO
              ? `Price: ${formatCredits(gameState.sellPrice[selectedItem])} each`
              : `You have ${ship.cargo[selectedItem]} units.`
          }
          buttons={[
            {
              text: 'Cancel',
              onPress: () => {
                setQtyModalVisible(false);
                setSelectedItem(null);
              },
              color: colors.textSecondary,
            },
            {
              text: `${getOperationLabel(modalOperation)} ${selectedQty}`,
              onPress: handleConfirmSell,
              color: getOperationColor(modalOperation),
            },
          ]}
          onClose={() => {
            setQtyModalVisible(false);
            setSelectedItem(null);
          }}
        >
          <View style={styles.qtyRow}>
            <QuantitySelector
              value={Math.min(selectedQty, getMaxQty())}
              min={1}
              max={getMaxQty()}
              onChange={setSelectedQty}
            />
            <RetroButton
              title="All"
              onPress={() => setSelectedQty(getMaxQty())}
              color={colors.cyan}
              small
              disabled={selectedQty >= getMaxQty()}
            />
          </View>
        </AlertModal>
      )}

      {/* Confirmation Modal for Dump/Jettison */}
      <AlertModal
        visible={confirmVisible}
        title="Confirm"
        message={confirmMessage}
        buttons={[
          {
            text: 'Cancel',
            onPress: () => {
              setConfirmVisible(false);
              setPendingAction(null);
              setSelectedItem(null);
            },
            color: colors.textSecondary,
          },
          {
            text: 'Confirm',
            onPress: handleConfirmAction,
            color: colors.red,
          },
        ]}
        onClose={() => {
          setConfirmVisible(false);
          setPendingAction(null);
          setSelectedItem(null);
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  itemCard: {
    marginBottom: spacing.xs,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  itemPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  buttonWrapper: {
    flex: 1,
  },
  emptyContainer: {
    paddingVertical: spacing.xxl,
  },
  bottomBar: {
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.panelBorder,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
