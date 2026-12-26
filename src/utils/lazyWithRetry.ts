import { lazy, ComponentType } from "react";

const CHUNK_RELOAD_KEY = "vaelor-chunk-reload-attempted";

function safeSessionGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): boolean {
  try {
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeSessionRemove(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Non-fatal in restricted storage environments.
  }
}

/**
 * Wraps React.lazy() so a stale chunk reference — a tab left open across a
 * deploy, where the content-hashed lazy-chunk filename from the previous
 * build no longer exists on the server — triggers one automatic hard reload
 * instead of permanently surfacing as a screen-level crash. Guarded by a
 * sessionStorage flag cleared after a successful load so future chunk errors
 * in the same session still get a retry without risking an infinite loop.
 */
export async function loadWithRetry<T extends { default: ComponentType<any> }>(
  importer: () => Promise<T>
): Promise<T> {
  try {
    const mod = await importer();
    safeSessionRemove(CHUNK_RELOAD_KEY);
    return mod;
  } catch (error) {
    if (!safeSessionGet(CHUNK_RELOAD_KEY) && safeSessionSet(CHUNK_RELOAD_KEY, "1")) {
      window.location.reload();
      // Suspend forever — the reload replaces this render entirely.
      return new Promise<T>(() => {});
    }
    throw error;
  }
}

export function lazyWithRetry<T extends { default: ComponentType<any> }>(
  importer: () => Promise<T>
) {
  return lazy(() => loadWithRetry(importer));
}
