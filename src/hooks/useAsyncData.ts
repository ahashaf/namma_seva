import { useCallback, useEffect, useState } from 'react'

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/**
 * Small async-data hook used by feature pages. The loader must be memoised by
 * the caller; changing `deps` triggers a reload and cancels stale writes.
 */
export function useAsyncData<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: true, error: null })
  const [nonce, setNonce] = useState(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps)

  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, loading: true, error: null }))
    run()
      .then((data) => {
        if (active) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (active)
          setState({
            data: null,
            loading: false,
            error: error instanceof Error ? error.message : 'The demo service failed.',
          })
      })
    return () => {
      active = false
    }
  }, [run, nonce])

  return { ...state, reload: () => setNonce((value) => value + 1) }
}
