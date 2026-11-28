import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Primitives';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Something unexpected happened.',
    };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught render error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-app)] text-[var(--text-primary)]">
          <div className="card-surface max-w-md w-full p-6 text-center flex flex-col items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[var(--danger-50)] text-[var(--danger-600)] flex items-center justify-center">
              <AlertTriangle size={22} strokeWidth={1.75} />
            </div>
            <h1 className="m-0 text-base font-semibold">Something went wrong</h1>
            <p className="m-0 text-sm text-[var(--text-secondary)]">
              {this.state.message}
            </p>
            <Button variant="primary" onClick={this.handleReload} className="mt-1">
              <RotateCcw size={14} strokeWidth={1.75} />
              Reload App
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
