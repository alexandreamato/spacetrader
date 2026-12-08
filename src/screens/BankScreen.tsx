// =============================================================================
// Space Trader - Bank Screen
// Interface for loans, repayment, and insurance management
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useState, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import ScreenContainer from '../components/layout/ScreenContainer';
import RetroText from '../components/common/RetroText';
import RetroButton from '../components/common/RetroButton';
import DataRow from '../components/common/DataRow';
import NeonBorder from '../components/common/NeonBorder';
import { colors, spacing } from '../theme';
import { useGameStore } from '../store/game-store';
import { maxLoanFromWorth, calculateInsurance } from '../engine/systems/banking';
import AlertModal from '../components/common/AlertModal';
import { formatCredits } from '../engine/utils';

// ---------------------------------------------------------------------------
// Quantity Selector sub-component
// ---------------------------------------------------------------------------

interface QuantitySelectorProps {
  value: number;
  onValueChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
}

function QuantitySelector({
  value,
  onValueChange,
  min,
  max,
  step = 100,
}: QuantitySelectorProps) {
  const decrease = () => {
    const next = Math.max(min, value - step);
    onValueChange(next);
  };
  const increase = () => {
    const next = Math.min(max, value + step);
    onValueChange(next);
  };
  const setToMax = () => {
    onValueChange(max);
  };

  return (
    <View style={qStyles.container}>
      <RetroButton title="-" onPress={decrease} small color={colors.textSecondary} disabled={value <= min} />
      <RetroText size="md" color={colors.textPrimary} bold style={qStyles.value}>
        {formatCredits(value)}
      </RetroText>
      <RetroButton title="+" onPress={increase} small color={colors.textSecondary} disabled={value >= max} />
      <RetroButton title="Max" onPress={setToMax} small color={colors.cyan} disabled={max <= 0} />
    </View>
  );
}

const qStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  value: {
    flex: 1,
    textAlign: 'center',
  },
});

// ---------------------------------------------------------------------------
// Bank Screen
// ---------------------------------------------------------------------------

export default function BankScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { gameState, getLoan, payBack, getCurrentWorth, setInsurance } = useGameStore();
  const [confirmStop, setConfirmStop] = useState(false);

  const [loanAmount, setLoanAmount] = useState(0);
  const [payAmount, setPayAmount] = useState(0);

  const maxLoanAvailable = useMemo(() => {
    if (!gameState) return 0;
    const curWorth = getCurrentWorth();
    const maxTotal = maxLoanFromWorth(gameState.policeRecordScore, curWorth);
    return Math.max(0, maxTotal - gameState.debt);
  }, [gameState, getCurrentWorth]);

  if (!gameState) {
    return (
      <ScreenContainer>
        <RetroText color={colors.textSecondary} center>
          No active game
        </RetroText>
      </ScreenContainer>
    );
  }

  const maxPayBack = Math.min(gameState.credits, gameState.debt);

  const handleGetLoan = () => {
    if (loanAmount > 0) {
      getLoan(loanAmount);
      setLoanAmount(0);
    }
  };

  const handlePayBack = () => {
    if (payAmount > 0) {
      payBack(payAmount);
      setPayAmount(0);
    }
  };

  return (
    <ScreenContainer scrollable>
      <RetroText size="title" color={colors.cyan} bold center style={styles.title}>
        Bank
      </RetroText>

      {/* Current Financials */}
      <NeonBorder color={colors.green} style={styles.financialBox}>
        <RetroText size="sm" color={colors.textSecondary} center>
          Current Credits
        </RetroText>
        <RetroText size="xl" color={colors.green} bold center>
          {formatCredits(gameState.credits)}
        </RetroText>
      </NeonBorder>

      {gameState.debt > 0 && (
        <NeonBorder color={colors.red} style={styles.financialBox}>
          <RetroText size="sm" color={colors.textSecondary} center>
            Current Debt
          </RetroText>
          <RetroText size="xl" color={colors.red} bold center>
            {formatCredits(gameState.debt)}
          </RetroText>
        </NeonBorder>
      )}

      <DataRow
        label="Max Loan Available"
        value={formatCredits(maxLoanAvailable)}
        valueColor={colors.gold}
      />

      {/* Get Loan Section */}
      <View style={styles.section}>
        <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
          Get Loan
        </RetroText>
        {maxLoanAvailable > 0 ? (
          <>
            <QuantitySelector
              value={loanAmount}
              onValueChange={setLoanAmount}
              min={0}
              max={maxLoanAvailable}
              step={100}
            />
            <RetroButton
              title={`Borrow ${formatCredits(loanAmount)}`}
              onPress={handleGetLoan}
              color={colors.gold}
              fullWidth
              disabled={loanAmount <= 0}
            />
          </>
        ) : (
          <RetroText size="sm" color={colors.textDim}>
            {gameState.debt > 0
              ? 'You already have the maximum loan.'
              : 'No loans available at this time.'}
          </RetroText>
        )}
      </View>

      {/* Pay Back Section */}
      {gameState.debt > 0 && (
        <View style={styles.section}>
          <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
            Pay Back Loan
          </RetroText>
          {maxPayBack > 0 ? (
            <>
              <QuantitySelector
                value={payAmount}
                onValueChange={setPayAmount}
                min={0}
                max={maxPayBack}
                step={100}
              />
              <RetroButton
                title={`Pay ${formatCredits(payAmount)}`}
                onPress={handlePayBack}
                color={colors.green}
                fullWidth
                disabled={payAmount <= 0}
              />
            </>
          ) : (
            <RetroText size="sm" color={colors.textDim}>
              You don't have enough credits to pay back.
            </RetroText>
          )}
        </View>
      )}

      {/* Insurance Section */}
      <View style={styles.section}>
        <RetroText size="lg" color={colors.cyan} bold style={styles.sectionTitle}>
          Insurance
        </RetroText>
        {gameState.insurance ? (
          <NeonBorder color={colors.blue} style={styles.insuranceBox}>
            <DataRow label="Status" value="Active" valueColor={colors.green} />
            <DataRow
              label="No-Claim Discount"
              value={`${Math.min(gameState.noClaim, 90)}%`}
              valueColor={colors.gold}
            />
            <DataRow
              label="Cost per day"
              value={formatCredits(
                calculateInsurance(gameState.ship, gameState.noClaim, gameState.scarabStatus),
              )}
              valueColor={colors.orange}
            />
            <RetroText size="xs" color={colors.textDim} style={styles.insuranceNote}>
              Your no-claim discount increases by 1% each day without a claim, up to 90%.
            </RetroText>
            <View style={styles.insuranceButton}>
              <RetroButton
                title="Stop Insurance"
                onPress={() => setConfirmStop(true)}
                color={colors.red}
                small
              />
            </View>
          </NeonBorder>
        ) : (
          <NeonBorder color={colors.panelBorder} style={styles.insuranceBox}>
            <RetroText size="sm" color={colors.textSecondary}>
              {gameState.escapePod
                ? 'Insurance pays for your ship if it is destroyed and you escape in your escape pod.'
                : 'You need an escape pod (sold at the shipyard) before you can buy insurance.'}
            </RetroText>
            {gameState.escapePod && (
              <>
                <DataRow
                  label="Cost per day"
                  value={formatCredits(
                    calculateInsurance(gameState.ship, gameState.noClaim, gameState.scarabStatus),
                  )}
                  valueColor={colors.orange}
                />
                <View style={styles.insuranceButton}>
                  <RetroButton
                    title="Buy Insurance"
                    onPress={() => setInsurance(true)}
                    color={colors.green}
                    small
                  />
                </View>
              </>
            )}
          </NeonBorder>
        )}
      </View>

      <AlertModal
        visible={confirmStop}
        title="Stop Insurance"
        message="Do you really wish to stop your insurance? You will lose your no-claim discount."
        onClose={() => setConfirmStop(false)}
        buttons={[
          { text: 'No', onPress: () => setConfirmStop(false), color: colors.textSecondary },
          {
            text: 'Yes',
            onPress: () => {
              setConfirmStop(false);
              setInsurance(false);
            },
            color: colors.red,
          },
        ]}
      />

      {/* Back Button */}
      <View style={styles.backButton}>
        <RetroButton
          title="Back"
          onPress={() => navigation.goBack()}
          color={colors.textSecondary}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  insuranceButton: {
    marginTop: spacing.sm,
    alignItems: 'flex-start',
  },
  title: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  financialBox: {
    marginBottom: spacing.md,
  },
  section: {
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    marginBottom: spacing.sm,
  },
  insuranceBox: {
    marginTop: spacing.sm,
  },
  insuranceNote: {
    marginTop: spacing.sm,
  },
  backButton: {
    marginTop: spacing.xl,
    marginBottom: spacing.xxl,
    alignItems: 'center',
  },
});
