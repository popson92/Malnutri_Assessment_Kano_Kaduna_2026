import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { PageHeader, SectionCard, KpiCard } from '@/components/ui'
import { useStore } from '@/store'
import { lgaSummaries, completedFacilities } from '@/analytics/indicators'
import {
  buildFacilitySummaries, buildLgaAgreementSummaries, buildFacilityMonthRecords,
  formatPct, formatRatio,
  SIMPLIFIED_BAND_COLORS, SIMPLIFIED_BAND_LABELS,
} from '@/analytics/facilityReconciliationAnalytics'
import { Layers, Building2, Users, CheckCircle, AlertTriangle, Package, TrendingUp } from 'lucide-react'

export default function LgaDeepDive() {
  const { facilities, caregivers, filters, setFilter } = useStore()
  const lgaData = useMemo(() => lgaSummaries(facilities, caregivers), [facilities, caregivers])
  const completed = useMemo(() => completedFacilities(facilities), [facilities])

  const selectedLga = filters.lga
  const lgaProfile = selectedLga ? lgaData.find(l => l.lga === selectedLga) : null

  const fmRecords = useMemo(() => buildFacilityMonthRecords(completed), [completed])
  const lgaRecon = useMemo(() => buildLgaAgreementSummaries(fmRecords), [fmRecords])
  const lgaReconMap = useMemo(() => {
    const map = new Map<string, (typeof lgaRecon)[0]>()
    for (const l of lgaRecon) map.set(l.lga, l)
    return map
  }, [lgaRecon])

  const facSummaries = useMemo(() => buildFacilitySummaries(completed), [completed])
  const facSummaryMap = useMemo(() => {
    const map = new Map<string, (typeof facSummaries)[0]>()
    for (const s of facSummaries) map.set(s.facilityCode, s)
    return map
  }, [facSummaries])

  const sortedLgas = useMemo(() =>
    [...lgaData].sort((a, b) => b.completed - a.completed).filter(l => l.sampled > 0),
  [lgaData])

  const lgaFacilities = useMemo(() =>
    selectedLga ? completed.filter(f => f.a_lga === selectedLga) : [],
  [completed, selectedLga])

  if (!selectedLga) {
    return (
      <div>
        <PageHeader
          title="LGA Deep Dive"
          description="Select an LGA from the filter bar or the table below for a comprehensive profile"
        />

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 mb-6">
          <KpiCard title="Total LGAs" value={lgaData.filter(l => l.sampled > 0).length} icon={<Layers size={18} />} />
          <KpiCard title="LGAs Reached" value={lgaData.filter(l => l.visited > 0).length} icon={<CheckCircle size={18} />} rail="success" />
          <KpiCard title="Fully Complete" value={lgaData.filter(l => l.completed >= l.sampled && l.sampled > 0).length} icon={<Building2 size={18} />} rail="primary" />
          <KpiCard title="With Flags" value={lgaData.filter(l => l.qualityFlags > 0).length} icon={<AlertTriangle size={18} />} rail="warning" />
        </div>

        <SectionCard title="LGA Completion Overview" subtitle="Click an LGA to view its full profile">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3">State</th>
                  <th className="pb-2 pr-3">LGA</th>
                  <th className="pb-2 pr-3 text-right">Target</th>
                  <th className="pb-2 pr-3 text-right">Visited</th>
                  <th className="pb-2 pr-3 text-right">Completed</th>
                  <th className="pb-2 pr-3 text-right">%</th>
                  <th className="pb-2 pr-3 text-right">Agree%</th>
                  <th className="pb-2 pr-3 text-right">V.Ratio</th>
                  <th className="pb-2 pr-3 text-right">±20%</th>
                  <th className="pb-2 pr-3 text-right">CG Done</th>
                  <th className="pb-2 text-right">Flags</th>
                </tr>
              </thead>
              <tbody>
                {sortedLgas.map(l => (
                  <tr
                    key={l.lga}
                    className="border-b border-border/50 cursor-pointer hover:bg-pale-blue transition-colors"
                    onClick={() => setFilter('lga', l.lga)}
                  >
                    <td className="py-2 pr-3 capitalize">{l.state}</td>
                    <td className="py-2 pr-3 font-medium">{l.lgaLabel}</td>
                    <td className="py-2 pr-3 text-right">{l.sampled}</td>
                    <td className="py-2 pr-3 text-right">{l.visited}</td>
                    <td className="py-2 pr-3 text-right">{l.completed}</td>
                    <td className="py-2 pr-3 text-right">
                      {l.sampled > 0 ? `${Math.round(l.completed / l.sampled * 100)}%` : '—'}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {(() => {
                        const r = lgaReconMap.get(l.lga)
                        if (!r || r.overallAgreementPct == null) return <span className="text-muted">—</span>
                        return <span className={r.overallAgreementPct >= 80 ? 'text-success' : r.overallAgreementPct >= 60 ? 'text-amber-600' : 'text-danger'}>{r.overallAgreementPct.toFixed(0)}%</span>
                      })()}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {(() => {
                        const r = lgaReconMap.get(l.lga)
                        return r?.overallVerificationRatio != null ? r.overallVerificationRatio.toFixed(2) : '—'
                      })()}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {(() => {
                        const r = lgaReconMap.get(l.lga)
                        if (!r || r.pctWithinTolerance == null) return <span className="text-muted">—</span>
                        return <span className={r.pctWithinTolerance >= 70 ? 'text-success' : 'text-amber-600'}>{r.pctWithinTolerance.toFixed(0)}%</span>
                      })()}
                    </td>
                    <td className="py-2 pr-3 text-right">{l.caregiverCompleted}</td>
                    <td className="py-2 text-right">
                      {l.qualityFlags > 0 ? (
                        <span className="badge-warning">{l.qualityFlags}</span>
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
      </div>
    )
  }

  // LGA profile view
  const totalRep = lgaFacilities.reduce((s, f) => s + (f.c_tot_rep ?? 0), 0)
  const totalVer = lgaFacilities.reduce((s, f) => s + (f.c_tot_ver ?? 0), 0)
  const stockoutFacs = lgaFacilities.filter(f => (f.c_stock_months ?? 0) > 0).length
  const lowDq = lgaFacilities.filter(f => f.h_dq === 'low').length
  const lgaReconProfile = lgaReconMap.get(selectedLga)

  return (
    <div>
      <PageHeader
        title={`${lgaProfile?.lgaLabel ?? selectedLga} — LGA Profile`}
        description={`${lgaProfile?.state ?? ''} State · Detailed LGA-level assessment profile`}
        action={
          <button
            onClick={() => setFilter('lga', null)}
            className="text-xs text-primary hover:underline"
          >
            ← All LGAs
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5 mb-6">
        <KpiCard title="Target" value={lgaProfile?.sampled ?? 0} icon={<Building2 size={18} />} />
        <KpiCard title="Completed" value={lgaProfile?.completed ?? 0} icon={<CheckCircle size={18} />} rail="success" />
        <KpiCard title="Reported Admissions" value={totalRep.toLocaleString()} icon={<Users size={18} />} />
        <KpiCard title="Verified Admissions" value={totalVer.toLocaleString()} icon={<CheckCircle size={18} />} rail="primary" />
        {lgaReconProfile && lgaReconProfile.overallAgreementPct != null && (
          <KpiCard
            title="Agreement"
            value={formatPct(lgaReconProfile.overallAgreementPct)}
            subtitle={`V.Ratio: ${formatRatio(lgaReconProfile.overallVerificationRatio)}`}
            icon={<TrendingUp size={18} />}
            rail={lgaReconProfile.overallAgreementPct >= 80 ? 'success' : lgaReconProfile.overallAgreementPct >= 60 ? 'warning' : 'danger'}
          />
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Facility Reconciliation" subtitle="IMAM agreement per facility in this LGA">
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3">Facility</th>
                  <th className="pb-2 pr-3">Team</th>
                  <th className="pb-2 pr-3 text-right">IMAM</th>
                  <th className="pb-2 pr-3 text-right">Register</th>
                  <th className="pb-2 pr-3 text-right">Agree%</th>
                  <th className="pb-2 pr-3">Band</th>
                  <th className="pb-2 text-right">±20%</th>
                </tr>
              </thead>
              <tbody>
                {lgaFacilities.map(f => {
                  const rs = facSummaryMap.get(f.a_fac)
                  return (
                    <tr key={f._uuid} className="border-b border-border/50">
                      <td className="py-1.5 pr-3 font-medium max-w-[140px] truncate">{f.pre_fname}</td>
                      <td className="py-1.5 pr-3 text-muted">{f.a_team}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{rs?.totalImam ?? '—'}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{rs?.totalFacility ?? '—'}</td>
                      <td className="py-1.5 pr-3 text-right">
                        {rs?.overallAgreementPct != null ? (
                          <span className={rs.overallAgreementPct >= 80 ? 'text-success' : rs.overallAgreementPct >= 60 ? 'text-amber-600' : 'text-danger'}>
                            {rs.overallAgreementPct.toFixed(1)}%
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-1.5 pr-3">
                        {rs ? (
                          <span className="inline-block rounded-full px-1.5 py-0.5 text-[9px] font-medium text-white" style={{ backgroundColor: SIMPLIFIED_BAND_COLORS[rs.overallSimplifiedBand] }}>
                            {SIMPLIFIED_BAND_LABELS[rs.overallSimplifiedBand]}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-1.5 text-right">
                        {rs?.pctMonthsWithinTolerance != null ? (
                          <span className={rs.pctMonthsWithinTolerance >= 70 ? 'text-success' : 'text-amber-600'}>
                            {rs.pctMonthsWithinTolerance.toFixed(0)}%
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="LGA Summary">
          <div className="space-y-3 text-xs">
            {lgaReconProfile && (
              <>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted">IMAM Agreement</span>
                  <span className="font-medium">{formatPct(lgaReconProfile.overallAgreementPct)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted">Verification Ratio</span>
                  <span className="font-medium">{formatRatio(lgaReconProfile.overallVerificationRatio)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted">Within ±20% tolerance</span>
                  <span className={`font-medium ${(lgaReconProfile.pctWithinTolerance ?? 0) >= 70 ? 'text-success' : 'text-amber-600'}`}>{formatPct(lgaReconProfile.pctWithinTolerance)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted">Signed discrepancy</span>
                  <span className={`font-medium ${lgaReconProfile.signedDiscrepancy > 0 ? 'text-amber-600' : lgaReconProfile.signedDiscrepancy < 0 ? 'text-danger' : ''}`}>
                    {lgaReconProfile.signedDiscrepancy > 0 ? '+' : ''}{lgaReconProfile.signedDiscrepancy}
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Stockout facilities</span>
              <span className="font-medium">{stockoutFacs}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Low data quality</span>
              <span className={`font-medium ${lowDq > 0 ? 'text-danger' : ''}`}>{lowDq}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Caregiver interviews</span>
              <span className="font-medium">{lgaProfile?.caregiverCompleted ?? 0} / {lgaProfile?.caregiverTarget ?? 0}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-border/50">
              <span className="text-muted">Replacements</span>
              <span className="font-medium">{lgaProfile?.replacements ?? 0}</span>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
