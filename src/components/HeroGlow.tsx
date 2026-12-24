import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useAppTheme } from '../theme/appTheme';

let glowCount = 0;

/**
 * Soft light in the top-right and bottom-left corners of a dark hero card. Put it first inside the
 * card; it fills the card, ignores touches and clips itself to `radius` (the card's corner radius
 * minus its border), so the card can keep its shadow.
 */
export function HeroGlow({ accent = '#FF8A65', radius = 0 }: { accent?: string; radius?: number }) {
  const theme = useAppTheme();
  const [id] = useState(() => `heroGlow${(glowCount += 1)}`);
  // Drawn at the measured size: percent sizes in the SVG would leave out the card's padding.
  const [box, setBox] = useState({ w: 0, h: 0 });
  return (
    <View
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
      pointerEvents="none"
      onLayout={e => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== box.w || height !== box.h) setBox({ w: width, h: height });
      }}
    >
      {box.w > 0 ? (
        <Svg width={box.w} height={box.h}>
          <Defs>
            <RadialGradient id={`${id}Top`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={theme.primary} stopOpacity={0.85} />
              <Stop offset="1" stopColor={theme.primary} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`${id}Bottom`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={accent} stopOpacity={0.22} />
              <Stop offset="1" stopColor={accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={box.w * 0.96} cy={0} r={200} fill={`url(#${id}Top)`} />
          <Circle cx={0} cy={box.h} r={170} fill={`url(#${id}Bottom)`} />
        </Svg>
      ) : null}
    </View>
  );
}
