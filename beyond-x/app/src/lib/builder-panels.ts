/** Panel intents (the remaining systems). Explicit asks only — a bare
 *  word ("کتاب") is a living-answer question, not a panel request. */

export type PanelKind =
  | 'images' | 'games' | 'language' | 'books' | 'islamic' | 'bridge'
  | 'mobile' | 'decision' | 'design' | 'training' | 'files' | 'ornate'
  | 'scene' | 'lesson' | 'math'

const BUILD_VERB = /جوړ|build|make|create|ولیکه|چلوه|run|جوړه کړه|راجوړ|لیکل/
const REQUEST = /زما لپاره|ما ته|راته|وګوره|ولټوه|راځه|یوه |یو /

function req(t: string): boolean {
  return BUILD_VERB.test(t) || REQUEST.test(t)
}

const REPLIES: Record<PanelKind, string> = {
  images: 'انځور سټوډیو پرانیستل شوه — انځور جوړ کړه، وڅېړه، یا یې حالت وګوره.',
  games: 'لوبه جوړېږي — توضیحات ولیکه، بیا به یې ولوبوې.',
  language: 'ژبې پرانیستل شوې — ژباړه، ګرامر، یا د کلمې معنی.',
  books: 'کتابونه پرانیستل شول — ولټوه، ولوله، پوښتنه وکړه.',
  islamic: 'اسلامي برخه پرانیستل شوه — قرآن، حدیث، پوښتنه.',
  bridge: 'پل پرانیستل شو — فورمې او مسلکي اسناد.',
  mobile: 'موبایل کنټرول پرانیستل شو — د تلیفون معلومات او چارې.',
  decision: 'پرېکړه پرانیستل شوه — انتخابونه پرتله کړه.',
  design: 'ډیزاین پرانیستل شو — شکلونه جوړ کړه.',
  training: 'تمرین پرانیستل شو — پښتو زده کړه، په کچه.',
  files: 'ستا فایلونه — جوړ شوي سایټونه، اپونه، کوډونه.',
  ornate: 'ښکلی کتاب پرانیستل شو — قرآن او حدیث په ښکلي ډول ولوله.',
  scene: 'د صحنې ویډیو پرانیستل شوه — صحنه جوړه کړه، ویډیو یې واخله.',
  lesson: 'درس پرانیستل شو — په لوح زده کړه.',
  math: 'ریاضي پرانیستل شوه — حساب وکړه، واحدونه بدل کړه.',
}

export function panelReply(panel: PanelKind): string {
  return REPLIES[panel]
}

export function detectPanel(t: string): PanelKind | null {
  if (/لوبه|game/i.test(t) && req(t)) return 'games'
  if (/ژباړه|ګرامر|translate|grammar/i.test(t)) return 'language'
  if (/کتاب/.test(t) && /لټو|وموم|پیدا|پوښتنه|search|find/i.test(t)) return 'books'
  if (/سورت|د .* سورت|آیت.*\d|آیت وګوره|آیت ولوله/i.test(t)) return 'islamic'
  if (/فورم|عریضه|درخواست|bridge/i.test(t) && req(t)) return 'bridge'
  if (/موبایل.*(کنټرول|معلومات|وضعیت)|تلیفون.*معلومات/i.test(t)) return 'mobile'
  if (/پرېکړه|decision/i.test(t) && req(t)) return 'decision'
  if (/ډیزاین|design/i.test(t) && req(t)) return 'design'
  if (/تمرین|practice/i.test(t) && req(t)) return 'training'
  if (/زما فایلونه|my files|فایلونه.*وښیه/i.test(t)) return 'files'
  if (/ښکلی کتاب|په ښکلي|ornate/i.test(t)) return 'ornate'
  if (/صحنه|scene video/i.test(t) && req(t)) return 'scene'
  if (/لوح|blackboard/i.test(t)) return 'lesson'
  if (/ریاضي.*(تمرین|زده کړه|حل)|math.*practice/i.test(t)) return 'math'
  if (/انځور.*(ایډیټ|سمول|سټوډیو)|image.*(edit|studio)/i.test(t)) return 'images'
  return null
}
