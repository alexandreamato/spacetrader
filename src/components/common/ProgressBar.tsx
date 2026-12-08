// =============================================================================
// Space Trader - ProgressBar
// Horizontal progress bar with retro styling
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import RetroText from './RetroText';

interface Props {
  value: number;
  max: number;
  color?: string;
  height?: number;
  showLabel?: boolean;
  label?: string;
}

export default function ProgressBar({
  value,
  max,
  color = colors.green,
  height = 8,
  showLabel = false,
  label,
}: Props) {
  const clampedValue = Math.max(0, Math.min(value, max));
  const percentage = max > 0 ? (clampedValue / max) * 100 : 0;

  return (
    <View style={styles.container}>
      {showLabel && (
        <View style={styles.labelRow}>
          {label != null && (
            <RetroText size="xs" color={colors.textSecondary}>
              {label}
            </RetroText>
          )}
          <RetroText size="xs" color={colors.textSecondary}>
            {clampedValue}/{max}
          </RetroText>
        </View>
      )}
      <View style={[styles.track, { height }]}>
        <View
          style={[
            styles.fill,
            {
              backgroundColor: color,
              width: `${percentage}%`,
              height,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  track: {
    backgroundColor: '#1E2A45',
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    borderRadius: 4,
  },
});
