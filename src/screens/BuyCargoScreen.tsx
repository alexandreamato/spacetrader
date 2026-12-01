// =============================================================================
// Space Trader - Buy Cargo Screen (Trade Tab)
// Trading screen with Buy/Sell toggle tabs
// =============================================================================

import React, { useCallback, useState } from 'react';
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
import AlertModal from '../components/common/AlertModal';
import QuantitySelector from '../components/common/QuantitySelector';

import { useGameStore } from '../store/game-store';
import { CargoSellOperation } from '../engine/types';
import { tradeItems, MAXTRADEITEM, solarSystemNames } from '../engine/data';
import { totalCargoBays, filledCargoBays } from '../engine/utils/ship-helpers';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

type TabMode = 'buy' | 'sell';

interface TradeItemRow {
  index: number;
  name: string;
  buyPrice: number;
  sellPrice: number;
  systemQty: number;
  cargoQty: number;
}

export default function BuyCargoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gameState = useGameStore((s) => s.gameState);
  const buyCargoAction = useGameStore((s) => s.buyCargo);
  const sellCargoAction = useGameStore((s) => s.sellCargo);

  const [mode, setMode] = useState<TabMode>('buy');
  const [qtyModalVisible, setQtyModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<number | null>(null);
  const [selectedQty, setSelectedQty] = useState(1);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');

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
  const curSystemIndex = gameState.mercenaries[0].curSystem;
  const curSystem = gameState.solarSystems[curSystemIndex];
  const systemName = solarSystemNames[curSystem.nameIndex];
  const totalBays = totalCargoBays(
    ship,
    gameState.japoriDiseaseStatus,
    gameState.reactorStatus,
  );
  const usedBays = filledCargoBays(ship);
  const freeBays = totalBays - usedBays;
  const showPriceDiff = gameState.priceDifferences;

  // Build trade item rows
  const tradeRows: TradeItemRow[] = [];
  for (let i = 0; i < MAXTRADEITEM; i++) {
    tradeRows.push({
      index: i,
      name: tradeItems[i].name,
      buyPrice: gameState.buyPrice[i],
      sellPrice: gameState.sellPrice[i],
      systemQty: curSystem.qty[i],
      cargoQty: ship.cargo[i],
    });
  }

  // For sell mode, only show items the player has in cargo
  const sellRows = tradeRows.filter((r) => r.cargoQty > 0);

  const handleBuyOne = (itemIndex: number) => {
    const item = tradeRows[itemIndex];
    if (item.buyPrice === 0) {
      setAlertMessage(`${item.name} is not available here.`);
      setAlertVisible(true);
      return;
    }
    if (freeBays <= 0) {
      setAlertMessage('Your cargo bays are full.');
      setAlertVisible(true);
      return;
    }
    if (item.systemQty <= 0) {
      setAlertMessage(`No ${item.name} available at ${systemName}.`);
      setAlertVisible(true);
      return;
    }
    if (gameState.credits < item.buyPrice) {
      setAlertMessage('You do not have enough credits.');
      setAlertVisible(true);
      return;
    }
    buyCargoAction(itemIndex, 1);
  };

  const handleBuyLongPress = (itemIndex: number) => {
    const item = tradeRows[itemIndex];
    if (item.buyPrice === 0 || item.systemQty <= 0) return;
    const maxBuyable = Math.min(
      item.systemQty,
      freeBays,
      item.buyPrice > 0 ? Math.floor(gameState.credits / item.buyPrice) : 0,
    );
    if (maxBuyable <= 0) return;
    setSelectedItem(itemIndex);
    setSelectedQty(1);
    setQtyModalVisible(true);
  };

  const handleConfirmBuy = () => {
    if (selectedItem !== null && selectedQty > 0) {
      buyCargoAction(selectedItem, selectedQty);
    }
    setQtyModalVisible(false);
    setSelectedItem(null);
  };

  const handleSellOne = (itemIndex: number) => {
    const item = tradeRows[itemIndex];
    if (item.cargoQty <= 0) return;
    sellCargoAction(itemIndex, 1, CargoSellOperation.SELL_CARGO);
  };

  const getMaxBuyable = (): number => {
    if (selectedItem === null) return 0;
    const item = tradeRows[selectedItem];
    return Math.min(
      item.systemQty,
      freeBays,
      item.buyPrice > 0 ? Math.floor(gameState.credits / item.buyPrice) : 0,
    );
  };

  const renderBuyItem = useCallback(
    ({ item }: { item: TradeItemRow }) => {
      const available = item.buyPrice > 0 && item.systemQty > 0;
      const priceText = item.buyPrice > 0 ? formatCredits(item.buyPrice) : '-';

      // Price difference: compare buy price to what you originally paid
      let diffText = '';
      if (showPriceDiff && item.buyPrice > 0 && item.cargoQty > 0) {
        const avgPaid =
          gameState.buyingPrice[item.index] > 0
            ? Math.floor(gameState.buyingPrice[item.index] / item.cargoQty)
            : 0;
        if (avgPaid > 0) {
          const diff = item.buyPrice - avgPaid;
          diffText = diff >= 0 ? ` (+${diff})` : ` (${diff})`;
        }
      }

      return (
        <TouchableOpacity
          style={styles.itemRow}
          onPress={() => handleBuyOne(item.index)}
          onLongPress={() => handleBuyLongPress(item.index)}
          activeOpacity={0.7}
          disabled={!available}
        >
          <View style={styles.itemNameCol}>
            <RetroText
              size="sm"
              color={available ? colors.textPrimary : colors.textDim}
            >
              {item.name}
            </RetroText>
          </View>
          <View style={styles.itemPriceCol}>
            <RetroText
              size="sm"
              color={available ? colors.gold : colors.textDim}
            >
              {priceText}
              {diffText}
            </RetroText>
          </View>
          <View style={styles.itemQtyCol}>
            <RetroText size="sm" color={colors.textSecondary}>
              {item.systemQty}
            </RetroText>
          </View>
          <View style={styles.itemCargoCol}>
            <RetroText
              size="sm"
              color={item.cargoQty > 0 ? colors.cyan : colors.textDim}
              bold={item.cargoQty > 0}
            >
              {item.cargoQty}
            </RetroText>
          </View>
        </TouchableOpacity>
      );
    },
    [gameState, freeBays, showPriceDiff],
  );

  const renderSellItem = useCallback(
    ({ item }: { item: TradeItemRow }) => {
      const sellAvailable = item.sellPrice > 0;
      const priceText = sellAvailable ? formatCredits(item.sellPrice) : '-';

      // Price difference for sell mode
      let diffText = '';
      if (showPriceDiff && item.sellPrice > 0 && item.cargoQty > 0) {
        const avgPaid =
          gameState.buyingPrice[item.index] > 0
            ? Math.floor(gameState.buyingPrice[item.index] / item.cargoQty)
            : 0;
        if (avgPaid > 0) {
          const diff = item.sellPrice - avgPaid;
          diffText = diff >= 0 ? ` (+${diff})` : ` (${diff})`;
        }
      }

      return (
        <TouchableOpacity
          style={styles.itemRow}
          onPress={() => handleSellOne(item.index)}
          activeOpacity={0.7}
        >
          <View style={styles.itemNameCol}>
            <RetroText size="sm" color={colors.textPrimary}>
              {item.name}
            </RetroText>
          </View>
          <View style={styles.itemPriceCol}>
            <RetroText
              size="sm"
              color={sellAvailable ? colors.green : colors.textDim}
            >
              {priceText}
              {diffText}
            </RetroText>
          </View>
          <View style={styles.itemCargoCol}>
            <RetroText size="sm" color={colors.cyan} bold>
              {item.cargoQty}
            </RetroText>
          </View>
        </TouchableOpacity>
      );
    },
    [gameState, showPriceDiff],
  );

  return (
    <ScreenContainer>
      {/* Tab Toggle */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, mode === 'buy' && styles.tabActive]}
          onPress={() => setMode('buy')}
          activeOpacity={0.7}
        >
          <RetroText
            size="sm"
            color={mode === 'buy' ? colors.cyan : colors.textSecondary}
            bold={mode === 'buy'}
            center
          >
            BUY
          </RetroText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, mode === 'sell' && styles.tabActive]}
          onPress={() => setMode('sell')}
          activeOpacity={0.7}
        >
          <RetroText
            size="sm"
            color={mode === 'sell' ? colors.green : colors.textSecondary}
            bold={mode === 'sell'}
            center
          >
            SELL
          </RetroText>
        </TouchableOpacity>
      </View>

      {/* Column Headers */}
      <View style={styles.headerRow}>
        <View style={styles.itemNameCol}>
          <RetroText size="xs" color={colors.textDim}>
            ITEM
          </RetroText>
        </View>
        <View style={styles.itemPriceCol}>
          <RetroText size="xs" color={colors.textDim}>
            PRICE
          </RetroText>
        </View>
        {mode === 'buy' && (
          <View style={styles.itemQtyCol}>
            <RetroText size="xs" color={colors.textDim}>
              AVAIL
            </RetroText>
          </View>
        )}
        <View style={styles.itemCargoCol}>
          <RetroText size="xs" color={colors.textDim}>
            CARGO
          </RetroText>
        </View>
      </View>

      {/* Item List */}
      {mode === 'buy' ? (
        <FlatList
          data={tradeRows}
          keyExtractor={(item) => `buy-${item.index}`}
          renderItem={renderBuyItem}
          style={styles.list}
          contentContainerStyle={styles.listContent}
        />
      ) : (
        <FlatList
          data={sellRows}
          keyExtractor={(item) => `sell-${item.index}`}
          renderItem={renderSellItem}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <RetroText size="sm" color={colors.textDim} center>
                No cargo to sell
              </RetroText>
            </View>
          }
        />
      )}

      {/* Bottom Status Bar */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomRow}>
          <RetroText size="sm" color={colors.textSecondary}>
            Credits:
          </RetroText>
          <RetroText size="sm" color={colors.gold} bold>
            {formatCredits(gameState.credits)}
          </RetroText>
        </View>
        <View style={styles.bottomRow}>
          <RetroText size="sm" color={colors.textSecondary}>
            Cargo Bays:
          </RetroText>
          <RetroText
            size="sm"
            color={freeBays <= 0 ? colors.red : colors.cyan}
            bold
          >
            {usedBays}/{totalBays}
          </RetroText>
        </View>
      </View>

      {/* Quantity Selector Modal */}
      {qtyModalVisible && selectedItem !== null && (
        <AlertModal
          visible={qtyModalVisible}
          title={`Buy ${tradeRows[selectedItem].name}`}
          message={`Price: ${formatCredits(tradeRows[selectedItem].buyPrice)} each`}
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
              text: `Buy ${selectedQty}`,
              onPress: handleConfirmBuy,
              color: colors.cyan,
            },
          ]}
          onClose={() => {
            setQtyModalVisible(false);
            setSelectedItem(null);
          }}
        />
      )}

      {/* Alert Modal */}
      <AlertModal
        visible={alertVisible}
        title="Trade"
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.panelBorder,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.cyan,
  },
  headerRow: {
    flexDirection: 'row',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.panelBorder,
  },
  itemRow: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.panelBorder,
    alignItems: 'center',
  },
  itemNameCol: {
    flex: 3,
  },
  itemPriceCol: {
    flex: 3,
    alignItems: 'flex-end',
  },
  itemQtyCol: {
    flex: 1.5,
    alignItems: 'flex-end',
  },
  itemCargoCol: {
    flex: 1.5,
    alignItems: 'flex-end',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.md,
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
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
});
