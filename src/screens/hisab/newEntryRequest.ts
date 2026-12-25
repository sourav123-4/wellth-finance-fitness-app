import { useEffect, useRef } from 'react';

// Home's "Add entry" shortcut opens the Hisab tab with a blank entry form already open. Hisab is
// only built once its tab opens, so the request waits here until Hisab picks it up.
let pending = false;
const listeners = new Set<() => void>();

/** Asks Hisab to open a blank entry form: right away if it is on screen, else as soon as it opens. */
export function requestNewEntry() {
  pending = true;
  listeners.forEach(listener => listener());
}

/** Used by Hisab: calls `open` once for each request. */
export function useNewEntryRequest(open: () => void) {
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });
  useEffect(() => {
    const check = () => {
      if (!pending) return;
      pending = false;
      openRef.current();
    };
    check();
    listeners.add(check);
    return () => {
      listeners.delete(check);
    };
  }, []);
}
