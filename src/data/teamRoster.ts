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

export function getTeam(code: string): TeamRecord | undefined {
  return byCode.get(code)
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
