import type { SpatialRecord, WilayahManifest } from "@/types/spatial.types";
import { extractKecamatans } from "@/utils/slsHelper";

declare global {
  interface Window {
    switchMixedPopupTab?: (tabName: "usaha" | "rt") => void;
  }
}

export type MapThemeMode = "light" | "dark";

export type EntityType =
  | "usaha"
  | "rt"
  | "usaha-digital"
  | "usaha-pertanian"
  | "bangunan-lainnya";

export type RadarEntityType = EntityType | "cluster";

interface ThemePalette {
  bg: string;
  surfaceSubtle: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  pillBg: string;
}

function getPalette(theme: MapThemeMode): ThemePalette {
  return theme === "dark"
    ? {
        bg: "rgba(15, 23, 42, 0.96)",
        surfaceSubtle: "rgba(255, 255, 255, 0.03)",
        border: "rgba(255, 255, 255, 0.1)",
        divider: "rgba(255, 255, 255, 0.08)",
        textPrimary: "#F8FAFC",
        textSecondary: "#CBD5E1",
        textMuted: "#94A3B8",
        pillBg: "rgba(255, 255, 255, 0.06)",
      }
    : {
        bg: "rgba(255, 255, 255, 0.97)",
        surfaceSubtle: "rgba(15, 23, 42, 0.025)",
        border: "rgba(15, 23, 42, 0.1)",
        divider: "rgba(15, 23, 42, 0.07)",
        textPrimary: "#0F172A",
        textSecondary: "#334155",
        textMuted: "#64748B",
        pillBg: "rgba(15, 23, 42, 0.05)",
      };
}

const FONT_STACK = "'Inter', system-ui, -apple-system, sans-serif";
const MONO_STACK = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

export function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(n: number): string {
  return n.toLocaleString("id-ID");
}

export function buildClusterPopupHtml(cp: {
  title?: string;
  count?: number;
  lat: number;
  lng: number;
}): string {
  const isSingleFocus = cp.count === 1;
  const badgeColor = isSingleFocus ? "#3B82F6" : "#EF4444";
  const badgeText = isSingleFocus ? "Lokasi Terpilih" : "Titik Bergerombol";
  const subText = isSingleFocus
    ? "Menyorot lokasi entitas dari hasil pencarian."
    : `Terdeteksi <strong style="color: #F8FAFC; font-family: ${MONO_STACK};">${cp.count || "Sejumlah"} titik</strong> dalam radius 5m.`;

  return `
      <div style="font-family: ${FONT_STACK}; font-size: 11px; padding: 12px 14px; min-width: 220px; border-radius: 10px; background: rgba(15, 23, 42, 0.96); color: #F8FAFC; border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 12px 28px -6px rgba(0,0,0,0.35);">
        <div style="display: inline-flex; align-items: center; gap: 6px; padding: 2px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06); color: #E2E8F0; font-size: 10px; font-weight: 600; margin-bottom: 6px;">
          <span style="width: 6px; height: 6px; border-radius: 9999px; background: ${badgeColor};"></span>
          ${badgeText}
        </div>
        <div style="font-weight: 600; color: #F8FAFC; font-size: 12.5px; margin-bottom: 4px; line-height: 1.35;">
          ${escapeHtml(cp.title || "Kelompok Titik Spasial")}
        </div>
        <div style="color: #94A3B8; margin-bottom: 8px; font-size: 11px;">
          ${subText}
        </div>
        <div style="font-family: ${MONO_STACK}; font-size: 10px; color: #CBD5E1; background: rgba(255,255,255,0.06); padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.08);">
          ${cp.lat.toFixed(6)}, ${cp.lng.toFixed(6)}
        </div>
      </div>
    `;
}

export function buildSlsTooltipHtml(
  properties: Record<string, unknown>,
  wilayahManifest: WilayahManifest | null | undefined,
  theme: MapThemeMode,
): string {
  const p = getPalette(theme);
  const idslsStr = String(properties.idsls_str || "");
  const idkec = String(properties.idkec || idslsStr.substring(0, 7));
  const iddesa = String(properties.iddesa || idslsStr.substring(0, 10));

  const kecamatans = extractKecamatans(wilayahManifest);
  const kecObj = kecamatans.find((k) => String(k.idkec) === idkec);
  const desaObj = kecObj?.desa?.find((d) => String(d.iddesa) === iddesa);

  const nmKec = escapeHtml(kecObj?.nmkec || String(properties.nmkec || `Kec. ${idkec}`));
  const nmDesa = escapeHtml(desaObj?.nmdesa || String(properties.nmdesa || `Desa ${iddesa}`));
  const nmSls = escapeHtml(
    String(
      properties.nmsls ||
        properties.nm_sls ||
        properties.dusun ||
        `SLS ${idslsStr}`,
    ),
  );

  const sudah = Number(properties.sudah_terdata || 0);
  const belum = Number(properties.belum_terdata || 0);
  const total = Number(properties.total_bangunan || 0);
  const usaha = Number(properties.jumlah_usaha || 0);
  const rt = Number(properties.jumlah_keluarga || 0);
  const usahaDigital = Number(properties.jumlah_usaha_digital || 0);
  const usahaPertanian = Number(properties.jumlah_usaha_pertanian || 0);
  const bangunanLainnya = Number(properties.jumlah_bangunan_lainnya || 0);
  const pct = total > 0 ? Math.min(100, Math.round((sudah / total) * 100)) : 0;

  const renderMetricRow = (dotColor: string, label: string, value: number) => `
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 11px; line-height: 1.4;">
      <span style="display: inline-flex; align-items: center; gap: 7px; color: ${p.textMuted};">
        <span style="width: 6px; height: 6px; border-radius: 9999px; background: ${dotColor}; flex-shrink: 0;"></span>
        <span>${label}</span>
      </span>
      <span style="font-family: ${MONO_STACK}; font-variant-numeric: tabular-nums; font-weight: 600; color: ${p.textPrimary};">
        ${fmtNum(value)}
      </span>
    </div>
  `;

  return `
    <div style="font-family: ${FONT_STACK};">
      <div style="border-bottom: 1px solid ${p.divider}; padding-bottom: 8px; margin-bottom: 8px;">
        <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;">
          <p style="font-weight: 600; font-size: 12.5px; line-height: 1.35; margin: 0; color: ${p.textPrimary}; letter-spacing: -0.01em;">
            ${nmSls}
          </p>
          <span style="font-family: ${MONO_STACK}; font-variant-numeric: tabular-nums; font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 5px; background: rgba(59, 130, 246, 0.12); color: #60A5FA; border: 1px solid rgba(59, 130, 246, 0.25); white-space: nowrap;">
            ${pct}%
          </span>
        </div>
        <p style="font-size: 11px; margin: 3px 0 0 0; color: ${p.textMuted}; line-height: 1.3;">
          ${nmDesa}, ${nmKec}
        </p>
        <div style="margin-top: 5px; display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 4px; background: ${p.pillBg}; border: 1px solid ${p.divider}; font-family: ${MONO_STACK}; font-size: 9.5px; color: ${p.textSecondary};">
          ID SLS ${escapeHtml(idslsStr)}
        </div>
      </div>

      <div style="padding: 7px 8px; border-radius: 6px; background: ${p.surfaceSubtle}; border: 1px solid ${p.divider}; margin-bottom: 8px;">
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; margin-bottom: 5px;">
          <span style="color: ${p.textSecondary}; font-weight: 500;">Bangunan Terdata</span>
          <span style="font-family: ${MONO_STACK}; font-variant-numeric: tabular-nums; font-weight: 600; color: ${p.textPrimary};">
            ${fmtNum(sudah)} <span style="color: ${p.textMuted}; font-weight: 400;">/ ${fmtNum(total)}</span>
          </span>
        </div>
        <div style="height: 4px; width: 100%; border-radius: 9999px; background: ${p.pillBg}; overflow: hidden;">
          <div style="height: 100%; width: ${pct}%; border-radius: 9999px; background: #3B82F6;"></div>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 5px; font-size: 10px; color: ${p.textMuted};">
          <span>Belum terdata</span>
          <span style="font-family: ${MONO_STACK}; font-variant-numeric: tabular-nums; color: ${belum > 0 ? "#F87171" : p.textMuted}; font-weight: 600;">${fmtNum(belum)}</span>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 5px;">
        ${renderMetricRow("#F59E0B", "Usaha Biasa", usaha)}
        ${renderMetricRow("#EC4899", "Usaha Digital", usahaDigital)}
        ${renderMetricRow("#10B981", "Usaha Pertanian", usahaPertanian)}
        ${renderMetricRow("#3B82F6", "Keluarga (KK)", rt)}
        ${renderMetricRow("#8B5CF6", "Bangunan Lainnya", bangunanLainnya)}
      </div>
    </div>
  `;
}

export function buildBangunanTooltipHtml(
  properties: Record<string, unknown>,
  theme: MapThemeMode,
): string {
  const p = getPalette(theme);
  const status = String(properties.status_bangunan || "-");
  const isMixed = Boolean(properties.is_mixed);
  const statusDot = isMixed
    ? "#A855F7"
    : status === "Bangunan Usaha"
      ? "#F59E0B"
      : status === "Rumah Tangga"
        ? "#3B82F6"
        : properties._type === "Bangunan Lainnya" || properties.kategori_bangunan
          ? "#8B5CF6"
          : "#94A3B8";

  const title = properties.is_synthetic
    ? `Bangunan Sintetis (${String(properties._type || "6m × 6m")})`
    : "Bangunan Fisik";

  const bNama = String(
    properties["nama final"] ||
      properties.nama ||
      properties.kategori_bangunan ||
      "",
  );

  return `
    <div style="font-family: ${FONT_STACK};">
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid ${p.divider}; padding-bottom: 6px; margin-bottom: 8px;">
        <span style="font-weight: 600; font-size: 12px; color: ${p.textPrimary};">${escapeHtml(title)}</span>
        <span style="display: inline-flex; align-items: center; gap: 5px; font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 5px; background: ${p.pillBg}; border: 1px solid ${p.divider}; color: ${p.textSecondary};">
          <span style="width: 6px; height: 6px; border-radius: 9999px; background: ${statusDot};"></span>
          ${escapeHtml(status === "Rumah Tangga" ? "Keluarga (KK)" : status)}
        </span>
      </div>
      ${bNama ? `<p style="font-weight: 600; font-size: 11.5px; margin: 0 0 6px 0; color: ${p.textPrimary};">${escapeHtml(bNama)}</p>` : ""}
      ${
        properties.is_synthetic
          ? `<div style="font-size: 10px; color: ${p.textMuted}; background: ${p.surfaceSubtle}; padding: 4px 8px; border-radius: 6px; border: 1px solid ${p.divider}; text-align: center;">Generatif Spasial 6m × 6m</div>`
          : isMixed
            ? `<div style="font-size: 10px; color: #C084FC; font-weight: 500; text-align: center;">Klik bangunan untuk detail campuran</div>`
            : `<div style="display: flex; justify-content: space-between; font-size: 11px; color: ${p.textMuted};"><span>Jumlah Usaha</span><span style="font-family: ${MONO_STACK}; font-weight: 600; color: ${p.textPrimary};">${Number(properties.jml_usaha || 0)}</span></div>`
      }
    </div>
  `;
}

export function buildPointTooltipHtml(
  layerId: string,
  properties: Record<string, unknown>,
  theme: MapThemeMode,
): string {
  const p = getPalette(theme);
  const typeLabel =
    layerId === "usaha-circle-layer"
      ? "Usaha Biasa"
      : layerId === "usaha-digital-circle-layer"
        ? "Usaha Digital"
        : layerId === "usaha-pertanian-circle-layer"
          ? "Usaha Pertanian"
          : layerId === "bangunan-circle-layer"
            ? String(properties["kategori_bangunan"] || "Bangunan Lainnya")
            : "Keluarga (KK)";

  const dotColor =
    layerId === "usaha-circle-layer"
      ? "#F59E0B"
      : layerId === "usaha-digital-circle-layer"
        ? "#FF32DC"
        : layerId === "usaha-pertanian-circle-layer"
          ? "#10B981"
          : layerId === "bangunan-circle-layer"
            ? "#8B5CF6"
            : "#3B82F6";

  const candidates = [
    properties["nama_komersial"],
    properties["nama_usaha_edit"],
    properties["nama_final"],
    properties["nama final"],
    properties["kategori_bangunan"],
    properties["status_bangunan"],
    properties["nama_krt"],
    properties["nm_project"],
    properties["nama_project"],
    properties["nama_kk"],
    properties["nama_kpl"],
    properties["Nama usaha"],
    properties["Nama Usaha"],
    properties["nama"],
    properties["Nama"],
  ].filter(Boolean);

  const nonNumeric = candidates.find((c) => isNaN(Number(c)));
  const nama = escapeHtml(nonNumeric || candidates[0] || "Titik Lokasi");

  const alamat = escapeHtml(
    properties["alamat_final"] ||
      properties["alamat final"] ||
      properties["level_6_name"] ||
      properties["Alamat"] ||
      properties["Alamat final"] ||
      properties["alamat"] ||
      properties["deskripsi_project"] ||
      properties["alamat_project"] ||
      "-",
  );

  const noBangHover =
    properties["no_bang"] ||
    properties["no_bang__1"] ||
    properties["no_urut_bangunan"];

  return `
    <div style="font-family: ${FONT_STACK};">
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid ${p.divider}; padding-bottom: 6px; margin-bottom: 7px;">
        <span style="display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 600; color: ${p.textSecondary};">
          <span style="width: 7px; height: 7px; border-radius: 9999px; background: ${dotColor};"></span>
          ${escapeHtml(typeLabel)}
        </span>
        ${
          noBangHover
            ? `<span style="font-family: ${MONO_STACK}; font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 4px; background: ${p.pillBg}; border: 1px solid ${p.divider}; color: ${p.textPrimary};">#${escapeHtml(String(noBangHover))}</span>`
            : ""
        }
      </div>
      <p style="font-weight: 600; font-size: 12px; margin: 0 0 4px 0; color: ${p.textPrimary}; line-height: 1.35;">${nama}</p>
      <p style="white-space: normal; word-break: break-word; margin: 0; font-size: 10.5px; color: ${p.textMuted}; line-height: 1.4;">${alamat}</p>
      ${
        properties.is_anomaly
          ? `
        <div style="margin-top: 7px; padding: 5px 7px; border-radius: 6px; background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.3);">
          <p style="margin: 0; font-size: 9.5px; font-weight: 600; color: #F87171;">Luar Batas SLS (${escapeHtml(properties.actual_sls_name || "Beda SLS")})</p>
        </div>
      `
          : ""
      }
    </div>
  `;
}

export function getRadarColor(type: RadarEntityType): string {
  switch (type) {
    case "cluster":
      return "#EF4444";
    case "usaha":
      return "#F59E0B";
    case "usaha-digital":
      return "#FF32DC";
    case "usaha-pertanian":
      return "#10B981";
    case "bangunan-lainnya":
      return "#8B5CF6";
    default:
      return "#2563EB";
  }
}

export function getSpiderPetalStyle(
  layerId: string,
  isAnomalyHighlighted: boolean,
): { color: string; iconSvg: string } {
  let color = "#2563EB";
  let iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;

  if (layerId === "usaha-pertanian-circle-layer") {
    color = "#10B981";
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-13"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>`;
  } else if (layerId === "usaha-circle-layer") {
    color = "#F59E0B";
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7"/></svg>`;
  } else if (layerId === "usaha-digital-circle-layer") {
    color = "#FF32DC";
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>`;
  } else if (layerId === "bangunan-circle-layer") {
    color = "#8B5CF6";
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/></svg>`;
  }

  if (isAnomalyHighlighted) {
    color = "#EF4444";
  }

  return { color, iconSvg };
}

export function buildEntityPopupHtml(
  layerId: string,
  props: Record<string, unknown>,
  theme: MapThemeMode,
): { html: string; type: EntityType } {
  const p = getPalette(theme);
  const type: EntityType =
    layerId === "usaha-circle-layer"
      ? "usaha"
      : layerId === "usaha-digital-circle-layer"
        ? "usaha-digital"
        : layerId === "usaha-pertanian-circle-layer"
          ? "usaha-pertanian"
          : layerId === "bangunan-circle-layer"
            ? "bangunan-lainnya"
            : "rt";

  const namaRaw =
    props["nama_komersial"] ||
    props["nama_usaha_edit"] ||
    props["nama final"] ||
    props["nama_final"] ||
    (type === "usaha-pertanian"
      ? props["nama_krt"] || props["nm_project"] || props["nama_project"]
      : null) ||
    props["nama_kk"] ||
    props["nama"] ||
    props["nama_kpl"] ||
    props["kategori_bangunan"] ||
    (type === "rt"
      ? "KK"
      : type === "usaha-pertanian"
        ? "Usaha Pertanian"
        : type === "bangunan-lainnya"
          ? "Bangunan Lainnya"
          : "Titik Usaha");

  const alamatRaw =
    (type === "usaha-pertanian"
      ? props["deskripsi_project"] || props["alamat_project"]
      : null) ||
    props["alamat_final"] ||
    props["alamat final"] ||
    props["level_6_name"] ||
    props["alamat_krt"] ||
    props["alamat"] ||
    null;

  const extraInfoRaw =
    type === "rt"
      ? props["jenis_rt"] || props["status_rt"] || null
      : type === "usaha" || type === "usaha-digital"
        ? props["kategori"] || props["jenis_usaha"] || props["keg_utama"] || null
        : type === "usaha-pertanian"
          ? props["produk"] ||
            props["keg_utama"] ||
            props["komoditas"] ||
            props["jenis_usaha"] ||
            null
          : type === "bangunan-lainnya"
            ? props["kategori_bangunan"]
              ? `${String(props["kategori_bangunan"])} (${String(props["assignment_status_alias"] || "Terdata")})`
              : props["assignment_status_alias"] || null
            : null;

  const slsInfoRaw =
    props["idsls_final"] || props["idsls_str"] || props["idsls final"] || null;

  const noBangunanRaw =
    props["no_bang"] || props["no_bang__1"] || props["no_urut_bangunan"] || null;

  const nama = escapeHtml(namaRaw);
  const alamat = alamatRaw !== null ? escapeHtml(alamatRaw) : null;
  const extraInfo = extraInfoRaw !== null ? escapeHtml(extraInfoRaw) : null;
  const slsInfo = slsInfoRaw !== null ? escapeHtml(slsInfoRaw) : null;
  const noBangunan =
    noBangunanRaw !== null && noBangunanRaw !== undefined && noBangunanRaw !== ""
      ? escapeHtml(String(noBangunanRaw))
      : null;

  const dotColor = getRadarColor(type);
  const badgeLabel =
    type === "usaha"
      ? "Usaha Biasa"
      : type === "usaha-digital"
        ? "Usaha Digital"
        : type === "usaha-pertanian"
          ? "Usaha Pertanian"
          : type === "bangunan-lainnya"
            ? String(
                props["kategori_bangunan"] ||
                  props["status_bangunan"] ||
                  "Bangunan Lainnya",
              )
            : "Keluarga (KK)";

  const html = `
      <div style="font-family: ${FONT_STACK}; color: ${p.textPrimary}; padding: 14px 16px; border-radius: 12px; min-width: 280px; max-width: 320px; background: ${p.bg}; backdrop-filter: blur(12px); border: 1px solid ${p.border}; box-shadow: 0 14px 32px -8px rgba(0, 0, 0, 0.28);">
        <div style="margin-bottom: 8px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding-right: 24px;">
          <span style="font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 6px; display: inline-flex; align-items: center; gap: 5px; background: ${p.pillBg}; border: 1px solid ${p.divider}; color: ${p.textSecondary}; line-height: 1.3;">
            <span style="width: 6px; height: 6px; border-radius: 9999px; background: ${dotColor};"></span>
            ${escapeHtml(badgeLabel)}
          </span>
          ${props.is_anomaly ? `<span style="font-size: 9.5px; font-weight: 600; padding: 2px 6px; border-radius: 6px; background-color: rgba(239, 68, 68, 0.14); color: #F87171; border: 1px solid rgba(239, 68, 68, 0.3); line-height: 1.3;">Luar Batas SLS</span>` : ""}
        </div>
        <h3 style="margin: 0 0 8px 0; font-size: 13.5px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; word-break: break-word; color: ${p.textPrimary};">${nama}</h3>
        <div style="height: 1px; background: ${p.divider}; margin: 8px 0;"></div>
        <div style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; color: ${p.textMuted};">
          ${
            noBangunan
              ? `
          <div style="display: flex; justify-content: space-between; gap: 8px;">
            <span>No. Bangunan</span>
            <span style="font-family: ${MONO_STACK}; font-weight: 600; color: ${p.textPrimary};">#${noBangunan}</span>
          </div>`
              : ""
          }
          <p style="margin: 0; line-height: 1.45; white-space: normal; word-break: break-word;">
            <span style="color: ${p.textSecondary}; font-weight: 500;">Alamat:</span>
            ${alamat !== null ? `<span style="margin-left: 4px; color: ${p.textMuted};">${alamat}</span>` : `<span style="margin-left: 4px; opacity: 0.6; font-style: italic;">Tidak tersedia</span>`}
          </p>
          ${extraInfo ? `<p style="margin: 0; line-height: 1.45;"><span style="color: ${p.textSecondary}; font-weight: 500;">Keterangan:</span> <span style="margin-left: 4px;">${extraInfo}</span></p>` : ""}
          ${slsInfo ? `<div style="display: flex; justify-content: space-between; align-items: center; margin-top: 2px; padding-top: 5px; border-top: 1px dashed ${p.divider}; font-size: 10px;"><span>ID SLS Tercatat</span><span style="font-family: ${MONO_STACK}; color: ${p.textSecondary};">${slsInfo}</span></div>` : ""}
        </div>

        ${
          props.is_anomaly
            ? `
          <div style="margin-top: 10px; padding: 9px 10px; border-radius: 8px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3);">
            <div style="font-size: 10.5px; font-weight: 600; color: #F87171; margin-bottom: 5px;">
              Posisi di Luar Batas SLS
            </div>
            <div style="display: flex; flex-direction: column; gap: 4px; font-size: 10px;">
              <p style="margin: 0; line-height: 1.4;">
                <span style="color: ${p.textMuted};">Tercatat:</span>
                <strong style="color: ${p.textPrimary};"> ${escapeHtml(props.recorded_sls_name || props.recorded_sls_id || "SLS Tidak Diketahui")}</strong>
              </p>
              <p style="margin: 0; line-height: 1.4;">
                <span style="color: ${p.textMuted};">Lokasi GPS Riil:</span>
                <strong style="color: #F87171;"> ${escapeHtml(props.actual_sls_name || props.actual_sls_id || "Di luar batas resmi")}</strong>
              </p>
              ${
                props.deviation_distance_meters
                  ? `<p style="margin: 1px 0 0 0; font-family: ${MONO_STACK}; font-size: 9.5px; color: ${p.textSecondary};">Deviasi ~${escapeHtml(props.deviation_distance_meters)} m</p>`
                  : ""
              }
            </div>
          </div>
        `
            : ""
        }
      </div>
    `;

  return { html, type };
}

export function buildMixedBuildingPopupHtml(
  usahaList: SpatialRecord[],
  rtList: SpatialRecord[],
  theme: MapThemeMode,
): string {
  const p = getPalette(theme);
  const totalUsaha = usahaList.length;
  const totalRt = rtList.length;

  const usahaListHtml =
    totalUsaha === 0
      ? `<p style="font-size: 11px; color: ${p.textMuted}; text-align: center; margin: 16px 0;">Tidak ada titik usaha di bangunan ini.</p>`
      : usahaList
          .map((u) => {
            const name = escapeHtml(
              u["nama_komersial"] ||
                u["nama_usaha_edit"] ||
                u["nama_final"] ||
                u["nama final"] ||
                u["Nama usaha"] ||
                u["Nama Usaha"] ||
                u["nama"] ||
                "Titik Usaha",
            );
            const cat = escapeHtml(u["kategori"] || "-");
            const addr = escapeHtml(
              u["alamat_final"] ||
                u["alamat final"] ||
                u["Alamat"] ||
                u["alamat"] ||
                "-",
            );
            return `
          <div style="padding: 8px; border-radius: 6px; background: ${p.surfaceSubtle}; margin-bottom: 6px; border: 1px solid ${p.divider};">
            <p style="margin: 0; font-weight: 600; font-size: 11.5px; color: ${p.textPrimary};">${name}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${p.textMuted};">Kat: ${cat}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${p.textSecondary};">${addr}</p>
          </div>`;
          })
          .join("");

  const rtListHtml =
    totalRt === 0
      ? `<p style="font-size: 11px; color: ${p.textMuted}; text-align: center; margin: 16px 0;">Tidak ada titik KK di bangunan ini.</p>`
      : rtList
          .map((r) => {
            const name = escapeHtml(r["nama_krt"] || r["nama_kpl"] || "KK");
            const cat = escapeHtml(r["jenis_rt"] || "-");
            const addr = escapeHtml(
              r["alamat final"] ||
                r["alamat_final"] ||
                r["level_6_name"] ||
                r["alamat"] ||
                "-",
            );
            return `
          <div style="padding: 8px; border-radius: 6px; background: ${p.surfaceSubtle}; margin-bottom: 6px; border: 1px solid ${p.divider};">
            <p style="margin: 0; font-weight: 600; font-size: 11.5px; color: ${p.textPrimary};">${name}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${p.textMuted};">Status: ${cat}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${p.textSecondary};">${addr}</p>
          </div>`;
          })
          .join("");

  if (!window.switchMixedPopupTab) {
    window.switchMixedPopupTab = (tabName: "usaha" | "rt") => {
      const usahaTab = document.getElementById("mixed-popup-tab-usaha");
      const rtTab = document.getElementById("mixed-popup-tab-rt");
      const usahaContent = document.getElementById("mixed-popup-content-usaha");
      const rtContent = document.getElementById("mixed-popup-content-rt");
      if (tabName === "usaha") {
        usahaTab?.classList.add("active-tab");
        rtTab?.classList.remove("active-tab");
        if (usahaContent) usahaContent.style.display = "block";
        if (rtContent) rtContent.style.display = "none";
      } else {
        rtTab?.classList.add("active-tab");
        usahaTab?.classList.remove("active-tab");
        if (usahaContent) usahaContent.style.display = "none";
        if (rtContent) rtContent.style.display = "block";
      }
    };
  }

  return `
      <div style="font-family: ${FONT_STACK}; color: ${p.textPrimary}; padding: 14px; border-radius: 12px; width: 276px; background: ${p.bg}; backdrop-filter: blur(12px); border: 1px solid ${p.border}; box-shadow: 0 14px 32px -8px rgba(0,0,0,0.28);">
        <div style="margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
          <span style="font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 6px; display: inline-flex; align-items: center; gap: 5px; background: ${p.pillBg}; border: 1px solid ${p.divider}; color: ${p.textSecondary};">
            <span style="width: 6px; height: 6px; border-radius: 9999px; background: #A855F7;"></span>
            Bangunan Campuran
          </span>
        </div>
        <div style="display: flex; gap: 4px; margin-bottom: 10px; background: ${p.pillBg}; padding: 3px; border-radius: 7px; border: 1px solid ${p.divider};">
          <button id="mixed-popup-tab-usaha" class="active-tab" onclick="window.switchMixedPopupTab('usaha')" style="flex: 1; padding: 5px; font-size: 11px; font-weight: 600; border-radius: 5px; border: none; cursor: pointer; color: ${p.textMuted}; background: transparent; transition: all 0.15s;">Usaha (${totalUsaha})</button>
          <button id="mixed-popup-tab-rt" onclick="window.switchMixedPopupTab('rt')" style="flex: 1; padding: 5px; font-size: 11px; font-weight: 600; border-radius: 5px; border: none; cursor: pointer; color: ${p.textMuted}; background: transparent; transition: all 0.15s;">KK (${totalRt})</button>
        </div>
        <div id="mixed-popup-content-usaha" style="max-height: 180px; overflow-y: auto; display: block;">${usahaListHtml}</div>
        <div id="mixed-popup-content-rt" style="max-height: 180px; overflow-y: auto; display: none;">${rtListHtml}</div>
        <style>
          #mixed-popup-tab-usaha.active-tab, #mixed-popup-tab-rt.active-tab { background: #3B82F6 !important; color: #FFFFFF !important; }
        </style>
      </div>
    `;
}
