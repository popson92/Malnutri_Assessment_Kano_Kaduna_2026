import { forwardRef } from 'react'
import type { DrilldownData } from './useChartDrilldown'

interface Props extends DrilldownData {
  onClose: () => void
}

export const DrilldownPanel = forwardRef<HTMLDivElement, Props>(
  function DrilldownPanel({ title, value, unit, states, lgas, facilityCount, onClose }, ref) {
    const maxLga = Math.max(...lgas.map(l => l.value), 1)

    return (
      <div ref={ref} className="mt-3 rounded-xl border border-primary/20 bg-white shadow-lg animate-in fade-in slide-in-from-top-2 duration-200">
        <div className="flex items-center justify-between bg-pale-blue px-4 py-2.5 rounded-t-xl">
          <div>
            <p className="text-xs font-semibold text-ink">{title}</p>
            <p className="text-lg font-bold text-primary">
              {typeof value === 'number' ? value.toLocaleString() : value}
              {unit && <span className="text-xs font-normal text-muted ml-1">{unit}</span>}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/60 text-muted transition-colors" aria-label="Close drilldown">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div className="p-4 grid gap-4 md:grid-cols-2">
          {states.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-2">By State</p>
              <div className="space-y-2">
                {states.map(s => {
                  const pct = value > 0 ? s.value / value * 100 : 0
                  return (
                    <div key={s.label}>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="font-medium text-ink">{s.label}</span>
                        <span className="text-muted">{s.value.toLocaleString()} ({pct.toFixed(0)}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: s.color ?? '#3678B9' }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {lgas.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-2">
                Top LGAs {lgas.length > 8 && <span className="font-normal">(showing 8 of {lgas.length})</span>}
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {lgas.slice(0, 8).map(l => (
                  <div key={l.label} className="flex items-center gap-2">
                    <span className="text-[10px] w-24 truncate text-ink" title={l.label}>{l.label}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${l.value / maxLga * 100}%`, backgroundColor: l.color ?? '#65A5DF' }}
                      />
                    </div>
                    <span className="text-[10px] text-muted w-10 text-right">{l.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-border/40 px-4 py-2">
          <p className="text-[10px] text-muted">
            {facilityCount} facilit{facilityCount === 1 ? 'y' : 'ies'} · Click elsewhere or press Esc to close
          </p>
        </div>
      </div>
    )
  }
)
