# GiveWell SAM Assessment Dashboard — Development Guide

## Project Overview
Monitoring & Verification dashboard for 310 sampled SAM treatment facilities across Kano (142 facilities, 44 LGAs) and Kaduna (168 facilities, 23 LGAs), Nigeria. Data sourced from four independent KoboToolbox questionnaire assets via a unified server-side proxy.

## Tech Stack
- React 19 + TypeScript + Vite 6 (SPA)
- Tailwind CSS v4 with `@theme` block
- Recharts for charts, React Leaflet for maps
- React Router v7 for navigation
- Netlify hosting with Netlify Functions for API proxy
- KoboToolbox API v2 (server-side only)

## Critical Security Rules
- **Never put the KoboToolbox token in a `VITE_` variable or any frontend code**
- **Never commit `.env`, credentials, API tokens, or sensitive exports**
- **Never display caregiver names, phone numbers, addresses, or household GPS**
- **Never expose patient IDs used for internal linkage**
- **Keep API tokens server-side only** (in Netlify Functions env vars)
- Exclude `reference_files/` and raw-data directories from Git
- Apply privacy filtering to all four KoboToolbox sources independently

## Data Pipeline Rules
- **Do not use synthetic data for the deployed dashboard** — the Netlify build must set `VITE_DATA_MODE=testing`
- **Do not silently fall back to synthetic fixtures** when KoboToolbox fails — show a clear error state with retry button
- Synthetic fixtures are for local development (`VITE_DATA_MODE=development`) and isolated automated tests only
- The `.env` file is git-ignored; Netlify env vars must be configured separately
- **Do not convert blank, missing, unavailable or non-applicable data into zero**
- Dashboard must remain operational if one KoboToolbox source is temporarily unavailable (partial failure handling)

## Four-Source KoboToolbox Architecture
The dashboard retrieves data from four independent KoboToolbox questionnaire assets:

| State   | Type      | Asset UID                  | Env Var                           |
|---------|-----------|---------------------------|-----------------------------------|
| Kaduna  | Facility  | `argvRAbX8juLVZr3KuGfw6`  | `KOBO_KADUNA_FACILITY_ASSET_UID`  |
| Kaduna  | Caregiver | `aAn9MLAuUAH8dsAVBXWEv9`  | `KOBO_KADUNA_CAREGIVER_ASSET_UID` |
| Kano    | Facility  | `aC27xAnqnBBZkf2BonVAKJ`  | `KOBO_KANO_FACILITY_ASSET_UID`    |
| Kano    | Caregiver | `ajN8n42BurqG2F4AhCxqFJ`  | `KOBO_KANO_CAREGIVER_ASSET_UID`   |

### Data Flow
```
4 Kobo assets → kobo-proxy (server-side) → koboService (paginated fetch + normalisation) → unified FacilityRecord[] / CaregiverRecord[] → shared analytics → dashboard
```

### Source Provenance
Every record carries `_sourceAsset` (e.g. `kaduna_facility`, `kano_caregiver`) and `_sourceRecordKey` (composite `assetKey:id`) for auditing. Submission IDs are only unique within an asset — the composite key is globally unique.

### Partial Failure
If one source fails, data from other sources is still displayed. Per-source connection status is tracked and shown in Data & Settings.

## Development Workflow
- Work on `develop` branch; push tested changes there
- **Do not merge into `main` without explicit user approval**
- **Do not activate production mode** until explicitly confirmed
- **Do not modify KoboToolbox questionnaires** without explicit instruction
- **Do not automatically delete KoboToolbox submissions**
- All visual reviews must happen through **Netlify Deploy Previews** (not localhost)
- Provide the actual Deploy Preview URL after each push

## Git Branching
- `main` — approved, production-ready code
- `develop` — working branch for development
- Deploy Previews via PR from `develop` to `main`

## Color Palette
- Primary: `#3678B9`
- Medium: `#438AC9`
- Accent: `#65A5DF`
- Pale: `#E8F2FC`
- Grid: `#DFE7F0`

## Key File Locations
- `src/store/DataProvider.tsx` — multi-source data loading and sync status
- `src/data/koboService.ts` — four-source KoboToolbox fetch, normalisation, and field mapping
- `netlify/functions/kobo-proxy.ts` — server-side API proxy (supports state-qualified asset keys)
- `src/analytics/` — indicator registry, reconciliation analytics, outlier engine, quality rules
- `src/config/nav.ts` — navigation structure
- `src/config/geo.ts` — LGA/state geographic mappings (67 LGAs)

## Env Variables (Netlify)
- `KOBO_BASE_URL` — KoboToolbox API base (default: `https://kf.kobotoolbox.org`)
- `KOBO_API_TOKEN` — server-side only API token (shared across all assets)
- `KOBO_KADUNA_FACILITY_ASSET_UID` — Kaduna facility assessment asset UID
- `KOBO_KADUNA_CAREGIVER_ASSET_UID` — Kaduna caregiver verification asset UID
- `KOBO_KANO_FACILITY_ASSET_UID` — Kano facility assessment asset UID
- `KOBO_KANO_CAREGIVER_ASSET_UID` — Kano caregiver verification asset UID
- `KOBO_FACILITY_ASSET_UID` — legacy fallback for Kaduna facility (deprecated)
- `KOBO_CAREGIVER_ASSET_UID` — legacy fallback for Kaduna caregiver (deprecated)
- `VITE_DATA_MODE` — `testing` for pilot data, `production` for live
