import { Component } from 'react'
import type { ReactNode } from 'react'
import { OfflineScreen } from '@/components/offline-screen'

// Pages are loaded on demand. A failed load (offline, or an old tab after a deploy) is a render error, which
// without a boundary unmounts the whole app to a blank screen.
export class LoadErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <OfflineScreen /> : this.props.children
  }
}
