export interface FieldMapping {
  canonical: string
  v7: string
  v6: string
  description: string
}

export const FACILITY_FIELDS: FieldMapping[] = [
  // Section A — Identification
  { canonical: 'a_date', v7: 'a/a_date', v6: 'a/a_date', description: 'Date of visit' },
  { canonical: 'a_team', v7: 'a/a_team', v6: 'a/a_team', description: 'Team code' },
  { canonical: 'a_dc', v7: 'a/a_dc', v6: 'a/a_dc', description: 'Data collector code' },
  { canonical: 'a_sup', v7: 'a/a_sup', v6: 'a/a_sup', description: 'Supervisor name' },
  { canonical: 'a_state', v7: 'a/a_state', v6: 'a/a_state', description: 'State' },
  { canonical: 'a_lga', v7: 'a/a_lga', v6: 'a/a_lga', description: 'LGA' },
  { canonical: 'a_repl', v7: 'a/a_repl', v6: 'a/a_repl', description: 'Is replacement' },
  { canonical: 'a_repl_of', v7: 'a/a_repl_of', v6: 'a/a_repl_of', description: 'Replaces which facility' },
  { canonical: 'a_repl_why', v7: 'a/a_repl_why', v6: 'a/a_repl_why', description: 'Replacement reason' },
  { canonical: 'a_fac', v7: 'a/a_fac', v6: 'a/a_fac', description: 'Facility code' },
  { canonical: 'pre_stratum', v7: 'a/pre_stratum', v6: 'a/pre_stratum', description: 'Sampling stratum' },
  { canonical: 'pre_weight', v7: 'a/pre_weight', v6: 'a/pre_weight', description: 'Sampling weight' },
  { canonical: 'pre_frame_no', v7: 'a/pre_frame_no', v6: 'a/pre_frame_no', description: 'Sampling frame number' },
  { canonical: 'a_lat', v7: 'a/a_lat', v6: 'a/a_lat', description: 'GPS latitude' },
  { canonical: 'a_lon', v7: 'a/a_lon', v6: 'a/a_lon', description: 'GPS longitude' },
  { canonical: 'a_outcome', v7: 'z/a_outcome', v6: 'z/a_outcome', description: 'Visit outcome' },
  { canonical: 'a_photo_taken', v7: 'a/a_photo_taken', v6: 'a/a_photo_taken', description: 'Photo taken' },

  // Section B — Treatment-site status and partners
  { canonical: 'b1', v7: 'b/b1', v6: 'b/b1', description: 'Facility operating' },
  { canonical: 'b27', v7: 'b/b_more/b27', v6: 'b/b_more/b27', description: 'Functionality rating' },
  { canonical: 'b25', v7: 'b/b_more/b25', v6: '', description: 'NGO partners supporting SAM' },
  { canonical: 'b25_list', v7: 'b/b_more/b25_list', v6: '', description: 'Partner selection list' },
  { canonical: 'b25_fund', v7: 'b/b_more/b25_fund', v6: '', description: 'Funding sufficiency' },
  { canonical: 'b25_src', v7: 'b/b_more/b25_src', v6: '', description: 'Partner info source' },

  // Section C — Staff interview (group f)
  { canonical: 'f16', v7: 'f/f16', v6: '', description: 'Staff-reported challenges' },
  { canonical: 'f17', v7: 'f/f17', v6: '', description: 'Staff-reported improvement needs' },

  // Section D — Monthly totals (group c, calculated)
  { canonical: 'c_tot_rep', v7: 'c/c_tot_rep', v6: 'c/c_tot_rep', description: 'Total reported admissions' },
  { canonical: 'c_tot_ver', v7: 'c/c_tot_ver', v6: 'c/c_tot_ver', description: 'Total verified admissions' },
  { canonical: 'c_tot_imam', v7: 'c/c_tot_imam', v6: 'c/c_tot_imam', description: 'Total IMAM admissions' },
  { canonical: 'c_tot_dhis2', v7: 'c/c_tot_dhis2', v6: 'c/c_tot_dhis2', description: 'Total DHIS2 admissions' },
  { canonical: 'c_rate', v7: 'c/c_rate', v6: 'c/c_rate', description: 'Verification ratio (reported)' },
  { canonical: 'c_months_avail', v7: 'c/c_months_avail', v6: 'c/c_months_avail', description: 'Months with register data' },
  { canonical: 'c_cure', v7: 'c/c_cure', v6: 'c/c_cure', description: 'Cure rate' },
  { canonical: 'c_stock_months', v7: 'c/c_stock_months', v6: 'c/c_stock_months', description: 'Stockout months' },
  { canonical: 'c_stock_adm', v7: 'c/c_stock_adm', v6: 'c/c_stock_adm', description: 'Admissions during stockouts' },
  { canonical: 'c_sach_adm', v7: 'c/c_sach_adm', v6: 'c/c_sach_adm', description: 'RUTF sachets per admission' },

  // Section E — Patient records (group d)
  { canonical: 'd_n3', v7: 'd/d_n3', v6: '', description: 'Eligible OTP admissions' },
  { canonical: 'd_n', v7: 'd/d_n', v6: '', description: 'Records to verify' },
  { canonical: 'd_rev', v7: 'd/d_rev', v6: 'd/d_rev', description: 'Records reviewed' },
  { canonical: 'd_valid', v7: 'd/d_valid', v6: 'd/d_valid', description: 'Valid records' },
  { canonical: 'd_sam', v7: 'd/d_sam', v6: 'd/d_sam', description: 'Valid SAM cases' },
  { canonical: 'd_pc', v7: 'd/d_pc', v6: 'd/d_pc', description: 'Protocol-compliant treatment records' },

  // Section F — RUTF stock cards (group e)
  { canonical: 'e1', v7: 'e/e1', v6: 'e/e1', description: 'Stock card availability' },
  { canonical: 'ec_n', v7: 'e/ec_n', v6: '', description: 'Number of stock cards' },
  { canonical: 'e3', v7: 'e/e3', v6: '', description: 'Opening balance first card' },
  { canonical: 'e4', v7: 'e/e4', v6: '', description: 'Total RUTF received' },
  { canonical: 'e5b', v7: 'e/e5b', v6: '', description: 'Total transfers in' },
  { canonical: 'e6', v7: 'e/e6', v6: '', description: 'Total RUTF dispensed' },
  { canonical: 'e7', v7: 'e/e7', v6: '', description: 'Total transfers out' },
  { canonical: 'e8', v7: 'e/e8', v6: '', description: 'Total losses' },
  { canonical: 'e9', v7: 'e/e9', v6: '', description: 'Total adjustments' },
  { canonical: 'e10', v7: 'e/e10', v6: '', description: 'Closing balance last card' },
  { canonical: 'e_acc', v7: 'e/e_acc', v6: 'e/e_acc', description: 'Accountable RUTF (sachets)' },
  { canonical: 'e_acc_sach', v7: 'e/e_acc_sach', v6: 'e/e_acc_sach', description: 'Accountable RUTF sachets' },
  { canonical: 'e_acc_ct', v7: 'e/e_acc_ct', v6: '', description: 'Accountable RUTF carton equivalent' },
  { canonical: 'e_courses', v7: 'e/e_courses', v6: 'e/e_courses', description: 'Implied treatment courses' },
  { canonical: 'e_unexp', v7: 'e/e_unexp', v6: 'e/e_unexp', description: 'Unexplained RUTF difference' },
  { canonical: 'e_match', v7: 'e/e_match', v6: 'e/e_match', description: 'Physical stock matches card' },
  { canonical: 'e_phys', v7: 'e/e_phys', v6: 'e/e_phys', description: 'Physical stock count (sachets)' },
  { canonical: 'e5', v7: 'e/e5', v6: '', description: 'RUTF supply sources' },
  { canonical: 'e5c', v7: 'e/e5c', v6: '', description: 'RUTF original supplier' },
  { canonical: 'e5c_src', v7: 'e/e5c_src', v6: '', description: 'Supplier source verification' },
  { canonical: 'e18', v7: 'e/e18', v6: '', description: 'Treatment during stockout' },
  { canonical: 'e19', v7: 'e/e19', v6: '', description: 'RUTF borrowed during stockout' },
  { canonical: 'e20', v7: 'e/e20', v6: '', description: 'Current stock status' },
  { canonical: 'e21_date', v7: 'e/e21_date', v6: '', description: 'Most recent RUTF receipt date' },
  { canonical: 'e22', v7: 'e/e22', v6: '', description: 'Estimated weeks of supply' },
  { canonical: 'e23', v7: 'e/e23', v6: '', description: 'Full cartons counted' },
  { canonical: 'e23b', v7: 'e/e23b', v6: '', description: 'Loose sachets counted' },
  { canonical: 'e24', v7: 'e/e24', v6: '', description: 'Current stock card balance' },
  { canonical: 'e26', v7: 'e/e26', v6: '', description: 'Physical stock discrepancy explanation' },

  // Section G — Follow-up (group fx)
  { canonical: 'f15', v7: 'fx/f15', v6: '', description: 'Staff follow-up explanation of RUTF-admissions gap' },

  // Section H — Summary
  { canonical: 'h_gap', v7: 'h/h_gap', v6: 'h/h_gap', description: 'Admissions-RUTF gap (reported)' },
  { canonical: 'h_gap_v', v7: 'h/h_gap_v', v6: 'h/h_gap_v', description: 'Admissions-RUTF gap (verified)' },
  { canonical: 'h_gap_dir', v7: 'h/h_gap_dir', v6: '', description: 'Gap direction' },
  { canonical: 'h_gap_mag', v7: 'h/h_gap_mag', v6: '', description: 'Gap magnitude' },
  { canonical: 'h_dq', v7: 'h/h_dq', v6: 'h/h_dq', description: 'Data quality rating' },
  { canonical: 'h_func_cls', v7: 'h/h_func_cls', v6: 'h/h_func_cls', description: 'Functionality classification' },
  { canonical: 'h_x2', v7: 'h/h_x2', v6: 'h/h_x2', description: 'Team explanation: admissions vs RUTF gap' },
  { canonical: 'h_x3', v7: 'h/h_x3', v6: 'h/h_x3', description: 'Team explanation: other notes' },
  { canonical: 'h_mech', v7: 'h/h_mech', v6: 'h/h_mech', description: 'Explanation mechanisms' },
  { canonical: 'h_mech_oth', v7: 'h/h_mech_oth', v6: '', description: 'Other explanation mechanism' },
  { canonical: 'h_anom', v7: 'h/h_anom', v6: 'h/h_anom', description: 'Anomaly notes' },
]

export const MONTHLY_REPEAT_FIELDS = [
  'm_idx', 'm_label', 'm_avail',
  'm_reg', 'm_reg_oth', 'm_prog',
  'm_new', 'm_readm', 'm_tin', 'm_sumin',
  'm_cured', 'm_def', 'm_died', 'm_tout', 'm_nonresp',
  'm_stock', 'm_notes',
  'm_imam', 'm_dhis2', 'm_dhis2t',
  'm_rutf_rep',
  'm_imam_tin', 'm_imam_cured', 'm_imam_def', 'm_imam_died',
  'm_imam_nonrec', 'm_imam_tout',
  'm_imam_rrec', 'm_imam_rbal',
  'm_dhis2_cmam',
  'm_rrec', 'm_rdisp',
] as const

export const STOCK_CARD_REPEAT_FIELDS = [
  'ec_no', 'ec_from', 'ec_to',
  'ec_open', 'ec_rec', 'ec_tin', 'ec_disp',
  'ec_tout', 'ec_loss', 'ec_adj',
  'ec_close', 'ec_exp',
] as const

export const PARTNER_REPEAT_FIELDS = [
  'pt_code', 'pt_name',
  'pt_support', 'pt_support_oth',
  'pt_since', 'pt_since_date', 'pt_end',
] as const

export const PATIENT_REPEAT_FIELDS = [
  'r_sn', 'r_line', 'r_role', 'r_id',
  'r_adate', 'r_age', 'r_sex', 'r_muac', 'r_whz', 'r_oed', 'r_sam',
  'r_mod', 'r_rutf', 'r_sach', 'r_wks', 'r_out', 'r_ddate',
  'r_compl', 'r_class', 'r_pc',
] as const

export const CAREGIVER_FIELDS: FieldMapping[] = [
  { canonical: 'a_date', v7: 'a/a_date', v6: 'a/a_date', description: 'Interview date' },
  { canonical: 'a_team', v7: 'a/a_team', v6: 'a/a_team', description: 'Team code' },
  { canonical: 'a_state', v7: 'a/a_state', v6: 'a/a_state', description: 'State' },
  { canonical: 'a_lga', v7: 'a/a_lga', v6: 'a/a_lga', description: 'LGA' },
  { canonical: 'a_fac', v7: 'a/a_fac', v6: 'a/a_fac', description: 'Facility code' },
  { canonical: 'c_cat', v7: 'g/c_cat', v6: 'g/c_cat', description: 'Record type (main/substitute)' },
  { canonical: 'c_no', v7: 'g/c_no', v6: 'g/c_no', description: 'Record number (1-6)' },
  { canonical: 'c_pid', v7: 'g/c_pid', v6: 'g/c_pid', description: 'Patient ID' },
  { canonical: 'c_contact', v7: 'g/c_contact', v6: 'g/c_contact', description: 'Contact outcome' },
  { canonical: 'c_consent', v7: 'g/c_consent', v6: 'g/c_consent', description: 'Consent' },
  { canonical: 'c_status', v7: 'g/c_status', v6: '', description: 'Derived interview status' },
  { canonical: 'c_attempts', v7: 'g/c_attempts', v6: '', description: 'Contact attempts' },
  { canonical: 'c_nocontact', v7: 'g/c_nocontact', v6: '', description: 'No-contact explanation' },
  { canonical: 'c_attend', v7: 'v/c_attend', v6: 'v/c_attend', description: 'Confirmed attendance' },
  { canonical: 'c_cont', v7: 'v/c_cont', v6: 'v/c_cont', description: 'RUTF continuity' },
  { canonical: 'c_cont_dur', v7: 'v/c_cont_dur', v6: '', description: 'RUTF interruption duration' },
  { canonical: 'c_bar', v7: 'v/c_bar', v6: 'v/c_bar', description: 'Main barrier' },
  { canonical: 'c_cost', v7: 'v/c_cost', v6: 'v/c_cost', description: 'Treatment cost (NGN)' },
  { canonical: 'c_untr', v7: 'v/c_untr', v6: 'v/c_untr', description: 'Untreated SAM' },
  { canonical: 'm_rel', v7: 'm/m_rel', v6: 'm/m_rel', description: 'Respondent relationship to child' },
  { canonical: 'resp_sex', v7: 'm/resp_sex', v6: '', description: 'Respondent sex' },
  { canonical: 'resp_age', v7: 'm/resp_age', v6: '', description: 'Respondent age' },
  { canonical: 'resp_edu', v7: 'm/resp_edu', v6: '', description: 'Respondent education' },
  { canonical: 'resp_mar', v7: 'm/resp_mar', v6: '', description: 'Respondent marital status' },
  { canonical: 'resp_occ', v7: 'm/resp_occ', v6: '', description: 'Respondent occupation' },
]

export const CAREGIVER_SENSITIVE_FIELDS = [
  'g/c_name', 'p/p0', 'p/p0_name', 'p/c_name_final',
  'p/p1', 'p/p2', 'p/p2_oth', 'p/p3', 'p/p3_oth',
  'p/p4', 'p/p4b', 'p/p5', 'p/p6', 'p/p7',
  'k/k_gps',
]

export const MUAC_UNIT: Record<string, 'cm' | 'mm'> = {
  v7: 'cm',
  v6: 'cm',
}

export const DEFAULT_PARAMS = {
  sachetsPerCarton: 150,
  sachetsPerCourse: 140,
  wastageAllowance: 0.05,
  matchTolerance: 0.20,
}

export const REFERENCE_MONTHS = Array.from({ length: 24 }, (_, i) => {
  const y = 2024 + Math.floor((i + 8) / 12)
  const m = ((i + 8) % 12) + 1
  return `${y}-${String(m).padStart(2, '0')}`
})

export const REFERENCE_PERIOD = { start: '2024-09', end: '2026-08' }

export const FORM_VERSIONS = {
  facility: { current: 'v7', xlsVersion: '2026113006', previous: 'v6' },
  caregiver: { current: 'v7', xlsVersion: '2026113005', previous: 'v6' },
}

export const V7_SECTIONS = {
  A: 'Facility identification',
  B: 'Treatment-site status, staffing and functionality',
  C: 'Staff interview (before record extraction)',
  D: 'Monthly admissions recalculation from source registers',
  E: 'Individual patient record verification',
  F: 'RUTF stock card and commodity verification',
  G: 'Follow-up on what the records show',
  H: 'Facility-level summary',
  I: 'Visit outcome and departure',
} as const
