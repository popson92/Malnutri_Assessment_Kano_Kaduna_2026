export interface FieldMapping {
  canonical: string
  v6: string
  v5: string
  description: string
}

export const FACILITY_FIELDS: FieldMapping[] = [
  // Section A — Identification
  { canonical: 'a_date', v6: 'a/a_date', v5: 'a/a_date', description: 'Date of visit' },
  { canonical: 'a_team', v6: 'a/a_team', v5: 'a/a_team', description: 'Team code' },
  { canonical: 'a_dc', v6: 'a/a_dc', v5: '', description: 'Data collector code (v6)' },
  { canonical: 'a_sup', v6: 'a/a_sup', v5: 'a/a_sup', description: 'Supervisor name' },
  { canonical: 'a_state', v6: 'a/a_state', v5: 'a/a_state', description: 'State' },
  { canonical: 'a_lga', v6: 'a/a_lga', v5: 'a/a_lga', description: 'LGA' },
  { canonical: 'a_repl', v6: 'a/a_repl', v5: 'a/a_repl', description: 'Is replacement' },
  { canonical: 'a_repl_of', v6: 'a/a_repl_of', v5: 'a/a_repl_of', description: 'Replaces which facility' },
  { canonical: 'a_repl_why', v6: 'a/a_repl_why', v5: 'a/a_repl_why', description: 'Replacement reason' },
  { canonical: 'a_fac', v6: 'a/a_fac', v5: 'a/a_fac', description: 'Facility code' },
  { canonical: 'pre_stratum', v6: 'a/pre_stratum', v5: 'a/pre_stratum', description: 'Sampling stratum' },
  { canonical: 'pre_weight', v6: 'a/pre_weight', v5: 'a/pre_weight', description: 'Sampling weight' },
  { canonical: 'pre_frame_no', v6: 'a/pre_frame_no', v5: 'a/pre_frame_no', description: 'Sampling frame number' },
  { canonical: 'a_lat', v6: 'a/a_lat', v5: 'a/a_lat', description: 'GPS latitude' },
  { canonical: 'a_lon', v6: 'a/a_lon', v5: 'a/a_lon', description: 'GPS longitude' },
  { canonical: 'a_outcome', v6: 'z/a_outcome', v5: 'z/a_outcome', description: 'Visit outcome' },
  { canonical: 'a_photo_taken', v6: 'a/a_photo_taken', v5: 'a/a_photo_taken', description: 'Photo taken' },

  // Section B — Treatment-site status
  { canonical: 'b1', v6: 'b/b1', v5: 'b/b1', description: 'Facility operating' },
  { canonical: 'b27', v6: 'b/b_more/b27', v5: 'b/b_more/b27', description: 'Functionality rating' },

  // Section C — Monthly totals (calculated)
  { canonical: 'c_tot_rep', v6: 'c/c_tot_rep', v5: 'c/c_tot_rep', description: 'Total reported admissions' },
  { canonical: 'c_tot_ver', v6: 'c/c_tot_ver', v5: 'c/c_tot_ver', description: 'Total verified admissions' },
  { canonical: 'c_tot_imam', v6: 'c/c_tot_imam', v5: 'c/c_tot_imam', description: 'Total IMAM admissions' },
  { canonical: 'c_tot_dhis2', v6: 'c/c_tot_dhis2', v5: 'c/c_tot_dhis2', description: 'Total DHIS2 admissions' },
  { canonical: 'c_rate', v6: 'c/c_rate', v5: 'c/c_rate', description: 'Verification ratio (reported)' },
  { canonical: 'c_months_avail', v6: 'c/c_months_avail', v5: 'c/c_months_avail', description: 'Months with register data' },
  { canonical: 'c_cure', v6: 'c/c_cure', v5: 'c/c_cure', description: 'Cure rate' },
  { canonical: 'c_stock_months', v6: 'c/c_stock_months', v5: 'c/c_stock_months', description: 'Stockout months' },
  { canonical: 'c_stock_adm', v6: 'c/c_stock_adm', v5: 'c/c_stock_adm', description: 'Admissions during stockouts' },
  { canonical: 'c_sach_adm', v6: 'c/c_sach_adm', v5: '', description: 'RUTF sachets per admission' },

  // Section D — Patient records
  { canonical: 'd_rev', v6: 'd/d_rev', v5: 'd/d_rev', description: 'Records reviewed' },
  { canonical: 'd_valid', v6: 'd/d_valid', v5: 'd/d_valid', description: 'Valid records' },
  { canonical: 'd_sam', v6: 'd/d_sam', v5: '', description: 'Valid SAM cases' },
  { canonical: 'd_pc', v6: 'd/d_pc', v5: '', description: 'Protocol-compliant treatment records' },

  // Section E — RUTF
  { canonical: 'e_acc', v6: 'e/e_acc', v5: 'e/e_acc', description: 'Accountable RUTF (sachets)' },
  { canonical: 'e_acc_sach', v6: 'e/e_acc_sach', v5: '', description: 'Accountable RUTF sachets (explicit)' },
  { canonical: 'e_courses', v6: 'e/e_courses', v5: 'e/e_courses', description: 'Implied treatment courses' },
  { canonical: 'e_unexp', v6: 'e/e_unexp', v5: 'e/e_unexp', description: 'Unexplained RUTF difference' },
  { canonical: 'e_match', v6: 'e/e_match', v5: 'e/e_match', description: 'Physical stock matches card' },

  // Section H — Summary
  { canonical: 'h_gap', v6: 'h/h_gap', v5: 'h/h_gap', description: 'Admissions-RUTF gap (reported)' },
  { canonical: 'h_gap_v', v6: 'h/h_gap_v', v5: 'h/h_gap_v', description: 'Admissions-RUTF gap (verified)' },
  { canonical: 'h_dq', v6: 'h/h_dq', v5: 'h/h_dq', description: 'Data quality rating' },
  { canonical: 'h_func_cls', v6: 'h/h_func_cls', v5: 'h/h_func_cls', description: 'Functionality classification' },
  { canonical: 'h_x2', v6: 'h/h_x2', v5: '', description: 'Assessment team explanation 1' },
  { canonical: 'h_x3', v6: 'h/h_x3', v5: '', description: 'Assessment team explanation 2' },
  { canonical: 'h_mech', v6: 'h/h_mech', v5: 'h/h_mech', description: 'Explanation mechanisms' },
  { canonical: 'h_anom', v6: 'h/h_anom', v5: 'h/h_anom', description: 'Anomaly notes' },
]

export const MONTHLY_REPEAT_FIELDS = [
  'm_idx', 'm_label', 'm_avail',
  'm_reg', 'm_reg_oth', 'm_prog',
  'm_new', 'm_readm', 'm_tin', 'm_sumin',
  'm_cured', 'm_def', 'm_died', 'm_tout', 'm_nonresp',
  'm_stock', 'm_card',
  'm_rrec', 'm_rdisp', 'm_notes',
  'm_imam', 'm_dhis2', 'm_dhis2t',
  'm_rutf_rep',
  'm_imam_tin', 'm_imam_cured', 'm_imam_def', 'm_imam_died',
  'm_imam_nonrec', 'm_imam_tout',
  'm_imam_rrec', 'm_imam_rbal',
  'm_dhis2_cmam',
] as const

export const CAREGIVER_FIELDS: FieldMapping[] = [
  { canonical: 'a_date', v6: 'a/a_date', v5: 'a/a_date', description: 'Interview date' },
  { canonical: 'a_team', v6: 'a/a_team', v5: 'a/a_team', description: 'Team code' },
  { canonical: 'a_dc', v6: 'a/a_dc', v5: '', description: 'Data collector code (v6)' },
  { canonical: 'a_state', v6: 'a/a_state', v5: 'a/a_state', description: 'State' },
  { canonical: 'a_lga', v6: 'a/a_lga', v5: 'a/a_lga', description: 'LGA' },
  { canonical: 'a_fac', v6: 'a/a_fac', v5: 'a/a_fac', description: 'Facility code' },
  { canonical: 'c_cat', v6: 'g/c_cat', v5: 'g/c_cat', description: 'Caregiver category' },
  { canonical: 'c_no', v6: 'g/c_no', v5: 'g/c_no', description: 'Caregiver number' },
  { canonical: 'c_pid', v6: 'g/c_pid', v5: 'g/c_pid', description: 'Patient ID' },
  { canonical: 'c_contact', v6: 'g/c_contact', v5: 'g/c_contact', description: 'Contact outcome' },
  { canonical: 'c_consent', v6: 'g/c_consent', v5: 'g/c_consent', description: 'Consent' },
  { canonical: 'c_attend', v6: 'v/c_attend', v5: 'v/c_attend', description: 'Confirmed attendance' },
  { canonical: 'c_cont', v6: 'v/c_cont', v5: 'v/c_cont', description: 'RUTF continuity' },
  { canonical: 'c_ref', v6: 'v/c_ref', v5: '', description: 'Referral completion' },
  { canonical: 'c_bar', v6: 'v/c_bar', v5: 'v/c_bar', description: 'Main barrier' },
  { canonical: 'c_cost', v6: 'v/c_cost', v5: 'v/c_cost', description: 'Treatment cost (NGN)' },
  { canonical: 'c_untr', v6: 'v/c_untr', v5: '', description: 'Untreated SAM' },
]

export const MUAC_UNIT: Record<string, 'cm' | 'mm'> = {
  v6: 'cm',
  v5: 'cm',
}

export const DEFAULT_PARAMS = {
  sachetsPerCarton: 150,
  sachetsPerCourse: 140,
  wastageAllowance: 0.05,
}

export const REFERENCE_MONTHS = Array.from({ length: 24 }, (_, i) => {
  const y = 2024 + Math.floor((i + 8) / 12)
  const m = ((i + 8) % 12) + 1
  return `${y}-${String(m).padStart(2, '0')}`
})

export const FORM_VERSIONS = {
  facility: { current: 'v6', previous: 'v5' },
  caregiver: { current: 'v6', previous: 'v5' },
}
