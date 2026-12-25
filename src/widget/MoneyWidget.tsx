'use no memo';
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatMoney } from '../utils/money';
import type { WidgetSnapshot } from './widgetSnapshot';

// Drawn by the launcher, not React Native: no hooks, only widget primitives.
const BG = '#231E6B';
const BORDER = '#3A3299';
const MUTED = '#C9C5FF';
const BUTTON = '#3A3299';

function Button({ label, uri, a11y }: { label: string; uri: string; a11y: string }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      accessibilityLabel={a11y}
      style={{ flex: 1, height: 40, borderRadius: 12, backgroundColor: BUTTON, justifyContent: 'center', alignItems: 'center' }}
    >
      <TextWidget text={label} style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }} />
    </FlexWidget>
  );
}

/**
 * Daily Hisab on the home screen: money left this month and spent today, with Add entry and
 * Voice buttons. `today` is the date it is drawn on; older numbers say when they are from.
 */
export function MoneyWidget({ snapshot, today }: { snapshot: WidgetSnapshot | null; today: string }) {
  let big = 'Open Daily Hisab';
  let line = 'Your numbers show here after you open the app';
  if (snapshot?.hidden) {
    big = 'Locked';
    line = 'App lock is on, so amounts stay hidden';
  } else if (snapshot) {
    big = formatMoney(snapshot.left, snapshot.currency);
    line =
      snapshot.day === today
        ? snapshot.spentToday > 0
          ? `Spent today ${formatMoney(snapshot.spentToday, snapshot.currency)}`
          : 'Nothing spent today'
        : 'Open the app to refresh';
  }

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel="Daily Hisab"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: BG,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: BORDER,
        padding: 14,
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ width: 'match_parent' }}>
        <TextWidget text="Available this month" style={{ fontSize: 12, fontWeight: '600', color: MUTED }} />
        <TextWidget text={big} maxLines={1} truncate="END" style={{ fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginTop: 2 }} />
        <TextWidget text={line} maxLines={1} truncate="END" style={{ fontSize: 12, fontWeight: '500', color: MUTED, marginTop: 2 }} />
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 8, marginTop: 10 }}>
        <Button label="+ Add entry" uri="dailyhisab://add" a11y="Add entry" />
        <Button label="Voice" uri="dailyhisab://voice" a11y="Add by voice" />
      </FlexWidget>
    </FlexWidget>
  );
}
