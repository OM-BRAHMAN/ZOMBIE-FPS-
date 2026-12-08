import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected runtime error',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('DEADLY WORLD ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-6 text-stone-100"
          style={{ backgroundColor: '#0c1017' }}
        >
          <div className="max-w-md w-full border border-amber-500/50 bg-stone-950 p-6 text-center shadow-2xl">
            <h1 className="font-display text-2xl font-bold uppercase tracking-wider text-amber-400">
              DEADLY WORLD
            </h1>
            <p className="mt-2 text-sm text-stone-300">
              A connection or session issue occurred. Reload to reconnect cleanly.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-sm font-bold uppercase tracking-wider"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
