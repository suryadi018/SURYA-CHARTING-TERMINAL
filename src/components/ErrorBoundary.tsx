import React, { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred in terminal workspace.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0c0e12] text-[#e6e8ec] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#131722] border border-[#2a2e39] rounded-xl p-6 space-y-4">
            <h1 className="text-base font-semibold text-white">Terminal mengalami gangguan</h1>
            <p className="text-xs text-[#9aa0a6] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-[#2962ff] hover:bg-[#1e53e5] text-white text-xs font-semibold transition-colors"
            >
              Muat Ulang Terminal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
