import React, { useState, useRef, useEffect, useCallback } from 'react';
import { RotateCw } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { BACKGROUND, BORDER, TEXT } from '../styles/colors';
import { RADIUS } from '../styles/radii';

export type PullRefreshStatus = 'idle' | 'pulling' | 'ready' | 'refreshing';

export interface PullToRefreshProps {
  /**
   * Action invoked when refresh is triggered upon release.
   * Defaults to conventional browser reload: `window.location.reload()`.
   */
  onRefresh?: () => Promise<void> | void;
  children: React.ReactNode;
  disabled?: boolean;
  threshold?: number;
  maxPull?: number;
  className?: string;
  ariaLabel?: string;
}

export const DEFAULT_PULL_THRESHOLD = 64;
export const DEFAULT_MAX_PULL = 92;
export const DEFAULT_DAMPING = 0.42;
export const DEFAULT_REFRESHING_HEIGHT = 48;
export const DEFAULT_REFRESH_TIMEOUT_MS = 12000;

/**
 * Calculates damped pull distance based on physical finger drag.
 */
export function calculatePullDistance(
  deltaY: number,
  damping: number = DEFAULT_DAMPING,
  maxPull: number = DEFAULT_MAX_PULL
): number {
  if (deltaY <= 0) return 0;
  return Math.min(maxPull, Math.max(0, deltaY * damping));
}

/**
 * Computes gesture status based on pull distance and refreshing flag.
 */
export function computePullStatus(
  pullDistance: number,
  threshold: number = DEFAULT_PULL_THRESHOLD,
  isRefreshing: boolean = false
): PullRefreshStatus {
  if (isRefreshing) return 'refreshing';
  if (pullDistance >= threshold) return 'ready';
  if (pullDistance > 0) return 'pulling';
  return 'idle';
}

/**
 * Detects whether a gesture has predominant horizontal intent (e.g. swiping carousels).
 */
export function shouldCancelGesture(deltaX: number, deltaY: number): boolean {
  return Math.abs(deltaX) > Math.abs(deltaY);
}

/**
 * Validates eligibility for initiating pull-to-refresh.
 */
export function canInitiatePullGesture(opts: {
  scrollTop: number;
  scrollLeft?: number;
  isInteractive?: boolean;
  isHorizontallyScrolled?: boolean;
  disabled?: boolean;
  isRefreshing?: boolean;
}): boolean {
  if (opts.disabled || opts.isRefreshing) return false;
  if (opts.isInteractive) return false;
  if (opts.isHorizontallyScrolled || (opts.scrollLeft !== undefined && opts.scrollLeft > 0)) {
    return false;
  }
  if (opts.scrollTop > 0) return false;
  return true;
}

/**
 * Computes rotation in degrees (0..180) for the indicator icon based on pull progress.
 */
export function computeRotationDegree(
  pullDistance: number,
  threshold: number = DEFAULT_PULL_THRESHOLD
): number {
  if (pullDistance <= 0) return 0;
  return Math.min(180, Math.max(0, (pullDistance / threshold) * 180));
}

export function isInteractiveTarget(target: HTMLElement | null): boolean {
  if (!target) return false;
  return Boolean(
    target.closest?.(
      'input, textarea, select, [contenteditable="true"], [data-no-pull-to-refresh], [role="slider"]'
    )
  );
}

export function getTargetScrollTop(target: HTMLElement | null, container: HTMLElement | null): number {
  if (!target || !container) return 0;

  let current: HTMLElement | null = target;
  let maxScrollTop = 0;

  while (current && current !== container) {
    if (current.scrollTop > 0) {
      maxScrollTop = Math.max(maxScrollTop, current.scrollTop);
    }
    current = current.parentElement;
  }

  const primaryScrollable = container.querySelector<HTMLElement>(
    '#results-dashboard-container, .overflow-y-auto, [data-scrollable="true"]'
  );
  if (primaryScrollable && primaryScrollable.scrollTop > 0) {
    maxScrollTop = Math.max(maxScrollTop, primaryScrollable.scrollTop);
  }

  if (typeof window !== 'undefined' && window.scrollY > 0) {
    maxScrollTop = Math.max(maxScrollTop, window.scrollY);
  }

  return maxScrollTop;
}

export function isNestedHorizontallyScrolled(
  target: HTMLElement | null,
  container: HTMLElement | null
): boolean {
  if (!target || !container) return false;
  let current: HTMLElement | null = target;
  while (current && current !== container) {
    if (current.scrollLeft > 0) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

const defaultBrowserRefresh = () => {
  if (typeof window !== 'undefined' && window.location) {
    window.location.reload();
  }
};

export function PullToRefresh({
  onRefresh = defaultBrowserRefresh,
  children,
  disabled = false,
  threshold = DEFAULT_PULL_THRESHOLD,
  maxPull = DEFAULT_MAX_PULL,
  className = '',
  ariaLabel = 'Pull down to refresh',
}: PullToRefreshProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const [status, setStatus] = useState<PullRefreshStatus>('idle');
  const [pullDistance, setPullDistance] = useState<number>(0);

  const statusRef = useRef<PullRefreshStatus>('idle');
  const updateStatus = useCallback((next: PullRefreshStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const startY = useRef<number>(0);
  const startX = useRef<number>(0);
  const isDragging = useRef<boolean>(false);
  const isCancelled = useRef<boolean>(false);
  const startedAtTop = useRef<boolean>(false);
  const targetElementRef = useRef<HTMLElement | null>(null);

  const checkCanPull = useCallback(
    (target: HTMLElement | null): boolean => {
      const container = containerRef.current;
      if (!target || !container) return false;
      const isInteractive = isInteractiveTarget(target);
      const isHorizontallyScrolled = isNestedHorizontallyScrolled(target, container);
      const scrollTop = getTargetScrollTop(target, container);

      return canInitiatePullGesture({
        scrollTop,
        isInteractive,
        isHorizontallyScrolled,
        disabled,
        isRefreshing: statusRef.current === 'refreshing',
      });
    },
    [disabled]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || disabled) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (disabled || statusRef.current === 'refreshing') {
        return;
      }
      if (e.touches.length !== 1) return;

      const target = e.target as HTMLElement | null;
      targetElementRef.current = target;

      if (!checkCanPull(target)) {
        startedAtTop.current = false;
        return;
      }

      startedAtTop.current = true;
      isDragging.current = false;
      isCancelled.current = false;
      startY.current = e.touches[0].clientY;
      startX.current = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!startedAtTop.current || isCancelled.current) return;
      if (statusRef.current === 'refreshing') return;
      if (e.touches.length !== 1) {
        isCancelled.current = true;
        setPullDistance(0);
        updateStatus('idle');
        return;
      }

      const touch = e.touches[0];
      const deltaY = touch.clientY - startY.current;
      const deltaX = touch.clientX - startX.current;

      if (!isDragging.current) {
        if (shouldCancelGesture(deltaX, deltaY)) {
          isCancelled.current = true;
          return;
        }

        if (deltaY > 6) {
          if (!checkCanPull(targetElementRef.current)) {
            isCancelled.current = true;
            return;
          }
          isDragging.current = true;
        } else {
          return;
        }
      }

      if (deltaY > 0) {
        if (e.cancelable) {
          e.preventDefault();
        }
        const distance = calculatePullDistance(deltaY, DEFAULT_DAMPING, maxPull);
        setPullDistance(distance);

        const nextStatus = computePullStatus(distance, threshold, false);
        if (nextStatus !== statusRef.current) {
          if (nextStatus === 'ready' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(8);
            } catch (err) {
              void err;
            }
          }
          updateStatus(nextStatus);
        }
      } else {
        isDragging.current = false;
        setPullDistance(0);
        if (statusRef.current !== 'idle') {
          updateStatus('idle');
        }
      }
    };

    const handleTouchEnd = async () => {
      if (!isDragging.current) {
        isCancelled.current = false;
        startedAtTop.current = false;
        return;
      }

      isDragging.current = false;
      isCancelled.current = false;
      startedAtTop.current = false;

      if (statusRef.current === 'ready') {
        updateStatus('refreshing');
        setPullDistance(DEFAULT_REFRESHING_HEIGHT);

        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        try {
          if (onRefreshRef.current) {
            await Promise.race([
              Promise.resolve(onRefreshRef.current()),
              new Promise<void>((_, reject) => {
                timeoutId = setTimeout(
                  () => reject(new Error('[PullToRefresh] Refresh timed out')),
                  DEFAULT_REFRESH_TIMEOUT_MS
                );
              }),
            ]);
          }
        } catch (err) {
          console.warn('[PullToRefresh] onRefresh failed:', err);
        } finally {
          if (timeoutId !== undefined) clearTimeout(timeoutId);
          if (isMounted.current) {
            updateStatus('idle');
            setPullDistance(0);
          }
        }
      } else {
        updateStatus('idle');
        setPullDistance(0);
      }
    };

    const handleTouchCancel = () => {
      isDragging.current = false;
      isCancelled.current = false;
      startedAtTop.current = false;
      if (statusRef.current !== 'refreshing') {
        updateStatus('idle');
        setPullDistance(0);
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [checkCanPull, disabled, maxPull, threshold, updateStatus]);

  const rotation = computeRotationDegree(pullDistance, threshold);

  return (
    <div
      ref={containerRef}
      data-testid="pull-to-refresh-container"
      data-status={status}
      className={`w-full h-full relative overflow-hidden ${className}`}
      aria-label={ariaLabel}
    >
      {/* Visual Pull Indicator Pill */}
      <div
        data-testid="pull-to-refresh-indicator"
        className="absolute top-3 left-0 right-0 flex justify-center z-50 pointer-events-none"
        style={{
          opacity: status === 'idle' ? 0 : 1,
          transform: `translateY(${Math.max(0, Math.min(pullDistance - 16, 44))}px)`,
          transition:
            isDragging.current || prefersReducedMotion
              ? 'opacity 0.15s ease-out'
              : 'all 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        role="status"
        aria-live="polite"
      >
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 ${RADIUS.full} ${BACKGROUND.raisedBlur} backdrop-blur-xl border ${BORDER.default} shadow-lg shadow-black/30 text-xs font-medium ${TEXT.primary} select-none`}
        >
          {status === 'refreshing' ? (
            <RotateCw className="w-3.5 h-3.5 animate-spin text-[var(--color-primary)] shrink-0" />
          ) : (
            <RotateCw
              className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0 transition-transform duration-100 ease-out"
              style={{
                transform: `rotate(${rotation}deg)`,
              }}
            />
          )}
          <span>
            {status === 'refreshing'
              ? 'Refreshing...'
              : status === 'ready'
              ? 'Release to refresh'
              : 'Pull to refresh'}
          </span>
        </div>
      </div>

      {/* Screen Content Wrapper */}
      <div
        ref={contentRef}
        data-testid="pull-to-refresh-content"
        className="w-full h-full relative"
        style={{
          transform: pullDistance > 0 ? `translateY(${pullDistance}px)` : undefined,
          transition:
            isDragging.current || prefersReducedMotion
              ? 'none'
              : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
