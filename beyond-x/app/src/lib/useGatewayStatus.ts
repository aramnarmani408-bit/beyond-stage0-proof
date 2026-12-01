import { useEffect, useState } from 'react'
import type { GatewayStatus } from './types'
import { getHealth } from './gateway'

/** Gateway health: GET /health (public, no cap unit). 60s poll + on visible. */
export function useGatewayStatus(): GatewayStatus {
  const [status, setStatus] = useState<GatewayStatus>({
    state: 'connecting',
    checkedAt: Date.now(),
  })
  useEffect(() => {
    let alive = true
    const check = async () => {
      const ok = await getHealth()
      if (alive) setStatus({ state: ok ? 'online' : 'offline', checkedAt: Date.now() })
    }
    check()
    const t = setInterval(check, 60000)
    const onVis = () => {
      if (!document.hidden) check()
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', check)
    window.addEventListener('offline', check)
    return () => {
      alive = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', check)
      window.removeEventListener('offline', check)
    }
  }, [])
  return status
}
