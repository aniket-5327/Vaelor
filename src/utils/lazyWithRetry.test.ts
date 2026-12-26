import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadWithRetry } from "./lazyWithRetry";

const CHUNK_RELOAD_KEY = "vaelor-chunk-reload-attempted";

function makeSessionStorage(throwsOn: "none" | "get" | "set" = "none") {
  const store = new Map<string, string>();
  return {
    store,
    api: {
      getItem: vi.fn((k: string) => {
        if (throwsOn === "get") throw new Error("SecurityError");
        return store.get(k) ?? null;
      }),
      setItem: vi.fn((k: string, v: string) => {
        if (throwsOn === "set") throw new Error("SecurityError");
        store.set(k, v);
      }),
      removeItem: vi.fn((k: string) => {
        store.delete(k);
      }),
    },
  };
}

describe("lazyWithRetry (loadWithRetry)", () => {
  let reloadMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reloadMock = vi.fn();
    vi.stubGlobal("window", { location: { reload: reloadMock } });
  });

  it("clears the reload flag after a successful dynamic import", async () => {
    const ss = makeSessionStorage();
    ss.store.set(CHUNK_RELOAD_KEY, "1");
    vi.stubGlobal("sessionStorage", ss.api);

    const Dummy = () => null;
    const mod = await loadWithRetry(async () => ({ default: Dummy }));

    expect(mod.default).toBe(Dummy);
    expect(ss.api.removeItem).toHaveBeenCalledWith(CHUNK_RELOAD_KEY);
    expect(ss.store.has(CHUNK_RELOAD_KEY)).toBe(false);
  });

  it("reloads once on first chunk error and throws on repeat error when flag is set", async () => {
    const ss = makeSessionStorage();
    vi.stubGlobal("sessionStorage", ss.api);

    const err = new Error("ChunkLoadError");
    const firstPromise = loadWithRetry(async () => {
      throw err;
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(ss.store.get(CHUNK_RELOAD_KEY)).toBe("1");
    expect(firstPromise).toBeInstanceOf(Promise);

    await expect(
      loadWithRetry(async () => {
        throw err;
      })
    ).rejects.toThrow("ChunkLoadError");
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it("throws the original chunk error instead of reloading forever when sessionStorage fails", async () => {
    const ss = makeSessionStorage("set");
    vi.stubGlobal("sessionStorage", ss.api);

    const err = new Error("NetworkChunkError");
    await expect(
      loadWithRetry(async () => {
        throw err;
      })
    ).rejects.toThrow("NetworkChunkError");
    expect(reloadMock).not.toHaveBeenCalled();
  });
});
