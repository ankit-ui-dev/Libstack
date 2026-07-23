import React from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { logError } from '../lib/logger';

interface ErrorBoundaryProps {
  children?: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    logError('ErrorBoundary', 'caught', error, { errorInfo }).catch(e => console.error('Failed to log error from boundary:', e));
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-red-50 border-2 border-red-200 rounded-2xl text-center my-8 shadow-sm">
          <AlertTriangle className="h-10 w-10 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-red-900 mb-2">{this.props.fallbackTitle || 'Rendering Error'}</h2>
          <div className="max-w-md mx-auto">
              <p className="text-xs text-red-700 mb-6 bg-white p-3 rounded-lg border border-red-100 font-mono break-all leading-relaxed">
                {this.state.error?.message}
              </p>
          </div>
          <button 
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-6 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all"
          >
            <RefreshCcw className="h-4 w-4" />
            Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
