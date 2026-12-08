// =============================================================================
// Space Trader - Tribble Overlay
// Easter egg overlay that shows tribbles on screen when the player has them
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, StyleSheet, View } from 'react-native';
import { MAXTRIBBLES, TRIBBLESONSCREEN } from '../../engine/data';

// Tribble fur colors
const TRIBBLE_COLORS = ['#8B4513', '#654321', '#D2B48C'];

interface TribbleData {
  x: number;       // absolute position
  y: number;       // absolute position
  size: number;    // diameter in px
  color: string;   // fur color
  bounceSpeed: number; // bounce animation duration in ms
  bounceHeight: number; // how far it bounces in px
}

interface Props {
  tribbleCount: number;
}

/**
 * Determine how many tribbles to display based on the actual count.
 * Scales linearly from 1 to TRIBBLESONSCREEN (31).
 */
function getVisibleCount(tribbleCount: number): number {
  if (tribbleCount <= 0) return 0;
  if (tribbleCount >= MAXTRIBBLES) return TRIBBLESONSCREEN;

  // Scale: 1 tribble = 1 shown, up to MAXTRIBBLES = TRIBBLESONSCREEN shown
  const ratio = tribbleCount / MAXTRIBBLES;
  return Math.max(1, Math.min(TRIBBLESONSCREEN, Math.ceil(ratio * TRIBBLESONSCREEN)));
}

/**
 * Generate tribble positions around the edges of the screen.
 * As the count increases, tribbles spread further inward.
 */
function generateTribbles(count: number, tribbleCount: number): TribbleData[] {
  const { width, height } = Dimensions.get('window');
  const tribbles: TribbleData[] = [];

  // How far inward tribbles can appear (percentage of screen),
  // scales with the tribble count
  const spreadRatio = Math.min(1, tribbleCount / MAXTRIBBLES);
  const edgeMargin = 20 + spreadRatio * (Math.min(width, height) / 2 - 20);

  for (let i = 0; i < count; i++) {
    // Place tribbles along the edges, biased toward corners and borders
    let x: number;
    let y: number;

    const edge = i % 4; // cycle through edges
    const t = Math.random(); // position along the edge

    switch (edge) {
      case 0: // top
        x = t * (width - 40) + 20;
        y = Math.random() * edgeMargin;
        break;
      case 1: // right
        x = width - Math.random() * edgeMargin;
        y = t * (height - 40) + 20;
        break;
      case 2: // bottom
        x = t * (width - 40) + 20;
        y = height - Math.random() * edgeMargin;
        break;
      case 3: // left
        x = Math.random() * edgeMargin;
        y = t * (height - 40) + 20;
        break;
      default:
        x = Math.random() * width;
        y = Math.random() * height;
    }

    const size = 12 + Math.random() * 16; // 12-28 px

    tribbles.push({
      x,
      y,
      size,
      color: TRIBBLE_COLORS[Math.floor(Math.random() * TRIBBLE_COLORS.length)],
      bounceSpeed: 600 + Math.random() * 1200, // 0.6-1.8s
      bounceHeight: 3 + Math.random() * 6,     // 3-9 px
    });
  }

  return tribbles;
}

/**
 * Individual animated tribble with a subtle bouncing motion.
 */
const AnimatedTribble = React.memo(({ tribble }: { tribble: TribbleData }) => {
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: -tribble.bounceHeight,
          duration: tribble.bounceSpeed,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 0,
          duration: tribble.bounceSpeed,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [bounceAnim, tribble.bounceHeight, tribble.bounceSpeed]);

  // Inner highlight for a fuzzy look
  const highlightSize = tribble.size * 0.5;

  return (
    <Animated.View
      style={[
        styles.tribble,
        {
          left: tribble.x - tribble.size / 2,
          top: tribble.y - tribble.size / 2,
          width: tribble.size,
          height: tribble.size,
          borderRadius: tribble.size / 2,
          backgroundColor: tribble.color,
          transform: [{ translateY: bounceAnim }],
        },
      ]}
    >
      {/* Inner fuzzy highlight */}
      <View
        style={[
          styles.tribbleHighlight,
          {
            width: highlightSize,
            height: highlightSize,
            borderRadius: highlightSize / 2,
          },
        ]}
      />
    </Animated.View>
  );
});

export default function TribbleOverlay({ tribbleCount }: Props) {
  const visibleCount = getVisibleCount(tribbleCount);

  const tribbles = useMemo(
    () => generateTribbles(visibleCount, tribbleCount),
    [visibleCount, tribbleCount],
  );

  if (tribbleCount <= 0) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      {tribbles.map((tribble, index) => (
        <AnimatedTribble key={index} tribble={tribble} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
  },
  tribble: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    // Subtle shadow for fuzziness
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 3,
  },
  tribbleHighlight: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
});
