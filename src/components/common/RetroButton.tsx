// =============================================================================
// Space Trader - RetroButton
// Styled button with neon accents
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../../theme';

interface Props {
  title: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  small?: boolean;
  fullWidth?: boolean;
}

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export default function RetroButton({
  title,
  onPress,
  color = colors.cyan,
  disabled = false,
  small = false,
  fullWidth = false,
}: Props) {
  const buttonStyle: ViewStyle = {
    backgroundColor: `${color}26`,
    borderColor: color,
    paddingVertical: small ? 6 : 12,
    paddingHorizontal: small ? 12 : 24,
    // Minimum touch target sizes per Apple HIG (44pt for primary actions)
    minHeight: small ? 32 : 44,
    opacity: disabled ? 0.4 : 1,
    alignSelf: fullWidth ? 'stretch' : 'center',
  };

  return (
    <TouchableOpacity
      style={[styles.button, buttonStyle]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={disabled}
    >
      <Text style={[styles.text, { color }]}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
