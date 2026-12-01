import React from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import SystemInfoScreen from '../screens/SystemInfoScreen';
import BuyCargoScreen from '../screens/BuyCargoScreen';
import ShortRangeChartScreen from '../screens/ShortRangeChartScreen';
import CurrentShipScreen from '../screens/CurrentShipScreen';
import CommanderStatusScreen from '../screens/CommanderStatusScreen';

export type MainTabParamList = {
  System: undefined;
  Trade: undefined;
  Chart: undefined;
  Ship: undefined;
  Status: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#131B2E' },
        headerTintColor: '#E8ECF4',
        tabBarStyle: { backgroundColor: '#131B2E', borderTopColor: '#1E2A45' },
        tabBarActiveTintColor: '#00F0FF',
        tabBarInactiveTintColor: '#6B7A99',
      }}
    >
      <Tab.Screen
        name="System"
        component={SystemInfoScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>SYS</Text>
          ),
          title: 'System',
        }}
      />
      <Tab.Screen
        name="Trade"
        component={BuyCargoScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>TRD</Text>
          ),
          title: 'Trade',
        }}
      />
      <Tab.Screen
        name="Chart"
        component={ShortRangeChartScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>MAP</Text>
          ),
          title: 'Chart',
        }}
      />
      <Tab.Screen
        name="Ship"
        component={CurrentShipScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>SHIP</Text>
          ),
          title: 'Ship',
        }}
      />
      <Tab.Screen
        name="Status"
        component={CommanderStatusScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>CMD</Text>
          ),
          title: 'Status',
        }}
      />
    </Tab.Navigator>
  );
}
