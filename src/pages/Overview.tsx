import { useMemo } from 'react'
import { Building2, Users, CheckCircle, AlertTriangle, TrendingUp, Package } from 'lucide-react'
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts'
import { PageHeader, KpiCard, SectionCard } from '@/components/ui'
import { ChartTooltip, DrilldownPanel, useChartDrilldown, computeCountDrilldown } from '@/components/charts'
import { useStore } from '@/store'
import { SAMPLING_TARGETS, CAREGIVER_TARGET_PER_FACILITY, getLgaLabel } from '@/config/geo'
import {
  completedFacilities, completionRate, completedCaregiverInterviews,
  caregiverTarget, caregiverAchievement, facilitiesRequiringFollowUp,
  dataQualityFlags, countByOutcome,
} from '@/analytics/indicators'
import { stockCardHeadlineIndicators } from '@/analytics/stockCardAnalytics'
import { scheduleChartData, stateScheduleProgress, lgaScheduleProgress } from '@/data/fieldSchedule'

const OUTCOME_COLORS: Record<string, string> = {
  completed: '#059669',
  partial: '#D97706',
  closed: '#DC2626',
  not_sam_site: '#94A3B8',
  inaccessible: '#6366F1',
  refused: '#EC4899',
  other: '#64748B',
}
const OUTCOME_LABELS: Record<string, string> = {
  completed: 'Completed',
  partial: 'Partly completed',
  closed: 'Closed',
  not_sam_site: 'Not SAM site',
  inaccessible: 'Inaccessible',
  refused: 'Refused',
  other: 'Other',
}

const STATUS_COLORS = {
  on_track: '#059669',
  slightly_behind: '#D97706',
  behind: '#DC2626',
}
const STATUS_LABELS = {
  on_track: 'On track',
  slightly_behind: 'Slightly behind',
  behind: 'Behind',
}

export default function Overview() {
  const { facilities, caregivers, syncStatus, filters } = useStore()
  const outcomeDrilldown = useChartDrilldown()

  const stateFilter = filters.state
  const target = stateFilter ? SAMPLING_TARGETS[stateFilter].facilities : SAMPLING_TARGETS.total.facilities

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const compRate = useMemo(() => completionRate(facilities, stateFilter ?? undefined), [facilities, stateFilter])
  const cgCompleted = useMemo(() => completedCaregiverInterviews(caregivers), [caregivers])
  const cgTgt = useMemo(() => caregiverTarget(stateFilter ?? undefined), [stateFilter])
  const cgRate = useMemo(() => caregiverAchievement(caregivers, stateFilter ?? undefined), [caregivers, stateFilter])
  const followUp = useMemo(() => facilitiesRequiringFollowUp(facilities), [facilities])
  const dqFlags = useMemo(() => dataQualityFlags(facilities), [facilities])
  const outcomes = useMemo(() => countByOutcome(facilities), [facilities])
  const scHL = useMemo(() => stockCardHeadlineIndicators(facilities), [facilities])
  const scheduleData = useMemo(() => scheduleChartData(facilities), [facilities])
  const stateProgress = useMemo(() => {
    const all = stateScheduleProgress(facilities)
    return stateFilter ? all.filter(s => s.state === stateFilter) : all
  }, [facilities, stateFilter])
  const lgaProgress = useMemo(() => {
    const all = lgaScheduleProgress(facilities)
    return stateFilter ? all.filter(l => l.state === stateFilter) : all
  }, [facilities, stateFilter])
  const visibleStates = stateFilter ? [stateFilter] : (['kano', 'kaduna'] as const)

  const outcomeData = Object.entries(outcomes).map(([key, value]) => ({
    name: OUTCOME_LABELS[key] ?? key,
    value,
    color: OUTCOME_COLORS[key] ?? '#64748B',
  }))

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Executive summary of fieldwork performance, data quality and preliminary findings"
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          title="Facilities Sampled"
          value={target}
          icon={<Building2 size={20} />}
        />
        <KpiCard
          title="Facilities Visited"
          value={facilities.length}
          subtitle={`${new Set(facilities.map(f => f.a_fac)).size} unique`}
          icon={<TrendingUp size={20} />}
        />
        <KpiCard
          title="Completed"
          value={completed.length}
          subtitle={`${(compRate * 100).toFixed(1)}% of target`}
          color="success"
          icon={<CheckCircle size={20} />}
        />
        <KpiCard
          title="Caregiver Interviews"
          value={cgCompleted.length}
          subtitle={`${(cgRate * 100).toFixed(1)}% of ${cgTgt} target`}
          icon={<Users size={20} />}
        />
        <KpiCard
          title="Stock Cards"
          value={scHL.totalCards}
          subtitle={`${scHL.withCardsSighted} facilities`}
          icon={<Package size={20} />}
        />
        <KpiCard
          title="Quality Flags"
          value={dqFlags.total}
          subtitle={`${dqFlags.critical} critical, ${dqFlags.warning} warnings`}
          color={dqFlags.critical > 0 ? 'danger' : 'warning'}
          icon={<AlertTriangle size={20} />}
        />
      </div>

      {/* State Scorecard */}
      <div className="mt-6">
        <SectionCard title="State Scorecard" subtitle="Completed / total target · bar tick = expected by now">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-4 w-28">STATE</th>
                  <th className="pb-2 pr-4">FACILITY ASSESSMENT</th>
                  <th className="pb-2 pr-4 text-right w-16"></th>
                  <th className="pb-2 pr-4">CAREGIVER INTERVIEWS</th>
                  <th className="pb-2 pr-4 text-right w-16"></th>
                  <th className="pb-2 text-right w-20">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {stateProgress.map(sp => {
                  const stateLabel = sp.state === 'kaduna' ? 'Kaduna' : 'Kano'
                  const cgDone = caregivers.filter(c => c.a_state === sp.state && c.c_contact === 'yes' && c.c_consent === 'yes').length
                  const denom = sp.hasSchedule ? sp.dueByNow : sp.target
                  const cgDenom = sp.hasSchedule ? sp.cgDueByNow : sp.cgTarget
                  const facPct = denom > 0 ? Math.round(sp.completed / denom * 100) : 0
                  const cgPct = cgDenom > 0 ? Math.round(cgDone / cgDenom * 100) : 0
                  const completedPct = sp.target > 0 ? Math.min(100, Math.round(sp.completed / sp.target * 100)) : 0
                  const duePct = sp.hasSchedule && sp.target > 0 ? Math.min(100, Math.round(sp.dueByNow / sp.target * 100)) : undefined
                  const cgCompPct = sp.cgTarget > 0 ? Math.min(100, Math.round(cgDone / sp.cgTarget * 100)) : 0
                  const cgDuePct = sp.hasSchedule && sp.cgTarget > 0 ? Math.min(100, Math.round(sp.cgDueByNow / sp.cgTarget * 100)) : undefined
                  const denomLabel = sp.hasSchedule ? 'due' : 'target'
                  return (
                    <tr key={sp.state} className="border-b border-border/50">
                      <td className="py-3 pr-4 font-semibold capitalize">{stateLabel}</td>
                      <td className="py-3 pr-4">
                        <div className="text-xs font-medium mb-1">{sp.completed} / {denom} {denomLabel}</div>
                        <ProgressBar value={completedPct} tick={duePct} />
                      </td>
                      <td className="py-3 pr-4 text-right font-medium">{facPct}%</td>
                      <td className="py-3 pr-4">
                        <div className="text-xs font-medium mb-1">{cgDone} / {cgDenom} {denomLabel}</div>
                        <ProgressBar value={cgCompPct} tick={cgDuePct} />
                      </td>
                      <td className="py-3 pr-4 text-right font-medium">{cgPct}%</td>
                      <td className="py-3 text-right">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[sp.status] }} />
                          {STATUS_LABELS[sp.status]}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Charts row */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Cumulative completion vs plan */}
        <SectionCard title="Facility Assessment" subtitle={stateFilter ? `${stateFilter === 'kaduna' ? 'Kaduna' : 'Kano'} cumulative progress` : 'Cumulative by state · Kaduna has schedule, Kano shows target'}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scheduleData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {(!stateFilter || stateFilter === 'kaduna') && (
                  <Line type="monotone" dataKey="kadunaPlanned" stroke="#94A3B8" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Kaduna Planned" />
                )}
                {(!stateFilter || stateFilter === 'kaduna') && (
                  <Line type="monotone" dataKey="kadunaCompleted" stroke="#3678B9" strokeWidth={2.5} dot={{ r: 4, fill: '#3678B9' }} name="Kaduna Completed" />
                )}
                {(!stateFilter || stateFilter === 'kano') && (
                  <Line type="monotone" dataKey="kanoTarget" stroke="#CBD5E1" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Kano Target" />
                )}
                {(!stateFilter || stateFilter === 'kano') && (
                  <Line type="monotone" dataKey="kanoCompleted" stroke="#65A5DF" strokeWidth={2.5} dot={{ r: 4, fill: '#65A5DF' }} name="Kano Completed" />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Visit outcome distribution */}
        <SectionCard title="Visit Outcomes" subtitle="Distribution of facility visit results">
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={outcomeData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                  fontSize={10}
                  className="cursor-pointer"
                  onClick={(_, idx) => {
                    const entry = outcomeData[idx]
                    if (!entry) return
                    const outcomeKey = Object.entries(OUTCOME_LABELS).find(([, v]) => v === entry.name)?.[0]
                    outcomeDrilldown.pin(computeCountDrilldown(
                      entry.name,
                      facilities,
                      f => f.a_outcome === outcomeKey,
                      'facilities',
                    ))
                  }}
                >
                  {outcomeData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          {outcomeDrilldown.pinned && (
            <DrilldownPanel ref={outcomeDrilldown.panelRef} {...outcomeDrilldown.pinned} onClose={outcomeDrilldown.unpin} />
          )}
        </SectionCard>
      </div>

      {/* LGA Progress with schedule comparison */}
      <div className="mt-6">
        <SectionCard title="LGA Progress vs Schedule" subtitle={`${lgaProgress.filter(l => l.pct >= 100).length} of ${lgaProgress.length} LGAs on track`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3 w-28">LGA</th>
                  <th className="pb-2 pr-3">FACILITY ASSESSMENT</th>
                  <th className="pb-2 pr-3 text-right w-14"></th>
                  <th className="pb-2 text-right w-20">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {lgaProgress
                  .sort((a, b) => a.state.localeCompare(b.state) || getLgaLabel(a.lga).localeCompare(getLgaLabel(b.lga)))
                  .map((lp, idx) => {
                    const sorted = lgaProgress.sort((a, b) => a.state.localeCompare(b.state) || getLgaLabel(a.lga).localeCompare(getLgaLabel(b.lga)))
                    const isFirstOfState = idx === 0 || sorted[idx - 1]?.state !== lp.state
                    const denom = lp.hasSchedule ? lp.dueByNow : lp.target
                    const completedPct = lp.target > 0 ? Math.min(100, Math.round(lp.completed / lp.target * 100)) : 0
                    const duePct = lp.hasSchedule && lp.target > 0 ? Math.min(100, Math.round(lp.dueByNow / lp.target * 100)) : undefined
                    const pct = denom > 0 ? Math.round(lp.completed / denom * 100) : 0
                    return (
                      <tr key={lp.lga} className={`border-b border-border/50 ${isFirstOfState ? 'border-t-2 border-t-border' : ''}`}>
                        <td className="py-2.5 pr-3">
                          <span className={isFirstOfState ? 'font-semibold' : 'pl-3 text-muted'}>
                            {getLgaLabel(lp.lga)}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="text-xs font-medium mb-1">{lp.completed} / {denom} {lp.hasSchedule ? 'due' : 'target'}</div>
                          <ProgressBar value={completedPct} tick={duePct} />
                        </td>
                        <td className="py-2.5 pr-3 text-right font-medium">{pct}%</td>
                        <td className="py-2.5 text-right">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[lp.status] }} />
                            {STATUS_LABELS[lp.status]}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Follow-up and caregivers */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <SectionCard title="Facilities Requiring Follow-up" subtitle={`${followUp.length} facilities need attention`}>
          <div className="max-h-64 overflow-y-auto">
            {followUp.length === 0 ? (
              <p className="text-sm text-muted">No facilities currently require follow-up</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">Facility</th>
                    <th className="pb-2 pr-3">LGA</th>
                    <th className="pb-2 pr-3">Team</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {followUp.slice(0, 10).map(f => (
                    <tr key={f._uuid} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{f.pre_fname}</td>
                      <td className="py-2 pr-3 text-muted">{f.a_lga}</td>
                      <td className="py-2 pr-3 text-muted">{f.a_team}</td>
                      <td className="py-2">
                        <span className={f.a_outcome === 'partial' ? 'badge-warning' : 'badge-danger'}>
                          {f.a_outcome === 'partial' ? 'Partial' : 'Low DQ'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Caregiver Interviews by State">
          <div className="space-y-4">
            {visibleStates.map(state => {
              const stateCg = caregivers.filter(c => c.a_state === state)
              const stateCompleted = stateCg.filter(c => c.c_contact === 'yes' && c.c_consent === 'yes').length
              const stateTarget = SAMPLING_TARGETS[state].facilities * CAREGIVER_TARGET_PER_FACILITY
              const pct = stateTarget > 0 ? (stateCompleted / stateTarget * 100) : 0
              return (
                <div key={state}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium capitalize">{state}</span>
                    <span className="text-muted">{stateCompleted} / {stateTarget} ({pct.toFixed(1)}%)</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </SectionCard>
      </div>

      {/* Sync info */}
      <div className="mt-6 text-xs text-muted text-center">
        Last sync: {syncStatus.lastSync ? new Date(syncStatus.lastSync).toLocaleString() : 'Never'} ·
        {syncStatus.facilityCount} facility submissions · {syncStatus.caregiverCount} caregiver submissions
      </div>
    </div>
  )
}

function ProgressBar({ value, tick }: { value: number; tick?: number }) {
  return (
    <div className="relative h-2.5 rounded-full bg-slate-100 overflow-visible">
      <div
        className="h-full rounded-full bg-primary transition-all"
        style={{ width: `${Math.min(value, 100)}%` }}
      />
      {tick != null && (
        <div
          className="absolute top-[-2px] h-[14px] w-[2px] bg-ink/60 rounded"
          style={{ left: `${Math.min(tick, 100)}%` }}
        />
      )}
    </div>
  )
}
