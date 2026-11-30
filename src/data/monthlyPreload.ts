import rawData from './monthlyPreload.json'

export interface PreloadRecord {
  imam_adm: number | null
  imam_tin: number | null
  imam_cured: number | null
  imam_def: number | null
  imam_died: number | null
  imam_nonrec: number | null
  imam_tout: number | null
  imam_rutf_rec: number | null
  imam_rutf_util: number | null
  imam_rutf_bal: number | null
  dhis2_adm: number | null
  dhis2_trt: number | null
  dhis2_cmam: number | null
}

const preloadMap = new Map<string, PreloadRecord>(
  Object.entries(rawData as Record<string, PreloadRecord>),
)

export function getPreloadRecord(facilityCode: string, month: string): PreloadRecord | undefined {
  return preloadMap.get(`${facilityCode}_${month}`)
}

export function getPreloadForFacility(facilityCode: string): Map<string, PreloadRecord> {
  const result = new Map<string, PreloadRecord>()
  for (const [key, val] of preloadMap) {
    if (key.startsWith(`${facilityCode}_`)) {
      const month = key.slice(facilityCode.length + 1)
      result.set(month, val)
    }
  }
  return result
}

export function getAllPreloadKeys(): string[] {
  return [...preloadMap.keys()]
}

export const PRELOAD_RECORD_COUNT = preloadMap.size
