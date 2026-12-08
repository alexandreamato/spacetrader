// =============================================================================
// Space Trader - ilustrações renderizadas no Blender (art/blender/*.py)
// Naves na ordem de shipTypes; planetas na ordem de specialResourceNames.
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';

const SHIPS = [
  require('../../../assets/images/ships/flea.png'),
  require('../../../assets/images/ships/gnat.png'),
  require('../../../assets/images/ships/firefly.png'),
  require('../../../assets/images/ships/mosquito.png'),
  require('../../../assets/images/ships/bumblebee.png'),
  require('../../../assets/images/ships/beetle.png'),
  require('../../../assets/images/ships/hornet.png'),
  require('../../../assets/images/ships/grasshopper.png'),
  require('../../../assets/images/ships/termite.png'),
  require('../../../assets/images/ships/wasp.png'),
  require('../../../assets/images/ships/space_monster.png'),
  require('../../../assets/images/ships/dragonfly.png'),
  require('../../../assets/images/ships/mantis.png'),
  require('../../../assets/images/ships/scarab.png'),
  require('../../../assets/images/ships/bottle.png'),
];

const PLANETS = [
  require('../../../assets/images/planets/0.png'),
  require('../../../assets/images/planets/1.png'),
  require('../../../assets/images/planets/2.png'),
  require('../../../assets/images/planets/3.png'),
  require('../../../assets/images/planets/4.png'),
  require('../../../assets/images/planets/5.png'),
  require('../../../assets/images/planets/6.png'),
  require('../../../assets/images/planets/7.png'),
  require('../../../assets/images/planets/8.png'),
  require('../../../assets/images/planets/9.png'),
  require('../../../assets/images/planets/10.png'),
  require('../../../assets/images/planets/11.png'),
  require('../../../assets/images/planets/12.png'),
];

export const TITLE_ART = require('../../../assets/images/title.jpg');

interface ShipImageProps {
  type: number;
  size?: number;
  /** Encontros: a nave inimiga vem na direção do jogador, então espelha. */
  flip?: boolean;
  style?: StyleProp<ImageStyle>;
}

export function ShipImage({ type, size = 120, flip, style }: ShipImageProps) {
  const src = SHIPS[type];
  if (!src) return null;
  return (
    <Image
      source={src}
      style={[{ width: size, height: size }, flip && { transform: [{ scaleX: -1 }] }, style]}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
      accessible={false}
    />
  );
}

interface PlanetImageProps {
  resource: number;
  /** Índice do sistema: espelha e gira a textura para sistemas do mesmo tipo não parecerem iguais. */
  seed?: number;
  size?: number;
  style?: StyleProp<ImageStyle>;
}

export function PlanetImage({ resource, seed = 0, size = 140, style }: PlanetImageProps) {
  const src = PLANETS[resource] ?? PLANETS[0];
  const giro = ((seed * 47) % 360) - 180;
  return (
    <Image
      source={src}
      style={[
        { width: size, height: size },
        { transform: [{ scaleX: seed % 2 ? -1 : 1 }, { rotate: `${giro / 8}deg` }] },
        style,
      ]}
      resizeMode="contain"
      accessible={false}
    />
  );
}
