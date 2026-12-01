// =============================================================================
// Space Trader - Starfield Background
// Animated twinkling starfield effect that sits behind content
// =============================================================================

import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

interface Star {
  x: number;       // percentage 0-100
  y: number;       // percentage 0-100
  size: number;    // 1-3 px
  opacity: number; // base opacity 0.2-1.0
  speed: number;   // twinkle cycle duration in ms (500-3000)
}

interface Props {
  starCount?: number; // default 80
}

/**
 * Generate an array of random star data at mount time.
 * Each star gets a position, size, base opacity, and twinkle speed.
 */
function generateStars(count: number): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 1 + Math.random() * 2,           // 1-3 px
      opacity: 0.2 + Math.random() * 0.8,    // 0.2-1.0
      speed: 500 + Math.random() * 2500,     // 0.5-3s
    });
  }
  return stars;
}

/**
 * Individual animated star component.
 * Uses a looping opacity animation for the twinkling effect.
 */
const AnimatedStar = React.memo(({ star }: { star: Star }) => {
  const animValue = useRef(new Animated.Value(star.opacity)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(animValue, {
          toValue: 0.2,
          duration: star.speed,
          useNativeDriver: true,
        }),
        Animated.timing(animValue, {
          toValue: 1.0,
          duration: star.speed,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [animValue, star.speed]);

  return (
    <Animated.View
      style={[
        styles.star,
        {
          left: `${star.x}%`,
          top: `${star.y}%`,
          width: star.size,
          height: star.size,
          borderRadius: star.size / 2,
          opacity: animValue,
        },
      ]}
    />
  );
});

export default function StarfieldBackground({ starCount = 80 }: Props) {
  const stars = useMemo(() => generateStars(starCount), [starCount]);

  return (
    <View style={styles.container} pointerEvents="none">
      {stars.map((star, index) => (
        <AnimatedStar key={index} star={star} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
});
