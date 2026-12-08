# Code Conventions & Architecture Standards

Dokumen ini menjadi standar baku pengembangan repository **TENTORING SE 2026 (`b-spatial-bwi`)** agar lapisan **ETL**, **Backend (Supabase)**, **Frontend (React Portal)**, **Dokumentasi**, dan **Legacy** tetap terpisah jelas dan mudah dirawat.

---

## 1. Struktur Folder & Batas Tanggung Jawab

| Folder | Tanggung Jawab | Aturan Batas |
| --- | --- | --- |
| `etl/` | Pipeline Python (pre-processing `.parquet`, splitting JSON chunk, manifest wilayah, upload ke Supabase Storage) | Tidak boleh berisi kode UI (`streamlit`/`pydeck`). Semua helper bersama diletakkan di `etl/common/`. |
| `supabase/` | Konfigurasi Supabase CLI (`config.toml`), Deno Edge Functions (`functions/`), dan skema migrasi SQL (`migrations/`) | Edge functions hanya untuk operasi privileged/admin atau auth flow. |
| `portal/` | Aplikasi Web-GIS React 19 + TypeScript + Vite | Tidak boleh membaca file `.parquet` mentah secara langsung di browser untuk dataset besar; konsumsi JSON chunks / GeoJSON dari Supabase Storage & DB. |
| `docs/` | Dokumentasi arsitektur, pipeline data, PRD, panduan tambah wilayah, dan konvensi kode | Simpan markdown dokumentasi di sini (bukan tersebar di root). |
| `legacy/` | Arsip aplikasi Streamlit (`app.py`) dan script eksperimen/one-off (`cek_osm*.py`, `convert_rt.py`, dll.) | Hanya referensi historis; jangan menambah fitur baru di folder ini. |

---

## 2. TypeScript & Frontend (`portal/`)

### 2.1 Type Safety
- **`tsconfig.app.json` wajib memakai `"strict": true`**, `noUnusedLocals`, `noUnusedParameters`, dan `noFallthroughCasesInSwitch`.
- **Dilarang menggunakan tipe `any`** (`@typescript-eslint/no-explicit-any` aktif). Gunakan:
  - Domain interfaces/types di `src/types/` (misalnya `src/types/spatial.types.ts`, `src/types/database.types.ts`).
  - `unknown` + runtime narrowing / type guard untuk data dinamis.
  - Generic `<K extends keyof State>` untuk setter store atau utility yang memetakan key-value.
- Saat menambah tabel/kolom baru di Supabase, regenerasi tipe melalui:
  ```bash
  cd portal
  npm run gen:types
  ```

### 2.2 Konvensi Penamaan File & Simbol
- **Pages & React Components**: `PascalCase.tsx` (contoh: `InteractiveMap.tsx`, `UserFormDialog.tsx`, `PrivacyPolicyPage.tsx`).
- **UI Primitives (`src/components/ui/`) & Custom Hooks (`src/hooks/`)**: `kebab-case` (contoh: `searchable-combobox.tsx`, `use-sidebar-controls.ts`, kecuali hook legacy `useSpatialData.ts` yang tetap dipertahankan untuk kestabilan import).
- **Services, Utils, Stores, Types**: `camelCase` dengan akhiran peran yang jelas (`spatial.service.ts`, `slsHelper.ts`, `mapStore.ts`, `spatial.types.ts`).
- **Simbol**:
  - Komponen & Interface/Type: `PascalCase`
  - Konstanta konfigurasi tingkat modul: `UPPER_SNAKE_CASE`
  - Variabel & fungsi: `camelCase`

### 2.3 Organisasi Modul React
- **`src/pages/`**: Komposisi halaman, layout tingkat atas, dan koordinasi modal. Hindari menaruh ratusan baris form markup berulang atau query mentah di dalam file page — ekstrak ke `src/components/<domain>/`.
- **`src/components/ui/`**: Primitif shadcn/ui berbasis Radix UI. Jangan ubah desain/tema visual atau menukar base UI tanpa keputusan eksplisit.
- **`src/components/<domain>/`**: Sub-modul domain (contoh: `dashboard/map/` untuk helper data & popup HTML peta, `users/` untuk modal form dan assignment user).
- **`src/hooks/`**: Logika stateful, sinkronisasi React Query, kalkulasi memoized (`useMemo`).
- **`src/services/`**: Akses I/O eksternal (Supabase DB, Auth, Storage, Edge Functions). Komponen tidak memanggil `supabase.storage` / `supabase.functions` secara langsung jika sudah ada service layer.
- **`src/utils/`**: Fungsi transformasi data murni (*pure functions*) yang mudah di-unit test dengan Vitest.

### 2.4 React & Performance Rules
- Hindari memanggil `setState` secara sinkron di dalam `useEffect`; gunakan nilai turunan (`useMemo`) atau hitung saat render/event handler.
- Jangan membaca `.current` dari `useRef` di badan render (`render phase`); baca hanya inside event handler atau `useEffect`.
- Jangan menaruh blok `catch` kosong tanpa penanganan atau komentar alasan yang jelas (`no-empty`).
- Pertahankan tampilan visual (kelas Tailwind, palet warna, badge, layout, dan animasi yang sudah disetujui) saat melakukan refaktor struktur internal.

---

## 3. Supabase Storage & Dataset Versioning

Aplikasi mendukung dataset multi-kabupaten dan dua versi sensus untuk Banyuwangi (`3510`):

| Wilayah / Versi | Kode | Bucket Storage Utama |
| --- | --- | --- |
| Banyuwangi (Prelist SE2026) | `3510` (`prelist`) | `spatial-chunks` |
| Banyuwangi (SE 2026) | `3510` (`se2026`) | `spatial-chunks-se2026` |
| Sidoarjo (SLS Boundaries + chunks) | `3515` | `spatial-chunks-sidoarjo` |
| Kota Madiun | `3577` | `spatial-chunks-madiun` |
| Batas Statis Kabupaten / Umum | `spatial-data` | `spatial-data` |

File manifest kunci di setiap bucket chunks:
- `wilayah_manifest.json` — daftar kecamatan & desa untuk filter dropdown & tooltip.
- `<dataset>/_manifest.json` — ringkasan jumlah baris per `idkec`.
- `<dataset>/kec_<idkec>.json` — payload JSON chunk berformat `{ "data": [...], "count": N }`.

---

## 4. Python ETL Standards (`etl/`)

- Semua script dijalankan dari **root repository**, contoh:
  ```bash
  python etl/split_parquet_to_chunks.py --dataset-version se2026 --upload
  python etl/cek_supabase.py --version se2026
  ```
- Gunakan utility bersama dari `etl/common/`:
  - `common.spatial_utils` (`normalize_idsls`, `normalize_id_str`, `find_col`, `safe_val`, `df_to_records`, `write_chunk`)
  - `common.supabase_storage` (`get_supabase_client`, `ensure_public_bucket`, `upload_files_to_bucket`)
- Konfigurasi sensitif (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) wajib diambil dari `.env` melalui `python-dotenv`, bukan di-hardcode di kode sumber.

---

## 5. Checklist Verifikasi Sebelum Commit / Merge

Jalankan dari `portal/`:
```bash
npm run typecheck
npm run lint
npm run test -- --run
npm run build
```

Jalankan dari root repo untuk validasi sintaks script Python:
```bash
python -m py_compile etl/common/*.py etl/*.py
```
