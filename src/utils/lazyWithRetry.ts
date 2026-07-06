import { lazy, ComponentType } from "react";

/**
 * Wraps React.lazy() so a stale chunk reference — a tab left open across a
 * deploy, where the content-hashed lazy-chunk filename from the previous
 * build no longer exists on the server — triggers one automatic hard reload
 * instead of permanently surfacing as a screen-level crash. Guarded by a
 * sessionStorage flag so a genuine network failure doesn't reload forever.
 */
export function lazyWithRetry<T extends { default: ComponentType<any> }>(
  importer: () => Promise<T>
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      const key = "vaelor-chunk-reload-attempted";
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
        // Suspend forever — the reload replaces this render entirely.
        return new Promise<T>(() => {});
      }
      throw error;
    }
  });
}
