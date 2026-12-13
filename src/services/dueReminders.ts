import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { HisabState, Tab } from '../types';
import { buildReminderPlan, planFingerprint } from '../utils/reminderPlan';
import { moneyAlerts } from '../utils/moneyNudges';

const ENABLED_KEY = 'wellth.reminders.enabled.v1';
const FINGERPRINT_KEY = 'wellth.reminders.fingerprint.v1';
const ALERTS_SENT_KEY = 'wellth.moneyAlerts.sent.v1';
const CHANNEL_ID = 'dues';
/** Marks notifications this module owns, so it never cancels anything else. */
const SOURCE = 'wellth-dues';

let handlerInstalled = false;
let lastFingerprint: string | null = null;
let running: Promise<void> = Promise.resolve();

function installHandler() {
  if (handlerInstalled) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Due date reminders',
    description: 'EMI, SIP, card bill and Udhar reminders',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** null = the user has not chosen yet (reminders default on once permission is granted). */
export async function getRemindersEnabled(): Promise<boolean | null> {
  const raw = await AsyncStorage.getItem(ENABLED_KEY).catch(() => null);
  return raw === null ? null : raw === 'true';
}

/** Turns reminders on (asking for permission) or off. Resolves to the resulting state. */
export async function setRemindersEnabled(enabled: boolean): Promise<boolean> {
  if (!enabled) {
    await AsyncStorage.setItem(ENABLED_KEY, 'false');
    await cancelOwnReminders();
    return false;
  }
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  const granted = status === 'granted';
  await AsyncStorage.setItem(ENABLED_KEY, granted ? 'true' : 'false');
  lastFingerprint = null;
  await AsyncStorage.removeItem(FINGERPRINT_KEY).catch(() => undefined);
  return granted;
}

async function cancelOwnReminders() {
  const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    pending
      .filter(req => req.content.data?.source === SOURCE)
      .map(req => Notifications.cancelScheduledNotificationAsync(req.identifier).catch(() => undefined)),
  );
  lastFingerprint = '';
  await AsyncStorage.setItem(FINGERPRINT_KEY, '').catch(() => undefined);
}

async function sync(state: HisabState) {
  const enabled = await getRemindersEnabled();
  if (enabled === false) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;
  if (enabled === null) await AsyncStorage.setItem(ENABLED_KEY, 'true');

  const plan = buildReminderPlan(state);
  const fingerprint = planFingerprint(plan);
  if (lastFingerprint === null) lastFingerprint = await AsyncStorage.getItem(FINGERPRINT_KEY).catch(() => null);
  if (fingerprint === lastFingerprint) return;

  await ensureChannel();
  await cancelOwnReminders();
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { source: SOURCE, tab: r.tab } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL_ID },
    }).catch(() => undefined);
  }
  lastFingerprint = fingerprint;
  await AsyncStorage.setItem(FINGERPRINT_KEY, fingerprint).catch(() => undefined);
}

/**
 * Budget 80%/over and card-limit warnings, shown as soon as the data crosses the line. Each is
 * shown once (remembered on this phone), and only while reminders are on.
 */
async function alertNow(state: HisabState) {
  if ((await getRemindersEnabled()) === false) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;
  let sent: string[] = [];
  try {
    sent = JSON.parse((await AsyncStorage.getItem(ALERTS_SENT_KEY)) || '[]');
  } catch {
    sent = [];
  }
  const alerts = moneyAlerts(state, new Date(), new Set(sent));
  if (!alerts.length) return;
  await ensureChannel();
  for (const a of alerts) {
    await Notifications.scheduleNotificationAsync({
      identifier: a.id,
      content: { title: a.title, body: a.body, data: { source: SOURCE, tab: a.tab } },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    }).catch(() => undefined);
  }
  await AsyncStorage.setItem(ALERTS_SENT_KEY, JSON.stringify([...sent, ...alerts.map(a => a.id)].slice(-200))).catch(() => undefined);
}

/**
 * Reschedules the phone's due-date reminders from the current data. Calls are serialised and
 * a no-op when nothing relevant changed, so it is safe to call after every edit.
 */
export function syncDueReminders(state: HisabState) {
  if (Platform.OS === 'web') return;
  installHandler();
  running = running.then(() => sync(state)).then(() => alertNow(state)).catch(() => undefined);
}

/** Opens the matching tab when a reminder is tapped. Returns an unsubscribe function. */
export function onReminderTapped(open: (tab: Tab) => void) {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener(response => {
    const data = response.notification.request.content.data as { source?: string; tab?: Tab } | undefined;
    if (data?.source === SOURCE && data.tab) open(data.tab);
  });
  return () => sub.remove();
}
