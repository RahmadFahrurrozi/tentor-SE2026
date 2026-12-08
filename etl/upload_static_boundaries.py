"""
upload_static_boundaries.py
===========================
Mengunggah file boundary statis GeoJSON (`regions.json`, opsional `banyuwangi.json`)
ke Supabase Storage bucket `spatial-data` agar frontend tidak menyimpan file besar
di `portal/public/data/`.

Cara pakai (jalankan dari root repository):
    python etl/upload_static_boundaries.py
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

_ETL_DIR = str(Path(__file__).resolve().parent)
if _ETL_DIR not in sys.path:
    sys.path.insert(0, _ETL_DIR)

from common.supabase_storage import (
    ensure_public_bucket,
    get_supabase_client,
    upload_files_to_bucket,
)

BUCKET_NAME = "spatial-data"
DEFAULT_FILES: list[tuple[Path, str]] = [
    (Path("portal/public/data/regions.json"), "regions.json"),
    (Path("portal/public/data/banyuwangi.json"), "peta-kabupaten-banyuwangi.geojson"),
]


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Upload static boundary GeoJSON ke Supabase Storage bucket 'spatial-data'."
    )
    parser.add_argument(
        "--include-kab",
        action="store_true",
        help="Ikut unggah peta-kabupaten-banyuwangi.geojson dari banyuwangi.json jika tersedia.",
    )
    args = parser.parse_args()

    candidates = DEFAULT_FILES if args.include_kab else [DEFAULT_FILES[0]]
    files_to_upload = [(local, remote) for local, remote in candidates if local.exists()]

    if not files_to_upload:
        print("[WARN] Tidak ada file boundary statis lokal yang ditemukan untuk diunggah.")
        return

    sb, url = get_supabase_client(storage_timeout=300)
    ensure_public_bucket(sb, BUCKET_NAME)

    print(f"Mengunggah {len(files_to_upload)} file ke bucket '{BUCKET_NAME}'...")
    success_count, fail_count = upload_files_to_bucket(sb, BUCKET_NAME, files_to_upload)
    print(
        f"\n[OK] Selesai upload boundary statis: {success_count}/{len(files_to_upload)} berhasil"
        + (f", {fail_count} gagal" if fail_count else "")
    )
    print(f"Public URL base: {url.rstrip('/')}/storage/v1/object/public/{BUCKET_NAME}/")


if __name__ == "__main__":
    main()
