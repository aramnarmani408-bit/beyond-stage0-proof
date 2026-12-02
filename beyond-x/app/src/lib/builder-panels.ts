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

/** Words for a thing to BUILD (program/app/website). If one of these is
 *  present with a build verb, «ډیزاین» is a QUALITY of that thing — the
 *  shapes tool must NOT hijack the request. The design panel only fires
 *  for a pure shapes/drawing request (e.g. «شکلونه جوړ کړه»،
 *  «ډیزاین سټوډیو», «SVG جوړ کړه»). «پرو[ګږ]رام» covers both of arman's
 *  spellings (ږ and ګ). */
const BUILD_TARGET = /پرو[ګږ]رام|\bprogram\b|اپلیکیشن|اپلکیشن|ویب\s*پاڼه|ویبسایټ|سایټ|website|web\s?page|web\s?site/i
const BUILD_APP_TOKEN = /(^|[\s،؛:.!?])اپ([\s،؛:.!?]|$)/
function isBuildRequest(t: string): boolean {
  return (BUILD_TARGET.test(t) || BUILD_APP_TOKEN.test(t)) && BUILD_VERB.test(t)
}

/** The shapes tool: «ډیزاین» (design), SVG, or «شکل/شکلونه» (shape/
 *  shapes) as a standalone word — NOT inside «مشکل» (problem). */
const DESIGN_WORD = /ډیزاین|design|svg/i
const SHAPE_TOKEN = /(^|[\s،؛:.!?])(شکل|شکلونه)([\s،؛:.!?]|$)/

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
  if ((DESIGN_WORD.test(t) || SHAPE_TOKEN.test(t)) && req(t) && !isBuildRequest(t)) return 'design'
  if (/تمرین|practice/i.test(t) && req(t)) return 'training'
  if (/زما فایلونه|my files|فایلونه.*وښیه/i.test(t)) return 'files'
  if (/ښکلی کتاب|په ښکلي|ornate/i.test(t)) return 'ornate'
  if (/صحنه|scene video/i.test(t) && req(t)) return 'scene'
  if (/لوح|blackboard/i.test(t)) return 'lesson'
  if (/ریاضي.*(تمرین|زده کړه|حل)|math.*practice/i.test(t)) return 'math'
  if (/انځور.*(ایډیټ|سمول|سټوډیو)|image.*(edit|studio)/i.test(t)) return 'images'
  return null
}
