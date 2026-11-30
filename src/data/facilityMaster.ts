import type { State } from '@/types'
import rawData from './facilityMaster.json'

export interface MasterFacility {
  code: string
  state: State
  lga: string
  facName: string
  cat: string
  ward: string
  otpType: string
  sc: string
  stratum: string
  weight: number | null
  priority: string
  imamMonths: number | null
  dhis2Months: number | null
  frameNo: number | null
}

export const FACILITY_MASTER: MasterFacility[] = rawData as MasterFacility[]

const byCode = new Map(FACILITY_MASTER.map(f => [f.code, f]))

export function getMasterFacility(code: string): MasterFacility | undefined {
  return byCode.get(code)
}

export function getSelectedFacilities(state?: State): MasterFacility[] {
  if (!state) return FACILITY_MASTER
  return FACILITY_MASTER.filter(f => f.state === state)
}

export function getSelectedByLga(lga: string): MasterFacility[] {
  return FACILITY_MASTER.filter(f => f.lga === lga)
}
