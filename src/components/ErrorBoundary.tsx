import React from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onAutoHeal?: (reason: string) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  reason: string | null;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, reason: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      reason: error?.message || 'Unexpected render fault healed automatically.',
    };
  }

  componentDidCatch(error: Error) {
    this.props.onAutoHeal?.(
      `Self-healed component exception: ${error?.message || 'render fault'}`
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-[#121620] border border-white/10 rounded-2xl max-w-xl mx-auto my-8 text-slate-100">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-white">
                Builder Workspace Auto-Recovered
              </h2>
              <p className="text-sm text-slate-300 mt-1">{this.state.reason}</p>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, reason: null })}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Resume Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
