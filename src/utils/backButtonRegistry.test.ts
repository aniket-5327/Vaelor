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

  it("calls registered handler and consumes back event while keeping mounted handler registered", () => {
    const handler = vi.fn();
    const unregister = registerBackHandler(handler);

    expect(getBackHandlerStackDepth()).toBe(1);
    const consumed = dispatchBackHandler();

    expect(consumed).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(getBackHandlerStackDepth()).toBe(1);

    unregister();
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

    const unregisterParent = registerBackHandler(parentHandler);
    const unregisterChild = registerBackHandler(childHandler);

    expect(getBackHandlerStackDepth()).toBe(2);

    // First back press dismisses child; child unregisters on unmount
    expect(dispatchBackHandler()).toBe(true);
    expect(order).toEqual(["child"]);
    unregisterChild();
    expect(getBackHandlerStackDepth()).toBe(1);

    // Second back press dismisses parent; parent unregisters on unmount
    expect(dispatchBackHandler()).toBe(true);
    expect(order).toEqual(["child", "parent"]);
    unregisterParent();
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

  it("falls through to next handler and stays registered if a handler explicitly returns false", () => {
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
    expect(getBackHandlerStackDepth()).toBe(2);

    expect(dispatchBackHandler()).toBe(true);
    expect(order).toEqual(["top-pass-through", "bottom", "top-pass-through", "bottom"]);
  });
});
