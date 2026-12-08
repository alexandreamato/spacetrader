// =============================================================================
// Space Trader - Equipment Screen
// Buy (BuyEquipEvent.c) or sell (SellEquipEvent.c) weapons, shields and
// gadgets at the shipyard.
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';
import AlertModal from '../components/common/AlertModal';

import { useGameStore } from '../store/game-store';
import {
  shipTypes,
  weapons,
  shields,
  gadgets,
  MAXWEAPONTYPE,
  MAXSHIELDTYPE,
  MAXGADGETTYPE,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
} from '../engine/data';
import { GadgetType } from '../engine/types';
import {
  getEquipmentPrice,
  getEquipmentSellPrice,
} from '../engine/systems/shipyard';
import type { EquipmentCategory } from '../engine/systems/shipyard';
import { traderSkill } from '../engine/systems/skills';
import { getFirstEmptySlot, hasGadget } from '../engine/utils/ship-helpers';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Equipment'>;

interface PendingTrade {
  category: EquipmentCategory;
  /** Equipment type (buy) or slot index (sell). */
  index: number;
  name: string;
  price: number;
}

const CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  weapon: 'WEAPONS',
  shield: 'SHIELDS',
  gadget: 'GADGETS',
};

export default function EquipmentScreen({ route }: Props) {
  const mode = route.params.mode;
  const gameState = useGameStore((s) => s.gameState);
  const buyEquipment = useGameStore((s) => s.buyEquipment);
  const sellEquipment = useGameStore((s) => s.sellEquipment);

  const [pending, setPending] = useState<PendingTrade | null>(null);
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
  const st = shipTypes[ship.type];
  const curSystem = gameState.mercenaries[0].curSystem;
  const skill = traderSkill(ship, gameState.mercenaries, gameState.jarekStatus, gameState.difficulty);

  const catalog: Record<EquipmentCategory, { names: string[]; count: number; slots: number; installed: number[]; maxInstalled: number }> = {
    weapon: { names: weapons.map((w) => w.name), count: MAXWEAPONTYPE, slots: st.weaponSlots, installed: ship.weapon, maxInstalled: MAXWEAPON },
    shield: { names: shields.map((s) => s.name), count: MAXSHIELDTYPE, slots: st.shieldSlots, installed: ship.shield, maxInstalled: MAXSHIELD },
    gadget: { names: gadgets.map((g) => g.name), count: MAXGADGETTYPE, slots: st.gadgetSlots, installed: ship.gadget, maxInstalled: MAXGADGET },
  };

  /** Why an item can't be bought right now, or null if it can. */
  const buyBlocker = (category: EquipmentCategory, type: number, price: number): string | null => {
    const c = catalog[category];
    if (gameState.debt > 0) return "You can't buy equipment while you have a debt.";
    if (getFirstEmptySlot(c.slots, c.installed) < 0) {
      return c.slots === 0
        ? `Your ship has no ${category} slots.`
        : `All your ${category} slots are full.`;
    }
    if (category === 'gadget' && type !== GadgetType.EXTRA_CARGO_BAYS && hasGadget(ship, type)) {
      return 'You already have one of these.';
    }
    if (price > useGameStore.getState().getSpendable()) return "You don't have enough money.";
    return null;
  };

  const confirmTrade = () => {
    if (!pending) return;
    const p = pending;
    setPending(null);
    if (mode === 'buy') {
      const ok = buyEquipment(p.category, p.index);
      if (!ok) setNotice(`You can't buy the ${p.name}.`);
    } else {
      const ok = sellEquipment(p.category, p.index);
      if (!ok) {
        setNotice(
          p.category === 'gadget'
            ? `You can't sell the ${p.name}: the cargo bays it adds are in use.`
            : `You can't sell the ${p.name}.`,
        );
      }
    }
  };

  const sections = (['weapon', 'shield', 'gadget'] as EquipmentCategory[]).map((category) => {
    const c = catalog[category];
    const rows: React.ReactNode[] = [];

    if (mode === 'buy') {
      for (let type = 0; type < c.count; type++) {
        const price = getEquipmentPrice(category, type, curSystem, gameState.solarSystems, skill);
        if (price <= 0) continue;
        const blocker = buyBlocker(category, type, price);
        rows.push(
          <View key={`${category}-${type}`} style={styles.itemRow}>
            <View style={styles.itemInfo}>
              <RetroText size="sm" color={colors.textPrimary}>{c.names[type]}</RetroText>
              <RetroText size="xs" color={colors.gold}>{formatCredits(price)}</RetroText>
            </View>
            <RetroButton
              title="Buy"
              onPress={() => {
                if (blocker) {
                  setNotice(blocker);
                  return;
                }
                setPending({ category, index: type, name: c.names[type], price });
              }}
              color={blocker ? colors.textDim : colors.green}
              small
            />
          </View>,
        );
      }
    } else {
      for (let slot = 0; slot < c.maxInstalled; slot++) {
        const type = c.installed[slot];
        if (type == null || type < 0) continue;
        const price = getEquipmentSellPrice(category, type);
        rows.push(
          <View key={`${category}-${slot}`} style={styles.itemRow}>
            <View style={styles.itemInfo}>
              <RetroText size="sm" color={colors.textPrimary}>{c.names[type]}</RetroText>
              <RetroText size="xs" color={colors.green}>{formatCredits(price)}</RetroText>
            </View>
            <RetroButton
              title="Sell"
              onPress={() => setPending({ category, index: slot, name: c.names[type], price })}
              color={colors.orange}
              small
            />
          </View>,
        );
      }
    }

    const used = c.installed.slice(0, c.maxInstalled).filter((t) => t >= 0).length;
    return (
      <NeonBorder key={category} color={colors.panelBorder} style={styles.section}>
        <View style={styles.sectionHeader}>
          <RetroText size="xs" color={colors.cyan} bold>{CATEGORY_LABELS[category]}</RetroText>
          <RetroText size="xs" color={colors.textDim}>
            Slots {used}/{c.slots}
          </RetroText>
        </View>
        {rows.length > 0 ? rows : (
          <RetroText size="sm" color={colors.textDim}>
            {mode === 'buy' ? 'None for sale here.' : 'Nothing installed.'}
          </RetroText>
        )}
      </NeonBorder>
    );
  });

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        <DataRow label="Credits" value={formatCredits(gameState.credits)} valueColor={colors.gold} />
        {sections}
      </View>

      <AlertModal
        visible={pending != null}
        title={mode === 'buy' ? 'Buy Equipment' : 'Sell Equipment'}
        message={
          pending
            ? mode === 'buy'
              ? `Buy a ${pending.name} for ${formatCredits(pending.price)}?`
              : `Sell your ${pending.name} for ${formatCredits(pending.price)}?`
            : ''
        }
        onClose={() => setPending(null)}
        buttons={[
          { text: 'Cancel', onPress: () => setPending(null), color: colors.textSecondary },
          {
            text: mode === 'buy' ? 'Buy' : 'Sell',
            onPress: confirmTrade,
            color: mode === 'buy' ? colors.green : colors.orange,
          },
        ]}
      />

      <AlertModal
        visible={notice != null}
        title="Equipment"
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
  section: {
    marginTop: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  itemInfo: {
    flexShrink: 1,
  },
});
