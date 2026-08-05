/**
 * A controllable stand-in for `window.localStorage`, used by the storage tests.
 *
 * WHY THIS EXISTS RATHER THAN jsdom's localStorage: every defect these tests
 * guard against is a FAILURE-path defect. The bug that erased a paying
 * customer's templates was not "storage returned the wrong data" — it was
 * "storage threw, the loader returned an assumed-empty list, and the caller
 * wrote that empty list back". jsdom's storage always succeeds, so it cannot
 * reproduce a single one of them. This one can be told to throw on read, on
 * write, or on both, which is what Safari Private Mode (write throws),
 * disabled site data (read throws) and a full quota actually do.
 *
 * It also records every write ATTEMPT, including ones that threw. That is the
 * assertion the whole suite is built on: after a failed read, the correct
 * number of writes is zero. Checking the stored value is not enough — a write
 * that throws leaves the store untouched and would look identical to a write
 * that was correctly never attempted.
 */

export type StorageFailure = "none" | "read" | "write" | "both";

/** An error shaped like the real thing — `safeSetItem` branches on `e.name`. */
function storageError(name: string, message: string): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

export class FakeLocalStorage {
  private store = new Map<string, string>();

  /** Flip this mid-test to simulate storage breaking while the app is running. */
  failure: StorageFailure = "none";

  /** Every setItem call, in order, including ones that threw. */
  readonly writeAttempts: Array<{ key: string; value: string }> = [];

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    if (this.failure === "read" || this.failure === "both") {
      // SecurityError is what a WebView with site data disabled actually throws.
      throw storageError("SecurityError", `Access denied reading "${key}"`);
    }
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.writeAttempts.push({ key, value });
    if (this.failure === "write" || this.failure === "both") {
      throw storageError("QuotaExceededError", `Quota exceeded writing "${key}"`);
    }
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  // ── Test-only helpers (never part of the real Storage contract) ────────────

  /** Seed a value directly, bypassing the failure modes and the write log. */
  seed(key: string, value: unknown): void {
    this.store.set(key, typeof value === "string" ? value : JSON.stringify(value));
  }

  /** Read a value directly, bypassing the failure modes. */
  peek(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  /** Parsed form of `peek`, for asserting on what was actually persisted. */
  peekJson<T = unknown>(key: string): T | null {
    const raw = this.peek(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  }

  /** How many times anything tried to write this key. */
  writesTo(key: string): number {
    return this.writeAttempts.filter((w) => w.key === key).length;
  }
}

/**
 * Installs a fresh fake as the global `localStorage` and returns it.
 * Call in `beforeEach` so no test can inherit another test's stored state.
 */
export function installFakeLocalStorage(): FakeLocalStorage {
  const fake = new FakeLocalStorage();
  Object.defineProperty(globalThis, "localStorage", {
    value: fake,
    configurable: true,
    writable: true,
  });
  return fake;
}
