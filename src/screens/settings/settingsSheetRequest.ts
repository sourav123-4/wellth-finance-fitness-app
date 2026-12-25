import { useEffect } from 'react';

export type SettingsSheetName = 'appearance' | 'security' | 'budgets' | 'backup';

// Home can ask Settings to open one of its sheets (e.g. "Set a monthly budget" opens Category
// budgets). Settings is only built once its tab opens, so the request waits here until then.
let pending: SettingsSheetName | null = null;

/** Asks Settings to open `sheet` as soon as it is on screen. */
export function requestSettingsSheet(sheet: SettingsSheetName) {
  pending = sheet;
}

/** Used by Settings: opens the requested sheet once, right after it mounts. */
export function useSettingsSheetRequest(open: (sheet: SettingsSheetName) => void) {
  useEffect(() => {
    if (!pending) return;
    const sheet = pending;
    pending = null;
    open(sheet);
    // Runs once on mount; `open` is a state setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
