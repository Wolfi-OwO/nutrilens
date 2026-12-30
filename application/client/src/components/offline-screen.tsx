import { WifiOff } from 'lucide-react'
import { FormattedMessage } from 'react-intl'
import { Button } from '@/components/ui/button'

/** Shown instead of a blank or "signed out" page when the app or one of its parts cannot be fetched. */
export function OfflineScreen() {
  return (
    <div role="alert" className="mx-auto flex max-w-sm flex-col items-center gap-3 px-6 py-24 text-center">
      <WifiOff size={32} strokeWidth={1.75} className="text-muted-foreground" aria-hidden="true" />
      <h1 className="font-display text-xl font-semibold text-foreground">
        <FormattedMessage id="offline.title" />
      </h1>
      <p className="text-sm text-muted-foreground">
        <FormattedMessage id="offline.body" />
      </p>
      <Button onClick={() => window.location.reload()}>
        <FormattedMessage id="common.tryAgain" />
      </Button>
    </div>
  )
}
