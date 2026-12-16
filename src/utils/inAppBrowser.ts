export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: string | null;
}

const IN_APP_PATTERNS: Array<{ pattern: RegExp; appName: string }> = [
  { pattern: /\bLine\//i, appName: 'LINE' },
  { pattern: /\bInstagram\b/i, appName: 'Instagram' },
  { pattern: /\bBarcelona\b/i, appName: 'Threads' },
  { pattern: /\b(?:FBAN|FBAV|FB_IAB)\b/i, appName: 'Facebook' },
  { pattern: /\bMicroMessenger\b/i, appName: 'WeChat' },
];

export function detectInAppBrowser(userAgent?: string): InAppBrowserInfo {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  if (!ua) {
    return { isInApp: false, appName: null };
  }
  for (const item of IN_APP_PATTERNS) {
    if (item.pattern.test(ua)) {
      return { isInApp: true, appName: item.appName };
    }
  }
  return { isInApp: false, appName: null };
}

export function formatFriendlyAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  const combined = `${code} ${raw}`.toLowerCase();
  if (combined.includes('disallowed_useragent') || detectInAppBrowser().isInApp) {
    return '目前的 App 內建瀏覽器不支援 Google 登入視窗，請點右上角改用 Safari 或 Chrome 開啟即可順利同步！';
  }
  if (combined.includes('auth/popup-blocked')) {
    return '瀏覽器封鎖了 Google 登入彈出視窗，請允許彈出視窗或改用 Safari / Chrome 開啟後再試一次。';
  }
  if (
    combined.includes('auth/popup-closed-by-user') ||
    combined.includes('auth/cancelled-popup-request')
  ) {
    return '已取消 Google 登入（隨時都可以再點一次登入同步喔）';
  }
  return err instanceof Error ? err.message : '登入失敗，請稍後再試一次';
}
