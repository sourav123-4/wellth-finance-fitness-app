import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { localDateISO } from '../utils/date';
import { MoneyWidget } from './MoneyWidget';
import { MONEY_WIDGET, parseWidgetSnapshot, WIDGET_SNAPSHOT_KEY } from './widgetSnapshot';

/** Runs in the background when the launcher adds, resizes or refreshes the widget. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetInfo.widgetName !== MONEY_WIDGET) return;
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      let raw: string | null = null;
      try {
        raw = await AsyncStorage.getItem(WIDGET_SNAPSHOT_KEY);
      } catch {
        raw = null;
      }
      props.renderWidget(<MoneyWidget snapshot={parseWidgetSnapshot(raw)} today={localDateISO()} />);
      break;
    }
    default:
      // Taps open the app or a dailyhisab:// link natively; nothing to do here.
      break;
  }
}
