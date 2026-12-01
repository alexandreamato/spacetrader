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

export type RootStackParamList = {
  Title: undefined;
  NewGame: undefined;
  Main: undefined;
  Encounter: undefined;
  ShipInfo: { shipType: number };
  HighScores: undefined;
  EndGame: { status: number };
  Settings: undefined;
  Shipyard: undefined;
  SellCargo: undefined;
  Personnel: undefined;
  Bank: undefined;
  Quests: undefined;
  Newspaper: undefined;
  Warp: undefined;
  GalacticChart: undefined;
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
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Encounter"
        component={EncounterScreen}
        options={{ title: 'Encounter', headerBackVisible: false }}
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
        options={{ title: 'Game Over', headerBackVisible: false }}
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
        options={{ title: 'Warp', headerBackVisible: false }}
      />
      <Stack.Screen
        name="GalacticChart"
        component={GalacticChartScreen}
        options={{ title: 'Galactic Chart' }}
      />
    </Stack.Navigator>
  );
}
