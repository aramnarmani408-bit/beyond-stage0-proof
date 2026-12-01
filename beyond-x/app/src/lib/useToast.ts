import { useCallback, useRef, useState } from 'react'

/** Toast: one short message pill, auto-clears after 2.2s. */
export function useToast() {
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToastMsg(null), 2200)
  }, [])
  return { toastMsg, toast }
}
