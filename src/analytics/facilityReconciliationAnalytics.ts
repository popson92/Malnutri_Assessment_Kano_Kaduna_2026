import type { FacilityRecord, MonthlyRecord, State } from '@/types'
import { REFERENCE_MONTHS, DEFAULT_PARAMS } from '@/config/fieldMappings'
import { getLgaLabel } from '@/config/geo'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AgreementBand =
  | 'high'       // 80-100%
  | 'moderate'   // 60-<80%
  | 'substantial'// 40-<60%
  | 'major'      // 20-<40%
  | 'very_large' // <20%
  | 'both_zero'
  | 'not_comparable'

export type SimplifiedBand = 'high' | 'moderate' | 'major' | 'both_zero' | 'not_comparable'

export type DirectionalBand =
  | 'substantially_lower'  // <0.60
  | 'moderately_lower'     // 0.60-<0.80
  | 'within_tolerance'     // 0.80-1.20
  | 'moderately_higher'    // >1.20-1.40
  | 'substantially_higher' // >1.40
  | 'imam_zero'
  | 'not_comparable'

export type StockoutStatus = 'stockout' | 'no_stockout' | 'unknown' | 'not_applicable'

export type ComparabilityStatus =
  | 'comparable'
  | 'facility_missing'
  | 'imam_missing'
  | 'both_missing'
  | 'not_assessed'

export interface ReconciliationIndicator {
  key: string
  label: string
  imamField: keyof MonthlyRecord
  facilityField: keyof MonthlyRecord
  unit: string
}

export const RECONCILIATION_INDICATORS: ReconciliationIndicator[] = [
  { key: 'new_admissions', label: 'New SAM Admissions', imamField: 'm_imam', facilityField: 'm_new', unit: 'children' },
  { key: 'readmissions', label: 'Readmissions', imamField: 'm_imam' as keyof MonthlyRecord, facilityField: 'm_readm', unit: 'children' },
  { key: 'transfers_in', label: 'Transfers In', imamField: 'm_imam_tin', facilityField: 'm_tin', unit: 'children' },
  { key: 'cured', label: 'Cured', imamField: 'm_imam_cured', facilityField: 'm_cured', unit: 'children' },
  { key: 'defaulters', label: 'Defaulters', imamField: 'm_imam_def', facilityField: 'm_def', unit: 'children' },
  { key: 'deaths', label: 'Deaths', imamField: 'm_imam_died', facilityField: 'm_died', unit: 'children' },
  { key: 'rutf_received', label: 'RUTF Received', imamField: 'm_imam_rrec', facilityField: 'm_rrec', unit: 'sachets' },
  { key: 'rutf_dispensed', label: 'RUTF Dispensed/Utilised', imamField: 'm_rutf_rep', facilityField: 'm_rdisp', unit: 'sachets' },
]

export interface FacilityMonthRecord {
  facilityCode: string
  facilityName: string
  state: State
  lga: string
  ward: string
  stratum: string
  team: string
  facilityType: string
  month: string
  assessmentStatus: string

  imamValue: number | null
  facilityValue: number | null
  dhis2Value: number | null

  registerAvail: 'yes' | 'no' | 'partial'
  stockoutStatus: StockoutStatus
  comparability: ComparabilityStatus

  agreementPct: number | null
  agreementBand: AgreementBand
  simplifiedBand: SimplifiedBand
  signedDiscrepancy: number | null
  absoluteDiscrepancy: number | null
  verificationRatio: number | null
  imamRelativeDiscrepancy: number | null
  directionalBand: DirectionalBand

  imamReadm: number | null
  imamTin: number | null
  imamCured: number | null
  imamDef: number | null
  imamDied: number | null
  imamNonrec: number | null
  imamTout: number | null
  imamRutfRec: number | null
  imamRutfUtil: number | null
  imamRutfBal: number | null

  facNew: number | null
  facReadm: number | null
  facTin: number | null
  facSumin: number | null
  facCured: number | null
  facDef: number | null
  facDied: number | null
  facTout: number | null
  facNonresp: number | null
  facRutfRec: number | null
  facRutfDisp: number | null

  facilityAdmissions: number | null
  stockoutDays: number | null
}

export interface FacilitySummary {
  facilityCode: string
  facilityName: string
  state: State
  lga: string
  ward: string
  stratum: string
  team: string
  facilityType: string
  assessmentStatus: string

  totalImam: number
  totalFacility: number
  totalDhis2: number
  matchedMonths: number
  comparableMonths: number
  totalMonths: number
  monthsWithRegister: number

  overallAgreementPct: number | null
  overallAgreementBand: AgreementBand
  overallSimplifiedBand: SimplifiedBand
  overallVerificationRatio: number | null
  overallSignedDiscrepancy: number
  overallAbsoluteDiscrepancy: number
  overallImamRelativeDiscrepancy: number | null
  overallDirectionalBand: DirectionalBand

  monthsWithinTolerance: number
  pctMonthsWithinTolerance: number | null

  stockoutMonths: number
  evaluableStockoutMonths: number
  stockoutPct: number | null
  unknownStockoutMonths: number
  admissionsDuringStockouts: number

  imamRutfReceived: number
  imamRutfUtilised: number
  facRutfReceived: number
  facRutfDispensed: number

  monthRecords: FacilityMonthRecord[]
}

export interface MonthlyAggregate {
  month: string
  totalImam: number
  totalFacility: number
  totalDhis2: number
  signedDiscrepancy: number
  agreementPct: number | null
  verificationRatio: number | null
  contributingFacilities: number
  matchedRecords: number
  excludedRecords: number
  byBand: Record<AgreementBand, number>
  bySimplifiedBand: Record<SimplifiedBand, number>
  lgaBreakdown: LgaBreakdownEntry[]
}

export interface LgaBreakdownEntry {
  lga: string
  lgaLabel: string
  state: State
  value: number
  total: number
  pct: number
}

export interface LgaAgreementSummary {
  lga: string
  lgaLabel: string
  state: State
  facilities: number
  comparableFacilities: number
  comparableMonths: number
  totalImam: number
  totalFacility: number
  overallAgreementPct: number | null
  overallVerificationRatio: number | null
  signedDiscrepancy: number
  pctWithinTolerance: number | null
  byBand: Record<AgreementBand, number>
  bySimplifiedBand: Record<SimplifiedBand, number>
  missingEvidence: number
}

export interface StockoutMonthlyAggregate {
  month: string
  withStockout: number
  withoutStockout: number
  unknownStatus: number
  evaluable: number
  stockoutPct: number | null
  admissionsDuringStockout: number
  admissionsWithoutStockout: number
  admissionsUnknown: number
  lgaBreakdown: LgaBreakdownEntry[]
}

// ---------------------------------------------------------------------------
// Agreement calculations
// ---------------------------------------------------------------------------

export function symmetricAgreement(a: number | null, b: number | null): number | null {
  if (a == null || b == null) return null
  if (a < 0 || b < 0) return null
  if (a === 0 && b === 0) return null // both-zero handled separately
  const mx = Math.max(a, b)
  if (mx === 0) return null
  return (Math.min(a, b) / mx) * 100
}

export function classifyAgreement(pct: number | null, imamVal: number | null, facVal: number | null): AgreementBand {
  if (imamVal == null || facVal == null) return 'not_comparable'
  if (imamVal === 0 && facVal === 0) return 'both_zero'
  if (pct == null) return 'not_comparable'
  if (pct >= 80) return 'high'
  if (pct >= 60) return 'moderate'
  if (pct >= 40) return 'substantial'
  if (pct >= 20) return 'major'
  return 'very_large'
}

export function simplifyBand(band: AgreementBand): SimplifiedBand {
  if (band === 'high') return 'high'
  if (band === 'moderate') return 'moderate'
  if (band === 'both_zero') return 'both_zero'
  if (band === 'not_comparable') return 'not_comparable'
  return 'major' // substantial, major, very_large -> major
}

export function classifyDirectional(ratio: number | null, tolerance: number): DirectionalBand {
  if (ratio == null) return 'not_comparable'
  const lower = 1 - tolerance
  const upper = 1 + tolerance
  if (ratio < lower * 0.75) return 'substantially_lower'   // <0.60 at 20% tol
  if (ratio < lower) return 'moderately_lower'              // 0.60-<0.80
  if (ratio <= upper) return 'within_tolerance'              // 0.80-1.20
  if (ratio <= upper * 1.1667) return 'moderately_higher'    // >1.20-1.40
  return 'substantially_higher'
}

export function classifyStockout(mStock: 'yes' | 'no' | 'unknown', avail: 'yes' | 'no' | 'partial'): StockoutStatus {
  if (avail === 'no') return 'not_applicable'
  if (mStock === 'yes') return 'stockout'
  if (mStock === 'no') return 'no_stockout'
  return 'unknown'
}

function comparabilityOf(imamVal: number | null, facVal: number | null, avail: string, assessed: boolean): ComparabilityStatus {
  if (!assessed) return 'not_assessed'
  const imamOk = imamVal != null
  const facOk = facVal != null && avail !== 'no'
  if (imamOk && facOk) return 'comparable'
  if (!imamOk && !facOk) return 'both_missing'
  if (!imamOk) return 'imam_missing'
  return 'facility_missing'
}

// ---------------------------------------------------------------------------
// Tolerance-based pass/fail using IMAM-relative calculation
// ---------------------------------------------------------------------------

export function isWithinTolerance(imamVal: number | null, facVal: number | null, tolerance: number): boolean | null {
  if (imamVal == null || facVal == null) return null
  if (imamVal === 0 && facVal === 0) return true
  if (imamVal === 0) return false // positive facility value with zero IMAM
  const pctDisc = Math.abs(facVal - imamVal) / imamVal
  return pctDisc <= tolerance
}

// ---------------------------------------------------------------------------
// Build facility-month dataset
// ---------------------------------------------------------------------------

export function buildFacilityMonthRecords(
  facilities: FacilityRecord[],
  indicatorKey: string = 'new_admissions',
  tolerance: number = DEFAULT_PARAMS.matchTolerance,
): FacilityMonthRecord[] {
  const indicator = RECONCILIATION_INDICATORS.find(i => i.key === indicatorKey)
    ?? RECONCILIATION_INDICATORS[0]

  const records: FacilityMonthRecord[] = []

  for (const f of facilities) {
    const isAssessed = f.a_outcome === 'completed'
    for (const m of f.monthlyData) {
      const imamVal = m[indicator.imamField] as number | null
      const facVal = m[indicator.facilityField] as number | null
      const comparability = comparabilityOf(imamVal, facVal, m.m_avail, isAssessed)
      const isComparable = comparability === 'comparable'

      const agPct = isComparable ? symmetricAgreement(imamVal, facVal) : null
      const band = isComparable ? classifyAgreement(agPct, imamVal, facVal) : 'not_comparable'

      const signed = isComparable && imamVal != null && facVal != null ? facVal - imamVal : null
      const absolute = signed != null ? Math.abs(signed) : null
      const vRatio = isComparable && imamVal != null && imamVal !== 0 && facVal != null
        ? facVal / imamVal : (isComparable && imamVal === 0 && facVal != null && facVal > 0 ? null : null)
      const imamRelDisc = isComparable && imamVal != null && imamVal !== 0 && facVal != null
        ? ((facVal - imamVal) / imamVal) * 100 : null
      const dirBand = isComparable && imamVal != null && imamVal !== 0
        ? classifyDirectional(vRatio, tolerance) : (imamVal === 0 && facVal != null && facVal > 0 ? 'imam_zero' as DirectionalBand : 'not_comparable')

      records.push({
        facilityCode: f.a_fac,
        facilityName: f.pre_fname,
        state: f.a_state,
        lga: f.a_lga,
        ward: f.pre_ward,
        stratum: f.pre_stratum,
        team: f.a_team,
        facilityType: f.a_type,
        month: m.m_label,
        assessmentStatus: f.a_outcome,

        imamValue: imamVal,
        facilityValue: facVal,
        dhis2Value: m.m_dhis2,

        registerAvail: m.m_avail,
        stockoutStatus: classifyStockout(m.m_stock, m.m_avail),
        comparability,

        agreementPct: agPct,
        agreementBand: band,
        simplifiedBand: simplifyBand(band),
        signedDiscrepancy: signed,
        absoluteDiscrepancy: absolute,
        verificationRatio: vRatio,
        imamRelativeDiscrepancy: imamRelDisc,
        directionalBand: dirBand,

        imamReadm: null,
        imamTin: m.m_imam_tin,
        imamCured: m.m_imam_cured,
        imamDef: m.m_imam_def,
        imamDied: m.m_imam_died,
        imamNonrec: m.m_imam_nonrec,
        imamTout: m.m_imam_tout,
        imamRutfRec: m.m_imam_rrec,
        imamRutfUtil: m.m_rutf_rep,
        imamRutfBal: m.m_imam_rbal,

        facNew: m.m_new,
        facReadm: m.m_readm,
        facTin: m.m_tin,
        facSumin: m.m_sumin,
        facCured: m.m_cured,
        facDef: m.m_def,
        facDied: m.m_died,
        facTout: m.m_tout,
        facNonresp: m.m_nonresp,
        facRutfRec: m.m_rrec,
        facRutfDisp: m.m_rdisp,

        facilityAdmissions: m.m_sumin,
        stockoutDays: null,
      })
    }
  }

  return records
}

// ---------------------------------------------------------------------------
// Facility-level summaries
// ---------------------------------------------------------------------------

export function buildFacilitySummaries(
  facilities: FacilityRecord[],
  indicatorKey: string = 'new_admissions',
  tolerance: number = DEFAULT_PARAMS.matchTolerance,
): FacilitySummary[] {
  const records = buildFacilityMonthRecords(facilities, indicatorKey, tolerance)
  const byFacility = new Map<string, FacilityMonthRecord[]>()
  for (const r of records) {
    const list = byFacility.get(r.facilityCode) ?? []
    list.push(r)
    byFacility.set(r.facilityCode, list)
  }

  const summaries: FacilitySummary[] = []
  for (const [code, monthRecs] of byFacility) {
    const first = monthRecs[0]
    const comparable = monthRecs.filter(r => r.comparability === 'comparable')

    const totalImam = comparable.reduce((s, r) => s + (r.imamValue ?? 0), 0)
    const totalFac = comparable.reduce((s, r) => s + (r.facilityValue ?? 0), 0)
    const totalDhis2 = comparable.reduce((s, r) => s + (r.dhis2Value ?? 0), 0)
    const matchedMonths = comparable.length

    const agPct = symmetricAgreement(totalImam, totalFac)
    const band = classifyAgreement(agPct, totalImam, totalFac)
    const vRatio = totalImam > 0 ? totalFac / totalImam : null
    const imamRelDisc = totalImam > 0 ? ((totalFac - totalImam) / totalImam) * 100 : null
    const dirBand = totalImam > 0 ? classifyDirectional(vRatio, tolerance) : 'not_comparable' as DirectionalBand

    const withinTol = comparable.filter(r => {
      if (r.imamValue == null || r.facilityValue == null) return false
      return isWithinTolerance(r.imamValue, r.facilityValue, tolerance) === true
    }).length

    const evaluableStock = monthRecs.filter(r => r.stockoutStatus === 'stockout' || r.stockoutStatus === 'no_stockout')
    const stockouts = monthRecs.filter(r => r.stockoutStatus === 'stockout')
    const unknownStock = monthRecs.filter(r => r.stockoutStatus === 'unknown')
    const admDuringStock = stockouts.reduce((s, r) => s + (r.facilityAdmissions ?? 0), 0)

    const imamRutfRec = monthRecs.reduce((s, r) => s + (r.imamRutfRec ?? 0), 0)
    const imamRutfUtil = monthRecs.reduce((s, r) => s + (r.imamRutfUtil ?? 0), 0)
    const facRutfRec = monthRecs.reduce((s, r) => s + (r.facRutfRec ?? 0), 0)
    const facRutfDisp = monthRecs.reduce((s, r) => s + (r.facRutfDisp ?? 0), 0)

    summaries.push({
      facilityCode: code,
      facilityName: first.facilityName,
      state: first.state,
      lga: first.lga,
      ward: first.ward,
      stratum: first.stratum,
      team: first.team,
      facilityType: first.facilityType,
      assessmentStatus: first.assessmentStatus,

      totalImam: totalImam,
      totalFacility: totalFac,
      totalDhis2,
      matchedMonths,
      comparableMonths: matchedMonths,
      totalMonths: monthRecs.length,
      monthsWithRegister: monthRecs.filter(r => r.registerAvail !== 'no').length,

      overallAgreementPct: agPct,
      overallAgreementBand: band,
      overallSimplifiedBand: simplifyBand(band),
      overallVerificationRatio: vRatio,
      overallSignedDiscrepancy: totalFac - totalImam,
      overallAbsoluteDiscrepancy: Math.abs(totalFac - totalImam),
      overallImamRelativeDiscrepancy: imamRelDisc,
      overallDirectionalBand: dirBand,

      monthsWithinTolerance: withinTol,
      pctMonthsWithinTolerance: matchedMonths > 0 ? (withinTol / matchedMonths) * 100 : null,

      stockoutMonths: stockouts.length,
      evaluableStockoutMonths: evaluableStock.length,
      stockoutPct: evaluableStock.length > 0 ? (stockouts.length / evaluableStock.length) * 100 : null,
      unknownStockoutMonths: unknownStock.length,
      admissionsDuringStockouts: admDuringStock,

      imamRutfReceived: imamRutfRec,
      imamRutfUtilised: imamRutfUtil,
      facRutfReceived: facRutfRec,
      facRutfDispensed: facRutfDisp,

      monthRecords: monthRecs,
    })
  }

  return summaries
}

// ---------------------------------------------------------------------------
// Monthly aggregates
// ---------------------------------------------------------------------------

export function buildMonthlyAggregates(
  records: FacilityMonthRecord[],
  tolerance: number = DEFAULT_PARAMS.matchTolerance,
): MonthlyAggregate[] {
  const byMonth = new Map<string, FacilityMonthRecord[]>()
  for (const r of records) {
    const list = byMonth.get(r.month) ?? []
    list.push(r)
    byMonth.set(r.month, list)
  }

  return REFERENCE_MONTHS.map(month => {
    const monthRecs = byMonth.get(month) ?? []
    const comparable = monthRecs.filter(r => r.comparability === 'comparable')
    const excluded = monthRecs.length - comparable.length

    const totalImam = comparable.reduce((s, r) => s + (r.imamValue ?? 0), 0)
    const totalFac = comparable.reduce((s, r) => s + (r.facilityValue ?? 0), 0)
    const totalDhis2 = comparable.reduce((s, r) => s + (r.dhis2Value ?? 0), 0)

    const agPct = symmetricAgreement(totalImam, totalFac)
    const vRatio = totalImam > 0 ? totalFac / totalImam : null

    const byBand = emptyBandCounts()
    const bySimplifiedBand = emptySimplifiedBandCounts()
    for (const r of comparable) {
      byBand[r.agreementBand]++
      bySimplifiedBand[r.simplifiedBand]++
    }
    byBand.not_comparable = excluded
    bySimplifiedBand.not_comparable = excluded

    const lgaMap = new Map<string, { imam: number; fac: number; count: number; state: State }>()
    for (const r of comparable) {
      const e = lgaMap.get(r.lga) ?? { imam: 0, fac: 0, count: 0, state: r.state }
      e.imam += r.imamValue ?? 0
      e.fac += r.facilityValue ?? 0
      e.count++
      lgaMap.set(r.lga, e)
    }
    const lgaBreakdown: LgaBreakdownEntry[] = [...lgaMap.entries()]
      .map(([lga, e]) => ({
        lga, lgaLabel: getLgaLabel(lga), state: e.state,
        value: e.fac, total: e.imam, pct: e.imam > 0 ? (e.fac / e.imam) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value)

    return {
      month,
      totalImam,
      totalFacility: totalFac,
      totalDhis2,
      signedDiscrepancy: totalFac - totalImam,
      agreementPct: agPct,
      verificationRatio: vRatio,
      contributingFacilities: new Set(comparable.map(r => r.facilityCode)).size,
      matchedRecords: comparable.length,
      excludedRecords: excluded,
      byBand,
      bySimplifiedBand,
      lgaBreakdown,
    }
  })
}

// ---------------------------------------------------------------------------
// LGA-level agreement summaries
// ---------------------------------------------------------------------------

export function buildLgaAgreementSummaries(
  records: FacilityMonthRecord[],
  tolerance: number = DEFAULT_PARAMS.matchTolerance,
): LgaAgreementSummary[] {
  const byLga = new Map<string, FacilityMonthRecord[]>()
  for (const r of records) {
    const list = byLga.get(r.lga) ?? []
    list.push(r)
    byLga.set(r.lga, list)
  }

  return [...byLga.entries()].map(([lga, recs]) => {
    const comparable = recs.filter(r => r.comparability === 'comparable')
    const facSet = new Set(recs.map(r => r.facilityCode))
    const compFacSet = new Set(comparable.map(r => r.facilityCode))

    const totalImam = comparable.reduce((s, r) => s + (r.imamValue ?? 0), 0)
    const totalFac = comparable.reduce((s, r) => s + (r.facilityValue ?? 0), 0)
    const agPct = symmetricAgreement(totalImam, totalFac)
    const vRatio = totalImam > 0 ? totalFac / totalImam : null

    const withinTol = comparable.filter(r =>
      isWithinTolerance(r.imamValue, r.facilityValue, tolerance) === true
    ).length

    const byBand = emptyBandCounts()
    const bySimplifiedBand = emptySimplifiedBandCounts()
    for (const r of comparable) {
      byBand[r.agreementBand]++
      bySimplifiedBand[r.simplifiedBand]++
    }

    const first = recs[0]
    return {
      lga,
      lgaLabel: getLgaLabel(lga),
      state: first.state,
      facilities: facSet.size,
      comparableFacilities: compFacSet.size,
      comparableMonths: comparable.length,
      totalImam,
      totalFacility: totalFac,
      overallAgreementPct: agPct,
      overallVerificationRatio: vRatio,
      signedDiscrepancy: totalFac - totalImam,
      pctWithinTolerance: comparable.length > 0 ? (withinTol / comparable.length) * 100 : null,
      byBand,
      bySimplifiedBand,
      missingEvidence: recs.filter(r => r.comparability !== 'comparable').length,
    }
  }).sort((a, b) => b.comparableMonths - a.comparableMonths)
}

// ---------------------------------------------------------------------------
// Stockout monthly aggregates
// ---------------------------------------------------------------------------

export function buildStockoutMonthlyAggregates(
  records: FacilityMonthRecord[],
): StockoutMonthlyAggregate[] {
  const byMonth = new Map<string, FacilityMonthRecord[]>()
  for (const r of records) {
    const list = byMonth.get(r.month) ?? []
    list.push(r)
    byMonth.set(r.month, list)
  }

  return REFERENCE_MONTHS.map(month => {
    const monthRecs = byMonth.get(month) ?? []
    const withStockout = monthRecs.filter(r => r.stockoutStatus === 'stockout')
    const withoutStockout = monthRecs.filter(r => r.stockoutStatus === 'no_stockout')
    const unknown = monthRecs.filter(r => r.stockoutStatus === 'unknown')
    const evaluable = withStockout.length + withoutStockout.length

    const lgaMap = new Map<string, { affected: number; evaluable: number; state: State }>()
    for (const r of [...withStockout, ...withoutStockout]) {
      const e = lgaMap.get(r.lga) ?? { affected: 0, evaluable: 0, state: r.state }
      e.evaluable++
      if (r.stockoutStatus === 'stockout') e.affected++
      lgaMap.set(r.lga, e)
    }
    const lgaBreakdown: LgaBreakdownEntry[] = [...lgaMap.entries()]
      .map(([lga, e]) => ({
        lga, lgaLabel: getLgaLabel(lga), state: e.state,
        value: e.affected, total: e.evaluable,
        pct: e.evaluable > 0 ? (e.affected / e.evaluable) * 100 : 0,
      }))
      .sort((a, b) => b.pct - a.pct)

    return {
      month,
      withStockout: withStockout.length,
      withoutStockout: withoutStockout.length,
      unknownStatus: unknown.length,
      evaluable,
      stockoutPct: evaluable > 0 ? (withStockout.length / evaluable) * 100 : null,
      admissionsDuringStockout: withStockout.reduce((s, r) => s + (r.facilityAdmissions ?? 0), 0),
      admissionsWithoutStockout: withoutStockout.reduce((s, r) => s + (r.facilityAdmissions ?? 0), 0),
      admissionsUnknown: unknown.reduce((s, r) => s + (r.facilityAdmissions ?? 0), 0),
      lgaBreakdown,
    }
  })
}

// ---------------------------------------------------------------------------
// Headline KPIs
// ---------------------------------------------------------------------------

export interface ReconciliationKPIs {
  comparableFacilities: number
  matchedFacilityMonths: number
  totalImam: number
  totalFacility: number
  overallVerificationRatio: number | null
  overallAgreementPct: number | null
  pctFacilitiesHighAgreement: number | null
  pctFacilitiesWithinTolerance: number | null
  signedDiscrepancy: number
  absoluteDiscrepancy: number

  facilitiesWithStockout: number
  evaluableFacilitiesStockout: number
  pctFacilitiesWithStockout: number | null
  totalStockoutFacilityMonths: number
  pctFacilityMonthsStockout: number | null
  admissionsDuringStockout: number
  unknownStockoutFacilities: number
  peakStockoutMonth: string | null
  peakStockoutPct: number | null
}

export function computeReconciliationKPIs(
  summaries: FacilitySummary[],
  stockoutMonthly: StockoutMonthlyAggregate[],
  tolerance: number = DEFAULT_PARAMS.matchTolerance,
): ReconciliationKPIs {
  const assessed = summaries.filter(s => s.assessmentStatus === 'completed')
  const comparable = assessed.filter(s => s.comparableMonths > 0)

  const totalImam = comparable.reduce((s, f) => s + f.totalImam, 0)
  const totalFac = comparable.reduce((s, f) => s + f.totalFacility, 0)
  const matchedFM = comparable.reduce((s, f) => s + f.comparableMonths, 0)

  const highAg = comparable.filter(s => s.overallAgreementBand === 'high' || s.overallAgreementBand === 'both_zero').length
  const withinTol = comparable.filter(s => {
    if (s.totalImam === 0 && s.totalFacility === 0) return true
    if (s.totalImam === 0) return false
    return Math.abs(s.totalFacility - s.totalImam) / s.totalImam <= tolerance
  }).length

  const facWithStockout = new Set<string>()
  const facEvaluableStockout = new Set<string>()
  const facUnknownStockout = new Set<string>()
  let totalStockoutFM = 0
  let totalEvalStockoutFM = 0
  let admDuringStock = 0

  for (const s of assessed) {
    if (s.stockoutMonths > 0) facWithStockout.add(s.facilityCode)
    if (s.evaluableStockoutMonths > 0) facEvaluableStockout.add(s.facilityCode)
    if (s.unknownStockoutMonths > 0 && s.stockoutMonths === 0) facUnknownStockout.add(s.facilityCode)
    totalStockoutFM += s.stockoutMonths
    totalEvalStockoutFM += s.evaluableStockoutMonths
    admDuringStock += s.admissionsDuringStockouts
  }

  let peakMonth: string | null = null
  let peakPct = 0
  for (const m of stockoutMonthly) {
    if (m.stockoutPct != null && m.stockoutPct > peakPct) {
      peakPct = m.stockoutPct
      peakMonth = m.month
    }
  }

  return {
    comparableFacilities: comparable.length,
    matchedFacilityMonths: matchedFM,
    totalImam,
    totalFacility: totalFac,
    overallVerificationRatio: totalImam > 0 ? totalFac / totalImam : null,
    overallAgreementPct: symmetricAgreement(totalImam, totalFac),
    pctFacilitiesHighAgreement: comparable.length > 0 ? (highAg / comparable.length) * 100 : null,
    pctFacilitiesWithinTolerance: comparable.length > 0 ? (withinTol / comparable.length) * 100 : null,
    signedDiscrepancy: totalFac - totalImam,
    absoluteDiscrepancy: Math.abs(totalFac - totalImam),

    facilitiesWithStockout: facWithStockout.size,
    evaluableFacilitiesStockout: facEvaluableStockout.size,
    pctFacilitiesWithStockout: facEvaluableStockout.size > 0 ? (facWithStockout.size / facEvaluableStockout.size) * 100 : null,
    totalStockoutFacilityMonths: totalStockoutFM,
    pctFacilityMonthsStockout: totalEvalStockoutFM > 0 ? (totalStockoutFM / totalEvalStockoutFM) * 100 : null,
    admissionsDuringStockout: admDuringStock,
    unknownStockoutFacilities: facUnknownStockout.size,
    peakStockoutMonth: peakMonth,
    peakStockoutPct: peakPct > 0 ? peakPct : null,
  }
}

// ---------------------------------------------------------------------------
// Band distribution for charts
// ---------------------------------------------------------------------------

export interface BandDistribution {
  band: AgreementBand
  label: string
  count: number
  pct: number
  color: string
}

export const BAND_COLORS: Record<AgreementBand, string> = {
  high: '#059669',
  moderate: '#D97706',
  substantial: '#F97316',
  major: '#DC2626',
  very_large: '#991B1B',
  both_zero: '#94A3B8',
  not_comparable: '#CBD5E1',
}

export const BAND_LABELS: Record<AgreementBand, string> = {
  high: '80–100% (High)',
  moderate: '60–<80% (Moderate)',
  substantial: '40–<60% (Substantial)',
  major: '20–<40% (Major)',
  very_large: '<20% (Very large)',
  both_zero: 'Both zero',
  not_comparable: 'Not comparable',
}

export const SIMPLIFIED_BAND_COLORS: Record<SimplifiedBand, string> = {
  high: '#059669',
  moderate: '#D97706',
  major: '#DC2626',
  both_zero: '#94A3B8',
  not_comparable: '#CBD5E1',
}

export const SIMPLIFIED_BAND_LABELS: Record<SimplifiedBand, string> = {
  high: 'High agreement',
  moderate: 'Moderate discrepancy',
  major: 'Major discrepancy',
  both_zero: 'Both zero',
  not_comparable: 'Not comparable',
}

export function computeBandDistribution(
  records: FacilityMonthRecord[],
  mode: 'detailed' | 'simplified' = 'simplified',
): BandDistribution[] {
  const assessed = records.filter(r => r.assessmentStatus === 'completed')
  const total = assessed.length
  if (total === 0) return []

  if (mode === 'detailed') {
    const counts = emptyBandCounts()
    for (const r of assessed) counts[r.agreementBand]++
    return (Object.keys(counts) as AgreementBand[]).map(band => ({
      band,
      label: BAND_LABELS[band],
      count: counts[band],
      pct: (counts[band] / total) * 100,
      color: BAND_COLORS[band],
    }))
  }

  const counts = emptySimplifiedBandCounts()
  for (const r of assessed) counts[r.simplifiedBand]++
  return (Object.keys(counts) as SimplifiedBand[]).map(band => ({
    band: band as AgreementBand,
    label: SIMPLIFIED_BAND_LABELS[band],
    count: counts[band],
    pct: (counts[band] / total) * 100,
    color: SIMPLIFIED_BAND_COLORS[band],
  }))
}

export function computeFacilityBandDistribution(
  summaries: FacilitySummary[],
  mode: 'detailed' | 'simplified' = 'simplified',
): BandDistribution[] {
  const assessed = summaries.filter(s => s.assessmentStatus === 'completed')
  const total = assessed.length
  if (total === 0) return []

  if (mode === 'detailed') {
    const counts = emptyBandCounts()
    for (const s of assessed) counts[s.overallAgreementBand]++
    return (Object.keys(counts) as AgreementBand[]).map(band => ({
      band,
      label: BAND_LABELS[band],
      count: counts[band],
      pct: (counts[band] / total) * 100,
      color: BAND_COLORS[band],
    }))
  }

  const counts = emptySimplifiedBandCounts()
  for (const s of assessed) counts[s.overallSimplifiedBand]++
  return (Object.keys(counts) as SimplifiedBand[]).map(band => ({
    band: band as AgreementBand,
    label: SIMPLIFIED_BAND_LABELS[band],
    count: counts[band],
    pct: (counts[band] / total) * 100,
    color: SIMPLIFIED_BAND_COLORS[band],
  }))
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function emptyBandCounts(): Record<AgreementBand, number> {
  return { high: 0, moderate: 0, substantial: 0, major: 0, very_large: 0, both_zero: 0, not_comparable: 0 }
}

function emptySimplifiedBandCounts(): Record<SimplifiedBand, number> {
  return { high: 0, moderate: 0, major: 0, both_zero: 0, not_comparable: 0 }
}

export function formatMonth(m: string): string {
  const [y, mo] = m.split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[parseInt(mo) - 1]} ${y.slice(2)}`
}

export function formatPct(v: number | null, decimals = 1): string {
  if (v == null) return '—'
  return `${v.toFixed(decimals)}%`
}

export function formatRatio(v: number | null, decimals = 2): string {
  if (v == null) return '—'
  return v.toFixed(decimals)
}
