# ETL & Spatial Data Processing (`etl/`)

Folder ini berisi seluruh pipeline Python untuk memproses data spasial (`.parquet` dan `.geojson`), memecahnya menjadi JSON chunk per kecamatan (`kec_<idkec>.json`), serta mengunggahnya ke Supabase Storage.

## Prasyarat

1. Pastikan file `.env` di root repository memiliki:
   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   ```
2. Install dependensi ETL (disarankan di dalam virtual environment `venv/`):
   ```bash
   pip install -r etl/requirements.txt
   ```

## Daftar Script Aktif

Jalankan seluruh script dari **root repository**:

| Script | Fungsi | Contoh Pemakaian |
| --- | --- | --- |
| `etl/split_parquet_to_chunks.py` | Split `.parquet` & SLS GeoJSON Banyuwangi menjadi JSON chunks + manifest, lalu upload ke `spatial-chunks` atau `spatial-chunks-se2026` | `python etl/split_parquet_to_chunks.py --dataset-version se2026 --upload` |
| `etl/process_madiun.py` | Memproses batas SLS, desa, dan data titik Kota Madiun (`3577`) -> `spatial-chunks-madiun` | `python etl/process_madiun.py --upload` |
| `etl/process_sidoarjo_sls.py` | Memproses GeoJSON SLS Kabupaten Sidoarjo (`3515`) -> `spatial-chunks-sidoarjo` | `python etl/process_sidoarjo_sls.py` |
| `etl/preprocess_bangunan.py` | Spatial join bangunan OSM dengan titik usaha & RT berbasis UTM 50S | `python etl/preprocess_bangunan.py` |
| `etl/import_wilayah.py` | Mengimpor daftar wilayah ke tabel `master_wilayah` di Supabase | `python etl/import_wilayah.py` |
| `etl/cek_supabase.py` | Memeriksa manifest, chunk per kecamatan, serta koordinat sampel di bucket Storage | `python etl/cek_supabase.py --version se2026` |

## Shared Helpers (`etl/common/`)

- `common/spatial_utils.py`: Normalisasi kode wilayah (`normalize_idsls`, `normalize_id_str`), deteksi kolom (`find_col`), konversi JSON-safe (`safe_val`, `df_to_records`), dan penulisan chunk (`write_chunk`).
- `common/supabase_storage.py`: Inisialisasi client (`get_supabase_client`), pembuatan bucket (`ensure_public_bucket`), dan upload dengan retry (`upload_files_to_bucket`).
