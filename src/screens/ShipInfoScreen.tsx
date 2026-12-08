// Space Trader for iOS
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).

import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import DataRow from '../components/common/DataRow';
import NeonBorder from '../components/common/NeonBorder';
import { shipTypes, weapons, shields, gadgets } from '../engine/data';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';
import { ShipImage } from '../components/art/Art';

type Props = NativeStackScreenProps<RootStackParamList, 'ShipInfo'>;

export default function ShipInfoScreen({ route }: Props) {
  const { shipType } = route.params;
  const ship = shipTypes[shipType];

  if (!ship) {
    return (
      <ScreenContainer>
        <RetroText size="lg" center>Unknown ship type</RetroText>
      </ScreenContainer>
    );
  }

  const sizeNames = ['Tiny', 'Small', 'Medium', 'Large', 'Huge'];

  return (
    <ScreenContainer scrollable>
      <View style={{ alignItems: 'center' }}>
        <ShipImage type={shipType} size={220} />
      </View>
      <RetroText size="xl" color={colors.cyan} bold center>
        {ship.name}
      </RetroText>

      <View style={styles.spacer} />

      <NeonBorder color={colors.cyan}>
        <RetroText size="sm" color={colors.cyan} bold>SPECIFICATIONS</RetroText>
        <View style={styles.sectionSpacer} />
        <DataRow label="Size" value={sizeNames[ship.size] || 'Unknown'} />
        <DataRow label="Cargo Bays" value={ship.cargoBays.toString()} />
        <DataRow label="Hull Strength" value={ship.hullStrength.toString()} valueColor={colors.green} />
        <DataRow label="Fuel Tanks" value={`${ship.fuelTanks} parsecs`} valueColor={colors.gold} />
        <DataRow label="Crew Quarters" value={ship.crewQuarters.toString()} />
        <DataRow label="Weapon Slots" value={ship.weaponSlots.toString()} valueColor={colors.red} />
        <DataRow label="Shield Slots" value={ship.shieldSlots.toString()} valueColor={colors.cyan} />
        <DataRow label="Gadget Slots" value={ship.gadgetSlots.toString()} valueColor={colors.purple} />
      </NeonBorder>

      <View style={styles.spacer} />

      <NeonBorder color={colors.gold}>
        <RetroText size="sm" color={colors.gold} bold>COSTS</RetroText>
        <View style={styles.sectionSpacer} />
        <DataRow label="Price" value={formatCredits(ship.price)} valueColor={colors.gold} />
        <DataRow label="Fuel Cost" value={`${ship.costOfFuel} cr./parsec`} />
        <DataRow label="Repair Cost" value={`${ship.repairCosts} cr./point`} />
        <DataRow label="Bounty" value={formatCredits(ship.bounty)} valueColor={colors.green} />
      </NeonBorder>

      <View style={styles.spacer} />

      <NeonBorder color={colors.purple}>
        <RetroText size="sm" color={colors.purple} bold>TECH REQUIREMENTS</RetroText>
        <View style={styles.sectionSpacer} />
        <DataRow label="Min Tech Level" value={ship.minTechLevel.toString()} />
      </NeonBorder>

      <View style={styles.spacer} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  spacer: {
    height: spacing.lg,
  },
  sectionSpacer: {
    height: spacing.sm,
  },
});
