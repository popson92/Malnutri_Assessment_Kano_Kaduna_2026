import { useMemo } from 'react'
import { PageHeader, SectionCard } from '@/components/ui'
import { useStore } from '@/store'
import { SAMPLING_TARGETS, STRATUM_TARGETS } from '@/config/geo'
import { REFERENCE_MONTHS, DEFAULT_PARAMS } from '@/config/fieldMappings'
import { SAMPLING_WEIGHTS } from '@/data/samplingFrame'
import { FACILITY_MASTER } from '@/data/facilityMaster'
import { PRELOAD_RECORD_COUNT } from '@/data/monthlyPreload'
import { getAssignedTeams } from '@/data/teamRoster'
import { completedFacilities } from '@/analytics/indicators'
import type { SourceConnectionStatus } from '@/types'

const STATUS_DISPLAY: Record<SourceConnectionStatus, { label: string; color: string }> = {
  connected: { label: 'Connected', color: '#059669' },
  no_submissions: { label: 'No submissions', color: '#D97706' },
  auth_failure: { label: 'Auth failure', color: '#DC2626' },
  retrieval_failure: { label: 'Retrieval failed', color: '#DC2626' },
  not_configured: { label: 'Not configured', color: '#94A3B8' },
  pending: { label: 'Pending', color: '#94A3B8' },
}

export default function DataSettings() {
  const { facilities, syncStatus } = useStore()
  const assignedTeams = getAssignedTeams()

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const totalStockCards = completed.reduce((s, f) => s + f.stockCards.length, 0)
  const totalPartners = completed.reduce((s, f) => s + f.partners.length, 0)
  const withPartners = completed.filter(f => f.partners.length > 0).length
  const withCards = completed.filter(f => f.e1 === 'yes_sighted').length

  return (
    <div>
      <PageHeader title="Data & Settings" description="Reference datasets, sampling parameters and system configuration" />

      {syncStatus.sources.length > 0 && (
        <div className="mb-6">
          <SectionCard title="KoboToolbox Data Sources" subtitle="Connection status for all assessment and caregiver data sources">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted">
                    <th className="pb-2 pr-3">State</th>
                    <th className="pb-2 pr-3">Questionnaire</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2 pr-3 text-right">Submissions</th>
                    <th className="pb-2 pr-3">Last Sync</th>
                    <th className="pb-2">Error</th>
                  </tr>
                </thead>
                <tbody>
                  {syncStatus.sources.map(src => {
                    const display = STATUS_DISPLAY[src.status]
                    return (
                      <tr key={src.assetKey} className="border-b border-border/50">
                        <td className="py-2 pr-3 capitalize font-medium">{src.state}</td>
                        <td className="py-2 pr-3 capitalize">{src.type === 'facility' ? 'Facility Assessment' : 'Caregiver Verification'}</td>
                        <td className="py-2 pr-3">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: display.color }} />
                            <span style={{ color: display.color }} className="font-medium">{display.label}</span>
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{src.submissions > 0 ? src.submissions : '—'}</td>
                        <td className="py-2 pr-3 text-muted">
                          {src.lastSync ? new Date(src.lastSync).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-2 text-muted max-w-[200px] truncate">{src.error ?? '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex gap-4 text-[10px] text-muted">
              <span>Total Facilities: <strong className="text-ink">{syncStatus.facilityCount}</strong></span>
              <span>Total Caregivers: <strong className="text-ink">{syncStatus.caregiverCount}</strong></span>
              <span>By State: Kaduna <strong className="text-ink">{facilities.filter(f => f.a_state === 'kaduna').length}</strong> / Kano <strong className="text-ink">{facilities.filter(f => f.a_state === 'kano').length}</strong></span>
            </div>
          </SectionCard>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Reference Datasets">
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Selected Facilities</span>
              <span className="font-medium">{FACILITY_MASTER.length}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Monthly Preload Records</span>
              <span className="font-medium">{PRELOAD_RECORD_COUNT.toLocaleString()}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Reference Period</span>
              <span className="font-medium">{REFERENCE_MONTHS[0]} — {REFERENCE_MONTHS[REFERENCE_MONTHS.length - 1]}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Assigned Teams</span>
              <span className="font-medium">{assignedTeams.length} (Kaduna)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Preload Version</span>
              <span className="font-medium">2026-11-30 (corrected)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Sampling Frame Version</span>
              <span className="font-medium">2026-11-30</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Sampling Parameters">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-4">Parameter</th>
                  <th className="pb-2 pr-4 text-right">Kano</th>
                  <th className="pb-2 pr-4 text-right">Kaduna</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">LGAs</td>
                  <td className="py-2 pr-4 text-right">{SAMPLING_TARGETS.kano.lgas}</td>
                  <td className="py-2 pr-4 text-right">{SAMPLING_TARGETS.kaduna.lgas}</td>
                  <td className="py-2 text-right font-medium">{SAMPLING_TARGETS.total.lgas}</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">Facility Target</td>
                  <td className="py-2 pr-4 text-right">{SAMPLING_TARGETS.kano.facilities}</td>
                  <td className="py-2 pr-4 text-right">{SAMPLING_TARGETS.kaduna.facilities}</td>
                  <td className="py-2 text-right font-medium">{SAMPLING_TARGETS.total.facilities}</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">Caregiver Target</td>
                  <td className="py-2 pr-4 text-right">{SAMPLING_TARGETS.kano.facilities * 3}</td>
                  <td className="py-2 pr-4 text-right">{SAMPLING_TARGETS.kaduna.facilities * 3}</td>
                  <td className="py-2 text-right font-medium">{SAMPLING_TARGETS.total.facilities * 3}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Stratum Allocation">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-4">Stratum</th>
                  <th className="pb-2 pr-4 text-right">Kano</th>
                  <th className="pb-2 pr-4 text-right">Kaduna</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">SC Census</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.sc_census.kano}</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.sc_census.kaduna}</td>
                  <td className="py-2 text-right font-medium">{STRATUM_TARGETS.sc_census.total}</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">Certainty</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.certainty.kano}</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.certainty.kaduna}</td>
                  <td className="py-2 text-right font-medium">{STRATUM_TARGETS.certainty.total}</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">Random Reporting</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.random_reporting.kano}</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.random_reporting.kaduna}</td>
                  <td className="py-2 text-right font-medium">{STRATUM_TARGETS.random_reporting.total}</td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">Random Non-Reporting</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.random_non_reporting.kano}</td>
                  <td className="py-2 pr-4 text-right">{STRATUM_TARGETS.random_non_reporting.kaduna}</td>
                  <td className="py-2 text-right font-medium">{STRATUM_TARGETS.random_non_reporting.total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Sampling Weights">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3">State</th>
                  <th className="pb-2 pr-3">Stratum</th>
                  <th className="pb-2 pr-3 text-right">Frame</th>
                  <th className="pb-2 pr-3 text-right">Sample</th>
                  <th className="pb-2 text-right">Weight</th>
                </tr>
              </thead>
              <tbody>
                {SAMPLING_WEIGHTS.map((w, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-1.5 pr-3 capitalize">{w.state}</td>
                    <td className="py-1.5 pr-3">{w.stratum}</td>
                    <td className="py-1.5 pr-3 text-right">{w.frameN}</td>
                    <td className="py-1.5 pr-3 text-right">{w.sampleN}</td>
                    <td className="py-1.5 text-right font-medium">{w.designWeight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="RUTF & Reconciliation Parameters">
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Sachets per carton</span>
              <span className="font-medium">{DEFAULT_PARAMS.sachetsPerCarton}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Sachets per treatment course</span>
              <span className="font-medium">{DEFAULT_PARAMS.sachetsPerCourse}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Wastage allowance</span>
              <span className="font-medium">{(DEFAULT_PARAMS.wastageAllowance * 100).toFixed(0)}%</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Match tolerance (gap threshold)</span>
              <span className="font-medium">{(DEFAULT_PARAMS.matchTolerance * 100).toFixed(0)}%</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Submission Summary">
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Completed Facility Visits</span>
              <span className="font-medium">{completed.length}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Facilities with Stock Cards</span>
              <span className="font-medium">{withCards}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Total Stock Cards Extracted</span>
              <span className="font-medium">{totalStockCards}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Facilities with Partner Support</span>
              <span className="font-medium">{withPartners}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Total Partner Records</span>
              <span className="font-medium">{totalPartners}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Distinct Partners</span>
              <span className="font-medium">{new Set(completed.flatMap(f => f.partners.map(p => p.pt_code))).size}</span>
            </div>
          </div>
        </SectionCard>

      </div>
    </div>
  )
}
