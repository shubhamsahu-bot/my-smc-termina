import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected error',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full rounded-lg border border-slate-200 bg-white p-6 text-center space-y-3 shadow-xs">
            <h1 className="text-base font-bold text-slate-900">Screen reload karne ki zaroorat hai</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Chhota runtime error aaya tha. Neeche button dabakar page reload karo — aapka saved offline data safe hai.
            </p>
            {this.state.message && (
              <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600 break-words">
                {this.state.message}
              </div>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
