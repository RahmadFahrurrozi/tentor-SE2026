# Project Structure

```
b-spatial-bwi/
├── docs/                           # Dokumentasi arsitektur, pipeline, konvensi & PRD
│   ├── ADD_REGION_GUIDE.md
│   ├── CODE_CONVENTIONS.md
│   ├── DATA_PIPELINE.md
│   ├── PRD.md
│   └── PROJECT_STRUCTURE.md
├── etl/                            # Pipeline pemrosesan data spasial (Python)
│   ├── common/                     # Shared spatial & Supabase storage helpers
│   │   ├── __init__.py
│   │   ├── spatial_utils.py
│   │   └── supabase_storage.py
│   ├── README.md
│   ├── requirements.txt
│   ├── cek_supabase.py
│   ├── import_wilayah.py
│   ├── preprocess_bangunan.py
│   ├── process_madiun.py
│   ├── process_sidoarjo_sls.py
│   ├── split_parquet_to_chunks.py
│   └── upload_static_boundaries.py
├── legacy/                         # Arsip Streamlit & script eksperimen historis
│   ├── app.py
│   ├── cek_osm.py
│   ├── cek_osm_detail.py
│   ├── cluster-rev2.py
│   ├── convert_rt.py
│   ├── data-petugas-assignment-se.xlsx
│   ├── file.py
│   ├── implementation_plan_besok.md
│   ├── packages.txt
│   ├── requirements.txt
│   └── update_data_parquet.bat
├── portal/                         # Frontend Web-GIS (React 19 + TS strict + Vite)
│   ├── src/
│   │   ├── components/
│   │   │   └── ui/                 # Primitif shadcn/ui berbasis Radix UI
│   │   ├── config/                 # Basemap & region configuration
│   │   ├── constants/              # Metadata tab entitas
│   │   ├── context/                # ThemeProvider
│   │   ├── features/               # Modul per fitur kohesif (masing-masing membawa __tests__/ sendiri)
│   │   │   ├── analytics/          # StatisticsPanel, tabel SLS/entitas/kluster, 6 chart Recharts, aggregators & __tests__
│   │   │   ├── auth/               # AuthGuard, LoginIllustration, use-auth, auth/profile services & __tests__
│   │   │   ├── map/                # InteractiveMap, SidebarControls, Heatmap/Bubble layers, map utils & __tests__
│   │   │   ├── search/             # SearchIllustrationPanel, search.service & __tests__
│   │   │   └── users/              # AssignmentMap, UserFormDialog, BulkUploadDialog, columns, service & __tests__
│   │   ├── lib/                    # Supabase client & class utilities
│   │   ├── pages/                  # Route wrappers (Dashboard, Search, Users, Upload, Docs)
│   │   ├── services/               # Shared general service lintas fitur (spatial.service.ts)
│   │   ├── store/                  # Global Zustand stores + __tests__/
│   │   ├── types/                  # Database & domain spatial TypeScript types
│   │   └── utils/                  # Shared spatial core utils lintas fitur + __tests__/
│   ├── package.json
│   ├── tsconfig.app.json
│   └── eslint.config.js
├── supabase/                       # Konfigurasi & backend Supabase
│   ├── functions/                  # Deno Edge Functions (create-user)
│   ├── migrations/                 # Folder migrasi SQL Supabase CLI
│   └── config.toml
├── CLAUDE.md
└── README.md
```
