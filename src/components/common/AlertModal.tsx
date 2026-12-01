// =============================================================================
// Space Trader - AlertModal
// Modal dialog for confirmations and messages
// =============================================================================

import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import RetroButton from './RetroButton';
import RetroText from './RetroText';

interface AlertButton {
  text: string;
  onPress: () => void;
  color?: string;
}

interface Props {
  visible: boolean;
  title: string;
  message: string;
  buttons?: AlertButton[];
  onClose?: () => void;
}

export default function AlertModal({
  visible,
  title,
  message,
  buttons,
  onClose,
}: Props) {
  const resolvedButtons: AlertButton[] =
    buttons && buttons.length > 0
      ? buttons
      : [
          {
            text: 'OK',
            onPress: () => onClose?.(),
          },
        ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.panel}>
          <RetroText size="lg" color={colors.cyan} bold center>
            {title}
          </RetroText>

          <View style={styles.messageContainer}>
            <RetroText size="md" color={colors.textPrimary} center>
              {message}
            </RetroText>
          </View>

          <View style={styles.buttonRow}>
            {resolvedButtons.map((btn, index) => (
              <View key={index} style={styles.buttonWrapper}>
                <RetroButton
                  title={btn.text}
                  onPress={btn.onPress}
                  color={btn.color ?? colors.cyan}
                  small
                />
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.modalOverlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  panel: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    borderRadius: 8,
    padding: 20,
    width: '100%',
    maxWidth: 340,
  },
  messageContainer: {
    marginTop: 12,
    marginBottom: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  buttonWrapper: {
    flex: 1,
  },
});
