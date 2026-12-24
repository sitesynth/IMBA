import { NextResponse } from 'next/server'

// Always sends the visitor to the newest IMBA Android APK on GitHub.
// GitHub's own /releases/latest/ can't be used: the "Latest" flag sits on
// whichever platform was released last (now macOS), so it often has no APK.
// The release list is cached for 10 minutes to stay under GitHub's API limit.
const ASSET = 'IMBA-Android.apk'
const FALLBACK =
  'https://github.com/sitesynth/imba-client/releases/download/v4.0.0-android/IMBA-Android.apk'

type Release = {
  draft: boolean
  prerelease: boolean
  published_at: string | null
  assets: { name: string; browser_download_url: string }[]
}

export async function GET() {
  try {
    const res = await fetch(
      'https://api.github.com/repos/sitesynth/imba-client/releases?per_page=50',
      { headers: { Accept: 'application/vnd.github+json' }, next: { revalidate: 600 } },
    )
    if (res.ok) {
      const releases = (await res.json()) as Release[]
      const newest = releases
        .filter((r) => !r.draft && !r.prerelease && r.assets.some((a) => a.name === ASSET))
        .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))[0]
      const url = newest?.assets.find((a) => a.name === ASSET)?.browser_download_url
      if (url) return NextResponse.redirect(url, { status: 302 })
    }
  } catch {}
  return NextResponse.redirect(FALLBACK, { status: 302 })
}
