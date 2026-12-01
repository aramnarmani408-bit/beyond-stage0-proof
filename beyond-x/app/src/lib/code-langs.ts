/** The 21 code languages (gateway §7) + file extensions. */

export const LANG_NAMES: Record<string, string> = {
  python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', rust: 'Rust',
  go: 'Go', java: 'Java', c: 'C', cpp: 'C++', csharp: 'C#', php: 'PHP',
  ruby: 'Ruby', swift: 'Swift', kotlin: 'Kotlin', dart: 'Dart', html: 'HTML',
  css: 'CSS', sql: 'SQL', bash: 'Bash', r: 'R', lua: 'Lua', zig: 'Zig',
}

export const FALLBACK_LANGS = Object.keys(LANG_NAMES)

/** Runnable on the gateway (code/run only accepts these two). */
export const RUNNABLE = ['python', 'javascript']

export function fileExt(lang: string): string {
  if (lang === 'python') return 'py'
  if (lang === 'javascript') return 'js'
  if (lang === 'typescript') return 'ts'
  if (lang === 'html') return 'html'
  if (lang === 'css') return 'css'
  return 'txt'
}
