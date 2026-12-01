import type { FacilityRecord, PartnerRecord } from '@/types'

export interface PartnerSummary {
  code: string
  name: string
  facilityCount: number
  supportTypes: Map<string, number>
  byState: Map<string, number>
  byLga: Map<string, number>
  durationKnown: number
  expectedContinuation: Map<string, number>
}

export interface FacilityPartnerProfile {
  facilityCode: string
  facilityName: string
  state: string
  lga: string
  hasPartnerSupport: boolean
  partnerCount: number
  partners: PartnerRecord[]
  fundingSufficiency: string | null
  infoSource: string | null
}

const PARTNER_LABELS: Record<string, string> = {
  unicef: 'UNICEF',
  acf: 'Action Against Hunger',
  save: 'Save the Children',
  evidenceact: 'Evidence Action',
  msf: 'MSF',
  alima: 'ALIMA',
  irc: 'IRC',
  nicentives: 'New Incentives',
  wfp: 'WFP',
  ni: 'Nutrition International',
  chai: 'CHAI',
  faith: 'Faith-based organisation',
  other: 'Other',
}

const SUPPORT_LABELS: Record<string, string> = {
  rutf: 'RUTF supply',
  commod: 'Routine drugs/commodities',
  equip: 'Equipment',
  staff: 'Staff salaries/incentives',
  training: 'Training',
  superv: 'Supervision/mentoring',
  logist: 'Transport/logistics',
  data: 'Data support',
  community: 'Community screening/CHV',
  cash: 'Running costs',
  other: 'Other',
}

const FUND_LABELS: Record<string, string> = {
  yes: 'Sufficient',
  partly: 'Partly sufficient',
  no: 'Not sufficient',
  dk: "Don't know",
}

const DURATION_LABELS: Record<string, string> = {
  lt3: '< 3 months',
  '3to6': '3–6 months',
  '6to12': '6–12 months',
  gt12: '> 12 months',
  noend: 'No end date',
  dk: "Don't know",
}

export function getPartnerLabel(code: string): string {
  return PARTNER_LABELS[code] ?? code
}

export function getSupportLabel(code: string): string {
  return SUPPORT_LABELS[code] ?? code
}

export function getFundLabel(code: string): string {
  return FUND_LABELS[code] ?? code
}

export function getDurationLabel(code: string): string {
  return DURATION_LABELS[code] ?? code
}

export function facilityPartnerProfile(f: FacilityRecord): FacilityPartnerProfile {
  return {
    facilityCode: f.a_fac,
    facilityName: f.pre_fname,
    state: f.a_state,
    lga: f.a_lga,
    hasPartnerSupport: f.b25 === 'yes' || f.b25 === 'dk',
    partnerCount: f.partners.length,
    partners: f.partners,
    fundingSufficiency: f.b25_fund,
    infoSource: f.b25_src,
  }
}

export function partnerSummaries(facilities: FacilityRecord[]): PartnerSummary[] {
  const completed = facilities.filter(f => f.a_outcome === 'completed')
  const map = new Map<string, PartnerSummary>()

  for (const f of completed) {
    for (const p of f.partners) {
      const existing = map.get(p.pt_code)
      const summary: PartnerSummary = existing ?? {
        code: p.pt_code,
        name: p.pt_name || getPartnerLabel(p.pt_code),
        facilityCount: 0,
        supportTypes: new Map(),
        byState: new Map(),
        byLga: new Map(),
        durationKnown: 0,
        expectedContinuation: new Map(),
      }

      summary.facilityCount++
      summary.byState.set(f.a_state, (summary.byState.get(f.a_state) ?? 0) + 1)
      summary.byLga.set(f.a_lga, (summary.byLga.get(f.a_lga) ?? 0) + 1)

      for (const st of p.pt_support) {
        summary.supportTypes.set(st, (summary.supportTypes.get(st) ?? 0) + 1)
      }

      if (p.pt_since_date) summary.durationKnown++
      if (p.pt_end) {
        summary.expectedContinuation.set(
          p.pt_end, (summary.expectedContinuation.get(p.pt_end) ?? 0) + 1,
        )
      }

      map.set(p.pt_code, summary)
    }
  }

  return [...map.values()].sort((a, b) => b.facilityCount - a.facilityCount)
}

export function partnerHeadlineIndicators(facilities: FacilityRecord[]) {
  const completed = facilities.filter(f => f.a_outcome === 'completed')
  const withPartner = completed.filter(f => f.b25 === 'yes' || f.b25 === 'dk')
  const withoutPartner = completed.filter(f => f.b25 === 'no')
  const multiPartner = completed.filter(f => f.partners.length > 1)
  const distinctOrgs = new Set(completed.flatMap(f => f.partners.map(p => p.pt_code)))

  const fundCounts = new Map<string, number>()
  for (const f of completed) {
    if (f.b25_fund) {
      fundCounts.set(f.b25_fund, (fundCounts.get(f.b25_fund) ?? 0) + 1)
    }
  }

  return {
    assessed: completed.length,
    withPartner: withPartner.length,
    withoutPartner: withoutPartner.length,
    multiPartner: multiPartner.length,
    distinctOrgs: distinctOrgs.size,
    fundingSufficiency: fundCounts,
  }
}
