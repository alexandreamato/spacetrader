// =============================================================================
// Space Trader - AlertModal
// Modal dialog for confirmations and messages
// Modified by Alexandre Amato, 2026: ported from the original Palm OS C source to TypeScript for iOS.
// Licensed under the GNU GPL v2 with the App Store exception granted by Pieter Spronck (see LICENSE).
// =============================================================================

import React, { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors } from '../../theme';
import RetroButton from './RetroButton';
import RetroText from './RetroText';

// iOS can't present a modal while another one is still animating away: the
// second one silently never appears, which can leave a screen with no way
// forward (e.g. a confirmation followed by a result dialog). Modals that open
// right after another one closed wait for the dismissal to finish.
const DISMISS_ANIMATION_MS = 400;
let lastModalHiddenAt = 0;

/** Returns the `visible` value to pass to a <Modal>, serialized as above. */
export function useModalVisibility(visible: boolean): boolean {
  const [shown, setShown] = useState(false);
  const shownRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      if (shownRef.current) lastModalHiddenAt = Date.now();
      shownRef.current = false;
      setShown(false);
      return;
    }
    // Defer one tick so a modal hidden in the same render is accounted for.
    let timer = setTimeout(() => {
      const wait = Math.max(0, lastModalHiddenAt + DISMISS_ANIMATION_MS - Date.now());
      timer = setTimeout(() => {
        shownRef.current = true;
        setShown(true);
      }, wait);
    }, 0);
    return () => clearTimeout(timer);
  }, [visible]);

  // A modal unmounted while showing is dismissed too.
  useEffect(() => () => {
    if (shownRef.current) lastModalHiddenAt = Date.now();
  }, []);

  return shown;
}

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
  /** Extra content shown under the message (e.g. a quantity selector). */
  children?: React.ReactNode;
}

export default function AlertModal({
  visible,
  title,
  message,
  buttons,
  onClose,
  children,
}: Props) {
  // Long messages (arrest, escape pod) scroll instead of pushing the
  // buttons off small screens.
  const { height } = useWindowDimensions();
  const shown = useModalVisibility(visible);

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
      visible={shown}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.panel}>
          <RetroText size="lg" color={colors.cyan} bold center>
            {title}
          </RetroText>

          <ScrollView
            style={[styles.messageContainer, { maxHeight: height * 0.55 }]}
            contentContainerStyle={styles.messageContent}
            keyboardShouldPersistTaps="handled"
          >
            {message.length > 0 && (
              <RetroText size="md" color={colors.textPrimary} center>
                {message}
              </RetroText>
            )}
            {children}
          </ScrollView>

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
    flexGrow: 0,
  },
  messageContent: {
    gap: 12,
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
