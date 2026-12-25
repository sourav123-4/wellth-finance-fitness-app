import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, TextProps } from 'react-native';
import { Text } from './AppText';

/**
 * A number that counts to its new value (from 0 the first time) instead of jumping, e.g. the
 * Home balance after an entry is added. Only the text changes, so the layout never moves.
 */
export function CountUpText({
  value,
  format,
  duration = 650,
  ...textProps
}: TextProps & { value: number; format: (n: number) => string; duration?: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  const from = useRef(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const start = from.current;
    const target = value;
    if (start === target) {
      setShown(target);
      return;
    }
    progress.setValue(0);
    const id = progress.addListener(({ value: t }) => setShown(Math.round(start + (target - start) * t)));
    const anim = Animated.timing(progress, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    anim.start(({ finished }) => {
      if (finished) setShown(target);
    });
    from.current = target;
    return () => {
      anim.stop();
      progress.removeListener(id);
    };
  }, [value, duration, progress]);

  return (
    <Text {...textProps} accessibilityLabel={textProps.accessibilityLabel ?? format(value)}>
      {format(shown)}
    </Text>
  );
}
