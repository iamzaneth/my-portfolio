import { Component, Suspense, type ReactNode } from 'react'

export default class DetailBoundary extends Component<{ children: ReactNode; onDismiss: () => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return <div className="detail-load-error">
      <p role="alert">These details could not load. Refresh the page to try again.</p>
      <button type="button" className="button secondary-button" onClick={this.props.onDismiss}>Dismiss</button>
    </div>
    return <Suspense fallback={<p className="sr-only" role="status">Loading details…</p>}>{this.props.children}</Suspense>
  }
}
