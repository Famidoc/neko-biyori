import React from 'react';
import { Download, RefreshCw } from 'lucide-react';

const LOCAL_SAVE_KEY = 'neko-biyori:save:v1';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack?: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error || '未知錯誤'),
      errorStack: error instanceof Error ? error.stack : undefined,
    };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error('Neko Biyori ErrorBoundary caught:', error, errorInfo);
  }

  private handleEmergencyBackup = () => {
    try {
      const raw = localStorage.getItem(LOCAL_SAVE_KEY);
      const payload = raw || JSON.stringify({ note: '目前本機尚未建立存檔紀錄' }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neko-biyori-emergency-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore fallback download error
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#F7EFE5] p-5 text-[#4A3728]">
        <section className="w-full max-w-md rounded-3xl border border-[#E5D3BD] bg-[#FFFDF9] p-6 text-center shadow-xl">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF2DF] text-3xl">
            🐾
          </div>
          <h1 className="text-xl font-bold text-[#4A3728]">小屋剛剛打了個小盹</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#7B624F]">
            別擔心！你的貓咪、小魚乾與親密度紀錄都已經安全保存在本機瀏覽器（或雲端帳號）裡，不會遺失。
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D97B34] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#C36823]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>重新整理小屋</span>
            </button>

            <button
              type="button"
              onClick={this.handleEmergencyBackup}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#DFCBB3] bg-white px-5 py-2.5 text-xs font-bold text-[#5C4433] transition hover:bg-[#FAF2E7]"
            >
              <Download className="h-4 w-4 text-[#D97B34]" />
              <span>緊急下載存檔備份 JSON</span>
            </button>
          </div>

          <details className="mt-5 rounded-2xl border border-[#EADBC8] bg-[#FAF2E7]/80 p-3 text-left text-xs text-[#6B5340]">
            <summary className="cursor-pointer font-bold">查看技術錯誤資訊</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-[#7A4432]">
              <code>
                {this.state.errorMessage}
                {this.state.errorStack ? `\n\n${this.state.errorStack}` : ''}
              </code>
            </pre>
          </details>
        </section>
      </main>
    );
  }
}
