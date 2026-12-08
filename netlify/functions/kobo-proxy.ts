import type { Handler, HandlerEvent } from '@netlify/functions'

const {
  KOBO_BASE_URL = 'https://kf.kobotoolbox.org',
  KOBO_API_TOKEN,
  // Legacy single-source env vars (Kaduna)
  KOBO_FACILITY_ASSET_UID,
  KOBO_CAREGIVER_ASSET_UID,
  // State-qualified env vars
  KOBO_KADUNA_FACILITY_ASSET_UID,
  KOBO_KADUNA_CAREGIVER_ASSET_UID,
  KOBO_KANO_FACILITY_ASSET_UID,
  KOBO_KANO_CAREGIVER_ASSET_UID,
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

// Asset UID lookup: state-qualified keys with legacy fallback for Kaduna
function resolveAssetUid(assetKey: string): string | undefined {
  switch (assetKey) {
    case 'kaduna_facility':
      return KOBO_KADUNA_FACILITY_ASSET_UID ?? KOBO_FACILITY_ASSET_UID
    case 'kaduna_caregiver':
      return KOBO_KADUNA_CAREGIVER_ASSET_UID ?? KOBO_CAREGIVER_ASSET_UID
    case 'kano_facility':
      return KOBO_KANO_FACILITY_ASSET_UID
    case 'kano_caregiver':
      return KOBO_KANO_CAREGIVER_ASSET_UID
    // Legacy unqualified keys default to Kaduna
    case 'facility':
      return KOBO_KADUNA_FACILITY_ASSET_UID ?? KOBO_FACILITY_ASSET_UID
    case 'caregiver':
      return KOBO_KADUNA_CAREGIVER_ASSET_UID ?? KOBO_CAREGIVER_ASSET_UID
    default:
      return undefined
  }
}

const ALLOWED_ASSETS = new Set([
  'facility', 'caregiver',
  'kaduna_facility', 'kaduna_caregiver',
  'kano_facility', 'kano_caregiver',
])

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
    return json(400, {
      error: 'Missing or invalid "asset" parameter. Use "kaduna_facility", "kaduna_caregiver", "kano_facility", "kano_caregiver", or legacy "facility"/"caregiver".',
    })
  }

  const uid = resolveAssetUid(asset)
  if (!uid) return json(503, { error: `${asset} asset UID not configured` })

  const isCaregiver = asset.includes('caregiver')
  const limit = Math.min(Number(event.queryStringParameters?.limit) || 200, 500)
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
      return json(res.status, { error: `KoboToolbox API returned ${res.status} for ${asset}` })
    }

    const data = await res.json()

    let results = data.results as Record<string, unknown>[]
    if (isCaregiver) {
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
        ? `KoboToolbox API request timed out (25s) for ${asset} — the server may be under heavy load`
        : `Failed to reach KoboToolbox API for ${asset}: ${message}`,
    })
  }
}

export { handler }
