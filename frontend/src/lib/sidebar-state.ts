"use client";

import { useCallback, useSyncExternalStore } from "react";

const COLLAPSE_KEY = "studypilot_sidebar_collapsed";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getSnapshot() {
  return localStorage.getItem(COLLAPSE_KEY) === "1";
}

/** The server can't know the preference, so it always renders expanded. */
function getServerSnapshot() {
  return false;
}

/** Sidebar collapse preference, persisted across reloads and synced across tabs. */
export function useSidebarCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    for (const listener of listeners) listener();
  }, [collapsed]);

  return [collapsed, toggle];
}
