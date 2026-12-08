// Space Trader for iOS
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import TitleScreen from '../screens/TitleScreen';
import NewGameScreen from '../screens/NewGameScreen';
import MainTabNavigator from './MainTabNavigator';
import EncounterScreen from '../screens/EncounterScreen';
import HighScoresScreen from '../screens/HighScoresScreen';
import EndGameScreen from '../screens/EndGameScreen';
import ShipInfoScreen from '../screens/ShipInfoScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ShipyardScreen from '../screens/ShipyardScreen';
import SellCargoScreen from '../screens/SellCargoScreen';
import PersonnelScreen from '../screens/PersonnelScreen';
import BankScreen from '../screens/BankScreen';
import QuestsScreen from '../screens/QuestsScreen';
import NewspaperScreen from '../screens/NewspaperScreen';
import WarpScreen from '../screens/WarpScreen';
import GalacticChartScreen from '../screens/GalacticChartScreen';
import BuyShipScreen from '../screens/BuyShipScreen';
import EquipmentScreen from '../screens/EquipmentScreen';
import AboutScreen from '../screens/AboutScreen';

export type RootStackParamList = {
  Title: undefined;
  NewGame: undefined;
  Main: undefined;
  Encounter: undefined;
  ShipInfo: { shipType: number };
  HighScores: undefined;
  EndGame: undefined;
  Settings: undefined;
  Shipyard: undefined;
  SellCargo: undefined;
  Personnel: undefined;
  Bank: undefined;
  Quests: undefined;
  Newspaper: undefined;
  Warp: undefined;
  GalacticChart: undefined;
  BuyShip: undefined;
  Equipment: { mode: 'buy' | 'sell' };
  About: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Title"
      screenOptions={{
        headerStyle: { backgroundColor: '#131B2E' },
        headerTintColor: '#E8ECF4',
        contentStyle: { backgroundColor: '#0A0E1A' },
      }}
    >
      <Stack.Screen
        name="Title"
        component={TitleScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="NewGame"
        component={NewGameScreen}
        options={{ title: 'New Game' }}
      />
      <Stack.Screen
        name="Main"
        component={MainTabNavigator}
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="Encounter"
        component={EncounterScreen}
        // An encounter can only be left through its own buttons.
        options={{ title: 'Encounter', headerBackVisible: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="ShipInfo"
        component={ShipInfoScreen}
        options={{ title: 'Ship Info' }}
      />
      <Stack.Screen
        name="HighScores"
        component={HighScoresScreen}
        options={{ title: 'High Scores' }}
      />
      <Stack.Screen
        name="EndGame"
        component={EndGameScreen}
        options={{ title: 'Game Over', headerBackVisible: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
      <Stack.Screen
        name="Shipyard"
        component={ShipyardScreen}
        options={{ title: 'Shipyard' }}
      />
      <Stack.Screen
        name="SellCargo"
        component={SellCargoScreen}
        options={{ title: 'Sell Cargo' }}
      />
      <Stack.Screen
        name="Personnel"
        component={PersonnelScreen}
        options={{ title: 'Personnel' }}
      />
      <Stack.Screen
        name="Bank"
        component={BankScreen}
        options={{ title: 'Bank' }}
      />
      <Stack.Screen
        name="Quests"
        component={QuestsScreen}
        options={{ title: 'Quests' }}
      />
      <Stack.Screen
        name="Newspaper"
        component={NewspaperScreen}
        options={{ title: 'Newspaper' }}
      />
      <Stack.Screen
        name="Warp"
        component={WarpScreen}
        // The screen enables "back" only before the ship has left.
        options={{ title: 'Warp', headerBackVisible: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="GalacticChart"
        component={GalacticChartScreen}
        options={{ title: 'Galactic Chart' }}
      />
      <Stack.Screen
        name="About"
        component={AboutScreen}
        options={{ title: 'About' }}
      />
      <Stack.Screen
        name="BuyShip"
        component={BuyShipScreen}
        options={{ title: 'Buy Ship' }}
      />
      <Stack.Screen
        name="Equipment"
        component={EquipmentScreen}
        options={({ route }) => ({
          title: route.params.mode === 'buy' ? 'Buy Equipment' : 'Sell Equipment',
        })}
      />
    </Stack.Navigator>
  );
}
