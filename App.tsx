import React from 'react';
import { View } from 'react-native';
import { NavigationContainer, Theme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import AppNavigator from './src/navigation/AppNavigator';
import { useAutoSave } from './src/hooks/useAutoSave';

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
      fontFamily: 'monospace',
      fontWeight: 'normal',
    },
    medium: {
      fontFamily: 'monospace',
      fontWeight: '500',
    },
    bold: {
      fontFamily: 'monospace',
      fontWeight: 'bold',
    },
    heavy: {
      fontFamily: 'monospace',
      fontWeight: '900',
    },
  },
};

export default function App() {
  useAutoSave();

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer theme={navTheme}>
        <StatusBar style="light" />
        <AppNavigator />
      </NavigationContainer>
    </View>
  );
}
