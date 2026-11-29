import { useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, PieChart, Pie, Cell } from 'recharts'
import { PageHeader, KpiCard, SectionCard, StatusBadge } from '@/components/ui'
import { ChartTooltip, DrilldownPanel, useChartDrilldown, computeCountDrilldown } from '@/components/charts'
import { useStore } from '@/store'
import { SAMPLING_TARGETS, getLgaLabel, CAREGIVER_TARGET_PER_FACILITY } from '@/config/geo'
import {
  completedFacilities, countByOutcome, dailyCompletionTrend, replacementCount,
  teamPerformance, completedCaregiverInterviews, caregiverTarget,
} from '@/analytics/indicators'

type Tab = 'progress' | 'caregivers'

const OUTCOME_LABELS: Record<string, string> = {
  completed: 'Completed', partial: 'Partly completed', closed: 'Closed',
  not_sam_site: 'Not SAM site', inaccessible: 'Inaccessible', refused: 'Refused', other: 'Other',
}

const CAT_LABELS: Record<string, string> = {
  completed: 'Completed/Discharged', active: 'Active',
  defaulted_referred: 'Defaulted/Referred', substitute: 'Substitute',
}
const CAT_COLORS = ['#3678B9', '#438AC9', '#65A5DF', '#93C5FD']
const CONTACT_COLORS: Record<string, string> = { yes: '#059669', no: '#DC2626', untraceable: '#94A3B8' }

export default function FieldworkProgress() {
  const { facilities, caregivers, filters } = useStore()
  const [tab, setTab] = useState<Tab>('progress')
  const visitDrilldown = useChartDrilldown()

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const outcomes = useMemo(() => countByOutcome(facilities), [facilities])
  const trend = useMemo(() => dailyCompletionTrend(facilities), [facilities])
  const replacements = useMemo(() => replacementCount(facilities), [facilities])
  const teams = useMemo(() => teamPerformance(facilities, caregivers), [facilities, caregivers])

  const target = filters.state ? SAMPLING_TARGETS[filters.state].facilities : SAMPLING_TARGETS.total.facilities
  const remaining = Math.max(0, target - completed.length)
  const partialCount = facilities.filter(f => f.a_outcome === 'partial').length

  const outcomeData = Object.entries(outcomes)
    .filter(([_, v]) => v > 0)
    .map(([key, value]) => ({ name: OUTCOME_LABELS[key] ?? key, value }))
    .sort((a, b) => b.value - a.value)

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
      name: key === 'yes' ? 'Reached' : key === 'no' ? 'Not reached' : 'Untraceable',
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

  return (
    <div>
      <PageHeader title="Fieldwork Progress" description="Facility visits, completion targets, caregiver verification and team performance" />

      <div className="mb-4 flex gap-1 border-b border-border">
        {([
          ['progress', 'Progress'],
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
            <SectionCard title="Cumulative Completion Trend">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => d.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="cumulative" stroke="#3678B9" strokeWidth={2} name="Cumulative" />
                    <Line type="monotone" dataKey="daily" stroke="#65A5DF" strokeWidth={1.5} dot={{ r: 3 }} name="Daily" />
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

          <div className="mt-6">
            <SectionCard title="Team Performance">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-4">Team</th>
                      <th className="pb-2 pr-4">State</th>
                      <th className="pb-2 pr-4 text-right">Visited</th>
                      <th className="pb-2 pr-4 text-right">Completed</th>
                      <th className="pb-2 pr-4 text-right">Pending</th>
                      <th className="pb-2 pr-4 text-right">CG Interviews</th>
                      <th className="pb-2 pr-4 text-right">DQ Flags</th>
                      <th className="pb-2">Last Submission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teams.map(t => (
                      <tr key={t.team} className="border-b border-border/50">
                        <td className="py-2 pr-4 font-medium">{t.team}</td>
                        <td className="py-2 pr-4 text-muted capitalize">{t.state}</td>
                        <td className="py-2 pr-4 text-right">{t.visited}</td>
                        <td className="py-2 pr-4 text-right font-medium text-success">{t.completed}</td>
                        <td className="py-2 pr-4 text-right">{t.pending}</td>
                        <td className="py-2 pr-4 text-right">{t.cgInterviews}</td>
                        <td className="py-2 pr-4 text-right">{t.qualityFlags > 0 ? <span className="text-danger">{t.qualityFlags}</span> : '0'}</td>
                        <td className="py-2 text-muted">{t.lastSubmission ? new Date(t.lastSubmission).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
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
