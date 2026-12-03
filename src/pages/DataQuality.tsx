import { useMemo, useState, useCallback } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, ReferenceLine, ScatterChart, Scatter, ZAxis,
  PieChart, Pie, Cell,
} from 'recharts'
import { PageHeader, KpiCard, SectionCard, StatusBadge } from '@/components/ui'
import { ChartTooltip } from '@/components/charts'
import { useStore } from '@/store'
import { completedFacilities, verificationRatio, avgRegisterAvailability, facilitiesRequiringFollowUp } from '@/analytics/indicators'
import { getLgaLabel, getStateLabel } from '@/config/geo'
import { evaluateAllRules, flagSummary, type QualityFlag } from '@/analytics/qualityRules'
import { detectAllOutliers, type OutlierResult } from '@/analytics/outlierEngine'
import { INDICATORS, type IndicatorDef } from '@/analytics/indicatorRegistry'
import type { MonthlyFieldKey } from '@/analytics/outlierEngine'
import type { FacilityRecord, MonthlyRecord } from '@/types'

type Tab = 'flags' | 'trends' | 'outliers' | 'by-team' | 'register' | 'rutf' | 'availability' | 'follow-up'

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'badge-danger',
  warning: 'badge-warning',
  info: 'badge-info',
  high: 'badge-danger',
}

const OUTLIER_INDICATORS = INDICATORS.filter(i =>
  ['imam_admissions', 'verified_admissions', 'cured', 'defaulted', 'rutf_received', 'rutf_dispensed'].includes(i.id)
)

interface IndicatorGroup {
  label: string
  ids: string[]
  color: string[]
}

const INDICATOR_GROUPS: IndicatorGroup[] = [
  {
    label: 'Admissions',
    ids: ['imam_admissions', 'dhis2_admissions', 'verified_admissions', 'readmissions'],
    color: ['#3678B9', '#438AC9', '#65A5DF', '#93C5FD'],
  },
  {
    label: 'Treatment Outcomes',
    ids: ['cured', 'defaulted', 'deaths'],
    color: ['#059669', '#D97706', '#DC2626'],
  },
  {
    label: 'RUTF',
    ids: ['rutf_received', 'rutf_dispensed'],
    color: ['#7C3AED', '#A78BFA'],
  },
]

const ALL_TREND_IDS = INDICATOR_GROUPS.flatMap(g => g.ids)

function getIndicatorColor(id: string): string {
  for (const group of INDICATOR_GROUPS) {
    const idx = group.ids.indexOf(id)
    if (idx >= 0) return group.color[idx]
  }
  return '#94A3B8'
}

export default function DataQuality() {
  const { facilities } = useStore()
  const [tab, setTab] = useState<Tab>('flags')

  const completed = useMemo(() => completedFacilities(facilities), [facilities])

  const qualityFlags = useMemo(() => evaluateAllRules(facilities), [facilities])
  const summary = useMemo(() => flagSummary(qualityFlags), [qualityFlags])

  const outliers = useMemo(() => {
    const all: OutlierResult[] = []
    for (const ind of OUTLIER_INDICATORS) {
      all.push(...detectAllOutliers(facilities, ind.id, ind.sourceField as MonthlyFieldKey))
    }
    return all.sort((a, b) => {
      const sev = { high: 0, warning: 1, info: 2 }
      return (sev[a.severity] ?? 2) - (sev[b.severity] ?? 2)
    })
  }, [facilities])

  const byRule = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const f of qualityFlags) { counts[f.ruleName] = (counts[f.ruleName] ?? 0) + 1 }
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [qualityFlags])

  const byTeam = useMemo(() => {
    const counts: Record<string, { critical: number; warning: number; info: number }> = {}
    for (const f of qualityFlags) {
      if (!counts[f.team]) counts[f.team] = { critical: 0, warning: 0, info: 0 }
      counts[f.team][f.severity]++
    }
    return Object.entries(counts)
      .map(([name, v]) => ({ name, ...v, total: v.critical + v.warning + v.info }))
      .sort((a, b) => b.total - a.total)
  }, [qualityFlags])

  // Register verification data
  const vRatio = useMemo(() => verificationRatio(facilities), [facilities])
  const avgAvail = useMemo(() => avgRegisterAvailability(facilities), [facilities])
  const followUp = useMemo(() => facilitiesRequiringFollowUp(facilities), [facilities])

  const withRegisters = useMemo(() => completed.filter(f => f.c_months_avail != null), [completed])
  const fullAvail = useMemo(() => withRegisters.filter(f => (f.c_months_avail ?? 0) >= 20).length, [withRegisters])
  const lowAvail = useMemo(() => withRegisters.filter(f => (f.c_months_avail ?? 0) < 12).length, [withRegisters])

  const ratioDistribution = useMemo(() => {
    const bins = [
      { name: '< 0.5', min: 0, max: 0.5, count: 0 },
      { name: '0.5–0.8', min: 0.5, max: 0.8, count: 0 },
      { name: '0.8–1.0', min: 0.8, max: 1.0, count: 0 },
      { name: '1.0–1.2', min: 1.0, max: 1.2, count: 0 },
      { name: '1.2–1.5', min: 1.2, max: 1.5, count: 0 },
      { name: '> 1.5', min: 1.5, max: 999, count: 0 },
    ]
    for (const f of completed) {
      if (f.c_rate == null) continue
      const bin = bins.find(b => f.c_rate! >= b.min && f.c_rate! < b.max)
      if (bin) bin.count++
    }
    return bins
  }, [completed])

  const imamVsDhis2 = useMemo(() =>
    completed
      .filter(f => f.c_tot_imam != null && f.c_tot_dhis2 != null)
      .map(f => ({
        name: f.pre_fname,
        imam: f.c_tot_imam,
        dhis2: f.c_tot_dhis2,
      }))
  , [completed])

  const availDistribution = useMemo(() => {
    const bins = Array.from({ length: 5 }, (_, i) => ({
      name: `${i * 5}–${(i + 1) * 5}`,
      count: 0,
    }))
    for (const f of withRegisters) {
      const idx = Math.min(Math.floor((f.c_months_avail ?? 0) / 5), 4)
      bins[idx].count++
    }
    return bins
  }, [withRegisters])

  const topDiscrepancies = useMemo(() =>
    completed
      .filter(f => f.c_rate != null)
      .sort((a, b) => Math.abs((b.c_rate ?? 1) - 1) - Math.abs((a.c_rate ?? 1) - 1))
      .slice(0, 15)
  , [completed])

  // Follow-up data
  const partial = useMemo(() => facilities.filter(f => f.a_outcome === 'partial'), [facilities])
  const lowDq = useMemo(() => completed.filter(f => f.h_dq === 'low'), [completed])
  const stockMismatch = useMemo(() => completed.filter(f => f.e_match === 'no'), [completed])
  const noPhoto = useMemo(() => completed.filter(f => f.a_photo_taken === 'No'), [completed])
  const replaced = useMemo(() => facilities.filter(f => f.a_repl === 'yes'), [facilities])

  const outlierByIndicator = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const o of outliers) {
      const ind = INDICATORS.find(i => i.id === o.indicatorId)
      const label = ind?.shortName ?? o.indicatorId
      counts[label] = (counts[label] ?? 0) + 1
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [outliers])

  return (
    <div>
      <PageHeader title="Data Quality & Outliers" description="Rule-based quality flags, monthly trends, and statistical outlier detection across all facility submissions" />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
        <KpiCard title="Facilities Assessed" value={completed.length} />
        <KpiCard title="Total Flags" value={summary.total} subtitle={`${summary.affectedFacilities} facilities`} />
        <KpiCard title="Critical" value={summary.critical} color="danger" />
        <KpiCard title="Warnings" value={summary.warning} color="warning" />
        <KpiCard title="Stock Card Flags" value={summary.stockCardFlags} subtitle="DQ009–DQ015" color={summary.stockCardFlags > 0 ? 'warning' : 'default'} />
        <KpiCard title="Geographic Flags" value={summary.geoFlags} subtitle="DQ016–DQ018" color={summary.geoFlags > 0 ? 'warning' : 'default'} />
        <KpiCard title="Outlier Months" value={outliers.length} subtitle={`${outliers.filter(o => o.severity === 'high').length} high severity`} />
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-1 border-b border-border">
        {([
          ['flags', 'Quality Flags'],
          ['trends', 'Monthly Trends'],
          ['outliers', 'Outlier Detection'],
          ['by-team', 'Team Analysis'],
          ['register', 'Register Verification'],
          ['rutf', 'RUTF Analysis'],
          ['availability', 'Data Availability'],
          ['follow-up', 'Flags & Follow-up'],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? 'tab-btn tab-btn-active' : 'tab-btn'}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'flags' && (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Flags by Rule">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byRule} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 8 }} width={180} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" fill="#DC2626" name="Flags" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Quality Rules Reference" subtitle="8 automated consistency and completeness checks">
              <div className="max-h-64 overflow-y-auto space-y-2">
                {byRule.map(r => {
                  const sample = qualityFlags.find(f => f.ruleName === r.name)
                  return (
                    <div key={r.name} className="flex items-start gap-2 rounded-lg border border-border/60 px-3 py-2">
                      <span className={`mt-0.5 ${SEVERITY_BADGE[sample?.severity ?? 'info']}`}>
                        {sample?.ruleId}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-ink">{r.name}</p>
                        <p className="text-[11px] text-muted mt-0.5">{sample?.recommendation}</p>
                      </div>
                      <span className="text-xs font-semibold text-ink">{r.value}</span>
                    </div>
                  )
                })}
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <FlagTable flags={qualityFlags} />
          </div>
        </>
      )}

      {tab === 'trends' && (
        <MonthlyTrendsTab facilities={facilities} outliers={outliers} />
      )}

      {tab === 'outliers' && (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Outliers by Indicator">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={outlierByIndicator} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={140} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" fill="#D97706" name="Outlier months" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Detection Method" subtitle="Modified Z-score (MAD-based), threshold 3.5">
              <div className="space-y-3 py-2">
                <div className="rounded-lg bg-pale-blue/50 px-4 py-3">
                  <p className="text-xs font-medium text-ink">How outliers are detected</p>
                  <p className="text-[11px] text-muted mt-1">
                    For each facility, monthly values are compared against the facility&apos;s own distribution
                    using the Modified Z-score (MAD-based) method. Values with |Modified Z| &gt; 3.5 are flagged.
                    Facilities need at least 8 months of data for detection.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-border/60 p-2">
                    <p className="text-lg font-bold text-red-600">{outliers.filter(o => o.severity === 'high').length}</p>
                    <p className="text-[10px] text-muted">High (|Z| &gt; 5)</p>
                  </div>
                  <div className="rounded-lg border border-border/60 p-2">
                    <p className="text-lg font-bold text-amber-600">{outliers.filter(o => o.severity === 'warning').length}</p>
                    <p className="text-[10px] text-muted">Warning (|Z| &gt; 3.5)</p>
                  </div>
                  <div className="rounded-lg border border-border/60 p-2">
                    <p className="text-lg font-bold text-blue-600">{outliers.filter(o => o.severity === 'info').length}</p>
                    <p className="text-[10px] text-muted">Info</p>
                  </div>
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <OutlierTable outliers={outliers} />
          </div>
        </>
      )}

      {tab === 'by-team' && (
        <>
          <div className="mt-6">
            <SectionCard title="Quality Flags by Team" subtitle="Distribution of flag severity across assessment teams">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byTeam}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="critical" stackId="a" fill="#DC2626" name="Critical" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="warning" stackId="a" fill="#D97706" name="Warning" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="info" stackId="a" fill="#3678B9" name="Info" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Team Summary">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Team</th>
                      <th className="pb-2 pr-3 text-right">Critical</th>
                      <th className="pb-2 pr-3 text-right">Warning</th>
                      <th className="pb-2 pr-3 text-right">Info</th>
                      <th className="pb-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byTeam.map(t => (
                      <tr key={t.name} className="border-b border-border/50">
                        <td className="py-2 pr-3 font-medium">{t.name}</td>
                        <td className="py-2 pr-3 text-right"><span className={t.critical > 0 ? 'text-red-600 font-semibold' : 'text-muted'}>{t.critical}</span></td>
                        <td className="py-2 pr-3 text-right"><span className={t.warning > 0 ? 'text-amber-600 font-semibold' : 'text-muted'}>{t.warning}</span></td>
                        <td className="py-2 pr-3 text-right text-muted">{t.info}</td>
                        <td className="py-2 text-right font-semibold">{t.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {tab === 'register' && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            <KpiCard title="Facilities Reviewed" value={completed.length} />
            <KpiCard title="Verification Ratio" value={vRatio != null ? vRatio.toFixed(2) : '—'} subtitle="Verified / Reported" />
            <KpiCard title="Avg Months Available" value={avgAvail != null ? avgAvail.toFixed(1) : '—'} subtitle="Out of 24" />
            <KpiCard title="Full Availability" value={fullAvail} subtitle="20+ months" color="success" />
            <KpiCard title="Low Availability" value={lowAvail} subtitle="< 12 months" color={lowAvail > 0 ? 'danger' : 'default'} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Verification Ratio Distribution">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ratioDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" fill="#65A5DF" name="Facilities" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Register Availability Distribution" subtitle="Months with registers available (of 24)">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={availDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" fill="#3678B9" name="Facilities" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="IMAM vs DHIS2 Totals" subtitle="Scatter: each dot is a facility">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" dataKey="imam" name="IMAM" tick={{ fontSize: 10 }} label={{ value: 'IMAM Register', fontSize: 10, position: 'insideBottom', offset: -5 }} />
                    <YAxis type="number" dataKey="dhis2" name="DHIS2" tick={{ fontSize: 10 }} label={{ value: 'DHIS2', fontSize: 10, angle: -90, position: 'insideLeft' }} />
                    <ZAxis range={[30, 30]} />
                    <Tooltip content={<ChartTooltip />} />
                    <Scatter data={imamVsDhis2} fill="#438AC9" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-muted">Points on the diagonal indicate agreement between data sources</p>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Largest Verification Discrepancies" subtitle="Facilities with ratios furthest from 1.0">
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Reported</th>
                      <th className="pb-2 pr-3 text-right">Verified</th>
                      <th className="pb-2 pr-3 text-right">Ratio</th>
                      <th className="pb-2 pr-3 text-right">Months Avail</th>
                      <th className="pb-2">Team</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topDiscrepancies.map(f => (
                      <tr key={f._uuid} className="border-b border-border/50">
                        <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                        <td className="py-2 pr-3 text-muted">{getLgaLabel(f.a_lga)}</td>
                        <td className="py-2 pr-3 text-right">{f.c_tot_rep ?? '—'}</td>
                        <td className="py-2 pr-3 text-right">{f.c_tot_ver ?? '—'}</td>
                        <td className="py-2 pr-3 text-right font-medium">
                          <span className={f.c_rate != null && (f.c_rate < 0.8 || f.c_rate > 1.2) ? 'text-danger' : ''}>
                            {f.c_rate?.toFixed(2) ?? '—'}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-right">{f.c_months_avail ?? '—'}</td>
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

      {tab === 'rutf' && (
        <RutfAnalysisTab facilities={completed} />
      )}

      {tab === 'availability' && (
        <DataAvailabilityTab facilities={completed} />
      )}

      {tab === 'follow-up' && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            <KpiCard title="Total Follow-up" value={followUp.length} color={followUp.length > 0 ? 'warning' : 'default'} />
            <KpiCard title="Partial Visits" value={partial.length} />
            <KpiCard title="Critical Flags" value={summary.critical} color={summary.critical > 0 ? 'danger' : 'default'} />
            <KpiCard title="Warning Flags" value={summary.warning} color="warning" />
            <KpiCard title="Stock Mismatch" value={stockMismatch.length} />
            <KpiCard title="Replacements" value={replaced.length} />
          </div>

          {partial.length > 0 && (
            <div className="mt-6">
              <SectionCard title="Pending Return Visits" subtitle="Partially completed facilities requiring follow-up">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted">
                        <th className="pb-2 pr-3">Facility</th>
                        <th className="pb-2 pr-3">LGA</th>
                        <th className="pb-2 pr-3">State</th>
                        <th className="pb-2 pr-3">Team</th>
                        <th className="pb-2 pr-3">Visit Date</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {partial.map(f => (
                        <tr key={f._uuid} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                          <td className="py-2 pr-3 text-muted">{getLgaLabel(f.a_lga)}</td>
                          <td className="py-2 pr-3 text-muted capitalize">{f.a_state}</td>
                          <td className="py-2 pr-3 text-muted">{f.a_team}</td>
                          <td className="py-2 pr-3 text-muted">{f.a_date}</td>
                          <td className="py-2"><StatusBadge status="partial" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          )}

          {lowDq.length > 0 && (
            <div className="mt-6">
              <SectionCard title="Low Data Quality Facilities" subtitle="Facilities rated low data quality by assessment teams">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted">
                        <th className="pb-2 pr-3">Facility</th>
                        <th className="pb-2 pr-3">LGA</th>
                        <th className="pb-2 pr-3">Team</th>
                        <th className="pb-2 pr-3 text-right">V. Ratio</th>
                        <th className="pb-2 pr-3 text-right">Records</th>
                        <th className="pb-2 pr-3 text-right">Valid</th>
                        <th className="pb-2">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowDq.map(f => (
                        <tr key={f._uuid} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                          <td className="py-2 pr-3 text-muted">{getLgaLabel(f.a_lga)}</td>
                          <td className="py-2 pr-3 text-muted">{f.a_team}</td>
                          <td className="py-2 pr-3 text-right">{f.c_rate?.toFixed(2) ?? '—'}</td>
                          <td className="py-2 pr-3 text-right">{f.d_rev ?? '—'}</td>
                          <td className="py-2 pr-3 text-right">{f.d_valid ?? '—'}</td>
                          <td className="py-2 text-muted">{f.a_date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          )}

          {stockMismatch.length > 0 && (
            <div className="mt-6">
              <SectionCard title="Stock Card Mismatches" subtitle="Facilities where physical count does not match stock card">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted">
                        <th className="pb-2 pr-3">Facility</th>
                        <th className="pb-2 pr-3">LGA</th>
                        <th className="pb-2 pr-3 text-right">Accountable</th>
                        <th className="pb-2 pr-3 text-right">Physical</th>
                        <th className="pb-2 pr-3 text-right">Unexplained</th>
                        <th className="pb-2">Team</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stockMismatch.map(f => (
                        <tr key={f._uuid} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                          <td className="py-2 pr-3 text-muted">{getLgaLabel(f.a_lga)}</td>
                          <td className="py-2 pr-3 text-right">{f.e_acc_sach ?? '—'}</td>
                          <td className="py-2 pr-3 text-right">{f.e_phys ?? '—'}</td>
                          <td className="py-2 pr-3 text-right font-medium text-danger">{f.e_unexp ?? '—'}</td>
                          <td className="py-2 text-muted">{f.a_team}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          )}

          {noPhoto.length > 0 && (
            <div className="mt-6">
              <SectionCard title="Missing Signboard Photos" subtitle={`${noPhoto.length} facilities without photograph`}>
                <div className="flex flex-wrap gap-2">
                  {noPhoto.map(f => (
                    <span key={f._uuid} className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs">
                      {f.pre_fname} <span className="text-muted">({f.a_team})</span>
                    </span>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          <div className="mt-6">
            <SectionCard title="All Quality Flags" subtitle={`${qualityFlags.length} flags from automated quality rules`}>
              <div className="overflow-x-auto max-h-[32rem]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">Rule</th>
                      <th className="pb-2 pr-3">Severity</th>
                      <th className="pb-2 pr-3">Facility</th>
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3">Team</th>
                      <th className="pb-2 pr-3">Month</th>
                      <th className="pb-2">Recommendation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qualityFlags.map(f => (
                      <tr key={f.id} className="border-b border-border/50">
                        <td className="py-2 pr-3"><span className="font-mono text-[10px]">{f.ruleId}</span></td>
                        <td className="py-2 pr-3">
                          <span className={SEVERITY_BADGE[f.severity] ?? 'badge-info'}>{f.severity}</span>
                        </td>
                        <td className="py-2 pr-3 font-medium">{f.facilityName}</td>
                        <td className="py-2 pr-3 text-muted">{getLgaLabel(f.lga)}</td>
                        <td className="py-2 pr-3 text-muted">{f.team}</td>
                        <td className="py-2 pr-3 text-muted">{f.monthLabel ?? '—'}</td>
                        <td className="py-2 text-muted max-w-xs truncate" title={f.recommendation}>{f.recommendation}</td>
                      </tr>
                    ))}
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

/* ─── Monthly Trends Tab ─── */

interface TrendPoint {
  month: string
  monthIdx: number
  [indicatorId: string]: string | number | null
}

function aggregateMonthlyTrends(facilities: FacilityRecord[], activeIds: string[]): {
  data: TrendPoint[]
  means: Record<string, number>
  medians: Record<string, number>
} {
  const monthMap = new Map<number, { label: string; sums: Record<string, number>; counts: Record<string, number> }>()

  for (const fac of facilities) {
    for (const m of fac.monthlyData) {
      if (!m.m_label) continue
      let entry = monthMap.get(m.m_idx)
      if (!entry) {
        entry = { label: m.m_label, sums: {}, counts: {} }
        monthMap.set(m.m_idx, entry)
      }
      for (const id of activeIds) {
        const ind = INDICATORS.find(ind => ind.id === id)
        if (!ind) continue
        const val = m[ind.sourceField as keyof MonthlyRecord]
        if (val != null && typeof val === 'number') {
          entry.sums[id] = (entry.sums[id] ?? 0) + val
          entry.counts[id] = (entry.counts[id] ?? 0) + 1
        }
      }
    }
  }

  const sorted = [...monthMap.entries()].sort((a, b) => a[0] - b[0])

  const data: TrendPoint[] = sorted.map(([idx, entry]) => {
    const point: TrendPoint = { month: entry.label, monthIdx: idx }
    for (const id of activeIds) {
      point[id] = entry.counts[id] ? Math.round(entry.sums[id] / entry.counts[id]) : null
    }
    return point
  })

  const means: Record<string, number> = {}
  const medians: Record<string, number> = {}
  for (const id of activeIds) {
    const vals = data.map(d => d[id]).filter((v): v is number => v != null && typeof v === 'number')
    if (vals.length > 0) {
      means[id] = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
      const s = [...vals].sort((a, b) => a - b)
      const mid = Math.floor(s.length / 2)
      medians[id] = s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
    }
  }

  return { data, means, medians }
}

function MonthlyTrendsTab({ facilities, outliers }: { facilities: FacilityRecord[]; outliers: OutlierResult[] }) {
  const [activeIds, setActiveIds] = useState<Set<string>>(() => new Set(['imam_admissions', 'verified_admissions', 'cured']))
  const [showMean, setShowMean] = useState(false)
  const [showMedian, setShowMedian] = useState(true)

  const toggleIndicator = useCallback((id: string) => {
    setActiveIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const toggleGroup = useCallback((group: IndicatorGroup) => {
    setActiveIds(prev => {
      const next = new Set(prev)
      const allActive = group.ids.every(id => next.has(id))
      for (const id of group.ids) {
        if (allActive) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }, [])

  const activeArray = useMemo(() => [...activeIds], [activeIds])
  const { data, means, medians } = useMemo(
    () => aggregateMonthlyTrends(facilities, activeArray),
    [facilities, activeArray]
  )

  const outlierMarkers = useMemo(() => {
    const markers: { month: string; value: number; indicatorId: string; severity: string }[] = []
    for (const o of outliers) {
      if (!activeIds.has(o.indicatorId)) continue
      markers.push({ month: o.monthLabel, value: o.value, indicatorId: o.indicatorId, severity: o.severity })
    }
    return markers
  }, [outliers, activeIds])

  const trendSummary = useMemo(() => {
    return activeArray.map(id => {
      const ind = INDICATORS.find(i => i.id === id)
      const vals = data.map(d => d[id]).filter((v): v is number => v != null && typeof v === 'number')
      const outlierCount = outliers.filter(o => o.indicatorId === id).length
      return {
        id,
        name: ind?.shortName ?? id,
        unit: ind?.unit ?? '',
        mean: means[id] ?? 0,
        median: medians[id] ?? 0,
        min: vals.length > 0 ? Math.min(...vals) : 0,
        max: vals.length > 0 ? Math.max(...vals) : 0,
        months: vals.length,
        outliers: outlierCount,
      }
    })
  }, [activeArray, data, means, medians, outliers])

  if (facilities.length === 0) {
    return (
      <div className="mt-6 rounded-lg border border-border p-8 text-center text-sm text-muted">
        No facility data available. Connect to KoboToolbox to see monthly trends.
      </div>
    )
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Indicator selector */}
      <SectionCard title="Indicator Selection" subtitle="Choose indicators to compare on the trend chart">
        <div className="flex flex-wrap gap-4">
          {INDICATOR_GROUPS.map(group => (
            <div key={group.label}>
              <button
                onClick={() => toggleGroup(group)}
                className="text-[10px] font-semibold uppercase tracking-wider text-muted hover:text-ink mb-1.5 block"
              >
                {group.label}
              </button>
              <div className="flex flex-wrap gap-1.5">
                {group.ids.map((id, i) => {
                  const ind = INDICATORS.find(ind => ind.id === id)
                  const active = activeIds.has(id)
                  return (
                    <button
                      key={id}
                      onClick={() => toggleIndicator(id)}
                      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                        active
                          ? 'border-transparent text-white shadow-sm'
                          : 'border-border bg-white text-muted hover:border-primary/30'
                      }`}
                      style={active ? { backgroundColor: group.color[i] } : undefined}
                    >
                      {ind?.shortName ?? id}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-4 border-t border-border/50 pt-3">
          <label className="flex items-center gap-1.5 text-[11px] text-muted cursor-pointer">
            <input type="checkbox" checked={showMean} onChange={e => setShowMean(e.target.checked)} className="rounded" />
            Show mean
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-muted cursor-pointer">
            <input type="checkbox" checked={showMedian} onChange={e => setShowMedian(e.target.checked)} className="rounded" />
            Show median
          </label>
        </div>
      </SectionCard>

      {/* Combined line chart */}
      <SectionCard title="Monthly Trend Comparison" subtitle={`${activeArray.length} indicator(s) — average across ${facilities.length} facilities`}>
        <div style={{ height: 500 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
                formatter={(value: number, name: string) => {
                  const ind = INDICATORS.find(i => i.id === name)
                  return [value, ind?.shortName ?? name]
                }}
              />
              <Legend
                verticalAlign="top"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                formatter={(value: string) => {
                  const ind = INDICATORS.find(i => i.id === value)
                  return ind?.shortName ?? value
                }}
              />
              {activeArray.map(id => (
                <Line
                  key={id}
                  type="monotone"
                  dataKey={id}
                  stroke={getIndicatorColor(id)}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              ))}
              {showMean && activeArray.map(id => (
                means[id] != null ? (
                  <ReferenceLine
                    key={`mean-${id}`}
                    y={means[id]}
                    stroke={getIndicatorColor(id)}
                    strokeDasharray="6 4"
                    strokeOpacity={0.5}
                  />
                ) : null
              ))}
              {showMedian && activeArray.map(id => (
                medians[id] != null ? (
                  <ReferenceLine
                    key={`med-${id}`}
                    y={medians[id]}
                    stroke={getIndicatorColor(id)}
                    strokeDasharray="2 2"
                    strokeOpacity={0.4}
                  />
                ) : null
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      {/* Trend summary table */}
      {trendSummary.length > 0 && (
        <SectionCard title="Trend Summary" subtitle="Per-indicator statistics across available months">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3">Indicator</th>
                  <th className="pb-2 pr-3">Unit</th>
                  <th className="pb-2 pr-3 text-right">Mean</th>
                  <th className="pb-2 pr-3 text-right">Median</th>
                  <th className="pb-2 pr-3 text-right">Min</th>
                  <th className="pb-2 pr-3 text-right">Max</th>
                  <th className="pb-2 pr-3 text-right">Months</th>
                  <th className="pb-2 text-right">Outliers</th>
                </tr>
              </thead>
              <tbody>
                {trendSummary.map(row => (
                  <tr key={row.id} className="border-b border-border/50">
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-2">
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getIndicatorColor(row.id) }} />
                        <span className="font-medium">{row.name}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-muted">{row.unit}</td>
                    <td className="py-2 pr-3 text-right">{row.mean}</td>
                    <td className="py-2 pr-3 text-right">{row.median}</td>
                    <td className="py-2 pr-3 text-right text-muted">{row.min}</td>
                    <td className="py-2 pr-3 text-right text-muted">{row.max}</td>
                    <td className="py-2 pr-3 text-right">{row.months}</td>
                    <td className="py-2 text-right">
                      {row.outliers > 0 ? (
                        <span className="badge-warning">{row.outliers}</span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  )
}

/* ─── Flag Table with Drill-down ─── */

function FlagTable({ flags }: { flags: QualityFlag[] }) {
  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [selectedFlag, setSelectedFlag] = useState<QualityFlag | null>(null)
  const filtered = severityFilter === 'all' ? flags : flags.filter(f => f.severity === severityFilter)

  return (
    <>
      <SectionCard title="Quality Flag Log" subtitle={`${filtered.length} of ${flags.length} flags shown`}>
        <div className="mb-3 flex gap-2">
          {['all', 'critical', 'warning', 'info'].map(s => (
            <button key={s} onClick={() => setSeverityFilter(s)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                severityFilter === s ? 'bg-primary text-white' : 'bg-pale-blue text-muted hover:text-ink'
              }`}>
              {s === 'all' ? `All (${flags.length})` : `${s.charAt(0).toUpperCase() + s.slice(1)} (${flags.filter(f => f.severity === s).length})`}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b text-left text-muted">
                <th className="pb-2 pr-3">Rule</th>
                <th className="pb-2 pr-3">Severity</th>
                <th className="pb-2 pr-3">Facility</th>
                <th className="pb-2 pr-3">LGA</th>
                <th className="pb-2 pr-3">Month</th>
                <th className="pb-2 pr-3">Value</th>
                <th className="pb-2">Explanation</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 100).map(f => (
                <tr
                  key={f.id}
                  className="border-b border-border/50 cursor-pointer hover:bg-pale-blue/40 transition-colors"
                  onClick={() => setSelectedFlag(f)}
                >
                  <td className="py-2 pr-3"><span className="font-mono text-[10px]">{f.ruleId}</span></td>
                  <td className="py-2 pr-3"><span className={SEVERITY_BADGE[f.severity]}>{f.severity}</span></td>
                  <td className="py-2 pr-3 font-medium">{f.facilityName}</td>
                  <td className="py-2 pr-3 text-muted">{getLgaLabel(f.lga)}</td>
                  <td className="py-2 pr-3 text-muted">{f.monthLabel ?? '—'}</td>
                  <td className="py-2 pr-3 text-muted">{f.value != null ? String(f.value) : '—'}</td>
                  <td className="py-2 text-muted max-w-xs truncate" title={f.explanation}>{f.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 100 && (
          <p className="mt-2 text-[10px] text-muted text-center">Showing first 100 of {filtered.length} flags</p>
        )}
      </SectionCard>

      {/* Drill-down panel */}
      {selectedFlag && (
        <FlagDetailPanel flag={selectedFlag} allFlags={flags} onClose={() => setSelectedFlag(null)} />
      )}
    </>
  )
}

function FlagDetailPanel({ flag, allFlags, onClose }: { flag: QualityFlag; allFlags: QualityFlag[]; onClose: () => void }) {
  const facilityFlags = allFlags.filter(f => f.facilityCode === flag.facilityCode)
  const sameFacility = facilityFlags.filter(f => f.id !== flag.id)

  return (
    <div className="mt-4 rounded-xl border border-primary/30 bg-white shadow-lg overflow-hidden">
      <div className="flex items-center justify-between bg-pale-blue px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">{flag.facilityName}</h3>
          <p className="text-[11px] text-muted">{getLgaLabel(flag.lga)} &middot; {flag.state} &middot; {flag.team}</p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/60 text-muted">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Selected flag detail */}
        <div className="rounded-lg border border-border/60 p-3">
          <div className="flex items-start justify-between">
            <div>
              <span className="font-mono text-[10px] text-muted mr-2">{flag.ruleId}</span>
              <span className={SEVERITY_BADGE[flag.severity]}>{flag.severity}</span>
            </div>
            {flag.monthLabel && <span className="text-[11px] text-muted">{flag.monthLabel}</span>}
          </div>
          <p className="mt-2 text-xs text-ink">{flag.explanation}</p>
          {flag.expected != null && (
            <div className="mt-2 flex gap-4 text-[11px]">
              <span>Observed: <strong>{flag.value}</strong></span>
              <span>Expected: <strong>{flag.expected}</strong></span>
              {flag.deviation != null && <span>Deviation: <strong>{flag.deviation}%</strong></span>}
            </div>
          )}
          <div className="mt-2 rounded bg-blue-50 px-3 py-2">
            <p className="text-[11px] text-blue-800"><strong>Recommendation:</strong> {flag.recommendation}</p>
          </div>
        </div>

        {/* Other flags for same facility */}
        {sameFacility.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold text-muted mb-2">
              {sameFacility.length} other flag{sameFacility.length !== 1 ? 's' : ''} for this facility
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {sameFacility.map(f => (
                <div key={f.id} className="flex items-center gap-2 rounded border border-border/40 px-2.5 py-1.5 text-[11px]">
                  <span className="font-mono text-[10px] text-muted">{f.ruleId}</span>
                  <span className={SEVERITY_BADGE[f.severity]}>{f.severity}</span>
                  <span className="flex-1 truncate text-muted">{f.explanation}</span>
                  {f.monthLabel && <span className="text-muted">{f.monthLabel}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Outlier Table ─── */

function OutlierTable({ outliers }: { outliers: OutlierResult[] }) {
  return (
    <SectionCard title="Outlier Detail" subtitle={`${outliers.length} outlier facility-months detected`}>
      <div className="overflow-x-auto max-h-96">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b text-left text-muted">
              <th className="pb-2 pr-3">Severity</th>
              <th className="pb-2 pr-3">Indicator</th>
              <th className="pb-2 pr-3">Facility</th>
              <th className="pb-2 pr-3">LGA</th>
              <th className="pb-2 pr-3">Month</th>
              <th className="pb-2 pr-3 text-right">Value</th>
              <th className="pb-2 pr-3 text-right">Median</th>
              <th className="pb-2 pr-3 text-right">Mod. Z</th>
              <th className="pb-2 text-right">N</th>
            </tr>
          </thead>
          <tbody>
            {outliers.slice(0, 100).map((o, i) => {
              const ind = INDICATORS.find(ind => ind.id === o.indicatorId)
              return (
                <tr key={`${o.facilityCode}-${o.indicatorId}-${o.monthIdx}-${i}`} className="border-b border-border/50">
                  <td className="py-2 pr-3">
                    <span className={o.severity === 'high' ? 'badge-danger' : o.severity === 'warning' ? 'badge-warning' : 'badge-info'}>
                      {o.severity}
                    </span>
                  </td>
                  <td className="py-2 pr-3 font-medium">{ind?.shortName ?? o.indicatorId}</td>
                  <td className="py-2 pr-3">{o.facilityName}</td>
                  <td className="py-2 pr-3 text-muted">{getLgaLabel(o.lga)}</td>
                  <td className="py-2 pr-3 text-muted">{o.monthLabel}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{o.value}</td>
                  <td className="py-2 pr-3 text-right text-muted">{o.median.toFixed(1)}</td>
                  <td className="py-2 pr-3 text-right">
                    <span className={o.modifiedZScore != null && Math.abs(o.modifiedZScore) > 5 ? 'text-red-600 font-semibold' : 'text-amber-600'}>
                      {o.modifiedZScore != null ? o.modifiedZScore.toFixed(2) : '—'}
                    </span>
                  </td>
                  <td className="py-2 text-right text-muted">{o.n}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  )
}

/* ─── RUTF Analysis Tab ─── */

interface RutfMonthPoint {
  month: string
  monthIdx: number
  received: number | null
  dispensed: number | null
  admissions: number | null
  ratio: number | null
}

function RutfAnalysisTab({ facilities }: { facilities: FacilityRecord[] }) {
  const stats = useMemo(() => {
    let totalRec = 0
    let totalDisp = 0
    let totalAdm = 0
    let stockoutMonths = 0
    let totalMonthsWithData = 0
    let facilitiesWithRutf = 0

    const monthMap = new Map<number, { label: string; rec: number; disp: number; adm: number; count: number }>()

    const facilityRows: {
      name: string; lga: string; state: string; team: string
      received: number; dispensed: number; ratio: number | null
      admissions: number; stockoutMonths: number; monthsWithData: number
    }[] = []

    for (const f of facilities) {
      let fRec = 0, fDisp = 0, fAdm = 0, fStock = 0, fMonths = 0
      let hasAnyRutf = false

      for (const m of f.monthlyData) {
        const rec = m.m_rrec
        const disp = m.m_rdisp
        const adm = m.m_new

        if (rec != null || disp != null) {
          hasAnyRutf = true
          fMonths++
          totalMonthsWithData++
          if (rec != null) { fRec += rec; totalRec += rec }
          if (disp != null) { fDisp += disp; totalDisp += disp }
          if (adm != null) { fAdm += adm; totalAdm += adm }
          if (m.m_stock === 'yes') { fStock++; stockoutMonths++ }

          let entry = monthMap.get(m.m_idx)
          if (!entry) {
            entry = { label: m.m_label, rec: 0, disp: 0, adm: 0, count: 0 }
            monthMap.set(m.m_idx, entry)
          }
          if (rec != null) entry.rec += rec
          if (disp != null) entry.disp += disp
          if (adm != null) entry.adm += adm
          entry.count++
        }
      }

      if (hasAnyRutf) {
        facilitiesWithRutf++
        facilityRows.push({
          name: f.pre_fname,
          lga: getLgaLabel(f.a_lga),
          state: getStateLabel(f.a_state),
          team: f.a_team,
          received: fRec,
          dispensed: fDisp,
          ratio: fRec > 0 ? parseFloat((fDisp / fRec).toFixed(2)) : null,
          admissions: fAdm,
          stockoutMonths: fStock,
          monthsWithData: fMonths,
        })
      }
    }

    facilityRows.sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))

    const sorted = [...monthMap.entries()].sort((a, b) => a[0] - b[0])
    const monthlyData: RutfMonthPoint[] = sorted.map(([idx, e]) => ({
      month: e.label,
      monthIdx: idx,
      received: e.count > 0 ? Math.round(e.rec / e.count) : null,
      dispensed: e.count > 0 ? Math.round(e.disp / e.count) : null,
      admissions: e.count > 0 ? Math.round(e.adm / e.count) : null,
      ratio: e.rec > 0 ? parseFloat((e.disp / e.rec).toFixed(2)) : null,
    }))

    const overallRatio = totalRec > 0 ? parseFloat((totalDisp / totalRec).toFixed(2)) : null
    const sachetsPerAdm = totalAdm > 0 ? parseFloat((totalDisp / totalAdm).toFixed(1)) : null

    return {
      totalRec, totalDisp, totalAdm, stockoutMonths, totalMonthsWithData,
      facilitiesWithRutf, overallRatio, sachetsPerAdm,
      monthlyData, facilityRows,
    }
  }, [facilities])

  const stockoutFacilities = useMemo(() =>
    facilities.filter(f => (f.c_stock_months ?? 0) > 0).map(f => ({
      name: f.pre_fname,
      lga: getLgaLabel(f.a_lga),
      state: getStateLabel(f.a_state),
      team: f.a_team,
      stockoutMonths: f.c_stock_months ?? 0,
      totalReceived: f.c_rrec_m,
      totalDispensed: f.c_rdisp_m,
    })).sort((a, b) => b.stockoutMonths - a.stockoutMonths)
  , [facilities])

  const highDispenseRatio = useMemo(() =>
    stats.facilityRows.filter(f => f.ratio != null && f.ratio > 1.2)
  , [stats.facilityRows])

  if (stats.facilitiesWithRutf === 0) {
    return (
      <div className="mt-6 rounded-lg border border-border p-8 text-center text-sm text-muted">
        No RUTF data available yet. RUTF fields (received &amp; dispensed) will appear as facilities submit updated forms.
      </div>
    )
  }

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-7">
        <KpiCard title="Facilities with RUTF Data" value={stats.facilitiesWithRutf} subtitle={`of ${facilities.length}`} />
        <KpiCard title="Total Received" value={stats.totalRec.toLocaleString()} subtitle="sachets" />
        <KpiCard title="Total Dispensed" value={stats.totalDisp.toLocaleString()} subtitle="sachets" />
        <KpiCard title="Dispense Ratio" value={stats.overallRatio ?? '—'} subtitle="dispensed / received" color={stats.overallRatio != null && stats.overallRatio > 1.2 ? 'warning' : 'default'} />
        <KpiCard title="Sachets / Admission" value={stats.sachetsPerAdm ?? '—'} subtitle="avg consumption" />
        <KpiCard title="Stockout Months" value={stats.stockoutMonths} subtitle={`across ${stockoutFacilities.length} facilities`} color={stats.stockoutMonths > 0 ? 'danger' : 'default'} />
        <KpiCard title="Months with Data" value={stats.totalMonthsWithData} subtitle="facility-months" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <SectionCard title="RUTF Received vs Dispensed" subtitle="Average per facility by month">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.monthlyData} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={45} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="received" stroke="#7C3AED" strokeWidth={2} dot={{ r: 3 }} name="Received" connectNulls />
                <Line type="monotone" dataKey="dispensed" stroke="#A78BFA" strokeWidth={2} dot={{ r: 3 }} name="Dispensed" connectNulls />
                <Line type="monotone" dataKey="admissions" stroke="#3678B9" strokeWidth={1.5} dot={{ r: 2 }} strokeDasharray="5 3" name="Admissions" connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Dispense Ratio Trend" subtitle="Dispensed / Received by month (1.0 = balanced)">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthlyData} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={45} />
                <YAxis tick={{ fontSize: 10 }} domain={[0, 'auto']} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <ReferenceLine y={1} stroke="#059669" strokeDasharray="4 4" label={{ value: '1.0', fontSize: 10, fill: '#059669' }} />
                <Bar dataKey="ratio" fill="#7C3AED" name="Dispense Ratio" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {highDispenseRatio.length > 0 && (
        <div className="mt-6">
          <SectionCard title="High Dispense Ratio Facilities" subtitle={`${highDispenseRatio.length} facilities dispensing more than received (ratio > 1.2)`}>
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">Facility</th>
                    <th className="pb-2 pr-3">LGA</th>
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3 text-right">Received</th>
                    <th className="pb-2 pr-3 text-right">Dispensed</th>
                    <th className="pb-2 pr-3 text-right">Ratio</th>
                    <th className="pb-2">Team</th>
                  </tr>
                </thead>
                <tbody>
                  {highDispenseRatio.map((f, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{f.name}</td>
                      <td className="py-2 pr-3 text-muted">{f.lga}</td>
                      <td className="py-2 pr-3 text-muted">{f.state}</td>
                      <td className="py-2 pr-3 text-right">{f.received.toLocaleString()}</td>
                      <td className="py-2 pr-3 text-right">{f.dispensed.toLocaleString()}</td>
                      <td className="py-2 pr-3 text-right font-semibold text-danger">{f.ratio?.toFixed(2)}</td>
                      <td className="py-2 text-muted">{f.team}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {stockoutFacilities.length > 0 && (
        <div className="mt-6">
          <SectionCard title="RUTF Stockout Facilities" subtitle={`${stockoutFacilities.length} facilities reported at least one stockout month`}>
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">Facility</th>
                    <th className="pb-2 pr-3">LGA</th>
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3 text-right">Stockout Months</th>
                    <th className="pb-2 pr-3 text-right">Total Received</th>
                    <th className="pb-2 pr-3 text-right">Total Dispensed</th>
                    <th className="pb-2">Team</th>
                  </tr>
                </thead>
                <tbody>
                  {stockoutFacilities.map((f, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{f.name}</td>
                      <td className="py-2 pr-3 text-muted">{f.lga}</td>
                      <td className="py-2 pr-3 text-muted">{f.state}</td>
                      <td className="py-2 pr-3 text-right font-semibold text-danger">{f.stockoutMonths}</td>
                      <td className="py-2 pr-3 text-right">{f.totalReceived?.toLocaleString() ?? '—'}</td>
                      <td className="py-2 pr-3 text-right">{f.totalDispensed?.toLocaleString() ?? '—'}</td>
                      <td className="py-2 text-muted">{f.team}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      <div className="mt-6">
        <SectionCard title="Facility RUTF Summary" subtitle={`${stats.facilityRows.length} facilities with RUTF data, sorted by dispense ratio`}>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3">Facility</th>
                  <th className="pb-2 pr-3">LGA</th>
                  <th className="pb-2 pr-3">State</th>
                  <th className="pb-2 pr-3 text-right">Received</th>
                  <th className="pb-2 pr-3 text-right">Dispensed</th>
                  <th className="pb-2 pr-3 text-right">Ratio</th>
                  <th className="pb-2 pr-3 text-right">Admissions</th>
                  <th className="pb-2 pr-3 text-right">Stockouts</th>
                  <th className="pb-2 pr-3 text-right">Months</th>
                  <th className="pb-2">Team</th>
                </tr>
              </thead>
              <tbody>
                {stats.facilityRows.map((f, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-2 pr-3 font-medium">{f.name}</td>
                    <td className="py-2 pr-3 text-muted">{f.lga}</td>
                    <td className="py-2 pr-3 text-muted">{f.state}</td>
                    <td className="py-2 pr-3 text-right">{f.received.toLocaleString()}</td>
                    <td className="py-2 pr-3 text-right">{f.dispensed.toLocaleString()}</td>
                    <td className="py-2 pr-3 text-right font-medium">
                      <span className={f.ratio != null && f.ratio > 1.2 ? 'text-danger' : f.ratio != null && f.ratio < 0.5 ? 'text-amber-600' : ''}>
                        {f.ratio?.toFixed(2) ?? '—'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">{f.admissions}</td>
                    <td className="py-2 pr-3 text-right">
                      {f.stockoutMonths > 0 ? (
                        <span className="text-danger font-semibold">{f.stockoutMonths}</span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-right text-muted">{f.monthsWithData}</td>
                    <td className="py-2 text-muted">{f.team}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </>
  )
}

/* ─── Data Availability Tab ─── */

const MONTH_LABELS = Array.from({ length: 24 }, (_, i) => {
  const d = new Date(2024, 8 + i)
  return d.toLocaleDateString('en', { month: 'short', year: '2-digit' })
})

const AVAIL_COLORS = { yes: '#059669', partial: '#D97706', no: '#DC2626' }

function DataAvailabilityTab({ facilities }: { facilities: FacilityRecord[] }) {
  const stats = useMemo(() => {
    let totalSlots = 0
    let yesSlots = 0
    let partialSlots = 0
    let noSlots = 0
    let fullCoverage = 0
    let zeroCoverage = 0

    const byMonth = Array.from({ length: 24 }, () => ({ yes: 0, partial: 0, no: 0, total: 0 }))

    const facilityRows: {
      name: string; lga: string; lgaCode: string; state: string
      yes: number; partial: number; no: number; total: number; pct: number
    }[] = []

    for (const f of facilities) {
      const lookup = new Map(f.monthlyData.map(m => [m.m_idx, m.m_avail]))
      let fy = 0, fp = 0, fn = 0
      for (let i = 0; i < 24; i++) {
        totalSlots++
        const avail = lookup.get(i + 1) ?? lookup.get(i) ?? 'no'
        if (avail === 'yes') { yesSlots++; fy++; byMonth[i].yes++ }
        else if (avail === 'partial') { partialSlots++; fp++; byMonth[i].partial++ }
        else { noSlots++; fn++; byMonth[i].no++ }
        byMonth[i].total++
      }
      const total = fy + fp + fn
      if (fy === 24) fullCoverage++
      if (fy === 0 && fp === 0) zeroCoverage++
      facilityRows.push({
        name: f.pre_fname,
        lga: getLgaLabel(f.a_lga),
        lgaCode: f.a_lga,
        state: getStateLabel(f.a_state),
        yes: fy, partial: fp, no: fn, total,
        pct: total > 0 ? Math.round((fy + fp * 0.5) / total * 100) : 0,
      })
    }
    facilityRows.sort((a, b) => a.pct - b.pct)

    const lgaMap = new Map<string, { label: string; state: string; yes: number; partial: number; no: number; count: number }>()
    for (const row of facilityRows) {
      let entry = lgaMap.get(row.lgaCode)
      if (!entry) {
        entry = { label: row.lga, state: row.state, yes: 0, partial: 0, no: 0, count: 0 }
        lgaMap.set(row.lgaCode, entry)
      }
      entry.yes += row.yes
      entry.partial += row.partial
      entry.no += row.no
      entry.count++
    }
    const lgaRows = [...lgaMap.values()]
      .map(e => ({
        ...e,
        total: e.yes + e.partial + e.no,
        pct: (e.yes + e.partial + e.no) > 0 ? Math.round((e.yes + e.partial * 0.5) / (e.yes + e.partial + e.no) * 100) : 0,
      }))
      .sort((a, b) => a.pct - b.pct)

    const overallPct = totalSlots > 0 ? Math.round((yesSlots + partialSlots * 0.5) / totalSlots * 100) : 0

    const donut = [
      { name: 'Available', value: yesSlots, color: AVAIL_COLORS.yes },
      { name: 'Partial', value: partialSlots, color: AVAIL_COLORS.partial },
      { name: 'Missing', value: noSlots, color: AVAIL_COLORS.no },
    ]

    return { totalSlots, yesSlots, partialSlots, noSlots, fullCoverage, zeroCoverage, overallPct, donut, byMonth, facilityRows, lgaRows }
  }, [facilities])

  const [view, setView] = useState<'facility' | 'lga'>('facility')

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <KpiCard title="Facility-Months" value={stats.totalSlots.toLocaleString()} subtitle={`${facilities.length} × 24 months`} />
        <KpiCard title="Available" value={stats.yesSlots.toLocaleString()} subtitle={`${Math.round(stats.yesSlots / stats.totalSlots * 100)}%`} color="success" />
        <KpiCard title="Partial" value={stats.partialSlots.toLocaleString()} subtitle={`${Math.round(stats.partialSlots / stats.totalSlots * 100)}%`} color="warning" />
        <KpiCard title="Missing" value={stats.noSlots.toLocaleString()} subtitle={`${Math.round(stats.noSlots / stats.totalSlots * 100)}%`} color="danger" />
        <KpiCard title="Full Coverage" value={stats.fullCoverage} subtitle={`of ${facilities.length} facilities`} color="success" />
        <KpiCard title="Zero Coverage" value={stats.zeroCoverage} subtitle="No months available" color={stats.zeroCoverage > 0 ? 'danger' : 'default'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Donut */}
        <SectionCard title="Register Availability" subtitle={`Overall weighted score: ${stats.overallPct}%`}>
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.donut}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                  fontSize={10}
                >
                  {stats.donut.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-6 text-xs mt-2">
            {stats.donut.map(d => (
              <span key={d.name} className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.name}: {d.value.toLocaleString()}
              </span>
            ))}
          </div>
        </SectionCard>

        {/* Monthly availability stacked bar */}
        <SectionCard title="Availability by Month" subtitle="Sep 2024 – Aug 2026 across all facilities">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byMonth.map((m, i) => ({ month: MONTH_LABELS[i], ...m }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                <XAxis dataKey="month" tick={{ fontSize: 8 }} interval={1} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="yes" stackId="a" fill={AVAIL_COLORS.yes} name="Available" />
                <Bar dataKey="partial" stackId="a" fill={AVAIL_COLORS.partial} name="Partial" />
                <Bar dataKey="no" stackId="a" fill={AVAIL_COLORS.no} name="Missing" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Heatmap */}
      <div className="mt-6">
        <SectionCard title="Coverage Heatmap" subtitle="Each row is a facility; each column is a month. Green = available, yellow = partial, red = missing.">
          <div className="overflow-x-auto max-h-[500px]">
            <table className="text-[9px] border-collapse">
              <thead className="sticky top-0 bg-white z-10">
                <tr>
                  <th className="text-left pr-2 pb-1 min-w-[120px] font-medium text-muted">Facility</th>
                  {MONTH_LABELS.map((m, i) => (
                    <th key={i} className="pb-1 px-px font-normal text-muted text-center whitespace-nowrap" style={{ writingMode: 'vertical-rl', height: 50 }}>
                      {m}
                    </th>
                  ))}
                  <th className="pl-2 pb-1 text-right font-medium text-muted">Score</th>
                </tr>
              </thead>
              <tbody>
                {facilities.map(f => {
                  const lookup = new Map(f.monthlyData.map(m => [m.m_idx, m.m_avail]))
                  let yes = 0, partial = 0
                  for (let i = 0; i < 24; i++) {
                    const a = lookup.get(i + 1) ?? lookup.get(i) ?? 'no'
                    if (a === 'yes') yes++
                    else if (a === 'partial') partial++
                  }
                  const pct = Math.round((yes + partial * 0.5) / 24 * 100)
                  return (
                    <tr key={f._uuid} className="border-b border-border/30">
                      <td className="pr-2 py-px truncate max-w-[140px] font-medium" title={f.pre_fname}>{f.pre_fname}</td>
                      {Array.from({ length: 24 }, (_, i) => {
                        const avail = lookup.get(i + 1) ?? lookup.get(i) ?? 'no'
                        return (
                          <td key={i} className="px-px py-px">
                            <div
                              className="w-3 h-3 rounded-sm mx-auto"
                              style={{ backgroundColor: AVAIL_COLORS[avail] }}
                              title={`${MONTH_LABELS[i]}: ${avail}`}
                            />
                          </td>
                        )
                      })}
                      <td className="pl-2 py-px text-right font-medium">{pct}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Facility / LGA table toggle */}
      <div className="mt-6">
        <SectionCard
          title={view === 'facility' ? 'Facility-Level Availability' : 'LGA-Level Availability'}
          subtitle={view === 'facility' ? `${stats.facilityRows.length} facilities sorted by coverage (lowest first)` : `${stats.lgaRows.length} LGAs sorted by coverage`}
        >
          <div className="flex gap-2 mb-4">
            <button onClick={() => setView('facility')} className={view === 'facility' ? 'tab-btn tab-btn-active' : 'tab-btn'}>By Facility</button>
            <button onClick={() => setView('lga')} className={view === 'lga' ? 'tab-btn tab-btn-active' : 'tab-btn'}>By LGA</button>
          </div>

          {view === 'facility' ? (
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">Facility</th>
                    <th className="pb-2 pr-3">LGA</th>
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3 text-right">Available</th>
                    <th className="pb-2 pr-3 text-right">Partial</th>
                    <th className="pb-2 pr-3 text-right">Missing</th>
                    <th className="pb-2 pr-3 text-right">Score</th>
                    <th className="pb-2 w-32">Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.facilityRows.map((r, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{r.name}</td>
                      <td className="py-2 pr-3 text-muted">{r.lga}</td>
                      <td className="py-2 pr-3 text-muted">{r.state}</td>
                      <td className="py-2 pr-3 text-right text-success">{r.yes}</td>
                      <td className="py-2 pr-3 text-right text-warning">{r.partial}</td>
                      <td className="py-2 pr-3 text-right text-danger">{r.no}</td>
                      <td className="py-2 pr-3 text-right font-semibold">{r.pct}%</td>
                      <td className="py-2">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                          <div className="h-full bg-success" style={{ width: `${r.yes / 24 * 100}%` }} />
                          <div className="h-full bg-warning" style={{ width: `${r.partial / 24 * 100}%` }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">LGA</th>
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3 text-right">Facilities</th>
                    <th className="pb-2 pr-3 text-right">Available</th>
                    <th className="pb-2 pr-3 text-right">Partial</th>
                    <th className="pb-2 pr-3 text-right">Missing</th>
                    <th className="pb-2 pr-3 text-right">Score</th>
                    <th className="pb-2 w-32">Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.lgaRows.map((r, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{r.label}</td>
                      <td className="py-2 pr-3 text-muted">{r.state}</td>
                      <td className="py-2 pr-3 text-right">{r.count}</td>
                      <td className="py-2 pr-3 text-right text-success">{r.yes}</td>
                      <td className="py-2 pr-3 text-right text-warning">{r.partial}</td>
                      <td className="py-2 pr-3 text-right text-danger">{r.no}</td>
                      <td className="py-2 pr-3 text-right font-semibold">{r.pct}%</td>
                      <td className="py-2">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                          <div className="h-full bg-success" style={{ width: `${r.yes / r.total * 100}%` }} />
                          <div className="h-full bg-warning" style={{ width: `${r.partial / r.total * 100}%` }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  )
}
