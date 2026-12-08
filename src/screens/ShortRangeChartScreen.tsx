// =============================================================================
// Space Trader - Short Range Chart Screen
// Shows nearby star systems using react-native-svg
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Line, Text as SvgText, G } from 'react-native-svg';

import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import {
  solarSystemNames,
  techLevelNames,
  politics,
  MAXSOLARSYSTEM,
  MAXWORMHOLE,
} from '../engine/data';
import { realDistance } from '../engine/utils';
import { getFuel } from '../engine/utils/ship-helpers';
import { wormholeExists } from '../engine/systems/travel';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const CHART_PADDING = 20;
const DISPLAY_RANGE = 25; // parsecs around current system to display

export default function ShortRangeChartScreen() {
  const navigation = useNavigation<NavProp>();
  const gameState = useGameStore((s) => s.gameState);
  const setWarpTarget = useGameStore((s) => s.setWarpTarget);

  // Recompute the chart size when the window changes (iPad multitasking).
  const { width } = useWindowDimensions();
  const CHART_SIZE = Math.min(width, 720) - 32;

  const [selectedSystem, setSelectedSystem] = useState<number | null>(null);

  const curSystemIdx = gameState ? gameState.mercenaries[0].curSystem : 0;
  const ship = gameState?.ship;
  const fuel = ship ? getFuel(ship) : 0;
  const warpTarget = gameState?.warpSystem ?? -1;

  // After a trip the old selection is relative to the previous system.
  useEffect(() => {
    setSelectedSystem(null);
  }, [curSystemIdx]);

  // Compute nearby systems
  const nearbySystems = useMemo(() => {
    if (!gameState) return [];
    const curSys = gameState.solarSystems[curSystemIdx];
    const result: Array<{
      index: number;
      x: number;
      y: number;
      distance: number;
      name: string;
      inRange: boolean;
      visited: boolean;
      isWormhole: boolean;
    }> = [];

    for (let i = 0; i < MAXSOLARSYSTEM; i++) {
      if (i === curSystemIdx) continue;
      const sys = gameState.solarSystems[i];
      const dist = realDistance(curSys.x, curSys.y, sys.x, sys.y);
      if (dist <= DISPLAY_RANGE) {
        const hasWormhole = wormholeExists(curSystemIdx, i, gameState.wormholes);
        result.push({
          index: i,
          x: sys.x - curSys.x,
          y: sys.y - curSys.y,
          distance: dist,
          name: solarSystemNames[sys.nameIndex],
          inRange: dist <= fuel || hasWormhole,
          visited: sys.visited,
          isWormhole: hasWormhole,
        });
      }
    }
    return result;
  }, [gameState, curSystemIdx, fuel]);

  // Compute wormhole lines
  const wormholeLines = useMemo(() => {
    if (!gameState) return [];
    const curSys = gameState.solarSystems[curSystemIdx];
    const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

    for (let i = 0; i < MAXWORMHOLE; i++) {
      const fromIdx = gameState.wormholes[i];
      const toIdx = gameState.wormholes[(i + 1) % MAXWORMHOLE];
      const fromSys = gameState.solarSystems[fromIdx];
      const toSys = gameState.solarSystems[toIdx];

      const fromDist = realDistance(curSys.x, curSys.y, fromSys.x, fromSys.y);
      const toDist = realDistance(curSys.x, curSys.y, toSys.x, toSys.y);

      if (fromDist <= DISPLAY_RANGE || toDist <= DISPLAY_RANGE) {
        lines.push({
          x1: fromSys.x - curSys.x,
          y1: fromSys.y - curSys.y,
          x2: toSys.x - curSys.x,
          y2: toSys.y - curSys.y,
        });
      }
    }
    return lines;
  }, [gameState, curSystemIdx]);

  // Scale factor: map DISPLAY_RANGE parsecs to half the chart
  const scale = (CHART_SIZE - CHART_PADDING * 2) / (DISPLAY_RANGE * 2);
  const centerX = CHART_SIZE / 2;
  const centerY = CHART_SIZE / 2;

  const toScreenX = (relX: number) => centerX + relX * scale;
  const toScreenY = (relY: number) => centerY + relY * scale;

  const handleSystemTap = (systemIndex: number) => {
    setSelectedSystem(systemIndex);
    setWarpTarget(systemIndex);
  };

  const handleWarp = () => {
    if (selectedSystem != null) {
      navigation.navigate('Warp');
    }
  };

  const selectedSysData = selectedSystem != null && gameState
    ? gameState.solarSystems[selectedSystem]
    : null;
  const selectedDistance = selectedSystem != null && gameState
    ? realDistance(
        gameState.solarSystems[curSystemIdx].x,
        gameState.solarSystems[curSystemIdx].y,
        gameState.solarSystems[selectedSystem].x,
        gameState.solarSystems[selectedSystem].y,
      )
    : 0;
  const selectedInRange = selectedSystem != null && gameState
    ? (selectedDistance <= fuel ||
       wormholeExists(curSystemIdx, selectedSystem, gameState.wormholes))
    : false;

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText center color={colors.textSecondary}>No active game</RetroText>
      </ScreenContainer>
    );
  }

  const curSysName = solarSystemNames[gameState.solarSystems[curSystemIdx].nameIndex];

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        <RetroText size="sm" color={colors.textSecondary} center>
          Short Range Chart - {curSysName}
        </RetroText>

        <View style={styles.chartContainer}>
          <Svg width={CHART_SIZE} height={CHART_SIZE}>
            {/* Fuel range circle */}
            <Circle
              cx={centerX}
              cy={centerY}
              r={fuel * scale}
              stroke={colors.cyan}
              strokeWidth={1}
              strokeDasharray="4,4"
              fill="none"
              opacity={0.4}
            />

            {/* Wormhole connection lines */}
            {wormholeLines.map((line, i) => (
              <Line
                key={`wh-${i}`}
                x1={toScreenX(line.x1)}
                y1={toScreenY(line.y1)}
                x2={toScreenX(line.x2)}
                y2={toScreenY(line.y2)}
                stroke={colors.purple}
                strokeWidth={1.5}
                strokeDasharray="6,3"
                opacity={0.7}
              />
            ))}

            {/* System dots */}
            {nearbySystems.map((sys) => {
              const sx = toScreenX(sys.x);
              const sy = toScreenY(sys.y);
              const isSelected = sys.index === selectedSystem;
              const isWarpTarget = sys.index === warpTarget && !isSelected;

              let dotColor = colors.textDim; // gray: unvisited and out of range
              if (sys.inRange) {
                dotColor = colors.green;
              } else if (sys.visited) {
                dotColor = colors.gold;
              }
              if (isWarpTarget) dotColor = colors.orange;
              if (isSelected) dotColor = colors.orange;

              const dotRadius = isSelected ? 6 : 4;

              return (
                <G key={sys.index} onPress={() => handleSystemTap(sys.index)}>
                  <Circle
                    cx={sx}
                    cy={sy}
                    r={dotRadius + 8}
                    fill="transparent"
                  />
                  <Circle
                    cx={sx}
                    cy={sy}
                    r={dotRadius}
                    fill={dotColor}
                    opacity={isSelected ? 1 : 0.9}
                  />
                  {isSelected && (
                    <Circle
                      cx={sx}
                      cy={sy}
                      r={dotRadius + 3}
                      stroke={colors.orange}
                      strokeWidth={1}
                      fill="none"
                      opacity={0.6}
                    />
                  )}
                  <SvgText
                    x={sx + 8}
                    y={sy + 3}
                    fill={isSelected ? colors.orange : colors.textSecondary}
                    fontSize={9}
                    fontFamily={Platform.OS === 'ios' ? 'Menlo' : 'monospace'}
                  >
                    {sys.name}
                  </SvgText>
                </G>
              );
            })}

            {/* Current system (center) */}
            <Circle
              cx={centerX}
              cy={centerY}
              r={5}
              fill={colors.cyan}
            />
            <Circle
              cx={centerX}
              cy={centerY}
              r={8}
              stroke={colors.cyan}
              strokeWidth={1}
              fill="none"
              opacity={0.5}
            />
            <SvgText
              x={centerX + 10}
              y={centerY + 3}
              fill={colors.cyan}
              fontSize={9}
              fontFamily={Platform.OS === 'ios' ? 'Menlo' : 'monospace'}
              fontWeight="bold"
            >
              {curSysName}
            </SvgText>
          </Svg>
        </View>

        {/* Fuel indicator */}
        <RetroText size="xs" color={colors.textDim} center style={styles.fuelLabel}>
          Fuel range: {fuel} parsecs
        </RetroText>
        <View style={styles.galacticButton}>
          <RetroButton
            title="Galactic Chart"
            onPress={() => navigation.navigate('GalacticChart')}
            color={colors.cyan}
            small
          />
        </View>

        {/* Selected system info panel */}
        {selectedSysData && selectedSystem != null && (
          <NeonBorder color={selectedInRange ? colors.green : colors.orange} style={styles.infoPanel}>
            <RetroText size="lg" color={colors.cyan} bold>
              {solarSystemNames[selectedSysData.nameIndex]}
            </RetroText>
            <View style={styles.infoRow}>
              <DataRow
                label="Distance"
                value={`${selectedDistance} parsecs`}
                valueColor={selectedInRange ? colors.green : colors.red}
              />
              <DataRow
                label="Tech Level"
                value={techLevelNames[selectedSysData.techLevel]}
              />
              <DataRow
                label="Government"
                value={politics[selectedSysData.politics].name}
              />
              {selectedSysData.visited && (
                <DataRow label="Status" value="Visited" valueColor={colors.gold} />
              )}
            </View>
            <View style={styles.warpButtonContainer}>
              <RetroButton
                title="Warp"
                onPress={handleWarp}
                color={selectedInRange ? colors.green : colors.textDim}
                disabled={!selectedInRange}
                fullWidth
              />
              {!selectedInRange && (
                <RetroText size="xs" color={colors.red} center style={styles.outOfRangeText}>
                  Not enough fuel
                </RetroText>
              )}
            </View>
          </NeonBorder>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  galacticButton: {
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  content: {
    paddingVertical: spacing.sm,
  },
  chartContainer: {
    alignItems: 'center',
    marginVertical: spacing.sm,
    backgroundColor: colors.panel,
    borderRadius: 8,
    overflow: 'hidden',
  },
  fuelLabel: {
    marginBottom: spacing.sm,
  },
  infoPanel: {
    marginTop: spacing.sm,
  },
  infoRow: {
    marginTop: spacing.xs,
  },
  warpButtonContainer: {
    marginTop: spacing.md,
  },
  outOfRangeText: {
    marginTop: spacing.xs,
  },
});
