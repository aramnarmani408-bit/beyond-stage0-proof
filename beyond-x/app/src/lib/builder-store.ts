/** Built artifacts (websites, apps, code) saved on-device so the
 *  Files panel can list, open, download and delete them. Same
 *  localStorage pattern as the chat store; capped at 30 items. */

export interface BuiltItem {
  id: string
  kind: 'website' | 'app' | 'code'
  title: string
  content: string
  lang?: string
  createdAt: number
}

const KEY = 'beyondx-builder-v1'
const MAX_ITEMS = 30

export function listBuilt(): BuiltItem[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const list = JSON.parse(raw) as BuiltItem[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveBuilt(item: Omit<BuiltItem, 'id' | 'createdAt'>): BuiltItem {
  const full: BuiltItem = {
    ...item,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    createdAt: Date.now(),
  }
  const list = [full, ...listBuilt()].slice(0, MAX_ITEMS)
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* storage full — the item stays in memory only */
  }
  return full
}

export function removeBuilt(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(listBuilt().filter((i) => i.id !== id)))
  } catch {
    /* ignore */
  }
}

export function downloadText(name: string, content: string, mime = 'text/html'): void {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
