import type { TooltipProps } from 'recharts'

interface BreakdownItem {
  label: string
  value: number
  color?: string
}

export interface ChartTooltipProps extends TooltipProps<number, string> {
  breakdown?: BreakdownItem[]
  breakdownLabel?: string
  showTotal?: boolean
}

export function ChartTooltip({ active, payload, label, breakdown, breakdownLabel, showTotal }: ChartTooltipProps) {
  if (!active || !payload?.length) return null

  const total = payload.reduce((s, e) => s + (typeof e.value === 'number' ? e.value : 0), 0)

  return (
    <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-72">
      {label && <p className="font-semibold text-ink mb-1 truncate">{label}</p>}
      <div className="space-y-0.5">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            <span className="text-muted truncate">{entry.name ?? entry.dataKey}</span>
            <span className="font-medium text-ink ml-auto tabular-nums">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>

      {showTotal && payload.length > 1 && total > 0 && (
        <div className="flex items-center gap-2 mt-1 pt-1 border-t border-border/40">
          <span className="text-muted">Total</span>
          <span className="font-bold text-ink ml-auto tabular-nums">{total.toLocaleString()}</span>
        </div>
      )}

      {breakdown && breakdown.length > 0 && (
        <div className="mt-1.5 pt-1.5 border-t border-border/40">
          {breakdownLabel && <p className="text-[10px] font-medium text-muted uppercase mb-1">{breakdownLabel}</p>}
          <div className="space-y-0.5">
            {breakdown.slice(0, 5).map((b, i) => (
              <div key={i} className="flex items-center gap-2">
                {b.color && <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: b.color }} />}
                <span className="text-muted truncate text-[10px]">{b.label}</span>
                <span className="text-[10px] font-medium text-ink ml-auto tabular-nums">{b.value.toLocaleString()}</span>
              </div>
            ))}
            {breakdown.length > 5 && (
              <p className="text-[9px] text-muted">+{breakdown.length - 5} more</p>
            )}
          </div>
        </div>
      )}

      {payload.length === 1 && total > 0 && !breakdown && (
        <p className="text-[10px] text-primary/70 mt-1 border-t border-border/40 pt-1">
          Click for full breakdown
        </p>
      )}
    </div>
  )
}
