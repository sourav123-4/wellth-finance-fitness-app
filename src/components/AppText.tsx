import React from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput } from 'react-native';
import type { TextInputProps, TextProps } from 'react-native';

/**
 * The app font. "Inter" is embedded at build time by the expo-font config plugin (app.json) as
 * one family with a file per weight, so `fontWeight` picks the matching Inter file.
 */
export const APP_FONT = 'Inter';

const base = StyleSheet.create({ font: { fontFamily: APP_FONT } });

/**
 * Text follows the phone's font size setting up to 1.3×, then stops growing. Past that, cards,
 * amounts and tab labels break apart (words split mid-way, rows run together). A screen can still
 * pass its own maxFontSizeMultiplier.
 */
export const MAX_FONT_SCALE = 1.3;

/** React Native's Text in the app font. A fontFamily in `style` still wins. */
export const Text = React.forwardRef<RNText, TextProps>(function Text({ style, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest }, ref) {
  return <RNText ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={[base.font, style]} />;
});
// Same name as the component on purpose, so `useRef<Text>` keeps working after the import swap.
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type Text = RNText;

/** React Native's TextInput in the app font. */
export const TextInput = React.forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest },
  ref,
) {
  return <RNTextInput ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={[base.font, style]} />;
});
// Same name as the component on purpose, so `useRef<TextInput>` keeps working after the import swap.
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type TextInput = RNTextInput;
