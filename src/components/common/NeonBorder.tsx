// =============================================================================
// Space Trader - NeonBorder
// Container with a subtle glowing border
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme';

interface Props {
  children: React.ReactNode;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export default function NeonBorder({
  children,
  color = colors.cyan,
  style,
}: Props) {
  return (
    <View
      style={[
        styles.container,
        {
          borderColor: `${color}66`,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
});
