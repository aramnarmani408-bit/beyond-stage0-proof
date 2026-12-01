import { useEffect, useSyncExternalStore } from 'react'
import { loadQueue, saveQueue } from './store'

/** Offline queue (same key as the old app: beyondx-offline-queue-v1, max 5).
 *  A send that fails for lack of connectivity is queued, never lost.
 *  The queue flushes automatically on the window 'online' event and
 *  when the next message is sent while online. */

let queue: string[] = loadQueue()
const listeners = new Set<() => void>()
let flusher: ((text: string) => void) | null = null

function emit(): void {
  listeners.forEach((l) => l())
}

export function enqueueOffline(text: string): boolean {
  const t = text.trim()
  if (!t) return false
  queue = [...queue, t].slice(-5)
  saveQueue(queue)
  emit()
  return true
}

export function queueItems(): string[] {
  return [...queue]
}

function dequeueOffline(): string | null {
  const t = queue[0] ?? null
  if (t !== null) {
    queue = queue.slice(1)
    saveQueue(queue)
    emit()
  }
  return t
}

export function registerQueueFlusher(fn: ((text: string) => void) | null): void {
  flusher = fn
}

export function flushQueue(): void {
  if (!flusher) return
  let t: string | null
  while ((t = dequeueOffline()) !== null) flusher(t)
}

export function useOfflineQueue(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
    () => queue.length,
  )
}

/** Queued messages flush when connectivity returns (window 'online').
 *  The flusher is the caller's send — registered once per send identity. */
export function useOfflineFlush(send: (text: string) => void): void {
  useEffect(() => {
    registerQueueFlusher((t) => void send(t))
    const onOnline = () => flushQueue()
    window.addEventListener('online', onOnline)
    return () => {
      registerQueueFlusher(null)
      window.removeEventListener('online', onOnline)
    }
  }, [send])
}
