// =============================================================================
// Space Trader - Buy Ship Screen
// Lists the ships for sale at this system and trades in the current one
// (ported from BuyShipEvent.c).
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';
import AlertModal from '../components/common/AlertModal';

import { useGameStore } from '../store/game-store';
import type { BuyShipTransfers } from '../store/game-store';
import { shipTypes, MAXSHIPTYPE, MAXCREW } from '../engine/data';
import { GadgetType, ShieldType, WeaponType } from '../engine/types';
import {
  getShipPrice,
  getShipTradeInValue,
  getNetShipPrice,
  canBuyShip,
  LIGHTNING_SHIELD_TRANSFER_COST,
  FUEL_COMPACTOR_TRANSFER_COST,
  MORGAN_LASER_TRANSFER_COST,
} from '../engine/systems/shipyard';
import { traderSkill } from '../engine/systems/skills';
import { hasGadget, hasShield, hasWeapon } from '../engine/utils/ship-helpers';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';
import { ShipImage } from '../components/art/Art';

type Props = NativeStackScreenProps<RootStackParamList, 'BuyShip'>;

export default function BuyShipScreen({ navigation }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const buyShipAction = useGameStore((s) => s.buyShip);

  const [selected, setSelected] = useState<number | null>(null);
  const [transfers, setTransfers] = useState<BuyShipTransfers>({});
  const [notice, setNotice] = useState<string | null>(null);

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
  const curSystem = gameState.mercenaries[0].curSystem;
  const skill = traderSkill(ship, gameState.mercenaries, gameState.jarekStatus, gameState.difficulty);
  const tradeIn = getShipTradeInValue(
    ship,
    gameState.mercenaries,
    skill,
    gameState.scarabStatus,
    gameState.buyingPrice,
  );
  const spendable = useGameStore.getState().getSpendable();
  const options = {
    toSpend: spendable,
    jarekStatus: gameState.jarekStatus,
    wildStatus: gameState.wildStatus,
    reactorStatus: gameState.reactorStatus,
  };
  const crewCount = ship.crew.slice(0, MAXCREW).filter((c) => c >= 0).length;

  /** Explains why a ship can't be bought, mirroring the checks in canBuyShip. */
  const reasonNotBuyable = (type: number, net: number): string => {
    const st = shipTypes[type];
    if (type === ship.type) return 'This is the ship you are flying.';
    if (net > 0 && gameState.debt > 0) return "You can't buy a ship while you have a debt.";
    if (gameState.reactorStatus > 0 && gameState.reactorStatus < 21) {
      return "You can't sell your ship with the Ion Reactor on board.";
    }
    if ((gameState.jarekStatus === 1 || gameState.wildStatus === 1) && st.crewQuarters < 2) {
      return 'Your passenger needs a ship with at least two crew quarters.';
    }
    if (crewCount > st.crewQuarters) return 'This ship has too few quarters for your crew.';
    if (net > spendable) return "You don't have enough money.";
    return "You can't buy this ship.";
  };

  // Only items the selected ship has a slot for, as BuyShipEvent.c offers them.
  const sel = selected != null ? shipTypes[selected] : null;
  const uniqueItems: { key: keyof BuyShipTransfers; label: string; cost: number }[] = [];
  if (sel && sel.shieldSlots > 0 && hasShield(ship, ShieldType.LIGHTNING_SHIELD)) {
    uniqueItems.push({ key: 'lightningShield', label: 'Lightning shield', cost: LIGHTNING_SHIELD_TRANSFER_COST });
  }
  if (sel && sel.gadgetSlots > 0 && hasGadget(ship, GadgetType.FUEL_COMPACTOR)) {
    uniqueItems.push({ key: 'fuelCompactor', label: 'Fuel compactor', cost: FUEL_COMPACTOR_TRANSFER_COST });
  }
  if (sel && sel.weaponSlots > 0 && hasWeapon(ship, WeaponType.MORGAN_LASER, true)) {
    uniqueItems.push({ key: 'morganLaser', label: "Morgan's laser", cost: MORGAN_LASER_TRANSFER_COST });
  }

  const openBuy = (type: number) => {
    const net = getNetShipPrice(type, curSystem, gameState.solarSystems, skill, tradeIn);
    const ok = canBuyShip(
      type, curSystem, gameState.solarSystems, gameState.credits, gameState.debt,
      skill, tradeIn, ship, options,
    );
    if (!ok) {
      setNotice(reasonNotBuyable(type, net));
      return;
    }
    setTransfers({});
    setSelected(type);
  };

  const confirmBuy = () => {
    if (selected == null) return;
    const name = shipTypes[selected].name;
    const ok = buyShipAction(selected, transfers);
    setSelected(null);
    setNotice(ok ? `Congratulations, you are now the proud owner of a ${name}.` : "You can't buy this ship.");
  };

  const selectedNet = selected != null
    ? getNetShipPrice(selected, curSystem, gameState.solarSystems, skill, tradeIn)
    : 0;
  const transferCost = uniqueItems
    .filter((it) => transfers[it.key])
    .reduce((sum, it) => sum + it.cost, 0);

  const rows = [];
  for (let type = 0; type < MAXSHIPTYPE; type++) {
    const st = shipTypes[type];
    const price = getShipPrice(type, curSystem, gameState.solarSystems, skill);
    const net = price > 0 ? getNetShipPrice(type, curSystem, gameState.solarSystems, skill, tradeIn) : 0;
    const isCurrent = type === ship.type;
    const ok = price > 0 && canBuyShip(
      type, curSystem, gameState.solarSystems, gameState.credits, gameState.debt,
      skill, tradeIn, ship, options,
    );

    rows.push(
      <NeonBorder key={type} color={ok ? colors.cyan : colors.panelBorder} style={styles.card}>
        <View style={styles.cardHeader}>
          <ShipImage type={type} size={64} style={{ marginRight: 8, opacity: price > 0 || isCurrent ? 1 : 0.45 }} />
          <RetroText size="md" color={ok ? colors.cyan : colors.textSecondary} bold style={styles.shipName}>
            {st.name}
          </RetroText>
          <RetroText size="sm" color={isCurrent ? colors.green : price > 0 ? colors.gold : colors.textDim}>
            {isCurrent
              ? 'Got one'
              : price <= 0
                ? 'Not sold'
                : net < 0
                  ? `+${formatCredits(-net)}`
                  : formatCredits(net)}
          </RetroText>
        </View>
        <View style={styles.cardButtons}>
          <RetroButton
            title="Info"
            onPress={() => navigation.navigate('ShipInfo', { shipType: type })}
            color={colors.textSecondary}
            small
          />
          {price > 0 && !isCurrent && (
            <RetroButton
              title="Buy"
              onPress={() => openBuy(type)}
              color={colors.green}
              small
              disabled={!ok}
            />
          )}
        </View>
      </NeonBorder>,
    );
  }

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        <DataRow label="Credits" value={formatCredits(gameState.credits)} valueColor={colors.gold} />
        <DataRow
          label={`Trade-in (${shipTypes[ship.type].name})`}
          value={formatCredits(tradeIn)}
          valueColor={colors.green}
        />
        <RetroText size="xs" color={colors.textDim} style={styles.note}>
          Prices are after trading in your current ship, its equipment and cargo.
        </RetroText>
        {rows}
      </View>

      <AlertModal
        visible={selected != null}
        title="Buy Ship"
        message={
          selected != null
            ? selectedNet >= 0
              ? `Trade in your ${shipTypes[ship.type].name} and pay ${formatCredits(selectedNet + transferCost)} for a ${shipTypes[selected].name}? Your cargo and equipment are sold with your old ship.`
              : `Trade in your ${shipTypes[ship.type].name} for a ${shipTypes[selected].name}? You receive ${formatCredits(-selectedNet - transferCost)}. Your cargo and equipment are sold with your old ship.`
            : ''
        }
        onClose={() => setSelected(null)}
        buttons={[
          { text: 'Cancel', onPress: () => setSelected(null), color: colors.textSecondary },
          { text: 'Buy', onPress: confirmBuy, color: colors.green },
        ]}
      >
        {selected != null && uniqueItems.map((it) => (
          <View key={it.key} style={styles.transferRow}>
            <RetroText size="sm" color={colors.textSecondary} style={styles.transferLabel}>
              Transfer {it.label} ({formatCredits(it.cost)})
            </RetroText>
            <Switch
              value={!!transfers[it.key]}
              // A transfer can only be switched on if the whole purchase stays affordable.
              disabled={!transfers[it.key] && selectedNet + transferCost + it.cost > spendable}
              onValueChange={(v) => setTransfers({ ...transfers, [it.key]: v })}
              trackColor={{ false: colors.panelLight, true: `${colors.cyan}66` }}
              thumbColor={transfers[it.key] ? colors.cyan : colors.textDim}
              ios_backgroundColor={colors.panelLight}
            />
          </View>
        ))}
      </AlertModal>

      <AlertModal
        visible={notice != null}
        title="Shipyard"
        message={notice ?? ''}
        onClose={() => setNotice(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.md,
  },
  note: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  card: {
    marginBottom: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  shipName: {
    flex: 1,
    flexShrink: 1,
  },
  cardButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  transferLabel: {
    flexShrink: 1,
  },
});
