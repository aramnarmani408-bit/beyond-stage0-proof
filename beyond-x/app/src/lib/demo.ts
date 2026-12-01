import type { Chat } from './types'
import { uid } from './store'

/** Demo conversation for the first preview + visual QA (?demo=1). In-memory only. */
export function demoChat(): Chat {
  const now = Date.now()
  return {
    id: 'demo-' + uid(),
    title: 'سلام، ته څوک یې؟',
    createdAt: now - 60000,
    updatedAt: now,
    messages: [
      { id: uid(), role: 'user', text: 'سلام، ته څوک یې؟', createdAt: now - 60000 },
      {
        id: uid(),
        role: 'assistant',
        text: 'سلام! زه BEYOND X یم — ستا پښتو ژبې مصنوعي ملګری. زه درسره مرسته کوم: پوښتنې ځوابوم، سندونه جوړوم، درسونه درکوم، انځورونه جوړوم او ستا د شعرونو کتابتون کې درسره یم. څه درته وکړم؟',
        createdAt: now - 55000,
      },
      { id: uid(), role: 'user', text: 'ما ته د پښتو شعر په اړه یو څه ووایه', createdAt: now - 30000 },
      {
        id: uid(),
        role: 'assistant',
        text: 'پښتو شعر د زړه ژبه ده — غزل، نظم او سندرې یې درې لویې بڼې دي. غزل کې قافیه او ردیف د موسیقۍ په څېر تکرارېږي؛ لکه د رحمان بابا دا بیت:\n\n«زه رحمان په خپله ژبه وایم\nچې دا نړۍ ده د مینې ځای»\n\nکه وغواړې، یو بشپړ درس درته جوړ کړم — له مثاله، تمرین او پوښتنو سره.',
        createdAt: now - 20000,
      },
    ],
  }
}

export const HOME_SUGGESTIONS: string[] = [
  'ما ته یو غزل ولیکه',
  'د افغانستان په اړه راته ووایه',
  'یو سند را جوړ کړه',
  'انګلیسي زده کړه',
]
