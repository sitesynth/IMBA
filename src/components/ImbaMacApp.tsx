import { Download } from 'lucide-react'

const RELEASE = 'https://github.com/sitesynth/imba-client/releases/latest/download'
export const IMBA_MAC_URLS = {
  arm: `${RELEASE}/IMBA-macOS-AppleSilicon.dmg`,
  intel: `${RELEASE}/IMBA-macOS-Intel.dmg`,
}

export const IMBA_ANDROID_URL = '/api/download/android'
export const IMBA_IPHONE_URL = 'https://testflight.apple.com/join/5GPPPgj1'

const WINDOWS = 'https://github.com/sitesynth/imba-client/releases/download/v4.0.0-windows'
export const IMBA_WINDOWS_URLS = {
  x64: `${WINDOWS}/IMBA-4.0.0-x64-installer.exe`,
  arm: `${WINDOWS}/IMBA-4.0.0-arm64-installer.exe`,
}

export function ImbaMacApp({ locale = 'en', big = false }: { locale?: string; big?: boolean }) {
  const ru = locale !== 'en'
  return (
    <div
      className={`rounded-2xl ${big ? 'p-6 md:p-8' : 'p-4'}`}
      style={{ background: 'var(--yellow)', border: '2px solid var(--ink)', boxShadow: '5px 5px 0 0 var(--ink)' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="chip" style={{ background: 'var(--paper)', borderColor: 'var(--ink)' }}>
          {ru ? 'Новинка' : 'New'}
        </span>
        <span className="text-xs font-extrabold uppercase tracking-widest text-ink/60">macOS · Windows · Android · iPhone</span>
      </div>
      <p className={`font-black leading-tight mb-1.5 ${big ? 'text-2xl md:text-3xl' : 'text-lg'}`}>
        {ru ? 'Своё приложение IMBA для Mac, Windows, Android и iPhone' : 'The IMBA app for Mac, Windows, Android and iPhone'}
      </p>
      <p className="text-sm text-ink/75 leading-relaxed mb-4">
        {ru
          ? 'Входите в аккаунт, подписка подтягивается сама. Одна кнопка, и всё устройство идёт через VPN.'
          : 'Sign in and your subscription loads itself. One button and your whole device goes through the VPN.'}
      </p>
      <div className="flex gap-2 flex-wrap mb-3">
        <a href={IMBA_MAC_URLS.arm} className="flex items-center gap-1.5 pill pill-ink pill-sm w-fit text-xs">
          <Download className="w-3.5 h-3.5" strokeWidth={2.5} /> Apple Silicon (M1 и новее)
        </a>
        <a href={IMBA_MAC_URLS.intel} className="flex items-center gap-1.5 pill pill-paper pill-sm w-fit text-xs" style={{ border: '2px solid var(--ink)' }}>
          <Download className="w-3.5 h-3.5" strokeWidth={2.5} /> Intel
        </a>
        <a href={IMBA_ANDROID_URL} className="flex items-center gap-1.5 pill pill-ink pill-sm w-fit text-xs">
          <Download className="w-3.5 h-3.5" strokeWidth={2.5} /> Android (APK)
        </a>
        <a href={IMBA_IPHONE_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 pill pill-ink pill-sm w-fit text-xs">
          <Download className="w-3.5 h-3.5" strokeWidth={2.5} /> iPhone (TestFlight)
        </a>
        <a href={IMBA_WINDOWS_URLS.x64} className="flex items-center gap-1.5 pill pill-ink pill-sm w-fit text-xs">
          <Download className="w-3.5 h-3.5" strokeWidth={2.5} /> Windows
        </a>
        <a href={IMBA_WINDOWS_URLS.arm} className="flex items-center gap-1.5 pill pill-paper pill-sm w-fit text-xs" style={{ border: '2px solid var(--ink)' }}>
          <Download className="w-3.5 h-3.5" strokeWidth={2.5} /> Windows ARM
        </a>
      </div>
      <p className="text-xs font-bold text-ink/60">
        {ru
          ? 'iPhone: ставится через TestFlight, в App Store приложения пока нет.'
          : 'iPhone: installs through TestFlight, not in the App Store yet.'}
      </p>
    </div>
  )
}
