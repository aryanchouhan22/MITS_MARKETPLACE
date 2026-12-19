import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl bg-red-50 p-6 text-center text-red-900">
          <p className="font-semibold">Something went wrong.</p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 rounded-full border border-red-200 bg-white px-4 py-1.5 text-sm hover:bg-red-100"
          >
            Try again
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
