import { useState, useEffect, useCallback, useRef } from 'react'

export interface DrilldownBreakdown {
  label: string
  value: number
  color?: string
}

export interface DrilldownData {
  title: string
  value: number
  unit?: string
  states: DrilldownBreakdown[]
  lgas: DrilldownBreakdown[]
  facilityCount: number
}

export function useChartDrilldown() {
  const [pinned, setPinned] = useState<DrilldownData | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const pin = useCallback((data: DrilldownData) => {
    setPinned(prev => prev?.title === data.title ? null : data)
  }, [])

  const unpin = useCallback(() => setPinned(null), [])

  useEffect(() => {
    if (!pinned) return
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') unpin() }
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) unpin()
    }
    document.addEventListener('keydown', handleEsc)
    setTimeout(() => document.addEventListener('mousedown', handleClick, true), 50)
    return () => {
      document.removeEventListener('keydown', handleEsc)
      document.removeEventListener('mousedown', handleClick, true)
    }
  }, [pinned, unpin])

  return { pinned, pin, unpin, panelRef }
}
