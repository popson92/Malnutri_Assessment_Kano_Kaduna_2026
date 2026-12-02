import type { State } from '@/types'
import { LGA_ALLOCATIONS } from './samplingFrame'
import { SAMPLING_TARGETS } from '@/config/geo'

export interface TeamDayPlan {
  lga: string
  team: string
  facilities: number
  days: number[]
}

const KADUNA_SCHEDULE: TeamDayPlan[] = [
  { lga: 'birnin_gwari', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'birnin_gwari', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'chikun', team: 'T1', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'chikun', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'giwa', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'giwa', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'giwa', team: 'T3', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'igabi', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'igabi', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'ikara', team: 'T1', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'ikara', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'jaba', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'jaba', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'jemaa', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'kachia', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kachia', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'kaduna_north', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'kaduna_south', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kaduna_south', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kaduna_south', team: 'T3', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'kagarko', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'kagarko', team: 'T2', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'kajuru', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kaura', team: 'T1', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'kauru', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kauru', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kubau', team: 'T1', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'kubau', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'kudan', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'kudan', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'lere', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'lere', team: 'T2', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'makarfi', team: 'T1', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'makarfi', team: 'T2', facilities: 3, days: [1,1,1,0,0] },
  { lga: 'sabon_gari', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'sanga', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'soba', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'soba', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'soba', team: 'T3', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'zangon_kataf', team: 'T1', facilities: 5, days: [1,1,1,1,1] },
  { lga: 'zangon_kataf', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'zaria', team: 'T1', facilities: 4, days: [1,1,1,1,0] },
  { lga: 'zaria', team: 'T2', facilities: 4, days: [1,1,1,1,0] },
]

export const COLLECTION_DAYS = 5

export const COLLECTION_DAY_DATES: string[] = [
  '2026-12-02',
  '2026-12-04',
  '2026-12-05',
  '2026-12-07',
  '2026-12-08',
]

export const CAREGIVER_PER_FACILITY = 3

export function getCurrentDayIndex(): number {
  const today = new Date().toISOString().slice(0, 10)
  const idx = COLLECTION_DAY_DATES.findIndex(d => d >= today)
  return idx >= 0 ? idx : COLLECTION_DAY_DATES.length - 1
}

export interface LgaDayPlan {
  lga: string
  state: State
  target: number
  dayPlanned: number[]
  dayCumulative: number[]
}

function buildKadunaLgaPlans(): LgaDayPlan[] {
  const byLga = new Map<string, number[]>()
  for (const row of KADUNA_SCHEDULE) {
    const existing = byLga.get(row.lga) ?? [0, 0, 0, 0, 0]
    for (let d = 0; d < 5; d++) existing[d] += row.days[d]
    byLga.set(row.lga, existing)
  }

  const plans: LgaDayPlan[] = []
  for (const alloc of LGA_ALLOCATIONS.filter(a => a.state === 'kaduna')) {
    const dayPlanned = byLga.get(alloc.koboCode) ?? [0, 0, 0, 0, 0]
    const target = alloc.totalSelected
    const dayCumulative: number[] = []
    let cum = 0
    for (const d of dayPlanned) { cum += d; dayCumulative.push(cum) }
    plans.push({ lga: alloc.koboCode, state: 'kaduna', target, dayPlanned, dayCumulative })
  }
  return plans
}

function buildKanoLgaPlans(): LgaDayPlan[] {
  const plans: LgaDayPlan[] = []
  for (const alloc of LGA_ALLOCATIONS.filter(a => a.state === 'kano')) {
    const target = alloc.totalSelected
    const perDay = Math.floor(target / 3)
    const remainder = target - perDay * 3
    const dayPlanned = [
      perDay + (remainder > 0 ? 1 : 0),
      perDay + (remainder > 1 ? 1 : 0),
      perDay,
      0,
      0,
    ]
    const dayCumulative: number[] = []
    let cum = 0
    for (const d of dayPlanned) { cum += d; dayCumulative.push(cum) }
    plans.push({ lga: alloc.koboCode, state: 'kano', target, dayPlanned, dayCumulative })
  }
  return plans
}

export const LGA_DAY_PLANS: LgaDayPlan[] = [
  ...buildKadunaLgaPlans(),
  ...buildKanoLgaPlans(),
]

export interface StateDayPlan {
  state: State
  target: number
  dayPlanned: number[]
  dayCumulative: number[]
}

export function stateDayPlans(): StateDayPlan[] {
  const result: StateDayPlan[] = []
  for (const state of ['kaduna', 'kano'] as State[]) {
    const lgaPlans = LGA_DAY_PLANS.filter(p => p.state === state)
    const target = state === 'kaduna' ? SAMPLING_TARGETS.kaduna.facilities : SAMPLING_TARGETS.kano.facilities
    const dayPlanned = [0, 0, 0, 0, 0]
    for (const p of lgaPlans) {
      for (let d = 0; d < 5; d++) dayPlanned[d] += p.dayPlanned[d]
    }
    const dayCumulative: number[] = []
    let cum = 0
    for (const d of dayPlanned) { cum += d; dayCumulative.push(cum) }
    result.push({ state, target, dayPlanned, dayCumulative })
  }
  return result
}

export interface ScheduleVsActual {
  day: string
  dayLabel: string
  planned: number
  completed: number
}

export function scheduleVsActualByDay(
  facilities: { a_date: string; a_outcome: string; a_state?: string }[],
  state?: State,
): ScheduleVsActual[] {
  const plans = state
    ? LGA_DAY_PLANS.filter(p => p.state === state)
    : LGA_DAY_PLANS

  const completedByDate = new Map<string, number>()
  for (const f of facilities) {
    if (f.a_outcome !== 'completed') continue
    if (state && f.a_state !== state) continue
    completedByDate.set(f.a_date, (completedByDate.get(f.a_date) ?? 0) + 1)
  }

  let cumPlanned = 0
  let cumCompleted = 0
  return COLLECTION_DAY_DATES.map((date, i) => {
    const dayPlanned = plans.reduce((s, p) => s + (p.dayPlanned[i] ?? 0), 0)
    cumPlanned += dayPlanned
    cumCompleted += completedByDate.get(date) ?? 0
    return {
      day: date,
      dayLabel: `D${i + 1}`,
      planned: cumPlanned,
      completed: cumCompleted,
    }
  })
}

export interface LgaScheduleProgress {
  lga: string
  state: State
  target: number
  dueByNow: number
  completed: number
  pct: number
  cgTarget: number
  cgDueByNow: number
  status: 'on_track' | 'slightly_behind' | 'behind'
}

export function lgaScheduleProgress(
  facilities: { a_lga: string; a_outcome: string; a_state?: string }[],
): LgaScheduleProgress[] {
  const dayIdx = getCurrentDayIndex()

  const completedByLga = new Map<string, number>()
  for (const f of facilities) {
    if (f.a_outcome !== 'completed') continue
    completedByLga.set(f.a_lga, (completedByLga.get(f.a_lga) ?? 0) + 1)
  }

  return LGA_DAY_PLANS.map(plan => {
    const completed = completedByLga.get(plan.lga) ?? 0
    const dueByNow = plan.dayCumulative[dayIdx] ?? plan.target
    const cgTarget = plan.target * CAREGIVER_PER_FACILITY
    const cgDueByNow = dueByNow * CAREGIVER_PER_FACILITY
    const pct = dueByNow > 0 ? Math.round(completed / dueByNow * 100) : (completed > 0 ? 100 : 0)
    const status: LgaScheduleProgress['status'] =
      pct >= 100 ? 'on_track' :
      pct >= 75 ? 'slightly_behind' : 'behind'
    return { lga: plan.lga, state: plan.state, target: plan.target, dueByNow, completed, pct, cgTarget, cgDueByNow, status }
  })
}

export function stateScheduleProgress(
  facilities: { a_lga: string; a_outcome: string; a_state?: string }[],
): LgaScheduleProgress[] {
  const lgaProgress = lgaScheduleProgress(facilities)
  const result: LgaScheduleProgress[] = []

  for (const state of ['kaduna', 'kano'] as State[]) {
    const stateLgas = lgaProgress.filter(p => p.state === state)
    const target = stateLgas.reduce((s, p) => s + p.target, 0)
    const dueByNow = stateLgas.reduce((s, p) => s + p.dueByNow, 0)
    const completed = stateLgas.reduce((s, p) => s + p.completed, 0)
    const cgTarget = stateLgas.reduce((s, p) => s + p.cgTarget, 0)
    const cgDueByNow = stateLgas.reduce((s, p) => s + p.cgDueByNow, 0)
    const pct = dueByNow > 0 ? Math.round(completed / dueByNow * 100) : (completed > 0 ? 100 : 0)
    const status: LgaScheduleProgress['status'] =
      pct >= 100 ? 'on_track' :
      pct >= 75 ? 'slightly_behind' : 'behind'
    result.push({ lga: state, state, target, dueByNow, completed, pct, cgTarget, cgDueByNow, status })
  }
  return result
}
