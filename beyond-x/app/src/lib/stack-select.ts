/** Workspace Prototype v1 — Tech Stack Selection (part of the Plan).
 *
 * Small, honest, rule-based: look at the request and suggest the stack
 * that lets the prototype test pass, with ONE line of reason.
 *
 * Rules (frozen scope):
 * - Prefer HTML/CSS/JS when live preview matters and it must be fast
 *   on the A10. R-8 previews real multi-file HTML/CSS/JS projects in
 *   the sandboxed iframe, so this is the default, including the
 *   school-management acceptance test.
 * - Suggest React only when the request explicitly asks for React.
 *   Phase 4 closure: React/TSX now previews for real through a lazy
 *   in-browser transform (react-preview.ts) inside the same sandboxed
 *   iframe; HTML stays the light default for the A10.
 * - Storage in the prototype is ALWAYS localStorage (D1 is server
 *   persistence, for later — not built here).
 * - Capacitor for Android is the APK route — a later step, NOT built
 *   in the prototype; mentioned only so the plan is honest about it. */

export interface StackSuggestion {
  framework: 'html' | 'react'
  storage: 'localStorage' | 'D1'
  android: string
  reason: string
  previewNote: string
}

const REACT_RE = /react|ری‌اکټ|ری اکټ|ریاکت/i

export function suggestStack(prompt: string, doing?: string): StackSuggestion {
  if (doing === 'code') {
    return {
      framework: 'html',
      storage: 'localStorage',
      android: '—',
      reason: 'کوډ دی، نه اپ — سټېک ته اړتیا نشته.',
      previewNote: 'کوډ په Code tab کې ښودل کېږي.',
    }
  }
  if (REACT_RE.test(prompt)) {
    return {
      framework: 'react',
      storage: 'localStorage',
      android: 'Capacitor — وروسته (APK په پروټوټایپ کې نشته)',
      reason: 'تاسو په څرګنده توګه React وغوښت — څو برخې/پاڼې ته اړتیا ده.',
      previewNote: 'React/TSX په Preview tab کې په رښتیا چلېږي (سپک runtime یوازې د اړتیا پر وخت بارېږي).',
    }
  }
  return {
    framework: 'html',
    storage: 'localStorage',
    android: 'Capacitor — وروسته (APK په پروټوټایپ کې نشته)',
    reason: 'HTML/CSS/JS په څو فایلونو کې هم ژوندۍ مخکتنه لري او په A10 کې سپک او چټک دی.',
    previewNote: 'د څو فایلونو HTML/CSS/JS مخکتنه په Preview tab کې کار کوي.',
  }
}
