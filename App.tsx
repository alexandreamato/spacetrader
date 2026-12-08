// Space Trader for iOS
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).

import React from 'react';
import { Platform, View } from 'react-native';
import { NavigationContainer, Theme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const navTheme: Theme = {
  dark: true,
  colors: {
    primary: '#00F0FF',
    background: '#0A0E1A',
    card: '#131B2E',
    text: '#E8ECF4',
    border: '#1E2A45',
    notification: '#FF6B35',
  },
  fonts: {
    regular: {
      fontFamily: MONO_FONT,
      fontWeight: 'normal',
    },
    medium: {
      fontFamily: MONO_FONT,
      fontWeight: '500',
    },
    bold: {
      fontFamily: MONO_FONT,
      fontWeight: 'bold',
    },
    heavy: {
      fontFamily: MONO_FONT,
      fontWeight: '900',
    },
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: navTheme.colors.background }}>
        <NavigationContainer theme={navTheme}>
          <StatusBar style="light" />
          <AppNavigator />
        </NavigationContainer>
      </View>
    </SafeAreaProvider>
  );
}
