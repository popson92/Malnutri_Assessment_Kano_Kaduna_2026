import type { FacilityRecord } from '@/types'

export interface SectionScore {
  section: string
  label: string
  filled: number
  total: number
  pct: number
}

export interface FacilityCompleteness {
  uuid: string
  name: string
  lga: string
  state: string
  team: string
  overall: number
  sections: SectionScore[]
}

const SECTION_DEFS: { section: string; label: string; fields: (keyof FacilityRecord)[]; conditional?: (f: FacilityRecord) => boolean }[] = [
  {
    section: 'A', label: 'Identification',
    fields: ['a_date', 'a_team', 'a_dc', 'a_state', 'a_lga', 'a_fac', 'pre_fname', 'a_type', 'a_outcome'],
  },
  {
    section: 'B', label: 'Treatment-site Status',
    fields: ['b1', 'b2', 'b9', 'b18', 'b19', 'b20', 'b27'],
    conditional: f => f.a_outcome === 'completed',
  },
  {
    section: 'C', label: 'Staff Interview',
    fields: ['f1', 'f16'],
    conditional: f => f.a_outcome === 'completed',
  },
  {
    section: 'D', label: 'Monthly Admissions',
    fields: ['c_tot_rep', 'c_tot_ver', 'c_tot_imam', 'c_tot_dhis2', 'c_months_avail', 'c_tot_cured', 'c_tot_def', 'c_tot_died', 'c_sach_adm'],
    conditional: f => f.a_outcome === 'completed',
  },
  {
    section: 'E', label: 'Patient Records',
    fields: ['d_rev', 'd_valid', 'd_invalid', 'd_unver', 'd_sam', 'd_pc'],
    conditional: f => f.a_outcome === 'completed',
  },
  {
    section: 'F', label: 'Stock Cards & RUTF',
    fields: ['e1', 'e_acc_sach', 'e_courses', 'e_phys', 'e_match'],
    conditional: f => f.a_outcome === 'completed',
  },
  {
    section: 'H', label: 'Assessment Summary',
    fields: ['h_dq', 'h_func_cls', 'h_mech', 'h_x2', 'h_x3'],
    conditional: f => f.a_outcome === 'completed',
  },
]

function scoreSection(f: FacilityRecord, def: typeof SECTION_DEFS[number]): SectionScore {
  if (def.conditional && !def.conditional(f)) {
    return { section: def.section, label: def.label, filled: 0, total: 0, pct: 100 }
  }
  let filled = 0
  for (const key of def.fields) {
    const val = f[key]
    if (val != null && val !== '' && !(Array.isArray(val) && val.length === 0)) filled++
  }
  const total = def.fields.length
  return { section: def.section, label: def.label, filled, total, pct: total > 0 ? Math.round(filled / total * 100) : 100 }
}

export function computeFacilityCompleteness(f: FacilityRecord): FacilityCompleteness {
  const sections = SECTION_DEFS.map(def => scoreSection(f, def))
  const applicable = sections.filter(s => s.total > 0)
  const overall = applicable.length > 0
    ? Math.round(applicable.reduce((s, sec) => s + sec.pct, 0) / applicable.length)
    : 100
  return {
    uuid: f._uuid,
    name: f.pre_fname,
    lga: f.a_lga,
    state: f.a_state,
    team: f.a_team,
    overall,
    sections,
  }
}

export function computeAllCompleteness(facilities: FacilityRecord[]): FacilityCompleteness[] {
  return facilities.map(computeFacilityCompleteness).sort((a, b) => a.overall - b.overall)
}

export function sectionAverages(completeness: FacilityCompleteness[]): SectionScore[] {
  if (completeness.length === 0) return []
  const sectionCount = completeness[0].sections.length
  return Array.from({ length: sectionCount }, (_, i) => {
    const applicable = completeness.filter(c => c.sections[i].total > 0)
    const avg = applicable.length > 0
      ? Math.round(applicable.reduce((s, c) => s + c.sections[i].pct, 0) / applicable.length)
      : 100
    return {
      section: completeness[0].sections[i].section,
      label: completeness[0].sections[i].label,
      filled: applicable.reduce((s, c) => s + c.sections[i].filled, 0),
      total: applicable.reduce((s, c) => s + c.sections[i].total, 0),
      pct: avg,
    }
  })
}

export { SECTION_DEFS }
