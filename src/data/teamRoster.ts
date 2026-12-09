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
  const direct = byName.get(key)
  if (direct) return direct
  if (lga) {
    const lgaTeams = byLga.get(lga)
    if (lgaTeams) {
      for (const t of lgaTeams) {
        if (norm(t.dc1) === key || norm(t.dc2) === key) return t
        if (key.includes(norm(t.dc1)) || norm(t.dc1).includes(key)) return t
      }
    }
  }
  for (const [n, t] of byName) {
    if (key.includes(n) || n.includes(key)) return t
  }
  return undefined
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
