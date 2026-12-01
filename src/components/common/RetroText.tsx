// =============================================================================
// Space Trader - RetroText
// Styled text with monospace font
// =============================================================================

import React from 'react';
import { Platform, StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { colors, typography } from '../../theme';

type TextSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'title';

interface Props {
  children: React.ReactNode;
  size?: TextSize;
  color?: string;
  bold?: boolean;
  center?: boolean;
  style?: StyleProp<TextStyle>;
}

const SIZE_MAP: Record<TextSize, number> = {
  xs: typography.sizes.xs,
  sm: typography.sizes.sm,
  md: typography.sizes.md,
  lg: typography.sizes.lg,
  xl: typography.sizes.xl,
  title: typography.sizes.xxl,
};

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export default function RetroText({
  children,
  size = 'md',
  color = colors.textPrimary,
  bold = false,
  center = false,
  style,
}: Props) {
  return (
    <Text
      style={[
        styles.base,
        {
          fontSize: SIZE_MAP[size],
          color,
          fontWeight: bold ? '700' : '400',
          textAlign: center ? 'center' : 'left',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: MONO_FONT,
  },
});
