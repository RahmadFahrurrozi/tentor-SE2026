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
│   └── split_parquet_to_chunks.py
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
│   ├── public/data/                # Boundary statis kabupaten/wilayah
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/               # AuthGuard & LoginIllustration
│   │   │   ├── dashboard/          # Peta, sidebar filter, statistik, & kluster
│   │   │   │   └── map/            # Pure map data & HTML overlay helpers
│   │   │   ├── ui/                 # Primitif shadcn/ui berbasis Radix UI
│   │   │   ├── user/               # AssignmentMap
│   │   │   └── users/              # Dialog manajemen user & bulk upload
│   │   ├── config/                 # Basemap & region configuration
│   │   ├── constants/              # Metadata tab entitas
│   │   ├── context/                # ThemeProvider
│   │   ├── hooks/                  # Custom hooks React Query & stateful UI
│   │   ├── lib/                    # Supabase client & class utilities
│   │   ├── pages/                  # Route pages
│   │   ├── services/               # Layanan I/O Supabase (Auth, Profile, Spatial, User)
│   │   ├── store/                  # Zustand stores (auth-store, mapStore)
│   │   ├── test/                   # Vitest unit & component tests
│   │   ├── types/                  # Database & domain spatial TypeScript types
│   │   └── utils/                  # Pure spatial helpers, DBSCAN, anomaly detector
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
