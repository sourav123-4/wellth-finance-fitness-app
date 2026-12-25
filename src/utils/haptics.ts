import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Light touch feedback. On Android this uses the system haptic patterns (no VIBRATE permission,
 * and they follow the phone's "touch feedback" setting); elsewhere the expo-haptics equivalents.
 * Never awaited and never throws: feedback must not get in the way of the action itself.
 */
function run(android: Haptics.AndroidHaptics, other: () => Promise<void>) {
  try {
    const p = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(android) : other();
    p?.catch?.(() => {});
  } catch {
    // no haptics on this device
  }
}

export const haptic = {
  /** Something saved or done. */
  success: () => run(Haptics.AndroidHaptics.Confirm, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something deleted or refused. */
  reject: () => run(Haptics.AndroidHaptics.Reject, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** A tab, chip or option picked. */
  select: () => run(Haptics.AndroidHaptics.Segment_Tick, () => Haptics.selectionAsync()),
  /** A gesture reached its point (a swipe opened). */
  gesture: () => run(Haptics.AndroidHaptics.Gesture_End, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
};
