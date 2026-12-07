import { useMemo, useState } from 'react'
import {
  formatMonth, formatPct, formatRatio,
  SIMPLIFIED_BAND_COLORS, SIMPLIFIED_BAND_LABELS,
  type FacilitySummary, type FacilityMonthRecord, type SimplifiedBand,
} from '@/analytics/facilityReconciliationAnalytics'

interface Props {
  summaries: FacilitySummary[]
  maxFacilities?: number
}

const CELL_COLORS: Record<SimplifiedBand, string> = {
  high: '#059669',
  moderate: '#D97706',
  major: '#DC2626',
  both_zero: '#94A3B8',
  not_comparable: '#E2E8F0',
}

export function AgreementHeatmap({ summaries, maxFacilities = 40 }: Props) {
  const [sortBy, setSortBy] = useState<'agreement' | 'name' | 'state'>('agreement')
  const [hoveredCell, setHoveredCell] = useState<FacilityMonthRecord | null>(null)
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 })

  const sorted = useMemo(() => {
    const eligible = summaries.filter(s => s.assessmentStatus === 'completed' && s.comparableMonths > 0)
    switch (sortBy) {
      case 'agreement':
        return eligible.sort((a, b) => (b.overallAgreementPct ?? -1) - (a.overallAgreementPct ?? -1))
      case 'name':
        return eligible.sort((a, b) => a.facilityName.localeCompare(b.facilityName))
      case 'state':
        return eligible.sort((a, b) => a.state.localeCompare(b.state) || a.facilityName.localeCompare(b.facilityName))
      default:
        return eligible
    }
  }, [summaries, sortBy])

  const shown = sorted.slice(0, maxFacilities)

  const months = useMemo(() => {
    const set = new Set<string>()
    for (const s of shown) for (const r of s.monthRecords) set.add(r.month)
    return [...set].sort()
  }, [shown])

  if (shown.length === 0 || months.length === 0) {
    return <p className="text-xs text-muted py-4 text-center">No comparable facility-month data available</p>
  }

  return (
    <div className="relative">
      <div className="flex gap-2 mb-2">
        <span className="text-[10px] text-muted">Sort:</span>
        {(['agreement', 'name', 'state'] as const).map(k => (
          <button key={k} onClick={() => setSortBy(k)}
            className={`text-[10px] px-1.5 py-0.5 rounded-full border ${sortBy === k ? 'bg-primary text-white border-primary' : 'border-border text-muted'}`}>
            {k === 'agreement' ? 'Agreement' : k === 'name' ? 'Facility' : 'State'}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <div className="inline-block min-w-full">
          {/* Month labels */}
          <div className="flex" style={{ paddingLeft: 160 }}>
            {months.map(m => (
              <div key={m} className="text-[7px] text-muted text-center" style={{ width: 18, minWidth: 18 }}>
                {m.slice(5)}
              </div>
            ))}
          </div>

          {/* Rows */}
          {shown.map(fac => {
            const monthMap = new Map<string, FacilityMonthRecord>()
            for (const r of fac.monthRecords) monthMap.set(r.month, r)

            return (
              <div key={fac.facilityCode} className="flex items-center group">
                <div className="w-[160px] min-w-[160px] flex items-center gap-1 pr-2">
                  <span className="text-[8px] text-muted truncate max-w-[120px]" title={fac.facilityName}>
                    {fac.facilityName}
                  </span>
                  <span className="text-[7px] text-muted/60 capitalize">{fac.state.slice(0, 3)}</span>
                </div>
                {months.map(m => {
                  const rec = monthMap.get(m)
                  const band: SimplifiedBand = rec?.simplifiedBand ?? 'not_comparable'
                  const color = CELL_COLORS[band]
                  return (
                    <div
                      key={m}
                      className="cursor-pointer border border-white/80 transition-all hover:scale-125 hover:z-10"
                      style={{ width: 18, height: 14, minWidth: 18, backgroundColor: color }}
                      onMouseEnter={e => {
                        if (rec) {
                          setHoveredCell(rec)
                          const rect = e.currentTarget.getBoundingClientRect()
                          const container = e.currentTarget.closest('.relative')?.getBoundingClientRect()
                          if (container) {
                            setTooltipPos({ x: rect.left - container.left + 20, y: rect.top - container.top - 10 })
                          }
                        }
                      }}
                      onMouseLeave={() => setHoveredCell(null)}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 mt-3">
        <span className="text-[9px] text-muted">Legend:</span>
        {(['high', 'moderate', 'major', 'both_zero', 'not_comparable'] as SimplifiedBand[]).map(b => (
          <div key={b} className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: CELL_COLORS[b] }} />
            <span className="text-[9px] text-muted">{SIMPLIFIED_BAND_LABELS[b]}</span>
          </div>
        ))}
      </div>
      {sorted.length > maxFacilities && (
        <p className="text-[9px] text-muted mt-1">Showing {maxFacilities} of {sorted.length} facilities</p>
      )}

      {/* Tooltip */}
      {hoveredCell && (
        <div
          className="absolute z-50 rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs pointer-events-none"
          style={{ left: tooltipPos.x, top: tooltipPos.y, maxWidth: 260 }}
        >
          <p className="font-semibold">{hoveredCell.facilityName}</p>
          <p className="text-muted text-[10px]">{formatMonth(hoveredCell.month)}</p>
          <div className="mt-1 space-y-0.5">
            <div className="flex justify-between gap-3">
              <span className="text-muted">IMAM</span>
              <span className="font-medium tabular-nums">{hoveredCell.imamValue ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Facility</span>
              <span className="font-medium tabular-nums">{hoveredCell.facilityValue ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Agreement</span>
              <span className="font-medium">{formatPct(hoveredCell.agreementPct)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Band</span>
              <span className="inline-block rounded-full px-1.5 py-0.5 text-[9px] font-medium text-white" style={{ backgroundColor: CELL_COLORS[hoveredCell.simplifiedBand] }}>
                {SIMPLIFIED_BAND_LABELS[hoveredCell.simplifiedBand]}
              </span>
            </div>
            {hoveredCell.stockoutStatus === 'stockout' && (
              <p className="text-danger text-[10px] font-medium">⚠ RUTF stockout reported</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
