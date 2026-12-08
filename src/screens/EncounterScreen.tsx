// =============================================================================
// Space Trader - Encounter Screen
// Shows encounter details and action buttons during warp travel
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useGameStore } from '../store/game-store';
import type { EncounterOutcome } from '../store/game-store';
import { colors, spacing } from '../theme';
import {
  shipTypes,
  tradeItems,
  MAXTRADEITEM,
  CRIMINALSCORE,
  CLEANSCORE,
  PSYCHOPATHSCORE,
} from '../engine/data';
import { EncounterType, ShipTypeId, TradeItemType } from '../engine/types';
import { isPoliceEncounter } from '../engine/systems/encounters';
import {
  totalShields,
  totalShieldStrength,
  getHullStrength,
  totalCargoBays,
  filledCargoBays,
} from '../engine/utils/ship-helpers';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import NeonBorder from '../components/common/NeonBorder';
import ProgressBar from '../components/common/ProgressBar';
import AlertModal, { useModalVisibility } from '../components/common/AlertModal';
import QuantitySelector from '../components/common/QuantitySelector';
import { ShipImage } from '../components/art/Art';

type Props = NativeStackScreenProps<RootStackParamList, 'Encounter'>;

// Map action names to button colors
const ACTION_COLORS: Record<string, string> = {
  Attack: colors.red,
  Flee: colors.green,
  Submit: colors.cyan,
  Bribe: colors.gold,
  Surrender: colors.orange,
  Ignore: colors.textSecondary,
  Yield: colors.orange,
  Board: colors.purple,
  Drink: colors.cyan,
  Trade: colors.gold,
  Plunder: colors.orange,
  Meet: colors.gold,
};

function getActionColor(action: string): string {
  return ACTION_COLORS[action] ?? colors.cyan;
}

interface ConfirmInfo {
  title: string;
  message: string;
  onYes: () => void;
  /** When false, answering "No" keeps the encounter active (default true). */
  noEndsEncounter?: boolean;
}

interface TradeOffer {
  itemIndex: number;
  price: number;
}

type AfterResult = 'end' | 'stay' | 'main' | 'endgame';

export default function EncounterScreen({ navigation }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const encounterState = useGameStore((s) => s.encounterState);
  const encounterAttack = useGameStore((s) => s.encounterAttack);
  const encounterFlee = useGameStore((s) => s.encounterFlee);
  const encounterSubmit = useGameStore((s) => s.encounterSubmit);
  const encounterBribeOffer = useGameStore((s) => s.encounterBribeOffer);
  const encounterBribePay = useGameStore((s) => s.encounterBribePay);
  const encounterSurrender = useGameStore((s) => s.encounterSurrender);
  const encounterIgnore = useGameStore((s) => s.encounterIgnore);
  const encounterPlunderStart = useGameStore((s) => s.encounterPlunderStart);
  const encounterPlunder = useGameStore((s) => s.encounterPlunder);
  const encounterDrink = useGameStore((s) => s.encounterDrink);
  const encounterMeet = useGameStore((s) => s.encounterMeet);
  const encounterYield = useGameStore((s) => s.encounterYield);
  const encounterTradeOffer = useGameStore((s) => s.encounterTradeOffer);
  const encounterTradeExecute = useGameStore((s) => s.encounterTradeExecute);
  const clearEncounter = useGameStore((s) => s.clearEncounter);

  const [modal, setModal] = useState<'none' | 'plunder' | 'trade'>('none');
  const [confirm, setConfirm] = useState<ConfirmInfo | null>(null);
  const [resultTitle, setResultTitle] = useState('');
  const [resultText, setResultText] = useState<string | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [afterResult, setAfterResult] = useState<AfterResult>('end');
  const [tradeOffer, setTradeOffer] = useState<TradeOffer | null>(null);
  const [tradeQty, setTradeQty] = useState(0);
  const [plunderAmounts, setPlunderAmounts] = useState<number[]>(
    new Array(MAXTRADEITEM).fill(0),
  );
  const plunderVisible = useModalVisibility(modal === 'plunder');
  const tradeVisible = useModalVisibility(modal === 'trade');

  const showResult = (title: string, text: string, after: AfterResult = 'end') => {
    setResultTitle(title);
    setResultText(text);
    setAfterResult(after);
    setShowResultModal(true);
  };

  const endEncounter = () => {
    setModal('none');
    setConfirm(null);
    setTradeOffer(null);
    clearEncounter();
    navigation.goBack();
  };

  const finishNavigation = (dest: AfterResult) => {
    setModal('none');
    setConfirm(null);
    setTradeOffer(null);
    clearEncounter();
    if (dest === 'endgame') {
      // The store already ended the game (score recorded, save cleared).
      navigation.reset({ index: 0, routes: [{ name: 'EndGame' }] });
    } else if (dest === 'main') {
      // Arrested or rescued by the escape pod: the trip is over and you are
      // docked at the destination.
      navigation.popTo('Main');
    } else {
      // Back to the warp screen, which resumes the trip.
      navigation.goBack();
    }
  };

  // Handles an outcome returned by a store combat action.
  const handleOutcome = (outcome: EncounterOutcome) => {
    const dest: AfterResult = outcome.playerDestroyed
      ? 'endgame'
      : outcome.wentToMain
        ? 'main'
        : outcome.encounterOver
          ? 'end'
          : 'stay';
    const text = outcome.messages.join('\n\n');
    if (text.length > 0) {
      showResult('Encounter', text, dest);
    } else if (dest !== 'stay') {
      finishNavigation(dest);
    }
  };

  const handleResultDismiss = () => {
    setShowResultModal(false);
    setResultText(null);
    if (afterResult === 'stay') {
      setAfterResult('end');
      return;
    }
    finishNavigation(afterResult);
  };

  const resultModal = (
    <AlertModal
      visible={showResultModal}
      title={resultTitle}
      message={resultText ?? ''}
      onClose={handleResultDismiss}
      buttons={[
        {
          text: 'Continue',
          onPress: handleResultDismiss,
          color: colors.green,
        },
      ]}
    />
  );

  // The ship was destroyed: the game is already over, only the message remains.
  if (!gameState && showResultModal) {
    return <ScreenContainer>{resultModal}</ScreenContainer>;
  }

  if (!gameState || (!encounterState && !showResultModal)) {
    return (
      <ScreenContainer>
        <View style={styles.emptyContainer}>
          <RetroText center color={colors.textSecondary}>No active encounter</RetroText>
          <View style={styles.emptyButton}>
            <RetroButton
              title="Go Back"
              onPress={() => navigation.goBack()}
              color={colors.cyan}
            />
          </View>
        </View>
      </ScreenContainer>
    );
  }

  const opponent = encounterState ? encounterState.opponent : gameState.opponent;
  const opponentType = shipTypes[opponent.type];
  const opponentMaxHull = opponentType.hullStrength;
  const opponentMaxShields = totalShields(opponent);
  const opponentCurShields = totalShieldStrength(opponent);

  const playerShip = gameState.ship;
  const playerMaxHull = getHullStrength(playerShip, gameState.scarabStatus);
  const playerMaxShields = totalShields(playerShip);
  const playerCurShields = totalShieldStrength(playerShip);

  const freeBays =
    totalCargoBays(playerShip, gameState.japoriDiseaseStatus, gameState.reactorStatus) -
    filledCargoBays(playerShip);

  const handlePlunderTake = (itemIndex: number) => {
    const amount = plunderAmounts[itemIndex];
    if (amount <= 0) return;
    encounterPlunder(itemIndex, amount);
    const next = [...plunderAmounts];
    next[itemIndex] = 0;
    setPlunderAmounts(next);
  };

  const openPlunder = (withRecordPenalty: boolean) => {
    // Plundering a victim hurts your record; boarding the abandoned Marie
    // Celeste does not (Encounter.c).
    if (withRecordPenalty) encounterPlunderStart();
    setPlunderAmounts(new Array(MAXTRADEITEM).fill(0));
    setModal('plunder');
  };

  const handleAction = (action: string) => {
    if (!encounterState) return;
    const type = encounterState.type;
    const record = gameState.policeRecordScore;
    const carryingIllegal =
      playerShip.cargo[TradeItemType.FIREARMS] > 0 ||
      playerShip.cargo[TradeItemType.NARCOTICS] > 0;
    const carryingWild = gameState.wildStatus === 1;
    const carryingReactor =
      gameState.reactorStatus > 0 && gameState.reactorStatus < 21;

    switch (action) {
      case 'Attack': {
        let confirmInfo: ConfirmInfo | null = null;
        if ((isPoliceEncounter(type) || type === EncounterType.POST_MARIE_POLICE) &&
            record > CRIMINALSCORE) {
          confirmInfo = {
            title: 'Attack Police',
            message: 'Are you sure you want to attack the police? Your record will suffer.',
            onYes: () => {},
            noEndsEncounter: false,
          };
        } else if ((type === EncounterType.TRADER_IGNORE ||
                    type === EncounterType.TRADER_BUY ||
                    type === EncounterType.TRADER_SELL) &&
                   record >= CLEANSCORE) {
          confirmInfo = {
            title: 'Attack Trader',
            message: 'Are you sure you want to attack a trader? Your record will suffer.',
            onYes: () => {},
            noEndsEncounter: false,
          };
        } else if (type === EncounterType.CAPTAIN_AHAB ||
                   type === EncounterType.CAPTAIN_CONRAD ||
                   type === EncounterType.CAPTAIN_HUIE ||
                   type === EncounterType.FAMOUS_CAPTAIN) {
          confirmInfo = {
            title: 'Attack Captain',
            message: 'Are you sure you want to attack a famous captain?',
            onYes: () => {},
            noEndsEncounter: false,
          };
        }

        const doAttack = () => handleOutcome(encounterAttack());

        if (confirmInfo) {
          setConfirm({
            ...confirmInfo,
            onYes: () => {
              setConfirm(null);
              doAttack();
            },
          });
        } else {
          doAttack();
        }
        break;
      }

      case 'Flee': {
        let confirmInfo: ConfirmInfo | null = null;
        if (type === EncounterType.POLICE_INSPECTION &&
            !carryingIllegal && !carryingWild && !carryingReactor) {
          confirmInfo = {
            title: 'Flee',
            message: 'You have no illegal goods on board. Are you sure you want to flee? The police will open fire.',
            onYes: () => {},
            noEndsEncounter: false,
          };
        } else if (type === EncounterType.POST_MARIE_POLICE) {
          confirmInfo = {
            title: 'Flee',
            message: 'Are you sure you want to flee? The police will open fire.',
            onYes: () => {},
            noEndsEncounter: false,
          };
        }

        const doFlee = () => handleOutcome(encounterFlee());

        if (confirmInfo) {
          setConfirm({
            ...confirmInfo,
            onYes: () => {
              setConfirm(null);
              doFlee();
            },
          });
        } else {
          doFlee();
        }
        break;
      }

      case 'Submit': {
        if (type === EncounterType.POLICE_INSPECTION &&
            (carryingIllegal || carryingWild || carryingReactor)) {
          let message: string;
          if (carryingWild) {
            message = carryingIllegal
              ? 'You are carrying Jonathan Wild and illegal goods. You will be arrested!'
              : 'You are carrying Jonathan Wild. You will be arrested!';
          } else if (carryingReactor) {
            message = carryingIllegal
              ? 'You are carrying an illegal Ion Reactor and other illegal goods. You will be arrested!'
              : 'You are carrying an illegal Ion Reactor. You will be arrested!';
          } else {
            message = 'You are carrying illegal goods. They will be impounded and you will be fined. Are you sure?';
          }
          setConfirm({
            title: 'Submit to Inspection',
            message,
            onYes: () => {
              setConfirm(null);
              handleOutcome(encounterSubmit());
            },
            noEndsEncounter: false,
          });
        } else {
          handleOutcome(encounterSubmit());
        }
        break;
      }

      case 'Bribe': {
        const offer = encounterBribeOffer();
        if (offer.error) {
          showResult('Bribe', offer.error, 'stay');
          break;
        }
        if (gameState.credits < offer.amount) {
          showResult('Bribe', "You don't have enough credits for the bribe.", 'stay');
          break;
        }
        setConfirm({
          title: 'Bribe',
          message: `The police demand a bribe of ${offer.amount.toLocaleString()} credits. Do you pay?`,
          onYes: () => {
            setConfirm(null);
            const message = encounterBribePay(offer.amount);
            showResult('Bribe', message, 'end');
          },
          noEndsEncounter: false,
        });
        break;
      }

      case 'Surrender': {
        if (opponent.type === ShipTypeId.MANTIS) {
          if (gameState.artifactOnBoard) {
            setConfirm({
              title: 'Surrender',
              message: 'The aliens demand the alien artifact. Do you surrender it?',
              onYes: () => {
                setConfirm(null);
                handleOutcome(encounterSurrender());
              },
              noEndsEncounter: false,
            });
          } else {
            showResult('Surrender', 'The aliens do not accept your surrender.', 'stay');
          }
          break;
        }

        if (isPoliceEncounter(type) || type === EncounterType.POST_MARIE_POLICE) {
          if (record <= PSYCHOPATHSCORE) {
            showResult('Surrender', 'The police do not accept your surrender.', 'stay');
            break;
          }
          let message = 'Do you surrender to the police? You will be arrested.';
          if (carryingWild) {
            message = 'You have Jonathan Wild on board! He will be arrested, too. Do you surrender?';
          } else if (carryingReactor) {
            message = 'You have an illegal Ion Reactor on board! They will destroy it. Do you surrender?';
          }
          setConfirm({
            title: 'Surrender',
            message,
            onYes: () => {
              setConfirm(null);
              handleOutcome(encounterSurrender());
            },
            noEndsEncounter: false,
          });
        } else {
          // Pirates (or Scarab): immediate raid, no confirmation.
          handleOutcome(encounterSurrender());
        }
        break;
      }

      case 'Ignore': {
        encounterIgnore();
        navigation.goBack();
        break;
      }

      case 'Board': {
        setConfirm({
          title: 'Marie Celeste',
          message: 'The ship appears to be completely abandoned. Do you want to board it and take its cargo?',
          onYes: () => {
            setConfirm(null);
            openPlunder(false);
          },
        });
        break;
      }

      case 'Plunder': {
        openPlunder(true);
        break;
      }

      case 'Drink': {
        setConfirm({
          title: 'Skill Tonic',
          message: "Do you want to drink the bottle of Captain Marmoset's Skill Tonic?",
          onYes: () => {
            setConfirm(null);
            const message = encounterDrink();
            showResult('Skill Tonic', message);
          },
        });
        break;
      }

      case 'Meet': {
        let message: string;
        if (type === EncounterType.CAPTAIN_AHAB) {
          message = 'Captain Ahab offers to teach you piloting tricks in exchange for your reflective shield. Do you accept?';
        } else if (type === EncounterType.CAPTAIN_CONRAD) {
          message = 'Captain Conrad offers to teach you engineering secrets in exchange for your military laser. Do you accept?';
        } else {
          message = 'Captain Huie offers to teach you trading tips in exchange for your military laser. Do you accept?';
        }
        setConfirm({
          title: 'Famous Captain',
          message,
          onYes: () => {
            setConfirm(null);
            const meetResult = encounterMeet();
            showResult('Training Completed', meetResult);
          },
        });
        break;
      }

      case 'Yield': {
        // Only Wild or the reactor on board asks for confirmation; saying
        // "No" keeps the encounter going (EncounterYieldButton, Encounter.c).
        if (carryingWild || carryingReactor) {
          setConfirm({
            title: 'Customs Police',
            message: carryingWild
              ? 'You have Jonathan Wild on board! Wild will be arrested, too. Do you surrender?'
              : 'You have an illegal Ion Reactor on board! They will destroy the reactor. Do you surrender?',
            onYes: () => {
              setConfirm(null);
              handleOutcome(encounterYield());
            },
            noEndsEncounter: false,
          });
        } else {
          handleOutcome(encounterYield());
        }
        break;
      }

      case 'Trade': {
        const offer = encounterTradeOffer();
        if (!offer) {
          showResult('Trade', 'The trader has nothing to trade.');
          break;
        }
        setTradeOffer(offer);
        setTradeQty(0);
        setModal('trade');
        break;
      }

      default: {
        // For any unhandled action, clear encounter and go back
        clearEncounter();
        navigation.goBack();
        break;
      }
    }
  };

  // --- Trade modal derived data ---
  const traderSells = encounterState?.type === EncounterType.TRADER_SELL;
  const tradeItem = tradeOffer ? tradeItems[tradeOffer.itemIndex] : null;
  const tradeSourceQty = tradeOffer
    ? traderSells
      ? opponent.cargo[tradeOffer.itemIndex]
      : playerShip.cargo[tradeOffer.itemIndex]
    : 0;
  const tradeMaxQty = tradeOffer
    ? traderSells
      ? Math.max(
          0,
          Math.min(
            tradeSourceQty,
            Math.floor(gameState.credits / tradeOffer.price),
            freeBays,
          ),
        )
      : tradeSourceQty
    : 0;
  const avgPaid =
    tradeOffer && !traderSells && tradeSourceQty > 0
      ? Math.floor(gameState.buyingPrice[tradeOffer.itemIndex] / tradeSourceQty)
      : 0;

  return (
    <ScreenContainer scrollable>
      {encounterState && (
        <View style={styles.content}>
          {/* Encounter header */}
          <RetroText size="lg" color={colors.red} bold center>
            {encounterState.opponentLabel}
          </RetroText>

          <View style={styles.opponentArt}>
            <ShipImage type={opponent.type} size={170} flip />
          </View>

          {/* Encounter description */}
          <NeonBorder color={colors.panelBorder} style={styles.textPanel}>
            <RetroText size="sm" color={colors.textPrimary}>
              {encounterState.encounterText}
            </RetroText>
            {encounterState.actionText.length > 0 && (
              <RetroText size="sm" color={colors.gold} style={styles.actionTextLine}>
                {encounterState.actionText}
              </RetroText>
            )}
          </NeonBorder>

          {/* Opponent ship info */}
          <NeonBorder color={colors.red} style={styles.shipPanel}>
            <RetroText size="sm" color={colors.red} bold>
              {encounterState.opponentLabel} - {opponentType.name}
            </RetroText>
            <View style={styles.barsContainer}>
              <ProgressBar
                value={opponent.hull}
                max={opponentMaxHull}
                color={opponent.hull > opponentMaxHull * 0.3 ? colors.hull : colors.danger}
                height={8}
                showLabel
                label="Hull"
              />
              {opponentMaxShields > 0 && (
                <View style={styles.barSpacing}>
                  <ProgressBar
                    value={opponentCurShields}
                    max={opponentMaxShields}
                    color={colors.shield}
                    height={8}
                    showLabel
                    label="Shields"
                  />
                </View>
              )}
            </View>
          </NeonBorder>

          {/* Player ship info */}
          <NeonBorder color={colors.cyan} style={styles.shipPanel}>
            <RetroText size="sm" color={colors.cyan} bold>
              Your Ship - {shipTypes[playerShip.type].name}
            </RetroText>
            <View style={styles.barsContainer}>
              <ProgressBar
                value={playerShip.hull}
                max={playerMaxHull}
                color={playerShip.hull > playerMaxHull * 0.3 ? colors.hull : colors.danger}
                height={8}
                showLabel
                label="Hull"
              />
              {playerMaxShields > 0 && (
                <View style={styles.barSpacing}>
                  <ProgressBar
                    value={playerCurShields}
                    max={playerMaxShields}
                    color={colors.shield}
                    height={8}
                    showLabel
                    label="Shields"
                  />
                </View>
              )}
            </View>
          </NeonBorder>

          {/* Action buttons */}
          <View style={styles.actionsContainer}>
            <RetroText size="xs" color={colors.textDim} style={styles.actionsLabel}>
              ACTIONS
            </RetroText>
            <View style={styles.actionsGrid}>
              {encounterState.actions.map((action) => (
                <View key={action} style={styles.actionButtonWrapper}>
                  <RetroButton
                    title={action}
                    onPress={() => handleAction(action)}
                    color={getActionColor(action)}
                    fullWidth
                  />
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* Confirmation modal (Attack / Flee / Submit / Bribe / Surrender /
          Board / Drink / Meet / Yield) */}
      <AlertModal
        visible={confirm != null}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        onClose={() => setConfirm(null)}
        buttons={[
          {
            text: 'Yes',
            onPress: () => confirm?.onYes(),
            color: colors.green,
          },
          {
            text: 'No',
            onPress: () => {
              const endsEncounter = confirm?.noEndsEncounter ?? true;
              setConfirm(null);
              if (endsEncounter) {
                endEncounter();
              }
            },
            color: colors.red,
          },
        ]}
      />

      {/* Plunder modal */}
      <Modal
        visible={plunderVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModal('none')}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalPanel}>
            <RetroText size="lg" color={colors.cyan} bold center>
              Plunder
            </RetroText>
            <View style={styles.modalBody}>
              <RetroText size="sm" color={colors.textSecondary} center>
                Empty cargo bays: {freeBays}
              </RetroText>
              {opponent.cargo.every((q) => q <= 0) && (
                <RetroText size="sm" color={colors.textDim} center style={styles.modalNote}>
                  Your victim has no cargo left.
                </RetroText>
              )}
              {opponent.cargo.map((qty, i) => {
                if (qty <= 0) return null;
                const max = Math.min(qty, freeBays);
                return (
                  <View key={i} style={styles.plunderRow}>
                    <View style={styles.plunderInfo}>
                      <RetroText size="sm" color={colors.textPrimary}>
                        {tradeItems[i].name}
                      </RetroText>
                      <RetroText size="xs" color={colors.textDim}>
                        {qty} available
                      </RetroText>
                    </View>
                    <QuantitySelector
                      value={Math.min(plunderAmounts[i], max)}
                      min={0}
                      max={max}
                      onChange={(v) => {
                        const next = [...plunderAmounts];
                        next[i] = v;
                        setPlunderAmounts(next);
                      }}
                    />
                    <View style={styles.plunderTake}>
                      <RetroButton
                        title="Take"
                        onPress={() => handlePlunderTake(i)}
                        color={colors.orange}
                        small
                        disabled={plunderAmounts[i] <= 0 || freeBays <= 0}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
            <RetroButton
              title="Done"
              onPress={endEncounter}
              color={colors.green}
              fullWidth
            />
          </View>
        </View>
      </Modal>

      {/* Trade modal */}
      <Modal
        visible={tradeVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModal('none')}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalPanel}>
            <RetroText size="lg" color={colors.cyan} bold center>
              Trade in Orbit
            </RetroText>
            {tradeOffer && tradeItem && (
              <View style={styles.modalBody}>
                <RetroText size="sm" color={colors.textPrimary} center>
                  {traderSells
                    ? `The trader wants to sell ${tradeItem.name} for ${tradeOffer.price.toLocaleString()} cr. each.`
                    : `The trader wants to buy ${tradeItem.name} and offers ${tradeOffer.price.toLocaleString()} cr. each.`}
                </RetroText>
                <RetroText size="xs" color={colors.textSecondary} center style={styles.modalNote}>
                  {traderSells
                    ? `The trader has ${tradeSourceQty} unit${tradeSourceQty === 1 ? '' : 's'} for sale. You can afford ${Math.floor(gameState.credits / tradeOffer.price)} unit${Math.floor(gameState.credits / tradeOffer.price) === 1 ? '' : 's'}.`
                    : `You have ${tradeSourceQty} unit${tradeSourceQty === 1 ? '' : 's'} available. You paid about ${avgPaid.toLocaleString()} cr. per unit.`}
                </RetroText>
                <View style={styles.tradeSelector}>
                  <QuantitySelector
                    value={Math.min(tradeQty, tradeMaxQty)}
                    min={0}
                    max={tradeMaxQty}
                    onChange={setTradeQty}
                    label={traderSells ? 'How many do you wish to buy?' : 'How many do you wish to sell?'}
                  />
                </View>
              </View>
            )}
            <View style={styles.modalButtonRow}>
              <View style={styles.modalButtonWrapper}>
                <RetroButton
                  title="Cancel"
                  onPress={endEncounter}
                  color={colors.textSecondary}
                  fullWidth
                />
              </View>
              <View style={styles.modalButtonWrapper}>
                <RetroButton
                  title="Deal"
                  onPress={() => {
                    if (!tradeOffer) return;
                    const qty = Math.min(tradeQty, tradeMaxQty);
                    setModal('none');
                    const message = encounterTradeExecute(
                      tradeOffer.itemIndex,
                      qty,
                      tradeOffer.price,
                    );
                    setTradeOffer(null);
                    showResult('Trade Completed', message);
                  }}
                  color={colors.green}
                  disabled={tradeMaxQty <= 0}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Result modal */}
      {resultModal}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  opponentArt: {
    alignItems: 'center',
    marginVertical: 4,
  },
  content: {
    paddingVertical: spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyButton: {
    marginTop: spacing.lg,
  },
  textPanel: {
    marginTop: spacing.md,
  },
  actionTextLine: {
    marginTop: spacing.sm,
  },
  shipPanel: {
    marginTop: spacing.md,
  },
  barsContainer: {
    marginTop: spacing.sm,
  },
  barSpacing: {
    marginTop: spacing.xs,
  },
  actionsContainer: {
    marginTop: spacing.lg,
  },
  actionsLabel: {
    marginBottom: spacing.sm,
    letterSpacing: 2,
  },
  actionsGrid: {
    gap: spacing.sm,
  },
  actionButtonWrapper: {
    // Each button takes full width
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.modalOverlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalPanel: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    borderRadius: 8,
    padding: 20,
    width: '100%',
    maxWidth: 340,
  },
  modalBody: {
    marginTop: 12,
    marginBottom: 20,
    gap: 10,
  },
  modalNote: {
    marginTop: 4,
  },
  plunderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plunderInfo: {
    flex: 1,
  },
  plunderTake: {
    minWidth: 56,
  },
  tradeSelector: {
    alignItems: 'center',
    marginTop: 8,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButtonWrapper: {
    flex: 1,
  },
});
