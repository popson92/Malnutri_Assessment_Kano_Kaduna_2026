import type {
  FacilityRecord, CaregiverRecord, MonthlyRecord,
  PatientRecord, StockCardRecord, PartnerRecord,
  SourceAssetKey, SourceStatus, State,
} from '@/types'
import { CAREGIVER_SENSITIVE_FIELDS } from '@/config/fieldMappings'

const PROXY_URL = '/.netlify/functions/kobo-proxy'

interface KoboResponse {
  count: number
  next: string | null
  results: Record<string, unknown>[]
}

export interface MultiSourceResult<T> {
  records: T[]
  sources: SourceStatus[]
}

function num(v: unknown): number | null {
  if (v == null || v === '' || v === 'NaN') return null
  const n = Number(v)
  return isNaN(n) ? null : n
}

function str(v: unknown): string {
  return v == null ? '' : String(v)
}

function strArr(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String)
  const s = str(v)
  return s ? s.split(' ').filter(Boolean) : []
}

// ---------------------------------------------------------------------------
// Field mappers (shared across both states' V7 questionnaires)
// ---------------------------------------------------------------------------

function mapMonthly(raw: Record<string, unknown>): MonthlyRecord {
  const g = (key: string) => raw[`c/c_month/${key}`]
  return {
    m_idx: num(g('m_idx')) ?? 0,
    m_label: str(g('m_label')),
    m_avail: (str(g('m_avail')) || 'no') as 'yes' | 'no' | 'partial',
    m_reg: str(g('m_reg')) || null,
    m_reg_oth: str(g('m_reg_oth')) || null,
    m_prog: num(g('m_prog')),
    m_new: num(g('m_new')),
    m_readm: num(g('m_readm')),
    m_tin: num(g('m_tin')),
    m_sumin: num(g('m_sumin')),
    m_cured: num(g('m_cured')),
    m_def: num(g('m_def')),
    m_died: num(g('m_died')),
    m_tout: num(g('m_tout')),
    m_nonresp: num(g('m_nonresp')),
    m_disc: num(g('m_disc')),
    m_stock: (str(g('m_stock')) || 'unknown') as 'yes' | 'no' | 'unknown',
    m_notes: str(g('m_notes')) || null,
    m_imam: num(g('m_imam')),
    m_dhis2: num(g('m_dhis2')) ?? num(g('m_dhis2_n')),
    m_dhis2t: num(g('m_dhis2t')),
    m_rutf_rep: num(g('m_rutf_rep')),
    m_imam_tin: num(g('m_imam_tin')),
    m_imam_cured: num(g('m_imam_cured')),
    m_imam_def: num(g('m_imam_def')),
    m_imam_died: num(g('m_imam_died')),
    m_imam_nonrec: num(g('m_imam_nonrec')),
    m_imam_tout: num(g('m_imam_tout')),
    m_imam_rrec: num(g('m_imam_rrec')),
    m_imam_rbal: num(g('m_imam_rbal')),
    m_dhis2_cmam: num(g('m_dhis2_cmam')),
    m_rrec: num(g('m_rrec')),
    m_rdisp: num(g('m_rdisp')),
  }
}

function mapPatient(raw: Record<string, unknown>): PatientRecord {
  const g = (key: string) => raw[`d/d_rec/${key}`]
  return {
    r_sn: num(g('r_sn')) ?? 0,
    r_line: num(g('r_line')),
    r_role: (str(g('r_role')) || null) as 'Main' | 'Substitute' | null,
    r_id: str(g('r_id')),
    r_adate: str(g('r_adate')) || null,
    r_age: num(g('r_age')),
    r_sex: (str(g('r_sex')) || null) as 'm' | 'f' | null,
    r_muac: num(g('r_muac')),
    r_whz: num(g('r_whz')),
    r_oed: str(g('r_oed')) || null,
    r_sam: str(g('r_sam')),
    r_mod: str(g('r_mod')),
    r_rutf: str(g('r_rutf')),
    r_sach: num(g('r_sach')),
    r_wks: num(g('r_wks')),
    r_out: str(g('r_out')),
    r_ddate: str(g('r_ddate')) || null,
    r_compl: str(g('r_compl')),
    r_class: (str(g('r_class')) || 'unverifiable') as PatientRecord['r_class'],
    r_pc: num(g('r_pc')),
  }
}

function mapStockCard(raw: Record<string, unknown>): StockCardRecord {
  const g = (key: string) => raw[`e/e_card/${key}`]
  return {
    ec_no: num(g('ec_no')) ?? 0,
    ec_from: str(g('ec_from')) || null,
    ec_to: str(g('ec_to')) || null,
    ec_open: num(g('ec_open')),
    ec_rec: num(g('ec_rec')),
    ec_tin: num(g('ec_tin')),
    ec_disp: num(g('ec_disp')),
    ec_tout: num(g('ec_tout')),
    ec_loss: num(g('ec_loss')),
    ec_adj: num(g('ec_adj')),
    ec_close: num(g('ec_close')),
    ec_exp: num(g('ec_exp')),
  }
}

function mapPartner(raw: Record<string, unknown>): PartnerRecord {
  const g = (key: string) => raw[`b/b_more/b_ptn/${key}`]
  const support = g('pt_support')
  return {
    pt_code: str(g('pt_code')),
    pt_name: str(g('pt_name')),
    pt_support: Array.isArray(support) ? support.map(String) : str(support).split(' ').filter(Boolean),
    pt_support_oth: str(g('pt_support_oth')) || null,
    pt_since: str(g('pt_since')) || null,
    pt_since_date: str(g('pt_since_date')) || null,
    pt_end: str(g('pt_end')) || null,
  }
}

function mapFacility(
  raw: Record<string, unknown>,
  sourceAsset: SourceAssetKey,
  expectedState: State,
): FacilityRecord {
  const monthlyArr = (raw['c/c_month'] ?? []) as Record<string, unknown>[]
  const monthlyData = monthlyArr.map(mapMonthly)

  const patientArr = (raw['d/d_rec'] ?? []) as Record<string, unknown>[]
  const patientRecords = patientArr.map(mapPatient)

  const stockCardArr = (raw['e/e_card'] ?? []) as Record<string, unknown>[]
  const stockCards = stockCardArr.map(mapStockCard)

  const partnerArr = (raw['b/b_more/b_ptn'] ?? []) as Record<string, unknown>[]
  const partners = partnerArr.map(mapPartner)

  const submittedState = str(raw['a/a_state']).toLowerCase() as State
  // Use submitted state if present, fall back to expected state from config
  const state = submittedState || expectedState
  const hmech = raw['h/h_mech']
  const mechArr = Array.isArray(hmech) ? hmech as string[] : str(hmech).split(' ').filter(Boolean)

  const id = Number(raw._id) || 0
  const uuid = str(raw._uuid)

  return {
    _id: id,
    _uuid: uuid,
    _submission_time: str(raw._submission_time),
    _version: str(raw.__version__ ?? raw._version),
    _sourceAsset: sourceAsset,
    _sourceRecordKey: `${sourceAsset}:${id}`,
    start: str(raw.start),
    end: str(raw.end),
    today: str(raw.today),
    a_date: str(raw['a/a_date']),
    a_team: str(raw['a/a_team']),
    a_dc: str(raw['a/a_dc']) || str(raw['a/a_lead_txt']) || str(raw['a/a_lead']),
    a_sup: str(raw['a/a_sup']),
    a_state: state,
    a_lga: str(raw['a/a_lga']),
    a_repl: str(raw['a/a_repl']) as 'yes' | 'no',
    a_repl_of: str(raw['a/a_repl_of']) || null,
    a_repl_why: str(raw['a/a_repl_why']) || null,
    a_fac: str(raw['a/a_fac']),
    pre_cat: str(raw['a/pre_cat']),
    pre_fname: str(raw['a/pre_fname']),
    pre_imam_name: str(raw['a/pre_imam_name']),
    pre_dhis2_name: str(raw['a/pre_dhis2_name']),
    pre_ward: str(raw['a/a_ward']),
    pre_stratum: str(raw['a/pre_stratum']),
    pre_weight: num(raw['a/pre_weight']),
    pre_frame_no: str(raw['a/pre_frame_no']),
    pre_sc: str(raw['a/pre_otp']),
    a_type: str(raw['a/a_type']),
    a_gps: str(raw['a/a_gps']) || null,
    a_lat: num(raw['a/a_lat']),
    a_lon: num(raw['a/a_lon']),
    a_photo_taken: str(raw['a/a_photo_taken']) as 'Yes' | 'No',
    a_lead: str(raw['a/a_lead']),
    a_arrive: str(raw['a/a_arrive']),

    b1: str(raw['b/b1']),
    b2: str(raw['b/b_more/b2']),
    b5: str(raw['b/b_more/b5']),
    b9: num(raw['b/b_more/b9']),
    b18: str(raw['b/b_more/b18']),
    b19: str(raw['b/b_more/b19']),
    b20: str(raw['b/b_more/b20']),
    b27: (str(raw['b/b_more/b27']) || null) as FacilityRecord['b27'],
    b25: str(raw['b/b_more/b25']) || null,
    b25_list: strArr(raw['b/b_more/b25_list']),
    b25_fund: str(raw['b/b_more/b25_fund']) || null,
    b25_src: str(raw['b/b_more/b25_src']) || null,
    partners,

    f1: str(raw['f/f1']) || null,
    f1b: str(raw['f/f1b']) || null,
    f3: num(raw['f/f3']),
    f4: str(raw['f/f4']) || null,
    f7: str(raw['f/f7']) || null,
    f8: str(raw['f/f8']) || null,
    f16: str(raw['f/f16']) || null,
    f17: str(raw['f/f17']) || null,

    c_tot_rep: num(raw['c/c_tot_rep']),
    c_tot_ver: num(raw['c/c_tot_ver']),
    c_tot_imam: num(raw['c/c_tot_imam']),
    c_tot_dhis2: num(raw['c/c_tot_dhis2']),
    c_rate: num(raw['c/c_rate']),
    c_rate_d: num(raw['c/c_rate_d']),
    c_months_avail: num(raw['c/c_months_avail']),
    c_tot_cured: num(raw['c/c_tot_cured']),
    c_tot_def: num(raw['c/c_tot_def']),
    c_tot_died: num(raw['c/c_tot_died']),
    c_exits: num(raw['c/c_exits']),
    c_cure: num(raw['c/c_cure']),
    c_stock_months: num(raw['c/c_stock_months']),
    c_stock_adm: num(raw['c/c_stock_adm']),
    c_sach_adm: num(raw['c/c_sach_adm']),
    c_rrec_m: num(raw['c/c_rrec_m']),
    c_rdisp_m: num(raw['c/c_rdisp_m']),

    d_n3: num(raw['d/d_n3']),
    d_n: num(raw['d/d_n']),
    d_rev: num(raw['d/d_rev']),
    d_valid: num(raw['d/d_valid']),
    d_invalid: num(raw['d/d_invalid']),
    d_unver: num(raw['d/d_unver']),
    d_alt: num(raw['d/d_alt']),
    d_comorb: num(raw['d/d_comorb']),
    d_sam: num(raw['d/d_sam']),
    d_pc: num(raw['d/d_pc']),

    e1: str(raw['e/e1']),
    ec_n: num(raw['e/ec_n']),
    e3: num(raw['e/e3']),
    e4: num(raw['e/e4']),
    e5: strArr(raw['e/e5']),
    e5_oth: str(raw['e/e5_oth']) || null,
    e5b: num(raw['e/e5b']),
    e5c: strArr(raw['e/e5c']),
    e5c_oth: str(raw['e/e5c_oth']) || null,
    e5c_src: str(raw['e/e5c_src']) || null,
    e6: num(raw['e/e6']),
    e7: num(raw['e/e7']),
    e8: num(raw['e/e8']),
    e9: num(raw['e/e9']),
    e10: num(raw['e/e10']),
    e_acc: num(raw['e/e_acc']),
    e_acc_sach: num(raw['e/e_acc_sach']),
    e_acc_ct: num(raw['e/e_acc_ct']),
    e_courses: num(raw['e/e_courses']),
    e_unexp: num(raw['e/e_unexp']),
    e18: strArr(raw['e/e18']),
    e19: str(raw['e/e19']) || null,
    e20: str(raw['e/e20']) || null,
    e21_date: str(raw['e/e21_date']) || null,
    e22: num(raw['e/e22']),
    e23: num(raw['e/e23']),
    e23b: num(raw['e/e23b']),
    e24: num(raw['e/e24']),
    e_phys: num(raw['e/e_phys']),
    e_match: (str(raw['e/e_match']) || null) as 'yes' | 'no' | null,
    e26: str(raw['e/e26']) || null,
    stockCards,

    f15: str(raw['fx/f15']) || null,

    h_gap: num(raw['h/h_gap']),
    h_gap_v: num(raw['h/h_gap_v']),
    h_gap_dir: str(raw['h/h_gap_dir']) || null,
    h_gap_mag: num(raw['h/h_gap_mag']),
    h_x2: str(raw['h/h_x2']) || null,
    h_x3: str(raw['h/h_x3']) || null,
    h_mech: mechArr,
    h_mech_oth: str(raw['h/h_mech_oth']) || null,
    h_dq: (str(raw['h/h_dq']) || null) as FacilityRecord['h_dq'],
    h_func_cls: (str(raw['h/h_func_cls']) || null) as FacilityRecord['h_func_cls'],
    h_anom: str(raw['h/h_anom']) || null,

    a_outcome: str(raw['z/a_outcome']) as FacilityRecord['a_outcome'],
    z_gps: str(raw['z/z_gps']) || null,

    p_spc: num(raw['p_spc']) ?? 150,
    p_course: num(raw['p_course']) ?? 140,
    p_wastage: num(raw['p_wastage']) ?? 0.05,
    p_tol: num(raw['p_tol']) ?? 0.20,

    monthlyData,
    patientRecords,
  }
}

function stripSensitiveFields(record: Record<string, unknown>): Record<string, unknown> {
  const cleaned = { ...record }
  for (const field of CAREGIVER_SENSITIVE_FIELDS) {
    delete cleaned[field]
  }
  return cleaned
}

function mapCaregiver(
  raw: Record<string, unknown>,
  sourceAsset: SourceAssetKey,
  expectedState: State,
): CaregiverRecord {
  const safe = stripSensitiveFields(raw)
  const submittedState = str(safe['a/a_state']).toLowerCase() as State
  const state = submittedState || expectedState

  const id = Number(safe._id) || 0

  return {
    _id: id,
    _uuid: str(safe._uuid),
    _submission_time: str(safe._submission_time),
    _version: str(safe.__version__ ?? safe._version),
    _sourceAsset: sourceAsset,
    _sourceRecordKey: `${sourceAsset}:${id}`,
    start: str(safe.start),
    end: str(safe.end),
    a_date: str(safe['a/a_date']),
    a_team: str(safe['a/a_team']),
    a_state: state,
    a_lga: str(safe['a/a_lga']),
    a_repl: str(safe['a/a_repl']) as 'yes' | 'no',
    a_fac: str(safe['a/a_fac']),
    pre_fname: str(safe['a/pre_fname']),
    c_cat: (str(safe['g/c_cat']) || 'main') as CaregiverRecord['c_cat'],
    c_no: num(safe['g/c_no']),
    c_pid: str(safe['g/c_pid']),
    c_contact: (str(safe['g/c_contact']) || 'other') as CaregiverRecord['c_contact'],
    c_meth: str(safe['g/c_meth']) || null,
    c_consent: (str(safe['g/c_consent']) || null) as 'yes' | 'no' | null,
    c_status: str(safe['g/c_status']) || null,
    c_attempts: num(safe['g/c_attempts']),
    c_nocontact: str(safe['g/c_nocontact']) || null,
    m_rel: str(safe['m/m_rel']) || null,
    resp_sex: (str(safe['m/resp_sex']) || null) as 'm' | 'f' | null,
    resp_age: num(safe['m/resp_age']),
    resp_edu: str(safe['m/resp_edu']) || null,
    resp_mar: str(safe['m/resp_mar']) || null,
    resp_occ: str(safe['m/resp_occ']) || null,
    m_u5: num(safe['m/m_u5']),
    ch_age: num(safe['ch/ch_age']),
    ch_sex: (str(safe['ch/ch_sex']) || null) as 'm' | 'f' | null,
    ch_adm_date: str(safe['ch/ch_adm_date']) || null,
    ch_admtype: str(safe['ch/ch_admtype']) || null,
    ch_ref: str(safe['ch/ch_ref']) || null,
    ch_where: str(safe['ch/ch_where']) || null,
    ch_disch: str(safe['ch/ch_disch']) || null,
    c_attend: (str(safe['v/c_attend']) || null) as 'yes' | 'no' | null,
    c_cont: (str(safe['v/c_cont']) || null) as CaregiverRecord['c_cont'],
    c_cont_dur: str(safe['v/c_cont_dur']) || null,
    c_ref_completed: (str(safe['v/c_ref']) || null) as 'yes' | 'no' | 'dk' | null,
    c_bar: str(safe['v/c_bar']) || null,
    c_cost: num(safe['v/c_cost']),
    c_untr: (str(safe['v/c_untr']) || null) as 'yes' | 'no' | null,
    c_muac: num(safe['v/c_muac']),
  }
}

// ---------------------------------------------------------------------------
// Paginated fetch for a single asset
// ---------------------------------------------------------------------------

const PAGE_SIZE: Record<string, number> = {
  facility: 30,
  caregiver: 200,
}

async function fetchAssetPages(assetKey: SourceAssetKey): Promise<{ raw: Record<string, unknown>[]; count: number }> {
  const type = assetKey.includes('facility') ? 'facility' : 'caregiver'
  const limit = PAGE_SIZE[type] ?? 100
  const all: Record<string, unknown>[] = []
  let start = 0
  let totalCount = 0

  while (true) {
    const res = await fetch(`${PROXY_URL}?asset=${assetKey}&limit=${limit}&start=${start}`)
    if (!res.ok) {
      let detail = `${res.status}`
      try {
        const body = await res.json()
        if (body?.error) detail = body.error
      } catch { /* ignore parse errors */ }
      throw new Error(detail)
    }
    const data: KoboResponse = await res.json()
    totalCount = data.count
    all.push(...data.results)
    if (!data.next || data.results.length < limit) break
    start += limit
  }

  return { raw: all, count: totalCount }
}

// ---------------------------------------------------------------------------
// Source-level fetch with status tracking
// ---------------------------------------------------------------------------

interface SourceFetchResult<T> {
  records: T[]
  source: SourceStatus
}

const SOURCE_CONFIG: { key: SourceAssetKey; state: State; type: 'facility' | 'caregiver' }[] = [
  { key: 'kaduna_facility', state: 'kaduna', type: 'facility' },
  { key: 'kaduna_caregiver', state: 'kaduna', type: 'caregiver' },
  { key: 'kano_facility', state: 'kano', type: 'facility' },
  { key: 'kano_caregiver', state: 'kano', type: 'caregiver' },
]

function makeSourceStatus(key: SourceAssetKey): SourceStatus {
  const cfg = SOURCE_CONFIG.find(c => c.key === key)!
  return {
    assetKey: key,
    state: cfg.state,
    type: cfg.type,
    status: 'pending',
    submissions: 0,
    lastSync: null,
    error: null,
  }
}

async function fetchSourceFacilities(
  assetKey: SourceAssetKey,
  expectedState: State,
): Promise<SourceFetchResult<FacilityRecord>> {
  const status = makeSourceStatus(assetKey)
  try {
    const { raw, count } = await fetchAssetPages(assetKey)
    const records = raw.map(r => mapFacility(r, assetKey, expectedState))
    status.status = records.length > 0 ? 'connected' : 'no_submissions'
    status.submissions = count
    status.lastSync = new Date().toISOString()
    return { records, source: status }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    const isAuth = msg.includes('401') || msg.includes('403')
    const isNotConfigured = msg.includes('not configured') || msg.includes('503')
    status.status = isNotConfigured ? 'not_configured' : isAuth ? 'auth_failure' : 'retrieval_failure'
    status.error = msg
    return { records: [], source: status }
  }
}

async function fetchSourceCaregivers(
  assetKey: SourceAssetKey,
  expectedState: State,
): Promise<SourceFetchResult<CaregiverRecord>> {
  const status = makeSourceStatus(assetKey)
  try {
    const { raw, count } = await fetchAssetPages(assetKey)
    const records = raw.map(r => mapCaregiver(r, assetKey, expectedState))
    status.status = records.length > 0 ? 'connected' : 'no_submissions'
    status.submissions = count
    status.lastSync = new Date().toISOString()
    return { records, source: status }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    const isAuth = msg.includes('401') || msg.includes('403')
    const isNotConfigured = msg.includes('not configured') || msg.includes('503')
    status.status = isNotConfigured ? 'not_configured' : isAuth ? 'auth_failure' : 'retrieval_failure'
    status.error = msg
    return { records: [], source: status }
  }
}

// ---------------------------------------------------------------------------
// Combined multi-source fetch
// ---------------------------------------------------------------------------

export async function fetchFacilities(): Promise<MultiSourceResult<FacilityRecord>> {
  const [kaduna, kano] = await Promise.allSettled([
    fetchSourceFacilities('kaduna_facility', 'kaduna'),
    fetchSourceFacilities('kano_facility', 'kano'),
  ])

  const kadunaResult = kaduna.status === 'fulfilled'
    ? kaduna.value
    : { records: [], source: { ...makeSourceStatus('kaduna_facility'), status: 'retrieval_failure' as const, error: 'Unexpected fetch failure' } }
  const kanoResult = kano.status === 'fulfilled'
    ? kano.value
    : { records: [], source: { ...makeSourceStatus('kano_facility'), status: 'retrieval_failure' as const, error: 'Unexpected fetch failure' } }

  return {
    records: [...kadunaResult.records, ...kanoResult.records],
    sources: [kadunaResult.source, kanoResult.source],
  }
}

export async function fetchCaregivers(): Promise<MultiSourceResult<CaregiverRecord>> {
  const [kaduna, kano] = await Promise.allSettled([
    fetchSourceCaregivers('kaduna_caregiver', 'kaduna'),
    fetchSourceCaregivers('kano_caregiver', 'kano'),
  ])

  const kadunaResult = kaduna.status === 'fulfilled'
    ? kaduna.value
    : { records: [], source: { ...makeSourceStatus('kaduna_caregiver'), status: 'retrieval_failure' as const, error: 'Unexpected fetch failure' } }
  const kanoResult = kano.status === 'fulfilled'
    ? kano.value
    : { records: [], source: { ...makeSourceStatus('kano_caregiver'), status: 'retrieval_failure' as const, error: 'Unexpected fetch failure' } }

  return {
    records: [...kadunaResult.records, ...kanoResult.records],
    sources: [kadunaResult.source, kanoResult.source],
  }
}
