import { useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend, ScatterChart, Scatter, ZAxis,
  ReferenceLine,
} from 'recharts'
import { PageHeader, KpiCard, SectionCard } from '@/components/ui'
import { ChartTooltip } from '@/components/charts'
import { useStore } from '@/store'
import { completedFacilities, rutfDiscrepancySummary } from '@/analytics/indicators'
import {
  stockCardHeadlineIndicators, coverageByMonth, analyzeFacilityCoverage,
  analyzeStockCard, matchCardToAdmissions, type CardAnalysis, type FacilityCoverage,
} from '@/analytics/stockCardAnalytics'
import {
  buildFacilityMonthRecords, buildFacilitySummaries, buildMonthlyAggregates,
  computeReconciliationKPIs, computeBandDistribution, buildStockoutMonthlyAggregates,
  formatMonth, formatPct, formatRatio,
  SIMPLIFIED_BAND_COLORS, SIMPLIFIED_BAND_LABELS,
  type SimplifiedBand,
} from '@/analytics/facilityReconciliationAnalytics'
import { getLgaLabel } from '@/config/geo'
import { REFERENCE_MONTHS, DEFAULT_PARAMS } from '@/config/fieldMappings'
import type { FacilityRecord } from '@/types'
import { X } from 'lucide-react'

type TabKey = 'overview' | 'stockCards' | 'stockouts' | 'plausibility' | 'imamComparison'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Commodity Overview' },
  { key: 'stockCards', label: 'Stock-card Analysis' },
  { key: 'stockouts', label: 'Stockout Trends' },
  { key: 'plausibility', label: 'Treatment Plausibility' },
  { key: 'imamComparison', label: 'IMAM vs Facility' },
]

type RutfIndicatorKey = 'rutf_received' | 'rutf_dispensed'
const RUTF_INDICATOR_OPTIONS: { key: RutfIndicatorKey; label: string }[] = [
  { key: 'rutf_received', label: 'RUTF Received' },
  { key: 'rutf_dispensed', label: 'RUTF Dispensed/Utilised' },
]

const RECON_COLORS: Record<string, string> = {
  reconciled: '#059669',
  arithmetic_discrepancy: '#DC2626',
  incomplete_record: '#D97706',
  period_unclear: '#94A3B8',
  not_evaluated: '#94A3B8',
  potential_duplicate: '#6366F1',
}

function WaterfallChart({ card }: { card: CardAnalysis }) {
  const steps = [
    { name: 'Opening', value: card.opening ?? 0, fill: '#3678B9' },
    { name: '+ Received', value: card.received ?? 0, fill: '#059669' },
    { name: '+ Transfers In', value: card.transfersIn ?? 0, fill: '#10B981' },
    { name: '− Dispensed', value: -(card.dispensed ?? 0), fill: '#D97706' },
    { name: '− Transfers Out', value: -(card.transfersOut ?? 0), fill: '#F59E0B' },
    { name: '− Losses', value: -(card.losses ?? 0), fill: '#DC2626' },
    { name: '+ Adjustments', value: card.adjustments ?? 0, fill: '#6366F1' },
    { name: 'Expected Close', value: card.expectedClose ?? 0, fill: '#3678B9' },
  ]

  let running = 0
  const data = steps.map((s, i) => {
    if (i === 0 || i === steps.length - 1) {
      const item = { name: s.name, base: 0, value: Math.abs(s.value), fill: s.fill }
      running = s.value
      return item
    }
    const base = s.value >= 0 ? running : running + s.value
    const item = { name: s.name, base: Math.max(0, base), value: Math.abs(s.value), fill: s.fill }
    running += s.value
    return item
  })

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
          <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-30} textAnchor="end" height={50} />
          <YAxis tick={{ fontSize: 10 }} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="base" stackId="a" fill="transparent" />
          <Bar dataKey="value" stackId="a" radius={[2, 2, 0, 0]}>
            {data.map((d, i) => <Cell key={i} fill={d.fill} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function RutfStock() {
  const { facilities } = useStore()
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [cardSearch, setCardSearch] = useState('')
  const [cardPage, setCardPage] = useState(0)
  const [selectedCard, setSelectedCard] = useState<{ card: CardAnalysis; facility: FacilityRecord } | null>(null)
  const [timelineFacility, setTimelineFacility] = useState<string | null>(null)
  const [rutfIndicator, setRutfIndicator] = useState<RutfIndicatorKey>('rutf_received')
  const [rutfSortCol, setRutfSortCol] = useState<'agreement' | 'ratio' | 'discrepancy' | 'months'>('agreement')
  const [rutfSortAsc, setRutfSortAsc] = useState(false)
  const cardPageSize = 25

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const discrepancy = useMemo(() => rutfDiscrepancySummary(facilities), [facilities])
  const scHeadline = useMemo(() => stockCardHeadlineIndicators(facilities), [facilities])
  const coverageTimeline = useMemo(() => coverageByMonth(facilities), [facilities])
  const tol = DEFAULT_PARAMS.matchTolerance
  const tolPct = `${(tol * 100).toFixed(0)}%`

  const stockOutMonths = completed.reduce((s, f) => s + (f.c_stock_months ?? 0), 0)
  const totalMonthsReviewed = completed.reduce((s, f) => s + (f.c_months_avail ?? 0), 0)
  const stockOutRate = totalMonthsReviewed > 0 ? stockOutMonths / totalMonthsReviewed : 0

  const matchData = [
    { name: 'Matched', value: discrepancy.matched, color: '#059669' },
    { name: 'Mismatched', value: discrepancy.mismatched, color: '#DC2626' },
    { name: 'Unknown', value: completed.filter(f => f.e_match == null).length, color: '#94A3B8' },
  ].filter(d => d.value > 0)

  const coverages = useMemo(() =>
    completed.map(f => analyzeFacilityCoverage(f)).sort((a, b) => b.coveragePct - a.coveragePct)
  , [completed])

  const allCards = useMemo(() =>
    completed.flatMap(f => f.stockCards.map(c => analyzeStockCard(c, f)))
  , [completed])

  const filteredCards = useMemo(() => {
    if (!cardSearch) return allCards
    const q = cardSearch.toLowerCase()
    return allCards.filter(c =>
      c.facilityName.toLowerCase().includes(q) ||
      c.facilityCode.toLowerCase().includes(q) ||
      c.lga.toLowerCase().includes(q) ||
      c.team.toLowerCase().includes(q)
    )
  }, [allCards, cardSearch])

  const cardPageCount = Math.ceil(filteredCards.length / cardPageSize)
  const cardPageData = filteredCards.slice(cardPage * cardPageSize, (cardPage + 1) * cardPageSize)

  const reconStatusData = useMemo(() => {
    const counts: Record<string, number> = { reconciled: 0, arithmetic_discrepancy: 0, incomplete_record: 0, period_unclear: 0 }
    for (const c of allCards) counts[c.reconStatus] = (counts[c.reconStatus] ?? 0) + 1
    return [
      { name: 'Reconciled', value: counts.reconciled, color: '#059669' },
      { name: 'Discrepancy', value: counts.arithmetic_discrepancy, color: '#DC2626' },
      { name: 'Incomplete', value: counts.incomplete_record, color: '#D97706' },
      { name: 'Period Unclear', value: counts.period_unclear, color: '#94A3B8' },
    ].filter(d => d.value > 0)
  }, [allCards])

  const reconDiffDistribution = useMemo(() => {
    const bins = [
      { name: '< -500', count: 0 },
      { name: '-500 to -1', count: 0 },
      { name: 'Balanced', count: 0 },
      { name: '1 to 500', count: 0 },
      { name: '> 500', count: 0 },
    ]
    for (const c of allCards) {
      if (c.reconDiff == null) continue
      if (c.reconDiff < -500) bins[0].count++
      else if (c.reconDiff < -1) bins[1].count++
      else if (c.reconDiff <= 1) bins[2].count++
      else if (c.reconDiff <= 500) bins[3].count++
      else bins[4].count++
    }
    return bins
  }, [allCards])

  const topReconDiscrepancies = useMemo(() =>
    allCards
      .filter(c => c.reconDiff != null && c.reconDiff !== 0)
      .sort((a, b) => Math.abs(b.reconDiff ?? 0) - Math.abs(a.reconDiff ?? 0))
      .slice(0, 15)
  , [allCards])

  const stockoutByMonth = useMemo(() =>
    REFERENCE_MONTHS.map(m => {
      let withStockout = 0, total = 0
      for (const f of completed) {
        const mr = f.monthlyData.find(mm => mm.m_label === m)
        if (mr && mr.m_avail !== 'no') {
          total++
          if (mr.m_stock === 'yes') withStockout++
        }
      }
      return { month: m.substring(2), pct: total > 0 ? Math.round(withStockout / total * 100) : 0, count: withStockout }
    })
  , [completed])

  const plausibilityScatter = useMemo(() =>
    completed
      .filter(f => f.c_tot_ver != null && f.e_courses != null && f.e_courses > 0)
      .map(f => {
        const cov = analyzeFacilityCoverage(f)
        return {
          name: f.pre_fname,
          admissions: f.c_tot_ver ?? 0,
          impliedCourses: f.e_courses ?? 0,
          state: f.a_state,
          lga: getLgaLabel(f.a_lga),
          gap: (f.c_tot_ver ?? 0) - (f.e_courses ?? 0),
          relGap: cov.gapRelative != null ? `${(cov.gapRelative * 100).toFixed(0)}%` : '—',
          coveragePct: cov.coveragePct,
          matchedMonths: cov.coveredMonthSet.size,
        }
      })
  , [completed])

  const scatterMax = useMemo(() => {
    let max = 0
    for (const p of plausibilityScatter) {
      max = Math.max(max, p.admissions, p.impliedCourses)
    }
    return Math.ceil(max * 1.1)
  }, [plausibilityScatter])

  const timelineFac = timelineFacility ? completed.find(f => f.a_fac === timelineFacility) : null
  const timelineCards = useMemo(
    () => timelineFac ? timelineFac.stockCards.map(c => analyzeStockCard(c, timelineFac)) : [],
    [timelineFac],
  )

  // IMAM vs Facility comparison data for RUTF indicators
  const rutfRecords = useMemo(
    () => buildFacilityMonthRecords(facilities, rutfIndicator, tol),
    [facilities, rutfIndicator, tol],
  )
  const rutfSummaries = useMemo(
    () => buildFacilitySummaries(facilities, rutfIndicator, tol),
    [facilities, rutfIndicator, tol],
  )
  const rutfMonthly = useMemo(
    () => buildMonthlyAggregates(rutfRecords, tol),
    [rutfRecords, tol],
  )
  const rutfStockoutMonthly = useMemo(
    () => buildStockoutMonthlyAggregates(rutfRecords),
    [rutfRecords],
  )
  const rutfKpis = useMemo(
    () => computeReconciliationKPIs(rutfSummaries, rutfStockoutMonthly, tol),
    [rutfSummaries, rutfStockoutMonthly, tol],
  )
  const rutfBandDist = useMemo(
    () => computeBandDistribution(rutfRecords, 'simplified'),
    [rutfRecords],
  )
  const rutfIndicatorLabel = RUTF_INDICATOR_OPTIONS.find(o => o.key === rutfIndicator)?.label ?? rutfIndicator

  const sortedRutfSummaries = useMemo(() => {
    const assessed = rutfSummaries.filter(s => s.assessmentStatus === 'completed' && s.comparableMonths > 0)
    return [...assessed].sort((a, b) => {
      let va: number, vb: number
      switch (rutfSortCol) {
        case 'agreement': va = a.overallAgreementPct ?? -1; vb = b.overallAgreementPct ?? -1; break
        case 'ratio': va = a.overallVerificationRatio ?? -1; vb = b.overallVerificationRatio ?? -1; break
        case 'discrepancy': va = Math.abs(a.overallSignedDiscrepancy); vb = Math.abs(b.overallSignedDiscrepancy); break
        case 'months': va = a.comparableMonths; vb = b.comparableMonths; break
        default: va = 0; vb = 0
      }
      return rutfSortAsc ? va - vb : vb - va
    })
  }, [rutfSummaries, rutfSortCol, rutfSortAsc])

  return (
    <div>
      <PageHeader title="RUTF & Stock Cards" description="Stock card reconciliation, commodity accountability, stockout monitoring, and treatment plausibility" />

      <div className="mb-6 flex gap-1 rounded-lg border border-border/60 p-1 bg-white/50 w-fit">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${activeTab === t.key ? 'bg-primary text-white' : 'text-muted hover:bg-pale'}`}
          >{t.label}</button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            <KpiCard title="Cards Sighted" value={scHeadline.withCardsSighted} subtitle={`of ${scHeadline.assessed} assessed`} />
            <KpiCard title="Total Cards" value={scHeadline.totalCards} subtitle={`${scHeadline.evaluableCards} evaluable`} />
            <KpiCard title="Physical Match" value={discrepancy.matched} subtitle={`${discrepancy.mismatched} mismatched, ${completed.filter(f => f.e_match == null).length} unknown`} color={discrepancy.mismatched > 0 ? 'warning' : 'success'} />
            <KpiCard title="Card Recon Discrepancies" value={scHeadline.cardsWithDiscrep} subtitle={`in ${scHeadline.facilitiesWithDiscrep} facilities`} color={scHeadline.cardsWithDiscrep > 0 ? 'warning' : 'default'} />
            <KpiCard title="Stockout Rate" value={`${(stockOutRate * 100).toFixed(1)}%`} subtitle="Facility-months" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Physical Count vs Stock Card Balance" subtitle="Current physical stock count compared with current stock card closing balance">
              <div className="h-64 flex items-center justify-center">
                {matchData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={matchData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                        {matchData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted">No stock verification data available</p>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Stock Card Reconciliation Difference" subtitle="Per-card: expected closing − recorded closing (sachets)">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reconDiffDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" fill="#D97706" name="Cards" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Largest Card Reconciliation Discrepancies" subtitle="Individual stock cards with largest expected − recorded closing difference">
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Card #</th>
                      <th className="pb-2 pr-3 text-right">Expected Close</th>
                      <th className="pb-2 pr-3 text-right">Recorded Close</th>
                      <th className="pb-2 pr-3 text-right">Difference</th>
                      <th className="pb-2">Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topReconDiscrepancies.map((c, i) => (
                      <tr key={`${c.submissionId}-${c.cardNo}`} className="border-b border-border/50 cursor-pointer hover:bg-pale-blue/40"
                        onClick={() => {
                          const fac = completed.find(f => f._uuid === c.submissionId)
                          if (fac) setSelectedCard({ card: c, facility: fac })
                        }}>
                        <td className="py-2 pr-3 font-medium">{c.facilityName}</td>
                        <td className="py-2 pr-3 text-muted">{getLgaLabel(c.lga)}</td>
                        <td className="py-2 pr-3 text-right">{c.cardNo}</td>
                        <td className="py-2 pr-3 text-right">{c.expectedClose?.toLocaleString() ?? '—'}</td>
                        <td className="py-2 pr-3 text-right">{c.recordedClose?.toLocaleString() ?? '—'}</td>
                        <td className="py-2 pr-3 text-right font-medium">
                          <span className={(c.reconDiff ?? 0) !== 0 ? 'text-danger' : ''}>
                            {c.reconDiff?.toLocaleString() ?? '—'}
                          </span>
                        </td>
                        <td className="py-2 text-muted">{c.team}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {activeTab === 'stockCards' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard title="Complete Coverage" value={scHeadline.completeCoverage} subtitle="24-month span covered" color="success" />
            <KpiCard title="Partial Coverage" value={scHeadline.partialCoverage} subtitle="Gaps in reference period" color="warning" />
            <KpiCard title="Adm–RUTF Gap" value={scHeadline.outsideTolerance} subtitle={`Outside ${tolPct} tolerance`} color={scHeadline.outsideTolerance > 0 ? 'danger' : 'default'} />
            <KpiCard title="Total Accountable" value={scHeadline.totalAccountable.toLocaleString()} subtitle="Sachets across all cards" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Card Reconciliation Status" subtitle="Per-card arithmetic check">
              <div className="h-64 flex items-center justify-center">
                {reconStatusData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={reconStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                        {reconStatusData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted">No stock cards available</p>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Stock Card Coverage Timeline" subtitle="Facilities with card data per month across the reference period">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={coverageTimeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="facilities" fill="#3678B9" name="Facilities" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          {/* Facility-level stock card timeline */}
          <div className="mt-6">
            <SectionCard title="Individual Stock-card Timeline" subtitle="Select a facility to view its stock card coverage periods">
              <div className="mb-3">
                <select
                  value={timelineFacility ?? ''}
                  onChange={e => setTimelineFacility(e.target.value || null)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white w-72"
                >
                  <option value="">Select a facility...</option>
                  {coverages.filter(c => c.cardsSubmitted > 0).map(c => (
                    <option key={c.facilityCode} value={c.facilityCode}>
                      {c.facilityName} ({c.cardsSubmitted} cards, {c.coveragePct}% coverage)
                    </option>
                  ))}
                </select>
              </div>
              {timelineFac && timelineCards.length > 0 && (
                <div className="overflow-x-auto">
                  <div className="min-w-[600px]">
                    <div className="flex items-center gap-2 text-[10px] text-muted mb-2">
                      <span className="w-20 font-medium">Card</span>
                      <div className="flex-1 flex justify-between">
                        {REFERENCE_MONTHS.filter((_, i) => i % 3 === 0).map(m => (
                          <span key={m}>{m.slice(2)}</span>
                        ))}
                      </div>
                    </div>
                    {timelineCards.map(card => {
                      const refStart = REFERENCE_MONTHS[0]
                      const refEnd = REFERENCE_MONTHS[REFERENCE_MONTHS.length - 1]
                      const from = card.fromMonth ?? refStart
                      const to = card.toMonth ?? refStart
                      const startIdx = REFERENCE_MONTHS.indexOf(from < refStart ? refStart : from)
                      const endIdx = REFERENCE_MONTHS.indexOf(to > refEnd ? refEnd : to)
                      const leftPct = startIdx >= 0 ? (startIdx / REFERENCE_MONTHS.length) * 100 : 0
                      const widthPct = startIdx >= 0 && endIdx >= 0 ? ((endIdx - startIdx + 1) / REFERENCE_MONTHS.length) * 100 : 0
                      return (
                        <div key={card.cardNo} className="flex items-center gap-2 mb-1 cursor-pointer hover:bg-pale-blue/40 rounded px-1 py-0.5"
                          onClick={() => timelineFac && setSelectedCard({ card, facility: timelineFac })}
                          title={`Card ${card.cardNo}: ${card.fromMonth ?? '?'} → ${card.toMonth ?? '?'}\nRecon: ${card.reconStatus}\nAccountable: ${card.accountableRutf?.toLocaleString() ?? '—'}`}
                        >
                          <span className="w-20 text-[10px] font-medium">Card {card.cardNo}</span>
                          <div className="flex-1 relative h-5 bg-slate-100 rounded">
                            {widthPct > 0 && (
                              <div
                                className="absolute top-0 h-full rounded"
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${widthPct}%`,
                                  backgroundColor: RECON_COLORS[card.reconStatus] ?? '#94A3B8',
                                  opacity: 0.8,
                                }}
                              />
                            )}
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-medium text-ink">
                              {card.fromMonth?.slice(2)} → {card.toMonth?.slice(2)}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                    <div className="mt-2 flex gap-3 text-[10px]">
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#059669] inline-block" /> Reconciled</span>
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#DC2626] inline-block" /> Discrepancy</span>
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#D97706] inline-block" /> Incomplete</span>
                      <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-[#94A3B8] inline-block" /> Period Unclear</span>
                    </div>
                  </div>
                </div>
              )}
              {timelineFac && timelineCards.length === 0 && (
                <p className="text-xs text-muted">No stock cards available for this facility</p>
              )}
            </SectionCard>
          </div>

          {/* Individual stock card analytical table */}
          <div className="mt-6">
            <SectionCard title="Individual Stock Card Records" subtitle={`${filteredCards.length} stock cards across all facilities`}>
              <div className="mb-3">
                <input
                  type="text"
                  placeholder="Search by facility, LGA, team..."
                  value={cardSearch}
                  onChange={e => { setCardSearch(e.target.value); setCardPage(0) }}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white w-72"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs whitespace-nowrap">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-2">State</th>
                      <th className="pb-2 pr-2">LGA</th>
                      <th className="pb-2 pr-2">Facility</th>
                      <th className="pb-2 pr-2">Team</th>
                      <th className="pb-2 pr-2 text-right">Card #</th>
                      <th className="pb-2 pr-2">From</th>
                      <th className="pb-2 pr-2">To</th>
                      <th className="pb-2 pr-2 text-right">Months</th>
                      <th className="pb-2 pr-2 text-right">Open</th>
                      <th className="pb-2 pr-2 text-right">Recd</th>
                      <th className="pb-2 pr-2 text-right">Disp</th>
                      <th className="pb-2 pr-2 text-right">Rec Close</th>
                      <th className="pb-2 pr-2 text-right">Exp Close</th>
                      <th className="pb-2 pr-2 text-right">Diff</th>
                      <th className="pb-2 pr-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cardPageData.map(c => (
                      <tr key={`${c.submissionId}-${c.cardNo}`}
                        className="border-b border-border/30 cursor-pointer hover:bg-pale-blue/40"
                        onClick={() => {
                          const fac = completed.find(f => f._uuid === c.submissionId)
                          if (fac) setSelectedCard({ card: c, facility: fac })
                        }}>
                        <td className="py-1.5 pr-2 capitalize">{c.state}</td>
                        <td className="py-1.5 pr-2">{getLgaLabel(c.lga)}</td>
                        <td className="py-1.5 pr-2 font-medium max-w-[140px] truncate">{c.facilityName}</td>
                        <td className="py-1.5 pr-2 text-muted">{c.team}</td>
                        <td className="py-1.5 pr-2 text-right">{c.cardNo}</td>
                        <td className="py-1.5 pr-2">{c.fromMonth ?? '—'}</td>
                        <td className="py-1.5 pr-2">{c.toMonth ?? '—'}</td>
                        <td className="py-1.5 pr-2 text-right">{c.coveredMonths}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{c.opening?.toLocaleString() ?? '—'}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{c.received?.toLocaleString() ?? '—'}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{c.dispensed?.toLocaleString() ?? '—'}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{c.recordedClose?.toLocaleString() ?? '—'}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums">{c.expectedClose?.toLocaleString() ?? '—'}</td>
                        <td className="py-1.5 pr-2 text-right tabular-nums font-medium">
                          <span className={c.reconDiff != null && c.reconDiff !== 0 ? 'text-danger' : ''}>
                            {c.reconDiff?.toLocaleString() ?? '—'}
                          </span>
                        </td>
                        <td className="py-1.5 pr-2">
                          <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                            style={{ backgroundColor: (RECON_COLORS[c.reconStatus] ?? '#94A3B8') + '20', color: RECON_COLORS[c.reconStatus] ?? '#94A3B8' }}>
                            {c.reconStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {cardPageCount > 1 && (
                <div className="flex items-center justify-between mt-3 text-xs text-muted">
                  <button onClick={() => setCardPage(p => Math.max(0, p - 1))} disabled={cardPage === 0} className="px-2 py-1 rounded border disabled:opacity-40">Prev</button>
                  <span>Page {cardPage + 1} of {cardPageCount} ({filteredCards.length} cards)</span>
                  <button onClick={() => setCardPage(p => Math.min(cardPageCount - 1, p + 1))} disabled={cardPage >= cardPageCount - 1} className="px-2 py-1 rounded border disabled:opacity-40">Next</button>
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}

      {activeTab === 'stockouts' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard title="Stockout Rate" value={`${(stockOutRate * 100).toFixed(1)}%`} subtitle="Facility-months with stockout" />
            <KpiCard title="Stockout Months" value={stockOutMonths} subtitle={`of ${totalMonthsReviewed} reviewed`} />
            <KpiCard title="Ever Stocked Out" value={completed.filter(f => (f.c_stock_months ?? 0) > 0).length} subtitle="Facilities" color={completed.filter(f => (f.c_stock_months ?? 0) > 0).length > 0 ? 'warning' : 'default'} />
            <KpiCard title="Admissions During Stockout" value={completed.reduce((s, f) => s + (f.c_stock_adm ?? 0), 0)} subtitle="Across all facilities" />
          </div>

          <div className="mt-6">
            <SectionCard title="Stockout Prevalence by Month" subtitle="% of reporting facilities with RUTF stockout each month">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stockoutByMonth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} unit="%" />
                    <Tooltip content={<ChartTooltip />} />
                    <Line type="monotone" dataKey="pct" stroke="#DC2626" strokeWidth={2} dot={{ r: 3 }} name="Stockout %" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Facilities with Most Stockout Months">
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Stockout Months</th>
                      <th className="pb-2 pr-3 text-right">Months Reviewed</th>
                      <th className="pb-2 pr-3 text-right">Adm During Stockout</th>
                      <th className="pb-2">Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completed
                      .filter(f => (f.c_stock_months ?? 0) > 0)
                      .sort((a, b) => (b.c_stock_months ?? 0) - (a.c_stock_months ?? 0))
                      .slice(0, 20)
                      .map(f => (
                        <tr key={f._uuid} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                          <td className="py-2 pr-3 text-muted">{getLgaLabel(f.a_lga)}</td>
                          <td className="py-2 pr-3 text-right font-medium text-danger">{f.c_stock_months}</td>
                          <td className="py-2 pr-3 text-right">{f.c_months_avail}</td>
                          <td className="py-2 pr-3 text-right">{f.c_stock_adm ?? '—'}</td>
                          <td className="py-2 text-muted">{f.a_team}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {activeTab === 'plausibility' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard title="Implied Courses" value={Math.round(scHeadline.totalImpliedCourses).toLocaleString()} subtitle="From accountable RUTF" />
            <KpiCard title="Verified Admissions" value={completed.reduce((s, f) => s + (f.c_tot_ver ?? 0), 0).toLocaleString()} subtitle="Register-verified" />
            <KpiCard title="Within Tolerance" value={coverages.filter(c => c.withinTolerance === true).length} subtitle={`of ${coverages.filter(c => c.withinTolerance != null).length} evaluable`} color="success" />
            <KpiCard title="Outside Tolerance" value={scHeadline.outsideTolerance} subtitle={`Gap > ${tolPct}`} color={scHeadline.outsideTolerance > 0 ? 'danger' : 'default'} />
          </div>

          <div className="mt-6">
            <SectionCard title="Admissions vs Implied Treatment Courses" subtitle={`Commodity plausibility check — diagonal = perfect alignment, shaded band = ±${tolPct} tolerance`}>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ bottom: 20, left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" dataKey="admissions" name="Verified Admissions" tick={{ fontSize: 10 }} label={{ value: 'Verified Admissions', position: 'insideBottom', offset: -10, fontSize: 11 }} domain={[0, scatterMax]} />
                    <YAxis type="number" dataKey="impliedCourses" name="Implied Courses" tick={{ fontSize: 10 }} label={{ value: 'Implied Courses', angle: -90, position: 'insideLeft', fontSize: 11 }} domain={[0, scatterMax]} />
                    <ZAxis range={[30, 30]} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload as typeof plausibilityScatter[0]
                      return (
                        <div className="bg-white border border-border rounded-lg shadow-sm p-2.5 text-xs">
                          <p className="font-medium">{d.name}</p>
                          <p className="text-muted capitalize">{d.state} · {d.lga}</p>
                          <p>Admissions: <strong>{d.admissions}</strong></p>
                          <p>Implied Courses: <strong>{d.impliedCourses.toFixed(1)}</strong></p>
                          <p>Gap: <strong>{d.gap.toFixed(0)}</strong> ({d.relGap})</p>
                          <p>Card Coverage: <strong>{d.coveragePct}%</strong> ({d.matchedMonths} months)</p>
                          <p className="text-[10px] text-muted mt-1">Tolerance: {tolPct}</p>
                        </div>
                      )
                    }} />
                    <ReferenceLine segment={[{ x: 0, y: 0 }, { x: scatterMax, y: scatterMax }]} stroke="#94A3B8" strokeDasharray="5 5" strokeWidth={1} />
                    <Scatter name="Kano" data={plausibilityScatter.filter(d => d.state === 'kano')} fill="#3678B9" />
                    <Scatter name="Kaduna" data={plausibilityScatter.filter(d => d.state === 'kaduna')} fill="#65A5DF" />
                    <Legend />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[10px] text-muted mt-2">This chart is a commodity plausibility check only. It does not represent verified numbers of children completing appropriate treatment.</p>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title={`Facilities Outside Tolerance`} subtitle={`Admissions–RUTF gap exceeds ${tolPct} tolerance threshold`}>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Verified Adm</th>
                      <th className="pb-2 pr-3 text-right">Implied Courses</th>
                      <th className="pb-2 pr-3 text-right">Gap</th>
                      <th className="pb-2 pr-3 text-right">Relative Gap</th>
                      <th className="pb-2 pr-3 text-right">Coverage</th>
                      <th className="pb-2 pr-3">Direction</th>
                      <th className="pb-2">Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverages
                      .filter(c => c.withinTolerance === false)
                      .sort((a, b) => Math.abs(b.gapRelative ?? 0) - Math.abs(a.gapRelative ?? 0))
                      .map(c => {
                        const f = completed.find(f => f.a_fac === c.facilityCode)
                        return (
                          <tr key={c.facilityCode} className="border-b border-border/50">
                            <td className="py-2 pr-3 font-medium">{c.facilityName}</td>
                            <td className="py-2 pr-3 text-muted">{getLgaLabel(c.lga)}</td>
                            <td className="py-2 pr-3 text-right">{f?.c_tot_ver ?? '—'}</td>
                            <td className="py-2 pr-3 text-right">{c.impliedCourses?.toFixed(1) ?? '—'}</td>
                            <td className="py-2 pr-3 text-right font-medium">
                              <span className={(c.gapAdm ?? 0) < 0 ? 'text-danger' : 'text-amber-600'}>
                                {c.gapAdm?.toFixed(0) ?? '—'}
                              </span>
                            </td>
                            <td className="py-2 pr-3 text-right font-medium text-danger">{c.gapRelative != null ? `${(c.gapRelative * 100).toFixed(0)}%` : '—'}</td>
                            <td className="py-2 pr-3 text-right">{c.coveragePct}%</td>
                            <td className="py-2 pr-3 text-xs">
                              {(c.gapAdm ?? 0) > 0 ? 'Adm > RUTF' : 'RUTF > Adm'}
                            </td>
                            <td className="py-2 text-muted">{c.team}</td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {activeTab === 'imamComparison' && (
        <>
          <div className="mb-4 flex items-center gap-3">
            <label className="text-xs font-medium text-muted">Indicator:</label>
            <select
              value={rutfIndicator}
              onChange={e => setRutfIndicator(e.target.value as RutfIndicatorKey)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white"
            >
              {RUTF_INDICATOR_OPTIONS.map(o => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
            <span className="text-[10px] text-muted">Tolerance: ±{tolPct}</span>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <KpiCard title="Comparable Facilities" value={rutfKpis.comparableFacilities} subtitle={`of ${completed.length} assessed`} />
            <KpiCard title="Matched Facility-Months" value={rutfKpis.matchedFacilityMonths} />
            <KpiCard title="Verification Ratio" value={formatRatio(rutfKpis.overallVerificationRatio)} subtitle={rutfIndicatorLabel} />
            <KpiCard title={`Facilities ±${tolPct} of IMAM`} value={formatPct(rutfKpis.pctFacilitiesWithinTolerance)} subtitle="IMAM-relative tolerance" color={rutfKpis.pctFacilitiesWithinTolerance != null && rutfKpis.pctFacilitiesWithinTolerance >= 70 ? 'success' : 'warning'} />
            <KpiCard title="Signed Discrepancy" value={rutfKpis.signedDiscrepancy.toLocaleString()} subtitle={`${rutfKpis.signedDiscrepancy >= 0 ? 'Facility higher' : 'IMAM higher'}`} color={Math.abs(rutfKpis.signedDiscrepancy) > 0 ? 'warning' : 'default'} />
          </div>

          <div className="mt-3 rounded-lg border border-accent/40 bg-pale px-4 py-2 text-xs text-ink">
            {rutfKpis.comparableFacilities > 0
              ? `${formatPct(rutfKpis.pctFacilitiesWithinTolerance)} of comparable facilities recorded ${rutfIndicatorLabel.toLowerCase()} within ±${tolPct} of IMAM figures. The aggregate signed discrepancy across matched observations is ${rutfKpis.signedDiscrepancy >= 0 ? '+' : ''}${rutfKpis.signedDiscrepancy.toLocaleString()} (${rutfKpis.signedDiscrepancy >= 0 ? 'facility higher than' : 'facility lower than'} IMAM). Only facility-months where both IMAM and facility values are available are compared.`
              : 'No comparable facility-months available for this indicator.'}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title={`Monthly ${rutfIndicatorLabel}: IMAM vs Facility`} subtitle={`Side-by-side comparison · ${rutfKpis.matchedFacilityMonths} matched facility-months`}>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rutfMonthly.filter(m => m.matchedRecords > 0)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : String(v)} />
                    <Tooltip content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0]?.payload as (typeof rutfMonthly)[0]
                      return (
                        <div className="bg-white border border-border rounded-lg shadow-sm p-2.5 text-xs">
                          <p className="font-medium">{formatMonth(label as string)}</p>
                          <p>IMAM: <strong>{d.totalImam.toLocaleString()}</strong></p>
                          <p>Facility: <strong>{d.totalFacility.toLocaleString()}</strong></p>
                          <p>Discrepancy: <strong>{d.signedDiscrepancy >= 0 ? '+' : ''}{d.signedDiscrepancy.toLocaleString()}</strong></p>
                          <p>Ratio: <strong>{formatRatio(d.verificationRatio)}</strong></p>
                          <p className="text-muted">{d.contributingFacilities} facilities, {d.matchedRecords} records</p>
                        </div>
                      )
                    }} />
                    <Bar dataKey="totalImam" fill="#3678B9" name="IMAM" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="totalFacility" fill="#65A5DF" name="Facility" radius={[2, 2, 0, 0]} />
                    <Legend />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Agreement Distribution" subtitle={`Facility-month level · ${rutfIndicatorLabel}`}>
              <div className="h-72 flex flex-col justify-center gap-2 px-2">
                {rutfBandDist.filter(d => d.count > 0).map(d => {
                  const maxCount = Math.max(...rutfBandDist.map(b => b.count), 1)
                  return (
                    <div key={d.band} className="flex items-center gap-2">
                      <span className="w-36 text-xs text-right truncate">{d.label}</span>
                      <div className="flex-1 h-6 bg-slate-50 rounded relative overflow-hidden">
                        <div className="h-full rounded" style={{ width: `${(d.count / maxCount) * 100}%`, backgroundColor: d.color }} />
                      </div>
                      <span className="w-16 text-xs text-right tabular-nums">{d.count} ({d.pct.toFixed(0)}%)</span>
                    </div>
                  )
                })}
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title={`Monthly Verification Ratio Trend`} subtitle={`${rutfIndicatorLabel}: Facility ÷ IMAM — values near 1.0 indicate close alignment`}>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rutfMonthly.filter(m => m.verificationRatio != null && m.matchedRecords > 0)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 8 }} interval={1} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} domain={[0, 'auto']} />
                    <Tooltip content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0]?.payload as (typeof rutfMonthly)[0]
                      return (
                        <div className="bg-white border border-border rounded-lg shadow-sm p-2.5 text-xs">
                          <p className="font-medium">{formatMonth(label as string)}</p>
                          <p>Ratio: <strong>{formatRatio(d.verificationRatio)}</strong></p>
                          <p>Agreement: <strong>{formatPct(d.agreementPct)}</strong></p>
                          <p className="text-muted">{d.contributingFacilities} facilities</p>
                        </div>
                      )
                    }} />
                    <ReferenceLine y={1} stroke="#94A3B8" strokeDasharray="5 5" strokeWidth={1} />
                    <ReferenceLine y={1 + tol} stroke="#D97706" strokeDasharray="3 3" strokeWidth={0.8} />
                    <ReferenceLine y={1 - tol} stroke="#D97706" strokeDasharray="3 3" strokeWidth={0.8} />
                    <Line type="monotone" dataKey="verificationRatio" stroke="#3678B9" strokeWidth={2} dot={{ r: 3 }} name="Verification Ratio" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex gap-4 mt-2 text-[10px] text-muted">
                <span>— Dashed grey: perfect alignment (1.0)</span>
                <span>— Dashed amber: ±{tolPct} tolerance band</span>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title={`Facility-Level ${rutfIndicatorLabel} Comparison`} subtitle={`${sortedRutfSummaries.length} comparable facilities · only months with both sources available`}>
              <div className="overflow-x-auto max-h-[500px]">
                <table className="w-full text-xs whitespace-nowrap">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">State</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => { setRutfSortCol('months'); setRutfSortAsc(rutfSortCol === 'months' ? !rutfSortAsc : false) }}>
                        Months {rutfSortCol === 'months' ? (rutfSortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th className="pb-2 pr-3 text-right">IMAM</th>
                      <th className="pb-2 pr-3 text-right">Facility</th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => { setRutfSortCol('agreement'); setRutfSortAsc(rutfSortCol === 'agreement' ? !rutfSortAsc : false) }}>
                        Agreement {rutfSortCol === 'agreement' ? (rutfSortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => { setRutfSortCol('ratio'); setRutfSortAsc(rutfSortCol === 'ratio' ? !rutfSortAsc : false) }}>
                        Ratio {rutfSortCol === 'ratio' ? (rutfSortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => { setRutfSortCol('discrepancy'); setRutfSortAsc(rutfSortCol === 'discrepancy' ? !rutfSortAsc : false) }}>
                        Discrepancy {rutfSortCol === 'discrepancy' ? (rutfSortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th className="pb-2">Band</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRutfSummaries.slice(0, 100).map(s => (
                      <tr key={s.facilityCode} className="border-b border-border/30 hover:bg-pale/50">
                        <td className="py-1.5 pr-3 font-medium max-w-[160px] truncate">{s.facilityName}</td>
                        <td className="py-1.5 pr-3 capitalize">{s.state}</td>
                        <td className="py-1.5 pr-3">{getLgaLabel(s.lga)}</td>
                        <td className="py-1.5 pr-3 text-right">{s.comparableMonths}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{s.totalImam.toLocaleString()}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{s.totalFacility.toLocaleString()}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums" style={{ color: SIMPLIFIED_BAND_COLORS[s.overallSimplifiedBand] }}>
                          {formatPct(s.overallAgreementPct)}
                        </td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{formatRatio(s.overallVerificationRatio)}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums font-medium">
                          <span className={s.overallSignedDiscrepancy !== 0 ? (s.overallSignedDiscrepancy > 0 ? 'text-amber-600' : 'text-danger') : ''}>
                            {s.overallSignedDiscrepancy >= 0 ? '+' : ''}{s.overallSignedDiscrepancy.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-1.5">
                          <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                            style={{ backgroundColor: SIMPLIFIED_BAND_COLORS[s.overallSimplifiedBand] + '20', color: SIMPLIFIED_BAND_COLORS[s.overallSimplifiedBand] }}>
                            {SIMPLIFIED_BAND_LABELS[s.overallSimplifiedBand]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {sortedRutfSummaries.length > 100 && (
                <p className="text-[10px] text-muted mt-2">Showing 100 of {sortedRutfSummaries.length} comparable facilities</p>
              )}
              <p className="text-[10px] text-muted mt-2">
                Only facility-months where both IMAM and facility values are available are included. Missing values are not treated as zero.
              </p>
            </SectionCard>
          </div>
        </>
      )}

      {/* Reconciliation Detail Drawer */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setSelectedCard(null)} />
          <div className="relative w-full max-w-lg bg-white shadow-xl overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between z-10">
              <div>
                <h3 className="text-sm font-semibold text-ink">Stock Card Reconciliation Detail</h3>
                <p className="text-[10px] text-muted">{selectedCard.card.facilityName} · Card {selectedCard.card.cardNo}</p>
              </div>
              <button onClick={() => setSelectedCard(null)} className="p-1 hover:bg-slate-100 rounded"><X size={16} /></button>
            </div>
            <div className="p-4 space-y-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted">Facility:</span><p className="font-medium">{selectedCard.card.facilityName}</p></div>
                <div><span className="text-muted">Code:</span><p className="font-mono">{selectedCard.card.facilityCode}</p></div>
                <div><span className="text-muted">State:</span><p className="capitalize">{selectedCard.card.state}</p></div>
                <div><span className="text-muted">LGA:</span><p>{getLgaLabel(selectedCard.card.lga)}</p></div>
                <div><span className="text-muted">Team:</span><p>{selectedCard.card.team}</p></div>
                <div><span className="text-muted">Card #:</span><p>{selectedCard.card.cardNo}</p></div>
                <div><span className="text-muted">Coverage:</span><p>{selectedCard.card.fromMonth ?? '?'} → {selectedCard.card.toMonth ?? '?'} ({selectedCard.card.coveredMonths} months)</p></div>
                <div><span className="text-muted">Recon Status:</span><p className="font-medium" style={{ color: RECON_COLORS[selectedCard.card.reconStatus] }}>{selectedCard.card.reconStatus.replace(/_/g, ' ')}</p></div>
              </div>

              <hr className="border-border" />
              <p className="text-[10px] font-medium text-muted uppercase">Stock Movements</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex justify-between"><span className="text-muted">Opening Balance:</span><span className="font-medium tabular-nums">{selectedCard.card.opening?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">+ Received:</span><span className="font-medium tabular-nums text-success">{selectedCard.card.received?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">+ Transfers In:</span><span className="font-medium tabular-nums text-success">{selectedCard.card.transfersIn?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">− Dispensed:</span><span className="font-medium tabular-nums text-amber-600">{selectedCard.card.dispensed?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">− Transfers Out:</span><span className="font-medium tabular-nums text-amber-600">{selectedCard.card.transfersOut?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">− Losses:</span><span className="font-medium tabular-nums text-danger">{selectedCard.card.losses?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">+ Adjustments:</span><span className="font-medium tabular-nums text-indigo-600">{selectedCard.card.adjustments?.toLocaleString() ?? '—'}</span></div>
              </div>

              <hr className="border-border" />
              <p className="text-[10px] font-medium text-muted uppercase">Reconciliation</p>
              <div className="space-y-1.5">
                <div className="flex justify-between"><span className="text-muted">Expected Closing:</span><span className="font-semibold tabular-nums">{selectedCard.card.expectedClose?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">Recorded Closing:</span><span className="font-semibold tabular-nums">{selectedCard.card.recordedClose?.toLocaleString() ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">Difference (Exp − Rec):</span>
                  <span className={`font-bold tabular-nums ${selectedCard.card.reconDiff != null && selectedCard.card.reconDiff !== 0 ? 'text-danger' : 'text-success'}`}>
                    {selectedCard.card.reconDiff?.toLocaleString() ?? '—'}
                  </span>
                </div>
              </div>

              <hr className="border-border" />
              <p className="text-[10px] font-medium text-muted uppercase">Waterfall</p>
              <WaterfallChart card={selectedCard.card} />

              <hr className="border-border" />
              <p className="text-[10px] font-medium text-muted uppercase">Commodity Analysis</p>
              <div className="space-y-1.5">
                <div className="flex justify-between"><span className="text-muted">Accountable RUTF:</span><span className="font-medium tabular-nums">{selectedCard.card.accountableRutf?.toLocaleString() ?? '—'} sachets</span></div>
                <div className="flex justify-between"><span className="text-muted">Implied Courses:</span><span className="font-medium tabular-nums">{selectedCard.card.impliedCourses?.toFixed(1) ?? '—'}</span></div>
                <div className="flex justify-between"><span className="text-muted">Assumptions:</span><span>{DEFAULT_PARAMS.sachetsPerCourse} sachets/course, {(DEFAULT_PARAMS.wastageAllowance * 100).toFixed(0)}% wastage</span></div>
              </div>

              {(() => {
                const matched = matchCardToAdmissions(selectedCard.card, selectedCard.facility)
                if (!matched) return null
                return (
                  <>
                    <hr className="border-border" />
                    <p className="text-[10px] font-medium text-muted uppercase">Matched-Period Admissions</p>
                    <div className="space-y-1.5">
                      <div className="flex justify-between"><span className="text-muted">Matched Months:</span><span>{matched.registerMonthsAvailable} available, {matched.registerMonthsMissing} missing</span></div>
                      <div className="flex justify-between"><span className="text-muted">Register Admissions:</span><span className="font-medium tabular-nums">{matched.registerAdmissions}</span></div>
                      <div className="flex justify-between"><span className="text-muted">Card Implied Courses:</span><span className="font-medium tabular-nums">{matched.cardImpliedCourses.toFixed(1)}</span></div>
                      <div className="flex justify-between"><span className="text-muted">Gap:</span><span className={`font-bold tabular-nums ${!matched.withinTolerance ? 'text-danger' : ''}`}>{matched.gap.toFixed(0)} ({matched.relativeGap != null ? `${(matched.relativeGap * 100).toFixed(0)}%` : '—'})</span></div>
                      <div className="flex justify-between"><span className="text-muted">Tolerance:</span><span>{tolPct}</span></div>
                      <div className="flex justify-between"><span className="text-muted">Status:</span><span className={matched.withinTolerance ? 'text-success font-medium' : 'text-danger font-medium'}>{matched.withinTolerance ? 'Within tolerance' : 'Outside tolerance'}</span></div>
                    </div>
                  </>
                )
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
