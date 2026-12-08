import type { SpatialRecord } from "@/types/spatial.types";
import { getSlsId, normalizeSlsId } from "@/utils/slsHelper";

export function pickFirstString(
  record: SpatialRecord | Record<string, unknown> | null | undefined,
  keys: readonly string[],
  preferNonNumeric = false,
): string | null {
  if (!record) return null;
  const rec = record as Record<string, unknown>;
  const values: string[] = [];

  for (const key of keys) {
    const val = rec[key];
    if (val !== null && val !== undefined && String(val).trim() !== "") {
      values.push(String(val).trim());
    }
  }

  if (values.length === 0) return null;
  if (preferNonNumeric) {
    const nonNumeric = values.find((v) => isNaN(Number(v)));
    if (nonNumeric) return nonNumeric;
  }
  return values[0];
}

const DEFAULT_NAME_KEYS = [
  "nama final",
  "nama_final",
  "nama_komersial",
  "nama_usaha_edit",
  "Nama usaha",
  "Nama Usaha",
  "nama_usaha",
  "nama_krt",
  "nama_kk",
  "nama_kpl",
  "nama_bangunan",
  "nm_project",
  "nama_project",
  "kategori_bangunan",
  "status_bangunan",
  "nama",
  "Nama",
] as const;

const PERTANIAN_NAME_KEYS = [
  "nama_komersial",
  "nama_usaha_edit",
  "nama final",
  "nama_final",
  "nama_krt",
  "nm_project",
  "nama_project",
  "nama",
] as const;

const RT_NAME_KEYS = [
  "nama final",
  "nama_final",
  "nama_krt",
  "nama_kk",
  "nama",
  "nama_kpl",
] as const;

const DEFAULT_ADDRESS_KEYS = [
  "alamat final",
  "alamat_final",
  "level_6_name",
  "Alamat final",
  "Alamat",
  "alamat_krt",
  "alamat",
  "alamat_lengkap",
  "deskripsi_project",
  "alamat_project",
] as const;

const PERTANIAN_ADDRESS_KEYS = [
  "alamat final",
  "alamat_final",
  "deskripsi_project",
  "alamat_project",
  "alamat",
] as const;

export function getEntityName(
  record: SpatialRecord | Record<string, unknown>,
  variant: "usaha" | "usaha-digital" | "usaha-pertanian" | "rt" | "bangunan" | "bangunan-lainnya" | "generic" = "generic",
  fallback = "-",
): string {
  if (variant === "bangunan") {
    return (
      pickFirstString(record, [
        "nama final",
        "nama_final",
        "nama_bangunan",
        "kategori_bangunan",
        "nama",
      ]) || fallback
    );
  }
  if (variant === "usaha-pertanian") {
    return pickFirstString(record, PERTANIAN_NAME_KEYS, true) || fallback;
  }
  if (variant === "rt") {
    return pickFirstString(record, RT_NAME_KEYS, true) || fallback;
  }
  return pickFirstString(record, DEFAULT_NAME_KEYS, true) || fallback;
}

export function getEntityAddress(
  record: SpatialRecord | Record<string, unknown>,
  variant: "usaha-pertanian" | "bangunan" | "generic" = "generic",
  fallback = "-",
): string {
  if (variant === "usaha-pertanian") {
    return pickFirstString(record, PERTANIAN_ADDRESS_KEYS) || fallback;
  }
  if (variant === "bangunan") {
    const direct = pickFirstString(record, [
      "alamat final",
      "alamat_final",
      "alamat",
      "alamat_lengkap",
    ]);
    if (direct) return direct;
    const idsls = getSlsId(record as SpatialRecord);
    return idsls ? `SLS ${idsls}` : fallback;
  }
  return pickFirstString(record, DEFAULT_ADDRESS_KEYS) || fallback;
}

export function getEntityBangunanDetail(record: SpatialRecord): string {
  if (record.status_kunjungan === "sudah") return "Terkunjungi";
  if (record.status_kunjungan === "belum") return "Belum Dikunjungi";

  const status = pickFirstString(record, ["status_bangunan", "status"]);
  const kategori = pickFirstString(record, ["kategori_bangunan"]);
  if (status && kategori && status !== kategori) {
    return `${kategori} (${status})`;
  }
  return status || kategori || "Bangunan Fisik";
}

export function getEntityBangunanNumber(
  record: SpatialRecord | Record<string, unknown>,
): string | null {
  return pickFirstString(record, ["no_bang", "no_bang__1", "no_urut_bangunan"]);
}

export function getEntityCoords(
  record: SpatialRecord | Record<string, unknown>,
): { lat: number; lng: number } | null {
  const rec = record as Record<string, unknown>;
  const lat = parseFloat(
    String(
      rec["lat final"] ??
        rec["lat_final"] ??
        rec["lat"] ??
        rec["LAT"] ??
        rec["latitude"] ??
        rec["geotag_latitude"] ??
        rec["y"] ??
        "",
    ),
  );
  const lng = parseFloat(
    String(
      rec["long final"] ??
        rec["long_final"] ??
        rec["long"] ??
        rec["lon"] ??
        rec["lng"] ??
        rec["LON"] ??
        rec["longitude"] ??
        rec["geotag_longitude"] ??
        rec["x"] ??
        "",
    ),
  );
  if (isNaN(lat) || isNaN(lng)) return null;
  return { lat, lng };
}

export function getRecordRegionIds(
  item: SpatialRecord | { properties?: Record<string, unknown>; iddesa?: unknown; id_desa?: unknown; idkec?: unknown; id_kec?: unknown },
): { idslsStr: string; iddesa: string; idkec: string } {
  const rec = item as SpatialRecord & { properties?: Record<string, unknown> };
  const idslsStr = getSlsId(rec);
  const rawDesa =
    rec.iddesa ||
    rec.id_desa ||
    rec.desa_id ||
    rec.kode_desa ||
    rec.properties?.iddesa ||
    rec.properties?.id_desa ||
    (idslsStr.length >= 10 ? idslsStr.substring(0, 10) : "");
  const iddesa = normalizeSlsId(rawDesa);
  const rawKec =
    rec.idkec ||
    rec.id_kec ||
    rec.properties?.idkec ||
    rec.properties?.id_kec ||
    (idslsStr.length >= 7 ? idslsStr.substring(0, 7) : "") ||
    (iddesa.length >= 7 ? iddesa.substring(0, 7) : "");
  const idkec = normalizeSlsId(rawKec);

  return { idslsStr, iddesa, idkec };
}
