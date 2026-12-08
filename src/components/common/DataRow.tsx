// =============================================================================
// Space Trader - DataRow
// Key-value display row for data readouts
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme';
import RetroText from './RetroText';

interface Props {
  label: string;
  value: string | number;
  valueColor?: string;
  onPress?: () => void;
}

export default function DataRow({
  label,
  value,
  valueColor = colors.textPrimary,
  onPress,
}: Props) {
  const content = (
    <View style={styles.row}>
      <RetroText size="sm" color={colors.textSecondary} style={styles.label}>
        {label}
      </RetroText>
      <RetroText size="sm" color={valueColor} bold style={styles.value}>
        {String(value)}
      </RetroText>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2A45',
  },
  // Long labels/values wrap instead of overlapping on narrow (375pt) screens.
  label: {
    flexShrink: 1,
    marginRight: 12,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
});
