import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { TouchableOpacity } from '../Touchable';
import { AppIcon } from '../AppIcon';
import { AppTheme, useAppTheme } from '../../theme/appTheme';
import { BarcodeNotFoundError, lookupBarcode } from '../../services/packagedFood';
import type { FoodAnalysisResult } from '../../services/nutritionAiService';

/**
 * "Scan a packet barcode": opens the camera, reads the barcode on a packet of biscuits, chips or a
 * protein bar, and hands back its label nutrition for one serving.
 */
export function PacketScanButton({ onResult, disabled, styles: parent }: {
  onResult: (result: FoodAnalysisResult) => void;
  disabled?: boolean;
  styles: { gallerySecondaryBtn: object; galleryBtnIconBox: object; galleryBtnTitle: object; galleryBtnSubtitle: object };
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);

  const start = async () => {
    const granted = permission?.granted || (await requestPermission()).granted;
    if (!granted) {
      Alert.alert('Camera Permission Required', 'Allow the camera in your phone settings to scan packet barcodes.');
      return;
    }
    handled.current = false;
    setOpen(true);
  };

  const onScanned = async ({ data }: { data: string }) => {
    if (handled.current || !data) return;
    handled.current = true;
    setBusy(true);
    try {
      const result = await lookupBarcode(data);
      setOpen(false);
      onResult(result);
    } catch (e) {
      setOpen(false);
      if (e instanceof BarcodeNotFoundError) {
        Alert.alert(
          'Packet not found',
          "This barcode is not in the food database yet. Type the food instead, or save it under \"My foods\" with the numbers from the label.",
        );
      } else {
        Alert.alert('Could not look it up', 'Check your internet and try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TouchableOpacity style={parent.gallerySecondaryBtn} onPress={start} activeOpacity={0.85} disabled={disabled}>
        <View style={parent.galleryBtnIconBox}>
          <AppIcon name="scan" size={18} color={theme.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={parent.galleryBtnTitle}>Scan a packet barcode</Text>
          <Text style={parent.galleryBtnSubtitle}>Biscuits, chips, drinks, protein bars: calories from the label</Text>
        </View>
        <AppIcon name="chevron-right" size={13} color={theme.subtle} />
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.screen}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={busy ? undefined : onScanned}
          />
          <View style={styles.frame} pointerEvents="none" />
          <View style={styles.bottom}>
            {busy ? <ActivityIndicator color="#ffffff" /> : null}
            <Text style={styles.help}>{busy ? 'Looking up the packet…' : 'Point at the barcode on the packet'}</Text>
            <TouchableOpacity style={styles.close} onPress={() => setOpen(false)} accessibilityLabel="Close barcode scanner">
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#000000' },
    frame: {
      position: 'absolute',
      left: '10%',
      right: '10%',
      top: '35%',
      height: 160,
      borderWidth: 3,
      borderColor: t.primary,
      borderRadius: 18,
    },
    bottom: { position: 'absolute', left: 0, right: 0, bottom: 48, alignItems: 'center', gap: 12 },
    help: { color: '#ffffff', fontSize: 15, fontWeight: '700', textShadowColor: '#000000', textShadowRadius: 6 },
    close: { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 999 },
    closeText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  });
