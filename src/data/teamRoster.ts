import type { State } from '@/types'
import rawData from './teamRoster.json'

export interface TeamRecord {
  code: string
  label: string
  state: string
  lga: string
  team: string
  dc1: string
  dc2: string
  zone: string
}

export const TEAM_ROSTER: TeamRecord[] = rawData as TeamRecord[]

const byCode = new Map(TEAM_ROSTER.map(t => [t.code, t]))
const byLga = new Map<string, TeamRecord[]>()
for (const t of TEAM_ROSTER) {
  if (t.code === 'other') continue
  const existing = byLga.get(t.lga) ?? []
  existing.push(t)
  byLga.set(t.lga, existing)
}

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim()
}

const byName = new Map<string, TeamRecord>()
for (const t of TEAM_ROSTER) {
  if (t.code === 'other') continue
  if (t.dc1) byName.set(norm(t.dc1), t)
  if (t.dc2) byName.set(norm(t.dc2), t)
}

export function getTeam(code: string): TeamRecord | undefined {
  return byCode.get(code)
}

export function matchByName(freeText: string, lga?: string): TeamRecord | undefined {
  if (!freeText) return undefined
  const key = norm(freeText)
  if (!key || key === 'other') return matchByLga(lga)
  const direct = byName.get(key)
  if (direct) return direct
  if (lga) {
    const lgaTeams = byLga.get(lga)
    if (lgaTeams) {
      for (const t of lgaTeams) {
        const n1 = norm(t.dc1), n2 = norm(t.dc2)
        if (n1 === key || n2 === key) return t
        if (n1 && (key.includes(n1) || n1.includes(key))) return t
        if (n2 && (key.includes(n2) || n2.includes(key))) return t
      }
      if (lgaTeams.length === 1) return lgaTeams[0]
    }
  }
  for (const [n, t] of byName) {
    if (key.includes(n) || n.includes(key)) return t
  }
  return matchByLga(lga)
}

function matchByLga(lga?: string): TeamRecord | undefined {
  if (!lga) return undefined
  const lgaTeams = byLga.get(lga)
  return lgaTeams?.length === 1 ? lgaTeams[0] : undefined
}

export function getTeamsForLga(lga: string): TeamRecord[] {
  return byLga.get(lga) ?? []
}

export function getTeamsForState(state: State): TeamRecord[] {
  return TEAM_ROSTER.filter(t => t.state === state && t.code !== 'other')
}

export function getAssignedTeams(): TeamRecord[] {
  return TEAM_ROSTER.filter(t => t.code !== 'other')
}

export function isGenericTeam(code: string): boolean {
  return code === 'other'
}
