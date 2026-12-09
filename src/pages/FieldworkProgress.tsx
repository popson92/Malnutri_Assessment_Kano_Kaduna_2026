import { useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, PieChart, Pie, Cell } from 'recharts'
import { PageHeader, KpiCard, SectionCard, StatusBadge } from '@/components/ui'
import { ChartTooltip, DrilldownPanel, useChartDrilldown, computeCountDrilldown } from '@/components/charts'
import { useStore } from '@/store'
import { SAMPLING_TARGETS, getLgaLabel } from '@/config/geo'
import {
  completedFacilities, countByOutcome, replacementCount,
  teamPerformance, completedCaregiverInterviews, caregiverTarget,
  type TeamStats,
} from '@/analytics/indicators'
import { getTeamsForLga } from '@/data/teamRoster'
import { scheduleChartData, lgaScheduleProgress, stateScheduleProgress } from '@/data/fieldSchedule'
import { ChevronDown, ChevronUp, Users, MapPin, Calendar, AlertTriangle } from 'lucide-react'

type Tab = 'progress' | 'teams' | 'caregivers'

const OUTCOME_LABELS: Record<string, string> = {
  completed: 'Completed', partial: 'Partly completed', closed: 'Closed',
  not_sam_site: 'Not SAM site', inaccessible: 'Inaccessible', refused: 'Refused', other: 'Other',
}

const CAT_LABELS: Record<string, string> = {
  main: 'Main (Randomly Selected)', substitute: 'Substitute',
}
const CAT_COLORS = ['#3678B9', '#65A5DF']
const CONTACT_LABELS: Record<string, string> = {
  yes: 'Contacted', untraceable: 'Untraceable', unavailable: 'Unavailable', refused: 'Refused', other: 'Other',
}
const CONTACT_COLORS: Record<string, string> = {
  yes: '#059669', untraceable: '#94A3B8', unavailable: '#D97706', refused: '#DC2626', other: '#64748B',
}

export default function FieldworkProgress() {
  const { facilities, caregivers, filters } = useStore()
  const [tab, setTab] = useState<Tab>('progress')
  const visitDrilldown = useChartDrilldown()
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null)
  const [teamSort, setTeamSort] = useState<{ key: keyof TeamStats; dir: 'asc' | 'desc' }>({ key: 'completed', dir: 'desc' })

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const outcomes = useMemo(() => countByOutcome(facilities), [facilities])
  const scheduleData = useMemo(() => scheduleChartData(facilities), [facilities])
  const replacements = useMemo(() => replacementCount(facilities), [facilities])
  const teams = useMemo(() => teamPerformance(facilities, caregivers), [facilities, caregivers])
  const schedLgaProgress = useMemo(() => lgaScheduleProgress(facilities), [facilities])
  const schedStateProgress = useMemo(() => stateScheduleProgress(facilities), [facilities])

  const target = filters.state ? SAMPLING_TARGETS[filters.state].facilities : SAMPLING_TARGETS.total.facilities
  const remaining = Math.max(0, target - completed.length)
  const partialCount = facilities.filter(f => f.a_outcome === 'partial').length

  const outcomeData = Object.entries(outcomes)
    .filter(([_, v]) => v > 0)
    .map(([key, value]) => ({ name: OUTCOME_LABELS[key] ?? key, value }))
    .sort((a, b) => b.value - a.value)

  const sortedTeams = useMemo(() => {
    const sorted = [...teams]
    sorted.sort((a, b) => {
      const av = a[teamSort.key]
      const bv = b[teamSort.key]
      if (typeof av === 'number' && typeof bv === 'number') {
        return teamSort.dir === 'asc' ? av - bv : bv - av
      }
      return teamSort.dir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av))
    })
    return sorted
  }, [teams, teamSort])

  const kadunaTeams = useMemo(() => sortedTeams.filter(t => t.state === 'kaduna'), [sortedTeams])
  const kanoTeams = useMemo(() => sortedTeams.filter(t => t.state === 'kano'), [sortedTeams])

  const toggleSort = (key: keyof TeamStats) => {
    setTeamSort(prev =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' }
    )
  }


  // Caregiver data
  const cgCompleted = useMemo(() => completedCaregiverInterviews(caregivers), [caregivers])
  const cgTarget = useMemo(() => caregiverTarget(filters.state ?? undefined), [filters.state])

  const catCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const c of caregivers) { counts[c.c_cat] = (counts[c.c_cat] ?? 0) + 1 }
    return Object.entries(counts).map(([key, value]) => ({ name: CAT_LABELS[key] ?? key, value }))
  }, [caregivers])

  const contactCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const c of caregivers) { counts[c.c_contact] = (counts[c.c_contact] ?? 0) + 1 }
    return Object.entries(counts).map(([key, value]) => ({
      name: CONTACT_LABELS[key] ?? key,
      value,
      color: CONTACT_COLORS[key] ?? '#64748B',
    }))
  }, [caregivers])

  const consentRate = useMemo(() => {
    const reached = caregivers.filter(c => c.c_contact === 'yes')
    const consented = reached.filter(c => c.c_consent === 'yes')
    return reached.length > 0 ? (consented.length / reached.length * 100) : 0
  }, [caregivers])

  const barrierCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const c of cgCompleted) {
      if (c.c_bar && c.c_bar !== 'none') { counts[c.c_bar] = (counts[c.c_bar] ?? 0) + 1 }
    }
    return Object.entries(counts).map(([key, value]) => ({ name: key, value })).sort((a, b) => b.value - a.value)
  }, [cgCompleted])

  const attendConfirm = useMemo(() => {
    const responded = cgCompleted.filter(c => c.c_attend != null)
    const yes = responded.filter(c => c.c_attend === 'yes').length
    const no = responded.filter(c => c.c_attend === 'no').length
    return { total: responded.length, yes, no }
  }, [cgCompleted])

  const facilityCoverage = useMemo(() => {
    const facMap = new Map<string, number>()
    for (const c of cgCompleted) { facMap.set(c.a_fac, (facMap.get(c.a_fac) ?? 0) + 1) }
    const counts = [0, 0, 0, 0]
    for (const v of facMap.values()) {
      if (v === 0) counts[0]++
      else if (v === 1) counts[1]++
      else if (v === 2) counts[2]++
      else counts[3]++
    }
    return [
      { name: '0 interviews', value: counts[0] },
      { name: '1 interview', value: counts[1] },
      { name: '2 interviews', value: counts[2] },
      { name: '3+ interviews', value: counts[3] },
    ]
  }, [cgCompleted])

  const SortIcon = ({ col }: { col: keyof TeamStats }) => {
    if (teamSort.key !== col) return null
    return teamSort.dir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
  }

  return (
    <div>
      <PageHeader title="Fieldwork Progress" description="Facility visits, team monitoring, caregiver verification and LGA tracking" />

      <div className="mb-4 flex gap-1 border-b border-border">
        {([
          ['progress', 'Progress'],
          ['teams', 'Team Monitoring'],
          ['caregivers', 'Caregiver Verification'],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? 'tab-btn tab-btn-active' : 'tab-btn'}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'progress' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            <KpiCard title="Target" value={target} />
            <KpiCard title="Visited" value={facilities.length} />
            <KpiCard title="Completed" value={completed.length} color="success" />
            <KpiCard title="Partly Completed" value={partialCount} color="warning" />
            <KpiCard title="Remaining" value={remaining} />
            <KpiCard title="Replacements" value={replacements} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Cumulative Completion vs Plan" subtitle="Kaduna has schedule · Kano shows flat target">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scheduleData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="kadunaPlanned" stroke="#94A3B8" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Kaduna Planned" />
                    <Line type="monotone" dataKey="kadunaCompleted" stroke="#3678B9" strokeWidth={2.5} dot={{ r: 4, fill: '#3678B9' }} name="Kaduna Completed" />
                    <Line type="monotone" dataKey="kanoTarget" stroke="#CBD5E1" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Kano Target" />
                    <Line type="monotone" dataKey="kanoCompleted" stroke="#65A5DF" strokeWidth={2.5} dot={{ r: 4, fill: '#65A5DF' }} name="Kano Completed" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Visit Outcomes">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={outcomeData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar
                      dataKey="value"
                      fill="#65A5DF"
                      radius={[0, 4, 4, 0]}
                      name="Facilities"
                      className="cursor-pointer"
                      onClick={(data) => {
                        const outcomeKey = Object.entries(OUTCOME_LABELS).find(([, v]) => v === data.name)?.[0]
                        if (outcomeKey) {
                          visitDrilldown.pin(computeCountDrilldown(data.name, facilities, f => f.a_outcome === outcomeKey, 'facilities'))
                        }
                      }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {visitDrilldown.pinned && (
                <DrilldownPanel ref={visitDrilldown.panelRef} {...visitDrilldown.pinned} onClose={visitDrilldown.unpin} />
              )}
            </SectionCard>
          </div>

          {/* Progress by state and LGA with schedule comparison */}
          <div className="mt-6">
            <SectionCard
              title="Progress by State and LGA"
              subtitle="Status compares completed with what the schedule says should be done by now · ≥100% on track, ≥75% slightly behind"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted uppercase tracking-wider">
                      <th className="pb-2 pr-4 w-32">State / LGA</th>
                      <th className="pb-2 pr-4">Facility Assessment</th>
                      <th className="pb-2 pr-4 text-right w-14"></th>
                      <th className="pb-2 pr-4">Caregiver Interviews</th>
                      <th className="pb-2 pr-4 text-right w-14"></th>
                      <th className="pb-2 text-right w-20">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedStateProgress.map(sp => {
                      const stateLabel = sp.state === 'kaduna' ? 'Kaduna' : 'Kano'
                      const cgDone = caregivers.filter(c => c.a_state === sp.state && c.c_contact === 'yes' && c.c_consent === 'yes').length
                      const facDenom = sp.hasSchedule ? sp.dueByNow : sp.target
                      const cgDenom = sp.hasSchedule ? sp.cgDueByNow : sp.cgTarget
                      const facPct = facDenom > 0 ? Math.round(sp.completed / facDenom * 100) : 0
                      const cgPct = cgDenom > 0 ? Math.round(cgDone / cgDenom * 100) : 0
                      const completedPct = sp.target > 0 ? Math.min(100, Math.round(sp.completed / sp.target * 100)) : 0
                      const dueTick = sp.hasSchedule && sp.target > 0 ? Math.min(100, Math.round(sp.dueByNow / sp.target * 100)) : undefined
                      const cgCompPct = sp.cgTarget > 0 ? Math.min(100, Math.round(cgDone / sp.cgTarget * 100)) : 0
                      const cgDueTick = sp.hasSchedule && sp.cgTarget > 0 ? Math.min(100, Math.round(sp.cgDueByNow / sp.cgTarget * 100)) : undefined
                      const denomLabel = sp.hasSchedule ? 'due' : 'target'
                      const stateLgas = schedLgaProgress
                        .filter(l => l.state === sp.state)
                        .sort((a, b) => getLgaLabel(a.lga).localeCompare(getLgaLabel(b.lga)))
                      return (
                        <>
                          <tr key={sp.state} className="border-b border-border bg-pale-blue/30">
                            <td className="py-3 pr-4 font-bold capitalize">{stateLabel}</td>
                            <td className="py-3 pr-4">
                              <div className="font-semibold mb-1">{sp.completed} / {facDenom} {denomLabel}</div>
                              <ScheduleBar value={completedPct} tick={dueTick} />
                            </td>
                            <td className="py-3 pr-4 text-right font-semibold">{facPct}%</td>
                            <td className="py-3 pr-4">
                              <div className="font-semibold mb-1">{cgDone} / {cgDenom} {denomLabel}</div>
                              <ScheduleBar value={cgCompPct} tick={cgDueTick} />
                            </td>
                            <td className="py-3 pr-4 text-right font-semibold">{cgPct}%</td>
                            <td className="py-3 text-right">
                              <StatusDot status={sp.status} />
                            </td>
                          </tr>
                          {stateLgas.map(lp => {
                            const lcgDone = caregivers.filter(c => c.a_lga === lp.lga && c.c_contact === 'yes' && c.c_consent === 'yes').length
                            const lfacDenom = lp.hasSchedule ? lp.dueByNow : lp.target
                            const lcgDenom = lp.hasSchedule ? lp.cgDueByNow : lp.cgTarget
                            const lfacPct = lfacDenom > 0 ? Math.round(lp.completed / lfacDenom * 100) : 0
                            const lcgPct = lcgDenom > 0 ? Math.round(lcgDone / lcgDenom * 100) : 0
                            const lcompPct = lp.target > 0 ? Math.min(100, Math.round(lp.completed / lp.target * 100)) : 0
                            const ldueTick = lp.hasSchedule && lp.target > 0 ? Math.min(100, Math.round(lp.dueByNow / lp.target * 100)) : undefined
                            const lcgCompPct = lp.cgTarget > 0 ? Math.min(100, Math.round(lcgDone / lp.cgTarget * 100)) : 0
                            const lcgDueTick = lp.hasSchedule && lp.cgTarget > 0 ? Math.min(100, Math.round(lp.cgDueByNow / lp.cgTarget * 100)) : undefined
                            const lDenomLabel = lp.hasSchedule ? 'due' : 'target'
                            return (
                              <tr key={lp.lga} className="border-b border-border/50">
                                <td className="py-2.5 pr-4 pl-4 text-muted">{getLgaLabel(lp.lga)}</td>
                                <td className="py-2.5 pr-4">
                                  <div className="mb-1">{lp.completed} / {lfacDenom} {lDenomLabel}</div>
                                  <ScheduleBar value={lcompPct} tick={ldueTick} />
                                </td>
                                <td className="py-2.5 pr-4 text-right font-medium">{lfacPct}%</td>
                                <td className="py-2.5 pr-4">
                                  <div className="mb-1">{lcgDone} / {lcgDenom} {lDenomLabel}</div>
                                  <ScheduleBar value={lcgCompPct} tick={lcgDueTick} />
                                </td>
                                <td className="py-2.5 pr-4 text-right font-medium">{lcgPct}%</td>
                                <td className="py-2.5 text-right">
                                  <StatusDot status={lp.status} />
                                </td>
                              </tr>
                            )
                          })}
                        </>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>

          {partialCount > 0 && (
            <div className="mt-6">
              <SectionCard title="Pending Return Visits" subtitle={`${partialCount} facilities need return visits`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted">
                        <th className="pb-2 pr-4">Facility</th>
                        <th className="pb-2 pr-4">LGA</th>
                        <th className="pb-2 pr-4">Team</th>
                        <th className="pb-2 pr-4">Visit Date</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {facilities.filter(f => f.a_outcome === 'partial').map(f => (
                        <tr key={f._uuid} className="border-b border-border/50">
                          <td className="py-2 pr-4 font-medium">{f.pre_fname}</td>
                          <td className="py-2 pr-4 text-muted">{getLgaLabel(f.a_lga)}</td>
                          <td className="py-2 pr-4 text-muted">{f.a_team}</td>
                          <td className="py-2 pr-4 text-muted">{f.a_date}</td>
                          <td className="py-2"><StatusBadge status="partial" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          )}
        </>
      )}

      {tab === 'teams' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard title="Active Teams / DCs" value={teams.length} />
            <KpiCard title="Avg Visits" value={teams.length > 0 ? (facilities.length / teams.length).toFixed(1) : '0'} />
            <KpiCard title="Avg Days Active" value={teams.length > 0 ? (teams.reduce((s, t) => s + t.daysActive, 0) / teams.length).toFixed(1) : '0'} />
            <KpiCard title="With DQ Flags" value={teams.filter(t => t.qualityFlags > 0).length} color={teams.some(t => t.qualityFlags > 0) ? 'danger' : 'default'} />
          </div>

          {/* Kaduna — Team Performance */}
          <div className="mt-6">
            <SectionCard title="Kaduna — Team Performance" subtitle={`${kadunaTeams.length} teams`}>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3 w-5"></th>
                      <th className="pb-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('team')}>
                        <span className="flex items-center gap-1">Team <SortIcon col="team" /></span>
                      </th>
                      <th className="pb-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('lga')}>
                        <span className="flex items-center gap-1">LGA <SortIcon col="lga" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('visited')}>
                        <span className="flex items-center justify-end gap-1">Visited <SortIcon col="visited" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('completed')}>
                        <span className="flex items-center justify-end gap-1">Completed <SortIcon col="completed" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('pending')}>
                        <span className="flex items-center justify-end gap-1">Pending <SortIcon col="pending" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('cgInterviews')}>
                        <span className="flex items-center justify-end gap-1">CG <SortIcon col="cgInterviews" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('daysActive')}>
                        <span className="flex items-center justify-end gap-1">Days <SortIcon col="daysActive" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('qualityFlags')}>
                        <span className="flex items-center justify-end gap-1">DQ <SortIcon col="qualityFlags" /></span>
                      </th>
                      <th className="pb-2 text-right">Last</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kadunaTeams.map(t => (
                      <>
                        <tr
                          key={t.team}
                          className={`border-b border-border/50 cursor-pointer hover:bg-pale-blue/50 ${expandedTeam === t.team ? 'bg-pale-blue/30' : ''}`}
                          onClick={() => setExpandedTeam(expandedTeam === t.team ? null : t.team)}
                        >
                          <td className="py-2 pr-1 text-muted">
                            {expandedTeam === t.team ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </td>
                          <td className="py-2 pr-3">
                            <span className="font-medium">{t.rosterLabel ?? t.team}</span>
                            {t.rosterLabel && <span className="ml-1 text-muted text-[10px]">{t.team}</span>}
                          </td>
                          <td className="py-2 pr-3 text-muted">{getLgaLabel(t.lga)}</td>
                          <td className="py-2 pr-3 text-right">{t.visited}</td>
                          <td className="py-2 pr-3 text-right font-medium text-success">{t.completed}</td>
                          <td className="py-2 pr-3 text-right">{t.pending > 0 ? <span className="text-warning">{t.pending}</span> : '0'}</td>
                          <td className="py-2 pr-3 text-right">{t.cgInterviews}</td>
                          <td className="py-2 pr-3 text-right">{t.daysActive}</td>
                          <td className="py-2 pr-3 text-right">
                            {t.qualityFlags > 0 ? <span className="text-danger font-medium">{t.qualityFlags}</span> : '0'}
                          </td>
                          <td className="py-2 text-right text-muted">
                            {t.lastSubmission ? new Date(t.lastSubmission).toLocaleDateString() : '—'}
                          </td>
                        </tr>
                        {expandedTeam === t.team && (
                          <tr key={`${t.team}-detail`}>
                            <td colSpan={10} className="p-0">
                              <TeamProfilePanel team={t} facilities={facilities} />
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>

          {/* Kano — Data Collector Performance */}
          <div className="mt-6">
            <SectionCard title="Kano — Data Collector Performance" subtitle={`${kanoTeams.length} data collectors`}>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3 w-5"></th>
                      <th className="pb-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('team')}>
                        <span className="flex items-center gap-1">Data Collector <SortIcon col="team" /></span>
                      </th>
                      <th className="pb-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('lga')}>
                        <span className="flex items-center gap-1">LGA <SortIcon col="lga" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('visited')}>
                        <span className="flex items-center justify-end gap-1">Visited <SortIcon col="visited" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('completed')}>
                        <span className="flex items-center justify-end gap-1">Completed <SortIcon col="completed" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('pending')}>
                        <span className="flex items-center justify-end gap-1">Pending <SortIcon col="pending" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('cgInterviews')}>
                        <span className="flex items-center justify-end gap-1">CG <SortIcon col="cgInterviews" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('daysActive')}>
                        <span className="flex items-center justify-end gap-1">Days <SortIcon col="daysActive" /></span>
                      </th>
                      <th className="pb-2 pr-3 text-right cursor-pointer select-none" onClick={() => toggleSort('qualityFlags')}>
                        <span className="flex items-center justify-end gap-1">DQ <SortIcon col="qualityFlags" /></span>
                      </th>
                      <th className="pb-2 text-right">Last</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kanoTeams.map(t => (
                      <>
                        <tr
                          key={t.team}
                          className={`border-b border-border/50 cursor-pointer hover:bg-pale-blue/50 ${expandedTeam === t.team ? 'bg-pale-blue/30' : ''}`}
                          onClick={() => setExpandedTeam(expandedTeam === t.team ? null : t.team)}
                        >
                          <td className="py-2 pr-1 text-muted">
                            {expandedTeam === t.team ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </td>
                          <td className="py-2 pr-3">
                            <span className="font-medium">{t.dc1 ?? t.team}</span>
                            <span className="ml-1 text-muted text-[10px]">{t.rosterLabel ? t.team : ''}</span>
                          </td>
                          <td className="py-2 pr-3 text-muted">{getLgaLabel(t.lga)}</td>
                          <td className="py-2 pr-3 text-right">{t.visited}</td>
                          <td className="py-2 pr-3 text-right font-medium text-success">{t.completed}</td>
                          <td className="py-2 pr-3 text-right">{t.pending > 0 ? <span className="text-warning">{t.pending}</span> : '0'}</td>
                          <td className="py-2 pr-3 text-right">{t.cgInterviews}</td>
                          <td className="py-2 pr-3 text-right">{t.daysActive}</td>
                          <td className="py-2 pr-3 text-right">
                            {t.qualityFlags > 0 ? <span className="text-danger font-medium">{t.qualityFlags}</span> : '0'}
                          </td>
                          <td className="py-2 text-right text-muted">
                            {t.lastSubmission ? new Date(t.lastSubmission).toLocaleDateString() : '—'}
                          </td>
                        </tr>
                        {expandedTeam === t.team && (
                          <tr key={`${t.team}-detail`}>
                            <td colSpan={10} className="p-0">
                              <TeamProfilePanel team={t} facilities={facilities} isKano />
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {tab === 'caregivers' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            <KpiCard title="Target" value={cgTarget} />
            <KpiCard title="Completed" value={cgCompleted.length} color="success" />
            <KpiCard title="Achievement" value={`${(cgTarget > 0 ? cgCompleted.length / cgTarget * 100 : 0).toFixed(1)}%`} />
            <KpiCard title="Consent Rate" value={`${consentRate.toFixed(1)}%`} subtitle="Among reached caregivers" />
            <KpiCard title="Non-attendance" value={attendConfirm.no} subtitle={`${attendConfirm.total} responded`} color={attendConfirm.no > 0 ? 'danger' : 'default'} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Interview Categories">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={catCounts} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                      {catCounts.map((_, i) => <Cell key={i} fill={CAT_COLORS[i % CAT_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Contact Outcomes">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={contactCounts} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                      {contactCounts.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Facility Interview Coverage" subtitle="Completed interviews per facility">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={facilityCoverage}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" fill="#65A5DF" name="Facilities" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Access Barriers" subtitle="Among completed interviews">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barrierCounts} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={80} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" fill="#438AC9" name="Caregivers" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          {attendConfirm.no > 0 && (
            <div className="mt-6">
              <SectionCard title="Potential Patient-Record Discrepancies" subtitle="Caregivers reporting non-attendance at the facility">
                <div className="rounded-lg bg-red-50 border border-red-200 p-4">
                  <p className="text-sm text-red-800">
                    <strong>{attendConfirm.no}</strong> caregiver(s) ({attendConfirm.total > 0 ? (attendConfirm.no / attendConfirm.total * 100).toFixed(1) : 0}%)
                    reported that the child never attended the facility.
                  </p>
                  <p className="mt-2 text-xs text-red-600">
                    These cases require investigation. This is not automatically evidence of fabricated records.
                  </p>
                </div>
              </SectionCard>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function TeamProfilePanel({ team, facilities: allFacs, isKano }: { team: TeamStats; facilities: import('@/types').FacilityRecord[]; isKano?: boolean }) {
  const facSet = new Set(team.facilities)
  const teamFacs = allFacs.filter(f => facSet.has(f.a_fac) && f.a_state === team.state)

  return (
    <div className="bg-pale-blue/20 border-t border-border/50 px-6 py-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 mb-4">
        <div className="flex items-center gap-2 text-xs">
          <Users size={13} className="text-muted" />
          <div>
            <span className="text-muted">{isKano ? 'Data Collector:' : 'Data Collectors:'}</span>
            <p className="font-medium">{team.dc1 ?? '—'}{!isKano && team.dc2 ? `, ${team.dc2}` : ''}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <MapPin size={13} className="text-muted" />
          <div>
            <span className="text-muted">LGA:</span>
            <p className="font-medium">{getLgaLabel(team.lga)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Calendar size={13} className="text-muted" />
          <div>
            <span className="text-muted">Days Active:</span>
            <p className="font-medium">{team.daysActive}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <AlertTriangle size={13} className="text-muted" />
          <div>
            <span className="text-muted">CG Achievement:</span>
            <p className="font-medium">{team.cgTarget > 0 ? Math.round(team.cgInterviews / team.cgTarget * 100) : 0}% ({team.cgInterviews}/{team.cgTarget})</p>
          </div>
        </div>
      </div>

      <table className="w-full text-xs">
        <thead>
          <tr className="border-b text-left text-muted">
            <th className="pb-1.5 pr-3">Facility</th>
            <th className="pb-1.5 pr-3">Code</th>
            <th className="pb-1.5 pr-3">Date</th>
            <th className="pb-1.5 pr-3">Outcome</th>
            <th className="pb-1.5 text-right">DQ Rating</th>
          </tr>
        </thead>
        <tbody>
          {teamFacs.map(f => (
            <tr key={f._uuid} className="border-b border-border/30">
              <td className="py-1 pr-3 font-medium">{f.pre_fname}</td>
              <td className="py-1 pr-3 text-muted">{f.a_fac}</td>
              <td className="py-1 pr-3 text-muted">{f.a_date}</td>
              <td className="py-1 pr-3"><StatusBadge status={f.a_outcome} /></td>
              <td className="py-1 text-right">
                {f.h_dq ? (
                  <span className={f.h_dq === 'low' ? 'text-danger font-medium' : f.h_dq === 'medium' ? 'text-warning' : 'text-success'}>
                    {f.h_dq}
                  </span>
                ) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const SCHED_STATUS_COLORS = {
  on_track: '#059669',
  slightly_behind: '#D97706',
  behind: '#DC2626',
}
const SCHED_STATUS_LABELS = {
  on_track: 'On track',
  slightly_behind: 'Slightly behind',
  behind: 'Behind',
}

function ScheduleBar({ value, tick }: { value: number; tick?: number }) {
  return (
    <div className="relative h-2.5 rounded-full bg-slate-100 overflow-visible" style={{ minWidth: 120 }}>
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

function StatusDot({ status }: { status: 'on_track' | 'slightly_behind' | 'behind' }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
      <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: SCHED_STATUS_COLORS[status] }} />
      {SCHED_STATUS_LABELS[status]}
    </span>
  )
}
