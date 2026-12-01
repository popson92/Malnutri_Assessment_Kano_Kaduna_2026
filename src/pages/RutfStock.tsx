import { useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend, ScatterChart, Scatter, ZAxis } from 'recharts'
import { PageHeader, KpiCard, SectionCard } from '@/components/ui'
import { ChartTooltip } from '@/components/charts'
import { useStore } from '@/store'
import { completedFacilities, rutfDiscrepancySummary } from '@/analytics/indicators'
import { stockCardHeadlineIndicators, coverageByMonth, analyzeFacilityCoverage, analyzeStockCard } from '@/analytics/stockCardAnalytics'
import { getLgaLabel } from '@/config/geo'
import { REFERENCE_MONTHS } from '@/config/fieldMappings'

type TabKey = 'overview' | 'stockCards' | 'stockouts' | 'plausibility'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Commodity Overview' },
  { key: 'stockCards', label: 'Stock-card Analysis' },
  { key: 'stockouts', label: 'Stockout Trends' },
  { key: 'plausibility', label: 'Treatment Plausibility' },
]

export default function RutfStock() {
  const { facilities } = useStore()
  const [activeTab, setActiveTab] = useState<TabKey>('overview')

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const discrepancy = useMemo(() => rutfDiscrepancySummary(facilities), [facilities])
  const scHeadline = useMemo(() => stockCardHeadlineIndicators(facilities), [facilities])
  const coverageTimeline = useMemo(() => coverageByMonth(facilities), [facilities])

  const stockOutMonths = completed.reduce((s, f) => s + (f.c_stock_months ?? 0), 0)
  const totalMonthsReviewed = completed.reduce((s, f) => s + (f.c_months_avail ?? 0), 0)
  const stockOutRate = totalMonthsReviewed > 0 ? stockOutMonths / totalMonthsReviewed : 0

  const matchData = [
    { name: 'Matched', value: discrepancy.matched, color: '#059669' },
    { name: 'Mismatched', value: discrepancy.mismatched, color: '#DC2626' },
  ].filter(d => d.value > 0)

  const coverages = useMemo(() =>
    completed.map(f => analyzeFacilityCoverage(f)).sort((a, b) => b.coveragePct - a.coveragePct)
  , [completed])

  const allCards = useMemo(() =>
    completed.flatMap(f => f.stockCards.map(c => analyzeStockCard(c, f)))
  , [completed])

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

  const discrepancyDistribution = useMemo(() => {
    const bins = [
      { name: '< -500', count: 0 },
      { name: '-500 to -1', count: 0 },
      { name: 'Balanced', count: 0 },
      { name: '1 to 500', count: 0 },
      { name: '> 500', count: 0 },
    ]
    for (const f of completed) {
      if (f.e_unexp == null) continue
      if (f.e_unexp < -500) bins[0].count++
      else if (f.e_unexp < -1) bins[1].count++
      else if (f.e_unexp <= 1) bins[2].count++
      else if (f.e_unexp <= 500) bins[3].count++
      else bins[4].count++
    }
    return bins
  }, [completed])

  const topDiscrepancies = useMemo(() =>
    completed
      .filter(f => f.e_unexp != null)
      .sort((a, b) => Math.abs(b.e_unexp ?? 0) - Math.abs(a.e_unexp ?? 0))
      .slice(0, 15)
  , [completed])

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
      .map(f => ({
        name: f.pre_fname,
        admissions: f.c_tot_ver ?? 0,
        impliedCourses: f.e_courses ?? 0,
        state: f.a_state,
      }))
  , [completed])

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
            <KpiCard title="Physical Match" value={discrepancy.matched} subtitle={`${discrepancy.mismatched} mismatched`} color={discrepancy.mismatched > 0 ? 'warning' : 'success'} />
            <KpiCard title="Card Discrepancies" value={scHeadline.cardsWithDiscrep} subtitle={`in ${scHeadline.facilitiesWithDiscrep} facilities`} color={scHeadline.cardsWithDiscrep > 0 ? 'warning' : 'default'} />
            <KpiCard title="Stockout Rate" value={`${(stockOutRate * 100).toFixed(1)}%`} subtitle="Facility-months" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Physical Count vs Stock Card">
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

            <SectionCard title="RUTF Discrepancy Distribution" subtitle="Sachets unexplained (physical − accountable)">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={discrepancyDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" fill="#D97706" name="Facilities" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Largest RUTF Discrepancies" subtitle="Facilities with highest unexplained RUTF differences">
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Accountable</th>
                      <th className="pb-2 pr-3 text-right">Physical</th>
                      <th className="pb-2 pr-3 text-right">Unexplained</th>
                      <th className="pb-2 pr-3">Match</th>
                      <th className="pb-2">Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topDiscrepancies.map(f => (
                      <tr key={f._uuid} className="border-b border-border/50">
                        <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                        <td className="py-2 pr-3 text-muted">{getLgaLabel(f.a_lga)}</td>
                        <td className="py-2 pr-3 text-right">{f.e_acc_sach ?? '—'}</td>
                        <td className="py-2 pr-3 text-right">{f.e_phys ?? '—'}</td>
                        <td className="py-2 pr-3 text-right font-medium">
                          <span className={(f.e_unexp ?? 0) < 0 ? 'text-danger' : (f.e_unexp ?? 0) > 0 ? 'text-amber-600' : ''}>
                            {f.e_unexp ?? '—'}
                          </span>
                        </td>
                        <td className="py-2 pr-3">
                          <span className={f.e_match === 'yes' ? 'badge-success' : 'badge-danger'}>
                            {f.e_match === 'yes' ? 'Match' : 'Mismatch'}
                          </span>
                        </td>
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

      {activeTab === 'stockCards' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard title="Complete Coverage" value={scHeadline.completeCoverage} subtitle="24-month span covered" color="success" />
            <KpiCard title="Partial Coverage" value={scHeadline.partialCoverage} subtitle="Gaps in reference period" color="warning" />
            <KpiCard title="Adm–RUTF Gap" value={scHeadline.outsideTolerance} subtitle="Outside 20% tolerance" color={scHeadline.outsideTolerance > 0 ? 'danger' : 'default'} />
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

            <SectionCard title="Stock Card Coverage Timeline" subtitle="Facilities with card data per month">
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

          <div className="mt-6">
            <SectionCard title="Facility Stock-card Coverage" subtitle="Coverage of the 24-month reference period by facility">
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Cards</th>
                      <th className="pb-2 pr-3 text-right">Coverage</th>
                      <th className="pb-2 pr-3 text-right">Recon Issues</th>
                      <th className="pb-2 pr-3 text-right">Accountable</th>
                      <th className="pb-2 pr-3 text-right">Implied Courses</th>
                      <th className="pb-2 pr-3">Gap Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverages.slice(0, 30).map(c => (
                      <tr key={c.facilityCode} className="border-b border-border/50">
                        <td className="py-2 pr-3 font-medium">{c.facilityName}</td>
                        <td className="py-2 pr-3 text-muted">{getLgaLabel(c.lga)}</td>
                        <td className="py-2 pr-3 text-right">{c.cardsSubmitted} / {c.cardsExpected}</td>
                        <td className="py-2 pr-3 text-right">
                          <span className={c.isComplete ? 'text-emerald-600' : c.coveragePct > 50 ? 'text-amber-600' : 'text-red-600'}>
                            {c.coveragePct}%
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-right">{c.reconDiscrepancies > 0 ? <span className="text-danger">{c.reconDiscrepancies}</span> : '—'}</td>
                        <td className="py-2 pr-3 text-right">{c.accountableRutf?.toLocaleString() ?? '—'}</td>
                        <td className="py-2 pr-3 text-right">{c.impliedCourses?.toFixed(1) ?? '—'}</td>
                        <td className="py-2 pr-3">
                          {c.withinTolerance == null ? '—' :
                            c.withinTolerance ? <span className="badge-success">Within</span> :
                            <span className="badge-danger">{c.gapRelative != null ? `${(c.gapRelative * 100).toFixed(0)}%` : 'Outside'}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
            <SectionCard title="Facilities with Most Stockout Months" subtitle="Top 15 by number of months with reported RUTF stockout">
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Stockout Months</th>
                      <th className="pb-2 pr-3 text-right">Months Reviewed</th>
                      <th className="pb-2 pr-3 text-right">Admissions in Stockout</th>
                      <th className="pb-2">Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completed
                      .filter(f => (f.c_stock_months ?? 0) > 0)
                      .sort((a, b) => (b.c_stock_months ?? 0) - (a.c_stock_months ?? 0))
                      .slice(0, 15)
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
            <KpiCard title="Outside Tolerance" value={scHeadline.outsideTolerance} subtitle="Gap > 20%" color={scHeadline.outsideTolerance > 0 ? 'danger' : 'default'} />
          </div>

          <div className="mt-6">
            <SectionCard title="Admissions vs Implied Treatment Courses" subtitle="Each point is a facility — the diagonal line represents perfect alignment">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ bottom: 20, left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" dataKey="admissions" name="Verified Admissions" tick={{ fontSize: 10 }} label={{ value: 'Verified Admissions', position: 'insideBottom', offset: -10, fontSize: 11 }} />
                    <YAxis type="number" dataKey="impliedCourses" name="Implied Courses" tick={{ fontSize: 10 }} label={{ value: 'Implied Courses', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                    <ZAxis range={[30, 30]} />
                    <Tooltip content={<ChartTooltip />} />
                    <Scatter name="Kano" data={plausibilityScatter.filter(d => d.state === 'kano')} fill="#3678B9" />
                    <Scatter name="Kaduna" data={plausibilityScatter.filter(d => d.state === 'kaduna')} fill="#65A5DF" />
                    <Legend />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Facilities Outside Tolerance" subtitle="Admissions–RUTF gap exceeds 20% tolerance threshold">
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
    </div>
  )
}
