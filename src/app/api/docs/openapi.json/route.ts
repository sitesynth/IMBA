// The backend's OpenAPI schema cut down to the partner API (/v1/partner/*).
const API_ORIGIN = process.env.IMBA_API_URL ?? 'https://api.imba.live'
const PUBLIC_API = 'https://api.imba.live'

type Obj = Record<string, unknown>

export async function GET() {
  const res = await fetch(`${API_ORIGIN}/openapi.json`, { next: { revalidate: 300 } })
  if (!res.ok) return Response.json({ error: 'API schema unavailable' }, { status: 502 })
  const spec = await res.json()

  const paths = Object.fromEntries(
    Object.entries(spec.paths as Record<string, Record<string, Obj>>)
      .filter(([path]) => path.startsWith('/v1/partner/'))
      .map(([path, ops]) => [path, Object.fromEntries(
        Object.entries(ops).map(([method, op]) => [method, {
          ...op,
          // The key is entered once via "Authorize", so drop the raw auth headers.
          parameters: ((op.parameters ?? []) as { in: string; name: string }[])
            .filter(p => !(p.in === 'header' && /^(authorization|x-api-key)$/i.test(p.name))),
        }]),
      )]),
  )

  // Keep only the schemas the partner paths actually reference.
  const all = (spec.components?.schemas ?? {}) as Obj
  const schemas: Obj = {}
  const collect = (node: unknown) => {
    for (const [, name] of JSON.stringify(node).matchAll(/#\/components\/schemas\/([^"]+)/g)) {
      if (name in schemas || !(name in all)) continue
      schemas[name] = all[name]
      collect(all[name])
    }
  }
  collect(paths)

  return Response.json({
    openapi: spec.openapi,
    info: {
      title: 'IMBA Partner API',
      version: spec.info.version,
      description: 'Sell eSIM and VPN. Press Authorize and paste your key (imba_live_…). Requests made here are real and can spend your balance.',
    },
    servers: [{ url: PUBLIC_API }],
    security: [{ apiKey: [] }],
    paths,
    components: { schemas, securitySchemes: { apiKey: { type: 'http', scheme: 'bearer' } } },
  })
}
