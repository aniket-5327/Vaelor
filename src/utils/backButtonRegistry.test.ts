import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  registerBackHandler,
  dispatchBackHandler,
  getBackHandlerStackDepth,
  clearBackHandlersForTest,
} from "./backButtonRegistry";

describe("backButtonRegistry", () => {
  beforeEach(() => {
    clearBackHandlersForTest();
  });

  it("returns false when no handler is registered", () => {
    expect(dispatchBackHandler()).toBe(false);
  });

  it("calls registered handler and consumes back event", () => {
    const handler = vi.fn();
    registerBackHandler(handler);

    expect(getBackHandlerStackDepth()).toBe(1);
    const consumed = dispatchBackHandler();

    expect(consumed).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(getBackHandlerStackDepth()).toBe(0);
  });

  it("executes handlers in LIFO order for nested modals", () => {
    const order: string[] = [];
    const parentHandler = vi.fn(() => {
      order.push("parent");
    });
    const childHandler = vi.fn(() => {
      order.push("child");
    });

    registerBackHandler(parentHandler);
    registerBackHandler(childHandler);

    expect(getBackHandlerStackDepth()).toBe(2);

    // First back press should dismiss child
    expect(dispatchBackHandler()).toBe(true);
    expect(order).toEqual(["child"]);
    expect(getBackHandlerStackDepth()).toBe(1);

    // Second back press should dismiss parent
    expect(dispatchBackHandler()).toBe(true);
    expect(order).toEqual(["child", "parent"]);
    expect(getBackHandlerStackDepth()).toBe(0);

    // Third back press should fall through to router/system
    expect(dispatchBackHandler()).toBe(false);
  });

  it("unregisters handler cleanly when modal unmounts", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();

    const unregister1 = registerBackHandler(handler1);
    const unregister2 = registerBackHandler(handler2);

    expect(getBackHandlerStackDepth()).toBe(2);

    // Unregister handler2 before back press
    unregister2();
    expect(getBackHandlerStackDepth()).toBe(1);

    expect(dispatchBackHandler()).toBe(true);
    expect(handler1).toHaveBeenCalledTimes(1);
    expect(handler2).not.toHaveBeenCalled();

    unregister1();
    expect(getBackHandlerStackDepth()).toBe(0);
  });

  it("falls through to next handler if a handler explicitly returns false", () => {
    const order: string[] = [];
    const bottomHandler = vi.fn(() => {
      order.push("bottom");
      return true;
    });
    const topHandler = vi.fn(() => {
      order.push("top-pass-through");
      return false;
    });

    registerBackHandler(bottomHandler);
    registerBackHandler(topHandler);

    expect(dispatchBackHandler()).toBe(true);
    expect(order).toEqual(["top-pass-through", "bottom"]);
  });
});
