import type { TooltipProps } from 'recharts'

export function ChartTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null

  const total = payload.reduce((s, e) => s + (typeof e.value === 'number' ? e.value : 0), 0)

  return (
    <div className="rounded-lg border border-border/80 bg-white px-3 py-2 shadow-lg text-xs max-w-56">
      {label && <p className="font-semibold text-ink mb-1 truncate">{label}</p>}
      <div className="space-y-0.5">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            <span className="text-muted truncate">{entry.name ?? entry.dataKey}</span>
            <span className="font-medium text-ink ml-auto">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
      {payload.length === 1 && total > 0 && (
        <p className="text-[10px] text-primary/70 mt-1 border-t border-border/40 pt-1">
          Click bar for State & LGA breakdown
        </p>
      )}
    </div>
  )
}
