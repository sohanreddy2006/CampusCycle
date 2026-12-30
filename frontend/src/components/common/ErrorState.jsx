import { TriangleAlert, RefreshCw } from 'lucide-react'

function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  compact = false,
}) {
  if (compact) {
    return (
      <div role="alert" className="p-5 text-center space-y-2">
        <TriangleAlert className="h-6 w-6 text-red-500 mx-auto" aria-hidden="true" />
        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{title}</p>
        {message && <p className="text-xs text-stone-500 dark:text-stone-400">{message}</p>}
        {onRetry && (
          <button type="button" onClick={onRetry} className="neo-btn-secondary px-3 py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {retryLabel}
          </button>
        )}
      </div>
    )
  }

  return (
    <div role="alert" className="neo-card p-8 text-center space-y-3">
      <TriangleAlert className="h-10 w-10 text-red-500 mx-auto" aria-hidden="true" />
      <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">{title}</h3>
      {message && <p className="text-sm text-stone-500 dark:text-stone-400">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="neo-btn-primary px-4 py-2 text-sm">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </button>
      )}
    </div>
  )
}

export default ErrorState
