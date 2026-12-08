import { useState, useMemo, useCallback, useEffect, type ReactNode } from 'react'
import { StoreContext, defaultFilters, defaultSync, type Filters } from '.'
import type { FacilityRecord, CaregiverRecord, SyncStatus, DataMode, SourceStatus } from '@/types'
import { generateDevFacilities, generateDevCaregivers } from '@/data/devFixtures'
import { fetchFacilities, fetchCaregivers } from '@/data/koboService'

const DATA_MODE = (import.meta.env.VITE_DATA_MODE ?? 'development') as DataMode

export function DataProvider({ children }: { children: ReactNode }) {
  const [allFacilities, setAllFacilities] = useState<FacilityRecord[]>([])
  const [allCaregivers, setAllCaregivers] = useState<CaregiverRecord[]>([])
  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    ...defaultSync,
    dataMode: DATA_MODE,
  })

  const loadData = useCallback(async () => {
    if (DATA_MODE === 'development') {
      const fac = generateDevFacilities()
      const cg = generateDevCaregivers()
      setAllFacilities(fac)
      setAllCaregivers(cg)
      setSyncStatus(prev => ({
        ...prev,
        facilityCount: fac.length,
        caregiverCount: cg.length,
        lastSync: new Date().toISOString(),
        connected: false,
        error: null,
        sources: [],
      }))
      return
    }

    setSyncStatus(prev => ({ ...prev, connected: true, error: null }))

    try {
      const [facResult, cgResult] = await Promise.all([
        fetchFacilities(),
        fetchCaregivers(),
      ])

      setAllFacilities(facResult.records)
      setAllCaregivers(cgResult.records)

      const allSources: SourceStatus[] = [
        ...facResult.sources,
        ...cgResult.sources,
      ]

      const connectedSources = allSources.filter(s => s.status === 'connected' || s.status === 'no_submissions')
      const failedSources = allSources.filter(s => s.status === 'retrieval_failure' || s.status === 'auth_failure')
      const notConfigured = allSources.filter(s => s.status === 'not_configured')

      let error: string | null = null
      if (facResult.records.length === 0 && cgResult.records.length === 0 && connectedSources.length > 0) {
        error = 'KoboToolbox connected — Awaiting submissions'
      } else if (failedSources.length > 0 && connectedSources.length > 0) {
        const failedNames = failedSources.map(s => `${s.state} ${s.type}`).join(', ')
        error = `Partial connection — failed: ${failedNames}`
      } else if (failedSources.length > 0 && connectedSources.length === 0) {
        const firstError = failedSources[0]?.error ?? 'Unknown error'
        error = `KoboToolbox connection failed: ${firstError}`
      } else if (notConfigured.length > 0 && connectedSources.length > 0) {
        const unconfigured = notConfigured.map(s => `${s.state} ${s.type}`).join(', ')
        error = `Not configured: ${unconfigured}`
      }

      const anyConnected = connectedSources.length > 0

      setSyncStatus(prev => ({
        ...prev,
        facilityCount: facResult.records.length,
        caregiverCount: cgResult.records.length,
        lastSync: new Date().toISOString(),
        connected: anyConnected,
        error,
        dataMode: DATA_MODE,
        sources: allSources,
      }))
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to fetch data'
      setSyncStatus(prev => ({
        ...prev,
        connected: false,
        error: `KoboToolbox connection failed: ${errorMsg}`,
        dataMode: DATA_MODE,
        sources: [],
      }))
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const setFilter = useCallback((key: keyof Filters, value: string | null) => {
    setFilters(prev => {
      const next = { ...prev, [key]: value }
      if (key === 'state') { next.lga = null; next.facility = null }
      if (key === 'lga') { next.facility = null }
      return next
    })
  }, [])

  const resetFilters = useCallback(() => setFilters(defaultFilters), [])

  const facilities = useMemo(() => {
    let result = allFacilities
    if (filters.state) result = result.filter(f => f.a_state === filters.state)
    if (filters.lga) result = result.filter(f => f.a_lga === filters.lga)
    if (filters.facility) result = result.filter(f => f.a_fac === filters.facility)
    if (filters.team) result = result.filter(f => f.a_team === filters.team)
    if (filters.stratum) result = result.filter(f => f.pre_stratum === filters.stratum)
    if (filters.outcome) result = result.filter(f => f.a_outcome === filters.outcome)
    return result
  }, [allFacilities, filters])

  const caregivers = useMemo(() => {
    let result = allCaregivers
    if (filters.state) result = result.filter(c => c.a_state === filters.state)
    if (filters.lga) result = result.filter(c => c.a_lga === filters.lga)
    if (filters.facility) result = result.filter(c => c.a_fac === filters.facility)
    if (filters.team) result = result.filter(c => c.a_team === filters.team)
    return result
  }, [allCaregivers, filters])

  return (
    <StoreContext value={{
      allFacilities,
      allCaregivers,
      facilities,
      caregivers,
      filters,
      syncStatus,
      setFilter,
      resetFilters,
      refreshData: loadData,
    }}>
      {children}
    </StoreContext>
  )
}
