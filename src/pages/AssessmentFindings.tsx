import { useState, useMemo } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis, ReferenceLine, Cell, Legend,
  ComposedChart, Area, Line,
} from 'recharts'
import { PageHeader, SectionCard, KpiCard } from '@/components/ui'
import { ChartTooltip, DrilldownPanel, useChartDrilldown, computeDrilldown } from '@/components/charts'
import {
  MonthlyComparisonTooltip, AgreementCategoryTooltip, StockoutMonthTooltip,
} from '@/components/charts/ReconciliationTooltip'
import { AgreementHeatmap } from '@/components/charts/AgreementHeatmap'
import { useStore } from '@/store'
import { completedFacilities, rutfDiscrepancySummary } from '@/analytics/indicators'
import {
  analyzeStockCard, matchCardToAdmissions,
  type MatchedPeriodComparison,
} from '@/analytics/stockCardAnalytics'
import { getLgaLabel } from '@/config/geo'
import { DEFAULT_PARAMS } from '@/config/fieldMappings'
import {
  buildFacilityMonthRecords,
  buildFacilitySummaries,
  buildMonthlyAggregates,
  buildLgaAgreementSummaries,
  buildStockoutMonthlyAggregates,
  computeReconciliationKPIs,
  computeBandDistribution,
  computeFacilityBandDistribution,
  formatMonth, formatPct, formatRatio,
  RECONCILIATION_INDICATORS,
  type FacilityMonthRecord, type FacilitySummary, type MonthlyAggregate,
  type LgaAgreementSummary, type StockoutMonthlyAggregate,
  type AgreementBand, type SimplifiedBand, type BandDistribution,
} from '@/analytics/facilityReconciliationAnalytics'
import { ClipboardList, CheckCircle, Package, AlertTriangle, TrendingUp, Settings2, BarChart3, Activity } from 'lucide-react'

const QUESTIONS = [
  { id: 1, short: 'Admissions Verified', title: 'How many SAM admissions are reported, and how many are verified?' },
  { id: 2, short: 'Treatment Compliance', title: 'How many verified admissions received protocol-compliant RUTF treatment?' },
  { id: 3, short: 'Divergence', title: 'Where do admissions and RUTF flows diverge?' },
  { id: 4, short: 'Explanations', title: 'What explains the divergence?' },
  { id: 5, short: 'Expansion', title: 'Where would additional funding expand effective treatment?' },
] as const

const TOLERANCE_OPTIONS = [
  { value: 0, label: 'Exact match' },
  { value: 0.10, label: '±10%' },
  { value: 0.15, label: '±15%' },
  { value: 0.20, label: '±20% (default)' },
  { value: 0.25, label: '±25%' },
  { value: 0.30, label: '±30%' },
]

export default function AssessmentFindings() {
  const { facilities, caregivers } = useStore()
  const [activeQ, setActiveQ] = useState(1)
  const [tolerance, setTolerance] = useState(DEFAULT_PARAMS.matchTolerance)
  const [indicatorKey, setIndicatorKey] = useState('new_admissions')
  const [bandMode, setBandMode] = useState<'simplified' | 'detailed'>('simplified')
  const [analyticalUnit, setAnalyticalUnit] = useState<'facility_month' | 'facility'>('facility')
  const [lgaSortBy, setLgaSortBy] = useState<'pct_within' | 'pct_outside' | 'facilities' | 'discrepancy' | 'name'>('pct_within')

  const admissionsDrilldown = useChartDrilldown()
  const recordDrilldown = useChartDrilldown()
  const outcomeDrilldown = useChartDrilldown()
  const challengeDrilldown = useChartDrilldown()
  const funcDrilldown = useChartDrilldown()

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const rutf = useMemo(() => rutfDiscrepancySummary(facilities), [facilities])

  // Reconciliation analytics
  const fmRecords = useMemo(
    () => buildFacilityMonthRecords(completed, indicatorKey, tolerance),
    [completed, indicatorKey, tolerance],
  )
  const facSummaries = useMemo(
    () => buildFacilitySummaries(completed, indicatorKey, tolerance),
    [completed, indicatorKey, tolerance],
  )
  const monthlyAggs = useMemo(
    () => buildMonthlyAggregates(fmRecords, tolerance),
    [fmRecords, tolerance],
  )
  const lgaSummaries = useMemo(
    () => buildLgaAgreementSummaries(fmRecords, tolerance),
    [fmRecords, tolerance],
  )
  const stockoutMonthly = useMemo(
    () => buildStockoutMonthlyAggregates(fmRecords),
    [fmRecords],
  )
  const kpis = useMemo(
    () => computeReconciliationKPIs(facSummaries, stockoutMonthly, tolerance),
    [facSummaries, stockoutMonthly, tolerance],
  )

  const bandDist = useMemo(() =>
    analyticalUnit === 'facility_month'
      ? computeBandDistribution(fmRecords, bandMode)
      : computeFacilityBandDistribution(facSummaries, bandMode),
    [fmRecords, facSummaries, analyticalUnit, bandMode],
  )

  const tolPct = `±${(tolerance * 100).toFixed(0)}%`
  const indicatorLabel = RECONCILIATION_INDICATORS.find(i => i.key === indicatorKey)?.label ?? 'New SAM Admissions'

  // Existing aggregates for Q2-Q5
  const totalRep = completed.reduce((s, f) => s + (f.c_tot_rep ?? 0), 0)
  const totalVer = completed.reduce((s, f) => s + (f.c_tot_ver ?? 0), 0)
  const totalImam = completed.reduce((s, f) => s + (f.c_tot_imam ?? 0), 0)
  const totalDhis2 = completed.reduce((s, f) => s + (f.c_tot_dhis2 ?? 0), 0)
  const totalRevRecords = completed.reduce((s, f) => s + (f.d_rev ?? 0), 0)
  const totalValid = completed.reduce((s, f) => s + (f.d_valid ?? 0), 0)
  const totalInvalid = completed.reduce((s, f) => s + (f.d_invalid ?? 0), 0)
  const totalUnver = completed.reduce((s, f) => s + (f.d_unver ?? 0), 0)
  const totalAlt = completed.reduce((s, f) => s + (f.d_alt ?? 0), 0)
  const totalComorb = completed.reduce((s, f) => s + (f.d_comorb ?? 0), 0)
  const totalCured = completed.reduce((s, f) => s + (f.c_tot_cured ?? 0), 0)
  const totalDef = completed.reduce((s, f) => s + (f.c_tot_def ?? 0), 0)
  const totalDied = completed.reduce((s, f) => s + (f.c_tot_died ?? 0), 0)
  const totalExits = completed.reduce((s, f) => s + (f.c_exits ?? 0), 0)
  const stockoutFacilities = completed.filter(f => (f.c_stock_months ?? 0) > 0).length

  const verificationScatter = useMemo(() =>
    completed
      .filter(f => f.c_tot_imam != null && f.c_tot_ver != null)
      .map(f => ({
        name: f.pre_fname,
        imam: f.c_tot_imam ?? 0,
        verified: f.c_tot_ver ?? 0,
        ratio: f.c_rate ?? 0,
      }))
  , [completed])

  const recordClassification = useMemo(() => [
    { name: 'Valid', value: totalValid, color: '#059669' },
    { name: 'Invalid', value: totalInvalid, color: '#DC2626' },
    { name: 'Unverifiable', value: totalUnver, color: '#D97706' },
    { name: 'Alternative', value: totalAlt, color: '#6366F1' },
    { name: 'Comorbidity', value: totalComorb, color: '#EC4899' },
  ].filter(d => d.value > 0), [totalValid, totalInvalid, totalUnver, totalAlt, totalComorb])

  const outcomeBreakdown = useMemo(() => [
    { name: 'Cured', value: totalCured, color: '#059669' },
    { name: 'Defaulted', value: totalDef, color: '#D97706' },
    { name: 'Died', value: totalDied, color: '#DC2626' },
    { name: 'Other Exits', value: Math.max(0, totalExits - totalCured - totalDef - totalDied), color: '#94A3B8' },
  ].filter(d => d.value > 0), [totalCured, totalDef, totalDied, totalExits])

  const rutfScatter = useMemo(() =>
    completed
      .filter(f => f.c_tot_ver != null && f.e_acc_sach != null && f.e_acc_sach > 0)
      .map(f => ({
        name: f.pre_fname,
        admissions: f.c_tot_ver ?? 0,
        dispensed: f.e_acc_sach ?? 0,
        unexplained: f.e_unexp ?? 0,
      }))
  , [completed])

  const challengeData = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const f of completed) {
      for (const m of f.h_mech) counts[m] = (counts[m] ?? 0) + 1
    }
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value, pct: completed.length > 0 ? (value / completed.length * 100) : 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
  }, [completed])

  const funcDist = useMemo(() => {
    const fully = completed.filter(f => f.h_func_cls === 'fully').length
    const partially = completed.filter(f => f.h_func_cls === 'partially').length
    const non = completed.filter(f => f.h_func_cls === 'non').length
    return [
      { name: 'Fully functional', value: fully, color: '#059669' },
      { name: 'Partially functional', value: partially, color: '#D97706' },
      { name: 'Non-functional', value: non, color: '#DC2626' },
    ].filter(d => d.value > 0)
  }, [completed])

  const expansionData = useMemo(() => {
    const lgaMap = new Map<string, { lga: string; state: string; total: number; completed: number; functional: number; stockouts: number; trained: number; trainedCount: number }>()
    for (const f of completed) {
      let lg = lgaMap.get(f.a_lga)
      if (!lg) {
        lg = { lga: f.a_lga, state: f.a_state, total: 0, completed: 0, functional: 0, stockouts: 0, trained: 0, trainedCount: 0 }
        lgaMap.set(f.a_lga, lg)
      }
      lg.total++
      lg.completed++
      if (f.h_func_cls === 'fully') lg.functional++
      if ((f.c_stock_months ?? 0) > 0) lg.stockouts++
      if (f.b9 != null) { lg.trained += f.b9; lg.trainedCount++ }
    }
    return [...lgaMap.values()]
      .map(l => ({
        lgaLabel: getLgaLabel(l.lga),
        state: l.state,
        facilities: l.total,
        functionalPct: l.total > 0 ? (l.functional / l.total * 100) : 0,
        stockoutPct: l.total > 0 ? (l.stockouts / l.total * 100) : 0,
        avgTrained: l.trainedCount > 0 ? (l.trained / l.trainedCount) : 0,
      }))
      .sort((a, b) => b.functionalPct - a.functionalPct)
  }, [completed])

  // Monthly chart data
  const monthlyChartData = useMemo(() =>
    monthlyAggs.filter(m => m.matchedRecords > 0).map(m => ({
      month: formatMonth(m.month),
      rawMonth: m.month,
      imam: m.totalImam,
      facility: m.totalFacility,
      dhis2: m.totalDhis2,
      discrepancy: m.signedDiscrepancy,
      agreement: m.agreementPct,
      ratio: m.verificationRatio,
      facilities: m.contributingFacilities,
      matched: m.matchedRecords,
      excluded: m.excludedRecords,
      lgaBreakdown: m.lgaBreakdown,
    })),
    [monthlyAggs],
  )

  // Monthly agreement trend data (100% stacked)
  const monthlyAgreementTrend = useMemo(() =>
    monthlyAggs.filter(m => m.matchedRecords > 0).map(m => {
      const total = m.matchedRecords
      if (bandMode === 'simplified') {
        return {
          month: formatMonth(m.month),
          rawMonth: m.month,
          total,
          high: m.bySimplifiedBand.high,
          moderate: m.bySimplifiedBand.moderate,
          major: m.bySimplifiedBand.major,
          both_zero: m.bySimplifiedBand.both_zero,
          highPct: total > 0 ? (m.bySimplifiedBand.high / total) * 100 : 0,
          moderatePct: total > 0 ? (m.bySimplifiedBand.moderate / total) * 100 : 0,
          majorPct: total > 0 ? (m.bySimplifiedBand.major / total) * 100 : 0,
        }
      }
      return {
        month: formatMonth(m.month),
        rawMonth: m.month,
        total,
        high: m.byBand.high,
        moderate: m.byBand.moderate,
        substantial: m.byBand.substantial,
        major: m.byBand.major,
        very_large: m.byBand.very_large,
        both_zero: m.byBand.both_zero,
        highPct: total > 0 ? (m.byBand.high / total) * 100 : 0,
        moderatePct: total > 0 ? (m.byBand.moderate / total) * 100 : 0,
        majorPct: total > 0 ? ((m.byBand.substantial + m.byBand.major + m.byBand.very_large) / total) * 100 : 0,
      }
    }),
    [monthlyAggs, bandMode],
  )

  // Sorted LGA data
  const sortedLgas = useMemo(() => {
    const sorted = [...lgaSummaries]
    switch (lgaSortBy) {
      case 'pct_within':
        return sorted.sort((a, b) => (b.pctWithinTolerance ?? -1) - (a.pctWithinTolerance ?? -1))
      case 'pct_outside':
        return sorted.sort((a, b) => (a.pctWithinTolerance ?? 101) - (b.pctWithinTolerance ?? 101))
      case 'facilities':
        return sorted.sort((a, b) => b.comparableFacilities - a.comparableFacilities)
      case 'discrepancy':
        return sorted.sort((a, b) => Math.abs(b.signedDiscrepancy) - Math.abs(a.signedDiscrepancy))
      case 'name':
        return sorted.sort((a, b) => a.lgaLabel.localeCompare(b.lgaLabel))
      default:
        return sorted
    }
  }, [lgaSummaries, lgaSortBy])

  // Scatterplot data for IMAM vs Facility
  const reconScatter = useMemo(() =>
    facSummaries
      .filter(s => s.assessmentStatus === 'completed' && s.comparableMonths > 0)
      .map(s => ({
        name: s.facilityName,
        imam: s.totalImam,
        facility: s.totalFacility,
        state: s.state,
        lga: getLgaLabel(s.lga),
        agreement: s.overallAgreementPct,
        ratio: s.overallVerificationRatio,
        months: s.comparableMonths,
        band: s.overallSimplifiedBand,
      }))
  , [facSummaries])

  const scatterMax = useMemo(() => {
    let max = 0
    for (const p of reconScatter) max = Math.max(max, p.imam, p.facility)
    return Math.ceil(max * 1.1) || 100
  }, [reconScatter])

  // Stockout chart data
  const stockoutChartData = useMemo(() =>
    stockoutMonthly.filter(m => m.evaluable > 0 || m.withStockout > 0).map(m => ({
      month: formatMonth(m.month),
      rawMonth: m.month,
      stockoutPct: m.stockoutPct ?? 0,
      withStockout: m.withStockout,
      withoutStockout: m.withoutStockout,
      evaluable: m.evaluable,
      unknownStatus: m.unknownStatus,
      admDuringStockout: m.admissionsDuringStockout,
      lgaBreakdown: m.lgaBreakdown,
    })),
    [stockoutMonthly],
  )

  // Monthly RUTF reconciliation data (IMAM vs Facility received/dispensed)
  const monthlyRutfData = useMemo(() => {
    const byMonth = new Map<string, { imamRec: number; facRec: number; imamDisp: number; facDisp: number; count: number }>()
    for (const r of fmRecords) {
      if (r.comparability !== 'comparable' && r.comparability !== 'facility_missing' && r.comparability !== 'imam_missing') continue
      const existing = byMonth.get(r.month) ?? { imamRec: 0, facRec: 0, imamDisp: 0, facDisp: 0, count: 0 }
      existing.imamRec += r.imamRutfRec ?? 0
      existing.facRec += r.facRutfRec ?? 0
      existing.imamDisp += r.imamRutfUtil ?? 0
      existing.facDisp += r.facRutfDisp ?? 0
      existing.count++
      byMonth.set(r.month, existing)
    }
    return [...byMonth.entries()]
      .filter(([, d]) => d.imamRec > 0 || d.facRec > 0 || d.imamDisp > 0 || d.facDisp > 0)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, d]) => ({
        month: formatMonth(month),
        rawMonth: month,
        'IMAM Received': d.imamRec,
        'Facility Received': d.facRec,
        'IMAM Dispensed': d.imamDisp,
        'Facility Dispensed': d.facDisp,
      }))
  }, [fmRecords])

  // Matched-period stock card vs admissions
  const matchedCardData = useMemo(() => {
    const results: (MatchedPeriodComparison & { state: string; lga: string })[] = []
    for (const f of completed) {
      for (const sc of f.stockCards) {
        const card = analyzeStockCard(sc, f)
        const matched = matchCardToAdmissions(card, f)
        if (matched) results.push({ ...matched, state: f.a_state, lga: f.a_lga })
      }
    }
    return results
  }, [completed])

  const matchedCardKpis = useMemo(() => {
    const evaluable = matchedCardData.filter(m => m.relativeGap != null)
    const within = evaluable.filter(m => m.withinTolerance)
    const totalAdm = matchedCardData.reduce((s, m) => s + m.registerAdmissions, 0)
    const totalCourses = matchedCardData.reduce((s, m) => s + m.cardImpliedCourses, 0)
    return {
      totalCards: matchedCardData.length,
      evaluable: evaluable.length,
      withinTolerance: within.length,
      pctWithin: evaluable.length > 0 ? (within.length / evaluable.length) * 100 : null,
      totalAdm,
      totalCourses,
      gap: totalAdm - totalCourses,
    }
  }, [matchedCardData])

  // Geographic validation metrics
  const geoValidation = useMemo(() => {
    const withGps = completed.filter(f => f.a_lat != null && f.a_lon != null).length
    const withLga = completed.filter(f => f.a_lga != null && f.a_lga !== '').length
    const stateBreakdown = new Map<string, { total: number; withGps: number }>()
    for (const f of completed) {
      const existing = stateBreakdown.get(f.a_state) ?? { total: 0, withGps: 0 }
      existing.total++
      if (f.a_lat != null && f.a_lon != null) existing.withGps++
      stateBreakdown.set(f.a_state, existing)
    }
    return { withGps, withLga, total: completed.length, byState: stateBreakdown }
  }, [completed])

  // Tolerance control bar
  const ControlBar = () => (
    <div className="flex flex-wrap items-center gap-3 mb-4 p-3 rounded-xl border border-blue-200 bg-pale-blue/50">
      <div className="flex items-center gap-2">
        <Settings2 size={14} className="text-primary" />
        <span className="text-[10px] font-medium text-primary">Analytical Controls</span>
      </div>
      <div className="flex items-center gap-1.5">
        <label className="text-[10px] text-muted">Indicator:</label>
        <select value={indicatorKey} onChange={e => setIndicatorKey(e.target.value)}
          className="rounded border border-border px-2 py-0.5 text-[10px] bg-white">
          {RECONCILIATION_INDICATORS.map(i => (
            <option key={i.key} value={i.key}>{i.label}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1.5">
        <label className="text-[10px] text-muted">Tolerance:</label>
        <select value={tolerance} onChange={e => setTolerance(Number(e.target.value))}
          className="rounded border border-border px-2 py-0.5 text-[10px] bg-white">
          {TOLERANCE_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1.5">
        <label className="text-[10px] text-muted">Classification:</label>
        <select value={bandMode} onChange={e => setBandMode(e.target.value as 'simplified' | 'detailed')}
          className="rounded border border-border px-2 py-0.5 text-[10px] bg-white">
          <option value="simplified">Simplified (3-band)</option>
          <option value="detailed">Detailed (5-band)</option>
        </select>
      </div>
      <div className="flex items-center gap-1.5">
        <label className="text-[10px] text-muted">Unit:</label>
        <select value={analyticalUnit} onChange={e => setAnalyticalUnit(e.target.value as 'facility_month' | 'facility')}
          className="rounded border border-border px-2 py-0.5 text-[10px] bg-white">
          <option value="facility">Unique facility</option>
          <option value="facility_month">Facility-month</option>
        </select>
      </div>
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Assessment Findings"
        description="Analytical findings organised around the five key assessment questions"
      />

      <div className="mb-4 rounded-xl bg-pale-blue border border-blue-200 p-4">
        <p className="text-xs text-primary font-medium">
          Of the children Kano and Kaduna report as treated for SAM, how many were genuine SAM cases who received appropriate treatment?
        </p>
        <p className="text-[10px] text-muted mt-1">
          Results below are based on {completed.length} completed facility assessments. These are observed sample results from verified assessment data, not formal weighted estimates.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 mb-6">
        {QUESTIONS.map(q => (
          <button key={q.id} onClick={() => setActiveQ(q.id)} className={`tab-btn text-xs ${activeQ === q.id ? 'tab-btn-active' : ''}`}>
            Q{q.id}: {q.short}
          </button>
        ))}
      </div>

      <div className="mb-4">
        <h3 className="text-sm font-semibold text-ink">Question {activeQ}: {QUESTIONS[activeQ - 1].title}</h3>
      </div>

      {/* ================================================================== */}
      {/* QUESTION 1 — Enhanced Admissions Verification */}
      {/* ================================================================== */}
      {activeQ === 1 && (
        <div className="space-y-6">
          <ControlBar />

          {/* Methodology Box */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/30 p-4">
            <h4 className="text-xs font-semibold text-primary mb-2 flex items-center gap-1.5">
              <Settings2 size={13} />
              Reconciliation Methodology
            </h4>
            <div className="text-[10px] text-ink space-y-1.5 leading-relaxed">
              <p>
                This analysis compares the number of <strong>{indicatorLabel.toLowerCase()}</strong> recorded in facility registers against the figures
                reported through IMAM returns for the same facility-month. Each facility-month observation where both sources have data is classified as <em>comparable</em>.
              </p>
              <p>
                <strong>Agreement</strong> is measured symmetrically: <code className="bg-white px-1 py-0.5 rounded text-[9px] border border-border/50">100 × min(IMAM, Facility) ÷ max(IMAM, Facility)</code>.
                This yields 100% when both values match and decreases as they diverge, regardless of direction.
              </p>
              <p>
                <strong>Tolerance check</strong> uses an IMAM-relative band: a facility value is "within tolerance" if it falls within
                <strong> {tolPct}</strong> of the IMAM figure — i.e., <code className="bg-white px-1 py-0.5 rounded text-[9px] border border-border/50">IMAM × (1 − {(tolerance).toFixed(2)}) ≤ Facility ≤ IMAM × (1 + {(tolerance).toFixed(2)})</code>.
              </p>
              <p>
                Facility-months where both values are zero are classified as <em>both zero</em> (trivially equal).
                Months where data is missing from one or both sources are excluded as <em>not comparable</em>.
              </p>
            </div>
          </div>

          {/* Executive KPIs */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            <KpiCard title="Comparable Facilities" value={kpis.comparableFacilities} subtitle={`of ${completed.length} assessed`} icon={<ClipboardList size={18} />} />
            <KpiCard title="Matched Facility-Months" value={kpis.matchedFacilityMonths.toLocaleString()} icon={<BarChart3 size={18} />} />
            <KpiCard title="Register Verification Ratio" value={formatRatio(kpis.overallVerificationRatio)} subtitle={`${indicatorLabel}`} icon={<TrendingUp size={18} />} rail="primary" />
            <KpiCard
              title={`Facilities ${tolPct} of IMAM`}
              value={formatPct(kpis.pctFacilitiesWithinTolerance)}
              subtitle={`IMAM-relative tolerance`}
              icon={<CheckCircle size={18} />}
              rail={kpis.pctFacilitiesWithinTolerance != null && kpis.pctFacilitiesWithinTolerance >= 70 ? 'success' : 'warning'}
            />
            <KpiCard
              title="High Agreement (≥80%)"
              value={formatPct(kpis.pctFacilitiesHighAgreement)}
              subtitle="Symmetric agreement"
              icon={<Activity size={18} />}
              rail={kpis.pctFacilitiesHighAgreement != null && kpis.pctFacilitiesHighAgreement >= 70 ? 'success' : 'warning'}
            />
          </div>

          {/* Dynamic finding */}
          {kpis.comparableFacilities > 0 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 text-xs text-ink">
              {formatPct(kpis.pctFacilitiesWithinTolerance)} of comparable facilities recorded {indicatorLabel.toLowerCase()} within {tolPct} of IMAM figures.
              {kpis.signedDiscrepancy !== 0 && (
                <> The aggregate signed discrepancy across matched observations is <strong>{kpis.signedDiscrepancy > 0 ? '+' : ''}{kpis.signedDiscrepancy.toLocaleString()}</strong> (facility {kpis.signedDiscrepancy > 0 ? 'higher' : 'lower'} than IMAM).</>
              )}
            </div>
          )}

          {/* Chart 1: Monthly IMAM vs Facility */}
          <SectionCard
            title="Monthly Comparison of IMAM-Reported and Facility-Recorded Values"
            subtitle={`${indicatorLabel} · ${tolPct} tolerance · ${kpis.matchedFacilityMonths} matched facility-months`}
          >
            <div className="h-72">
              {monthlyChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthlyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload
                      return (
                        <MonthlyComparisonTooltip
                          month={d.rawMonth}
                          indicator={indicatorLabel}
                          imamValue={d.imam}
                          facilityValue={d.facility}
                          dhis2Value={d.dhis2}
                          signedDiscrepancy={d.discrepancy}
                          agreementPct={d.agreement}
                          verificationRatio={d.ratio}
                          contributingFacilities={d.facilities}
                          matchedRecords={d.matched}
                          excludedRecords={d.excluded}
                          lgaBreakdown={d.lgaBreakdown}
                        />
                      )
                    }} />
                    <Bar dataKey="imam" fill="#3678B9" name="IMAM Reported" radius={[2, 2, 0, 0]} barSize={8} />
                    <Bar dataKey="facility" fill="#65A5DF" name="Facility Register" radius={[2, 2, 0, 0]} barSize={8} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted flex items-center justify-center h-full">No comparable monthly data available</p>
              )}
            </div>
          </SectionCard>

          {/* Chart 2: Agreement Distribution */}
          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard
              title="Distribution of Facilities by Level of Agreement"
              subtitle={`${analyticalUnit === 'facility' ? 'Unique facility' : 'Facility-month'} · ${bandMode === 'simplified' ? '3-band' : '5-band'} classification`}
            >
              {(() => {
                const filteredDist = bandDist.filter(d => d.count > 0)
                const totalCount = bandDist.reduce((s, b) => s + b.count, 0)
                return (
                  <div className="h-64">
                    {filteredDist.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={filteredDist} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                          <XAxis type="number" tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="label" tick={{ fontSize: 9 }} width={140} />
                          <Tooltip content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const d = payload[0].payload as BandDistribution
                            return (
                              <AgreementCategoryTooltip
                                category={d.label}
                                tolerance={tolPct}
                                count={d.count}
                                total={totalCount}
                                pct={d.pct}
                              />
                            )
                          }} />
                          <Bar dataKey="count" name="Count" radius={[0, 4, 4, 0]}
                            label={({ x, y, width, height, value, index }: { x: number; y: number; width: number; height: number; value: number; index: number }) => {
                              const pct = totalCount > 0 ? ((value / totalCount) * 100).toFixed(0) : '0'
                              const textInside = width > 60
                              return (
                                <text
                                  x={textInside ? x + width - 6 : x + width + 4}
                                  y={y + height / 2}
                                  textAnchor={textInside ? 'end' : 'start'}
                                  dominantBaseline="central"
                                  fontSize={10}
                                  fontWeight={600}
                                  fill={textInside ? '#fff' : filteredDist[index]?.color ?? '#333'}
                                >
                                  {value} ({pct}%)
                                </text>
                              )
                            }}
                          >
                            {filteredDist.map((d, i) => (
                              <Cell key={i} fill={d.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-xs text-muted flex items-center justify-center h-full">No agreement data available</p>
                    )}
                  </div>
                )
              })()}
            </SectionCard>

            {/* Chart 9: Scatterplot — Facility vs IMAM */}
            <SectionCard
              title="Facility Register vs IMAM Values"
              subtitle={`Each point = one facility · diagonal = perfect match · bands = ${tolPct} IMAM-relative tolerance`}
            >
              <div className="h-64">
                {reconScatter.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ bottom: 10, left: 5, right: 15 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                      <XAxis type="number" dataKey="imam" name="IMAM" tick={{ fontSize: 10 }}
                        label={{ value: 'IMAM Reported', position: 'insideBottom', offset: -5, fontSize: 10 }}
                        domain={[0, scatterMax]} />
                      <YAxis type="number" dataKey="facility" name="Facility" tick={{ fontSize: 10 }}
                        label={{ value: 'Facility Register', angle: -90, position: 'insideLeft', fontSize: 10 }}
                        domain={[0, scatterMax]} />
                      <ZAxis range={[25, 25]} />
                      <Tooltip content={({ active, payload }) => {
                        if (!active || !payload?.length) return null
                        const d = payload[0].payload
                        return (
                          <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs">
                            <p className="font-semibold">{d.name}</p>
                            <p className="text-muted capitalize">{d.state} · {d.lga}</p>
                            <p>IMAM: <strong>{d.imam.toLocaleString()}</strong></p>
                            <p>Facility: <strong>{d.facility.toLocaleString()}</strong></p>
                            <p>Agreement: <strong>{formatPct(d.agreement)}</strong></p>
                            <p>Ratio: <strong>{formatRatio(d.ratio)}</strong></p>
                            <p>Months: <strong>{d.months}</strong></p>
                          </div>
                        )
                      }} />
                      {/* Equality line */}
                      <ReferenceLine segment={[{ x: 0, y: 0 }, { x: scatterMax, y: scatterMax }]}
                        stroke="#94A3B8" strokeDasharray="5 5" strokeWidth={1} />
                      {/* Upper tolerance */}
                      <ReferenceLine segment={[{ x: 0, y: 0 }, { x: scatterMax, y: scatterMax * (1 + tolerance) }]}
                        stroke="#D97706" strokeDasharray="3 3" strokeWidth={0.5} strokeOpacity={0.5} />
                      {/* Lower tolerance */}
                      <ReferenceLine segment={[{ x: 0, y: 0 }, { x: scatterMax, y: scatterMax * (1 - tolerance) }]}
                        stroke="#D97706" strokeDasharray="3 3" strokeWidth={0.5} strokeOpacity={0.5} />
                      <Scatter name="Kano" data={reconScatter.filter(d => d.state === 'kano')} fill="#3678B9" />
                      <Scatter name="Kaduna" data={reconScatter.filter(d => d.state === 'kaduna')} fill="#65A5DF" />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                    </ScatterChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-muted flex items-center justify-center h-full">No comparable data</p>
                )}
              </div>
            </SectionCard>
          </div>

          {/* Chart 10: LGA Agreement Bar Chart (before monthly) */}
          <SectionCard
            title="LGA-Level Agreement Distribution"
            subtitle={`100% stacked by agreement band · ${bandMode === 'simplified' ? '3-band' : '5-band'} · total shown at right`}
          >
            {(() => {
              const lgaChartData = sortedLgas
                .filter(l => l.comparableFacilities > 0)
                .map(l => {
                  const total = l.bySimplifiedBand.high + l.bySimplifiedBand.moderate + l.bySimplifiedBand.major + l.bySimplifiedBand.both_zero
                  return {
                    lga: l.lgaLabel,
                    state: l.state,
                    high: l.bySimplifiedBand.high,
                    moderate: l.bySimplifiedBand.moderate,
                    major: l.bySimplifiedBand.major,
                    both_zero: l.bySimplifiedBand.both_zero,
                    total,
                    agreement: formatPct(l.overallAgreementPct),
                  }
                })
              const stackLabelFn = (dataKey: string) => ({ x, y, width, height, index }: { x: number; y: number; width: number; height: number; index: number }) => {
                const d = lgaChartData[index]
                if (!d) return <text />
                const val = d[dataKey as keyof typeof d] as number
                if (width < 28 || !val) return <text />
                const pct = d.total > 0 ? ((val / d.total) * 100).toFixed(0) : '0'
                return <text x={x + width / 2} y={y + height / 2} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={600} fill="#fff">{val} ({pct}%)</text>
              }
              return (
                <div style={{ height: Math.max(280, lgaChartData.length * 24 + 60) }}>
                  {lgaChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={lgaChartData} layout="vertical" stackOffset="expand" margin={{ right: 50 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                        <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => `${(v * 100).toFixed(0)}%`} />
                        <YAxis type="category" dataKey="lga" tick={{ fontSize: 8 }} width={110} />
                        <Tooltip content={({ active, payload }) => {
                          if (!active || !payload?.length) return null
                          const d = payload[0].payload
                          return (
                            <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-72">
                              <p className="font-semibold">{d.lga} <span className="text-muted capitalize">({d.state})</span></p>
                              <p className="text-[10px] text-muted mb-1">{d.total} comparable facility-months · Agreement: {d.agreement}</p>
                              <div className="space-y-0.5">
                                <div className="flex justify-between gap-3">
                                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#059669]" />High</span>
                                  <span className="font-medium tabular-nums">{d.high} ({d.total > 0 ? ((d.high / d.total) * 100).toFixed(0) : 0}%)</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#D97706]" />Moderate</span>
                                  <span className="font-medium tabular-nums">{d.moderate} ({d.total > 0 ? ((d.moderate / d.total) * 100).toFixed(0) : 0}%)</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#DC2626]" />Major</span>
                                  <span className="font-medium tabular-nums">{d.major} ({d.total > 0 ? ((d.major / d.total) * 100).toFixed(0) : 0}%)</span>
                                </div>
                                {d.both_zero > 0 && (
                                  <div className="flex justify-between gap-3">
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#94A3B8]" />Both zero</span>
                                    <span className="font-medium tabular-nums">{d.both_zero}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        }} />
                        <Bar dataKey="high" stackId="a" fill="#059669" name="High agreement" label={stackLabelFn('high')} />
                        <Bar dataKey="moderate" stackId="a" fill="#D97706" name="Moderate" label={stackLabelFn('moderate')} />
                        <Bar dataKey="major" stackId="a" fill="#DC2626" name="Major discrepancy" label={stackLabelFn('major')} />
                        {lgaChartData.some(d => d.both_zero > 0) && (
                          <Bar dataKey="both_zero" stackId="a" fill="#94A3B8" name="Both zero" label={stackLabelFn('both_zero')} />
                        )}
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-xs text-muted flex items-center justify-center h-full">No LGA data available</p>
                  )}
                </div>
              )
            })()}
          </SectionCard>

          {/* Chart 3: Monthly Agreement Trend */}
          <SectionCard
            title="Monthly Distribution of Facility Reporting Agreement"
            subtitle={`100% stacked · ${bandMode === 'simplified' ? '3-band' : '5-band'} classification`}
          >
            <div className="h-72">
              {monthlyAgreementTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyAgreementTrend} stackOffset="expand">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v * 100).toFixed(0)}%`} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload
                      return (
                        <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-72">
                          <p className="font-semibold mb-1">{d.month}</p>
                          <p className="text-[10px] text-muted mb-1">{d.total} comparable records</p>
                          <div className="space-y-0.5">
                            <div className="flex justify-between gap-3">
                              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#059669]" />High</span>
                              <span className="font-medium tabular-nums">{d.high} ({d.highPct.toFixed(0)}%)</span>
                            </div>
                            <div className="flex justify-between gap-3">
                              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#D97706]" />Moderate</span>
                              <span className="font-medium tabular-nums">{d.moderate} ({d.moderatePct.toFixed(0)}%)</span>
                            </div>
                            <div className="flex justify-between gap-3">
                              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#DC2626]" />Major</span>
                              <span className="font-medium tabular-nums">{(d.substantial ?? 0) + (d.major ?? 0) + (d.very_large ?? 0) || d.major || 0} ({d.majorPct.toFixed(0)}%)</span>
                            </div>
                          </div>
                        </div>
                      )
                    }} />
                    <Bar dataKey="high" stackId="a" fill="#059669" name="High agreement"
                      label={({ x, y, width, height, value, index }: { x: number; y: number; width: number; height: number; value: number; index: number }) => {
                        if (height < 16 || !value) return <text />
                        const total = monthlyAgreementTrend[index]?.total ?? 0
                        const pct = total > 0 ? ((value / total) * 100).toFixed(0) : '0'
                        return <text x={x + width / 2} y={y + height / 2} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={600} fill="#fff">{value} ({pct}%)</text>
                      }}
                    />
                    <Bar dataKey="moderate" stackId="a" fill="#D97706" name="Moderate"
                      label={({ x, y, width, height, value, index }: { x: number; y: number; width: number; height: number; value: number; index: number }) => {
                        if (height < 16 || !value) return <text />
                        const total = monthlyAgreementTrend[index]?.total ?? 0
                        const pct = total > 0 ? ((value / total) * 100).toFixed(0) : '0'
                        return <text x={x + width / 2} y={y + height / 2} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={600} fill="#fff">{value} ({pct}%)</text>
                      }}
                    />
                    {bandMode === 'detailed' ? (
                      <>
                        <Bar dataKey="substantial" stackId="a" fill="#F97316" name="Substantial" />
                        <Bar dataKey="major" stackId="a" fill="#DC2626" name="Major" />
                        <Bar dataKey="very_large" stackId="a" fill="#991B1B" name="Very large" />
                      </>
                    ) : (
                      <Bar dataKey="major" stackId="a" fill="#DC2626" name="Major discrepancy"
                        label={({ x, y, width, height, value, index }: { x: number; y: number; width: number; height: number; value: number; index: number }) => {
                          if (height < 16 || !value) return <text />
                          const total = monthlyAgreementTrend[index]?.total ?? 0
                          const pct = total > 0 ? ((value / total) * 100).toFixed(0) : '0'
                          return <text x={x + width / 2} y={y + height / 2} textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={600} fill="#fff">{value} ({pct}%)</text>
                        }}
                      />
                    )}
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted flex items-center justify-center h-full">No trend data available</p>
              )}
            </div>
          </SectionCard>

          {/* Heatmap + LGA Table side by side */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Chart 8: Facility-Month Agreement Heatmap */}
            <SectionCard
              title="Facility-Month Agreement Heatmap"
              subtitle={`Each cell = one facility-month · ${indicatorLabel}`}
            >
              <AgreementHeatmap summaries={facSummaries} maxFacilities={50} />
            </SectionCard>

            {/* Chart 4: LGA-Level Agreement Table */}
            <SectionCard
              title="LGA Agreement Table"
              subtitle={`Sort by: `}
            >
              <div className="flex gap-1 mb-3">
                {([
                  ['pct_within', '% Within Tol'],
                  ['pct_outside', '% Outside Tol'],
                  ['facilities', 'Facilities'],
                  ['discrepancy', 'Abs Discrepancy'],
                  ['name', 'LGA Name'],
                ] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setLgaSortBy(k)}
                    className={`text-[10px] px-2 py-0.5 rounded-full border ${lgaSortBy === k ? 'bg-primary text-white border-primary' : 'border-border text-muted'}`}>
                    {l}
                  </button>
                ))}
              </div>
              <div className="overflow-x-auto max-h-[500px]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-2">LGA</th>
                      <th className="pb-2 pr-2">State</th>
                      <th className="pb-2 pr-2 text-right">Fac</th>
                      <th className="pb-2 pr-2 text-right">Mo</th>
                      <th className="pb-2 pr-2 text-right">IMAM</th>
                      <th className="pb-2 pr-2 text-right">Facility</th>
                      <th className="pb-2 pr-2 text-right">Agree</th>
                      <th className="pb-2 pr-2 text-right">Ratio</th>
                      <th className="pb-2 pr-2 text-right">{tolPct}</th>
                      <th className="pb-2 text-right">Disc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLgas.filter(l => l.comparableFacilities > 0).map(l => (
                      <tr key={l.lga} className="border-b border-border/50 hover:bg-pale-blue/40">
                        <td className="py-1.5 pr-2 font-medium text-[10px]">{l.lgaLabel}</td>
                        <td className="py-1.5 pr-2 capitalize text-muted text-[10px]">{l.state}</td>
                        <td className="py-1.5 pr-2 text-right text-[10px]">{l.comparableFacilities}</td>
                        <td className="py-1.5 pr-2 text-right text-[10px]">{l.comparableMonths}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums text-[10px]">{l.totalImam.toLocaleString()}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums text-[10px]">{l.totalFacility.toLocaleString()}</td>
                        <td className="py-1.5 pr-2 text-right text-[10px]">
                          <span className={l.overallAgreementPct != null && l.overallAgreementPct >= 80 ? 'text-success' : l.overallAgreementPct != null && l.overallAgreementPct >= 60 ? 'text-amber-600' : 'text-danger'}>
                            {formatPct(l.overallAgreementPct)}
                          </span>
                        </td>
                        <td className="py-1.5 pr-2 text-right tabular-nums text-[10px]">{formatRatio(l.overallVerificationRatio)}</td>
                        <td className="py-1.5 pr-2 text-right text-[10px]">
                          <span className={l.pctWithinTolerance != null && l.pctWithinTolerance >= 70 ? 'text-success' : 'text-amber-600'}>
                            {formatPct(l.pctWithinTolerance)}
                          </span>
                        </td>
                        <td className="py-1.5 text-right tabular-nums text-[10px]">
                          <span className={l.signedDiscrepancy > 0 ? 'text-amber-600' : l.signedDiscrepancy < 0 ? 'text-danger' : ''}>
                            {l.signedDiscrepancy > 0 ? '+' : ''}{l.signedDiscrepancy.toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* QUESTION 2 — Treatment Compliance (preserved) */}
      {/* ================================================================== */}
      {activeQ === 2 && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <KpiCard title="Records Reviewed" value={totalRevRecords.toLocaleString()} icon={<ClipboardList size={18} />} />
            <KpiCard title="Valid Records" value={totalValid.toLocaleString()} icon={<CheckCircle size={18} />} rail="success" />
            <KpiCard title="Validation Rate" value={totalRevRecords > 0 ? `${(totalValid / totalRevRecords * 100).toFixed(1)}%` : '—'} icon={<TrendingUp size={18} />} />
            <KpiCard title="Cure Rate" value={totalExits > 0 ? `${(totalCured / totalExits * 100).toFixed(1)}%` : '—'} rail="success" />
            <KpiCard title="Default Rate" value={totalExits > 0 ? `${(totalDef / totalExits * 100).toFixed(1)}%` : '—'} rail="warning" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Patient Record Classification" subtitle="Verification status of reviewed records">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recordClassification} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={100} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name="Records" radius={[0, 4, 4, 0]}
                      className="cursor-pointer"
                      onClick={(data) => {
                        const fieldMap: Record<string, keyof typeof completed[0]> = {
                          Valid: 'd_valid', Invalid: 'd_invalid', Unverifiable: 'd_unver',
                          Alternative: 'd_alt', Comorbidity: 'd_comorb',
                        }
                        const field = fieldMap[data.name]
                        if (field) {
                          recordDrilldown.pin(computeDrilldown(
                            data.name + ' Records', completed,
                            f => (f[field] as number) ?? 0, 'records',
                          ))
                        }
                      }}
                    >
                      {recordClassification.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {recordDrilldown.pinned && (
                <DrilldownPanel ref={recordDrilldown.panelRef} {...recordDrilldown.pinned} onClose={recordDrilldown.unpin} />
              )}
            </SectionCard>

            <SectionCard title="Treatment Outcomes" subtitle="Discharge classification of exits">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={outcomeBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name="Exits" radius={[4, 4, 0, 0]}
                      className="cursor-pointer"
                      onClick={(data) => {
                        const fieldMap: Record<string, (f: typeof completed[0]) => number> = {
                          Cured: f => f.c_tot_cured ?? 0, Defaulted: f => f.c_tot_def ?? 0,
                          Died: f => f.c_tot_died ?? 0,
                          'Other Exits': f => Math.max(0, (f.c_exits ?? 0) - (f.c_tot_cured ?? 0) - (f.c_tot_def ?? 0) - (f.c_tot_died ?? 0)),
                        }
                        const getVal = fieldMap[data.name]
                        if (getVal) outcomeDrilldown.pin(computeDrilldown(data.name, completed, getVal, 'exits'))
                      }}
                    >
                      {outcomeBreakdown.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {outcomeDrilldown.pinned && (
                <DrilldownPanel ref={outcomeDrilldown.panelRef} {...outcomeDrilldown.pinned} onClose={outcomeDrilldown.unpin} />
              )}
            </SectionCard>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* QUESTION 3 — RUTF Divergence + Stockouts */}
      {/* ================================================================== */}
      {activeQ === 3 && (
        <div className="space-y-6">
          {/* Stockout KPIs */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            <KpiCard title="Facilities with Stockout" value={kpis.facilitiesWithStockout}
              subtitle={`of ${kpis.evaluableFacilitiesStockout} evaluable (${formatPct(kpis.pctFacilitiesWithStockout)})`}
              icon={<Package size={18} />} rail="danger" />
            <KpiCard title="Stockout Facility-Months" value={kpis.totalStockoutFacilityMonths}
              subtitle={formatPct(kpis.pctFacilityMonthsStockout) + ' of evaluable'}
              icon={<AlertTriangle size={18} />} rail="warning" />
            <KpiCard title="Admissions During Stockout" value={kpis.admissionsDuringStockout.toLocaleString()}
              subtitle="In stockout-affected months" icon={<ClipboardList size={18} />} />
            <KpiCard title="Peak Stockout Month" value={kpis.peakStockoutMonth ? formatMonth(kpis.peakStockoutMonth) : '—'}
              subtitle={kpis.peakStockoutPct != null ? `${kpis.peakStockoutPct.toFixed(0)}% of evaluable` : ''}
              icon={<TrendingUp size={18} />} />
            <KpiCard title="Unknown Stockout" value={kpis.unknownStockoutFacilities}
              subtitle="Facilities with unknown status" />
          </div>

          {kpis.facilitiesWithStockout > 0 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 text-xs text-ink">
              {kpis.facilitiesWithStockout} unique facilities experienced at least one documented RUTF stockout.
              {kpis.admissionsDuringStockout > 0 && (
                <> {kpis.admissionsDuringStockout.toLocaleString()} admissions were recorded in stockout-affected facility-months.
                   This does not establish that every child admitted during a stockout month received no RUTF — stockouts may have affected only part of the month.</>
              )}
            </div>
          )}

          {/* Chart 5: Monthly Stockout Burden */}
          <SectionCard
            title="Monthly RUTF Stockout Burden across Assessed Facilities"
            subtitle="Percentage of evaluable facilities experiencing documented stockouts each month"
          >
            <div className="h-72">
              {stockoutChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={stockoutChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} unit="%" domain={[0, 'auto']} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload
                      return (
                        <StockoutMonthTooltip
                          month={d.rawMonth}
                          withStockout={d.withStockout}
                          evaluable={d.evaluable}
                          stockoutPct={d.stockoutPct}
                          unknownStatus={d.unknownStatus}
                          admissionsDuringStockout={d.admDuringStockout}
                          lgaBreakdown={d.lgaBreakdown}
                        />
                      )
                    }} />
                    <Area type="monotone" dataKey="stockoutPct" fill="#DC2626" fillOpacity={0.1} stroke="none" />
                    <Line type="monotone" dataKey="stockoutPct" stroke="#DC2626" strokeWidth={2} dot={{ r: 3 }} name="Stockout %" />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted flex items-center justify-center h-full">No stockout data available</p>
              )}
            </div>
          </SectionCard>

          {/* Chart 6: Admissions During Stockouts */}
          <SectionCard
            title="SAM Admissions Recorded during RUTF Stockout Periods"
            subtitle="Admissions in facility-months by stockout status"
          >
            <div className="h-72">
              {stockoutChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stockoutChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip showTotal />} />
                    <Bar dataKey="admDuringStockout" stackId="a" fill="#DC2626" name="During stockout" radius={[0, 0, 0, 0]} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted flex items-center justify-center h-full">No admissions data available</p>
              )}
            </div>
          </SectionCard>

          {/* Chart 7: Monthly RUTF Reconciliation */}
          <SectionCard
            title="Monthly RUTF Reconciliation: IMAM vs Facility Records"
            subtitle="RUTF received and dispensed/utilised as reported by IMAM compared to facility stock records"
          >
            <div className="h-72">
              {monthlyRutfData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthlyRutfData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="IMAM Received" fill="#3678B9" radius={[2, 2, 0, 0]} barSize={6} />
                    <Bar dataKey="Facility Received" fill="#65A5DF" radius={[2, 2, 0, 0]} barSize={6} />
                    <Bar dataKey="IMAM Dispensed" fill="#D97706" radius={[2, 2, 0, 0]} barSize={6} />
                    <Bar dataKey="Facility Dispensed" fill="#F59E0B" radius={[2, 2, 0, 0]} barSize={6} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted flex items-center justify-center h-full">No RUTF data available for the selected indicator</p>
              )}
            </div>
          </SectionCard>

          {/* RUTF commodity matching */}
          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Admissions vs RUTF Dispensed" subtitle="Each dot is a facility; pattern indicates commodity alignment">
              <div className="h-64">
                {rutfScatter.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                      <XAxis type="number" dataKey="admissions" name="Verified Admissions" tick={{ fontSize: 10 }} />
                      <YAxis type="number" dataKey="dispensed" name="RUTF Dispensed" tick={{ fontSize: 10 }} />
                      <ZAxis range={[30, 30]} />
                      <Tooltip content={<ChartTooltip />} />
                      <Scatter data={rutfScatter} fill="#D97706" />
                    </ScatterChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-muted flex items-center justify-center h-full">No RUTF dispensing data available</p>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Commodity Accountability" subtitle="RUTF stock match and unexplained balance">
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                    <p className="text-2xl font-bold text-green-700">{rutf.matched}</p>
                    <p className="text-[10px] text-green-600 mt-1">Physical count matches records</p>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                    <p className="text-2xl font-bold text-red-700">{rutf.mismatched}</p>
                    <p className="text-[10px] text-red-600 mt-1">Physical count does not match</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-lg border border-border/60 p-3">
                    <p className="text-lg font-bold text-ink">{rutf.positive}</p>
                    <p className="text-[10px] text-muted mt-1">Surplus (more physical)</p>
                  </div>
                  <div className="rounded-lg border border-border/60 p-3">
                    <p className="text-lg font-bold text-ink">{rutf.negative}</p>
                    <p className="text-[10px] text-muted mt-1">Deficit (less physical)</p>
                  </div>
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Matched-Period Stock Card Reconciliation */}
          <SectionCard
            title="Stock Card Matched-Period Reconciliation"
            subtitle="RUTF implied treatment courses (from stock cards) compared with register admissions for the same time period"
          >
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 mb-4">
              <div className="rounded-lg border border-border/60 p-2.5 text-center">
                <p className="text-lg font-bold text-ink">{matchedCardKpis.totalCards}</p>
                <p className="text-[10px] text-muted">Matched Cards</p>
              </div>
              <div className="rounded-lg border border-border/60 p-2.5 text-center">
                <p className="text-lg font-bold text-success">{matchedCardKpis.withinTolerance}</p>
                <p className="text-[10px] text-muted">Within ±{(DEFAULT_PARAMS.matchTolerance * 100).toFixed(0)}% Tolerance</p>
              </div>
              <div className="rounded-lg border border-border/60 p-2.5 text-center">
                <p className="text-lg font-bold text-ink">{matchedCardKpis.totalAdm.toLocaleString()}</p>
                <p className="text-[10px] text-muted">Register Admissions</p>
              </div>
              <div className="rounded-lg border border-border/60 p-2.5 text-center">
                <p className="text-lg font-bold text-ink">{matchedCardKpis.totalCourses.toFixed(0)}</p>
                <p className="text-[10px] text-muted">Implied RUTF Courses</p>
              </div>
            </div>

            {matchedCardKpis.evaluable > 0 && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-2.5 text-xs text-ink mb-4">
                {matchedCardKpis.pctWithin != null ? matchedCardKpis.pctWithin.toFixed(0) : '—'}% of evaluable stock cards show admissions–RUTF alignment
                within ±{(DEFAULT_PARAMS.matchTolerance * 100).toFixed(0)}% tolerance. Aggregate gap: <strong>{matchedCardKpis.gap > 0 ? '+' : ''}{matchedCardKpis.gap.toFixed(0)}</strong> (register admissions {matchedCardKpis.gap >= 0 ? '≥' : '<'} implied courses).
              </div>
            )}

            <div className="overflow-x-auto max-h-[400px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white z-10">
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-2">Facility</th>
                    <th className="pb-2 pr-2">State</th>
                    <th className="pb-2 pr-2 text-right">Card #</th>
                    <th className="pb-2 pr-2">Period</th>
                    <th className="pb-2 pr-2 text-right">Register Adm</th>
                    <th className="pb-2 pr-2 text-right">Implied Courses</th>
                    <th className="pb-2 pr-2 text-right">Gap</th>
                    <th className="pb-2 pr-2 text-right">Rel. Gap</th>
                    <th className="pb-2 pr-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {matchedCardData
                    .sort((a, b) => Math.abs(b.relativeGap ?? 0) - Math.abs(a.relativeGap ?? 0))
                    .slice(0, 50)
                    .map((m, i) => (
                      <tr key={`${m.facilityCode}-${m.cardNo}-${i}`} className="border-b border-border/30">
                        <td className="py-1.5 pr-2 font-medium max-w-[150px] truncate">{m.facilityName}</td>
                        <td className="py-1.5 pr-2 capitalize text-muted">{m.state}</td>
                        <td className="py-1.5 pr-2 text-right">{m.cardNo}</td>
                        <td className="py-1.5 pr-2 text-muted">{m.fromMonth?.slice(2)} → {m.toMonth?.slice(2)}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{m.registerAdmissions}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{m.cardImpliedCourses.toFixed(1)}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums font-medium">
                          <span className={Math.abs(m.gap) > 0 ? (m.withinTolerance ? '' : 'text-danger') : ''}>
                            {m.gap > 0 ? '+' : ''}{m.gap.toFixed(0)}
                          </span>
                        </td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">
                          {m.relativeGap != null ? `${(m.relativeGap * 100).toFixed(0)}%` : '—'}
                        </td>
                        <td className="py-1.5 pr-2">
                          <span className={`text-[10px] font-medium ${m.withinTolerance ? 'text-success' : 'text-danger'}`}>
                            {m.withinTolerance ? 'Within' : 'Outside'}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {matchedCardData.length > 50 && (
              <p className="text-[10px] text-muted mt-2">Showing 50 of {matchedCardData.length} matched cards, sorted by largest relative gap</p>
            )}
            <p className="text-[10px] text-muted mt-2">Implied courses derived from accountable RUTF sachets ÷ ({DEFAULT_PARAMS.sachetsPerCourse} sachets/course × {(1 + DEFAULT_PARAMS.wastageAllowance).toFixed(2)} wastage factor)</p>
          </SectionCard>
        </div>
      )}

      {/* ================================================================== */}
      {/* QUESTION 4 — Explanations (preserved) */}
      {/* ================================================================== */}
      {activeQ === 4 && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Health Worker Reported Challenges" subtitle="Challenges affecting SAM treatment delivery">
              <div className="h-64">
                {challengeData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={challengeData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 8 }} width={140} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="value" fill="#65A5DF" name="Facilities" radius={[0, 4, 4, 0]}
                        className="cursor-pointer"
                        onClick={(data) => {
                          challengeDrilldown.pin(computeDrilldown(
                            data.name.replace(/_/g, ' '),
                            completed.filter(f => f.h_mech.includes(data.name)),
                            () => 1, 'facilities',
                          ))
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-muted flex items-center justify-center h-full">No challenge data available</p>
                )}
              </div>
              {challengeDrilldown.pinned && (
                <DrilldownPanel ref={challengeDrilldown.panelRef} {...challengeDrilldown.pinned} onClose={challengeDrilldown.unpin} />
              )}
            </SectionCard>

            <SectionCard title="Facility Functionality" subtitle="Assessment-team classification of treatment site status">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={funcDist}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name="Facilities" radius={[4, 4, 0, 0]}
                      className="cursor-pointer"
                      onClick={(data) => {
                        const keyMap: Record<string, string> = {
                          'Fully functional': 'fully', 'Partially functional': 'partially', 'Non-functional': 'non',
                        }
                        const cls = keyMap[data.name]
                        if (cls) {
                          funcDrilldown.pin(computeDrilldown(
                            data.name, completed.filter(f => f.h_func_cls === cls),
                            () => 1, 'facilities',
                          ))
                        }
                      }}
                    >
                      {funcDist.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {funcDrilldown.pinned && (
                <DrilldownPanel ref={funcDrilldown.panelRef} {...funcDrilldown.pinned} onClose={funcDrilldown.unpin} />
              )}
            </SectionCard>
          </div>

          <SectionCard title="Contributing Factors Summary">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 py-2">
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{stockoutFacilities}</p>
                <p className="text-[10px] text-muted">Facilities with stockout months</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{completed.filter(f => f.h_dq === 'low').length}</p>
                <p className="text-[10px] text-muted">Low data quality facilities</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{completed.filter(f => f.h_func_cls === 'non').length}</p>
                <p className="text-[10px] text-muted">Non-functional sites</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{caregivers.filter(c => c.c_contact !== 'yes').length}</p>
                <p className="text-[10px] text-muted">Unreachable caregivers</p>
              </div>
            </div>
          </SectionCard>

          {/* Caregiver Verification Summary */}
          <SectionCard title="Caregiver Verification" subtitle="Contact outcomes and service confirmation from caregiver interviews">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5 py-2">
              <div className="rounded-lg border border-border/60 p-2.5 text-center">
                <p className="text-lg font-bold text-ink">{caregivers.length}</p>
                <p className="text-[10px] text-muted">Total Caregivers</p>
              </div>
              <div className="rounded-lg border border-green-200 bg-green-50 p-2.5 text-center">
                <p className="text-lg font-bold text-green-700">{caregivers.filter(c => c.c_contact === 'yes').length}</p>
                <p className="text-[10px] text-green-600">Contacted</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-center">
                <p className="text-lg font-bold text-amber-700">{caregivers.filter(c => c.c_contact === 'untraceable').length}</p>
                <p className="text-[10px] text-amber-600">Untraceable</p>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-center">
                <p className="text-lg font-bold text-blue-700">{caregivers.filter(c => c.c_attend === 'yes').length}</p>
                <p className="text-[10px] text-blue-600">Confirmed Attendance</p>
              </div>
              <div className="rounded-lg border border-purple-200 bg-purple-50 p-2.5 text-center">
                <p className="text-lg font-bold text-purple-700">
                  {caregivers.filter(c => c.c_contact === 'yes').length > 0
                    ? `${((caregivers.filter(c => c.c_attend === 'yes').length / caregivers.filter(c => c.c_contact === 'yes').length) * 100).toFixed(0)}%`
                    : '—'}
                </p>
                <p className="text-[10px] text-purple-600">Attendance Rate</p>
              </div>
            </div>
            {caregivers.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Contact Outcome</th>
                      <th className="pb-2 pr-3 text-right">Count</th>
                      <th className="pb-2 text-right">% of Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['yes', 'untraceable', 'unavailable', 'refused', 'other'] as const)
                      .map(outcome => ({
                        label: outcome === 'yes' ? 'Contacted' : outcome.charAt(0).toUpperCase() + outcome.slice(1),
                        count: caregivers.filter(c => c.c_contact === outcome).length,
                      }))
                      .filter(r => r.count > 0)
                      .map(r => (
                        <tr key={r.label} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-medium">{r.label}</td>
                          <td className="py-2 pr-3 text-right">{r.count}</td>
                          <td className="py-2 text-right">{((r.count / caregivers.length) * 100).toFixed(1)}%</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ================================================================== */}
      {/* QUESTION 5 — Expansion (preserved) */}
      {/* ================================================================== */}
      {activeQ === 5 && (
        <div className="space-y-6">
          <SectionCard title="LGA Opportunity Profiles" subtitle="Functionality, stockout rate and staffing by LGA">
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">LGA</th>
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3 text-right">Facilities</th>
                    <th className="pb-2 pr-3 text-right">Functional %</th>
                    <th className="pb-2 pr-3 text-right">Stockout %</th>
                    <th className="pb-2 text-right">Avg Trained Staff</th>
                  </tr>
                </thead>
                <tbody>
                  {expansionData.map(l => (
                    <tr key={l.lgaLabel} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{l.lgaLabel}</td>
                      <td className="py-2 pr-3 text-muted capitalize">{l.state}</td>
                      <td className="py-2 pr-3 text-right">{l.facilities}</td>
                      <td className="py-2 pr-3 text-right">
                        <span className={l.functionalPct >= 80 ? 'text-green-600' : l.functionalPct >= 50 ? 'text-amber-600' : 'text-red-600'}>
                          {l.functionalPct.toFixed(0)}%
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right">
                        <span className={l.stockoutPct > 50 ? 'text-red-600' : l.stockoutPct > 0 ? 'text-amber-600' : 'text-green-600'}>
                          {l.stockoutPct.toFixed(0)}%
                        </span>
                      </td>
                      <td className="py-2 text-right">{l.avgTrained > 0 ? l.avgTrained.toFixed(1) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Geographic Validation */}
          <SectionCard title="Geographic Validation" subtitle="GPS data coverage and LGA assignment completeness">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 py-2">
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{geoValidation.withGps}</p>
                <p className="text-[10px] text-muted">With GPS coordinates</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{geoValidation.total - geoValidation.withGps}</p>
                <p className="text-[10px] text-muted">Missing GPS</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">{geoValidation.withLga}</p>
                <p className="text-[10px] text-muted">With LGA assigned</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3 text-center">
                <p className="text-lg font-bold text-ink">
                  {geoValidation.total > 0 ? `${((geoValidation.withGps / geoValidation.total) * 100).toFixed(0)}%` : '—'}
                </p>
                <p className="text-[10px] text-muted">GPS coverage rate</p>
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3 text-right">Total Facilities</th>
                    <th className="pb-2 pr-3 text-right">With GPS</th>
                    <th className="pb-2 text-right">GPS Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  {[...geoValidation.byState.entries()].map(([state, data]) => (
                    <tr key={state} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium capitalize">{state}</td>
                      <td className="py-2 pr-3 text-right">{data.total}</td>
                      <td className="py-2 pr-3 text-right">{data.withGps}</td>
                      <td className="py-2 text-right">
                        <span className={data.total > 0 && (data.withGps / data.total) >= 0.9 ? 'text-success' : 'text-amber-600'}>
                          {data.total > 0 ? `${((data.withGps / data.total) * 100).toFixed(0)}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Weighted Verification Factor */}
          <SectionCard title="Verification Factor Summary" subtitle="Composite verification metrics across data sources">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 py-2">
              <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-center">
                <p className="text-2xl font-bold text-green-700">
                  {totalVer > 0 && totalImam > 0 ? (totalVer / totalImam * 100).toFixed(1) : '—'}%
                </p>
                <p className="text-[10px] text-green-600 mt-1">Register vs IMAM Ratio</p>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-center">
                <p className="text-2xl font-bold text-blue-700">
                  {totalRevRecords > 0 ? (totalValid / totalRevRecords * 100).toFixed(1) : '—'}%
                </p>
                <p className="text-[10px] text-blue-600 mt-1">Record Validation Rate</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-center">
                <p className="text-2xl font-bold text-amber-700">
                  {matchedCardKpis.pctWithin != null ? matchedCardKpis.pctWithin.toFixed(0) : '—'}%
                </p>
                <p className="text-[10px] text-amber-600 mt-1">Stock Card Match Rate</p>
              </div>
              <div className="rounded-lg border border-purple-200 bg-purple-50 p-3 text-center">
                <p className="text-2xl font-bold text-purple-700">
                  {kpis.pctFacilitiesWithinTolerance != null ? formatPct(kpis.pctFacilitiesWithinTolerance) : '—'}
                </p>
                <p className="text-[10px] text-purple-600 mt-1">IMAM Agreement {tolPct}</p>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/40 p-3 text-xs text-ink">
              These verification factors represent observed sample results from {completed.length} assessed facilities.
              A formal weighted verification factor combining these dimensions with appropriate confidence intervals
              requires approved methodology from the assessment team. The metrics above provide the component inputs.
            </div>
          </SectionCard>

          <div className="rounded-xl bg-pale-blue border border-blue-200 p-4">
            <p className="text-xs text-muted">
              Formal expansion opportunity classification requires approved thresholds for functionality, commodity readiness,
              and staffing levels. The profiles above provide the data inputs; classification will be applied once thresholds
              are confirmed with the assessment team.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
