import { formatMonth, formatPct, formatRatio, type LgaBreakdownEntry } from '@/analytics/facilityReconciliationAnalytics'

interface LgaBarProps {
  entries: LgaBreakdownEntry[]
  maxEntries?: number
  valueLabel?: string
  totalLabel?: string
  showPct?: boolean
}

export function LgaBreakdownBars({ entries, maxEntries = 8, valueLabel = 'Value', totalLabel = 'Total', showPct = true }: LgaBarProps) {
  if (entries.length === 0) return null
  const shown = entries.slice(0, maxEntries)
  const maxVal = Math.max(...shown.map(e => e.value), 1)

  return (
    <div className="mt-1.5 pt-1.5 border-t border-border/40 max-h-40 overflow-y-auto">
      <p className="text-[9px] font-medium text-muted uppercase mb-1">LGA Breakdown</p>
      <div className="space-y-0.5">
        {shown.map(e => (
          <div key={e.lga} className="flex items-center gap-1.5 text-[10px]">
            <span className="w-20 truncate text-muted" title={e.lgaLabel}>{e.lgaLabel}</span>
            <div className="flex-1 h-3 bg-slate-100 rounded overflow-hidden">
              <div
                className="h-full rounded bg-primary/60"
                style={{ width: `${(e.value / maxVal) * 100}%` }}
              />
            </div>
            <span className="w-8 text-right font-medium tabular-nums">{e.value}</span>
            {showPct && e.total > 0 && (
              <span className="w-10 text-right text-muted tabular-nums">{(e.pct).toFixed(0)}%</span>
            )}
          </div>
        ))}
        {entries.length > maxEntries && (
          <p className="text-[9px] text-muted">+{entries.length - maxEntries} more LGAs</p>
        )}
      </div>
    </div>
  )
}

interface MonthlyTooltipProps {
  month: string
  indicator?: string
  imamValue: number
  facilityValue: number
  dhis2Value?: number
  signedDiscrepancy: number
  agreementPct: number | null
  verificationRatio: number | null
  contributingFacilities: number
  matchedRecords: number
  excludedRecords: number
  lgaBreakdown: LgaBreakdownEntry[]
}

export function MonthlyComparisonTooltip({
  month, indicator, imamValue, facilityValue, dhis2Value,
  signedDiscrepancy, agreementPct, verificationRatio,
  contributingFacilities, matchedRecords, excludedRecords,
  lgaBreakdown,
}: MonthlyTooltipProps) {
  return (
    <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-80">
      <p className="font-semibold text-ink mb-1">{formatMonth(month)}</p>
      {indicator && <p className="text-[10px] text-muted mb-1">{indicator}</p>}
      <div className="space-y-0.5">
        <div className="flex justify-between gap-4">
          <span className="text-muted">IMAM Reported</span>
          <span className="font-medium tabular-nums">{imamValue.toLocaleString()}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Facility Register</span>
          <span className="font-medium tabular-nums">{facilityValue.toLocaleString()}</span>
        </div>
        {dhis2Value != null && dhis2Value > 0 && (
          <div className="flex justify-between gap-4">
            <span className="text-muted">DHIS2</span>
            <span className="font-medium tabular-nums">{dhis2Value.toLocaleString()}</span>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <span className="text-muted">Signed Discrepancy</span>
          <span className={`font-medium tabular-nums ${signedDiscrepancy > 0 ? 'text-amber-600' : signedDiscrepancy < 0 ? 'text-danger' : ''}`}>
            {signedDiscrepancy > 0 ? '+' : ''}{signedDiscrepancy.toLocaleString()}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Agreement</span>
          <span className="font-medium tabular-nums">{formatPct(agreementPct)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Verification Ratio</span>
          <span className="font-medium tabular-nums">{formatRatio(verificationRatio)}</span>
        </div>
      </div>
      <div className="mt-1 pt-1 border-t border-border/40 text-[10px] text-muted">
        <span>{contributingFacilities} facilities · {matchedRecords} matched</span>
        {excludedRecords > 0 && <span> · {excludedRecords} excluded</span>}
      </div>
      <LgaBreakdownBars entries={lgaBreakdown} />
    </div>
  )
}

interface AgreementTooltipProps {
  category: string
  tolerance: string
  count: number
  total: number
  pct: number
  lgaBreakdown?: LgaBreakdownEntry[]
}

export function AgreementCategoryTooltip({ category, tolerance, count, total, pct, lgaBreakdown }: AgreementTooltipProps) {
  return (
    <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-80">
      <p className="font-semibold text-ink mb-1">{category}</p>
      <div className="space-y-0.5">
        <div className="flex justify-between gap-4">
          <span className="text-muted">Facilities/Months</span>
          <span className="font-medium tabular-nums">{count.toLocaleString()}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Total Eligible</span>
          <span className="font-medium tabular-nums">{total.toLocaleString()}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Percentage</span>
          <span className="font-medium tabular-nums">{pct.toFixed(1)}%</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Tolerance</span>
          <span className="font-medium">{tolerance}</span>
        </div>
      </div>
      {lgaBreakdown && <LgaBreakdownBars entries={lgaBreakdown} showPct={false} />}
    </div>
  )
}

interface StockoutTooltipProps {
  month: string
  withStockout: number
  evaluable: number
  stockoutPct: number | null
  unknownStatus: number
  admissionsDuringStockout: number
  lgaBreakdown: LgaBreakdownEntry[]
}

export function StockoutMonthTooltip({
  month, withStockout, evaluable, stockoutPct,
  unknownStatus, admissionsDuringStockout, lgaBreakdown,
}: StockoutTooltipProps) {
  return (
    <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-80">
      <p className="font-semibold text-ink mb-1">{formatMonth(month)}</p>
      <div className="space-y-0.5">
        <div className="flex justify-between gap-4">
          <span className="text-muted">Facilities with Stockout</span>
          <span className="font-medium tabular-nums text-danger">{withStockout}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Evaluable Facilities</span>
          <span className="font-medium tabular-nums">{evaluable}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Stockout Rate</span>
          <span className="font-medium tabular-nums">{formatPct(stockoutPct)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Unknown Status</span>
          <span className="font-medium tabular-nums">{unknownStatus}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted">Admissions During Stockout</span>
          <span className="font-medium tabular-nums">{admissionsDuringStockout.toLocaleString()}</span>
        </div>
      </div>
      <LgaBreakdownBars entries={lgaBreakdown} />
    </div>
  )
}
