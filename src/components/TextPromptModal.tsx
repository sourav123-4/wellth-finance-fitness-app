import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from './AppText';
import { TouchableOpacity } from './Touchable';
import { KeyboardAvoidingView } from './KeyboardAvoidingView';
import { useAppTheme } from '../theme/appTheme';

/**
 * Asks for a line of text, such as a password (Android has no built-in prompt). With `confirm`,
 * the text is typed twice and must match. Mounted fresh each time it opens. When onSubmit returns
 * a promise (a slow password check), the buttons wait with `busyLabel` until it settles.
 */
export function TextPromptModal({
  title,
  message,
  placeholder,
  confirmLabel,
  secure = false,
  confirm = false,
  minLength = 1,
  busyLabel = 'Please wait…',
  onSubmit,
  onClose,
}: {
  title: string;
  message?: string;
  placeholder: string;
  confirmLabel: string;
  secure?: boolean;
  confirm?: boolean;
  minLength?: number;
  busyLabel?: string;
  onSubmit: (text: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const [text, setText] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const short = text.length < minLength;
  const mismatch = confirm && again.length > 0 && again !== text;
  const ok = !busy && !short && (!confirm || again === text);
  const submit = () => {
    const pending = onSubmit(text);
    if (!pending) return;
    setBusy(true);
    // The modal may already be closed by onSubmit; setState after unmount is a no-op.
    pending.finally(() => setBusy(false));
  };
  const close = () => { if (!busy) onClose(); };
  const input = [styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }];
  return (
    <Modal visible transparent statusBarTranslucent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Pressable style={styles.backdrop} onPress={close} />
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {message ? <Text style={[styles.message, { color: theme.muted }]}>{message}</Text> : null}
          <TextInput value={text} onChangeText={setText} placeholder={placeholder} placeholderTextColor={theme.subtle} secureTextEntry={secure}
            autoCapitalize="none" autoCorrect={false} autoFocus style={input} accessibilityLabel={placeholder} />
          {confirm ? (
            <TextInput value={again} onChangeText={setAgain} placeholder="Type it again" placeholderTextColor={theme.subtle} secureTextEntry={secure}
              autoCapitalize="none" autoCorrect={false} style={input} accessibilityLabel="Type it again" />
          ) : null}
          {minLength > 1 && text.length > 0 && short ? <Text style={[styles.message, { color: theme.warning }]}>At least {minLength} characters.</Text> : null}
          {mismatch ? <Text style={[styles.message, { color: theme.danger }]}>The two do not match.</Text> : null}
          <View style={styles.actions}>
            <TouchableOpacity disabled={busy} onPress={close} style={[styles.btn, { backgroundColor: theme.surfaceAlt, opacity: busy ? 0.5 : 1 }]}>
              <Text style={[styles.btnText, { color: theme.text }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={!ok} onPress={submit} style={[styles.btn, styles.busyRow, { backgroundColor: theme.primary, opacity: ok || busy ? 1 : 0.5 }]} accessibilityLabel={busy ? busyLabel : confirmLabel}>
              {busy ? <ActivityIndicator size="small" color="#ffffff" /> : null}
              <Text style={[styles.btnText, { color: '#ffffff' }]}>{busy ? busyLabel : confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 24 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 10 },
  title: { fontSize: 17, fontWeight: '800' },
  message: { fontSize: 13, lineHeight: 18 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  busyRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  btnText: { fontSize: 14.5, fontWeight: '800' },
});
