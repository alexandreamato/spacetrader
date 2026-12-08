// =============================================================================
// Space Trader - About Screen
// Credits, license (GNU GPL v2, bundled in full), source links and a short
// "How to play".
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import { colors, spacing } from '../theme';
import { LICENSE_TEXT } from './about/license-text';
import appConfig from '../../app.json';

const SOURCE_URL = 'https://github.com/alexandreamato/spacetrader';
const ORIGINAL_URL = 'http://www.spronck.net/picoverse/spacetrader';

const HOW_TO_PLAY: { title: string; text: string }[] = [
  {
    title: 'Trade',
    text:
      'Buy goods where they are cheap and sell them where they are expensive. ' +
      'Prices depend on a system\'s tech level, government, resources and current ' +
      'events. Tap an item on the Trade tab to buy or sell one unit; hold it to ' +
      'choose an amount.',
  },
  {
    title: 'Chart',
    text:
      'The Chart tab shows the systems around you. The dashed circle is your fuel ' +
      'range. Tap a system to see its details, then Warp. The Galactic Chart shows ' +
      'the whole galaxy; purple lines are wormholes.',
  },
  {
    title: 'Warp',
    text:
      'Each trip takes a day and costs fuel (wormholes cost a tax instead). Wages ' +
      'for your crew, insurance and loan interest are paid when you leave. Refuel ' +
      'and repair at the Shipyard on the Ship tab.',
  },
  {
    title: 'Encounters',
    text:
      'On the way you may meet police, pirates and traders. Police may inspect you ' +
      'for illegal goods (firearms, narcotics). You can fight, flee, surrender, ' +
      'bribe or simply ignore ships that leave you alone. An escape pod saves your ' +
      'life if your ship is destroyed.',
  },
  {
    title: 'Goal',
    text:
      'Grow your fortune: buy better ships and equipment, take on special missions ' +
      'shown on the System tab, and either retire rich or buy a moon in the Utopia ' +
      'system for the best score.',
  },
];

function Link({ title, url }: { title: string; url: string }) {
  return (
    <View style={styles.link}>
      <RetroButton
        title={title}
        onPress={() => {
          Linking.openURL(url).catch(() => {});
        }}
        color={colors.cyan}
        small
        fullWidth
      />
      <RetroText size="xs" color={colors.textDim} center style={styles.url}>
        {url}
      </RetroText>
    </View>
  );
}

export default function AboutScreen() {
  const [showLicense, setShowLicense] = useState(false);

  return (
    <ScreenContainer scrollable>
      <View style={styles.content}>
        <RetroText size="title" color={colors.cyan} bold center>
          Space Trader
        </RetroText>
        <RetroText size="xs" color={colors.textDim} center style={styles.version}>
          Version {appConfig.expo.version}
        </RetroText>

        <NeonBorder color={colors.panelBorder} style={styles.section}>
          <RetroText size="sm" color={colors.textPrimary}>
            Space Trader for iPhone by Alexandre Amato.
          </RetroText>
          <RetroText size="sm" color={colors.textPrimary} style={styles.para}>
            Based on Space Trader 1.2.2 for Palm OS, © 2000–2005 Pieter Spronck.
          </RetroText>
          <RetroText size="sm" color={colors.textSecondary} style={styles.para}>
            Free software under the GNU General Public License, version 2, with
            an additional permission from Pieter Spronck for distribution through
            the App Store. This program comes with ABSOLUTELY NO WARRANTY. You may
            redistribute and modify it under the terms of the license below.
          </RetroText>
          <Link title="Source code" url={SOURCE_URL} />
          <Link title="Original game" url={ORIGINAL_URL} />
        </NeonBorder>

        <RetroText size="lg" color={colors.cyan} bold style={styles.heading}>
          How to play
        </RetroText>
        {HOW_TO_PLAY.map((item) => (
          <View key={item.title} style={styles.howto}>
            <RetroText size="sm" color={colors.gold} bold>
              {item.title}
            </RetroText>
            <RetroText size="sm" color={colors.textSecondary}>
              {item.text}
            </RetroText>
          </View>
        ))}

        <RetroText size="lg" color={colors.cyan} bold style={styles.heading}>
          License
        </RetroText>
        <RetroButton
          title={showLicense ? 'Hide license' : 'Show GNU GPL v2'}
          onPress={() => setShowLicense(!showLicense)}
          color={colors.textSecondary}
          small
          fullWidth
        />
        {showLicense && (
          <NeonBorder color={colors.panelBorder} style={styles.section}>
            <RetroText size="xs" color={colors.textSecondary}>
              {LICENSE_TEXT}
            </RetroText>
          </NeonBorder>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: spacing.lg,
  },
  version: {
    marginTop: spacing.xs,
  },
  section: {
    marginTop: spacing.lg,
  },
  para: {
    marginTop: spacing.sm,
  },
  link: {
    marginTop: spacing.md,
  },
  url: {
    marginTop: spacing.xs,
  },
  heading: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  howto: {
    marginBottom: spacing.md,
  },
});
