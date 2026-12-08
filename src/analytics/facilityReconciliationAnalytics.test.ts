import { describe, it, expect } from 'vitest'
import {
  symmetricAgreement,
  classifyAgreement,
  simplifyBand,
  classifyDirectional,
  classifyStockout,
  isWithinTolerance,
  buildFacilityMonthRecords,
  buildFacilitySummaries,
  buildMonthlyAggregates,
  buildStockoutMonthlyAggregates,
  computeReconciliationKPIs,
  computeBandDistribution,
  computeFacilityBandDistribution,
  formatMonth,
  type AgreementBand,
} from './facilityReconciliationAnalytics'
import type { FacilityRecord, MonthlyRecord } from '@/types'

// ---------------------------------------------------------------------------
// Helpers to build minimal test fixtures
// ---------------------------------------------------------------------------

function makeMonthly(overrides: Partial<MonthlyRecord> = {}): MonthlyRecord {
  return {
    m_idx: 1, m_label: '2025-01', m_avail: 'yes',
    m_reg: null, m_reg_oth: null, m_prog: null,
    m_new: null, m_readm: null, m_tin: null, m_sumin: null,
    m_cured: null, m_def: null, m_died: null, m_tout: null, m_nonresp: null,
    m_disc: null, m_stock: 'no', m_notes: null,
    m_imam: null, m_dhis2: null, m_dhis2t: null, m_rutf_rep: null,
    m_imam_tin: null, m_imam_cured: null, m_imam_def: null,
    m_imam_died: null, m_imam_nonrec: null, m_imam_tout: null,
    m_imam_rrec: null, m_imam_rbal: null, m_dhis2_cmam: null,
    m_rrec: null, m_rdisp: null,
    ...overrides,
  }
}

function makeFacility(code: string, monthly: MonthlyRecord[], overrides: Partial<FacilityRecord> = {}): FacilityRecord {
  return {
    _id: 1, _uuid: `uuid-${code}`, _submission_time: '2026-12-01', _version: 'v7',
    start: '', end: '', today: '',
    a_date: '2026-12-01', a_team: 'T01', a_dc: 'DC01', a_sup: 'SUP01',
    a_state: 'kaduna', a_lga: 'giwa', a_repl: 'no', a_repl_of: null, a_repl_why: null,
    a_fac: code, pre_cat: 'OTP', pre_fname: `Facility ${code}`,
    pre_imam_name: '', pre_dhis2_name: '', pre_ward: 'ward1',
    pre_stratum: 'certainty', pre_weight: 1, pre_frame_no: '001', pre_sc: 'no',
    a_type: 'phc', a_gps: null, a_lat: null, a_lon: null,
    a_photo_taken: 'Yes', a_lead: '', a_arrive: '',
    b1: 'yes', b2: '', b5: '', b9: null, b18: '', b19: '', b20: '',
    b27: null, b25: null, b25_list: [], b25_fund: null, b25_src: null,
    partners: [],
    f1: null, f1b: null, f3: null, f4: null, f7: null, f8: null, f16: null, f17: null,
    c_tot_rep: null, c_tot_ver: null, c_tot_imam: null, c_tot_dhis2: null,
    c_rate: null, c_rate_d: null, c_months_avail: null,
    c_tot_cured: null, c_tot_def: null, c_tot_died: null, c_exits: null, c_cure: null,
    c_stock_months: null, c_stock_adm: null, c_sach_adm: null,
    c_rrec_m: null, c_rdisp_m: null,
    d_n3: null, d_n: null, d_rev: null, d_valid: null, d_invalid: null,
    d_unver: null, d_alt: null, d_comorb: null, d_sam: null, d_pc: null,
    e1: '', ec_n: null, e3: null, e4: null, e5: [], e5_oth: null, e5b: null,
    e5c: [], e5c_oth: null, e5c_src: null, e6: null, e7: null, e8: null, e9: null, e10: null,
    e_acc: null, e_acc_sach: null, e_acc_ct: null, e_courses: null, e_unexp: null,
    e18: [], e19: null, e20: null, e21_date: null, e22: null, e23: null, e23b: null, e24: null,
    e_phys: null, e_match: null, e26: null, stockCards: [],
    f15: null,
    h_gap: null, h_gap_v: null, h_gap_dir: null, h_gap_mag: null,
    h_x2: null, h_x3: null, h_mech: [], h_mech_oth: null,
    h_dq: null, h_func_cls: null, h_anom: null,
    a_outcome: 'completed', z_gps: null,
    p_spc: 150, p_course: 140, p_wastage: 0.05, p_tol: 0.20,
    monthlyData: monthly, patientRecords: [],
    ...overrides,
  } as FacilityRecord
}

// ===========================================================================
// Symmetric Agreement
// ===========================================================================

describe('symmetricAgreement', () => {
  it('returns 100 for exact match', () => {
    expect(symmetricAgreement(100, 100)).toBe(100)
  })

  it('returns 80 when min/max = 80/100', () => {
    expect(symmetricAgreement(100, 80)).toBe(80)
  })

  it('returns 80 when facility is 125 vs IMAM 100', () => {
    expect(symmetricAgreement(100, 125)).toBe(80)
  })

  it('returns 60 when 60 vs 100', () => {
    expect(symmetricAgreement(100, 60)).toBe(60)
  })

  it('returns 0 when one is 0 and other is positive', () => {
    expect(symmetricAgreement(100, 0)).toBe(0)
    expect(symmetricAgreement(0, 100)).toBe(0)
  })

  it('returns null for both zero', () => {
    expect(symmetricAgreement(0, 0)).toBeNull()
  })

  it('returns null for missing values', () => {
    expect(symmetricAgreement(null, 100)).toBeNull()
    expect(symmetricAgreement(100, null)).toBeNull()
    expect(symmetricAgreement(null, null)).toBeNull()
  })

  it('returns null for negative values', () => {
    expect(symmetricAgreement(-10, 100)).toBeNull()
  })
})

// ===========================================================================
// Agreement Classification
// ===========================================================================

describe('classifyAgreement', () => {
  it('classifies 100% as high', () => {
    expect(classifyAgreement(100, 50, 50)).toBe('high')
  })

  it('classifies 80% as high', () => {
    expect(classifyAgreement(80, 100, 80)).toBe('high')
  })

  it('classifies 79.9% as moderate', () => {
    expect(classifyAgreement(79.9, 100, 79)).toBe('moderate')
  })

  it('classifies 60% as moderate', () => {
    expect(classifyAgreement(60, 100, 60)).toBe('moderate')
  })

  it('classifies 59.9% as substantial', () => {
    expect(classifyAgreement(59.9, 100, 59)).toBe('substantial')
  })

  it('classifies 40% as substantial', () => {
    expect(classifyAgreement(40, 100, 40)).toBe('substantial')
  })

  it('classifies 39.9% as major', () => {
    expect(classifyAgreement(39.9, 100, 39)).toBe('major')
  })

  it('classifies 20% as major', () => {
    expect(classifyAgreement(20, 100, 20)).toBe('major')
  })

  it('classifies 19.9% as very_large', () => {
    expect(classifyAgreement(19.9, 100, 19)).toBe('very_large')
  })

  it('classifies both zero correctly', () => {
    expect(classifyAgreement(null, 0, 0)).toBe('both_zero')
  })

  it('classifies missing IMAM as not_comparable', () => {
    expect(classifyAgreement(null, null, 100)).toBe('not_comparable')
  })

  it('classifies missing facility as not_comparable', () => {
    expect(classifyAgreement(null, 100, null)).toBe('not_comparable')
  })
})

// ===========================================================================
// Simplified Band
// ===========================================================================

describe('simplifyBand', () => {
  it('maps high to high', () => expect(simplifyBand('high')).toBe('high'))
  it('maps moderate to moderate', () => expect(simplifyBand('moderate')).toBe('moderate'))
  it('maps substantial to major', () => expect(simplifyBand('substantial')).toBe('major'))
  it('maps major to major', () => expect(simplifyBand('major')).toBe('major'))
  it('maps very_large to major', () => expect(simplifyBand('very_large')).toBe('major'))
  it('maps both_zero to both_zero', () => expect(simplifyBand('both_zero')).toBe('both_zero'))
  it('maps not_comparable to not_comparable', () => expect(simplifyBand('not_comparable')).toBe('not_comparable'))
})

// ===========================================================================
// Directional Classification
// ===========================================================================

describe('classifyDirectional', () => {
  it('classifies ratio 1.0 as within tolerance', () => {
    expect(classifyDirectional(1.0, 0.20)).toBe('within_tolerance')
  })

  it('classifies ratio 0.80 as within tolerance', () => {
    expect(classifyDirectional(0.80, 0.20)).toBe('within_tolerance')
  })

  it('classifies ratio 1.20 as within tolerance', () => {
    expect(classifyDirectional(1.20, 0.20)).toBe('within_tolerance')
  })

  it('classifies ratio 0.70 as moderately lower', () => {
    expect(classifyDirectional(0.70, 0.20)).toBe('moderately_lower')
  })

  it('classifies ratio 0.50 as substantially lower', () => {
    expect(classifyDirectional(0.50, 0.20)).toBe('substantially_lower')
  })

  it('classifies ratio 1.30 as moderately higher', () => {
    expect(classifyDirectional(1.30, 0.20)).toBe('moderately_higher')
  })

  it('classifies ratio 1.50 as substantially higher', () => {
    expect(classifyDirectional(1.50, 0.20)).toBe('substantially_higher')
  })

  it('returns not_comparable for null', () => {
    expect(classifyDirectional(null, 0.20)).toBe('not_comparable')
  })
})

// ===========================================================================
// Stockout Classification
// ===========================================================================

describe('classifyStockout', () => {
  it('returns stockout when m_stock is yes and avail is yes', () => {
    expect(classifyStockout('yes', 'yes')).toBe('stockout')
  })

  it('returns no_stockout when m_stock is no', () => {
    expect(classifyStockout('no', 'yes')).toBe('no_stockout')
  })

  it('returns unknown when m_stock is unknown', () => {
    expect(classifyStockout('unknown', 'yes')).toBe('unknown')
  })

  it('returns not_applicable when avail is no', () => {
    expect(classifyStockout('yes', 'no')).toBe('not_applicable')
    expect(classifyStockout('no', 'no')).toBe('not_applicable')
  })
})

// ===========================================================================
// Tolerance Check
// ===========================================================================

describe('isWithinTolerance', () => {
  it('returns true for exact match', () => {
    expect(isWithinTolerance(100, 100, 0.20)).toBe(true)
  })

  it('returns true when within 20% (facility lower)', () => {
    expect(isWithinTolerance(100, 80, 0.20)).toBe(true)
  })

  it('returns true when within 20% (facility higher)', () => {
    expect(isWithinTolerance(100, 120, 0.20)).toBe(true)
  })

  it('returns false when outside 20% (facility lower)', () => {
    expect(isWithinTolerance(100, 79, 0.20)).toBe(false)
  })

  it('returns false when outside 20% (facility higher)', () => {
    expect(isWithinTolerance(100, 121, 0.20)).toBe(false)
  })

  it('returns true for both zero', () => {
    expect(isWithinTolerance(0, 0, 0.20)).toBe(true)
  })

  it('returns false when IMAM is 0 and facility is positive', () => {
    expect(isWithinTolerance(0, 100, 0.20)).toBe(false)
  })

  it('returns null for missing values', () => {
    expect(isWithinTolerance(null, 100, 0.20)).toBeNull()
    expect(isWithinTolerance(100, null, 0.20)).toBeNull()
  })

  it('handles 10% tolerance correctly', () => {
    expect(isWithinTolerance(100, 110, 0.10)).toBe(true)
    expect(isWithinTolerance(100, 111, 0.10)).toBe(false)
    expect(isWithinTolerance(100, 90, 0.10)).toBe(true)
    expect(isWithinTolerance(100, 89, 0.10)).toBe(false)
  })
})

// ===========================================================================
// Build Facility-Month Records
// ===========================================================================

describe('buildFacilityMonthRecords', () => {
  it('builds records from facility with monthly data', () => {
    const fac = makeFacility('F001', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8 }),
      makeMonthly({ m_label: '2025-02', m_imam: 15, m_new: 12 }),
    ])
    const records = buildFacilityMonthRecords([fac])
    expect(records).toHaveLength(2)
    expect(records[0].imamValue).toBe(10)
    expect(records[0].facilityValue).toBe(8)
    expect(records[0].comparability).toBe('comparable')
    expect(records[0].agreementPct).toBe(80)
    expect(records[0].agreementBand).toBe('high')
    expect(records[0].signedDiscrepancy).toBe(-2)
  })

  it('marks missing facility value as facility_missing', () => {
    const fac = makeFacility('F002', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: null }),
    ])
    const records = buildFacilityMonthRecords([fac])
    expect(records[0].comparability).toBe('facility_missing')
    expect(records[0].agreementBand).toBe('not_comparable')
  })

  it('marks missing IMAM as imam_missing', () => {
    const fac = makeFacility('F003', [
      makeMonthly({ m_label: '2025-01', m_imam: null, m_new: 10 }),
    ])
    const records = buildFacilityMonthRecords([fac])
    expect(records[0].comparability).toBe('imam_missing')
  })

  it('marks both-zero observations correctly', () => {
    const fac = makeFacility('F004', [
      makeMonthly({ m_label: '2025-01', m_imam: 0, m_new: 0 }),
    ])
    const records = buildFacilityMonthRecords([fac])
    expect(records[0].comparability).toBe('comparable')
    expect(records[0].agreementBand).toBe('both_zero')
  })

  it('handles stockout status correctly', () => {
    const fac = makeFacility('F005', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8, m_stock: 'yes' }),
      makeMonthly({ m_label: '2025-02', m_imam: 10, m_new: 8, m_stock: 'unknown' }),
    ])
    const records = buildFacilityMonthRecords([fac])
    expect(records[0].stockoutStatus).toBe('stockout')
    expect(records[1].stockoutStatus).toBe('unknown')
  })

  it('marks non-assessed facilities as not_assessed', () => {
    const fac = makeFacility('F006', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: null }),
    ], { a_outcome: 'partial' })
    const records = buildFacilityMonthRecords([fac])
    expect(records[0].comparability).toBe('not_assessed')
  })

  it('calculates verification ratio correctly', () => {
    const fac = makeFacility('F007', [
      makeMonthly({ m_label: '2025-01', m_imam: 100, m_new: 125 }),
    ])
    const records = buildFacilityMonthRecords([fac])
    expect(records[0].verificationRatio).toBe(1.25)
    expect(records[0].imamRelativeDiscrepancy).toBe(25)
  })

  it('supports RUTF indicator', () => {
    const fac = makeFacility('F008', [
      makeMonthly({ m_label: '2025-01', m_imam_rrec: 500, m_rrec: 450 }),
    ])
    const records = buildFacilityMonthRecords([fac], 'rutf_received')
    expect(records[0].imamValue).toBe(500)
    expect(records[0].facilityValue).toBe(450)
    expect(records[0].agreementPct).toBe(90)
    expect(records[0].agreementBand).toBe('high')
  })
})

// ===========================================================================
// Facility Summaries
// ===========================================================================

describe('buildFacilitySummaries', () => {
  it('aggregates across months for a facility', () => {
    const fac = makeFacility('F001', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8 }),
      makeMonthly({ m_label: '2025-02', m_imam: 20, m_new: 18 }),
      makeMonthly({ m_label: '2025-03', m_imam: 15, m_new: null }),
    ])
    const summaries = buildFacilitySummaries([fac])
    expect(summaries).toHaveLength(1)
    const s = summaries[0]
    expect(s.totalImam).toBe(30) // 10 + 20 (not month 3 - facility missing)
    expect(s.totalFacility).toBe(26)
    expect(s.comparableMonths).toBe(2)
    expect(s.overallSignedDiscrepancy).toBe(-4)
  })

  it('counts stockout months correctly', () => {
    const fac = makeFacility('F002', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8, m_stock: 'yes', m_sumin: 8 }),
      makeMonthly({ m_label: '2025-02', m_imam: 10, m_new: 8, m_stock: 'no', m_sumin: 8 }),
      makeMonthly({ m_label: '2025-03', m_imam: 10, m_new: 8, m_stock: 'yes', m_sumin: 5 }),
    ])
    const summaries = buildFacilitySummaries([fac])
    const s = summaries[0]
    expect(s.stockoutMonths).toBe(2)
    expect(s.evaluableStockoutMonths).toBe(3)
    expect(s.admissionsDuringStockouts).toBe(13) // 8 + 5
  })

  it('detects cancellation of opposing monthly discrepancies', () => {
    const fac = makeFacility('F003', [
      makeMonthly({ m_label: '2025-01', m_imam: 100, m_new: 80 }),  // -20
      makeMonthly({ m_label: '2025-02', m_imam: 100, m_new: 120 }), // +20
    ])
    const summaries = buildFacilitySummaries([fac])
    const s = summaries[0]
    expect(s.overallSignedDiscrepancy).toBe(0)
    expect(s.overallAbsoluteDiscrepancy).toBe(0)
    // But individual months have discrepancies
    expect(s.monthsWithinTolerance).toBe(2) // both ±20% of IMAM
  })
})

// ===========================================================================
// Monthly Aggregates
// ===========================================================================

describe('buildMonthlyAggregates', () => {
  it('aggregates by month across facilities', () => {
    const fac1 = makeFacility('F001', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8 }),
    ])
    const fac2 = makeFacility('F002', [
      makeMonthly({ m_label: '2025-01', m_imam: 20, m_new: 18 }),
    ])
    const records = buildFacilityMonthRecords([fac1, fac2])
    const aggs = buildMonthlyAggregates(records)
    const jan = aggs.find(a => a.month === '2025-01')!
    expect(jan.totalImam).toBe(30)
    expect(jan.totalFacility).toBe(26)
    expect(jan.contributingFacilities).toBe(2)
    expect(jan.matchedRecords).toBe(2)
  })

  it('provides LGA breakdown', () => {
    const fac1 = makeFacility('F001', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8 }),
    ], { a_lga: 'giwa' })
    const fac2 = makeFacility('F002', [
      makeMonthly({ m_label: '2025-01', m_imam: 20, m_new: 18 }),
    ], { a_lga: 'kubau' })
    const records = buildFacilityMonthRecords([fac1, fac2])
    const aggs = buildMonthlyAggregates(records)
    const jan = aggs.find(a => a.month === '2025-01')!
    expect(jan.lgaBreakdown).toHaveLength(2)
  })
})

// ===========================================================================
// Stockout Monthly Aggregates
// ===========================================================================

describe('buildStockoutMonthlyAggregates', () => {
  it('counts stockout status correctly per month', () => {
    const fac1 = makeFacility('F001', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8, m_stock: 'yes', m_sumin: 8 }),
    ])
    const fac2 = makeFacility('F002', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8, m_stock: 'no', m_sumin: 10 }),
    ])
    const fac3 = makeFacility('F003', [
      makeMonthly({ m_label: '2025-01', m_imam: 10, m_new: 8, m_stock: 'unknown', m_sumin: 5 }),
    ])
    const records = buildFacilityMonthRecords([fac1, fac2, fac3])
    const aggs = buildStockoutMonthlyAggregates(records)
    const jan = aggs.find(a => a.month === '2025-01')!
    expect(jan.withStockout).toBe(1)
    expect(jan.withoutStockout).toBe(1)
    expect(jan.unknownStatus).toBe(1)
    expect(jan.evaluable).toBe(2)
    expect(jan.stockoutPct).toBe(50)
    expect(jan.admissionsDuringStockout).toBe(8)
  })

  it('handles month with no evaluable facilities', () => {
    const aggs = buildStockoutMonthlyAggregates([])
    const jan = aggs.find(a => a.month === '2025-01')!
    expect(jan.evaluable).toBe(0)
    expect(jan.stockoutPct).toBeNull()
  })
})

// ===========================================================================
// Band Distribution
// ===========================================================================

describe('computeBandDistribution', () => {
  it('counts records by band', () => {
    const fac = makeFacility('F001', [
      makeMonthly({ m_label: '2025-01', m_imam: 100, m_new: 90 }),  // 90% -> high
      makeMonthly({ m_label: '2025-02', m_imam: 100, m_new: 70 }),  // 70% -> moderate
      makeMonthly({ m_label: '2025-03', m_imam: 100, m_new: 30 }),  // 30% -> major (simplified)
    ])
    const records = buildFacilityMonthRecords([fac])
    const dist = computeBandDistribution(records, 'simplified')
    const high = dist.find(d => d.band === 'high')
    const moderate = dist.find(d => d.band === 'moderate')
    const major = dist.find(d => d.band === 'major')
    expect(high?.count).toBe(1)
    expect(moderate?.count).toBe(1)
    expect(major?.count).toBe(1)
  })
})

// ===========================================================================
// Format Helpers
// ===========================================================================

describe('formatMonth', () => {
  it('formats 2025-01 as Jan 25', () => {
    expect(formatMonth('2025-01')).toBe('Jan 25')
  })
  it('formats 2026-08 as Aug 26', () => {
    expect(formatMonth('2026-08')).toBe('Aug 26')
  })
})
