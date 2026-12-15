'use client'
import { useState, useEffect } from 'react'
import { Server, MapPin, RefreshCw, CheckCircle, XCircle, Clock } from 'lucide-react'
import { NodeDiagnostics, DiagnosticData, AttackReport } from '@/components/NodeDiagnostics'
import { getAdminToken } from '@/lib/admin-api'

const COUNTRY_FLAG: Record<string, string> = {
  PT: '🇵🇹', US: '🇺🇸', NL: '🇳🇱', CZ: '🇨🇿', CH: '🇨🇭', DE: '🇩🇪',
  FR: '🇫🇷', GB: '🇬🇧', FI: '🇫🇮', SE: '🇸🇪', NO: '🇳🇴', PL: '🇵🇱',
  UA: '🇺🇦', RU: '🇷🇺', TR: '🇹🇷', JP: '🇯🇵', SG: '🇸🇬', AU: '🇦🇺',
  CA: '🇨🇦', GR: '🇬🇷',
}

interface NodeInfo {
  host: string
  name: string
  country: string
  connected: boolean
  disabled: boolean
}

async function adminFetch<T>(path: string): Promise<T> {
  const token = getAdminToken()
  const proxyPath = path.replace(/^\/v1\//, '/api/v1/')
  const res = await fetch(proxyPath, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

interface WarmEntry {
  ts: string
  exit: number
  city: string
  fam: number
}

interface VisitStep {
  type: 'maps_start' | 'walk' | 'search' | 'search_maps'
  lat?: number
  lon?: number
  query?: string
  loc?: boolean
  t: string
}

interface VisitLog {
  city: string
  date: string
  steps: VisitStep[]
}

interface WarmStatus {
  status: Record<string, WarmEntry>
  log: string[]
  visits: Record<string, VisitLog>
  error?: string
}

function timeSince(ts: string): string {
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000)
  if (diff < 60) return `${diff}с назад`
  if (diff < 3600) return `${Math.floor(diff / 60)}м назад`
  if (diff < 86400) return `${Math.floor(diff / 3600)}ч назад`
  return `${Math.floor(diff / 86400)}д назад`
}

function GeoWarmPanel({ nodeName }: { nodeName: string }) {
  const [warmStatus, setWarmStatus] = useState<WarmStatus | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const data = await adminFetch<WarmStatus>('/v1/admin/nodes/geo-warm')
      setWarmStatus(data)
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const v4 = warmStatus?.status[`${nodeName}_v4`]
  const v6 = warmStatus?.status[`${nodeName}_v6`]

  return (
    <div className="mt-4 border-t border-gray-100 pt-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <MapPin className="w-4 h-4" />
          Гео-прогрев
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 disabled:opacity-40"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          Обновить
        </button>
      </div>

      {warmStatus?.error && (
        <p className="text-xs text-red-500 mb-2">Ошибка: {warmStatus.error}</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {[v4, v6].map((entry, idx) => {
          const label = `v${idx === 0 ? 4 : 6}`
          return (
            <div key={label} className="bg-gray-50 rounded-md p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono font-bold text-gray-500">{label}</span>
                {entry ? (
                  entry.exit === 0
                    ? <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                    : <XCircle className="w-3.5 h-3.5 text-red-400" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-gray-300" />
                )}
              </div>
              {entry ? (
                <p className="text-xs text-gray-500">{timeSince(entry.ts)}</p>
              ) : (
                <p className="text-xs text-gray-400">Ещё не запускался</p>
              )}
            </div>
          )
        })}
      </div>

      {warmStatus && (v4 || v6) && (
        <details className="mt-3">
          <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600 select-none">
            Детали последних прогонов
          </summary>
          <div className="mt-2 space-y-3">
            {[4, 6].map(fam => {
              const key = `${nodeName}-v${fam}`
              const vlog = warmStatus.visits?.[key]
              if (!vlog) return (
                <div key={fam} className="text-xs text-gray-400 italic">v{fam}: данных нет</div>
              )
              return (
                <div key={fam} className="bg-gray-50 rounded p-2">
                  <p className="text-xs font-mono font-bold text-gray-500 mb-1">
                    v{fam} · {vlog.city} · {vlog.date.replace('T', ' ').replace('Z', ' UTC')}
                  </p>
                  <div className="space-y-0.5">
                    {vlog.steps.map((s, i) => (
                      <div key={i} className="flex gap-2 text-xs text-gray-600">
                        <span className="text-gray-400 font-mono w-14 shrink-0">{s.t}</span>
                        {s.type === 'walk' && (
                          <span>
                            📍 {s.lat},{s.lon}
                            {s.loc === false && <span className="text-orange-400 ml-1">(кнопка не найдена)</span>}
                          </span>
                        )}
                        {s.type === 'maps_start' && <span>🗺 старт {s.lat},{s.lon}</span>}
                        {s.type === 'search' && <span>🔍 поиск: {s.query}</span>}
                        {s.type === 'search_maps' && <span>📌 {s.query} @ {s.lat},{s.lon}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </details>
      )}
    </div>
  )
}

export default function NodesPage() {
  const [nodes, setNodes] = useState<NodeInfo[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminFetch<NodeInfo[]>('/v1/admin/nodes')
      .then(setNodes)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-1">VPN Nodes</h1>
        <p className="text-sm text-gray-500">Диагностика нод и гео-прогрев</p>
      </div>

      {loading && <p className="text-sm text-gray-400">Загрузка нод…</p>}

      {nodes.map((node) => {
        const flag = COUNTRY_FLAG[node.country] ?? '🌐'
        const city = `${flag} ${node.name}`
        const warmName = node.name.toLowerCase().replace(/\s+/g, '_')
        return (
          <div key={node.host} className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center gap-3 mb-6">
              <Server className="w-6 h-6 text-gray-600" strokeWidth={2} />
              <div>
                <h2 className="text-xl font-bold text-gray-900">{city}</h2>
                <p className="text-xs font-mono text-gray-400">{node.host}</p>
              </div>
              {node.disabled && (
                <span className="ml-auto text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">отключена</span>
              )}
            </div>

            <NodeDiagnostics
              host={node.host}
              fetchDiagnostic={(h) => adminFetch<DiagnosticData>(`/v1/admin/nodes/${h}/diagnose`)}
              fetchReport={(h, hours) => adminFetch<AttackReport>(`/v1/admin/nodes/${h}/report?hours=${hours}`)}
            />

            <GeoWarmPanel nodeName={warmName} />
          </div>
        )
      })}
    </div>
  )
}
