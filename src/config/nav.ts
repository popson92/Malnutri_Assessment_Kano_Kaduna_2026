import {
  LayoutDashboard, FileSearch, TrendingUp, MapPin,
  ShieldCheck, Package, UserCog, Users,
  Building2, Layers, Settings,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ size?: number }>
  group: string
}

export const NAV_ITEMS: NavItem[] = [
  // Assessment Intelligence
  { to: '/', label: 'Overview', icon: LayoutDashboard, group: 'Assessment Intelligence' },
  { to: '/findings', label: 'Assessment Findings', icon: FileSearch, group: 'Assessment Intelligence' },

  // Fieldwork Monitoring
  { to: '/fieldwork', label: 'Fieldwork Progress', icon: TrendingUp, group: 'Fieldwork Monitoring' },
  { to: '/geographic', label: 'Geographic & Photo', icon: MapPin, group: 'Fieldwork Monitoring' },

  // Analysis
  { to: '/data-quality', label: 'Data Quality & Outliers', icon: ShieldCheck, group: 'Analysis' },
  { to: '/rutf', label: 'RUTF & Stockouts', icon: Package, group: 'Analysis' },
  { to: '/caregivers', label: 'Caregiver Verification', icon: Users, group: 'Analysis' },
  { to: '/health-workers', label: 'Health Worker Perspectives', icon: UserCog, group: 'Analysis' },

  // Deep Dive & Action
  { to: '/facility', label: 'Facility Explorer', icon: Building2, group: 'Deep Dive & Action' },
  { to: '/lga', label: 'LGA Deep Dive', icon: Layers, group: 'Deep Dive & Action' },

  // Administration
  { to: '/settings', label: 'Data & Settings', icon: Settings, group: 'Administration' },
]

export const NAV_GROUPS = [
  'Assessment Intelligence',
  'Fieldwork Monitoring',
  'Analysis',
  'Deep Dive & Action',
  'Administration',
]
