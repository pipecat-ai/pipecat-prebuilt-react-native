import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';

type Props = {
  onScanned: (code: string) => void;
  onCancel: () => void;
};

/** The camera, reading the first QR code it sees. */
export function QRScanner({ onScanned, onCancel }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  // The camera keeps reporting a code while it's in view.
  const scanned = useRef(false);

  useEffect(() => {
    if (permission?.status === 'undetermined') requestPermission();
  }, [permission?.status, requestPermission]);

  const content = !permission ? null : permission.granted ? (
    <CameraView
      style={StyleSheet.absoluteFill}
      facing="back"
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={({ data }) => {
        if (scanned.current) return;
        scanned.current = true;
        onScanned(data);
      }}
    />
  ) : (
    <View style={styles.message}>
      <Text style={styles.messageText}>
        {"Scanning a bot's QR code needs the camera."}
      </Text>
      {permission.canAskAgain && (
        <Pressable
          onPress={requestPermission}
          style={[styles.allow, { backgroundColor: theme.accent }]}
        >
          <Text style={[styles.allowText, { color: theme.onAccent }]}>
            Allow camera
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {content}
      <View
        style={[styles.frame, { top: insets.top + 120 }]}
        pointerEvents="none"
      />
      <Text style={[styles.hint, { top: insets.top + 72 }]}>
        {"Point the camera at the QR code the bot's runner prints."}
      </Text>
      <Pressable
        onPress={onCancel}
        style={[styles.cancel, { bottom: insets.bottom + 24 }]}
        accessibilityRole="button"
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  frame: {
    position: 'absolute',
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  hint: {
    position: 'absolute',
    left: 32,
    right: 32,
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  messageText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
  allow: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  allowText: {
    fontSize: 16,
    fontWeight: '600',
  },
  cancel: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  cancelText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
