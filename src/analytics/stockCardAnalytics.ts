import type { FacilityRecord, StockCardRecord } from '@/types'
import { REFERENCE_MONTHS, DEFAULT_PARAMS } from '@/config/fieldMappings'

export interface CardAnalysis {
  facilityCode: string
  facilityName: string
  state: string
  lga: string
  team: string
  submissionId: string
  formVersion: string
  cardNo: number
  fromMonth: string | null
  toMonth: string | null
  coveredMonths: number
  opening: number | null
  received: number | null
  transfersIn: number | null
  dispensed: number | null
  transfersOut: number | null
  losses: number | null
  adjustments: number | null
  recordedClose: number | null
  expectedClose: number | null
  reconDiff: number | null
  accountableRutf: number | null
  impliedCourses: number | null
  reconStatus: CardReconStatus
  coverageStatus: CardCoverageStatus
  isComplete: boolean
}

export type CardReconStatus =
  | 'reconciled' | 'arithmetic_discrepancy' | 'incomplete_record'
  | 'potential_duplicate' | 'period_unclear' | 'not_evaluated'

export type CardCoverageStatus =
  | 'valid' | 'invalid_period' | 'outside_reference' | 'overlap' | 'gap'

export interface FacilityCoverage {
  facilityCode: string
  facilityName: string
  state: string
  lga: string
  team: string
  cardsSighted: boolean
  cardsExpected: number
  cardsSubmitted: number
  evaluableCards: number
  earliestMonth: string | null
  latestMonth: string | null
  coveredMonthSet: Set<string>
  uncoveredMonths: string[]
  overlapMonths: string[]
  coveragePct: number
  isComplete: boolean
  totalReceived: number
  totalDispensed: number
  accountableRutf: number | null
  impliedCourses: number | null
  physicalMatch: 'yes' | 'no' | null
  reconDiscrepancies: number
  gapAdm: number | null
  gapRelative: number | null
  withinTolerance: boolean | null
}

export interface MatchedPeriodComparison {
  facilityCode: string
  facilityName: string
  cardNo: number
  fromMonth: string
  toMonth: string
  coveredMonths: string[]
  cardDispensed: number
  cardAccountable: number
  cardImpliedCourses: number
  registerAdmissions: number
  registerMonthsAvailable: number
  registerMonthsMissing: number
  gap: number
  relativeGap: number | null
  withinTolerance: boolean
}

function monthsBetween(from: string, to: string): string[] {
  const months: string[] = []
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  let y = fy, m = fm
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) { m = 1; y++ }
  }
  return months
}

function toYearMonth(dateStr: string | null): string | null {
  if (!dateStr) return null
  const d = dateStr.substring(0, 7)
  if (/^\d{4}-\d{2}$/.test(d)) return d
  return null
}

function countCoveredMonths(from: string | null, to: string | null): number {
  const f = toYearMonth(from)
  const t = toYearMonth(to)
  if (!f || !t || f > t) return 0
  return monthsBetween(f, t).length
}

export function analyzeStockCard(
  card: StockCardRecord,
  facility: FacilityRecord,
): CardAnalysis {
  const from = toYearMonth(card.ec_from)
  const to = toYearMonth(card.ec_to)
  const coveredMonths = countCoveredMonths(card.ec_from, card.ec_to)

  const opening = card.ec_open
  const received = card.ec_rec
  const transfersIn = card.ec_tin
  const dispensed = card.ec_disp
  const transfersOut = card.ec_tout
  const losses = card.ec_loss
  const adjustments = card.ec_adj
  const recordedClose = card.ec_close

  const hasRequiredFields = opening != null && received != null && dispensed != null && recordedClose != null
  const expectedClose = hasRequiredFields
    ? (opening ?? 0) + (received ?? 0) + (transfersIn ?? 0)
      - (dispensed ?? 0) - (transfersOut ?? 0) - (losses ?? 0) + (adjustments ?? 0)
    : null

  const reconDiff = expectedClose != null && recordedClose != null
    ? expectedClose - recordedClose
    : null

  const accountableRutf = hasRequiredFields
    ? (opening ?? 0) + (received ?? 0) + (transfersIn ?? 0)
      - (transfersOut ?? 0) - (losses ?? 0) + (adjustments ?? 0) - (recordedClose ?? 0)
    : null

  const pCourse = facility.p_course ?? DEFAULT_PARAMS.sachetsPerCourse
  const pWastage = facility.p_wastage ?? DEFAULT_PARAMS.wastageAllowance
  const impliedCourses = accountableRutf != null && pCourse > 0
    ? Math.round((accountableRutf / (pCourse * (1 + pWastage))) * 10) / 10
    : null

  let reconStatus: CardReconStatus = 'not_evaluated'
  if (!hasRequiredFields) reconStatus = 'incomplete_record'
  else if (!from || !to) reconStatus = 'period_unclear'
  else if (reconDiff === 0) reconStatus = 'reconciled'
  else reconStatus = 'arithmetic_discrepancy'

  let coverageStatus: CardCoverageStatus = 'valid'
  if (!from || !to) coverageStatus = 'invalid_period'
  else if (from > to) coverageStatus = 'invalid_period'
  else {
    const refStart = REFERENCE_MONTHS[0]
    const refEnd = REFERENCE_MONTHS[REFERENCE_MONTHS.length - 1]
    if (from > refEnd || to < refStart) coverageStatus = 'outside_reference'
  }

  return {
    facilityCode: facility.a_fac,
    facilityName: facility.pre_fname,
    state: facility.a_state,
    lga: facility.a_lga,
    team: facility.a_team,
    submissionId: facility._uuid,
    formVersion: facility._version,
    cardNo: card.ec_no,
    fromMonth: from,
    toMonth: to,
    coveredMonths,
    opening,
    received,
    transfersIn,
    dispensed,
    transfersOut,
    losses,
    adjustments,
    recordedClose,
    expectedClose,
    reconDiff,
    accountableRutf,
    impliedCourses,
    reconStatus,
    coverageStatus,
    isComplete: hasRequiredFields,
  }
}

export function analyzeFacilityCoverage(facility: FacilityRecord): FacilityCoverage {
  const cards = facility.stockCards.map(c => analyzeStockCard(c, facility))
  const cardsSighted = facility.e1 === 'yes_sighted'
  const evaluable = cards.filter(c => c.isComplete && c.coverageStatus === 'valid')

  const coveredMonthSet = new Set<string>()
  const monthCounts = new Map<string, number>()

  for (const card of evaluable) {
    if (!card.fromMonth || !card.toMonth) continue
    const months = monthsBetween(card.fromMonth, card.toMonth)
    for (const m of months) {
      if (REFERENCE_MONTHS.includes(m)) {
        coveredMonthSet.add(m)
        monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1)
      }
    }
  }

  const overlapMonths = [...monthCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([m]) => m)

  const uncoveredMonths = REFERENCE_MONTHS.filter(m => !coveredMonthSet.has(m))

  const sortedCovered = [...coveredMonthSet].sort()
  const earliestMonth = sortedCovered[0] ?? null
  const latestMonth = sortedCovered[sortedCovered.length - 1] ?? null
  const coveragePct = REFERENCE_MONTHS.length > 0
    ? Math.round((coveredMonthSet.size / REFERENCE_MONTHS.length) * 100)
    : 0

  const totalReceived = evaluable.reduce((s, c) => s + (c.received ?? 0), 0)
  const totalDispensed = evaluable.reduce((s, c) => s + (c.dispensed ?? 0), 0)

  const reconDiscrepancies = evaluable.filter(c => c.reconDiff !== 0 && c.reconDiff != null).length

  const accountableRutf = facility.e_acc_sach ?? facility.e_acc
  const impliedCourses = facility.e_courses
  const verAdm = facility.c_tot_ver

  let gapAdm: number | null = null
  let gapRelative: number | null = null
  let withinTolerance: boolean | null = null
  if (impliedCourses != null && verAdm != null) {
    gapAdm = verAdm - impliedCourses
    const denom = Math.max(verAdm, impliedCourses)
    gapRelative = denom > 0 ? Math.abs(gapAdm) / denom : null
    const tol = facility.p_tol ?? DEFAULT_PARAMS.matchTolerance
    withinTolerance = gapRelative != null ? gapRelative <= tol : null
  }

  return {
    facilityCode: facility.a_fac,
    facilityName: facility.pre_fname,
    state: facility.a_state,
    lga: facility.a_lga,
    team: facility.a_team,
    cardsSighted,
    cardsExpected: facility.ec_n ?? 0,
    cardsSubmitted: facility.stockCards.length,
    evaluableCards: evaluable.length,
    earliestMonth,
    latestMonth,
    coveredMonthSet,
    uncoveredMonths,
    overlapMonths,
    coveragePct,
    isComplete: uncoveredMonths.length === 0 && coveredMonthSet.size > 0,
    totalReceived,
    totalDispensed,
    accountableRutf,
    impliedCourses,
    physicalMatch: facility.e_match,
    reconDiscrepancies,
    gapAdm,
    gapRelative,
    withinTolerance,
  }
}

export function matchCardToAdmissions(
  card: CardAnalysis,
  facility: FacilityRecord,
): MatchedPeriodComparison | null {
  if (!card.fromMonth || !card.toMonth || card.accountableRutf == null) return null

  const cardMonths = monthsBetween(card.fromMonth, card.toMonth)
    .filter(m => REFERENCE_MONTHS.includes(m))
  if (cardMonths.length === 0) return null

  const monthlyByLabel = new Map(facility.monthlyData.map(m => [m.m_label, m]))
  let registerAdmissions = 0
  let available = 0
  let missing = 0

  for (const m of cardMonths) {
    const rec = monthlyByLabel.get(m)
    if (rec && rec.m_avail === 'yes') {
      registerAdmissions += rec.m_sumin ?? 0
      available++
    } else {
      missing++
    }
  }

  const pCourse = facility.p_course ?? DEFAULT_PARAMS.sachetsPerCourse
  const pWastage = facility.p_wastage ?? DEFAULT_PARAMS.wastageAllowance
  const impliedCourses = pCourse > 0
    ? Math.round((card.accountableRutf / (pCourse * (1 + pWastage))) * 10) / 10
    : 0

  const gap = registerAdmissions - impliedCourses
  const denom = Math.max(registerAdmissions, impliedCourses)
  const relativeGap = denom > 0 ? Math.abs(gap) / denom : null
  const tol = facility.p_tol ?? DEFAULT_PARAMS.matchTolerance
  const withinTolerance = relativeGap != null ? relativeGap <= tol : true

  return {
    facilityCode: facility.a_fac,
    facilityName: facility.pre_fname,
    cardNo: card.cardNo,
    fromMonth: card.fromMonth,
    toMonth: card.toMonth,
    coveredMonths: cardMonths,
    cardDispensed: card.dispensed ?? 0,
    cardAccountable: card.accountableRutf,
    cardImpliedCourses: impliedCourses,
    registerAdmissions,
    registerMonthsAvailable: available,
    registerMonthsMissing: missing,
    gap,
    relativeGap,
    withinTolerance,
  }
}

export function stockCardHeadlineIndicators(facilities: FacilityRecord[]) {
  const completed = facilities.filter(f => f.a_outcome === 'completed')
  const assessed = completed.length
  const withCards = completed.filter(f => f.e1 === 'yes_sighted')
  const coverages = completed.map(analyzeFacilityCoverage)

  const allCards = completed.flatMap(f =>
    f.stockCards.map(c => analyzeStockCard(c, f))
  )
  const evaluable = allCards.filter(c => c.isComplete && c.coverageStatus === 'valid')

  const completeCoverage = coverages.filter(c => c.isComplete).length
  const partialCoverage = coverages.filter(c => c.coveredMonthSet.size > 0 && !c.isComplete).length
  const withReconDiscrep = coverages.filter(c => c.reconDiscrepancies > 0).length
  const outsideTolerance = coverages.filter(c => c.withinTolerance === false).length
  const physMismatch = completed.filter(f => f.e_match === 'no').length

  return {
    assessed,
    withCardsSighted: withCards.length,
    totalCards: allCards.length,
    evaluableCards: evaluable.length,
    completeCoverage,
    partialCoverage,
    cardsWithDiscrep: evaluable.filter(c => c.reconDiff !== 0 && c.reconDiff != null).length,
    facilitiesWithDiscrep: withReconDiscrep,
    totalReceived: evaluable.reduce((s, c) => s + (c.received ?? 0), 0),
    totalDispensed: evaluable.reduce((s, c) => s + (c.dispensed ?? 0), 0),
    totalAccountable: coverages.reduce((s, c) => s + (c.accountableRutf ?? 0), 0),
    totalImpliedCourses: coverages.reduce((s, c) => s + (c.impliedCourses ?? 0), 0),
    outsideTolerance,
    physMismatch,
  }
}

export function coverageByMonth(facilities: FacilityRecord[]): { month: string; facilities: number }[] {
  const completed = facilities.filter(f => f.a_outcome === 'completed')
  const monthFacCounts = new Map<string, Set<string>>()

  for (const f of completed) {
    const coverage = analyzeFacilityCoverage(f)
    for (const m of coverage.coveredMonthSet) {
      if (!monthFacCounts.has(m)) monthFacCounts.set(m, new Set())
      monthFacCounts.get(m)!.add(f.a_fac)
    }
  }

  return REFERENCE_MONTHS.map(m => ({
    month: m,
    facilities: monthFacCounts.get(m)?.size ?? 0,
  }))
}
