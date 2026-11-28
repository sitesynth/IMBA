// and hands it to the app through yptun://login?code=..&state=..  (the code is also shown, for the manual case).
import { NextRequest, NextResponse } from 'next/server'

const API = process.env.IMBA_API_URL || 'https://api.imba.live'
const COOKIE = 'imba_desktop'

const page = (body: string) =>
  new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<title>IMBA</title><body style="font-family:system-ui;background:#F3F0E9;color:#111;display:grid;place-items:center;min-height:100vh;margin:0">` +
      `<div style="max-width:420px;padding:24px;text-align:center">${body}</div>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  )

export async function GET(req: NextRequest) {
  const url = req.nextUrl
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.imba.live'
  const challenge = url.searchParams.get('challenge')
  const state = url.searchParams.get('state') || ''
  if (challenge) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(challenge) || !/^[A-Za-z0-9_-]{0,64}$/.test(state)) return page('<h2>Bad request</h2>')
    const res = NextResponse.redirect(new URL('/auth/login', origin))
    res.cookies.set(COOKIE, `${challenge}.${state}`, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' })
    return res
  }
  const pending = req.cookies.get(COOKIE)?.value
  const token = req.cookies.get('imba_token')?.value
  if (!pending) return NextResponse.redirect(new URL('/dashboard', origin))
  if (!token) return NextResponse.redirect(new URL('/auth/login', origin))
  const [ch, st] = pending.split('.')
  const r = await fetch(`${API}/v1/auth/app/code`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ challenge: ch }), cache: 'no-store',
  })
  const done = (html: string) => { const res = page(html); res.cookies.delete(COOKIE); return res }
  if (!r.ok) return done('<h2>Sign-in failed</h2><p>Close this tab and try again from the app.</p>')
  const { code } = await r.json()
  const link = `yptun://login?code=${encodeURIComponent(code)}&state=${encodeURIComponent(st || '')}`
  return done(`<h2>Signed in</h2><p>Returning to the IMBA app…</p><p><a href="${link}">Open the app</a></p><script>location.href=${JSON.stringify(link)}</script>`)
}
