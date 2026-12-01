// =============================================================================
// Space Trader - Personnel Screen
// Crew management: view current crew, hire and fire mercenaries
// =============================================================================

import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import DataRow from '../components/common/DataRow';
import AlertModal from '../components/common/AlertModal';

import { useGameStore } from '../store/game-store';
import {
  shipTypes,
  mercenaryNames,
  MAXCREWMEMBER,
} from '../engine/data';
import { mercenaryHirePrice } from '../engine/systems/shipyard';
import { formatCredits } from '../engine/utils';
import { colors, spacing } from '../theme';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export default function PersonnelScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gameState = useGameStore((s) => s.gameState);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  if (!gameState) {
    return (
      <ScreenContainer scrollable>
        <RetroText center color={colors.textSecondary}>
          No active game
        </RetroText>
      </ScreenContainer>
    );
  }

  const ship = gameState.ship;
  const st = shipTypes[ship.type];
  const curSystemIndex = gameState.mercenaries[0].curSystem;

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  // Gather current crew from ship.crew array
  const currentCrew: {
    crewSlotIndex: number;
    mercIndex: number;
    name: string;
    pilot: number;
    fighter: number;
    trader: number;
    engineer: number;
    isCommander: boolean;
  }[] = [];

  for (let i = 0; i < ship.crew.length; i++) {
    const crewIndex = ship.crew[i];
    if (crewIndex >= 0 && crewIndex < gameState.mercenaries.length) {
      const merc = gameState.mercenaries[crewIndex];
      const name =
        crewIndex === 0
          ? gameState.commanderName
          : crewIndex < mercenaryNames.length
          ? mercenaryNames[crewIndex]
          : `Crew ${crewIndex}`;
      currentCrew.push({
        crewSlotIndex: i,
        mercIndex: crewIndex,
        name,
        pilot: merc.pilot,
        fighter: merc.fighter,
        trader: merc.trader,
        engineer: merc.engineer,
        isCommander: crewIndex === 0,
      });
    }
  }

  // Available mercenaries at this system (not already on crew)
  const crewMercIndices = new Set(ship.crew.filter((c) => c >= 0));
  const availableMercs: {
    mercIndex: number;
    name: string;
    pilot: number;
    fighter: number;
    trader: number;
    engineer: number;
    dailyCost: number;
  }[] = [];

  for (let i = 1; i <= MAXCREWMEMBER; i++) {
    if (i >= gameState.mercenaries.length) break;
    const merc = gameState.mercenaries[i];
    // Mercenary is at this system and not already hired
    if (merc.curSystem === curSystemIndex && !crewMercIndices.has(i)) {
      const name =
        i < mercenaryNames.length ? mercenaryNames[i] : `Merc ${i}`;
      availableMercs.push({
        mercIndex: i,
        name,
        pilot: merc.pilot,
        fighter: merc.fighter,
        trader: merc.trader,
        engineer: merc.engineer,
        dailyCost: mercenaryHirePrice(merc),
      });
    }
  }

  // Check if there are empty crew slots
  const usedSlots = currentCrew.length;
  const maxSlots = st.crewQuarters;
  const hasEmptySlot = usedSlots < maxSlots;

  const handleFire = (crewSlotIndex: number, mercIndex: number, name: string) => {
    setConfirmMessage(`Are you sure you want to fire ${name}?`);
    setPendingAction(() => () => {
      // Remove the mercenary from the crew by setting the slot to -1
      // We need to update the game state directly
      const store = useGameStore.getState();
      if (!store.gameState) return;
      const newShip = {
        ...store.gameState.ship,
        crew: [...store.gameState.ship.crew],
      };
      newShip.crew[crewSlotIndex] = -1;
      // Shift remaining crew down to fill the gap
      for (let i = crewSlotIndex + 1; i < newShip.crew.length; i++) {
        if (newShip.crew[i] >= 0) {
          newShip.crew[i - 1] = newShip.crew[i];
          newShip.crew[i] = -1;
        }
      }
      useGameStore.setState({
        gameState: {
          ...store.gameState,
          ship: newShip,
        },
      });
      showAlert('Personnel', `${name} has been dismissed.`);
    });
    setConfirmVisible(true);
  };

  const handleHire = (mercIndex: number, name: string) => {
    if (!hasEmptySlot) {
      showAlert('Personnel', 'No empty crew quarters available.');
      return;
    }
    // Find the first empty slot
    const store = useGameStore.getState();
    if (!store.gameState) return;
    const newShip = {
      ...store.gameState.ship,
      crew: [...store.gameState.ship.crew],
    };
    let placed = false;
    for (let i = 0; i < newShip.crew.length; i++) {
      if (newShip.crew[i] < 0) {
        newShip.crew[i] = mercIndex;
        placed = true;
        break;
      }
    }
    if (!placed) {
      showAlert('Personnel', 'No empty crew quarters available.');
      return;
    }
    useGameStore.setState({
      gameState: {
        ...store.gameState,
        ship: newShip,
      },
    });
    showAlert('Personnel', `${name} has joined your crew.`);
  };

  const handleConfirmAction = () => {
    if (pendingAction) {
      pendingAction();
    }
    setConfirmVisible(false);
    setPendingAction(null);
  };

  const renderSkillBar = (
    label: string,
    value: number,
    skillColor: string,
  ) => (
    <View style={styles.skillItem}>
      <RetroText size="xs" color={colors.textDim}>
        {label}
      </RetroText>
      <RetroText size="xs" color={skillColor} bold>
        {value}
      </RetroText>
    </View>
  );

  return (
    <ScreenContainer scrollable>
      {/* Header */}
      <View style={styles.header}>
        <RetroText size="lg" color={colors.cyan} bold>
          Personnel
        </RetroText>
        <RetroText size="sm" color={colors.textSecondary}>
          Crew: {usedSlots}/{maxSlots}
        </RetroText>
      </View>

      {/* Current Crew Section */}
      <NeonBorder color={colors.green} style={styles.section}>
        <RetroText size="md" color={colors.green} bold>
          CURRENT CREW
        </RetroText>
        <View style={styles.sectionSpacer} />

        {currentCrew.map((crew) => (
          <View key={`crew-${crew.mercIndex}`} style={styles.crewCard}>
            <View style={styles.crewHeader}>
              <View style={styles.crewNameRow}>
                <RetroText size="sm" color={colors.textPrimary} bold>
                  {crew.name}
                </RetroText>
                {crew.isCommander && (
                  <RetroText size="xs" color={colors.gold}>
                    {' '}(Commander)
                  </RetroText>
                )}
              </View>
              {!crew.isCommander && (
                <RetroButton
                  title="Fire"
                  onPress={() =>
                    handleFire(crew.crewSlotIndex, crew.mercIndex, crew.name)
                  }
                  color={colors.red}
                  small
                />
              )}
            </View>
            <View style={styles.skillRow}>
              {renderSkillBar('PIL', crew.pilot, colors.cyan)}
              {renderSkillBar('FGT', crew.fighter, colors.red)}
              {renderSkillBar('TRD', crew.trader, colors.gold)}
              {renderSkillBar('ENG', crew.engineer, colors.green)}
            </View>
          </View>
        ))}

        {currentCrew.length === 0 && (
          <RetroText size="sm" color={colors.textDim}>
            No crew aboard.
          </RetroText>
        )}
      </NeonBorder>

      {/* Available Mercenaries Section */}
      <NeonBorder color={colors.purple} style={styles.section}>
        <RetroText size="md" color={colors.purple} bold>
          AVAILABLE FOR HIRE
        </RetroText>
        <View style={styles.sectionSpacer} />

        {availableMercs.length > 0 ? (
          availableMercs.map((merc) => (
            <View key={`avail-${merc.mercIndex}`} style={styles.crewCard}>
              <View style={styles.crewHeader}>
                <RetroText size="sm" color={colors.textPrimary} bold>
                  {merc.name}
                </RetroText>
                <RetroButton
                  title={`Hire`}
                  onPress={() => handleHire(merc.mercIndex, merc.name)}
                  color={colors.green}
                  small
                  disabled={!hasEmptySlot}
                />
              </View>
              <View style={styles.skillRow}>
                {renderSkillBar('PIL', merc.pilot, colors.cyan)}
                {renderSkillBar('FGT', merc.fighter, colors.red)}
                {renderSkillBar('TRD', merc.trader, colors.gold)}
                {renderSkillBar('ENG', merc.engineer, colors.green)}
              </View>
              <DataRow
                label="Daily cost"
                value={formatCredits(merc.dailyCost)}
                valueColor={colors.gold}
              />
            </View>
          ))
        ) : (
          <RetroText size="sm" color={colors.textDim}>
            No mercenaries available at this system.
          </RetroText>
        )}
      </NeonBorder>

      <View style={styles.bottomPadding} />

      {/* Alert Modal */}
      <AlertModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />

      {/* Confirm Modal */}
      <AlertModal
        visible={confirmVisible}
        title="Confirm"
        message={confirmMessage}
        buttons={[
          {
            text: 'Cancel',
            onPress: () => {
              setConfirmVisible(false);
              setPendingAction(null);
            },
            color: colors.textSecondary,
          },
          {
            text: 'Confirm',
            onPress: handleConfirmAction,
            color: colors.red,
          },
        ]}
        onClose={() => {
          setConfirmVisible(false);
          setPendingAction(null);
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionSpacer: {
    height: spacing.sm,
  },
  crewCard: {
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.panelBorder,
  },
  crewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  crewNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  skillRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
    gap: spacing.lg,
  },
  skillItem: {
    alignItems: 'center',
    minWidth: 36,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
