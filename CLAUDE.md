# CLAUDE.md

This file provides architectural and operational guidance when working in this repository.
See [docs/CODE_CONVENTIONS.md](docs/CODE_CONVENTIONS.md) for coding standards and naming rules.

## Commands

### Portal (React — primary app)
```bash
cd portal
npm run dev        # dev server on :5173
npm run typecheck  # strict TypeScript check (tsc -b --noEmit)
npm run lint       # eslint (no-explicit-any enforced)
npm run test -- --run  # Vitest unit tests
npm run build      # tsc + vite production build
npm run preview    # preview production build
npm run gen:types  # regenerate Supabase TypeScript types -> src/types/database.types.ts
```

### ETL Python Pipeline (`etl/`)
Run from repository root:
```bash
python etl/split_parquet_to_chunks.py --dataset-version prelist
python etl/split_parquet_to_chunks.py --dataset-version se2026 --upload
python etl/cek_supabase.py --version se2026
```
Requires `.env` at repository root with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## Architecture

### Primary system: Portal (`portal/`)
The main application is a React 19 + TypeScript (strict mode) + Vite geospatial monitoring platform for the 2026 Economic Census (SE 2026) covering Banyuwangi (`3510`), Sidoarjo (`3515`), and Kota Madiun (`3577`). Key stack: Tailwind CSS 4, shadcn/ui (Radix UI), MapLibre GL, Zustand, TanStack Query, Supabase Auth/Storage, React Router 7.

### Folder Layout
- `portal/` — Frontend React application
- `etl/` — Python spatial data processing (`etl/common/` shared helpers)
- `supabase/` — Deno Edge Functions (`functions/`), CLI config (`config.toml`), migrations (`migrations/`)
- `docs/` — Architecture docs, data pipeline docs, add-region guide, PRD, code conventions
- `legacy/` — Archived Streamlit (`app.py`) and experimental one-off scripts (`cek_osm*.py`, `convert_rt.py`, `cluster-rev2.py`, etc.)

### Routes & Auth
- `/login`, `/privacy-policy`, `/terms-of-service` — public
- `/dashboard`, `/documentation` — authenticated (`admin`, `ppl`, `pml`, `pengolahan`)
- `/users`, `/upload` — admin / privileged access (guarded by `AuthGuard`)
- `profiles.role`: `admin`, `ppl` (enumerator, desa-level), `pml` (supervisor, kecamatan-level), `pengolahan` (map processing operator)

### State Management
- `useAuthStore` (Zustand + persist in `localStorage` key `bspatial-auth`) — session, profile, user
- `useMapStore` (Zustand) — active kabupaten (`3510` | `3515` | `3577`), dataset version (`prelist` | `se2026`), layer toggles, region filters (`filterKecamatan`, `filterDesa`, `filterDusun`, `filterSls`), basemap theme
- `useSpatialData` hook — orchestrates TanStack Query fetches for manifest & per-kecamatan chunks from Supabase Storage

### Data Flow & Storage Buckets
- Banyuwangi Prelist: `spatial-chunks` bucket
- Banyuwangi SE 2026: `spatial-chunks-se2026` bucket
- Sidoarjo (`3515`): `spatial-chunks-sidoarjo` bucket
- Kota Madiun (`3577`): `spatial-chunks-madiun` bucket
- Shared static boundaries: `spatial-data` bucket
- Large `.parquet` datasets are split by `etl/split_parquet_to_chunks.py` into `<dataset>/kec_<idkec>.json` + `wilayah_manifest.json` for lazy-loading per kecamatan.

### Environment
- `.env` — Python/ETL config (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)
- `portal/.env.development` — Vite dev env (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY`)
- `.env`, `venv/`, and `data-chunks*/` are gitignored.
