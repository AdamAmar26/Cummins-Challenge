import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface Props {
  children: React.ReactNode
  fallbackTitle?: string
}

interface State {
  hasError: boolean
  error: Error | null
  showDetails: boolean
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null, showDetails: false }
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    try {
      const base = import.meta.env.VITE_API_URL ?? ''
      navigator.sendBeacon?.(
        `${base}/frontend-errors`,
        JSON.stringify({
          message: error.message,
          stack: error.stack?.slice(0, 2000),
          componentStack: info.componentStack?.slice(0, 2000),
          url: window.location.href,
          timestamp: new Date().toISOString(),
        }),
      )
    } catch {
      // Best-effort reporting
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null, showDetails: false })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[40vh] flex items-center justify-center p-6">
          <div className="card max-w-md w-full text-center space-y-4 p-6">
            <AlertTriangle size={40} className="mx-auto text-amber-500" />
            <h2 className="text-lg font-semibold text-gray-800">
              {this.props.fallbackTitle ?? 'Something went wrong'}
            </h2>
            <p className="text-sm text-gray-500">
              An unexpected error occurred. You can try reloading this section.
            </p>
            <button onClick={this.handleReload} className="btn-primary mx-auto">
              <RefreshCw size={16} /> Try Again
            </button>
            <button
              onClick={() => this.setState((s) => ({ showDetails: !s.showDetails }))}
              className="text-xs text-gray-400 hover:text-gray-600 transition underline"
            >
              {this.state.showDetails ? 'Hide details' : 'Show details'}
            </button>
            {this.state.showDetails && this.state.error && (
              <pre className="mt-2 text-left text-[11px] bg-gray-50 border rounded-lg p-3 max-h-48 overflow-auto text-red-700 whitespace-pre-wrap break-words">
                {this.state.error.message}
                {'\n\n'}
                {this.state.error.stack}
              </pre>
            )}
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
