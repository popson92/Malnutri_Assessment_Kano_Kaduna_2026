export type State = 'kano' | 'kaduna'
export type DataMode = 'development' | 'testing' | 'production'

export type VisitOutcome =
  | 'completed'
  | 'partial'
  | 'closed'
  | 'not_sam_site'
  | 'inaccessible'
  | 'refused'
  | 'other'

export type SamplingStratum =
  | 'sc_census'
  | 'certainty'
  | 'random_reporting'
  | 'random_non_reporting'

export type FunctionalityRating = 'fully' | 'partially' | 'non'
export type DataQualityRating = 'high' | 'medium' | 'low'
export type RecordClassification = 'valid' | 'invalid' | 'unverifiable' | 'alternative' | 'comorbidity'

export type CaregiverCategory = 'main' | 'substitute'
export type ContactOutcome = 'yes' | 'untraceable' | 'unavailable' | 'refused' | 'other'

export interface StockCardRecord {
  ec_no: number
  ec_from: string | null
  ec_to: string | null
  ec_open: number | null
  ec_rec: number | null
  ec_tin: number | null
  ec_disp: number | null
  ec_tout: number | null
  ec_loss: number | null
  ec_adj: number | null
  ec_close: number | null
  ec_exp: number | null
}

export interface PartnerRecord {
  pt_code: string
  pt_name: string
  pt_support: string[]
  pt_support_oth: string | null
  pt_since: string | null
  pt_since_date: string | null
  pt_end: string | null
}

export interface FacilityRecord {
  _id: number
  _uuid: string
  _submission_time: string
  _version: string
  _sourceAsset: SourceAssetKey
  _sourceRecordKey: string
  start: string
  end: string
  today: string

  // Section A: Facility identification
  a_date: string
  a_team: string
  a_dc: string
  a_sup: string
  a_state: State
  a_lga: string
  a_repl: 'yes' | 'no'
  a_repl_of: string | null
  a_repl_why: string | null
  a_fac: string
  pre_cat: string
  pre_fname: string
  pre_imam_name: string
  pre_dhis2_name: string
  pre_ward: string
  pre_stratum: string
  pre_weight: number | null
  pre_frame_no: string
  pre_sc: string
  a_type: string
  a_gps: string | null
  a_lat: number | null
  a_lon: number | null
  a_photo_taken: 'Yes' | 'No'
  a_lead: string
  a_arrive: string

  // Section B: Treatment-site status and partners
  b1: string
  b2: string
  b5: string
  b9: number | null
  b18: string
  b19: string
  b20: string
  b27: FunctionalityRating | null
  b25: string | null
  b25_list: string[]
  b25_fund: string | null
  b25_src: string | null
  partners: PartnerRecord[]

  // Section C: Staff interview (group f)
  f1: string | null
  f1b: string | null
  f3: number | null
  f4: string | null
  f7: string | null
  f8: string | null
  f16: string | null
  f17: string | null

  // Section D: Monthly admissions (group c, aggregated)
  c_tot_rep: number | null
  c_tot_ver: number | null
  c_tot_imam: number | null
  c_tot_dhis2: number | null
  c_rate: number | null
  c_rate_d: number | null
  c_months_avail: number | null
  c_tot_cured: number | null
  c_tot_def: number | null
  c_tot_died: number | null
  c_exits: number | null
  c_cure: number | null
  c_stock_months: number | null
  c_stock_adm: number | null
  c_sach_adm: number | null
  c_rrec_m: number | null
  c_rdisp_m: number | null

  // Section E: Patient records (group d, aggregated)
  d_n3: number | null
  d_n: number | null
  d_rev: number | null
  d_valid: number | null
  d_invalid: number | null
  d_unver: number | null
  d_alt: number | null
  d_comorb: number | null
  d_sam: number | null
  d_pc: number | null

  // Section F: RUTF stock cards (group e)
  e1: string
  ec_n: number | null
  e3: number | null
  e4: number | null
  e5: string[]
  e5_oth: string | null
  e5b: number | null
  e5c: string[]
  e5c_oth: string | null
  e5c_src: string | null
  e6: number | null
  e7: number | null
  e8: number | null
  e9: number | null
  e10: number | null
  e_acc: number | null
  e_acc_sach: number | null
  e_acc_ct: number | null
  e_courses: number | null
  e_unexp: number | null
  e18: string[]
  e19: string | null
  e20: string | null
  e21_date: string | null
  e22: number | null
  e23: number | null
  e23b: number | null
  e24: number | null
  e_phys: number | null
  e_match: 'yes' | 'no' | null
  e26: string | null
  stockCards: StockCardRecord[]

  // Section G: Follow-up (group fx)
  f15: string | null

  // Section H: Summary
  h_gap: number | null
  h_gap_v: number | null
  h_gap_dir: string | null
  h_gap_mag: number | null
  h_x2: string | null
  h_x3: string | null
  h_mech: string[]
  h_mech_oth: string | null
  h_dq: DataQualityRating | null
  h_func_cls: FunctionalityRating | null
  h_anom: string | null

  // Visit outcome
  a_outcome: VisitOutcome
  z_gps: string | null

  // Parameters
  p_spc: number | null
  p_course: number | null
  p_wastage: number | null
  p_tol: number | null

  // Repeat data
  monthlyData: MonthlyRecord[]
  patientRecords: PatientRecord[]
}

export interface MonthlyRecord {
  m_idx: number
  m_label: string
  m_avail: 'yes' | 'no' | 'partial'
  m_reg: string | null
  m_reg_oth: string | null
  m_prog: number | null
  m_new: number | null
  m_readm: number | null
  m_tin: number | null
  m_sumin: number | null
  m_cured: number | null
  m_def: number | null
  m_died: number | null
  m_tout: number | null
  m_nonresp: number | null
  m_disc: number | null
  m_stock: 'yes' | 'no' | 'unknown'
  m_notes: string | null
  m_imam: number | null
  m_dhis2: number | null
  m_dhis2t: number | null
  m_rutf_rep: number | null
  m_imam_tin: number | null
  m_imam_cured: number | null
  m_imam_def: number | null
  m_imam_died: number | null
  m_imam_nonrec: number | null
  m_imam_tout: number | null
  m_imam_rrec: number | null
  m_imam_rbal: number | null
  m_dhis2_cmam: number | null
  m_rrec: number | null
  m_rdisp: number | null
}

export interface PatientRecord {
  r_sn: number
  r_line: number | null
  r_role: 'Main' | 'Substitute' | null
  r_id: string
  r_adate: string | null
  r_age: number | null
  r_sex: 'm' | 'f' | null
  r_muac: number | null
  r_whz: number | null
  r_oed: string | null
  r_sam: string
  r_mod: string
  r_rutf: string
  r_sach: number | null
  r_wks: number | null
  r_out: string
  r_ddate: string | null
  r_compl: string
  r_class: RecordClassification
  r_pc: number | null
}

export interface CaregiverRecord {
  _id: number
  _uuid: string
  _submission_time: string
  _version: string
  _sourceAsset: SourceAssetKey
  _sourceRecordKey: string
  start: string
  end: string

  a_date: string
  a_team: string
  a_state: State
  a_lga: string
  a_repl: 'yes' | 'no'
  a_fac: string
  pre_fname: string

  // Section B: Selection and consent
  c_cat: CaregiverCategory
  c_no: number | null
  c_pid: string
  c_contact: ContactOutcome
  c_meth: string | null
  c_consent: 'yes' | 'no' | null
  c_status: string | null
  c_attempts: number | null
  c_nocontact: string | null

  // Section C: Respondent demographics
  m_rel: string | null
  resp_sex: 'm' | 'f' | null
  resp_age: number | null
  resp_edu: string | null
  resp_mar: string | null
  resp_occ: string | null
  m_u5: number | null

  // Section E: Child and treatment
  ch_age: number | null
  ch_sex: 'm' | 'f' | null
  ch_adm_date: string | null
  ch_admtype: string | null
  ch_ref: string | null
  ch_where: string | null
  ch_disch: string | null

  // Section F: Service verification
  c_attend: 'yes' | 'no' | null
  c_cont: 'yes' | 'interrupted' | 'no' | null
  c_cont_dur: string | null
  c_ref_completed: 'yes' | 'no' | 'dk' | null
  c_bar: string | null
  c_cost: number | null
  c_untr: 'yes' | 'no' | null
  c_muac: number | null
}

export interface SamplingTarget {
  facilityCode: string
  state: State
  lga: string
  facilityName: string
  stratum: SamplingStratum
  weight: number | null
  frameNo: string
  isSC: boolean
}

export interface LgaSummary {
  state: State
  lga: string
  lgaLabel: string
  sampled: number
  visited: number
  completed: number
  pending: number
  replacements: number
  caregiverTarget: number
  caregiverCompleted: number
  qualityFlags: number
}

export interface DataQualityIssue {
  id: string
  type: string
  severity: 'critical' | 'warning' | 'info'
  state: State
  lga: string
  facility: string
  team: string
  date: string
  description: string
  recommendation: string
  status: 'new' | 'under_review' | 'resolved' | 'dismissed'
}

export type SourceAssetKey =
  | 'kaduna_facility' | 'kaduna_caregiver'
  | 'kano_facility' | 'kano_caregiver'

export type SourceConnectionStatus =
  | 'connected'
  | 'no_submissions'
  | 'auth_failure'
  | 'retrieval_failure'
  | 'not_configured'
  | 'pending'

export interface SourceStatus {
  assetKey: SourceAssetKey
  state: State
  type: 'facility' | 'caregiver'
  status: SourceConnectionStatus
  submissions: number
  lastSync: string | null
  error: string | null
}

export interface SyncStatus {
  lastSync: string | null
  facilityCount: number
  caregiverCount: number
  connected: boolean
  error: string | null
  dataMode: DataMode
  sources: SourceStatus[]
}
