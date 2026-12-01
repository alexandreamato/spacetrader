// =============================================================================
// Space Trader - ScreenContainer
// Full-screen container with deep space background
// =============================================================================

import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../theme';

interface Props {
  children: React.ReactNode;
  scrollable?: boolean;
  padded?: boolean;
}

export default function ScreenContainer({
  children,
  scrollable = false,
  padded = true,
}: Props) {
  const content = (
    <View style={[styles.inner, padded && styles.padded]}>{children}</View>
  );

  if (scrollable) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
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
