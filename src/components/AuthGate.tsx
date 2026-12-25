import { StatusBar } from 'expo-status-bar';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
  useWindowDimensions,
} from 'react-native';
import { Text, TextInput } from './AppText';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TouchableOpacity } from './Touchable';
import { KeyboardAvoidingView } from './KeyboardAvoidingView';
import { AuthMode } from '../types';
import { useAppTheme } from '../theme/appTheme';
import { AppIcon, IconName } from './AppIcon';
import { HeroGlow } from './HeroGlow';

/** Passed as `error` after a reset email goes out; shown as good news instead of an error. */
export const RESET_EMAIL_SENT = 'Password reset email sent. Check your inbox.';

const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'hisab', label: 'Daily hisab' },
  { icon: 'invest', label: 'Investments' },
  { icon: 'dumbbell', label: 'Workouts' },
];

/** Google's four-colour "G", as its sign-in button guidelines ask for. */
function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

type Field = 'name' | 'email' | 'password';

export function AuthGate({
  mode,
  setMode,
  form,
  setForm,
  busy,
  error,
  googleDisabled,
  onEmailAuth,
  onGoogle,
  onReset,
  onLocal,
  clearError,
}: {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  form: { name: string; email: string; password: string };
  setForm: (form: { name: string; email: string; password: string }) => void;
  busy: boolean;
  error: string;
  googleDisabled: boolean;
  onEmailAuth: () => void;
  onGoogle: () => void;
  onReset: () => void;
  onLocal: () => void;
  clearError: () => void;
}) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<Field | null>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const isSmall = height < 720;
  const register = mode === 'register';
  const notice = error === RESET_EMAIL_SENT;

  const switchMode = (next: AuthMode) => {
    if (next === mode) return;
    clearError();
    setMode(next);
  };

  const fieldStyle = (field: Field) => [
    styles.inputField,
    {
      backgroundColor: theme.input,
      borderColor: focused === field ? theme.primary : theme.border,
    },
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.bg }]}
    >
      {/* The band at the top is dark in every theme. */}
      <StatusBar style="light" />
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 20, 28) }]}
          keyboardDismissMode="none"
          keyboardShouldPersistTaps="always"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand band */}
          <View
            style={[
              styles.hero,
              {
                backgroundColor: theme.hero,
                paddingTop: insets.top + (isSmall ? 18 : 30),
                paddingBottom: isSmall ? 56 : 70,
              },
            ]}
          >
            <HeroGlow accent="#38bdf8" />
            <View style={styles.brandRow}>
              <View style={styles.logoBox}>
                <Image source={require('../../assets/app_logo.png')} style={styles.logoImage} resizeMode="cover" />
              </View>
              <View>
                <Text style={styles.brandName}>Wellth</Text>
                <Text style={styles.brandTagline}>Money and fitness in one app</Text>
              </View>
            </View>

            <Text style={[styles.heading, isSmall && styles.headingCompact]} accessibilityRole="header">
              {register ? 'Create your account' : 'Welcome back'}
            </Text>
            <Text style={styles.subheading}>
              {register
                ? 'Your records back up to your account, so a new phone or a reinstall never loses them.'
                : 'Sign in to back up your records and open them on any phone.'}
            </Text>

            {isSmall ? null : (
              <View style={styles.featureRow}>
                {FEATURES.map(feature => (
                  <View key={feature.label} style={styles.featurePill}>
                    <AppIcon name={feature.icon} size={13} color="#ffffff" />
                    <Text style={styles.featureText}>{feature.label}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Form card, pulled up over the band */}
          <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}>
            <View style={[styles.segment, { backgroundColor: theme.surfaceAlt }]} accessibilityRole="tablist">
              {(['login', 'register'] as AuthMode[]).map(option => {
                const active = mode === option;
                return (
                  <TouchableOpacity
                    key={option}
                    onPress={() => switchMode(option)}
                    activeOpacity={0.8}
                    style={[styles.segmentItem, active && [styles.segmentItemActive, { backgroundColor: theme.surface }]]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.segmentText, { color: active ? theme.primary : theme.muted }]}>
                      {option === 'login' ? 'Sign in' : 'Create account'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {error ? (
              <View
                style={[
                  styles.messageBox,
                  notice
                    ? { backgroundColor: theme.successSoft, borderColor: theme.success }
                    : { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
                ]}
                accessibilityLiveRegion="polite"
              >
                <AppIcon name={notice ? 'mail' : 'bell'} size={15} color={notice ? theme.success : theme.danger} />
                <Text style={[styles.messageText, { color: notice ? theme.success : theme.danger }]}>{error}</Text>
              </View>
            ) : null}

            {register ? (
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.muted }]}>Your name</Text>
                <View style={fieldStyle('name')}>
                  <AppIcon name="user" size={17} color={focused === 'name' ? theme.primary : theme.subtle} />
                  <TextInput
                    value={form.name}
                    onChangeText={val => setForm({ ...form, name: val })}
                    placeholder="Enter your name"
                    placeholderTextColor={theme.subtle}
                    style={[styles.textInput, { color: theme.text }]}
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="next"
                    onFocus={() => setFocused('name')}
                    onBlur={() => setFocused(null)}
                    onSubmitEditing={() => emailRef.current?.focus()}
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: theme.muted }]}>Email</Text>
              <View style={fieldStyle('email')}>
                <AppIcon name="mail" size={17} color={focused === 'email' ? theme.primary : theme.subtle} />
                <TextInput
                  ref={emailRef}
                  value={form.email}
                  onChangeText={val => setForm({ ...form, email: val })}
                  placeholder="Enter your email"
                  placeholderTextColor={theme.subtle}
                  style={[styles.textInput, { color: theme.text }]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  returnKeyType="next"
                  onFocus={() => setFocused('email')}
                  onBlur={() => setFocused(null)}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.inputLabel, { color: theme.muted, marginBottom: 0 }]}>Password</Text>
                {register ? null : (
                  <TouchableOpacity onPress={onReset} disabled={busy} activeOpacity={0.7} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Text style={[styles.forgotText, { color: theme.primary }]}>Forgot password?</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={fieldStyle('password')}>
                <AppIcon name="lock" size={17} color={focused === 'password' ? theme.primary : theme.subtle} />
                <TextInput
                  ref={passwordRef}
                  value={form.password}
                  onChangeText={val => setForm({ ...form, password: val })}
                  placeholder={register ? 'At least 6 characters' : 'Enter your password'}
                  placeholderTextColor={theme.subtle}
                  secureTextEntry={!showPassword}
                  style={[styles.textInput, { color: theme.text }]}
                  autoCapitalize="none"
                  autoComplete={register ? 'new-password' : 'current-password'}
                  returnKeyType="go"
                  onFocus={() => setFocused('password')}
                  onBlur={() => setFocused(null)}
                  onSubmitEditing={onEmailAuth}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                  activeOpacity={0.7}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <AppIcon name={showPassword ? 'eye-off' : 'eye'} size={18} color={theme.subtle} />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={onEmailAuth}
              disabled={busy}
              style={[styles.submitButton, { backgroundColor: theme.primary, shadowColor: theme.primary, opacity: busy ? 0.75 : 1 }]}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {busy ? <ActivityIndicator size="small" color={theme.primaryText} /> : null}
              <Text style={[styles.submitButtonText, { color: theme.primaryText }]}>
                {busy ? 'Please wait…' : register ? 'Create Account' : 'Sign In'}
              </Text>
              {busy ? null : <AppIcon name="arrow-right" size={16} color={theme.primaryText} />}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              <Text style={[styles.dividerText, { color: theme.subtle }]}>or</Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            </View>

            <TouchableOpacity
              onPress={onGoogle}
              disabled={busy || googleDisabled}
              style={[
                styles.googleButton,
                { backgroundColor: theme.surface, borderColor: theme.border, opacity: busy || googleDisabled ? 0.6 : 1 },
              ]}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <GoogleMark />
              <Text style={[styles.googleButtonText, { color: theme.text }]}>Continue with Google</Text>
            </TouchableOpacity>
          </View>

          {/* No account: everything stays on this phone */}
          <TouchableOpacity
            onPress={onLocal}
            style={[styles.localCard, { backgroundColor: theme.surface, borderColor: theme.borderSoft }]}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Continue in offline mode. Your records stay on this phone only."
          >
            <View style={[styles.localIcon, { backgroundColor: theme.surfaceAlt }]}>
              <AppIcon name="shield-check" size={18} color={theme.muted} />
            </View>
            <View style={styles.localTextCol}>
              <Text style={[styles.localTitle, { color: theme.text }]}>Continue in offline mode</Text>
              <Text style={[styles.localHint, { color: theme.subtle }]}>Your records stay on this phone only</Text>
            </View>
            <AppIcon name="chevron-right" size={14} color={theme.subtle} />
          </TouchableOpacity>
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    paddingHorizontal: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    padding: 3,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 11,
  },
  brandName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandTagline: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 1,
  },
  heading: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 30,
  },
  headingCompact: {
    fontSize: 25,
    marginTop: 20,
  },
  subheading: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    maxWidth: 330,
  },
  featureRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  featureText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    marginTop: -38,
    marginHorizontal: 18,
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 11,
  },
  segmentItemActive: {
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  messageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 14,
  },
  messageText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 7,
  },
  inputField: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    height: '100%',
  },
  eyeButton: {
    padding: 4,
  },
  forgotText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  submitButton: {
    flexDirection: 'row',
    gap: 8,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  submitButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  googleButton: {
    flexDirection: 'row',
    gap: 10,
    height: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  localCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 18,
    marginTop: 14,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  localIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  localTextCol: {
    flex: 1,
  },
  localTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  localHint: {
    fontSize: 12,
    marginTop: 2,
  },
});
