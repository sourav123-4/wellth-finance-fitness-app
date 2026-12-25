import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, StyleProp, View, ViewStyle } from 'react-native';
import { FrameScrollContext } from '../../navigation/frameScroll';

type GroupBox = { y: number; height: number };
type Measurable = { measureLayout?: (node: unknown, onSuccess: (x: number, y: number) => void, onFail?: () => void) => void };

/**
 * Pins each day heading to the top of the page while that day's entries are on screen, until the
 * next day pushes it away (like the letters in a contacts list).
 *
 * The Hisab page scrolls inside the app frame together with the other pages, so a normal sticky
 * header is not possible. Instead the list measures where each day sits in the page (only when
 * layout changes) and the heading moves with the frame's scroll on the native thread.
 */
export function useStickyDays() {
  const frame = useContext(FrameScrollContext);
  const listRef = useRef<View>(null);
  const [listTop, setListTop] = useState<number | null>(null);
  const [boxes, setBoxes] = useState<Record<string, GroupBox>>({});
  const [headerHeight, setHeaderHeight] = useState(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const measureList = useCallback(() => {
    const content = frame?.getContentNode();
    const list = listRef.current as unknown as Measurable | null;
    if (!content || !list?.measureLayout) return;
    list.measureLayout(
      content,
      (_x, y) => setListTop(prev => (prev !== null && Math.abs(prev - y) < 0.5 ? prev : y)),
      () => {},
    );
  }, [frame]);

  // Measure now, and again once the page's slide-in animation has settled.
  const onListLayout = useCallback(() => {
    measureList();
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(measureList, 260);
  }, [measureList]);

  useEffect(
    () => () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    [],
  );

  const onGroupLayout = useCallback((key: string, e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    setBoxes(prev => {
      const old = prev[key];
      if (old && Math.abs(old.y - y) < 0.5 && Math.abs(old.height - height) < 0.5) return prev;
      return { ...prev, [key]: { y, height } };
    });
  }, []);

  const onHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setHeaderHeight(prev => (Math.abs(prev - h) < 0.5 ? prev : h));
  }, []);

  /** Scroll offsets between which a day's heading stays pinned, or null until measured. */
  const pinRange = useCallback(
    (key: string): [number, number] | null => {
      const box = boxes[key];
      if (!frame || listTop === null || !box || !headerHeight) return null;
      const start = listTop + box.y;
      const end = start + box.height - headerHeight;
      return end > start ? [start, end] : null;
    },
    [boxes, frame, headerHeight, listTop],
  );

  return { scrollY: frame?.scrollY ?? null, listRef, onListLayout, onGroupLayout, onHeaderLayout, pinRange };
}

/** A day heading that follows the page scroll between `range[0]` and `range[1]`. */
export const StickyDayHeader = React.memo(function StickyDayHeader({
  scrollY,
  range,
  style,
  onLayout,
  children,
}: {
  scrollY: Animated.Value | null;
  range: [number, number] | null;
  style?: StyleProp<ViewStyle>;
  onLayout?: (e: LayoutChangeEvent) => void;
  children: React.ReactNode;
}) {
  const start = range ? range[0] : 0;
  const end = range ? range[1] : 0;
  const translateY = useMemo(
    () =>
      scrollY && end > start
        ? scrollY.interpolate({ inputRange: [start, end], outputRange: [0, end - start], extrapolate: 'clamp' })
        : 0,
    [scrollY, start, end],
  );
  return (
    <Animated.View onLayout={onLayout} style={[style, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
});
