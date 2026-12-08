// =============================================================================
// Space Trader - RetroText
// Styled text with monospace font
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { colors, typography } from '../../theme';

type TextSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'title';

interface Props {
  children: React.ReactNode;
  size?: TextSize;
  color?: string;
  bold?: boolean;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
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

/** Cap Dynamic Type scaling so layouts don't break (Apple accessibility). */
const MAX_FONT_SCALE = 1.3;

export default function RetroText({
  children,
  size = 'md',
  color = colors.textPrimary,
  bold = false,
  center = false,
  style,
  numberOfLines,
}: Props) {
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, MAX_FONT_SCALE);

  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        styles.base,
        {
          fontSize: Math.round(SIZE_MAP[size] * scale),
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
