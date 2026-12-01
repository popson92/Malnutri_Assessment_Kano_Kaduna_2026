import { useMemo, useState, useEffect, useCallback, Suspense } from 'react'
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Tooltip as LTooltip, useMap } from 'react-leaflet'
import type { Layer, LeafletMouseEvent } from 'leaflet'
import type { Feature, FeatureCollection } from 'geojson'
import { PageHeader, KpiCard, SectionCard } from '@/components/ui'
import { ChartTooltip } from '@/components/charts'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import { useStore } from '@/store'
import { completedFacilities, lgaSummaries } from '@/analytics/indicators'
import { LGA_MAPPINGS, SAMPLING_TARGETS, lgaFromBoundaryName, getLgaLabel, getStateLabel } from '@/config/geo'
import {
  validateAllFacilities,
  parseBoundaries,
  setBoundaryCache,
  geoHeadlineIndicators,
  geoStatusByState,
  geoExceptionsByTeam,
  GEO_STATUS_LABELS,
  GEO_STATUS_COLORS,
  type GeoValidationResult,
  type BoundaryFeature,
  type GeoValidationStatus,
} from '@/analytics/geoValidation'
import { MapPin, AlertTriangle, Camera, Eye, EyeOff } from 'lucide-react'

const GEOJSON_PATH = '/kano_kaduna_lga.geojson'

type TabKey = 'map' | 'exceptions' | 'coverage'

const MARKER_COLORS: Record<string, string> = {
  within_expected_lga: '#3678B9',
  outside_expected_lga_within_state: '#D97706',
  outside_expected_state: '#DC2626',
  near_boundary: '#6366F1',
  missing_gps: '#94A3B8',
  invalid_gps: '#94A3B8',
  poor_accuracy: '#94A3B8',
}

function FitBounds({ geojson }: { geojson: FeatureCollection | null }) {
  const map = useMap()
  useEffect(() => {
    if (!geojson) return
    const bounds: [number, number][] = []
    for (const f of geojson.features) {
      const coords = f.geometry.type === 'Polygon'
        ? (f.geometry as GeoJSON.Polygon).coordinates[0]
        : f.geometry.type === 'MultiPolygon'
          ? (f.geometry as GeoJSON.MultiPolygon).coordinates[0][0]
          : []
      for (const [lon, lat] of coords) bounds.push([lat, lon])
    }
    if (bounds.length > 0) {
      map.fitBounds(bounds as any, { padding: [20, 20] })
    }
  }, [geojson, map])
  return null
}

export default function GeographicOverview() {
  const { facilities, caregivers } = useStore()
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null)
  const [boundaries, setBoundaries] = useState<BoundaryFeature[]>([])
  const [activeTab, setActiveTab] = useState<TabKey>('map')
  const [showFacilityLayer, setShowFacilityLayer] = useState(true)
  const [showBoundaries, setShowBoundaries] = useState(true)
  const [showExceptions, setShowExceptions] = useState(true)
  const [filterState, setFilterState] = useState<string>('all')
  const [filterTeam, setFilterTeam] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [searchFacility, setSearchFacility] = useState('')
  const [selectedResult, setSelectedResult] = useState<GeoValidationResult | null>(null)
  const [exPage, setExPage] = useState(0)
  const exPageSize = 25

  useEffect(() => {
    fetch(GEOJSON_PATH)
      .then(r => r.json())
      .then((data: FeatureCollection) => {
        setGeojson(data)
        const parsed = parseBoundaries(data)
        setBoundaries(parsed)
        setBoundaryCache(parsed)
      })
      .catch(() => {})
  }, [])

  const completed = useMemo(() => completedFacilities(facilities), [facilities])
  const lgaData = useMemo(() => lgaSummaries(facilities, caregivers), [facilities, caregivers])

  const validationResults = useMemo(
    () => boundaries.length > 0 ? validateAllFacilities(facilities, boundaries) : [],
    [facilities, boundaries],
  )

  const headline = useMemo(() => geoHeadlineIndicators(validationResults), [validationResults])
  const stateBreakdown = useMemo(() => geoStatusByState(validationResults), [validationResults])
  const teamExceptions = useMemo(() => geoExceptionsByTeam(validationResults), [validationResults])

  const teams = useMemo(() => [...new Set(completed.map(f => f.a_team))].sort(), [completed])

  const filteredResults = useMemo(() => {
    let results = validationResults
    if (filterState !== 'all') results = results.filter(r => r.state === filterState)
    if (filterTeam !== 'all') results = results.filter(r => r.team === filterTeam)
    if (filterStatus !== 'all') results = results.filter(r => r.status === filterStatus)
    if (searchFacility) {
      const q = searchFacility.toLowerCase()
      results = results.filter(r => r.facilityName.toLowerCase().includes(q) || r.facilityCode.toLowerCase().includes(q))
    }
    return results
  }, [validationResults, filterState, filterTeam, filterStatus, searchFacility])

  const mapResults = useMemo(
    () => filteredResults.filter(r => r.gps.valid),
    [filteredResults],
  )

  const exceptionResults = useMemo(
    () => filteredResults.filter(r =>
      r.status === 'outside_expected_lga_within_state' ||
      r.status === 'outside_expected_state' ||
      r.status === 'near_boundary' ||
      r.status === 'missing_gps' ||
      r.status === 'invalid_gps' ||
      r.status === 'poor_accuracy'
    ),
    [filteredResults],
  )

  const lgaCoverageData = useMemo(() =>
    lgaData
      .filter(l => l.sampled > 0)
      .sort((a, b) => b.completed - a.completed)
      .map(l => ({
        name: l.lgaLabel,
        lga: l.lga,
        state: l.state,
        sampled: l.sampled,
        completed: l.completed,
        visited: l.visited,
      }))
  , [lgaData])

  const statusPieData = useMemo(() => {
    const counts = new Map<GeoValidationStatus, number>()
    for (const r of validationResults) {
      counts.set(r.status, (counts.get(r.status) ?? 0) + 1)
    }
    return [...counts.entries()]
      .filter(([, v]) => v > 0)
      .map(([status, value]) => ({
        name: GEO_STATUS_LABELS[status],
        value,
        color: GEO_STATUS_COLORS[status],
        status,
      }))
      .sort((a, b) => b.value - a.value)
  }, [validationResults])

  const exPageCount = Math.ceil(exceptionResults.length / exPageSize)
  const exPageData = exceptionResults.slice(exPage * exPageSize, (exPage + 1) * exPageSize)

  const lgaStyle = useCallback((feature: Feature | undefined) => {
    if (!feature) return { fillColor: '#E8F2FC', weight: 1, opacity: 1, color: '#fff', fillOpacity: 0.3 }
    return {
      fillColor: '#E8F2FC',
      weight: 1.5,
      opacity: 0.8,
      color: '#3678B9',
      fillOpacity: 0.15,
    }
  }, [])

  const onEachLga = useCallback((feature: Feature, layer: Layer) => {
    const name = feature.properties?.name as string
    const state = feature.properties?.state as string
    const mapping = lgaFromBoundaryName(state, name)
    const lga = lgaData.find(l => l.lga === mapping?.koboCode)
    const tooltip = lga
      ? `<strong>${name}</strong> (${getStateLabel(state)})<br/>Target: ${lga.sampled} · Completed: ${lga.completed}<br/>CG Completed: ${lga.caregiverCompleted}`
      : `<strong>${name}</strong> (${getStateLabel(state)})`
    layer.bindTooltip(tooltip)
    layer.on({
      mouseover: (e: LeafletMouseEvent) => {
        e.target.setStyle({ weight: 2.5, color: '#3678B9', fillOpacity: 0.3 })
        e.target.bringToFront()
      },
      mouseout: (e: LeafletMouseEvent) => {
        e.target.setStyle({ weight: 1.5, color: '#3678B9', fillOpacity: 0.15 })
      },
    })
  }, [lgaData])

  return (
    <div>
      <PageHeader title="Geographic Verification" description="Facility GPS verification against LGA boundary polygons and geographic exception analysis" />

      <div className="mb-6 flex gap-1 rounded-lg border border-border/60 p-1 bg-white/50 w-fit">
        {([
          { key: 'map' as TabKey, label: 'Verification Map' },
          { key: 'exceptions' as TabKey, label: 'Exception Register' },
          { key: 'coverage' as TabKey, label: 'LGA Coverage' },
        ]).map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${activeTab === t.key ? 'bg-primary text-white' : 'text-muted hover:bg-pale'}`}
          >{t.label}</button>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6 mb-6">
        <KpiCard title="Facilities Assessed" value={headline.eligibleFacilities} icon={<MapPin size={18} />} />
        <KpiCard title="With Valid GPS" value={headline.withValidGps} subtitle={`${headline.eligibleFacilities > 0 ? Math.round(headline.withValidGps / headline.eligibleFacilities * 100) : 0}%`} color="success" />
        <KpiCard title="Within Expected LGA" value={headline.withinExpectedLga} color="success" />
        <KpiCard title="Geographic Exceptions" value={headline.exceptions} subtitle={`${headline.outsideExpectedLga} LGA, ${headline.outsideExpectedState} state`} color={headline.exceptions > 0 ? 'warning' : 'default'} icon={<AlertTriangle size={18} />} />
        <KpiCard title="Missing GPS" value={headline.missingGps + headline.invalidGps} color={headline.missingGps > 0 ? 'warning' : 'default'} />
        <KpiCard title="With Photos" value={headline.withPhoto} subtitle={`${headline.eligibleFacilities > 0 ? Math.round(headline.withPhoto / headline.eligibleFacilities * 100) : 0}%`} icon={<Camera size={18} />} />
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select value={filterState} onChange={e => { setFilterState(e.target.value); setExPage(0) }} className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white">
          <option value="all">All States</option>
          <option value="kano">Kano</option>
          <option value="kaduna">Kaduna</option>
        </select>
        <select value={filterTeam} onChange={e => { setFilterTeam(e.target.value); setExPage(0) }} className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white">
          <option value="all">All Teams</option>
          {teams.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setExPage(0) }} className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white">
          <option value="all">All Statuses</option>
          {Object.entries(GEO_STATUS_LABELS).filter(([k]) => k !== 'not_applicable' && k !== 'not_evaluated' && k !== 'boundary_unavailable').map(([k, v]) =>
            <option key={k} value={k}>{v}</option>
          )}
        </select>
        <input
          type="text"
          placeholder="Search facility..."
          value={searchFacility}
          onChange={e => { setSearchFacility(e.target.value); setExPage(0) }}
          className="rounded-lg border border-border px-3 py-1.5 text-xs bg-white w-48"
        />
        <span className="text-xs text-muted">{filteredResults.length} results</span>
      </div>

      {activeTab === 'map' && (
        <>
          {/* Layer controls */}
          <div className="mb-3 flex gap-3">
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
              <input type="checkbox" checked={showBoundaries} onChange={() => setShowBoundaries(!showBoundaries)} className="rounded" />
              LGA Boundaries
            </label>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
              <input type="checkbox" checked={showFacilityLayer} onChange={() => setShowFacilityLayer(!showFacilityLayer)} className="rounded" />
              Facility GPS
            </label>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
              <input type="checkbox" checked={showExceptions} onChange={() => setShowExceptions(!showExceptions)} className="rounded" />
              Exceptions Only
            </label>
          </div>

          <SectionCard title="Geographic Verification Map" subtitle="Facility GPS points overlaid on LGA boundary polygons">
            <div style={{ height: 520 }} className="rounded-lg overflow-hidden">
              <MapContainer
                center={[10.5, 8.0]}
                zoom={7}
                scrollWheelZoom={true}
                style={{ height: '100%', width: '100%' }}
                className="z-0"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
                  url="https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png"
                />
                {geojson && <FitBounds geojson={geojson} />}
                {showBoundaries && geojson && (
                  <GeoJSON data={geojson} style={lgaStyle} onEachFeature={onEachLga} />
                )}
                {showFacilityLayer && mapResults
                  .filter(r => !showExceptions || r.status !== 'within_expected_lga')
                  .map(r => (
                    <CircleMarker
                      key={r.uuid}
                      center={[r.gps.lat, r.gps.lon]}
                      radius={6}
                      pathOptions={{
                        fillColor: MARKER_COLORS[r.status] ?? '#94A3B8',
                        color: '#fff',
                        weight: 1.5,
                        fillOpacity: 0.85,
                      }}
                      eventHandlers={{
                        click: () => setSelectedResult(r),
                      }}
                    >
                      <LTooltip>
                        <div className="text-xs">
                          <strong>{r.facilityName}</strong><br />
                          State: {getStateLabel(r.state)}<br />
                          Expected: {r.expectedLgaLabel}<br />
                          Detected: {r.detectedLgaLabel ?? 'Outside boundaries'}<br />
                          Team: {r.team}<br />
                          Date: {r.date}<br />
                          Status: {GEO_STATUS_LABELS[r.status]}<br />
                          {r.gps.accuracy != null && <>Accuracy: {r.gps.accuracy.toFixed(0)}m<br /></>}
                          Photo: {r.photoAvailable ? 'Yes' : 'No'}
                        </div>
                      </LTooltip>
                    </CircleMarker>
                  ))}
                {showFacilityLayer && !showExceptions && mapResults
                  .filter(r => r.status === 'within_expected_lga')
                  .map(r => (
                    <CircleMarker
                      key={r.uuid}
                      center={[r.gps.lat, r.gps.lon]}
                      radius={5}
                      pathOptions={{
                        fillColor: '#3678B9',
                        color: '#fff',
                        weight: 1,
                        fillOpacity: 0.7,
                      }}
                      eventHandlers={{
                        click: () => setSelectedResult(r),
                      }}
                    >
                      <LTooltip>
                        <div className="text-xs">
                          <strong>{r.facilityName}</strong><br />
                          {getStateLabel(r.state)} · {r.expectedLgaLabel}<br />
                          Team: {r.team} · {r.date}<br />
                          Status: Within Expected LGA
                        </div>
                      </LTooltip>
                    </CircleMarker>
                  ))}
              </MapContainer>
            </div>

            {/* Legend */}
            <div className="mt-3 flex flex-wrap gap-4 text-[10px]">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#3678B9] inline-block" /> Within LGA</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#D97706] inline-block" /> Outside LGA</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#DC2626] inline-block" /> Outside State</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#6366F1] inline-block" /> Near Boundary</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#94A3B8] inline-block" /> Missing/Invalid</span>
            </div>
          </SectionCard>

          {/* Selected facility detail */}
          {selectedResult && (
            <div className="mt-4">
              <SectionCard title="Facility Evidence Panel" subtitle={selectedResult.facilityName}>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div><span className="text-muted">Facility:</span><p className="font-medium">{selectedResult.facilityName}</p></div>
                  <div><span className="text-muted">Code:</span><p className="font-mono">{selectedResult.facilityCode}</p></div>
                  <div><span className="text-muted">State:</span><p className="capitalize">{selectedResult.state}</p></div>
                  <div><span className="text-muted">Expected LGA:</span><p>{selectedResult.expectedLgaLabel}</p></div>
                  <div><span className="text-muted">Detected LGA:</span><p className={selectedResult.detectedLga !== selectedResult.expectedLga ? 'text-danger font-medium' : ''}>{selectedResult.detectedLgaLabel ?? 'Outside boundaries'}</p></div>
                  <div><span className="text-muted">Team:</span><p>{selectedResult.team}</p></div>
                  <div><span className="text-muted">Visit Date:</span><p>{selectedResult.date}</p></div>
                  <div><span className="text-muted">GPS Status:</span><p className={selectedResult.status === 'within_expected_lga' ? 'text-success font-medium' : 'text-warning font-medium'}>{GEO_STATUS_LABELS[selectedResult.status]}</p></div>
                  <div><span className="text-muted">Latitude:</span><p>{selectedResult.gps.valid ? selectedResult.gps.lat.toFixed(6) : '—'}</p></div>
                  <div><span className="text-muted">Longitude:</span><p>{selectedResult.gps.valid ? selectedResult.gps.lon.toFixed(6) : '—'}</p></div>
                  <div><span className="text-muted">GPS Accuracy:</span><p>{selectedResult.gps.accuracy != null ? `${selectedResult.gps.accuracy.toFixed(0)} m` : 'Unknown'}</p></div>
                  <div><span className="text-muted">Photo:</span><p>{selectedResult.photoAvailable ? 'Available' : 'Not available'}</p></div>
                </div>
                <button onClick={() => setSelectedResult(null)} className="mt-3 text-xs text-primary hover:underline">Close</button>
              </SectionCard>
            </div>
          )}

          {/* Charts */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Geographic Validation Status" subtitle="All assessed facilities">
              <div className="h-64 flex items-center justify-center">
                {statusPieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={9}>
                        {statusPieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted">Awaiting boundary data</p>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Verification by State" subtitle="Geographic validation status per state">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stateBreakdown} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE7F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="state" tick={{ fontSize: 12 }} width={70} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="within" fill="#059669" name="Within LGA" stackId="a" />
                    <Bar dataKey="nearBoundary" fill="#6366F1" name="Near Boundary" stackId="a" />
                    <Bar dataKey="outside" fill="#D97706" name="Outside" stackId="a" />
                    <Bar dataKey="missing" fill="#94A3B8" name="Missing GPS" stackId="a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="Exceptions by Team" subtitle="Geographic exceptions per data collection team">
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {[...teamExceptions.entries()].sort((a, b) => b[1] - a[1]).map(([team, count]) => (
                  <div key={team} className="flex items-center gap-3">
                    <span className="text-xs flex-1 font-medium">{team}</span>
                    <span className="text-xs text-muted">{count}</span>
                    <div className="h-2 w-24 rounded-full bg-pale overflow-hidden">
                      <div className="h-full rounded-full bg-warning" style={{ width: `${Math.min(100, headline.eligibleFacilities > 0 ? (count / headline.eligibleFacilities) * 100 * 5 : 0)}%` }} />
                    </div>
                  </div>
                ))}
                {teamExceptions.size === 0 && <p className="text-xs text-muted">No geographic exceptions detected</p>}
              </div>
            </SectionCard>

            <SectionCard title="GPS Completeness" subtitle="Photo and GPS availability">
              <div className="space-y-3">
                {[
                  { label: 'Valid GPS', value: headline.withValidGps, total: headline.eligibleFacilities, color: 'bg-success' },
                  { label: 'Missing GPS', value: headline.missingGps, total: headline.eligibleFacilities, color: 'bg-danger' },
                  { label: 'Invalid GPS', value: headline.invalidGps, total: headline.eligibleFacilities, color: 'bg-amber-500' },
                  { label: 'Poor Accuracy', value: headline.poorAccuracy, total: headline.eligibleFacilities, color: 'bg-gray-400' },
                  { label: 'Signboard Photo', value: headline.withPhoto, total: headline.eligibleFacilities, color: 'bg-primary' },
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-3">
                    <div className={`h-3 w-3 rounded-full ${item.color}`} />
                    <span className="text-xs flex-1">{item.label}</span>
                    <span className="text-sm font-semibold text-ink">{item.value}</span>
                    <span className="text-xs text-muted w-12 text-right">
                      {item.total > 0 ? `${Math.round(item.value / item.total * 100)}%` : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {activeTab === 'exceptions' && (
        <SectionCard title="Geographic Exception Register" subtitle={`${exceptionResults.length} exceptions identified`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="pb-2 pr-3">Facility</th>
                  <th className="pb-2 pr-3">State</th>
                  <th className="pb-2 pr-3">Expected LGA</th>
                  <th className="pb-2 pr-3">Detected LGA</th>
                  <th className="pb-2 pr-3">Team</th>
                  <th className="pb-2 pr-3">Visit Date</th>
                  <th className="pb-2 pr-3">GPS Accuracy</th>
                  <th className="pb-2 pr-3">Status</th>
                  <th className="pb-2 pr-3">Photo</th>
                  <th className="pb-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {exPageData.map(r => (
                  <tr
                    key={r.uuid}
                    className="border-b border-border/30 cursor-pointer hover:bg-pale-blue/40"
                    onClick={() => { setSelectedResult(r); setActiveTab('map') }}
                  >
                    <td className="py-2 pr-3 font-medium">{r.facilityName}</td>
                    <td className="py-2 pr-3 capitalize">{r.state}</td>
                    <td className="py-2 pr-3">{r.expectedLgaLabel}</td>
                    <td className="py-2 pr-3">
                      <span className={r.detectedLga !== r.expectedLga ? 'text-danger font-medium' : ''}>
                        {r.detectedLgaLabel ?? '—'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-muted">{r.team}</td>
                    <td className="py-2 pr-3 text-muted">{r.date}</td>
                    <td className="py-2 pr-3 text-right">{r.gps.accuracy != null ? `${r.gps.accuracy.toFixed(0)}m` : '—'}</td>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{ backgroundColor: GEO_STATUS_COLORS[r.status] + '20', color: GEO_STATUS_COLORS[r.status] }}>
                        {GEO_STATUS_LABELS[r.status]}
                      </span>
                    </td>
                    <td className="py-2 pr-3">{r.photoAvailable ? 'Yes' : 'No'}</td>
                    <td className="py-2">
                      {r.status === 'missing_gps' || r.status === 'invalid_gps'
                        ? 'Collect GPS'
                        : r.status === 'poor_accuracy'
                          ? 'Verify accuracy'
                          : r.status === 'near_boundary'
                            ? 'Review boundary'
                            : 'Investigate'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {exPageCount > 1 && (
            <div className="flex items-center justify-between mt-3 text-xs text-muted">
              <button onClick={() => setExPage(p => Math.max(0, p - 1))} disabled={exPage === 0} className="px-2 py-1 rounded border disabled:opacity-40">Prev</button>
              <span>Page {exPage + 1} of {exPageCount} ({exceptionResults.length} exceptions)</span>
              <button onClick={() => setExPage(p => Math.min(exPageCount - 1, p + 1))} disabled={exPage >= exPageCount - 1} className="px-2 py-1 rounded border disabled:opacity-40">Next</button>
            </div>
          )}
        </SectionCard>
      )}

      {activeTab === 'coverage' && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 mb-6">
            <KpiCard title="Total LGAs" value={LGA_MAPPINGS.length} />
            <KpiCard title="LGAs Visited" value={lgaData.filter(l => l.visited > 0).length} subtitle={`${Math.round(lgaData.filter(l => l.visited > 0).length / LGA_MAPPINGS.length * 100)}% coverage`} />
            <KpiCard title="LGAs with Completions" value={lgaData.filter(l => l.completed > 0).length} color="success" />
            <KpiCard title="LGAs Pending" value={LGA_MAPPINGS.length - lgaData.filter(l => l.visited > 0).length} color={LGA_MAPPINGS.length - lgaData.filter(l => l.visited > 0).length > 0 ? 'warning' : 'default'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Kano State LGAs" subtitle={`${SAMPLING_TARGETS.kano.lgas} LGAs, ${SAMPLING_TARGETS.kano.facilities} facility target`}>
              <div className="overflow-y-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Target</th>
                      <th className="pb-2 pr-3 text-right">Visited</th>
                      <th className="pb-2 pr-3 text-right">Completed</th>
                      <th className="pb-2 pr-3 text-right">CG Done</th>
                      <th className="pb-2 text-right">Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lgaData.filter(l => l.state === 'kano').sort((a, b) => b.completed - a.completed).map(l => (
                      <tr key={l.lga} className="border-b border-border/50">
                        <td className="py-1.5 pr-3 font-medium">{l.lgaLabel}</td>
                        <td className="py-1.5 pr-3 text-right text-muted">{l.sampled}</td>
                        <td className="py-1.5 pr-3 text-right">{l.visited}</td>
                        <td className="py-1.5 pr-3 text-right text-success">{l.completed}</td>
                        <td className="py-1.5 pr-3 text-right">{l.caregiverCompleted}</td>
                        <td className="py-1.5 text-right">{l.qualityFlags > 0 ? <span className="text-danger">{l.qualityFlags}</span> : '0'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>

            <SectionCard title="Kaduna State LGAs" subtitle={`${SAMPLING_TARGETS.kaduna.lgas} LGAs, ${SAMPLING_TARGETS.kaduna.facilities} facility target`}>
              <div className="overflow-y-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b text-left text-muted">
                      <th className="pb-2 pr-3">LGA</th>
                      <th className="pb-2 pr-3 text-right">Target</th>
                      <th className="pb-2 pr-3 text-right">Visited</th>
                      <th className="pb-2 pr-3 text-right">Completed</th>
                      <th className="pb-2 pr-3 text-right">CG Done</th>
                      <th className="pb-2 text-right">Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lgaData.filter(l => l.state === 'kaduna').sort((a, b) => b.completed - a.completed).map(l => (
                      <tr key={l.lga} className="border-b border-border/50">
                        <td className="py-1.5 pr-3 font-medium">{l.lgaLabel}</td>
                        <td className="py-1.5 pr-3 text-right text-muted">{l.sampled}</td>
                        <td className="py-1.5 pr-3 text-right">{l.visited}</td>
                        <td className="py-1.5 pr-3 text-right text-success">{l.completed}</td>
                        <td className="py-1.5 pr-3 text-right">{l.caregiverCompleted}</td>
                        <td className="py-1.5 text-right">{l.qualityFlags > 0 ? <span className="text-danger">{l.qualityFlags}</span> : '0'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>
        </>
      )}
    </div>
  )
}
