/**
 * Vaelor Barcode Scanner Startup & Readiness Engine
 *
 * Provides deterministic readiness state and video element lifecycle management
 * to eliminate first-frame flash, default video player posters, and unrendered
 * camera feed glitches during scanner startup.
 */

export interface ScannerState {
  isScanning: boolean;
  cameraReady: boolean;
  cameraInitializing: boolean;
  cameraError: string | null;
}

export interface ScannerVisibility {
  showPreview: boolean;
  showLoading: boolean;
  showError: boolean;
  showLaser: boolean;
  readerOpacityClass: string;
  dataCameraReady: "true" | "false";
}

/**
 * Computes deterministic visibility attributes for the barcode scanner viewport.
 * Invariant:
 * - If camera is not ready, preview and laser line MUST NOT be visible,
 *   and intentional loading state MUST be displayed.
 * - If camera is ready, preview and laser line MUST be visible.
 * - If camera has an error, error UI is shown and loading/preview are suppressed.
 */
export function getScannerVisibility(state: ScannerState): ScannerVisibility {
  if (!state.isScanning) {
    return {
      showPreview: false,
      showLoading: false,
      showError: false,
      showLaser: false,
      readerOpacityClass: "opacity-0 pointer-events-none",
      dataCameraReady: "false",
    };
  }

  if (state.cameraError) {
    return {
      showPreview: false,
      showLoading: false,
      showError: true,
      showLaser: false,
      readerOpacityClass: "opacity-0 pointer-events-none",
      dataCameraReady: "false",
    };
  }

  if (state.cameraReady) {
    return {
      showPreview: true,
      showLoading: false,
      showError: false,
      showLaser: true,
      readerOpacityClass: "opacity-100",
      dataCameraReady: "true",
    };
  }

  // Camera is initializing or pending first rendered frame
  return {
    showPreview: false,
    showLoading: true,
    showError: false,
    showLaser: false,
    readerOpacityClass: "opacity-0 pointer-events-none",
    dataCameraReady: "false",
  };
}

/**
 * Configures the HTMLVideoElement to prevent WebKit media control injection,
 * poster flash, and ensures hardware inline rendering.
 */
export function configureScannerVideoElement(videoEl: HTMLVideoElement): void {
  videoEl.setAttribute("autoplay", "true");
  videoEl.setAttribute("playsinline", "true");
  videoEl.setAttribute("webkit-playsinline", "true");
  videoEl.muted = true;
  videoEl.setAttribute("muted", "true");
  videoEl.style.pointerEvents = "none";
  videoEl.style.objectFit = "cover";
  videoEl.style.width = "100%";
  videoEl.style.height = "100%";
  videoEl.style.backgroundColor = "transparent";

  // Suppress Chromium / Android WebView default media player placeholder poster
  const transparentPoster = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
  videoEl.poster = transparentPoster;
  videoEl.setAttribute("poster", transparentPoster);

  // Initialize invisible at DOM inline style level
  videoEl.style.opacity = "0";
  videoEl.style.visibility = "hidden";
}

/**
 * Attaches event-driven readiness listeners to the video element.
 * Resolves only when the video element has decoded and submitted its first real frame.
 * Never uses arbitrary setTimeout.
 */
export function attachVideoReadiness(
  videoEl: HTMLVideoElement,
  onReady: () => void
): () => void {
  let settled = false;
  let rfcHandle: number | null = null;

  const onPlaying = () => {
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      signalReady();
    }
  };

  const cleanup = () => {
    settled = true;
    if (rfcHandle !== null && "cancelVideoFrameCallback" in videoEl) {
      (videoEl as any).cancelVideoFrameCallback(rfcHandle);
      rfcHandle = null;
    }
    videoEl.removeEventListener("playing", onPlaying);
  };

  const signalReady = () => {
    if (settled) return;
    cleanup();
    onReady();
  };

  // Primary path: requestVideoFrameCallback (Chromium 83+ / modern Android WebView).
  // Fires strictly when a genuine video frame has been sent to the compositor.
  // When available, this must be the SOLE readiness trigger — never preempted by loadeddata or playing.
  if ("requestVideoFrameCallback" in videoEl && typeof (videoEl as any).requestVideoFrameCallback === "function") {
    rfcHandle = (videoEl as any).requestVideoFrameCallback(() => {
      signalReady();
    });
    return cleanup;
  }

  // Fallback path (environments lacking requestVideoFrameCallback):
  // Never use loadeddata (which fires before playback starts).
  // Require active playback (playing event + valid frame dimensions).
  if (videoEl.readyState >= 2 && !videoEl.paused && videoEl.videoWidth > 0) {
    signalReady();
  } else {
    videoEl.addEventListener("playing", onPlaying);
  }

  return cleanup;
}
