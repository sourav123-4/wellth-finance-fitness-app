import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, StyleSheet, View } from 'react-native';
import { Text } from '../AppText';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { TouchableOpacity } from '../Touchable';
import { AppIcon } from '../AppIcon';
import { AppTheme, useAppTheme } from '../../theme/appTheme';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { BarcodeNotFoundError, lookupBarcode } from '../../services/packagedFood';
import type { FoodAnalysisResult } from '../../services/nutritionAiService';
import { LabelReading, LabelUnreadableError, readNutritionLabel } from '../../services/nutritionLabel';

/**
 * "Scan a packet barcode": opens the camera, reads the barcode on a packet of biscuits, chips or a
 * protein bar, and hands back its label nutrition for one serving. A packet that is not in the
 * database can have its nutrition label photographed instead; that reading is handed to `onLabel`
 * to check and save as one of the person's own foods.
 */
export function PacketScanButton({ onResult, onLabel, disabled, styles: parent }: {
  onResult: (result: FoodAnalysisResult) => void;
  onLabel: (reading: LabelReading) => void;
  disabled?: boolean;
  styles: { gallerySecondaryBtn: object; galleryBtnIconBox: object; galleryBtnTitle: object; galleryBtnSubtitle: object };
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'barcode' | 'label'>('barcode');
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);
  const camera = useRef<CameraView>(null);

  const start = async () => {
    const granted = permission?.granted || (await requestPermission()).granted;
    if (!granted) {
      Alert.alert('Camera Permission Required', 'Allow the camera in your phone settings to scan packet barcodes.');
      return;
    }
    handled.current = false;
    setMode('barcode');
    setOpen(true);
  };

  const photographLabel = () => {
    setMode('label');
    setOpen(true);
  };

  const takeLabel = async () => {
    if (busy || !camera.current) return;
    setBusy(true);
    try {
      const shot = await camera.current.takePictureAsync({ quality: 0.9 });
      if (!shot?.uri) throw new LabelUnreadableError();
      // Small print stays readable at 1600 px on the longer side.
      const context = ImageManipulator.manipulate(shot.uri);
      if (Math.max(shot.width, shot.height) > 1600) context.resize(shot.height > shot.width ? { height: 1600 } : { width: 1600 });
      const image = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
      if (!image.base64) throw new LabelUnreadableError();
      const reading = await readNutritionLabel(image.base64);
      setOpen(false);
      onLabel(reading);
    } catch (e) {
      if (e instanceof LabelUnreadableError) {
        Alert.alert('Could not read the label', 'Hold the phone closer so the Nutrition Information table fills the frame, in good light, and try again.');
      } else {
        setOpen(false);
        Alert.alert('Could not read the label', 'Check your internet and try again, or type the numbers under "My foods".');
      }
    } finally {
      setBusy(false);
    }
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
          'This barcode is not in the food database yet. Take a photo of the Nutrition Information on the packet, and it is saved as your own food to use any time.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Photograph the label', onPress: photographLabel },
          ],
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
            ref={camera}
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={busy || mode !== 'barcode' ? undefined : onScanned}
          />
          <View style={[styles.frame, mode === 'label' && styles.labelFrame]} pointerEvents="none" />
          <View style={styles.bottom}>
            {busy ? <ActivityIndicator color="#ffffff" /> : null}
            <Text style={styles.help}>
              {mode === 'label'
                ? busy ? 'Reading the label…' : 'Fit the Nutrition Information table in the frame'
                : busy ? 'Looking up the packet…' : 'Point at the barcode on the packet'}
            </Text>
            {mode === 'label' ? (
              <TouchableOpacity style={styles.shutter} onPress={takeLabel} disabled={busy} accessibilityLabel="Take photo of the label">
                <Text style={styles.shutterText}>Take photo</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setMode('label')} disabled={busy} accessibilityLabel="No barcode? Photograph the label">
                <Text style={styles.switchText}>No barcode? Photograph the label</Text>
              </TouchableOpacity>
            )}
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
    labelFrame: { top: '18%', height: '50%' },
    shutter: { backgroundColor: t.primary, paddingHorizontal: 36, paddingVertical: 14, borderRadius: 999 },
    shutterText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
    switchText: { color: '#ffffff', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline', textShadowColor: '#000000', textShadowRadius: 6 },
  });
