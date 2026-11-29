import type { FacilityRecord } from '@/types'
import { getLgaLabel, getStateLabel } from '@/config/geo'
import type { DrilldownData } from './useChartDrilldown'

export function computeDrilldown(
  title: string,
  facilities: FacilityRecord[],
  getValue: (f: FacilityRecord) => number,
  unit?: string,
): DrilldownData {
  let total = 0
  const stateMap = new Map<string, number>()
  const lgaMap = new Map<string, { state: string; value: number }>()

  for (const f of facilities) {
    const v = getValue(f)
    total += v
    stateMap.set(f.a_state, (stateMap.get(f.a_state) ?? 0) + v)
    const existing = lgaMap.get(f.a_lga)
    if (existing) existing.value += v
    else lgaMap.set(f.a_lga, { state: f.a_state, value: v })
  }

  const stateColors: Record<string, string> = { kano: '#3678B9', kaduna: '#438AC9' }

  return {
    title,
    value: total,
    unit,
    states: [...stateMap.entries()]
      .map(([state, value]) => ({ label: getStateLabel(state), value, color: stateColors[state] }))
      .sort((a, b) => b.value - a.value),
    lgas: [...lgaMap.entries()]
      .map(([lga, data]) => ({ label: getLgaLabel(lga), value: data.value }))
      .sort((a, b) => b.value - a.value),
    facilityCount: facilities.length,
  }
}

export function computeCountDrilldown(
  title: string,
  facilities: FacilityRecord[],
  predicate: (f: FacilityRecord) => boolean,
  unit?: string,
): DrilldownData {
  return computeDrilldown(title, facilities, f => predicate(f) ? 1 : 0, unit)
}
