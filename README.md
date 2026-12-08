# TENTORING SE 2026

**Sistem Monitoring Geospasial Sensus Ekonomi 2026**

TENTORING SE 2026 adalah platform monitoring berbasis peta interaktif untuk mendukung pelaksanaan dan pengawasan Sensus Ekonomi 2026 (Kabupaten Banyuwangi, Kabupaten Sidoarjo, dan Kota Madiun).

## Struktur Repository

- `portal/` — Aplikasi frontend Web-GIS (React 19, TypeScript strict, Vite, Tailwind CSS 4, shadcn/ui, MapLibre GL).
- `etl/` — Pipeline pemrosesan data spasial Python (split `.parquet` ke JSON chunks, preprocessing bangunan, upload ke Supabase Storage).
- `supabase/` — Backend konfigurasi Supabase CLI, Edge Functions (`create-user`), dan folder migrasi SQL (`migrations/`).
- `docs/` — Dokumentasi arsitektur ([PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md)), pipeline data ([DATA_PIPELINE.md](docs/DATA_PIPELINE.md)), panduan tambah wilayah ([ADD_REGION_GUIDE.md](docs/ADD_REGION_GUIDE.md)), konvensi kode ([CODE_CONVENTIONS.md](docs/CODE_CONVENTIONS.md)), dan PRD ([PRD.md](docs/PRD.md)).
- `legacy/` — Arsip implementasi Streamlit lama (`app.py`) dan script eksperimen historis.

## Quick Start

### Menjalankan Portal (Frontend)
```bash
cd portal
npm install
npm run dev
```

### Validasi Portal
```bash
cd portal
npm run typecheck
npm run lint
npm run test -- --run
npm run build
```

### Menjalankan ETL (Dari Root Repo)
```bash
python etl/split_parquet_to_chunks.py --dataset-version se2026 --upload
python etl/cek_supabase.py --version se2026
```

## Fitur Utama

- **Peta Interaktif 2D/3D & Visualisasi Spasial**: Batas wilayah hingga level SLS, bangunan fisik 3D, spiderfy titik bertumpuk, dan deteksi anomali batas SLS.
- **Pemetaan Titik Sensus & Multi-Versi Dataset**: Dukungan Prelist vs SE 2026 untuk Titik Usaha Biasa, Usaha Digital, Usaha Pertanian, Keluarga (KK), dan Bangunan Lainnya.
- **Statistik & Ekspor Data**: Ringkasan KPI, komparasi kecamatan, analisis kluster (DBSCAN), serta ekspor CSV, Excel, dan GeoJSON.
- **Manajemen Pengguna & RBAC**: Pengaturan role `Admin`, `PML`, `PPL`, dan `Pengolahan` lengkap dengan pemetaan wilayah penugasan.
