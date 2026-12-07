import { useMemo, useState, useCallback } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, ComposedChart,
} from 'recharts'
import { PageHeader, SectionCard, StatusBadge } from '@/components/ui'
import { ChartTooltip } from '@/components/charts'
import { useStore } from '@/store'
import { getLgaLabel } from '@/config/geo'
import { computeFacilityCompleteness } from '@/analytics/sectionCompleteness'
import { DEFAULT_PARAMS, REFERENCE_MONTHS } from '@/config/fieldMappings'
import { getMasterFacility } from '@/data/facilityMaster'
import { getPreloadForFacility, getPreloadRecord } from '@/data/monthlyPreload'
import { analyzeFacilityCoverage, analyzeStockCard } from '@/analytics/stockCardAnalytics'
import {
  buildFacilitySummaries, formatPct, formatRatio,
  SIMPLIFIED_BAND_LABELS, SIMPLIFIED_BAND_COLORS,
  type FacilitySummary,
} from '@/analytics/facilityReconciliationAnalytics'
import { Settings2, ChevronDown, ChevronUp, Eye, EyeOff, Download } from 'lucide-react'
import type { FacilityRecord, MonthlyRecord } from '@/types'

type Tab = 'table' | 'charts'

interface FacilityRow {
  uuid: string
  code: string
  name: string
  state: string
  lga: string
  team: string
  stratum: string
  date: string
  outcome: string
  dq: string | null
  // Admissions
  regAdm: number | null
  imamAdm: number | null
  dhis2Adm: number | null
  verRatio: number | null
  // Outcomes
  cureRate: number | null
  defRate: number | null
  deathRate: number | null
  // RUTF
  rutfMatch: string | null
  rutfUnexp: number | null
  impliedCourses: number | null
  // Stock Cards
  scCards: number
  scCovPct: number
  scReconDiscrep: number
  scWithinTol: boolean | null
  // Records
  dRev: number | null
  dValid: number | null
  dInvalid: number | null
  // Reconciliation
  reconAgreement: number | null
  reconRatio: number | null
  reconBand: string
  reconBandColor: string
  reconWithinTol: number | null
  reconStockouts: number
  reconDiscrepancy: number
  // Coverage
  monthsAvail: number | null
  completeness: number
}

type ColGroup = 'id' | 'admission' | 'outcomes' | 'reconciliation' | 'rutf' | 'stockCards' | 'records' | 'coverage'

const COL_GROUPS: { key: ColGroup; label: string; cols: string[] }[] = [
  { key: 'id', label: 'Identification', cols: ['code', 'name', 'lga', 'team', 'date', 'outcome', 'dq'] },
  { key: 'admission', label: 'Admissions', cols: ['regAdm', 'imamAdm', 'dhis2Adm', 'verRatio'] },
  { key: 'reconciliation', label: 'IMAM Reconciliation', cols: ['reconAgreement', 'reconRatio', 'reconBand', 'reconWithinTol', 'reconStockouts', 'reconDiscrepancy'] },
  { key: 'outcomes', label: 'Treatment Outcomes', cols: ['cureRate', 'defRate', 'deathRate'] },
  { key: 'rutf', label: 'RUTF', cols: ['rutfMatch', 'rutfUnexp', 'impliedCourses'] },
  { key: 'stockCards', label: 'Stock Cards', cols: ['scCards', 'scCovPct', 'scReconDiscrep', 'scWithinTol'] },
  { key: 'records', label: 'Patient Records', cols: ['dRev', 'dValid', 'dInvalid'] },
  { key: 'coverage', label: 'Coverage', cols: ['monthsAvail', 'completeness'] },
]

function computeImpliedCourses(f: FacilityRecord): number | null {
  const sachets = f.c_sach_adm ?? f.e_acc_sach
  if (sachets == null || sachets <= 0) return null
  const { sachetsPerCourse, wastageAllowance } = DEFAULT_PARAMS
  return Math.floor(sachets / (sachetsPerCourse * (1 + wastageAllowance)))
}

function buildRow(f: FacilityRecord, reconMap: Map<string, FacilitySummary>): FacilityRow {
  const comp = computeFacilityCompleteness(f)
  const exits = f.c_exits
  const cov = f.a_outcome === 'completed' ? analyzeFacilityCoverage(f) : null
  const rs = reconMap.get(f.a_fac)
  return {
    uuid: f._uuid,
    code: f.a_fac,
    name: f.pre_fname,
    state: f.a_state,
    lga: f.a_lga,
    team: f.a_team,
    stratum: f.pre_stratum,
    date: f.a_date,
    outcome: f.a_outcome,
    dq: f.h_dq ?? null,
    regAdm: f.c_tot_ver,
    imamAdm: f.c_tot_imam,
    dhis2Adm: f.c_tot_dhis2,
    verRatio: f.c_rate,
    cureRate: exits && exits > 0 ? ((f.c_tot_cured ?? 0) / exits) : null,
    defRate: exits && exits > 0 ? ((f.c_tot_def ?? 0) / exits) : null,
    deathRate: exits && exits > 0 ? ((f.c_tot_died ?? 0) / exits) : null,
    reconAgreement: rs?.overallAgreementPct ?? null,
    reconRatio: rs?.overallVerificationRatio ?? null,
    reconBand: rs ? SIMPLIFIED_BAND_LABELS[rs.overallSimplifiedBand] : '—',
    reconBandColor: rs ? SIMPLIFIED_BAND_COLORS[rs.overallSimplifiedBand] : '#94A3B8',
    reconWithinTol: rs?.pctMonthsWithinTolerance ?? null,
    reconStockouts: rs?.stockoutMonths ?? 0,
    reconDiscrepancy: rs?.overallSignedDiscrepancy ?? 0,
    rutfMatch: f.e_match,
    rutfUnexp: f.e_unexp,
    impliedCourses: computeImpliedCourses(f),
    scCards: cov?.cardsSubmitted ?? 0,
    scCovPct: cov?.coveragePct ?? 0,
    scReconDiscrep: cov?.reconDiscrepancies ?? 0,
    scWithinTol: cov?.withinTolerance ?? null,
    dRev: f.d_rev,
    dValid: f.d_valid,
    dInvalid: f.d_invalid,
    monthsAvail: f.c_months_avail,
    completeness: comp.overall,
  }
}

type SortKey = keyof FacilityRow

export default function FacilityExplorer() {
  const { facilities } = useStore()
  const [tab, setTab] = useState<Tab>('table')
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [visibleGroups, setVisibleGroups] = useState<Set<ColGroup>>(
    new Set(['id', 'admission', 'reconciliation', 'outcomes'])
  )
  const [showColSettings, setShowColSettings] = useState(false)
  const pageSize = 30

  const reconMap = useMemo(() => {
    const summaries = buildFacilitySummaries(facilities)
    const map = new Map<string, FacilitySummary>()
    for (const s of summaries) map.set(s.facilityCode, s)
    return map
  }, [facilities])

  const rows = useMemo(() => facilities.map(f => buildRow(f, reconMap)), [facilities, reconMap])

  const filtered = useMemo(() => {
    let list = rows
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.lga.toLowerCase().includes(q) ||
        r.team.toLowerCase().includes(q)
      )
    }
    list = [...list].sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av
      }
      const cmp = String(av).localeCompare(String(bv))
      return sortDir === 'asc' ? cmp : -cmp
    })
    return list
  }, [rows, search, sortKey, sortDir])

  const pageCount = Math.ceil(filtered.length / pageSize)
  const pageData = filtered.slice(page * pageSize, (page + 1) * pageSize)

  const toggleSort = useCallback((key: SortKey) => {
    setSortKey(prev => {
      if (prev === key) {
        setSortDir(d => d === 'asc' ? 'desc' : 'asc')
        return key
      }
      setSortDir('desc')
      return key
    })
  }, [])

  const toggleGroup = (g: ColGroup) => {
    if (g === 'id') return
    setVisibleGroups(prev => {
      const next = new Set(prev)
      if (next.has(g)) next.delete(g)
      else next.add(g)
      return next
    })
  }

  const selectedFac = facilities.find(f => f._uuid === selected)
  const selectedCompleteness = useMemo(
    () => selectedFac ? computeFacilityCompleteness(selectedFac) : null,
    [selectedFac],
  )

  const pct = (v: number | null) => v != null ? `${(v * 100).toFixed(1)}%` : '—'
  const num = (v: number | null) => v != null ? v.toLocaleString() : '—'
  const SortArrow = ({ col }: { col: SortKey }) =>
    sortKey === col ? (sortDir === 'asc' ? <ChevronUp size={10} className="inline" /> : <ChevronDown size={10} className="inline" />) : null

  // Chart data
  const monthlyTrendData = useMemo(() => {
    const completed = facilities.filter(f => f.a_outcome === 'completed')
    const monthMap = new Map<string, { regAdm: number; imamAdm: number; implied: number; count: number }>()
    for (const f of completed) {
      for (const m of f.monthlyData) {
        const label = m.m_label || `Month ${m.m_idx}`
        const existing = monthMap.get(label) ?? { regAdm: 0, imamAdm: 0, implied: 0, count: 0 }
        existing.regAdm += m.m_sumin ?? 0
        existing.imamAdm += m.m_imam ?? 0
        existing.count++
        monthMap.set(label, existing)
      }
    }
    return [...monthMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, d]) => ({ month: month.slice(0, 7), regAdm: d.regAdm, imamAdm: d.imamAdm }))
  }, [facilities])

  const rutfChartData = useMemo(() => {
    const completed = facilities.filter(f => f.a_outcome === 'completed')
    const monthMap = new Map<string, { regAdm: number; implied: number }>()
    for (const f of completed) {
      for (const m of f.monthlyData) {
        const label = m.m_label || `Month ${m.m_idx}`
        const existing = monthMap.get(label) ?? { regAdm: 0, implied: 0 }
        existing.regAdm += m.m_sumin ?? 0
        monthMap.set(label, existing)
      }
      if (f.e_courses != null && f.c_months_avail != null && f.c_months_avail > 0) {
        const perMonth = f.e_courses / f.c_months_avail
        for (const m of f.monthlyData) {
          if (m.m_avail === 'yes') {
            const label = m.m_label || `Month ${m.m_idx}`
            const existing = monthMap.get(label) ?? { regAdm: 0, implied: 0 }
            existing.implied += Math.round(perMonth)
            monthMap.set(label, existing)
          }
        }
      }
    }
    return [...monthMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, d]) => ({ month: month.slice(0, 7), 'Register Admissions': d.regAdm, 'RUTF-Implied Courses': d.implied }))
  }, [facilities])

  return (
    <div>
      <PageHeader title="Facility Explorer" description="Comprehensive facility-level indicators, monthly trends and commodity analysis" />

      <div className="mb-4 flex gap-1 border-b border-border">
        {([
          ['table', 'Indicator Table'],
          ['charts', 'Monthly Trends'],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? 'tab-btn tab-btn-active' : 'tab-btn'}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'table' && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Search facilities, LGAs, teams, codes..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0) }}
              className="rounded-lg border border-border px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 w-72"
            />
            <span className="text-xs text-muted">{filtered.length} facilities</span>

            <div className="ml-auto relative">
              <button
                onClick={() => setShowColSettings(v => !v)}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs bg-white hover:bg-pale-blue"
              >
                <Settings2 size={13} /> Columns
              </button>
              {showColSettings && (
                <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-lg border border-border bg-white shadow-lg p-3">
                  <p className="text-[10px] font-medium text-muted uppercase mb-2">Column Groups</p>
                  {COL_GROUPS.map(g => (
                    <label key={g.key} className="flex items-center gap-2 py-1 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={visibleGroups.has(g.key)}
                        onChange={() => toggleGroup(g.key)}
                        disabled={g.key === 'id'}
                        className="rounded"
                      />
                      {visibleGroups.has(g.key) ? <Eye size={12} /> : <EyeOff size={12} className="text-muted" />}
                      <span>{g.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <SectionCard title="Facility Indicators">
              <div className="overflow-x-auto">
                <table className="w-full text-xs whitespace-nowrap">
                  <thead>
                    {/* Group header row */}
                    <tr className="border-b border-border/50">
                      {visibleGroups.has('id') && <th colSpan={7} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left">Identification</th>}
                      {visibleGroups.has('admission') && <th colSpan={4} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">Admissions</th>}
                      {visibleGroups.has('reconciliation') && <th colSpan={6} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">IMAM Reconciliation</th>}
                      {visibleGroups.has('outcomes') && <th colSpan={3} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">Treatment</th>}
                      {visibleGroups.has('rutf') && <th colSpan={3} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">RUTF</th>}
                      {visibleGroups.has('stockCards') && <th colSpan={4} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">Stock Cards</th>}
                      {visibleGroups.has('records') && <th colSpan={3} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">Records</th>}
                      {visibleGroups.has('coverage') && <th colSpan={2} className="pb-1 text-[10px] font-medium text-primary uppercase tracking-wider text-left border-l border-border/50 pl-2">Coverage</th>}
                    </tr>
                    {/* Column header row */}
                    <tr className="border-b text-left text-muted">
                      {visibleGroups.has('id') && (
                        <>
                          <th className="pb-2 pr-2 cursor-pointer select-none sticky left-0 bg-white z-10" onClick={() => toggleSort('code')}>Code <SortArrow col="code" /></th>
                          <th className="pb-2 pr-2 cursor-pointer select-none sticky left-[60px] bg-white z-10" onClick={() => toggleSort('name')}>Facility <SortArrow col="name" /></th>
                          <th className="pb-2 pr-2 cursor-pointer select-none" onClick={() => toggleSort('lga')}>LGA <SortArrow col="lga" /></th>
                          <th className="pb-2 pr-2">Team</th>
                          <th className="pb-2 pr-2 cursor-pointer select-none" onClick={() => toggleSort('date')}>Date <SortArrow col="date" /></th>
                          <th className="pb-2 pr-2 cursor-pointer select-none" onClick={() => toggleSort('outcome')}>Status <SortArrow col="outcome" /></th>
                          <th className="pb-2 pr-2 cursor-pointer select-none" onClick={() => toggleSort('dq')}>DQ <SortArrow col="dq" /></th>
                        </>
                      )}
                      {visibleGroups.has('admission') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2 cursor-pointer select-none" onClick={() => toggleSort('regAdm')}>Register <SortArrow col="regAdm" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('imamAdm')}>IMAM <SortArrow col="imamAdm" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('dhis2Adm')}>DHIS2 <SortArrow col="dhis2Adm" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('verRatio')}>V.Ratio <SortArrow col="verRatio" /></th>
                        </>
                      )}
                      {visibleGroups.has('reconciliation') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2 cursor-pointer select-none" onClick={() => toggleSort('reconAgreement')}>Agree% <SortArrow col="reconAgreement" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('reconRatio')}>V.Ratio <SortArrow col="reconRatio" /></th>
                          <th className="pb-2 pr-2 cursor-pointer select-none" onClick={() => toggleSort('reconBand')}>Band <SortArrow col="reconBand" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('reconWithinTol')}>±Tol% <SortArrow col="reconWithinTol" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('reconStockouts')}>Stockouts <SortArrow col="reconStockouts" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('reconDiscrepancy')}>Discrep <SortArrow col="reconDiscrepancy" /></th>
                        </>
                      )}
                      {visibleGroups.has('outcomes') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2 cursor-pointer select-none" onClick={() => toggleSort('cureRate')}>Cure <SortArrow col="cureRate" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('defRate')}>Default <SortArrow col="defRate" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('deathRate')}>Death <SortArrow col="deathRate" /></th>
                        </>
                      )}
                      {visibleGroups.has('rutf') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2">Match</th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('rutfUnexp')}>Unexp <SortArrow col="rutfUnexp" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('impliedCourses')}>Implied <SortArrow col="impliedCourses" /></th>
                        </>
                      )}
                      {visibleGroups.has('stockCards') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2 cursor-pointer select-none" onClick={() => toggleSort('scCards')}>Cards <SortArrow col="scCards" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('scCovPct')}>Coverage <SortArrow col="scCovPct" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('scReconDiscrep')}>Discrep <SortArrow col="scReconDiscrep" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('scWithinTol')}>Tolerance <SortArrow col="scWithinTol" /></th>
                        </>
                      )}
                      {visibleGroups.has('records') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2 cursor-pointer select-none" onClick={() => toggleSort('dRev')}>Reviewed <SortArrow col="dRev" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('dValid')}>Valid <SortArrow col="dValid" /></th>
                          <th className="pb-2 pr-2 text-right cursor-pointer select-none" onClick={() => toggleSort('dInvalid')}>Invalid <SortArrow col="dInvalid" /></th>
                        </>
                      )}
                      {visibleGroups.has('coverage') && (
                        <>
                          <th className="pb-2 pr-2 text-right border-l border-border/50 pl-2 cursor-pointer select-none" onClick={() => toggleSort('monthsAvail')}>Months <SortArrow col="monthsAvail" /></th>
                          <th className="pb-2 text-right cursor-pointer select-none" onClick={() => toggleSort('completeness')}>Complete <SortArrow col="completeness" /></th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {pageData.map(r => (
                      <tr
                        key={r.uuid}
                        className={`border-b border-border/30 cursor-pointer hover:bg-pale-blue/40 ${selected === r.uuid ? 'bg-selected-bg/50' : ''}`}
                        onClick={() => setSelected(r.uuid)}
                      >
                        {visibleGroups.has('id') && (
                          <>
                            <td className="py-1.5 pr-2 font-mono text-[10px] sticky left-0 bg-white z-10">{r.code}</td>
                            <td className="py-1.5 pr-2 font-medium sticky left-[60px] bg-white z-10 max-w-[160px] truncate">{r.name}</td>
                            <td className="py-1.5 pr-2 text-muted">{getLgaLabel(r.lga)}</td>
                            <td className="py-1.5 pr-2 text-muted">{r.team}</td>
                            <td className="py-1.5 pr-2 text-muted">{r.date}</td>
                            <td className="py-1.5 pr-2"><StatusBadge status={r.outcome} /></td>
                            <td className="py-1.5 pr-2">
                              {r.dq ? <span className={r.dq === 'low' ? 'text-danger font-medium' : r.dq === 'medium' ? 'text-amber-600' : 'text-success'}>{r.dq}</span> : '—'}
                            </td>
                          </>
                        )}
                        {visibleGroups.has('admission') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2 tabular-nums">{num(r.regAdm)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{num(r.imamAdm)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{num(r.dhis2Adm)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              {r.verRatio != null ? (
                                <span className={r.verRatio > 1.5 ? 'text-danger font-medium' : r.verRatio < 0.5 ? 'text-amber-600' : ''}>{r.verRatio.toFixed(2)}</span>
                              ) : '—'}
                            </td>
                          </>
                        )}
                        {visibleGroups.has('reconciliation') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2 tabular-nums">
                              {r.reconAgreement != null ? (
                                <span className={r.reconAgreement >= 80 ? 'text-success' : r.reconAgreement >= 60 ? 'text-amber-600' : 'text-danger'}>
                                  {r.reconAgreement.toFixed(1)}%
                                </span>
                              ) : '—'}
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              {r.reconRatio != null ? r.reconRatio.toFixed(2) : '—'}
                            </td>
                            <td className="py-1.5 pr-2">
                              <span className="inline-block rounded-full px-1.5 py-0.5 text-[9px] font-medium text-white" style={{ backgroundColor: r.reconBandColor }}>
                                {r.reconBand}
                              </span>
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              {r.reconWithinTol != null ? (
                                <span className={r.reconWithinTol >= 70 ? 'text-success' : 'text-amber-600'}>
                                  {r.reconWithinTol.toFixed(0)}%
                                </span>
                              ) : '—'}
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              {r.reconStockouts > 0 ? <span className="text-danger font-medium">{r.reconStockouts}</span> : '0'}
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              <span className={r.reconDiscrepancy > 0 ? 'text-amber-600' : r.reconDiscrepancy < 0 ? 'text-danger' : ''}>
                                {r.reconDiscrepancy > 0 ? '+' : ''}{r.reconDiscrepancy}
                              </span>
                            </td>
                          </>
                        )}
                        {visibleGroups.has('outcomes') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2 tabular-nums">{pct(r.cureRate)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{pct(r.defRate)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{pct(r.deathRate)}</td>
                          </>
                        )}
                        {visibleGroups.has('rutf') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2">
                              {r.rutfMatch === 'yes' ? <span className="text-success">Yes</span> : r.rutfMatch === 'no' ? <span className="text-danger">No</span> : '—'}
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{num(r.rutfUnexp)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{num(r.impliedCourses)}</td>
                          </>
                        )}
                        {visibleGroups.has('stockCards') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2 tabular-nums">{r.scCards || '—'}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              <span className={r.scCovPct === 100 ? 'text-success' : r.scCovPct >= 50 ? 'text-amber-600' : r.scCovPct > 0 ? 'text-danger' : ''}>
                                {r.scCovPct > 0 ? `${r.scCovPct}%` : '—'}
                              </span>
                            </td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">
                              {r.scReconDiscrep > 0 ? <span className="text-danger font-medium">{r.scReconDiscrep}</span> : r.scCards > 0 ? '0' : '—'}
                            </td>
                            <td className="py-1.5 pr-2 text-right">
                              {r.scWithinTol === true ? <span className="text-success">Yes</span> : r.scWithinTol === false ? <span className="text-danger">No</span> : '—'}
                            </td>
                          </>
                        )}
                        {visibleGroups.has('records') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2 tabular-nums">{num(r.dRev)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{num(r.dValid)}</td>
                            <td className="py-1.5 pr-2 text-right tabular-nums">{num(r.dInvalid)}</td>
                          </>
                        )}
                        {visibleGroups.has('coverage') && (
                          <>
                            <td className="py-1.5 pr-2 text-right border-l border-border/30 pl-2 tabular-nums">{r.monthsAvail != null ? `${r.monthsAvail}/24` : '—'}</td>
                            <td className="py-1.5 text-right">
                              <span className={r.completeness >= 90 ? 'text-success' : r.completeness >= 70 ? 'text-amber-600' : 'text-danger'}>
                                {r.completeness}%
                              </span>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {pageCount > 1 && (
                <div className="flex items-center justify-between mt-3 text-xs text-muted">
                  <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="px-2 py-1 rounded border disabled:opacity-40">Prev</button>
                  <span>Page {page + 1} of {pageCount}</span>
                  <button onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))} disabled={page >= pageCount - 1} className="px-2 py-1 rounded border disabled:opacity-40">Next</button>
                </div>
              )}
            </SectionCard>

            {/* Detail panel */}
            <SectionCard title="Facility Detail">
              {selectedFac ? (
                <FacilityDetailPanel facility={selectedFac} completeness={selectedCompleteness} reconSummary={reconMap.get(selectedFac.a_fac) ?? null} />
              ) : (
                <p className="text-sm text-muted py-8 text-center">Select a facility from the table</p>
              )}
            </SectionCard>
          </div>
        </>
      )}

      {tab === 'charts' && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Reported vs Register Admissions (Monthly)">
              <p className="text-[10px] text-muted mb-2">Administrative (IMAM) reported admissions versus register-verified admissions, aggregated across completed facilities</p>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 9 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="regAdm" stroke="#3678B9" strokeWidth={2} name="Register Admissions" dot={{ r: 2 }} />
                    <Line type="monotone" dataKey="imamAdm" stroke="#D97706" strokeWidth={2} name="IMAM Reported" dot={{ r: 2 }} strokeDasharray="5 5" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Admissions vs RUTF-Implied Treatment Courses (Monthly)">
              <p className="text-[10px] text-muted mb-2">Commodity plausibility check: register admissions compared with RUTF-implied complete courses using agreed assumptions ({DEFAULT_PARAMS.sachetsPerCourse} sachets/course, {(DEFAULT_PARAMS.wastageAllowance * 100).toFixed(0)}% wastage)</p>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={rutfChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 9 }} angle={-45} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Register Admissions" fill="#3678B9" radius={[2, 2, 0, 0]} barSize={16} />
                    <Bar dataKey="RUTF-Implied Courses" fill="#65A5DF" radius={[2, 2, 0, 0]} barSize={16} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>
        </>
      )}
    </div>
  )
}

function FacilityDetailPanel({
  facility: f,
  completeness,
  reconSummary,
}: {
  facility: FacilityRecord
  completeness: ReturnType<typeof computeFacilityCompleteness> | null
  reconSummary: FacilitySummary | null
}) {
  const master = getMasterFacility(f.a_fac)

  return (
    <div className="space-y-3 text-xs">
      <div>
        <span className="text-muted">Name:</span>
        <p className="font-medium">{f.pre_fname}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><span className="text-muted">Code:</span><p className="font-mono">{f.a_fac}</p></div>
        <div><span className="text-muted">State:</span><p className="capitalize">{f.a_state}</p></div>
        <div><span className="text-muted">LGA:</span><p>{getLgaLabel(f.a_lga)}</p></div>
        <div><span className="text-muted">Team:</span><p>{f.a_team}</p></div>
        <div><span className="text-muted">Visit Date:</span><p>{f.a_date}</p></div>
        <div><span className="text-muted">Outcome:</span><p><StatusBadge status={f.a_outcome} /></p></div>
        <div><span className="text-muted">Stratum:</span><p>{f.pre_stratum}</p></div>
        <div><span className="text-muted">Weight:</span><p>{f.pre_weight?.toFixed(2) ?? '—'}</p></div>
        {master && (
          <>
            <div><span className="text-muted">OTP Type:</span><p>{master.otpType}</p></div>
            <div><span className="text-muted">SC:</span><p>{master.sc || '—'}</p></div>
          </>
        )}
      </div>

      {f.a_outcome === 'completed' && (
        <>
          <hr className="border-border" />
          <p className="text-[10px] font-medium text-muted uppercase">Key Indicators</p>
          <div className="grid grid-cols-2 gap-2">
            <div><span className="text-muted">Register Adm:</span><p className="font-medium">{f.c_tot_ver ?? '—'}</p></div>
            <div><span className="text-muted">IMAM Reported:</span><p className="font-medium">{f.c_tot_imam ?? '—'}</p></div>
            <div><span className="text-muted">V. Ratio:</span><p className="font-medium">{f.c_rate?.toFixed(3) ?? '—'}</p></div>
            <div><span className="text-muted">Months Avail:</span><p>{f.c_months_avail ?? '—'} / 24</p></div>
            <div><span className="text-muted">Cure Rate:</span><p>{f.c_cure != null ? `${(f.c_cure * 100).toFixed(1)}%` : '—'}</p></div>
            <div><span className="text-muted">DQ Rating:</span><p className="font-medium">{f.h_dq ?? '—'}</p></div>
            <div><span className="text-muted">Records Reviewed:</span><p>{f.d_rev ?? '—'}</p></div>
            <div><span className="text-muted">Valid Records:</span><p>{f.d_valid ?? '—'}</p></div>
            <div><span className="text-muted">RUTF Match:</span><p>{f.e_match ?? '—'}</p></div>
            <div><span className="text-muted">Unexplained:</span><p>{f.e_unexp ?? '—'} sachets</p></div>
            <div><span className="text-muted">Implied Courses:</span><p>{computeImpliedCourses(f) ?? '—'}</p></div>
          </div>

          {reconSummary && reconSummary.comparableMonths > 0 && (
            <>
              <hr className="border-border" />
              <p className="text-[10px] font-medium text-muted uppercase">IMAM Reconciliation</p>
              <div className="grid grid-cols-2 gap-2">
                <div><span className="text-muted">Agreement:</span><p className="font-medium">{formatPct(reconSummary.overallAgreementPct)}</p></div>
                <div><span className="text-muted">V. Ratio:</span><p className="font-medium">{formatRatio(reconSummary.overallVerificationRatio)}</p></div>
                <div><span className="text-muted">Band:</span>
                  <p><span className="inline-block rounded-full px-1.5 py-0.5 text-[9px] font-medium text-white" style={{ backgroundColor: SIMPLIFIED_BAND_COLORS[reconSummary.overallSimplifiedBand] }}>
                    {SIMPLIFIED_BAND_LABELS[reconSummary.overallSimplifiedBand]}
                  </span></p>
                </div>
                <div><span className="text-muted">Signed Discrep:</span><p className="font-medium">{reconSummary.overallSignedDiscrepancy > 0 ? '+' : ''}{reconSummary.overallSignedDiscrepancy}</p></div>
                <div><span className="text-muted">Months Matched:</span><p>{reconSummary.comparableMonths} / {reconSummary.totalMonths}</p></div>
                <div><span className="text-muted">Within ±20%:</span><p className="font-medium">{formatPct(reconSummary.pctMonthsWithinTolerance)}</p></div>
                <div><span className="text-muted">Stockout Months:</span><p className={reconSummary.stockoutMonths > 0 ? 'text-danger font-medium' : ''}>{reconSummary.stockoutMonths}</p></div>
                <div><span className="text-muted">Adm in Stockout:</span><p>{reconSummary.admissionsDuringStockouts}</p></div>
              </div>
            </>
          )}

          {completeness && (
            <>
              <hr className="border-border" />
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-muted text-[10px] uppercase font-medium">Section Completeness</span>
                  <span className={`text-xs font-bold ${completeness.overall >= 90 ? 'text-success' : completeness.overall >= 70 ? 'text-amber-600' : 'text-danger'}`}>
                    {completeness.overall}%
                  </span>
                </div>
                <div className="space-y-1.5">
                  {completeness.sections.filter(s => s.total > 0).map(s => (
                    <div key={s.section}>
                      <div className="flex justify-between text-[10px] mb-0.5">
                        <span>{s.section}: {s.label}</span>
                        <span className={s.pct === 100 ? 'text-success' : s.pct >= 70 ? 'text-amber-600' : 'text-danger'}>{s.filled}/{s.total}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${s.pct === 100 ? 'bg-success' : s.pct >= 70 ? 'bg-amber-500' : 'bg-danger'}`}
                          style={{ width: `${s.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {f.stockCards.length > 0 && (
            <>
              <hr className="border-border" />
              <p className="text-[10px] font-medium text-muted uppercase">Stock Card Summary</p>
              {(() => {
                const cov = analyzeFacilityCoverage(f)
                const cards = f.stockCards.map(c => analyzeStockCard(c, f))
                const tolPct = `${(DEFAULT_PARAMS.matchTolerance * 100).toFixed(0)}%`
                return (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div><span className="text-muted">Cards:</span><p className="font-medium">{cov.cardsSubmitted}</p></div>
                      <div><span className="text-muted">Coverage:</span><p className={`font-medium ${cov.coveragePct === 100 ? 'text-success' : 'text-amber-600'}`}>{cov.coveragePct}%</p></div>
                      <div><span className="text-muted">Recon Discrep:</span><p className={cov.reconDiscrepancies > 0 ? 'text-danger font-medium' : ''}>{cov.reconDiscrepancies}</p></div>
                      <div><span className="text-muted">Adm–RUTF:</span><p className={cov.withinTolerance === false ? 'text-danger font-medium' : cov.withinTolerance === true ? 'text-success' : ''}>{cov.withinTolerance === true ? `Within ${tolPct}` : cov.withinTolerance === false ? `Outside ${tolPct}` : '—'}</p></div>
                    </div>
                    <div className="space-y-1">
                      {cards.map(c => {
                        const reconColors: Record<string, string> = { reconciled: '#059669', arithmetic_discrepancy: '#DC2626', incomplete_record: '#D97706', period_unclear: '#94A3B8' }
                        return (
                          <div key={c.cardNo} className="flex items-center gap-1.5" title={`Card ${c.cardNo}: ${c.fromMonth ?? '?'}→${c.toMonth ?? '?'}, Recon diff: ${c.reconDiff ?? '—'}`}>
                            <span className="w-10 text-[9px] font-medium">Card {c.cardNo}</span>
                            <div className="flex-1 h-3.5 bg-slate-100 rounded relative">
                              {c.fromMonth && c.toMonth && (() => {
                                const startIdx = REFERENCE_MONTHS.indexOf(c.fromMonth < REFERENCE_MONTHS[0] ? REFERENCE_MONTHS[0] : c.fromMonth)
                                const endIdx = REFERENCE_MONTHS.indexOf(c.toMonth > REFERENCE_MONTHS[REFERENCE_MONTHS.length - 1] ? REFERENCE_MONTHS[REFERENCE_MONTHS.length - 1] : c.toMonth)
                                if (startIdx < 0 || endIdx < 0) return null
                                const leftPct = (startIdx / REFERENCE_MONTHS.length) * 100
                                const widthPct = ((endIdx - startIdx + 1) / REFERENCE_MONTHS.length) * 100
                                return (
                                  <div className="absolute top-0 h-full rounded opacity-80" style={{ left: `${leftPct}%`, width: `${widthPct}%`, backgroundColor: reconColors[c.reconStatus] ?? '#94A3B8' }} />
                                )
                              })()}
                            </div>
                            <span className="text-[8px] w-14 text-right" style={{ color: reconColors[c.reconStatus] ?? '#94A3B8' }}>{c.reconStatus.replace(/_/g, ' ')}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })()}
            </>
          )}

          {f.monthlyData.length > 0 && (
            <>
              <hr className="border-border" />
              <div>
                <span className="text-muted text-[10px] uppercase font-medium">Monthly Data Coverage</span>
                <div className="flex flex-wrap gap-0.5 mt-1.5">
                  {Array.from({ length: 24 }, (_, i) => {
                    const lookup = new Map(f.monthlyData.map(m => [m.m_idx, m.m_avail]))
                    const avail = lookup.get(i + 1) ?? lookup.get(i) ?? 'no'
                    const colors = { yes: 'bg-success', partial: 'bg-amber-500', no: 'bg-danger' }
                    return (
                      <div
                        key={i}
                        className={`w-3 h-3 rounded-sm ${colors[avail]}`}
                        title={`Month ${i + 1}: ${avail}`}
                      />
                    )
                  })}
                </div>
                <p className="text-[9px] text-muted mt-1">24 months: green = available, yellow = partial, red = missing</p>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
