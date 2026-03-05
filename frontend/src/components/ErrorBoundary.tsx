import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BACKEND_BASE_URL } from '../lib/backendUrl'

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
      if (BACKEND_BASE_URL) navigator.sendBeacon?.(
        `${BACKEND_BASE_URL}/frontend-errors`,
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
          <Card className="max-w-md w-full">
            <CardHeader>
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-amber-500" aria-hidden="true" />
                <CardTitle className="text-lg">
                  {this.props.fallbackTitle ?? 'Something went wrong'}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertDescription className="text-sm text-muted-foreground">
                  An unexpected error occurred. You can try reloading this section.
                </AlertDescription>
              </Alert>
              <div className="flex items-center gap-3">
                <Button onClick={this.handleReload} className="gap-2">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Try Again
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => this.setState((s) => ({ showDetails: !s.showDetails }))}
                  className="text-xs text-muted-foreground"
                >
                  {this.state.showDetails ? 'Hide details' : 'Show details'}
                </Button>
              </div>
              {this.state.showDetails && this.state.error && (
                <pre className="text-[11px] bg-muted border rounded-md p-3 max-h-48 overflow-auto text-destructive whitespace-pre-wrap break-words">
                  {this.state.error.message}
                  {'\n\n'}
                  {this.state.error.stack}
                </pre>
              )}
            </CardContent>
          </Card>
        </div>
      )
    }

    return this.props.children
  }
}
