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

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white dark:bg-[#161922] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
              Something went wrong
            </h1>
            <p className="text-sm text-neutral-500 dark:text-[#939AB0] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#111318] dark:bg-[#F3F4F6] text-white dark:text-[#161922] text-sm font-medium rounded-lg hover:opacity-90 cursor-pointer"
            >
              Reload VeloDrift
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
