import { useMemo } from 'react'
import { PageHeader, SectionCard } from '@/components/ui'
import { useStore } from '@/store'
import { SAMPLING_TARGETS, STRATUM_TARGETS } from '@/config/geo'
import { REFERENCE_MONTHS, DEFAULT_PARAMS, FORM_VERSIONS } from '@/config/fieldMappings'
import { SAMPLING_WEIGHTS } from '@/data/samplingFrame'
import { FACILITY_MASTER } from '@/data/facilityMaster'
import { PRELOAD_RECORD_COUNT } from '@/data/monthlyPreload'
import { TEAM_ROSTER, getAssignedTeams } from '@/data/teamRoster'
import { completedFacilities } from '@/analytics/indicators'

export default function DataSettings() {
  const { syncStatus, refreshData, allFacilities, facilities } = useStore()
  const dataMode = syncStatus.dataMode === 'development' ? 'dev' : syncStatus.dataMode
  const assignedTeams = getAssignedTeams()
  const isAwaiting = syncStatus.error?.includes('Awaiting submissions')
  const observedTeams = [...new Set(allFacilities.map(f => f.a_team).filter(Boolean))]
  const unmatchedTeams = observedTeams.filter(t => !TEAM_ROSTER.some(r => r.code === t))

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const totalStockCards = completed.reduce((s, f) => s + f.stockCards.length, 0)
  const totalPartners = completed.reduce((s, f) => s + f.partners.length, 0)
  const withPartners = completed.filter(f => f.partners.length > 0).length
  const withCards = completed.filter(f => f.e1 === 'yes_sighted').length

  return (
    <div>
      <PageHeader title="Data & Settings" description="Data source configuration, sync status and system parameters" />

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Data Source & Connection">
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-3">
              <div className={`h-3 w-3 rounded-full ${
                isAwaiting ? 'bg-amber-500' :
                syncStatus.connected ? 'bg-success' :
                syncStatus.error ? 'bg-danger' : 'bg-primary'
              }`} />
              <span className="font-medium">
                {isAwaiting ? 'Connected — Awaiting Submissions' :
                 syncStatus.connected ? 'Connected' :
                 syncStatus.error ? 'Error' : 'Idle'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><span className="text-muted">Data Mode:</span><p className="font-medium capitalize">{dataMode}</p></div>
              <div><span className="text-muted">Last Sync:</span><p className="font-medium">{syncStatus.lastSync ? new Date(syncStatus.lastSync).toLocaleString() : 'Never'}</p></div>
              <div><span className="text-muted">Facility Submissions:</span><p className="font-medium">{syncStatus.facilityCount}</p></div>
              <div><span className="text-muted">Caregiver Submissions:</span><p className="font-medium">{syncStatus.caregiverCount}</p></div>
              <div><span className="text-muted">Facility Form Version:</span><p className="font-medium">{FORM_VERSIONS.facility.current}</p></div>
              <div><span className="text-muted">Caregiver Form Version:</span><p className="font-medium">{FORM_VERSIONS.caregiver.current}</p></div>
            </div>
            <button
              onClick={refreshData}
              className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary/90 transition-colors"
            >
              Refresh Data
            </button>
            {syncStatus.error && !isAwaiting && (
              <div className="mt-2 rounded-lg bg-red-50 border border-red-200 p-3">
                <p className="text-red-800 font-medium">Connection Error</p>
                <p className="text-red-600 mt-1">{syncStatus.error}</p>
              </div>
            )}
            {isAwaiting && (
              <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 p-3">
                <p className="text-amber-800 font-medium">Awaiting Submissions</p>
                <p className="text-amber-700 mt-1">The KoboToolbox forms are connected but contain no submissions yet. Reference data (sampling frame, teams, administrative preload) are available.</p>
              </div>
            )}
          </div>
        </SectionCard>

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
              <span className="text-muted">Observed Teams (submissions)</span>
              <span className="font-medium">{observedTeams.length}</span>
            </div>
            {unmatchedTeams.length > 0 && (
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Unmatched Team IDs</span>
                <span className="font-medium text-amber-600">{unmatchedTeams.length}</span>
              </div>
            )}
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

        <SectionCard title="KoboToolbox Configuration">
          <div className="space-y-2 text-xs">
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
              <p className="text-amber-800 font-medium">Credentials are stored server-side only</p>
              <p className="mt-1 text-amber-700">The API token is never exposed in browser code. All KoboToolbox API calls are proxied through Netlify Functions.</p>
            </div>
            <div className="mt-3 space-y-1.5">
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Base URL</span>
                <span className="font-medium">kf.kobotoolbox.org</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Facility Asset UID</span>
                <span className="font-mono text-[10px]">argvRAbX8juLVZr3KuGfw6</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Caregiver Asset UID</span>
                <span className="font-mono text-[10px]">aAn9MLAuUAH8dsAVBXWEv9</span>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
