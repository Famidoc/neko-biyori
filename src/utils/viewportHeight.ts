export interface ViewportMetrics {
  innerHeight: number;
  clientHeight?: number;
  visualViewportHeight?: number | null;
  visualViewportScale?: number | null;
}

const MIN_VALID_VIEWPORT_HEIGHT = 200;

/**
 * Computes the safe visible viewport height (px) for the app shell.
 * Taking the minimum across valid layout and visual-viewport measurements
 * prevents Android Chrome standalone PWAs from overflowing past the bottom
 * navigation bar when `100dvh` or `innerHeight` briefly includes browser chrome.
 */
export function computeAppViewportHeight(metrics: ViewportMetrics): number | null {
  const candidates: number[] = [];

  if (Number.isFinite(metrics.innerHeight) && metrics.innerHeight >= MIN_VALID_VIEWPORT_HEIGHT) {
    candidates.push(metrics.innerHeight);
  }

  if (
    typeof metrics.clientHeight === 'number' &&
    Number.isFinite(metrics.clientHeight) &&
    metrics.clientHeight >= MIN_VALID_VIEWPORT_HEIGHT
  ) {
    candidates.push(metrics.clientHeight);
  }

  const scale = metrics.visualViewportScale;
  const isUnzoomed =
    scale == null || !Number.isFinite(scale) || Math.abs(scale - 1) < 0.02;

  if (
    isUnzoomed &&
    typeof metrics.visualViewportHeight === 'number' &&
    Number.isFinite(metrics.visualViewportHeight) &&
    metrics.visualViewportHeight >= MIN_VALID_VIEWPORT_HEIGHT
  ) {
    candidates.push(metrics.visualViewportHeight);
  }

  if (candidates.length === 0) {
    return null;
  }

  return Math.round(Math.min(...candidates));
}

/**
 * Returns true when focus is inside an editable element within an open modal
 * dialog so opening the virtual keyboard inside modals does not shrink the stage behind it.
 */
export function isModalTextInputFocused(doc: Document = document): boolean {
  const activeEl = doc.activeElement;
  if (!(activeEl instanceof HTMLElement)) {
    return false;
  }
  const isTextInput =
    activeEl.tagName === 'INPUT' ||
    activeEl.tagName === 'TEXTAREA' ||
    activeEl.isContentEditable;
  if (!isTextInput) {
    return false;
  }
  return activeEl.closest('dialog[open]') !== null;
}

function isEditableElementFocused(doc: Document): boolean {
  const activeEl = doc.activeElement;
  return (
    activeEl instanceof HTMLInputElement ||
    activeEl instanceof HTMLTextAreaElement ||
    (activeEl instanceof HTMLElement && activeEl.isContentEditable)
  );
}

/**
 * Synchronizes `--nb-app-height` on `:root` to the actual visible viewport
 * height across initial load, orientation changes, resume, and resize events.
 */
export function installAppViewportHeightSync(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let hasAppliedHeight = false;
  let rafId = 0;
  let timeoutIds: number[] = [];

  const clearScheduled = () => {
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    for (const id of timeoutIds) {
      window.clearTimeout(id);
    }
    timeoutIds = [];
  };

  const applyNow = () => {
    if (hasAppliedHeight && isModalTextInputFocused(document)) {
      return;
    }

    const px = computeAppViewportHeight({
      innerHeight: window.innerHeight,
      clientHeight: document.documentElement.clientHeight,
      visualViewportHeight: window.visualViewport?.height ?? null,
      visualViewportScale: window.visualViewport?.scale ?? null,
    });

    if (px !== null) {
      document.documentElement.style.setProperty('--nb-app-height', `${px}px`);
      hasAppliedHeight = true;
    }

    if (!isEditableElementFocused(document) && (window.scrollY !== 0 || window.scrollX !== 0)) {
      window.scrollTo(0, 0);
    }
  };

  const scheduleSettledSync = () => {
    applyNow();
    clearScheduled();
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      applyNow();
    });
    timeoutIds.push(
      window.setTimeout(applyNow, 150),
      window.setTimeout(applyNow, 400),
    );
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      scheduleSettledSync();
    }
  };

  scheduleSettledSync();

  window.addEventListener('resize', applyNow);
  window.addEventListener('orientationchange', scheduleSettledSync);
  window.addEventListener('pageshow', scheduleSettledSync);
  window.addEventListener('load', scheduleSettledSync);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  document.addEventListener('focusout', scheduleSettledSync);

  const vv = window.visualViewport;
  vv?.addEventListener('resize', applyNow);
  vv?.addEventListener('scroll', applyNow);

  return () => {
    clearScheduled();
    window.removeEventListener('resize', applyNow);
    window.removeEventListener('orientationchange', scheduleSettledSync);
    window.removeEventListener('pageshow', scheduleSettledSync);
    window.removeEventListener('load', scheduleSettledSync);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    document.removeEventListener('focusout', scheduleSettledSync);
    vv?.removeEventListener('resize', applyNow);
    vv?.removeEventListener('scroll', applyNow);
  };
}
