import { useEffect, useState } from 'react'
import { FormattedMessage } from 'react-intl'
import { Button } from '@/components/ui/button'

/** Registers the service worker and offers the new build once one is waiting, so no tab stays on an old one. */
export function UpdatePrompt() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let registration: ServiceWorkerRegistration | undefined
    void navigator.serviceWorker.register('/sw.js').then((reg) => {
      registration = reg
      // A first install has nothing to replace, hence the controller check.
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const next = reg.installing
        next?.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) setWaiting(next)
        })
      })
    })
    const check = () => {
      if (document.visibilityState === 'visible') void registration?.update().catch(() => undefined)
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  if (!waiting) return null

  const apply = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    waiting.postMessage('SKIP_WAITING')
  }

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-3 z-[70] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-elev-2"
    >
      <span>
        <FormattedMessage id="update.ready" />
      </span>
      <Button size="sm" onClick={apply}>
        <FormattedMessage id="update.reload" />
      </Button>
    </div>
  )
}
