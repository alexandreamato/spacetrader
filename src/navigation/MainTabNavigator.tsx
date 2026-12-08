// Space Trader for iOS
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polyline } from 'react-native-svg';
import TribbleOverlay from '../components/effects/TribbleOverlay';
import { useGameStore } from '../store/game-store';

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

type IconName = 'system' | 'trade' | 'chart' | 'ship' | 'status';

interface TabIconProps {
  name: IconName;
  color: string;
  size: number;
}

/** Simple neon-style SVG glyphs for the tab bar. */
function TabIcon({ name, color, size }: TabIconProps) {
  switch (name) {
    case 'system':
      // Planet with orbit ring
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={5} fill="none" stroke={color} strokeWidth={1.5} />
          <Ellipse
            cx={12}
            cy={12}
            rx={10}
            ry={3.5}
            fill="none"
            stroke={color}
            strokeWidth={1}
            opacity={0.7}
          />
        </Svg>
      );
    case 'trade':
      // Exchange arrows
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Polyline
            points="4,8 18,8 14,4"
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Polyline
            points="20,16 6,16 10,20"
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'chart':
      // Constellation
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Line x1={5} y1={17} x2={11} y2={7} stroke={color} strokeWidth={1} opacity={0.7} />
          <Line x1={11} y1={7} x2={18} y2={11} stroke={color} strokeWidth={1} opacity={0.7} />
          <Line x1={18} y1={11} x2={14} y2={19} stroke={color} strokeWidth={1} opacity={0.7} />
          <Circle cx={5} cy={17} r={2} fill={color} />
          <Circle cx={11} cy={7} r={2} fill={color} />
          <Circle cx={18} cy={11} r={2} fill={color} />
          <Circle cx={14} cy={19} r={2} fill={color} />
        </Svg>
      );
    case 'ship':
      // Rocket
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            d="M12 3 L16 12 L16 18 L8 18 L8 12 Z"
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <Circle cx={12} cy={10} r={1.5} fill={color} />
          <Path d="M8 15 L5 19 M16 15 L19 19" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      );
    case 'status':
      // Commander badge
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={8} r={4} fill="none" stroke={color} strokeWidth={1.5} />
          <Path
            d="M4 20 C4 14.5 20 14.5 20 20"
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </Svg>
      );
  }
}

export default function MainTabNavigator() {
  // Tribbles on board crawl over the screen, as in the original.
  const tribbles = useGameStore((s) => s.gameState?.ship.tribbles ?? 0);
  return (
    <View style={{ flex: 1 }}>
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
            <TabIcon name="system" color={color} size={size} />
          ),
          title: 'System',
        }}
      />
      <Tab.Screen
        name="Trade"
        component={BuyCargoScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="trade" color={color} size={size} />
          ),
          title: 'Trade',
        }}
      />
      <Tab.Screen
        name="Chart"
        component={ShortRangeChartScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="chart" color={color} size={size} />
          ),
          title: 'Chart',
        }}
      />
      <Tab.Screen
        name="Ship"
        component={CurrentShipScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="ship" color={color} size={size} />
          ),
          title: 'Ship',
        }}
      />
      <Tab.Screen
        name="Status"
        component={CommanderStatusScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <TabIcon name="status" color={color} size={size} />
          ),
          title: 'Status',
        }}
      />
    </Tab.Navigator>
    <TribbleOverlay tribbleCount={tribbles} />
    </View>
  );
}
