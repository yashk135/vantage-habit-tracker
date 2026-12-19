import React from 'react';
import { RotateCcw, ShieldAlert } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/** Isolates unexpected render failures inside lazy app views with an in-place retry action. */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected display error occurred.',
    };
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-8 max-w-lg mx-auto my-10 text-center space-y-4 shadow-[var(--shadow-card)]"
      >
        <div className="w-11 h-11 rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-[var(--text-ink)]">
            Unable to render this view
          </h2>
          <p className="text-xs text-[var(--text-muted)] break-words">
            {this.state.message}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={this.handleReset}>
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry View</span>
        </Button>
      </div>
    );
  }
}
