// =============================================================================
// Space Trader - ScreenContainer
// Full-screen container with deep space background
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme';

interface Props {
  children: React.ReactNode;
  scrollable?: boolean;
  padded?: boolean;
}

/** Max content width on large screens (iPad) for readability. */
const MAX_CONTENT_WIDTH = 720;

export default function ScreenContainer({
  children,
  scrollable = false,
  padded = true,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width > MAX_CONTENT_WIDTH;

  const content = (
    <View style={[styles.inner, padded && styles.padded, wide && styles.wideInner]}>
      {children}
    </View>
  );

  if (scrollable) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Fixed (non-scrolling) layouts often pin a bar to the bottom: keep it
  // clear of the home indicator. The native SafeAreaView only pads the part
  // that actually overlaps the unsafe area, so tab screens (which end above
  // the tab bar) get no extra padding.
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.deepSpace,
  },
  inner: {
    flex: 1,
  },
  wideInner: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  padded: {
    paddingHorizontal: 16,
  },
  scrollView: {
    flex: 1,
    backgroundColor: colors.deepSpace,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
