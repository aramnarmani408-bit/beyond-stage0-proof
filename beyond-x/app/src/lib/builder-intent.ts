import { detectPanel, panelReply } from './builder-panels'

/** Builder intent detection (chat → builder doing). First match wins.
 *  Only REQUESTS route here (a build verb or a request phrase must be
 *  present) — plain questions ("ویب پاڼه څه ده؟") fall through to
 *  living-answer. Order: icon > appbuilder > website > code > browser > panel. */

export type BuilderDoing = 'code' | 'website' | 'appbuilder' | 'browser' | 'panel' | 'image'

export interface BuilderIntent {
  doing: BuilderDoing
  spec: Record<string, unknown>
  reply: string
}

const BUILD_VERB = /جوړ|build|make|create|ولیکه|چلوه|run|جوړه کړه|راجوړ|لیکل/i
const REQUEST = /زما لپاره|ما ته|راته|وګوره|ولټوه|راځه|یوه |یو /
const URL_RE = /https?:\/\/\S+/

function req(t: string): boolean {
  return BUILD_VERB.test(t) || REQUEST.test(t)
}

/** W-4: edit verbs for an EXISTING project. Pashto forms require the
 *  imperative کړه/کړئ/کړ so nouns («بدلون څه دی؟») never match. */
const EDIT_VERB =
  /(بدل|سم|زیات|ورزیات|اضافه|لرې|ړنګ|کم|تازه)\s*(کړه|کړئ|کړ|کړي)|بدلوه|سموه|\b(edit|change|fix|update|add|remove|delete|rename|replace|improve|modify)\b|\bmake\s+(it|this)\b/i

/** A text-edit ask («دا جمله سم کړه», "fix this sentence") is not a
 *  project edit — unless it names the project/app itself. */
const NON_PROJECT_OBJECT =
  /جمله|متن|شعر|غزل|ژباړه|\b(sentence|grammar|spelling|translation|essay|poem)\b/i
const PROJECT_OBJECT = /اپ|پروژه|ویب|سایټ|\b(app|project|website|site|page)\b/i

export function isEditIntent(text: string): boolean {
  const n = norm(text.trim())
  if (!EDIT_VERB.test(n)) return false
  return !(NON_PROJECT_OBJECT.test(n) && !PROJECT_OBJECT.test(n))
}

/** W-4: an explicit NEW project («نوی اپ جوړ کړه», "create a new
 *  app") is creation even when it also mentions an edit verb —
 *  it must never be routed onto the active project. */
const EXPLICIT_NEW =
  /(نوی|نوې|بل)\s+(اپ|پروژه|پروګرام|ویبسایټ|سایټ)|\b(new|another)\s+(app|website|web\s?site|project|program)\b/i

export function isExplicitNewProject(text: string): boolean {
  return EXPLICIT_NEW.test(norm(text.trim()))
}

/** Arman's spelling «پروږرام» uses ږ (U+0696) where the standard
 *  «پروګرام» uses ګ (U+06AB). Normalise ږ→ګ once so every regex below
 *  matches BOTH spellings. Only the MATCHING is normalised — the
 *  original text is kept for spec.prompt and the URL. */
const norm = (s: string) => s.replace(/ږ/g, 'ګ')

/** «اپ» as a standalone word only: the substring form (اپ\s) also matched
 *  «چاپ» (print) — which is exactly the word a code request uses
 *  («چاپ کړي»), mis-routing code asks to the app builder. */
const APP_WORD = /اپلیکیشن|اپلکیشن|apk|\bapp\b/i
const APP_TOKEN = /(^|[\s،؛:.!?])اپ([\s،؛:.!?]|$)/

const WEBSITE_WORD = /ویب\s*پاڼه|ویبسایټ|سایټ|website|web\s?page|web\s?site/i
/** «آنلاین … پروګرام» is an online program = a website/web app. It
 *  routes to `website` (a working site live in-chat) when «آنلاین» is
 *  present with a program word; a program without «آنلاین» stays `code`. */
function isOnlineProgram(n: string): boolean {
  return /آنلاین|online/i.test(n) && /پروګرام|\bprogram\b/i.test(n)
}

export function detectBuilderIntent(text: string): BuilderIntent | null {
  const t = text.trim()
  if (!t) return null
  const n = norm(t)
  // (d) JD39 P0: icon/logo intent — checked FIRST. An icon ask must NOT
  // fall through to the diagram doing (empty rect) or to the app builder
  // (an icon request mentioning «اپ» is still an icon, not an app; app
  // requests contain no icon words, so icon-first is safe). Gated by
  // req() so a plain question («لوګو څه دی؟») falls through.
  if (req(n) && /(لوګو|ایکون|آیکون|نښان)/.test(n))
    return { doing: 'image', spec: { prompt: t, logo: true }, reply: 'انځور جوړ شو.' }
  if ((APP_WORD.test(n) || APP_TOKEN.test(n)) && BUILD_VERB.test(n))
    return {
      doing: 'appbuilder',
      spec: { prompt: t },
      reply: 'اپ جوړېږي — لومړی یې ژوندی ښیم، بیا یې APK درکوم.',
    }
  if ((WEBSITE_WORD.test(n) || isOnlineProgram(n)) && req(n))
    return {
      doing: 'website',
      spec: { prompt: t },
      reply: 'ویب پاڼه جوړېږي — لاندې یې ژوندی وګوره.',
    }
  if ((/کوډ|پروګرام|پایتون|\bcode\b|\bprogram\b|python|javascript/i.test(n)) && req(n))
    return {
      doing: 'code',
      spec: { prompt: t },
      reply: 'کوډ لیکل کېږي — لاندې یې وګوره، چلوې یې هم شم.',
    }
  const url = t.match(URL_RE)
  if (url)
    return { doing: 'browser', spec: { url: url[0] }, reply: 'پاڼه لوستل کېږي…' }
  if (/انټرنېټ|انټرنت|ګوګل|search the web/i.test(n) && req(n))
    return { doing: 'browser', spec: { query: t }, reply: 'په انټرنېټ کې لټول کېږي…' }
  if (/لټون|پلټنه|search/i.test(n) && /انټرنېټ|ګوګل|web/i.test(n))
    return { doing: 'browser', spec: { query: t }, reply: 'په انټرنېټ کې لټول کېږي…' }
  const panel = detectPanel(n)
  if (panel)
    return { doing: 'panel', spec: { panel, prompt: t }, reply: panelReply(panel) }
  return null
}
