import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ClearLedger ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyDetail = this.state.errorMessage;
    try {
      const parsed = JSON.parse(this.state.errorMessage) as { error?: string; operationType?: string };
      if (parsed.error) {
        friendlyDetail = `Database ${parsed.operationType ?? 'operation'} failed: ${parsed.error}`;
      }
    } catch {
      // Keep original message
    }

    return (
      <div className="min-h-screen bg-[#F6F9FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DCE7F3] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-3 text-[#0B192C]">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <h1 className="text-lg font-semibold">Something went wrong</h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{friendlyDetail}</p>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#13294B] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Reload application
          </button>
        </div>
      </div>
    );
  }
}
