import { describe, it, expect, vi } from "vitest";
import {
  getScannerVisibility,
  configureScannerVideoElement,
  attachVideoReadiness,
  ScannerState,
} from "./scannerReadiness";

function createMockVideoElement() {
  const attributes: Record<string, string> = {};
  const listeners: Record<string, Array<() => void>> = {};
  return {
    style: {} as Record<string, string>,
    muted: false,
    readyState: 0,
    paused: true,
    videoWidth: 0,
    videoHeight: 0,
    setAttribute(name: string, value: string) {
      attributes[name] = value;
    },
    getAttribute(name: string) {
      return attributes[name];
    },
    addEventListener(event: string, handler: () => void) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(handler);
    },
    removeEventListener(event: string, handler: () => void) {
      if (!listeners[event]) return;
      listeners[event] = listeners[event].filter(h => h !== handler);
    },
    dispatchEvent(event: { type: string }) {
      if (listeners[event.type]) {
        listeners[event.type].slice().forEach(h => h());
      }
    }
  } as unknown as HTMLVideoElement;
}

describe("scannerReadiness Unit Tests", () => {
  describe("getScannerVisibility invariants", () => {
    it("hides preview, hides laser, and displays loading state when camera is initializing / not ready", () => {
      const state: ScannerState = {
        isScanning: true,
        cameraReady: false,
        cameraInitializing: true,
        cameraError: null,
      };

      const visibility = getScannerVisibility(state);
      expect(visibility.showPreview).toBe(false);
      expect(visibility.showLoading).toBe(true);
      expect(visibility.showLaser).toBe(false);
      expect(visibility.showError).toBe(false);
      expect(visibility.dataCameraReady).toBe("false");
      expect(visibility.readerOpacityClass).toContain("opacity-0");
    });

    it("reveals preview, displays laser, and hides loading state once cameraReady is true", () => {
      const state: ScannerState = {
        isScanning: true,
        cameraReady: true,
        cameraInitializing: false,
        cameraError: null,
      };

      const visibility = getScannerVisibility(state);
      expect(visibility.showPreview).toBe(true);
      expect(visibility.showLoading).toBe(false);
      expect(visibility.showLaser).toBe(true);
      expect(visibility.showError).toBe(false);
      expect(visibility.dataCameraReady).toBe("true");
      expect(visibility.readerOpacityClass).toContain("opacity-100");
    });

    it("suppresses preview and loading when camera encounters an error", () => {
      const state: ScannerState = {
        isScanning: true,
        cameraReady: false,
        cameraInitializing: false,
        cameraError: "Camera permission denied",
      };

      const visibility = getScannerVisibility(state);
      expect(visibility.showPreview).toBe(false);
      expect(visibility.showLoading).toBe(false);
      expect(visibility.showLaser).toBe(false);
      expect(visibility.showError).toBe(true);
      expect(visibility.dataCameraReady).toBe("false");
    });

    it("suppresses all scanner elements when isScanning is false", () => {
      const state: ScannerState = {
        isScanning: false,
        cameraReady: false,
        cameraInitializing: false,
        cameraError: null,
      };

      const visibility = getScannerVisibility(state);
      expect(visibility.showPreview).toBe(false);
      expect(visibility.showLoading).toBe(false);
      expect(visibility.showLaser).toBe(false);
      expect(visibility.dataCameraReady).toBe("false");
    });
  });

  describe("configureScannerVideoElement", () => {
    it("sets critical inline, muted, isolation, and transparent poster attributes on video element", () => {
      const videoEl = createMockVideoElement();
      configureScannerVideoElement(videoEl);

      expect(videoEl.getAttribute("autoplay")).toBe("true");
      expect(videoEl.getAttribute("playsinline")).toBe("true");
      expect(videoEl.getAttribute("webkit-playsinline")).toBe("true");
      expect(videoEl.muted).toBe(true);
      expect(videoEl.style.pointerEvents).toBe("none");
      expect(videoEl.style.objectFit).toBe("cover");
      expect(videoEl.style.width).toBe("100%");
      expect(videoEl.style.height).toBe("100%");
      expect(videoEl.style.opacity).toBe("0");
      expect(videoEl.style.visibility).toBe("hidden");
      expect(videoEl.poster).toContain("data:image/svg+xml");
    });
  });

  describe("attachVideoReadiness", () => {
    it("triggers onReady via requestVideoFrameCallback when supported", () => {
      const videoEl = createMockVideoElement();
      let rfcCallback: (() => void) | null = null;
      (videoEl as any).requestVideoFrameCallback = vi.fn((cb) => {
        rfcCallback = cb;
        return 123;
      });

      const onReady = vi.fn();
      attachVideoReadiness(videoEl, onReady);

      expect((videoEl as any).requestVideoFrameCallback).toHaveBeenCalled();
      expect(onReady).not.toHaveBeenCalled();

      // Trigger frame callback
      rfcCallback!();
      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it("does not register loadeddata listener when requestVideoFrameCallback is supported", () => {
      const videoEl = createMockVideoElement();
      (videoEl as any).requestVideoFrameCallback = vi.fn(() => 123);
      const addEventListenerSpy = vi.spyOn(videoEl, "addEventListener");

      attachVideoReadiness(videoEl, vi.fn());
      expect(addEventListenerSpy).not.toHaveBeenCalledWith("loadeddata", expect.any(Function));
    });

    it("triggers onReady immediately if video is already playing with valid dimensions and readyState >= 2", () => {
      const videoEl = createMockVideoElement();
      Object.defineProperty(videoEl, "readyState", { value: 3, configurable: true });
      Object.defineProperty(videoEl, "paused", { value: false, configurable: true });
      Object.defineProperty(videoEl, "videoWidth", { value: 1280, configurable: true });

      const onReady = vi.fn();
      attachVideoReadiness(videoEl, onReady);

      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it("triggers onReady on 'playing' event if readyState >= 2 in fallback mode", () => {
      const videoEl = createMockVideoElement();
      Object.defineProperty(videoEl, "readyState", { value: 0, configurable: true });
      Object.defineProperty(videoEl, "paused", { value: true, configurable: true });

      const onReady = vi.fn();
      attachVideoReadiness(videoEl, onReady);
      expect(onReady).not.toHaveBeenCalled();

      // Transition readyState
      Object.defineProperty(videoEl, "readyState", { value: 2, configurable: true });
      Object.defineProperty(videoEl, "videoWidth", { value: 640, configurable: true });
      videoEl.dispatchEvent({ type: "playing" } as any);

      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it("cleans up event listeners and cancels rfc handle", () => {
      const videoEl = createMockVideoElement();
      const cancelMock = vi.fn();
      (videoEl as any).requestVideoFrameCallback = vi.fn(() => 456);
      (videoEl as any).cancelVideoFrameCallback = cancelMock;

      const cleanup = attachVideoReadiness(videoEl, vi.fn());

      cleanup();
      expect(cancelMock).toHaveBeenCalledWith(456);
    });
  });
});
