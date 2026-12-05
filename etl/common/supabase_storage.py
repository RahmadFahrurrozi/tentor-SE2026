"""Shared Supabase Storage helpers for ETL upload & inspection scripts."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path
from typing import Iterable

from dotenv import load_dotenv
from tqdm import tqdm

load_dotenv()


def get_supabase_credentials(required: bool = True) -> tuple[str | None, str | None]:
    """Ambil SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY dari environment."""
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if required and (not url or not key):
        print("[ERROR] Set SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env")
        sys.exit(1)
    return url, key


def get_supabase_client(storage_timeout: int = 300):
    """Inisialisasi Supabase client dengan storage timeout."""
    try:
        from supabase import ClientOptions, create_client
    except ImportError:
        print("[ERROR] Install dulu: pip install supabase")
        sys.exit(1)

    url, key = get_supabase_credentials(required=True)
    assert url is not None and key is not None
    options = ClientOptions(storage_client_timeout=storage_timeout)
    return create_client(url, key, options=options), url


def ensure_public_bucket(sb, bucket_name: str) -> None:
    """Buat bucket public jika belum tersedia di Supabase Storage."""
    try:
        sb.storage.create_bucket(bucket_name, options={"public": True})
        print(f"  Bucket '{bucket_name}' dibuat")
    except Exception:
        pass


def upload_files_to_bucket(
    sb,
    bucket_name: str,
    files: Iterable[tuple[Path, str]],
    max_retries: int = 3,
    cache_control: str = "public, max-age=86400",
) -> tuple[int, int]:
    """Unggah pasangan (local_path, storage_path) ke Supabase Storage dengan retry."""
    file_list = list(files)
    success_count = 0
    fail_count = 0

    for local_path, storage_path in tqdm(file_list, desc="Upload"):
        with open(local_path, "rb") as f:
            content = f.read()

        uploaded = False
        for attempt in range(1, max_retries + 1):
            try:
                sb.storage.from_(bucket_name).upload(
                    path=storage_path,
                    file=content,
                    file_options={
                        "content-type": "application/json",
                        "cache-control": cache_control,
                        "upsert": "true",
                    },
                )
                uploaded = True
                success_count += 1
                break
            except Exception as e:
                if attempt < max_retries:
                    time.sleep(2 * attempt)
                else:
                    print(
                        f"  [ERROR] Gagal upload {storage_path} setelah {max_retries} percobaan: {e}"
                    )
        if not uploaded:
            fail_count += 1

    return success_count, fail_count
