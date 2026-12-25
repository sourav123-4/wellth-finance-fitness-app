import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { AppMode } from '../navigation/AppModeContext';

const BRAND: Record<AppMode, { name: string; tagline: string; emoji: string; colors: [string, string]; accent: string }> = {
  // Both apps share the Wellth purple; the second glow tells them apart.
  hisab: { name: 'Daily Hisab', tagline: 'Your money', emoji: '💰', colors: ['#2A2480', '#5B4FE9'], accent: '#38bdf8' },
  fitness: { name: 'TitanFit', tagline: 'Your fitness', emoji: '💪', colors: ['#2A2480', '#5B4FE9'], accent: '#34d399' },
};

/**
 * Plays a short branded cover when switching between Daily Hisab and TitanFit: the new app's
 * colour sweeps in, the screens swap underneath it, then it fades away. The person sees clearly
 * which app they are in, and the (heavier) first render of the other app happens behind it.
 */
export function AppSwitchTransition({
  mode,
  children,
}: {
  mode: AppMode;
  children: (shownMode: AppMode) => React.ReactNode;
}) {
  const [shownMode, setShownMode] = useState(mode);
  const [coverMode, setCoverMode] = useState<AppMode | null>(null);
  const [cover] = useState(() => new Animated.Value(0));
  const [content] = useState(() => new Animated.Value(1));
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const mountedAt = useRef(Date.now());
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (mode === shownMode) return;
    // The saved mode is restored just after launch: show it straight away, no animation.
    if (Date.now() - mountedAt.current < 1500) {
      setShownMode(mode);
      return;
    }
    running.current?.stop();
    setCoverMode(mode);
    cover.setValue(0);
    running.current = Animated.parallel([
      Animated.timing(cover, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(content, { toValue: 0.96, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    running.current.start(({ finished }) => {
      if (!finished) return;
      setShownMode(mode);
      // Give the new app a moment to lay out under the cover before revealing it.
      requestAnimationFrame(() => {
        content.setValue(1.03);
        running.current = Animated.parallel([
          Animated.timing(cover, { toValue: 0, duration: 320, delay: 140, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
          Animated.timing(content, { toValue: 1, duration: 360, delay: 140, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]);
        running.current.start(({ finished: done }) => done && setCoverMode(null));
      });
    });
    // shownMode is read only to skip no-op changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const brand = coverMode ? BRAND[coverMode] : null;

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.root, { transform: [{ scale: content }] }]}>{children(shownMode)}</Animated.View>
      {brand ? (
        <Animated.View pointerEvents="auto" style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: brand.colors[0], opacity: cover }]}>
          {/* Soft light from two corners, like the cards at the top of each screen */}
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id="switchGlowTop" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={brand.colors[1]} stopOpacity={0.95} />
                <Stop offset="1" stopColor={brand.colors[1]} stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="switchGlowBottom" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={brand.accent} stopOpacity={0.32} />
                <Stop offset="1" stopColor={brand.accent} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={width} cy={0} r={Math.max(width, 380)} fill="url(#switchGlowTop)" />
            <Circle cx={0} cy={height} r={Math.max(width * 0.9, 340)} fill="url(#switchGlowBottom)" />
          </Svg>
          <Animated.View
            style={[
              styles.badge,
              {
                transform: [
                  { scale: cover.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
                  { translateY: cover.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
                ],
              },
            ]}
          >
            <View style={styles.emojiTile}>
              <Text style={styles.emoji}>{brand.emoji}</Text>
            </View>
            <Text style={styles.name}>{brand.name}</Text>
            <Text style={styles.tagline}>{brand.tagline}</Text>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { alignItems: 'center' },
  emojiTile: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  emoji: { fontSize: 46 },
  name: { color: '#ffffff', fontSize: 30, fontWeight: '900', letterSpacing: 0.3 },
  tagline: { color: 'rgba(255,255,255,0.85)', fontSize: 15, fontWeight: '700', marginTop: 4 },
});
