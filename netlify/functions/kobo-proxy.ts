import type { Handler, HandlerEvent } from '@netlify/functions'

const {
  KOBO_BASE_URL = 'https://kf.kobotoolbox.org',
  KOBO_API_TOKEN,
  KOBO_FACILITY_ASSET_UID,
  KOBO_CAREGIVER_ASSET_UID,
} = process.env

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

function json(statusCode: number, body: unknown) {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

const ALLOWED_ASSETS = new Set(['facility', 'caregiver'])

const CAREGIVER_SENSITIVE_PREFIXES = [
  'p/', 'g/c_name',
]
const CAREGIVER_SENSITIVE_EXACT = new Set([
  'k/k_gps',
])

function stripCaregiverSensitive(record: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record)) {
    if (CAREGIVER_SENSITIVE_EXACT.has(key)) continue
    if (CAREGIVER_SENSITIVE_PREFIXES.some(p => key.startsWith(p))) continue
    cleaned[key] = value
  }
  return cleaned
}

const handler: Handler = async (event: HandlerEvent) => {
  if (event.httpMethod === 'OPTIONS') return json(204, '')

  if (!KOBO_API_TOKEN) return json(503, { error: 'KoboToolbox API token not configured' })

  const asset = event.queryStringParameters?.asset
  if (!asset || !ALLOWED_ASSETS.has(asset)) {
    return json(400, { error: 'Missing or invalid "asset" parameter. Use "facility" or "caregiver".' })
  }

  const uid = asset === 'facility' ? KOBO_FACILITY_ASSET_UID : KOBO_CAREGIVER_ASSET_UID
  if (!uid) return json(503, { error: `${asset} asset UID not configured` })

  const limit = Math.min(Number(event.queryStringParameters?.limit) || 3000, 10000)
  const start = Number(event.queryStringParameters?.start) || 0

  const url = `${KOBO_BASE_URL}/api/v2/assets/${uid}/data.json?format=json&limit=${limit}&start=${start}`

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 25000)

    const res = await fetch(url, {
      headers: { Authorization: `Token ${KOBO_API_TOKEN}` },
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!res.ok) {
      return json(res.status, { error: `KoboToolbox API returned ${res.status}` })
    }

    const data = await res.json()

    let results = data.results as Record<string, unknown>[]
    if (asset === 'caregiver') {
      results = results.map(stripCaregiverSensitive)
    }

    return json(200, {
      count: data.count,
      next: data.next,
      results,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    const isTimeout = message.includes('abort') || message.includes('timeout')
    return json(502, {
      error: isTimeout
        ? 'KoboToolbox API request timed out (25s) — the server may be under heavy load'
        : `Failed to reach KoboToolbox API: ${message}`,
    })
  }
}

export { handler }
