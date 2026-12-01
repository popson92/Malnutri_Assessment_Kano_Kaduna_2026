import { useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { PageHeader, KpiCard, SectionCard } from '@/components/ui'
import { ChartTooltip } from '@/components/charts'
import { useStore } from '@/store'
import { getLgaLabel } from '@/config/geo'
import {
  caregiverHeadlineIndicators, facilitySelectionSummaries,
  contactOutcomesByTeam, continuityByState,
} from '@/analytics/caregiverAnalytics'

type Tab = 'overview' | 'selection' | 'continuity' | 'byTeam'

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'selection', label: 'Selection & Contact' },
  { key: 'continuity', label: 'Treatment Continuity' },
  { key: 'byTeam', label: 'Team Performance' },
]

const CONTACT_COLORS: Record<string, string> = {
  yes: '#059669',
  untraceable: '#DC2626',
  unavailable: '#D97706',
  refused: '#6366F1',
  other: '#94A3B8',
}

export default function CaregiverVerification() {
  const { facilities, caregivers } = useStore()
  const [tab, setTab] = useState<Tab>('overview')
  const [selPage, setSelPage] = useState(0)
  const selPageSize = 25

  const headline = useMemo(() => caregiverHeadlineIndicators(caregivers), [caregivers])
  const facSummaries = useMemo(() => facilitySelectionSummaries(caregivers, facilities), [caregivers, facilities])
  const teamOutcomes = useMemo(() => contactOutcomesByTeam(caregivers), [caregivers])
  const contByState = useMemo(() => continuityByState(caregivers), [caregivers])

  const contactPie = [
    { name: 'Contacted', value: headline.contacted, color: '#059669' },
    { name: 'Untraceable', value: headline.untraceable, color: '#DC2626' },
    { name: 'Unavailable', value: headline.unavailable, color: '#D97706' },
    { name: 'Refused', value: headline.refused, color: '#6366F1' },
    { name: 'Other', value: headline.totalRecords - headline.contacted - headline.untraceable - headline.unavailable - headline.refused, color: '#94A3B8' },
  ].filter(d => d.value > 0)

  const categoryPie = [
    { name: 'Main', value: headline.mainRecords, color: '#3678B9' },
    { name: 'Substitute', value: headline.substituteRecords, color: '#65A5DF' },
  ].filter(d => d.value > 0)

  const continuityPie = [
    { name: 'Continuous', value: headline.continuityYes, color: '#059669' },
    { name: 'Interrupted', value: headline.continuityInterrupted, color: '#D97706' },
    { name: 'Discontinued', value: headline.continuityNo, color: '#DC2626' },
  ].filter(d => d.value > 0)

  const selPageCount = Math.ceil(facSummaries.length / selPageSize)
  const selPageData = facSummaries.slice(selPage * selPageSize, (selPage + 1) * selPageSize)

  if (caregivers.length === 0) {
    return (
      <div>
        <PageHeader title="Caregiver Verification" description="Random-selection monitoring, contact outcomes, and treatment continuity" />
        <div className="rounded-lg border border-border p-8 text-center text-sm text-muted mt-6">
          No caregiver records available. Connect to KoboToolbox to view caregiver verification data.
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="Caregiver Verification" description="Random-selection monitoring, contact outcomes, and treatment continuity" />

      <div className="mb-6 flex gap-1 rounded-lg border border-border/60 p-1 bg-white/50 w-fit">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${tab === t.key ? 'bg-primary text-white' : 'text-muted hover:bg-pale'}`}
          >{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            <KpiCard title="Caregiver Records" value={headline.totalRecords} subtitle={`${headline.facilitiesWithRecords} facilities`} />
            <KpiCard title="Contact Rate" value={`${(headline.contactRate * 100).toFixed(1)}%`} subtitle={`${headline.contacted} of ${headline.totalRecords}`} color={headline.contactRate >= 0.8 ? 'success' : headline.contactRate >= 0.5 ? 'warning' : 'danger'} />
            <KpiCard title="Consent Rate" value={`${(headline.consentRate * 100).toFixed(1)}%`} subtitle={`${headline.consented} of ${headline.contacted}`} color={headline.consentRate >= 0.9 ? 'success' : 'warning'} />
            <KpiCard title="Main Selected" value={headline.mainRecords} subtitle={`${headline.substituteRecords} substitute`} />
            <KpiCard title="Untraceable" value={headline.untraceable} subtitle={`${headline.unavailable} unavailable`} color={headline.untraceable > 0 ? 'warning' : 'default'} />
            <KpiCard title="Treatment Continuity" value={`${headline.consented > 0 ? ((headline.continuityYes / headline.consented) * 100).toFixed(0) : 0}%`} subtitle="Continuous treatment" color="success" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <SectionCard title="Contact Outcomes" subtitle="All caregiver records">
              <div className="h-56 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={contactPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={9}>
                      {contactPie.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Selection Category" subtitle="Main vs substitute respondents">
              <div className="h-56 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={9}>
                      {categoryPie.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Treatment Continuity" subtitle="Consented respondents only">
              <div className="h-56 flex items-center justify-center">
                {continuityPie.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={continuityPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={9}>
                        {continuityPie.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted">No consented respondents yet</p>
                )}
              </div>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard title="Continuity by State" subtitle="RUTF treatment continuity among consented respondents">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={contByState}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="state" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="yes" stackId="a" fill="#059669" name="Continuous" />
                    <Bar dataKey="interrupted" stackId="a" fill="#D97706" name="Interrupted" />
                    <Bar dataKey="no" stackId="a" fill="#DC2626" name="Discontinued" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {tab === 'selection' && (
        <>
          <div className="mt-6">
            <SectionCard title="Facility-level Selection & Contact" subtitle={`${facSummaries.length} facilities with caregiver records (sorted by contact rate, lowest first)`}>
              <div className="overflow-x-auto">
                <table className="w-full text-xs whitespace-nowrap">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-2">Facility</th>
                      <th className="pb-2 pr-2">LGA</th>
                      <th className="pb-2 pr-2">Team</th>
                      <th className="pb-2 pr-2 text-right">Target</th>
                      <th className="pb-2 pr-2 text-right">Selected</th>
                      <th className="pb-2 pr-2 text-right">Main</th>
                      <th className="pb-2 pr-2 text-right">Sub</th>
                      <th className="pb-2 pr-2 text-right">Contacted</th>
                      <th className="pb-2 pr-2 text-right">Consented</th>
                      <th className="pb-2 pr-2 text-right">Contact %</th>
                      <th className="pb-2 pr-2 text-right">Untrace</th>
                      <th className="pb-2 pr-2 text-right">Unavail</th>
                      <th className="pb-2 text-right">Refused</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selPageData.map(s => (
                      <tr key={s.facilityCode} className="border-b border-border/30">
                        <td className="py-1.5 pr-2 font-medium max-w-[140px] truncate">{s.facilityName}</td>
                        <td className="py-1.5 pr-2 text-muted">{getLgaLabel(s.lga)}</td>
                        <td className="py-1.5 pr-2 text-muted">{s.team}</td>
                        <td className="py-1.5 pr-2 text-right">{s.target}</td>
                        <td className="py-1.5 pr-2 text-right font-medium">{s.selected}</td>
                        <td className="py-1.5 pr-2 text-right">{s.mainSelected}</td>
                        <td className="py-1.5 pr-2 text-right">{s.substituteSelected}</td>
                        <td className="py-1.5 pr-2 text-right">{s.contacted}</td>
                        <td className="py-1.5 pr-2 text-right">{s.consented}</td>
                        <td className="py-1.5 pr-2 text-right">
                          <span className={s.contactRate >= 0.8 ? 'text-success' : s.contactRate >= 0.5 ? 'text-amber-600' : 'text-danger'}>
                            {(s.contactRate * 100).toFixed(0)}%
                          </span>
                        </td>
                        <td className="py-1.5 pr-2 text-right">{s.outcomes.untraceable || '—'}</td>
                        <td className="py-1.5 pr-2 text-right">{s.outcomes.unavailable || '—'}</td>
                        <td className="py-1.5 text-right">{s.outcomes.refused || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {selPageCount > 1 && (
                <div className="flex items-center justify-between mt-3 text-xs text-muted">
                  <button onClick={() => setSelPage(p => Math.max(0, p - 1))} disabled={selPage === 0} className="px-2 py-1 rounded border disabled:opacity-40">Prev</button>
                  <span>Page {selPage + 1} of {selPageCount}</span>
                  <button onClick={() => setSelPage(p => Math.min(selPageCount - 1, p + 1))} disabled={selPage >= selPageCount - 1} className="px-2 py-1 rounded border disabled:opacity-40">Next</button>
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}

      {tab === 'continuity' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard title="Continuous Treatment" value={headline.continuityYes} subtitle={`${headline.consented > 0 ? ((headline.continuityYes / headline.consented) * 100).toFixed(0) : 0}% of consented`} color="success" />
            <KpiCard title="Interrupted" value={headline.continuityInterrupted} subtitle={`${headline.consented > 0 ? ((headline.continuityInterrupted / headline.consented) * 100).toFixed(0) : 0}%`} color="warning" />
            <KpiCard title="Discontinued" value={headline.continuityNo} subtitle={`${headline.consented > 0 ? ((headline.continuityNo / headline.consented) * 100).toFixed(0) : 0}%`} color="danger" />
            <KpiCard title="Attended OTP" value={headline.attendedOtp} subtitle={`${headline.consented > 0 ? ((headline.attendedOtp / headline.consented) * 100).toFixed(0) : 0}% of consented`} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Treatment Continuity by State">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={contByState}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="state" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="yes" stackId="a" fill="#059669" name="Continuous" />
                    <Bar dataKey="interrupted" stackId="a" fill="#D97706" name="Interrupted" />
                    <Bar dataKey="no" stackId="a" fill="#DC2626" name="Discontinued" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="MUAC Follow-up" subtitle={`${headline.withMuac} of ${headline.consented} consented respondents have MUAC measurement`}>
              <div className="h-64 flex items-center justify-center">
                {headline.consented > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={[
                        { name: 'With MUAC', value: headline.withMuac, color: '#3678B9' },
                        { name: 'Without MUAC', value: headline.consented - headline.withMuac, color: '#DFE7F0' },
                      ]} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={9}>
                        <Cell fill="#3678B9" />
                        <Cell fill="#DFE7F0" />
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted">No consented respondents yet</p>
                )}
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {tab === 'byTeam' && (
        <>
          <div className="mt-6">
            <SectionCard title="Contact Outcomes by Team" subtitle="Stacked bar of contact outcomes per assessment team">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamOutcomes}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="team" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="contacted" stackId="a" fill="#059669" name="Contacted" />
                    <Bar dataKey="untraceable" stackId="a" fill="#DC2626" name="Untraceable" />
                    <Bar dataKey="unavailable" stackId="a" fill="#D97706" name="Unavailable" />
                    <Bar dataKey="refused" stackId="a" fill="#6366F1" name="Refused" />
                    <Bar dataKey="other" stackId="a" fill="#94A3B8" name="Other" radius={[2, 2, 0, 0]} />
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
                      <th className="pb-2 pr-3 text-right">Total</th>
                      <th className="pb-2 pr-3 text-right">Contacted</th>
                      <th className="pb-2 pr-3 text-right">Untraceable</th>
                      <th className="pb-2 pr-3 text-right">Unavailable</th>
                      <th className="pb-2 pr-3 text-right">Refused</th>
                      <th className="pb-2 text-right">Contact Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamOutcomes.map(t => (
                      <tr key={t.team} className="border-b border-border/50">
                        <td className="py-2 pr-3 font-medium">{t.team}</td>
                        <td className="py-2 pr-3 text-right">{t.total}</td>
                        <td className="py-2 pr-3 text-right text-success font-medium">{t.contacted}</td>
                        <td className="py-2 pr-3 text-right">{t.untraceable || '—'}</td>
                        <td className="py-2 pr-3 text-right">{t.unavailable || '—'}</td>
                        <td className="py-2 pr-3 text-right">{t.refused || '—'}</td>
                        <td className="py-2 text-right">
                          <span className={t.contactRate >= 0.8 ? 'text-success font-medium' : t.contactRate >= 0.5 ? 'text-amber-600' : 'text-danger font-medium'}>
                            {(t.contactRate * 100).toFixed(0)}%
                          </span>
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
    </div>
  )
}
