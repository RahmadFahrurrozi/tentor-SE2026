"""Shared spatial & tabular normalization helpers for ETL scripts."""

from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any

import pandas as pd

DIGITAL_USAHA_KEYWORDS = (
    "online",
    "e-commerce",
    "ecommerce",
    "ojek online",
    "ojol",
    "gojek",
    "gofood",
    "grab",
    "maxim",
    "indriver",
    "shopee",
    "tokopedia",
    "lazada",
    "blibli",
    "bukalapak",
    "tiktok shop",
    "olshop",
    "toko online",
    "marketplace",
    "dropship",
    "reseller online",
    "digital",
    "youtuber",
    "content creator",
    "affiliator",
    "fintech",
    "jasa web",
)

DIGITAL_KEYWORD_REGEX = re.compile(
    "|".join(re.escape(k) for k in DIGITAL_USAHA_KEYWORDS),
    flags=re.IGNORECASE,
)


def split_usaha_by_digital(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Pisahkan dataframe usaha menjadi (usaha_biasa, usaha_digital) via flag/keyword."""
    if df.empty:
        return df.copy(), df.copy()

    work = df.copy()
    mask = pd.Series(False, index=work.index)

    if "is_digital" in work.columns:
        flag_series = work["is_digital"].astype(str).str.strip().str.lower()
        mask = mask | flag_series.isin(("true", "1", "yes", "ya"))

    text_cols = [
        c
        for c in (
            "nama final",
            "nama_komersial",
            "nama_usaha_edit",
            "nama_usaha",
            "nama",
            "keg_utama",
            "kategori",
            "deskripsi_project",
        )
        if c in work.columns
    ]
    for col in text_cols:
        mask = mask | work[col].fillna("").astype(str).str.contains(
            DIGITAL_KEYWORD_REGEX, regex=True
        )

    work["is_digital"] = mask.astype(bool)
    df_digital = work[mask].copy()
    df_biasa = work[~mask].copy()
    return df_biasa, df_digital


def normalize_idsls(val: Any) -> str | None:
    """Normalisasi idsls: hapus trailing '.0', handle NaN/None."""
    if pd.isna(val):
        return None
    s = str(val).strip()
    if s.endswith(".0"):
        s = s[:-2]
    return s if s not in ("", "nan", "None") else None


def normalize_id_str(val: Any) -> str:
    """Normalisasi ID wilayah menjadi string bersih (kosong jika null/NaN)."""
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return ""
    if pd.isna(val):
        return ""
    s = str(val).strip()
    if s.endswith(".0"):
        s = s[:-2]
    return "" if s in ("nan", "None") else s


def find_col(df: pd.DataFrame, candidates: list[str]) -> str | None:
    """Cari nama kolom pertama yang tersedia di DataFrame."""
    for col in candidates:
        if col in df.columns:
            return col
    return None


def find_col_dict(d: dict[str, Any], candidates: list[str]) -> Any:
    """Cari nilai pertama dari daftar candidate keys pada dictionary."""
    for key in candidates:
        if key in d:
            return d[key]
    return None


def safe_val(v: Any) -> Any:
    """Konversi nilai ke tipe Python yang aman untuk serialisasi JSON."""
    if not isinstance(v, (list, dict)) and pd.isna(v):
        return None
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    if hasattr(v, "item"):
        return v.item()
    if isinstance(v, bytes):
        return v.decode("utf-8", errors="replace")
    return v


def df_to_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Konversi DataFrame menjadi list of dicts yang JSON-safe."""
    records: list[dict[str, Any]] = []
    cols = list(df.columns)
    for row in df.itertuples(index=False):
        rec = {c: safe_val(v) for c, v in zip(cols, row)}
        records.append(rec)
    return records


def write_chunk(data: list[dict[str, Any]], path: Path, label: str) -> None:
    """Tulis JSON chunk format standar {data, count} secara compact."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(
            {"data": data, "count": len(data)},
            f,
            ensure_ascii=False,
            separators=(",", ":"),
        )
    size_kb = path.stat().st_size / 1024
    print(f"  [OK] {label}: {len(data):,} rows -> {size_kb:.0f} KB -> {path.name}")
