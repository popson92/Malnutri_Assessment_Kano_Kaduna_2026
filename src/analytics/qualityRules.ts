import type { FacilityRecord } from '@/types'
import { analyzeStockCard, analyzeFacilityCoverage } from './stockCardAnalytics'
import { DEFAULT_PARAMS } from '@/config/fieldMappings'
import { parseLatLon, parseGeopoint, getBoundaryCache, validateFacilityGeo } from './geoValidation'

export type FlagSeverity = 'critical' | 'warning' | 'info'

export interface QualityFlag {
  id: string
  ruleId: string
  ruleName: string
  facilityCode: string
  facilityName: string
  state: string
  lga: string
  team: string
  indicator: string
  monthLabel: string | null
  cardNo: number | null
  submissionDate: string
  fieldworkDate: string
  value: number | string | null
  expected: string
  deviation: number | null
  severity: FlagSeverity
  explanation: string
  recommendation: string
  status: 'new' | 'under_review' | 'resolved' | 'dismissed'
}

export interface QualityRule {
  id: string
  name: string
  type: 'consistency' | 'completeness' | 'statistical' | 'integrity' | 'stock_card'
  description: string
  indicator: string
  requiredFields: string[]
  severity: FlagSeverity
  rationale: string
  recommendation: string
  evaluate: (facility: FacilityRecord) => QualityFlag[]
}

function flagId(dataMode: string, facilityCode: string, ruleId: string, suffix: string | null): string {
  return `${dataMode}:${facilityCode}:${ruleId}:${suffix ?? 'facility'}`
}

const DATA_MODE = typeof window !== 'undefined'
  ? (new URLSearchParams(window.location.search).get('mode') ?? 'testing')
  : 'testing'

function makeFlag(
  facility: FacilityRecord,
  rule: { id: string; name: string; indicator: string; severity: FlagSeverity; recommendation: string },
  suffix: string | null,
  value: number | string | null,
  expected: string,
  deviation: number | null,
  explanation: string,
  cardNo?: number | null,
): QualityFlag {
  return {
    id: flagId(DATA_MODE, facility.a_fac, rule.id, suffix),
    ruleId: rule.id,
    ruleName: rule.name,
    facilityCode: facility.a_fac,
    facilityName: facility.pre_fname,
    state: facility.a_state,
    lga: facility.a_lga,
    team: facility.a_team,
    indicator: rule.indicator,
    monthLabel: suffix,
    cardNo: cardNo ?? null,
    submissionDate: facility._submission_time,
    fieldworkDate: facility.a_date,
    value,
    expected,
    deviation,
    severity: rule.severity,
    explanation,
    recommendation: rule.recommendation,
    status: 'new',
  }
}

export const QUALITY_RULES: QualityRule[] = [
  {
    id: 'DQ001',
    name: 'Low data quality classification',
    type: 'integrity',
    description: 'Assessment team classified facility data quality as low',
    indicator: 'data_quality',
    requiredFields: ['h_dq'],
    severity: 'critical',
    rationale: 'Assessment team identified significant data quality concerns during the visit',
    recommendation: 'Review assessment-team notes and schedule supervisory follow-up',
    evaluate: (f) => {
      if (f.h_dq !== 'low') return []
      return [makeFlag(f, QUALITY_RULES[0], null, 'low', 'medium or high', null,
        'The assessment team classified this facility\'s data quality as low.')]
    },
  },
  {
    id: 'DQ002',
    name: 'Missing facility photo',
    type: 'completeness',
    description: 'No facility photograph was captured during the visit',
    indicator: 'photo_evidence',
    requiredFields: ['a_photo_taken'],
    severity: 'warning',
    rationale: 'Facility photographs provide verification evidence',
    recommendation: 'Ensure photo is captured on return visit',
    evaluate: (f) => {
      if (f.a_photo_taken === 'No') {
        return [makeFlag(f, QUALITY_RULES[1], null, 'No', 'Yes', null,
          'No facility photograph was captured during this assessment visit.')]
      }
      return []
    },
  },
  {
    id: 'DQ003',
    name: 'High verification ratio',
    type: 'consistency',
    description: 'Register-verified admissions significantly exceed reported admissions',
    indicator: 'verification_ratio',
    requiredFields: ['c_rate'],
    severity: 'warning',
    rationale: 'A verification ratio above 150% may indicate underreporting or source differences',
    recommendation: 'Review reporting sources and register entries for the period',
    evaluate: (f) => {
      if (f.c_rate == null || f.c_rate <= 1.5) return []
      return [makeFlag(f, QUALITY_RULES[2], null, f.c_rate, '≤ 1.5', f.c_rate - 1,
        `Verification ratio of ${(f.c_rate * 100).toFixed(0)}% significantly exceeds 100%.`)]
    },
  },
  {
    id: 'DQ004',
    name: 'High cure rate with zero defaulters',
    type: 'consistency',
    description: 'Cure rate ≥95% combined with zero recorded defaulters',
    indicator: 'cure_rate',
    requiredFields: ['c_cure', 'c_tot_def'],
    severity: 'warning',
    rationale: 'An extremely high cure rate with zero defaulters warrants verification of exit classifications',
    recommendation: 'Review exit classifications and patient tracking records',
    evaluate: (f) => {
      if (f.c_cure == null || f.c_cure < 0.95 || f.c_tot_def !== 0) return []
      return [makeFlag(f, QUALITY_RULES[3], null, `${(f.c_cure * 100).toFixed(0)}%`, '< 95% or non-zero defaults', null,
        `Cure rate of ${(f.c_cure * 100).toFixed(0)}% with zero defaulters.`)]
    },
  },
  {
    id: 'DQ005',
    name: 'RUTF physical stock mismatch',
    type: 'consistency',
    description: 'Physical RUTF stock count does not match recorded balance',
    indicator: 'rutf_stock',
    requiredFields: ['e_match'],
    severity: 'warning',
    rationale: 'Discrepancies between physical and recorded stock indicate commodity accountability issues',
    recommendation: 'Review stock records, receipts, and dispensing documentation',
    evaluate: (f) => {
      if (f.e_match !== 'no') return []
      return [makeFlag(f, QUALITY_RULES[4], null, 'mismatch', 'match', f.e_unexp,
        `Physical RUTF stock count does not match the recorded balance.${f.e_unexp != null ? ` Difference: ${f.e_unexp} sachets.` : ''}`)]
    },
  },
  {
    id: 'DQ006',
    name: 'Admissions during RUTF stockout',
    type: 'consistency',
    description: 'New admissions recorded in a month with reported RUTF stockout',
    indicator: 'stockout_admissions',
    requiredFields: [],
    severity: 'warning',
    rationale: 'SAM admissions during stockouts require review of treatment modality',
    recommendation: 'Verify treatment approach during stockout period',
    evaluate: (f) => {
      const flags: QualityFlag[] = []
      for (const m of f.monthlyData) {
        if (m.m_stock === 'yes' && m.m_new != null && m.m_new > 0) {
          flags.push(makeFlag(f, QUALITY_RULES[5], m.m_label, m.m_new, '0 (stockout month)', null,
            `${m.m_new} admissions recorded in ${m.m_label} during a reported RUTF stockout.`))
        }
      }
      return flags
    },
  },
  {
    id: 'DQ007',
    name: 'Register vs IMAM admissions divergence',
    type: 'consistency',
    description: 'Large divergence between register-counted and IMAM-reported total admissions',
    indicator: 'admin_divergence',
    requiredFields: ['c_tot_ver', 'c_tot_imam'],
    severity: 'warning',
    rationale: 'Large divergence between register and IMAM data may indicate reporting inconsistencies',
    recommendation: 'Compare register entries with IMAM monthly reports for specific months',
    evaluate: (f) => {
      if (f.c_tot_ver == null || f.c_tot_imam == null || f.c_tot_imam === 0) return []
      const ratio = f.c_tot_ver / f.c_tot_imam
      if (ratio >= 0.5 && ratio <= 2.0) return []
      return [makeFlag(f, QUALITY_RULES[6], null, ratio.toFixed(2), '0.5–2.0', ratio - 1,
        `Register (${f.c_tot_ver}) and IMAM (${f.c_tot_imam}) show ${ratio.toFixed(1)}x divergence.`)]
    },
  },
  {
    id: 'DQ008',
    name: 'Missing GPS coordinates',
    type: 'completeness',
    description: 'No GPS coordinates captured during the facility visit',
    indicator: 'gps_evidence',
    requiredFields: ['a_lat', 'a_lon'],
    severity: 'info',
    rationale: 'GPS coordinates provide location verification evidence',
    recommendation: 'Ensure GPS is captured on subsequent visits',
    evaluate: (f) => {
      if (f.a_lat != null && f.a_lon != null) return []
      return [makeFlag(f, QUALITY_RULES[7], null, 'missing', 'valid coordinates', null,
        'No valid GPS coordinates were captured during this facility visit.')]
    },
  },

  // Stock-card quality rules
  {
    id: 'DQ009',
    name: 'Missing expected stock cards',
    type: 'stock_card',
    description: 'Stock cards expected but not entered',
    indicator: 'stock_card_missing',
    requiredFields: ['ec_n'],
    severity: 'warning',
    rationale: 'Missing stock cards reduce the reliability of commodity evidence',
    recommendation: 'Review whether additional stock cards were available but not entered',
    evaluate: (f) => {
      if (f.e1 !== 'yes_sighted' || f.ec_n == null) return []
      if (f.stockCards.length >= f.ec_n) return []
      return [makeFlag(f, QUALITY_RULES[8], null, f.stockCards.length, `${f.ec_n} expected`, f.ec_n - f.stockCards.length,
        `${f.stockCards.length} of ${f.ec_n} expected stock cards were entered.`)]
    },
  },
  {
    id: 'DQ010',
    name: 'Stock card arithmetic discrepancy',
    type: 'stock_card',
    description: 'Expected closing balance does not match recorded closing balance on a stock card',
    indicator: 'card_reconciliation',
    requiredFields: [],
    severity: 'warning',
    rationale: 'Arithmetic discrepancies on individual stock cards indicate recording errors or unrecorded movements',
    recommendation: 'Review the stock card entries and check for missing transactions',
    evaluate: (f) => {
      const flags: QualityFlag[] = []
      for (const card of f.stockCards) {
        const analysis = analyzeStockCard(card, f)
        if (analysis.reconDiff != null && analysis.reconDiff !== 0) {
          flags.push(makeFlag(f, QUALITY_RULES[9], `card_${card.ec_no}`,
            analysis.reconDiff, '0 (balanced)', analysis.reconDiff,
            `Stock card ${card.ec_no}: expected closing ${analysis.expectedClose}, recorded ${analysis.recordedClose}. Difference: ${analysis.reconDiff} sachets.`,
            card.ec_no))
        }
      }
      return flags
    },
  },
  {
    id: 'DQ011',
    name: 'Invalid stock card period',
    type: 'stock_card',
    description: 'Stock card end date precedes start date or period is outside reference window',
    indicator: 'card_period',
    requiredFields: [],
    severity: 'warning',
    rationale: 'Invalid periods make commodity coverage unreliable',
    recommendation: 'Verify the stock card dates with the facility records',
    evaluate: (f) => {
      const flags: QualityFlag[] = []
      for (const card of f.stockCards) {
        const analysis = analyzeStockCard(card, f)
        if (analysis.coverageStatus === 'invalid_period') {
          flags.push(makeFlag(f, QUALITY_RULES[10], `card_${card.ec_no}`,
            `${analysis.fromMonth ?? '?'} to ${analysis.toMonth ?? '?'}`, 'valid period', null,
            `Stock card ${card.ec_no} has an invalid coverage period.`, card.ec_no))
        }
      }
      return flags
    },
  },
  {
    id: 'DQ012',
    name: 'Stock card coverage gaps',
    type: 'stock_card',
    description: 'Gaps between stock card periods leave uncovered months in the reference period',
    indicator: 'coverage_gap',
    requiredFields: [],
    severity: 'info',
    rationale: 'Coverage gaps mean commodity data is incomplete for the full reference period',
    recommendation: 'Document the gap and note the limitation when interpreting facility-level stock reconciliation',
    evaluate: (f) => {
      if (f.e1 !== 'yes_sighted' || f.stockCards.length === 0) return []
      const coverage = analyzeFacilityCoverage(f)
      if (coverage.uncoveredMonths.length === 0) return []
      return [makeFlag(f, QUALITY_RULES[11], null,
        `${coverage.uncoveredMonths.length} months uncovered`, '0 uncovered months', coverage.uncoveredMonths.length,
        `${coverage.uncoveredMonths.length} of 24 reference months are not covered by any stock card.`)]
    },
  },
  {
    id: 'DQ013',
    name: 'Overlapping stock card periods',
    type: 'stock_card',
    description: 'Two or more stock cards cover the same month',
    indicator: 'card_overlap',
    requiredFields: [],
    severity: 'info',
    rationale: 'Overlapping periods may indicate duplicate recordings or concurrent stock cards',
    recommendation: 'Review whether overlapping cards represent different physical stock cards or duplicate entries',
    evaluate: (f) => {
      if (f.stockCards.length < 2) return []
      const coverage = analyzeFacilityCoverage(f)
      if (coverage.overlapMonths.length === 0) return []
      return [makeFlag(f, QUALITY_RULES[12], null,
        `${coverage.overlapMonths.length} months overlap`, 'no overlap', coverage.overlapMonths.length,
        `${coverage.overlapMonths.length} months are covered by more than one stock card.`)]
    },
  },
  {
    id: 'DQ014',
    name: 'Opening-to-closing continuity discrepancy',
    type: 'stock_card',
    description: 'A card\'s opening balance does not match the previous card\'s closing balance',
    indicator: 'card_continuity',
    requiredFields: [],
    severity: 'info',
    rationale: 'Continuity breaks suggest unrecorded transactions between stock cards',
    recommendation: 'Check for transactions not captured between the two stock card periods',
    evaluate: (f) => {
      const flags: QualityFlag[] = []
      const sorted = [...f.stockCards].sort((a, b) => (a.ec_no ?? 0) - (b.ec_no ?? 0))
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1]
        const curr = sorted[i]
        if (prev.ec_close != null && curr.ec_open != null && prev.ec_close !== curr.ec_open) {
          const diff = curr.ec_open - prev.ec_close
          flags.push(makeFlag(f, QUALITY_RULES[13], `card_${curr.ec_no}`,
            diff, '0 (continuous)', diff,
            `Card ${curr.ec_no} opens at ${curr.ec_open} but card ${prev.ec_no} closed at ${prev.ec_close}. Difference: ${diff} sachets.`,
            curr.ec_no))
        }
      }
      return flags
    },
  },
  {
    id: 'DQ015',
    name: 'Admissions–RUTF gap outside tolerance',
    type: 'stock_card',
    description: 'The gap between verified admissions and RUTF-implied treatment courses exceeds the configured tolerance',
    indicator: 'admissions_rutf_gap',
    requiredFields: ['c_tot_ver', 'e_courses'],
    severity: 'warning',
    rationale: 'Large discrepancies between admissions and commodity-implied courses require investigation',
    recommendation: 'Review stock card completeness, stockout periods, and register accuracy',
    evaluate: (f) => {
      if (f.c_tot_ver == null || f.e_courses == null) return []
      const gap = f.c_tot_ver - f.e_courses
      const denom = Math.max(f.c_tot_ver, f.e_courses)
      if (denom === 0) return []
      const relGap = Math.abs(gap) / denom
      const tol = f.p_tol ?? DEFAULT_PARAMS.matchTolerance
      if (relGap <= tol) return []
      return [makeFlag(f, QUALITY_RULES[14], null,
        `${gap.toFixed(1)} (${(relGap * 100).toFixed(0)}%)`,
        `within ${(tol * 100).toFixed(0)}%`, gap,
        `Verified admissions (${f.c_tot_ver}) minus implied courses (${f.e_courses.toFixed(1)}) = ${gap.toFixed(1)}. Relative gap ${(relGap * 100).toFixed(0)}% exceeds ${(tol * 100).toFixed(0)}% tolerance.`)]
    },
  },
  // Geographic validation rules
  {
    id: 'DQ016',
    name: 'GPS outside expected LGA',
    type: 'integrity',
    description: 'Facility GPS coordinates fall outside the expected LGA boundary',
    indicator: 'geo_verification',
    requiredFields: ['a_lat', 'a_lon'],
    severity: 'warning',
    rationale: 'GPS coordinates outside the assigned LGA may indicate incorrect location capture or facility assignment',
    recommendation: 'Verify facility location and LGA assignment with the assessment team',
    evaluate: (f) => {
      const boundaries = getBoundaryCache()
      if (!boundaries || boundaries.length === 0) return []
      const result = validateFacilityGeo(f, boundaries)
      if (result.status === 'outside_expected_lga_within_state') {
        return [makeFlag(f, QUALITY_RULES[15], null,
          `Detected: ${result.detectedLgaLabel ?? 'unknown'}`, `Expected: ${result.expectedLgaLabel}`, null,
          `Facility GPS falls in ${result.detectedLgaLabel ?? 'unknown LGA'} instead of expected ${result.expectedLgaLabel}.`)]
      }
      if (result.status === 'outside_expected_state') {
        return [makeFlag(f, QUALITY_RULES[15], null,
          `Detected state: ${result.detectedState ?? 'unknown'}`, `Expected state: ${result.state}`, null,
          `Facility GPS falls outside the expected state (${result.state}). Detected in ${result.detectedState ?? 'unknown area'}.`)]
      }
      return []
    },
  },
  {
    id: 'DQ017',
    name: 'GPS near LGA boundary',
    type: 'integrity',
    description: 'Facility GPS coordinates are within 1 km of an LGA boundary',
    indicator: 'geo_boundary',
    requiredFields: ['a_lat', 'a_lon'],
    severity: 'info',
    rationale: 'Near-boundary locations may appear in a neighbouring LGA due to GPS imprecision',
    recommendation: 'Confirm the correct LGA with the assessment team; note as geographically ambiguous',
    evaluate: (f) => {
      const boundaries = getBoundaryCache()
      if (!boundaries || boundaries.length === 0) return []
      const result = validateFacilityGeo(f, boundaries)
      if (result.status !== 'near_boundary') return []
      return [makeFlag(f, QUALITY_RULES[16], null,
        'Near boundary', `Within ${result.expectedLgaLabel}`, null,
        `Facility GPS is within 1 km of an LGA boundary. Geographic classification is uncertain.`)]
    },
  },
  {
    id: 'DQ018',
    name: 'Poor GPS accuracy',
    type: 'completeness',
    description: 'GPS accuracy exceeds 50 metres, reducing geographic verification reliability',
    indicator: 'gps_accuracy',
    requiredFields: ['a_gps'],
    severity: 'info',
    rationale: 'Poor GPS accuracy makes point-in-polygon validation unreliable',
    recommendation: 'Request GPS recapture during follow-up visit if possible',
    evaluate: (f) => {
      const gps = f.a_lat != null && f.a_lon != null
        ? parseLatLon(f.a_lat, f.a_lon)
        : parseGeopoint(f.a_gps)
      if (!gps.valid || gps.accuracy == null || gps.accuracy <= 50) return []
      return [makeFlag(f, QUALITY_RULES[17], null,
        `${gps.accuracy.toFixed(0)}m`, '≤ 50m', gps.accuracy - 50,
        `GPS accuracy of ${gps.accuracy.toFixed(0)} metres exceeds the 50m threshold.`)]
    },
  },
]

export function evaluateAllRules(facilities: FacilityRecord[]): QualityFlag[] {
  const completed = facilities.filter(f => f.a_outcome === 'completed')
  const flags: QualityFlag[] = []
  for (const fac of completed) {
    for (const rule of QUALITY_RULES) {
      flags.push(...rule.evaluate(fac))
    }
  }
  return flags
}

export function flagsByFacility(flags: QualityFlag[]): Map<string, QualityFlag[]> {
  const map = new Map<string, QualityFlag[]>()
  for (const f of flags) {
    const existing = map.get(f.facilityCode) ?? []
    existing.push(f)
    map.set(f.facilityCode, existing)
  }
  return map
}

export function flagSummary(flags: QualityFlag[]) {
  const facilities = new Set(flags.map(f => f.facilityCode))
  return {
    total: flags.length,
    critical: flags.filter(f => f.severity === 'critical').length,
    warning: flags.filter(f => f.severity === 'warning').length,
    info: flags.filter(f => f.severity === 'info').length,
    affectedFacilities: facilities.size,
    stockCardFlags: flags.filter(f => {
      const n = parseInt(f.ruleId.slice(2))
      return f.ruleId.startsWith('DQ0') && n >= 9 && n <= 15
    }).length,
    geoFlags: flags.filter(f => {
      const n = parseInt(f.ruleId.slice(2))
      return f.ruleId.startsWith('DQ0') && n >= 16 && n <= 18
    }).length,
  }
}
