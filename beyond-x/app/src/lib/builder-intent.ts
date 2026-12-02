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

const BUILD_VERB = /جوړ|build|make|create|ولیکه|چلوه|run|جوړه کړه|راجوړ|لیکل/
const REQUEST = /زما لپاره|ما ته|راته|وګوره|ولټوه|راځه|یوه |یو /
const URL_RE = /https?:\/\/\S+/

function req(t: string): boolean {
  return BUILD_VERB.test(t) || REQUEST.test(t)
}

/** «اپ» as a standalone word only: the substring form (اپ\s) also matched
 *  «چاپ» (print) — which is exactly the word a code request uses
 *  («چاپ کړي»), mis-routing code asks to the app builder. */
const APP_WORD = /اپلیکیشن|اپلکیشن|apk|\bapp\b/i
const APP_TOKEN = /(^|[\s،؛:.!?])اپ([\s،؛:.!?]|$)/

export function detectBuilderIntent(text: string): BuilderIntent | null {
  const t = text.trim()
  if (!t) return null
  // (d) JD39 P0: icon/logo intent — checked FIRST. An icon ask must NOT
  // fall through to the diagram doing (empty rect) or to the app builder
  // (an icon request mentioning «اپ» is still an icon, not an app; app
  // requests contain no icon words, so icon-first is safe). Gated by
  // req() so a plain question («لوګو څه دی؟») falls through.
  if (req(t) && /(لوګو|ایکون|آیکون|نښان)/.test(t))
    return { doing: 'image', spec: { prompt: t, logo: true }, reply: 'انځور جوړ شو.' }
  if ((APP_WORD.test(t) || APP_TOKEN.test(t)) && BUILD_VERB.test(t))
    return {
      doing: 'appbuilder',
      spec: { prompt: t },
      reply: 'اپ جوړېږي — لومړی یې ژوندی ښیم، بیا یې APK درکوم.',
    }
  if ((/ویب\s*پاڼه|ویبسایټ|سایټ|website|web\s?page|web\s?site/i.test(t)) && req(t))
    return {
      doing: 'website',
      spec: { prompt: t },
      reply: 'ویب پاڼه جوړېږي — لاندې یې ژوندی وګوره.',
    }
  if ((/کوډ|پروګرام|پایتون|\bcode\b|\bprogram\b|python|javascript/i.test(t)) && req(t))
    return {
      doing: 'code',
      spec: { prompt: t },
      reply: 'کوډ لیکل کېږي — لاندې یې وګوره، چلوې یې هم شم.',
    }
  const url = t.match(URL_RE)
  if (url)
    return { doing: 'browser', spec: { url: url[0] }, reply: 'پاڼه لوستل کېږي…' }
  if (/انټرنېټ|انټرنت|ګوګل|search the web/i.test(t) && req(t))
    return { doing: 'browser', spec: { query: t }, reply: 'په انټرنېټ کې لټول کېږي…' }
  if (/لټون|پلټنه|search/i.test(t) && /انټرنېټ|ګوګل|web/i.test(t))
    return { doing: 'browser', spec: { query: t }, reply: 'په انټرنېټ کې لټول کېږي…' }
  const panel = detectPanel(t)
  if (panel)
    return { doing: 'panel', spec: { panel, prompt: t }, reply: panelReply(panel) }
  return null
}
