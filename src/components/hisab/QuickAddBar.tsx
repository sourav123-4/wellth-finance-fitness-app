import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../AppText';
import { AppIcon } from '../AppIcon';
import { TouchableOpacity } from '../Touchable';
import type { AppTheme } from '../../theme/appTheme';
import { haptic } from '../../utils/haptics';

/** Examples shown while the box is focused and empty: tap one to fill the box. */
const EXAMPLES = ['350 groceries', '80 fish', '20 tea', '500 fuel', '1200 electricity bill'];

/**
 * The one Quick add used on Home and on the Hisab tab: a slim bar where you type or say an
 * entry ("350 groceries") and the amount and category are picked up.
 */
export function QuickAddBar({
  theme,
  value,
  onChangeText,
  onSave,
  isRecording,
  isTranscribing,
  onStartRecording,
  onStopRecording,
}: {
  theme: AppTheme;
  value: string;
  onChangeText: (text: string) => void;
  onSave: () => void;
  isRecording: boolean;
  isTranscribing: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const hasText = value.trim().length > 0;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.surface,
          borderColor: isRecording ? theme.danger : focused ? theme.primary : theme.borderSoft || theme.border,
        },
      ]}
    >
      <View style={styles.row}>
        <AppIcon name="spark" size={17} color={theme.primary} />
        <TextInput
          style={[styles.input, { color: theme.text }]}
          placeholder="Quick add, e.g. 350 groceries"
          placeholderTextColor={theme.subtle}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSave}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType="done"
          accessibilityLabel="Quick add an entry. Type the amount and what it was for."
        />

        <TouchableOpacity
          onPress={isRecording ? onStopRecording : onStartRecording}
          disabled={isTranscribing}
          style={[styles.micBtn, { backgroundColor: isRecording ? theme.danger : theme.primarySoft }]}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={isRecording ? 'Stop recording' : 'Say the entry'}
        >
          {isTranscribing ? (
            <ActivityIndicator size="small" color={theme.primary} />
          ) : (
            <AppIcon name="voice" size={16} color={isRecording ? '#ffffff' : theme.primary} />
          )}
        </TouchableOpacity>

        {hasText ? (
          <TouchableOpacity
            onPress={onSave}
            style={[styles.saveBtn, { backgroundColor: theme.primary }]}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Save entry"
          >
            <AppIcon name="check" size={14} color="#ffffff" />
            <Text style={styles.saveText}>Save</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {focused && !hasText ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="always"
        >
          {EXAMPLES.map(text => (
            <TouchableOpacity
              key={text}
              onPress={() => {
                haptic.select();
                onChangeText(text);
              }}
              style={[styles.chip, { backgroundColor: theme.primarySoft }]}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, { color: theme.primary }]}>{text}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderRadius: 16,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 8,
  },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 4,
  },
  saveText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 8,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
