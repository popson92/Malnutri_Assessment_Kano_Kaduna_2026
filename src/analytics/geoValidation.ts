import type { FacilityRecord, CaregiverRecord, State } from '@/types'
import { LGA_MAPPINGS, type LgaMapping } from '@/config/geo'

export type GeoValidationStatus =
  | 'within_expected_lga'
  | 'outside_expected_lga_within_state'
  | 'outside_expected_state'
  | 'near_boundary'
  | 'missing_gps'
  | 'invalid_gps'
  | 'poor_accuracy'
  | 'expected_lga_unavailable'
  | 'boundary_unavailable'
  | 'not_applicable'
  | 'not_evaluated'

export interface ParsedGPS {
  lat: number
  lon: number
  accuracy: number | null
  altitude: number | null
  valid: boolean
  raw: string | null
}

export interface GeoValidationResult {
  submissionType: 'facility' | 'caregiver'
  uuid: string
  reference: string
  state: State
  expectedLga: string
  expectedLgaLabel: string
  detectedLga: string | null
  detectedLgaLabel: string | null
  detectedState: string | null
  team: string
  date: string
  gps: ParsedGPS
  status: GeoValidationStatus
  distanceFromExpectedCentroid: number | null
  photoAvailable: boolean
  facilityName: string
  facilityCode: string
}

type Polygon = number[][]
type MultiPolygon = number[][][]

export interface BoundaryFeature {
  gid: string
  state: string
  name: string
  koboCode: string
  polygons: Polygon[]
}

let boundaryCache: BoundaryFeature[] | null = null

export function parseGeopoint(raw: string | null): ParsedGPS {
  const empty: ParsedGPS = { lat: 0, lon: 0, accuracy: null, altitude: null, valid: false, raw }
  if (!raw || typeof raw !== 'string') return empty

  const parts = raw.trim().split(/\s+/)
  if (parts.length < 2) return empty

  const lat = parseFloat(parts[0])
  const lon = parseFloat(parts[1])
  const altitude = parts.length > 2 ? parseFloat(parts[2]) : null
  const accuracy = parts.length > 3 ? parseFloat(parts[3]) : null

  if (isNaN(lat) || isNaN(lon)) return empty
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return empty
  if (lat === 0 && lon === 0) return empty

  return { lat, lon, accuracy, altitude, valid: true, raw }
}

export function parseLatLon(lat: number | null, lon: number | null): ParsedGPS {
  if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) {
    return { lat: 0, lon: 0, accuracy: null, altitude: null, valid: false, raw: null }
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return { lat: 0, lon: 0, accuracy: null, altitude: null, valid: false, raw: `${lat} ${lon}` }
  }
  if (lat === 0 && lon === 0) {
    return { lat: 0, lon: 0, accuracy: null, altitude: null, valid: false, raw: `${lat} ${lon}` }
  }
  return { lat, lon, accuracy: null, altitude: null, valid: true, raw: `${lat} ${lon}` }
}

function pointInPolygon(lat: number, lon: number, polygon: Polygon): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], yi = polygon[i][1]
    const xj = polygon[j][0], yj = polygon[j][1]
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

function distToPolygonBoundary(lat: number, lon: number, polygon: Polygon): number {
  let minDist = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const ax = polygon[i][0], ay = polygon[i][1]
    const bx = polygon[j][0], by = polygon[j][1]
    const dx = bx - ax, dy = by - ay
    const len2 = dx * dx + dy * dy
    let t = len2 > 0 ? ((lon - ax) * dx + (lat - ay) * dy) / len2 : 0
    t = Math.max(0, Math.min(1, t))
    const px = ax + t * dx, py = ay + t * dy
    const d = Math.sqrt((lon - px) ** 2 + (lat - py) ** 2)
    if (d < minDist) minDist = d
  }
  return minDist * 111.32
}

export function parseBoundaries(geojson: GeoJSON.FeatureCollection): BoundaryFeature[] {
  const features: BoundaryFeature[] = []
  for (const f of geojson.features) {
    const props = f.properties as { gid: string; state: string; name: string }
    const mapping = LGA_MAPPINGS.find(
      m => m.gid === props.gid || (m.state === props.state && m.boundaryName.toLowerCase() === props.name.toLowerCase())
    )
    const polygons: Polygon[] = []
    if (f.geometry.type === 'Polygon') {
      polygons.push((f.geometry as GeoJSON.Polygon).coordinates[0].map(([lon, lat]) => [lon, lat]))
    } else if (f.geometry.type === 'MultiPolygon') {
      for (const ring of (f.geometry as GeoJSON.MultiPolygon).coordinates) {
        polygons.push(ring[0].map(([lon, lat]) => [lon, lat]))
      }
    }
    features.push({
      gid: props.gid,
      state: props.state,
      name: props.name,
      koboCode: mapping?.koboCode ?? '',
      polygons,
    })
  }
  return features
}

export function setBoundaryCache(features: BoundaryFeature[]): void {
  boundaryCache = features
}

export function getBoundaryCache(): BoundaryFeature[] | null {
  return boundaryCache
}

function findContainingLga(lat: number, lon: number, boundaries: BoundaryFeature[]): BoundaryFeature | null {
  for (const b of boundaries) {
    for (const poly of b.polygons) {
      if (pointInPolygon(lat, lon, poly)) return b
    }
  }
  return null
}

function isNearBoundary(lat: number, lon: number, boundaries: BoundaryFeature[], thresholdKm: number = 1.0): boolean {
  for (const b of boundaries) {
    for (const poly of b.polygons) {
      if (distToPolygonBoundary(lat, lon, poly) < thresholdKm) return true
    }
  }
  return false
}

const POOR_ACCURACY_THRESHOLD = 50

export function validateFacilityGeo(
  facility: FacilityRecord,
  boundaries: BoundaryFeature[],
): GeoValidationResult {
  const arrivalGps = facility.a_lat != null && facility.a_lon != null
    ? parseLatLon(facility.a_lat, facility.a_lon)
    : parseGeopoint(facility.a_gps)

  const gps = arrivalGps

  const expectedMapping = LGA_MAPPINGS.find(m => m.koboCode === facility.a_lga)
  const expectedLga = facility.a_lga
  const expectedLgaLabel = expectedMapping?.label ?? facility.a_lga

  const base: Omit<GeoValidationResult, 'status' | 'detectedLga' | 'detectedLgaLabel' | 'detectedState' | 'distanceFromExpectedCentroid'> = {
    submissionType: 'facility',
    uuid: facility._uuid,
    reference: facility.pre_fname,
    state: facility.a_state,
    expectedLga,
    expectedLgaLabel,
    team: facility.a_team,
    date: facility.a_date,
    gps,
    photoAvailable: facility.a_photo_taken === 'Yes',
    facilityName: facility.pre_fname,
    facilityCode: facility.a_fac,
  }

  if (!gps.valid) {
    return {
      ...base,
      status: gps.raw ? 'invalid_gps' : 'missing_gps',
      detectedLga: null,
      detectedLgaLabel: null,
      detectedState: null,
      distanceFromExpectedCentroid: null,
    }
  }

  if (gps.accuracy != null && gps.accuracy > POOR_ACCURACY_THRESHOLD) {
    return {
      ...base,
      status: 'poor_accuracy',
      detectedLga: null,
      detectedLgaLabel: null,
      detectedState: null,
      distanceFromExpectedCentroid: null,
    }
  }

  if (boundaries.length === 0) {
    return {
      ...base,
      status: 'boundary_unavailable',
      detectedLga: null,
      detectedLgaLabel: null,
      detectedState: null,
      distanceFromExpectedCentroid: null,
    }
  }

  if (!expectedMapping) {
    const detected = findContainingLga(gps.lat, gps.lon, boundaries)
    return {
      ...base,
      status: 'expected_lga_unavailable',
      detectedLga: detected?.koboCode ?? null,
      detectedLgaLabel: detected?.name ?? null,
      detectedState: detected?.state ?? null,
      distanceFromExpectedCentroid: null,
    }
  }

  const detected = findContainingLga(gps.lat, gps.lon, boundaries)
  const detectedLga = detected?.koboCode ?? null
  const detectedLgaLabel = detected?.name ?? null
  const detectedState = detected?.state ?? null

  let status: GeoValidationStatus
  if (detected && detected.koboCode === expectedLga) {
    status = 'within_expected_lga'
  } else if (detected && detected.state === facility.a_state) {
    if (isNearBoundary(gps.lat, gps.lon, boundaries)) {
      status = 'near_boundary'
    } else {
      status = 'outside_expected_lga_within_state'
    }
  } else if (detected && detected.state !== facility.a_state) {
    if (isNearBoundary(gps.lat, gps.lon, boundaries)) {
      status = 'near_boundary'
    } else {
      status = 'outside_expected_state'
    }
  } else {
    if (isNearBoundary(gps.lat, gps.lon, boundaries)) {
      status = 'near_boundary'
    } else {
      status = 'outside_expected_state'
    }
  }

  return {
    ...base,
    status,
    detectedLga,
    detectedLgaLabel,
    detectedState,
    distanceFromExpectedCentroid: null,
  }
}

export function validateAllFacilities(
  facilities: FacilityRecord[],
  boundaries: BoundaryFeature[],
): GeoValidationResult[] {
  return facilities
    .filter(f => f.a_outcome === 'completed')
    .map(f => validateFacilityGeo(f, boundaries))
}

export interface GeoHeadlineIndicators {
  eligibleFacilities: number
  withValidGps: number
  withinExpectedLga: number
  outsideExpectedLga: number
  outsideExpectedState: number
  nearBoundary: number
  missingGps: number
  invalidGps: number
  poorAccuracy: number
  withPhoto: number
  exceptions: number
}

export function geoHeadlineIndicators(results: GeoValidationResult[]): GeoHeadlineIndicators {
  const fac = results.filter(r => r.submissionType === 'facility')
  return {
    eligibleFacilities: fac.length,
    withValidGps: fac.filter(r => r.gps.valid).length,
    withinExpectedLga: fac.filter(r => r.status === 'within_expected_lga').length,
    outsideExpectedLga: fac.filter(r => r.status === 'outside_expected_lga_within_state').length,
    outsideExpectedState: fac.filter(r => r.status === 'outside_expected_state').length,
    nearBoundary: fac.filter(r => r.status === 'near_boundary').length,
    missingGps: fac.filter(r => r.status === 'missing_gps').length,
    invalidGps: fac.filter(r => r.status === 'invalid_gps').length,
    poorAccuracy: fac.filter(r => r.status === 'poor_accuracy').length,
    withPhoto: fac.filter(r => r.photoAvailable).length,
    exceptions: fac.filter(r =>
      r.status === 'outside_expected_lga_within_state' ||
      r.status === 'outside_expected_state' ||
      r.status === 'near_boundary'
    ).length,
  }
}

export function geoExceptionsByTeam(results: GeoValidationResult[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const r of results) {
    if (r.status === 'outside_expected_lga_within_state' || r.status === 'outside_expected_state' || r.status === 'near_boundary') {
      map.set(r.team, (map.get(r.team) ?? 0) + 1)
    }
  }
  return map
}

export function geoStatusByState(results: GeoValidationResult[]): { state: string; within: number; outside: number; missing: number; nearBoundary: number }[] {
  const states = ['kano', 'kaduna']
  return states.map(s => {
    const fac = results.filter(r => r.state === s)
    return {
      state: s === 'kano' ? 'Kano' : 'Kaduna',
      within: fac.filter(r => r.status === 'within_expected_lga').length,
      outside: fac.filter(r => r.status === 'outside_expected_lga_within_state' || r.status === 'outside_expected_state').length,
      missing: fac.filter(r => r.status === 'missing_gps' || r.status === 'invalid_gps').length,
      nearBoundary: fac.filter(r => r.status === 'near_boundary').length,
    }
  })
}

export const GEO_STATUS_LABELS: Record<GeoValidationStatus, string> = {
  within_expected_lga: 'Within Expected LGA',
  outside_expected_lga_within_state: 'Outside LGA (Within State)',
  outside_expected_state: 'Outside Expected State',
  near_boundary: 'Near Boundary (Uncertain)',
  missing_gps: 'Missing GPS',
  invalid_gps: 'Invalid GPS',
  poor_accuracy: 'Poor GPS Accuracy',
  expected_lga_unavailable: 'Expected LGA Unavailable',
  boundary_unavailable: 'Boundary Unavailable',
  not_applicable: 'Not Applicable',
  not_evaluated: 'Not Evaluated',
}

export const GEO_STATUS_COLORS: Record<GeoValidationStatus, string> = {
  within_expected_lga: '#059669',
  outside_expected_lga_within_state: '#D97706',
  outside_expected_state: '#DC2626',
  near_boundary: '#6366F1',
  missing_gps: '#94A3B8',
  invalid_gps: '#94A3B8',
  poor_accuracy: '#94A3B8',
  expected_lga_unavailable: '#94A3B8',
  boundary_unavailable: '#94A3B8',
  not_applicable: '#94A3B8',
  not_evaluated: '#94A3B8',
}
