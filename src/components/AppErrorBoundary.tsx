import React from 'react';
import { AlertTriangle, RefreshCw, Home, LogOut, ChevronDown, ChevronUp } from 'lucide-react';
import { logoutSupabaseSession } from '../services/supabaseApiBridge.ts';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  scope?: 'root' | 'section';
  onGoHome?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
  componentStack: string;
  showDetails: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorStack: '',
    componentStack: '',
    showDetails: false
  };

  public static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุในการแสดงผลหน้าจอ',
      errorStack: error?.stack || ''
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary]', error, info);
    this.setState({
      componentStack: info?.componentStack || ''
    });
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    this.setState({
      hasError: false,
      errorMessage: '',
      errorStack: '',
      componentStack: '',
      showDetails: false
    });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    } else {
      window.location.href = '/';
    }
  };

  private handleResetAndSignOut = async (): Promise<void> => {
    try {
      await logoutSupabaseSession();
    } catch {
      // Ignore sign-out errors during recovery
    }
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('trct_') || key.startsWith('sb-'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRoot = this.props.scope !== 'section';

    return (
      <div
        className={
          isRoot
            ? 'min-h-screen w-full bg-slate-50 text-slate-900 flex items-center justify-center p-4 sm:p-6 font-sans'
            : 'w-full py-10 px-4 flex items-center justify-center'
        }
      >
        <div className="max-w-xl w-full bg-white border border-rose-200 rounded-2xl shadow-lg p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6 text-rose-600" />
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900">
                เกิดข้อผิดพลาดในการแสดงผลหน้าจอนี้
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                ระบบหยุดแสดงผลส่วนนี้ชั่วคราวเพื่อป้องกันหน้าจอค้าง คุณสามารถกดรีเฟรชหน้าจอหรือกลับหน้าหลักได้ทันที
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-rose-50/70 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-900 font-mono break-words">
            {this.state.errorMessage}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {this.props.onGoHome && (
              <button
                type="button"
                onClick={this.handleGoHome}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>กลับหน้าหลัก</span>
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>รีเฟรชหน้าจอ</span>
            </button>
            <button
              type="button"
              onClick={() => void this.handleResetAndSignOut()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>ล้างแคชแล้วเข้าสู่ระบบใหม่</span>
            </button>
          </div>

          {(this.state.errorStack || this.state.componentStack) && (
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  this.setState((prev) => ({ showDetails: !prev.showDetails }))
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {this.state.showDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                <span>รายละเอียดทางเทคนิค (สำหรับส่งให้ผู้ดูแลระบบ)</span>
              </button>
              {this.state.showDetails && (
                <pre className="mt-2 p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] leading-relaxed overflow-x-auto max-h-56 whitespace-pre-wrap break-words">
                  {this.state.errorStack}
                  {this.state.componentStack ? `\n${this.state.componentStack}` : ''}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}
