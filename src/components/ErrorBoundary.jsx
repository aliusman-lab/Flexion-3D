import { Component } from 'react';

/**
 * Top-level error boundary providing clinical recovery without exposing raw stack traces.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-ink p-6 text-paper">
          <div className="clinical-panel max-w-md rounded-2xl p-6 text-left">
            <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-rose-400 uppercase">
              Session Recovery
            </span>
            <h1 className="font-display mt-2 text-xl font-bold text-paper">
              Something interrupted the 3D session
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Your saved session history in browser storage is safe. Reload the
              workspace or switch to Debug mode if hardware acceleration is unavailable.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-paper hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-200 hover:bg-white/10"
              >
                Try Recover
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
