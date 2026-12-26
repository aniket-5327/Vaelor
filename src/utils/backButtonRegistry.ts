/**
 * Back button handler registry (LIFO stack).
 *
 * Coordinates Android hardware/gesture Back navigation with active modals,
 * sheets, drawers, and overlays.
 *
 * Rules:
 * 1. If an overlay is open, dismissing it consumes Back.
 * 2. Nested overlays dismiss in LIFO order (topmost first).
 * 3. Only when no overlay consumes Back does the router or app-exit run.
 */

import { useEffect, useRef } from "react";

export type BackHandler = () => boolean | void;

const backHandlerStack: BackHandler[] = [];

/**
 * Registers a dismiss handler for an active overlay.
 * Returns an unregister function.
 */
export function registerBackHandler(handler: BackHandler): () => void {
  backHandlerStack.push(handler);
  return () => {
    const index = backHandlerStack.lastIndexOf(handler);
    if (index !== -1) {
      backHandlerStack.splice(index, 1);
    }
  };
}

/**
 * Dispatches the Android Back event to the topmost registered handler.
 * Returns true if an overlay consumed Back, false if no overlay was open.
 */
export function dispatchBackHandler(): boolean {
  const snapshot = [...backHandlerStack];
  for (let i = snapshot.length - 1; i >= 0; i--) {
    const handler = snapshot[i];
    if (!backHandlerStack.includes(handler)) continue;
    try {
      const result = handler();
      // If the handler explicitly returned false, keep it registered and fall through.
      // Otherwise treat undefined / true as consumed while leaving mounted handlers registered.
      if (result !== false) {
        return true;
      }
    } catch (err) {
      console.warn("[Vaelor] Error in overlay back handler:", err);
      return true;
    }
  }
  return false;
}

/**
 * Returns the current depth of the back handler stack (useful for testing).
 */
export function getBackHandlerStackDepth(): number {
  return backHandlerStack.length;
}

/**
 * Clears all registered handlers (for test isolation).
 */
export function clearBackHandlersForTest(): void {
  backHandlerStack.length = 0;
}

/**
 * React hook to register a dismiss handler while an overlay is active.
 */
export function useBackHandler(active: boolean, onBack: BackHandler): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    const unregister = registerBackHandler(() => {
      return onBackRef.current();
    });
    return unregister;
  }, [active]);
}
