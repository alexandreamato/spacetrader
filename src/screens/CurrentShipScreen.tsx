// =============================================================================
// Space Trader - Current Ship Screen (Ship Tab)
// Displays current ship details, equipment, and crew
// =============================================================================

import React from 'react';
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

import { useGameStore } from '../store/game-store';
import {
  shipTypes,
  weapons,
  shields,
  gadgets,
  mercenaryNames,
  MAXWEAPON,
  MAXSHIELD,
  MAXGADGET,
} from '../engine/data';
import {
  getFuelTanks,
  getFuel,
  getHullStrength,
  totalCargoBays,
  filledCargoBays,
  totalShields,
  totalShieldStrength,
} from '../engine/utils/ship-helpers';
import { colors, spacing } from '../theme';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export default function CurrentShipScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gameState = useGameStore((s) => s.gameState);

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
  const totalBays = totalCargoBays(
    ship,
    gameState.japoriDiseaseStatus,
    gameState.reactorStatus,
  );
  const usedBays = filledCargoBays(ship);

  // Collect installed weapons
  const installedWeapons: string[] = [];
  for (let i = 0; i < MAXWEAPON; i++) {
    if (ship.weapon[i] >= 0 && ship.weapon[i] < weapons.length) {
      installedWeapons.push(weapons[ship.weapon[i]].name);
    }
  }

  // Collect installed shields with strength
  const installedShields: { name: string; strength: number; maxStrength: number }[] = [];
  for (let i = 0; i < MAXSHIELD; i++) {
    if (ship.shield[i] >= 0 && ship.shield[i] < shields.length) {
      installedShields.push({
        name: shields[ship.shield[i]].name,
        strength: ship.shieldStrength[i],
        maxStrength: shields[ship.shield[i]].power,
      });
    }
  }

  // Collect installed gadgets
  const installedGadgets: string[] = [];
  for (let i = 0; i < MAXGADGET; i++) {
    if (ship.gadget[i] >= 0 && ship.gadget[i] < gadgets.length) {
      installedGadgets.push(gadgets[ship.gadget[i]].name);
    }
  }

  // Collect crew members
  const crewMembers: { name: string; pilot: number; fighter: number; trader: number; engineer: number }[] = [];
  for (let i = 0; i < ship.crew.length; i++) {
    const crewIndex = ship.crew[i];
    if (crewIndex >= 0 && crewIndex < gameState.mercenaries.length) {
      const merc = gameState.mercenaries[crewIndex];
      const name =
        crewIndex === 0
          ? gameState.commanderName
          : crewIndex < mercenaryNames.length
          ? mercenaryNames[crewIndex]
          : `Crew ${crewIndex}`;
      crewMembers.push({
        name,
        pilot: merc.pilot,
        fighter: merc.fighter,
        trader: merc.trader,
        engineer: merc.engineer,
      });
    }
  }

  // Hull color based on damage
  const hullPercent = maxHull > 0 ? curHull / maxHull : 0;
  const hullColor =
    hullPercent > 0.6
      ? colors.hull
      : hullPercent > 0.3
      ? colors.warning
      : colors.danger;

  return (
    <ScreenContainer scrollable>
      {/* Ship Type Header */}
      <View style={styles.shipHeader}>
        <View style={styles.shipIconPlaceholder}>
          <RetroText size="title" color={colors.cyan} bold center>
            {st.name.charAt(0)}
          </RetroText>
        </View>
        <RetroText size="xl" color={colors.cyan} bold center>
          {st.name}
        </RetroText>
        <RetroText size="sm" color={colors.textSecondary} center>
          {st.weaponSlots}W / {st.shieldSlots}S / {st.gadgetSlots}G / {st.crewQuarters}C
        </RetroText>
      </View>

      {/* Hull Strength */}
      <NeonBorder color={hullColor} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          HULL STRENGTH
        </RetroText>
        <View style={styles.barSpacer} />
        <ProgressBar
          value={curHull}
          max={maxHull}
          color={hullColor}
          height={10}
          showLabel
          label="Hull"
        />
      </NeonBorder>

      {/* Shields */}
      {installedShields.length > 0 && (
        <NeonBorder color={colors.shield} style={styles.section}>
          <RetroText size="sm" color={colors.textSecondary} bold>
            SHIELDS
          </RetroText>
          {installedShields.map((shd, idx) => (
            <View key={`shield-${idx}`} style={styles.shieldRow}>
              <View style={styles.barSpacer} />
              <ProgressBar
                value={shd.strength}
                max={shd.maxStrength}
                color={colors.shield}
                height={8}
                showLabel
                label={shd.name}
              />
            </View>
          ))}
        </NeonBorder>
      )}

      {/* Fuel */}
      <NeonBorder color={colors.fuel} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          FUEL
        </RetroText>
        <View style={styles.barSpacer} />
        <ProgressBar
          value={curFuel}
          max={maxFuel}
          color={colors.fuel}
          height={8}
          showLabel
          label="Fuel (parsecs)"
        />
      </NeonBorder>

      {/* Cargo */}
      <NeonBorder color={colors.cyan} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          CARGO
        </RetroText>
        <View style={styles.barSpacer} />
        <DataRow
          label="Cargo Bays"
          value={`${usedBays} / ${totalBays}`}
          valueColor={usedBays >= totalBays ? colors.red : colors.cyan}
        />
        {ship.tribbles > 0 && (
          <DataRow
            label="Tribbles"
            value={ship.tribbles.toLocaleString()}
            valueColor={colors.orange}
          />
        )}
      </NeonBorder>

      {/* Weapons */}
      <NeonBorder color={colors.red} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          WEAPONS ({installedWeapons.length}/{st.weaponSlots})
        </RetroText>
        <View style={styles.barSpacer} />
        {installedWeapons.length > 0 ? (
          installedWeapons.map((name, idx) => (
            <DataRow
              key={`wpn-${idx}`}
              label={`Slot ${idx + 1}`}
              value={name}
              valueColor={colors.red}
            />
          ))
        ) : (
          <RetroText size="sm" color={colors.textDim}>
            {st.weaponSlots > 0 ? 'No weapons installed' : 'No weapon slots'}
          </RetroText>
        )}
      </NeonBorder>

      {/* Shields List */}
      <NeonBorder color={colors.shield} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          SHIELDS ({installedShields.length}/{st.shieldSlots})
        </RetroText>
        <View style={styles.barSpacer} />
        {installedShields.length > 0 ? (
          installedShields.map((shd, idx) => (
            <DataRow
              key={`shd-${idx}`}
              label={`Slot ${idx + 1}`}
              value={shd.name}
              valueColor={colors.shield}
            />
          ))
        ) : (
          <RetroText size="sm" color={colors.textDim}>
            {st.shieldSlots > 0 ? 'No shields installed' : 'No shield slots'}
          </RetroText>
        )}
      </NeonBorder>

      {/* Gadgets */}
      <NeonBorder color={colors.purple} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          GADGETS ({installedGadgets.length}/{st.gadgetSlots})
        </RetroText>
        <View style={styles.barSpacer} />
        {installedGadgets.length > 0 ? (
          installedGadgets.map((name, idx) => (
            <DataRow
              key={`gdt-${idx}`}
              label={`Slot ${idx + 1}`}
              value={name}
              valueColor={colors.purple}
            />
          ))
        ) : (
          <RetroText size="sm" color={colors.textDim}>
            {st.gadgetSlots > 0 ? 'No gadgets installed' : 'No gadget slots'}
          </RetroText>
        )}
      </NeonBorder>

      {/* Crew */}
      <NeonBorder color={colors.green} style={styles.section}>
        <RetroText size="sm" color={colors.textSecondary} bold>
          CREW ({crewMembers.length}/{st.crewQuarters})
        </RetroText>
        <View style={styles.barSpacer} />
        {crewMembers.map((crew, idx) => (
          <View key={`crew-${idx}`} style={styles.crewCard}>
            <RetroText size="sm" color={colors.textPrimary} bold>
              {crew.name}
              {idx === 0 ? ' (Commander)' : ''}
            </RetroText>
            <View style={styles.skillRow}>
              <View style={styles.skillItem}>
                <RetroText size="xs" color={colors.textDim}>
                  PIL
                </RetroText>
                <RetroText size="xs" color={colors.cyan} bold>
                  {crew.pilot}
                </RetroText>
              </View>
              <View style={styles.skillItem}>
                <RetroText size="xs" color={colors.textDim}>
                  FGT
                </RetroText>
                <RetroText size="xs" color={colors.red} bold>
                  {crew.fighter}
                </RetroText>
              </View>
              <View style={styles.skillItem}>
                <RetroText size="xs" color={colors.textDim}>
                  TRD
                </RetroText>
                <RetroText size="xs" color={colors.gold} bold>
                  {crew.trader}
                </RetroText>
              </View>
              <View style={styles.skillItem}>
                <RetroText size="xs" color={colors.textDim}>
                  ENG
                </RetroText>
                <RetroText size="xs" color={colors.green} bold>
                  {crew.engineer}
                </RetroText>
              </View>
            </View>
          </View>
        ))}
      </NeonBorder>

      {/* Navigation Buttons */}
      <View style={styles.navButtons}>
        <View style={styles.navButton}>
          <RetroButton
            title="Shipyard"
            onPress={() => navigation.navigate('Shipyard')}
            color={colors.cyan}
            fullWidth
          />
        </View>
        <View style={styles.navButton}>
          <RetroButton
            title="Personnel"
            onPress={() => navigation.navigate('Personnel')}
            color={colors.green}
            fullWidth
          />
        </View>
      </View>

      <View style={styles.bottomPadding} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  shipHeader: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  shipIconPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.panelLight,
    borderWidth: 1,
    borderColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  section: {
    marginBottom: spacing.md,
  },
  barSpacer: {
    height: spacing.xs,
  },
  shieldRow: {
    marginTop: spacing.xs,
  },
  crewCard: {
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.panelBorder,
  },
  skillRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
    gap: spacing.md,
  },
  skillItem: {
    alignItems: 'center',
    minWidth: 36,
  },
  navButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  navButton: {
    flex: 1,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
