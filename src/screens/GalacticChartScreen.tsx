// =============================================================================
// Space Trader - Galactic Chart Screen
// Full galactic map showing all 120 systems
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Line, Text as SvgText, G, Rect } from 'react-native-svg';

import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import { colors, spacing } from '../theme';
import {
  solarSystemNames,
  techLevelNames,
  politics,
  MAXWORMHOLE,
  GALAXYWIDTH,
  GALAXYHEIGHT,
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

const PADDING = 12;

export default function GalacticChartScreen() {
  const navigation = useNavigation<NavProp>();
  const gameState = useGameStore((s) => s.gameState);
  const setWarpTarget = useGameStore((s) => s.setWarpTarget);

  // Recompute the chart size when the window changes (iPad multitasking).
  const { width } = useWindowDimensions();
  const CHART_WIDTH = Math.min(width, 720) - 32;
  const CHART_HEIGHT = Math.round(CHART_WIDTH * (GALAXYHEIGHT / GALAXYWIDTH));

  const [selectedSystem, setSelectedSystem] = useState<number | null>(null);

  const curSystemIdx = gameState ? gameState.mercenaries[0].curSystem : 0;
  const ship = gameState?.ship;
  const fuel = ship ? getFuel(ship) : 0;
  const trackedSystem = gameState?.trackedSystem ?? -1;
  const canSuperWarp = gameState?.canSuperWarp ?? false;

  // Scale factors
  const scaleX = (CHART_WIDTH - PADDING * 2) / GALAXYWIDTH;
  const scaleY = (CHART_HEIGHT - PADDING * 2) / GALAXYHEIGHT;

  const toScreenX = (gx: number) => PADDING + gx * scaleX;
  const toScreenY = (gy: number) => PADDING + gy * scaleY;

  // Wormhole lines
  const wormholeLines = useMemo(() => {
    if (!gameState) return [];
    const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (let i = 0; i < MAXWORMHOLE; i++) {
      const fromIdx = gameState.wormholes[i];
      const toIdx = gameState.wormholes[(i + 1) % MAXWORMHOLE];
      const fromSys = gameState.solarSystems[fromIdx];
      const toSys = gameState.solarSystems[toIdx];
      lines.push({
        x1: toScreenX(fromSys.x),
        y1: toScreenY(fromSys.y),
        x2: toScreenX(toSys.x),
        y2: toScreenY(toSys.y),
      });
    }
    return lines;
    // toScreenX/Y depend on the chart size, which changes with the window.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, CHART_WIDTH, CHART_HEIGHT]);

  const handleSystemTap = (systemIndex: number) => {
    setSelectedSystem(systemIndex);
    setWarpTarget(systemIndex);
  };

  const handleWarp = () => {
    if (selectedSystem != null) {
      navigation.navigate('Warp');
    }
  };

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText center color={colors.textSecondary}>No active game</RetroText>
      </ScreenContainer>
    );
  }

  const curSys = gameState.solarSystems[curSystemIdx];
  const curScreenX = toScreenX(curSys.x);
  const curScreenY = toScreenY(curSys.y);
  const fuelRadiusX = fuel * scaleX;
  const fuelRadiusY = fuel * scaleY;
  const fuelRadius = Math.min(fuelRadiusX, fuelRadiusY);

  const selectedSysData = selectedSystem != null
    ? gameState.solarSystems[selectedSystem]
    : null;
  const selectedDistance = selectedSystem != null
    ? realDistance(curSys.x, curSys.y, selectedSysData!.x, selectedSysData!.y)
    : 0;
  const selectedInRange = selectedSystem != null
    ? (selectedDistance <= fuel ||
       wormholeExists(curSystemIdx, selectedSystem, gameState.wormholes))
    : false;

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        <RetroText size="sm" color={colors.textSecondary} center>
          Galactic Chart
        </RetroText>

        <View style={styles.chartContainer}>
          <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
            {/* Background */}
            <Rect
              x={0}
              y={0}
              width={CHART_WIDTH}
              height={CHART_HEIGHT}
              fill={colors.panel}
              rx={4}
            />

            {/* Fuel range circle */}
            <Circle
              cx={curScreenX}
              cy={curScreenY}
              r={fuelRadius}
              stroke={colors.cyan}
              strokeWidth={0.8}
              strokeDasharray="3,3"
              fill="none"
              opacity={0.3}
            />

            {/* Wormhole lines */}
            {wormholeLines.map((line, i) => (
              <Line
                key={`wh-${i}`}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke={colors.purple}
                strokeWidth={1}
                strokeDasharray="4,2"
                opacity={0.6}
              />
            ))}

            {/* All system dots */}
            {gameState.solarSystems.map((sys, idx) => {
              const sx = toScreenX(sys.x);
              const sy = toScreenY(sys.y);
              const isCurrent = idx === curSystemIdx;
              const isSelected = idx === selectedSystem;
              const isTracked = idx === trackedSystem;

              if (isCurrent) return null; // Draw current system separately

              let dotColor = colors.textDim;
              if (sys.visited) dotColor = colors.textSecondary;
              if (isSelected) dotColor = colors.orange;

              const dotRadius = isSelected ? 3.5 : 2;

              return (
                <G key={idx} onPress={() => handleSystemTap(idx)}>
                  {/* Larger invisible hit target */}
                  <Circle cx={sx} cy={sy} r={8} fill="transparent" />
                  <Circle cx={sx} cy={sy} r={dotRadius} fill={dotColor} />
                  {isSelected && (
                    <Circle
                      cx={sx}
                      cy={sy}
                      r={5}
                      stroke={colors.orange}
                      strokeWidth={0.8}
                      fill="none"
                    />
                  )}
                  {isTracked && !isSelected && (
                    <G>
                      {/* Crosshairs for tracked system */}
                      <Line x1={sx - 6} y1={sy} x2={sx - 2} y2={sy} stroke={colors.gold} strokeWidth={1} />
                      <Line x1={sx + 2} y1={sy} x2={sx + 6} y2={sy} stroke={colors.gold} strokeWidth={1} />
                      <Line x1={sx} y1={sy - 6} x2={sx} y2={sy - 2} stroke={colors.gold} strokeWidth={1} />
                      <Line x1={sx} y1={sy + 2} x2={sx} y2={sy + 6} stroke={colors.gold} strokeWidth={1} />
                    </G>
                  )}
                </G>
              );
            })}

            {/* Current system (larger cyan dot, drawn last to be on top) */}
            <Circle
              cx={curScreenX}
              cy={curScreenY}
              r={4}
              fill={colors.cyan}
            />
            <Circle
              cx={curScreenX}
              cy={curScreenY}
              r={7}
              stroke={colors.cyan}
              strokeWidth={0.8}
              fill="none"
              opacity={0.5}
            />
            <SvgText
              x={curScreenX + 8}
              y={curScreenY + 3}
              fill={colors.cyan}
              fontSize={7}
              fontFamily={Platform.OS === 'ios' ? 'Menlo' : 'monospace'}
            >
              {solarSystemNames[curSys.nameIndex]}
            </SvgText>
          </Svg>
        </View>

        {/* Legend */}
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.cyan }]} />
            <RetroText size="xs" color={colors.textDim}>Current</RetroText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.textSecondary }]} />
            <RetroText size="xs" color={colors.textDim}>Visited</RetroText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.orange }]} />
            <RetroText size="xs" color={colors.textDim}>Selected</RetroText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.purple }]} />
            <RetroText size="xs" color={colors.textDim}>Wormhole</RetroText>
          </View>
        </View>

        {/* Selected system info */}
        {selectedSysData && selectedSystem != null && (
          <NeonBorder color={selectedInRange ? colors.green : colors.orange} style={styles.infoPanel}>
            <RetroText size="lg" color={colors.cyan} bold>
              {solarSystemNames[selectedSysData.nameIndex]}
            </RetroText>
            <View style={styles.infoRows}>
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
                <DataRow label="Visited" value="Yes" valueColor={colors.gold} />
              )}
            </View>
            <View style={styles.warpButtonContainer}>
              {/* The Portable Singularity can jump anywhere (once). */}
              <RetroButton
                title={!selectedInRange && canSuperWarp ? 'Singularity Jump' : 'Warp'}
                onPress={handleWarp}
                color={selectedInRange ? colors.green : canSuperWarp ? colors.purple : colors.textDim}
                disabled={(!selectedInRange && !canSuperWarp) || selectedSystem === curSystemIdx}
                fullWidth
              />
              {!selectedInRange && !canSuperWarp && (
                <RetroText size="xs" color={colors.red} center style={styles.outOfRangeText}>
                  Out of fuel range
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
  content: {
    paddingVertical: spacing.sm,
  },
  chartContainer: {
    alignItems: 'center',
    marginVertical: spacing.sm,
    borderRadius: 8,
    overflow: 'hidden',
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  infoPanel: {
    marginTop: spacing.sm,
  },
  infoRows: {
    marginTop: spacing.xs,
  },
  warpButtonContainer: {
    marginTop: spacing.md,
  },
  outOfRangeText: {
    marginTop: spacing.xs,
  },
});
