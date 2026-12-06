import { Send } from 'lucide-react'
import { CopyButton } from '@/components/CopyButton'

// Telegram MTProto proxy (fake-TLS): Russian entry -> tunnel -> Geneva.
// Change the host here to move every cabinet at once.
const TG_PROXY = {
  server: '171.22.239.237',
  port: '443',
  secret: 'ee732b54881377bf1aec5e7197db62004663646e332e6d656d627269612e7275',
}
export const TG_PROXY_URL = `https://t.me/proxy?server=${TG_PROXY.server}&port=${TG_PROXY.port}&secret=${TG_PROXY.secret}`

/** Free Telegram proxy block. Always visible in the cabinet, subscription not required. */
export function TelegramProxy({ locale = 'ru' }: { locale?: string }) {
  const ru = locale !== 'en'
  const rows: [string, string][] = [
    [ru ? 'Сервер' : 'Server', TG_PROXY.server],
    [ru ? 'Порт' : 'Port', TG_PROXY.port],
    [ru ? 'Секрет' : 'Secret', TG_PROXY.secret],
  ]
  return (
    <div
      className="rounded-2xl p-4 md:p-5"
      style={{ background: 'var(--yellow)', border: '2px solid var(--ink)', boxShadow: '5px 5px 0 0 var(--ink)' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="chip" style={{ background: 'var(--paper)', borderColor: 'var(--ink)' }}>
          {ru ? 'Бесплатно' : 'Free'}
        </span>
        <span className="text-xs font-extrabold uppercase tracking-widest text-ink/60">Telegram</span>
      </div>
      <p className="text-xl md:text-2xl font-black leading-tight mb-1.5">
        {ru ? 'Телега всегда едет' : 'Telegram always rolls'}
      </p>
      <p className="text-sm text-ink/75 leading-relaxed mb-4">
        {ru
          ? 'Прокси для Telegram работает без VPN и без подписки: нажмите кнопку, Telegram сам подставит все поля.'
          : 'A Telegram proxy that works without a VPN or a subscription: press the button and Telegram fills in every field.'}
      </p>
      <a href={TG_PROXY_URL} className="flex items-center justify-center gap-1.5 pill pill-ink pill-sm w-full text-xs mb-4">
        <Send className="w-3.5 h-3.5" strokeWidth={2.5} />
        {ru ? 'Подключить прокси в Telegram' : 'Connect the proxy in Telegram'}
      </a>
      <ol className="space-y-1.5 text-sm font-semibold text-ink/75 mb-4 list-decimal pl-5">
        <li>{ru ? 'Нажмите кнопку выше на телефоне, где стоит Telegram.' : 'Press the button above on the phone with Telegram.'}</li>
        <li>{ru ? 'В окне Telegram выберите «Подключить прокси».' : 'In the Telegram dialog choose “Connect proxy”.'}</li>
        <li>{ru ? 'Готово: рядом с чатами появится значок щита.' : 'Done: a shield icon appears next to your chats.'}</li>
      </ol>
      <details className="rounded-xl px-3 py-2" style={{ background: 'var(--paper)', border: '2px solid var(--ink)' }}>
        <summary className="text-xs font-extrabold cursor-pointer">
          {ru ? 'Ввести вручную: Настройки → Данные → Прокси → MTProto' : 'Enter manually: Settings → Data → Proxy → MTProto'}
        </summary>
        <div className="mt-3 space-y-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-widest text-ink/50 w-16 shrink-0">{label}</span>
              <p className="text-xs font-mono break-all select-all flex-1">{value}</p>
              <CopyButton text={value} />
            </div>
          ))}
          <p className="text-xs font-bold text-ink/60">
            {ru ? 'Логин и пароль не нужны, тип прокси: MTProto.' : 'No login or password needed, proxy type: MTProto.'}
          </p>
        </div>
      </details>
    </div>
  )
}
