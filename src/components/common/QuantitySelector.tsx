// =============================================================================
// Space Trader - QuantitySelector
// A +/- quantity input for trade and inventory
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import RetroButton from './RetroButton';
import RetroText from './RetroText';

interface Props {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  label?: string;
}

export default function QuantitySelector({
  value,
  min = 0,
  max,
  onChange,
  label,
}: Props) {
  const atMin = value <= min;
  const atMax = value >= max;

  const decrement = () => {
    if (!atMin) {
      onChange(value - 1);
    }
  };

  const increment = () => {
    if (!atMax) {
      onChange(value + 1);
    }
  };

  return (
    <View style={styles.container}>
      {label != null && (
        <RetroText
          size="sm"
          color={colors.textSecondary}
          style={styles.label}
        >
          {label}
        </RetroText>
      )}
      <View style={styles.controls}>
        <RetroButton
          title="-"
          onPress={decrement}
          small
          disabled={atMin}
          color={colors.cyan}
        />
        <View style={styles.valueContainer}>
          <RetroText size="lg" color={colors.textPrimary} bold center>
            {value}
          </RetroText>
        </View>
        <RetroButton
          title="+"
          onPress={increment}
          small
          disabled={atMax}
          color={colors.cyan}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  label: {
    marginBottom: 6,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  valueContainer: {
    minWidth: 48,
    marginHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
