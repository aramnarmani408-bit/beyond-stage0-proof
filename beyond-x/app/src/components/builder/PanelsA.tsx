import { useEffect, useState } from 'react'
import { Box, Btn, Note } from './panel-ui'

/** Access Bridge: the separate Manus app (forms + professional
 *  documents + living courses + search + daily data) connected to X.
 *  X links to it; the bridge calls the same gateway guest API. */

export const BRIDGE_URL = 'https://accessbridge-gqt3wswf.manus.space'

export function BridgeView() {
  return (
    <Box title="پل — فورمې او مسلکي اسناد">
      <p className="text-sm leading-relaxed text-ink dark:text-white">
        پل یو جلا اپ دی چې له X سره نښلول شوی — د افغانستان فورمې،
        عریضې، CV، قراردادونه، رسمي لیکونه، ژوندي کورسونه، لټون او ورځني
        معلومات پکې دي.
      </p>
      <a
        href={BRIDGE_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
      >
        پل پرانیزه
      </a>
      <div className="space-y-1 text-sm text-ink dark:text-white">
        <div>۱. فورمې او کړنلارې — د افغانستان رسمي فورمې (کومې فورمې مهمې دي، دا مالک وايي)</div>
        <div>۲. مسلکي اسناد — CV، عریضه، قرارداد، رسمي لیک، په بشپړ رسمي جوړښت</div>
        <div>۳. ژوندي کورسونه — له کتابه جوړ شوی کورس</div>
        <div>۴. لټون — په انټرنېټ کې لټون</div>
        <div>۵. ورځني معلومات — نرخونه، هوا، خبرونه</div>
      </div>
      <Note>پل د X له ګیټوې سره خبرې کوي — هماغه حساب، هماغه حد. د پل خپرول د مالک په لاس کې دي.</Note>
    </Box>
  )
}

/** Mobile control: on-device info + actions (local only — no server). */

export function MobileView() {
  const [battery, setBattery] = useState<string>('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean }> }
    nav.getBattery?.()
      .then((b) => setBattery(`${Math.round(b.level * 100)}%${b.charging ? ' (چارجېږي)' : ''}`))
      .catch(() => undefined)
  }, [])

  return (
    <Box title="موبایل کنټرول">
      <div className="space-y-1 text-sm text-ink dark:text-white">
        <div>تلیفون: {navigator.userAgent.slice(0, 80)}</div>
        <div>
          پرده: {window.innerWidth}×{window.innerHeight} — انټرنېټ: {navigator.onLine ? 'شتون لري' : 'نشته'}
        </div>
        <div>ژبه: {navigator.language}</div>
        {battery && <div>بیټرۍ: {battery}</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn
          onClick={() => {
            navigator.vibrate?.(200)
            setMsg('وایبریشن وشو ✓')
          }}
        >
          وایبریشن
        </Btn>
        <Btn
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href)
              setMsg('لینک کاپي شو ✓')
            } catch {
              setMsg('کاپي ناکامه شوه')
            }
          }}
        >
          لینک کاپي کړه
        </Btn>
        {(navigator as Navigator & { share?: (d: { title: string; url: string }) => Promise<void> }).share && (
          <Btn
            onClick={async () => {
              try {
                await (navigator as Navigator & { share: (d: { title: string; url: string }) => Promise<void> }).share({
                  title: 'BEYOND X',
                  url: window.location.href,
                })
                setMsg('شریک شو ✓')
              } catch {
                /* user cancelled */
              }
            }}
          >
            شریک کړه
          </Btn>
        )}
      </div>
      {msg && <Note>{msg}</Note>}
      <Note>
        د تلیفون بشپړ کنټرول (انسټالول، تنظیمات) د انډرایډ اجازې ته اړتیا
        لري — X هېڅکله داسې کار نه کوي چې انډرایډ یې بند کړي، او نه یې
        بریالی ښيي.
      </Note>
    </Box>
  )
}
