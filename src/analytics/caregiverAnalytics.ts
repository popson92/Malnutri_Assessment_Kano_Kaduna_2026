import type { CaregiverRecord, ContactOutcome, CaregiverCategory, FacilityRecord } from '@/types'
import { getLgaLabel } from '@/config/geo'
import { CAREGIVER_TARGET_PER_FACILITY } from '@/config/geo'

export interface FacilitySelectionSummary {
  facilityCode: string
  facilityName: string
  state: string
  lga: string
  team: string
  target: number
  selected: number
  mainSelected: number
  substituteSelected: number
  contacted: number
  consented: number
  contactRate: number
  consentRate: number
  outcomes: Record<ContactOutcome, number>
}

export interface CaregiverHeadline {
  totalRecords: number
  mainRecords: number
  substituteRecords: number
  contacted: number
  consented: number
  untraceable: number
  unavailable: number
  refused: number
  contactRate: number
  consentRate: number
  facilitiesWithRecords: number
  avgPerFacility: number
  continuityYes: number
  continuityInterrupted: number
  continuityNo: number
  attendedOtp: number
  withMuac: number
}

export function caregiverHeadlineIndicators(caregivers: CaregiverRecord[]): CaregiverHeadline {
  const contacted = caregivers.filter(c => c.c_contact === 'yes')
  const consented = contacted.filter(c => c.c_consent === 'yes')
  const facilities = new Set(caregivers.map(c => c.a_fac))

  return {
    totalRecords: caregivers.length,
    mainRecords: caregivers.filter(c => c.c_cat === 'main').length,
    substituteRecords: caregivers.filter(c => c.c_cat === 'substitute').length,
    contacted: contacted.length,
    consented: consented.length,
    untraceable: caregivers.filter(c => c.c_contact === 'untraceable').length,
    unavailable: caregivers.filter(c => c.c_contact === 'unavailable').length,
    refused: caregivers.filter(c => c.c_contact === 'refused').length,
    contactRate: caregivers.length > 0 ? contacted.length / caregivers.length : 0,
    consentRate: contacted.length > 0 ? consented.length / contacted.length : 0,
    facilitiesWithRecords: facilities.size,
    avgPerFacility: facilities.size > 0 ? caregivers.length / facilities.size : 0,
    continuityYes: consented.filter(c => c.c_cont === 'yes').length,
    continuityInterrupted: consented.filter(c => c.c_cont === 'interrupted').length,
    continuityNo: consented.filter(c => c.c_cont === 'no').length,
    attendedOtp: consented.filter(c => c.c_attend === 'yes').length,
    withMuac: consented.filter(c => c.c_muac != null).length,
  }
}

export function facilitySelectionSummaries(
  caregivers: CaregiverRecord[],
  facilities: FacilityRecord[],
): FacilitySelectionSummary[] {
  const facMap = new Map<string, CaregiverRecord[]>()
  for (const c of caregivers) {
    const list = facMap.get(c.a_fac) ?? []
    list.push(c)
    facMap.set(c.a_fac, list)
  }

  const facilityLookup = new Map(facilities.map(f => [f.a_fac, f]))

  const result: FacilitySelectionSummary[] = []
  for (const [code, records] of facMap) {
    const fac = facilityLookup.get(code)
    const contacted = records.filter(r => r.c_contact === 'yes')
    const consented = contacted.filter(r => r.c_consent === 'yes')

    const outcomes: Record<ContactOutcome, number> = {
      yes: 0, untraceable: 0, unavailable: 0, refused: 0, other: 0,
    }
    for (const r of records) outcomes[r.c_contact]++

    result.push({
      facilityCode: code,
      facilityName: fac?.pre_fname ?? records[0]?.pre_fname ?? code,
      state: records[0]?.a_state ?? '',
      lga: records[0]?.a_lga ?? '',
      team: records[0]?.a_team ?? '',
      target: CAREGIVER_TARGET_PER_FACILITY,
      selected: records.length,
      mainSelected: records.filter(r => r.c_cat === 'main').length,
      substituteSelected: records.filter(r => r.c_cat === 'substitute').length,
      contacted: contacted.length,
      consented: consented.length,
      contactRate: records.length > 0 ? contacted.length / records.length : 0,
      consentRate: contacted.length > 0 ? consented.length / contacted.length : 0,
      outcomes,
    })
  }

  return result.sort((a, b) => a.contactRate - b.contactRate)
}

export function contactOutcomesByTeam(caregivers: CaregiverRecord[]): {
  team: string
  total: number
  contacted: number
  untraceable: number
  unavailable: number
  refused: number
  other: number
  contactRate: number
}[] {
  const teamMap = new Map<string, CaregiverRecord[]>()
  for (const c of caregivers) {
    const list = teamMap.get(c.a_team) ?? []
    list.push(c)
    teamMap.set(c.a_team, list)
  }

  return [...teamMap.entries()].map(([team, records]) => {
    const contacted = records.filter(r => r.c_contact === 'yes').length
    return {
      team,
      total: records.length,
      contacted,
      untraceable: records.filter(r => r.c_contact === 'untraceable').length,
      unavailable: records.filter(r => r.c_contact === 'unavailable').length,
      refused: records.filter(r => r.c_contact === 'refused').length,
      other: records.filter(r => r.c_contact === 'other').length,
      contactRate: records.length > 0 ? contacted / records.length : 0,
    }
  }).sort((a, b) => a.contactRate - b.contactRate)
}

export function continuityByState(caregivers: CaregiverRecord[]): {
  state: string
  yes: number
  interrupted: number
  no: number
  total: number
}[] {
  const consented = caregivers.filter(c => c.c_contact === 'yes' && c.c_consent === 'yes')
  const states = ['kano', 'kaduna']
  return states.map(s => {
    const stateRecords = consented.filter(c => c.a_state === s)
    return {
      state: s === 'kano' ? 'Kano' : 'Kaduna',
      yes: stateRecords.filter(c => c.c_cont === 'yes').length,
      interrupted: stateRecords.filter(c => c.c_cont === 'interrupted').length,
      no: stateRecords.filter(c => c.c_cont === 'no').length,
      total: stateRecords.length,
    }
  })
}
