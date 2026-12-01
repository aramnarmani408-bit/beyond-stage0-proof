export function relDate(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  if (sameDay(d, now)) return 'نن'
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (sameDay(d, y)) return 'پرون'
  try {
    return d.toLocaleDateString('ps', { day: 'numeric', month: 'short' })
  } catch {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  }
}
