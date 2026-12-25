import React from 'react';
import type { Animated } from 'react-native';

/**
 * The money app's page scroll, shared with the pages inside it so a page can pin part of itself
 * (the Hisab day headings) while the whole page scrolls as one.
 */
export type FrameScroll = {
  /** How far the page is scrolled, updated on the native thread. */
  scrollY: Animated.Value;
  /** The scroll content's host view, to measure where something sits inside the page. */
  getContentNode: () => unknown;
};

export const FrameScrollContext = React.createContext<FrameScroll | null>(null);
