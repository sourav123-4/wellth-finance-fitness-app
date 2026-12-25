import React from 'react';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { MoneyWidget } from './MoneyWidget';
import { MONEY_WIDGET, WidgetSnapshot } from './widgetSnapshot';

/** Redraws every Daily Hisab widget on the home screen; does nothing when there is none. */
export function refreshMoneyWidget(snapshot: WidgetSnapshot, today: string) {
  return requestWidgetUpdate({
    widgetName: MONEY_WIDGET,
    renderWidget: () => <MoneyWidget snapshot={snapshot} today={today} />,
    widgetNotFound: () => {},
  }).catch(() => {});
}
