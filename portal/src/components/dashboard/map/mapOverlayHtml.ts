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

export function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildClusterPopupHtml(cp: {
  title?: string;
  count?: number;
  lat: number;
  lng: number;
}): string {
  return `
      <div style="font-family: inherit; font-size: 11px; padding: 4px; min-width: 200px;">
        <div style="font-weight: 800; color: #DC2626; margin-bottom: 2px; text-transform: uppercase; letter-spacing: 0.5px; font-size: 10px;">
          [TITIK BERGEROMBOL]
        </div>
        <div style="font-weight: 700; color: #111827; font-size: 12px; margin-bottom: 4px; line-height: 1.3;">
          ${escapeHtml(cp.title || "Kelompok Titik Spasial")}
        </div>
        <div style="color: #4B5563; margin-bottom: 6px; font-size: 11px;">
          Terdeteksi <strong>${cp.count || "Sejumlah"} titik</strong> berada dalam radius 5 meter di koordinat ini.
        </div>
        <div style="font-family: monospace; font-size: 10px; color: #6B7280; background: #F3F4F6; padding: 4px 6px; border-radius: 4px;">
          Lat: ${cp.lat.toFixed(6)}, Lng: ${cp.lng.toFixed(6)}
        </div>
      </div>
    `;
}

export function buildSlsTooltipHtml(
  properties: Record<string, unknown>,
  wilayahManifest: WilayahManifest | null | undefined,
  theme: MapThemeMode,
): string {
  const idslsStr = String(properties.idsls_str || "");
  const idkec = String(properties.idkec || idslsStr.substring(0, 7));
  const iddesa = String(properties.iddesa || idslsStr.substring(0, 10));

  const kecamatans = extractKecamatans(wilayahManifest);
  const kecObj = kecamatans.find((k) => String(k.idkec) === idkec);
  const desaObj = kecObj?.desa?.find((d) => String(d.iddesa) === iddesa);

  const nmKec = kecObj?.nmkec || String(properties.nmkec || `Kec. ${idkec}`);
  const nmDesa = desaObj?.nmdesa || String(properties.nmdesa || `Desa ${iddesa}`);
  const nmSls = String(
    properties.nmsls ||
      properties.nm_sls ||
      properties.dusun ||
      `SLS ${idslsStr}`,
  );

  const sudah = Number(properties.sudah_terdata || 0);
  const belum = Number(properties.belum_terdata || 0);
  const total = Number(properties.total_bangunan || 0);
  const usaha = Number(properties.jumlah_usaha || 0);
  const rt = Number(properties.jumlah_keluarga || 0);
  const usahaDigital = Number(properties.jumlah_usaha_digital || 0);
  const usahaPertanian = Number(properties.jumlah_usaha_pertanian || 0);
  const bangunanLainnya = Number(properties.jumlah_bangunan_lainnya || 0);

  return `
        <div style="font-family: 'Outfit', 'Inter', sans-serif;">
          <div style="border-bottom: 1px solid ${theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}; padding-bottom: 6px; margin-bottom: 8px;">
            <p style="font-weight: 700; font-size: 13px; margin: 0; color: ${theme === "dark" ? "#60A5FA" : "#2563EB"};">${nmSls}</p>
            <p style="font-size: 10px; margin: 2px 0 0 0; opacity: 0.8; line-height: 1.3;">
              ${nmDesa}, ${nmKec}
            </p>
            <p style="font-size: 9px; margin: 1px 0 0 0; opacity: 0.6;">ID SLS: ${idslsStr}</p>
          </div>
          <div style="display: flex; flex-direction: column; gap: 4px; font-size: 11px;">
            <p style="display: flex; justify-content: space-between; margin: 0;">
              <span>Total Bangunan:</span><span style="font-weight: 600;">${total}</span>
            </p>
            <p style="display: flex; justify-content: space-between; color: #10B981; margin: 0;">
              <span>Sudah Terdata:</span><span style="font-weight: 600;">${sudah}</span>
            </p>
            <p style="display: flex; justify-content: space-between; color: #EF4444; margin: 0;">
              <span>Belum Terdata:</span><span style="font-weight: 600;">${belum}</span>
            </p>
            <div style="height: 1px; background: ${theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"}; margin: 6px 0;"></div>
            <p style="display: flex; justify-content: space-between; color: #F59E0B; margin: 0;">
              <span>Titik Usaha Biasa:</span><span style="font-weight: 600;">${usaha}</span>
            </p>
            <p style="display: flex; justify-content: space-between; color: #EC4899; margin: 0;">
              <span>Titik Usaha Digital:</span><span style="font-weight: 600;">${usahaDigital}</span>
            </p>
            <p style="display: flex; justify-content: space-between; color: #10B981; margin: 0;">
              <span>Titik Usaha Pertanian:</span><span style="font-weight: 600;">${usahaPertanian}</span>
            </p>
            <p style="display: flex; justify-content: space-between; color: #3B82F6; margin: 0;">
              <span>Titik Keluarga (KK):</span><span style="font-weight: 600;">${rt}</span>
            </p>
            <p style="display: flex; justify-content: space-between; color: #8B5CF6; margin: 0;">
              <span>Titik Bangunan Lainnya:</span><span style="font-weight: 600;">${bangunanLainnya}</span>
            </p>
          </div>
        </div>
      `;
}

export function buildBangunanTooltipHtml(
  properties: Record<string, unknown>,
  theme: MapThemeMode,
): string {
  const status = String(properties.status_bangunan || "-");
  const isMixed = Boolean(properties.is_mixed);
  const statusColor = isMixed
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
        <div style="font-family: 'Outfit', 'Inter', sans-serif;">
          <p style="font-weight: 700; border-bottom: 1px solid ${theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}; padding-bottom: 6px; margin-bottom: 8px; font-size: 13px;">
            ${title}
          </p>
          ${bNama ? `<p style="font-weight: 600; font-size: 11px; margin: 0 0 4px 0;">${escapeHtml(bNama)}</p>` : ""}
          <div style="display: flex; flex-direction: column; gap: 4px; font-size: 11px;">
            <p style="display: flex; justify-content: space-between; margin: 0;">
              <span>Status:</span>
              <span style="font-weight: 700; color: ${statusColor};">${status === "Rumah Tangga" ? "Keluarga (KK)" : status}</span>
            </p>
            ${
              properties.is_synthetic
                ? `<p style="color: ${statusColor}; font-weight: 600; font-size: 10px; margin: 4px 0 0 0; text-align: center; background: rgba(139, 92, 246, 0.12); padding: 3px 6px; border-radius: 6px; border: 1px solid rgba(139, 92, 246, 0.25);">Generatif Spasial 6m × 6m</p>`
                : isMixed
                  ? `<p style="color: #A855F7; font-weight: 600; font-size: 10px; margin: 4px 0 0 0; text-align: center;">Klik untuk detail Campuran!</p>`
                  : `<p style="display: flex; justify-content: space-between; margin: 0;"><span>Jml Usaha:</span><span style="font-weight: 600;">${Number(properties.jml_usaha || 0)}</span></p>`
            }
          </div>
        </div>
      `;
}

export function buildPointTooltipHtml(
  layerId: string,
  properties: Record<string, unknown>,
  theme: MapThemeMode,
): string {
  const typeLabel =
    layerId === "usaha-circle-layer"
      ? "Titik Usaha Biasa"
      : layerId === "usaha-digital-circle-layer"
        ? "Titik Usaha Digital"
        : layerId === "usaha-pertanian-circle-layer"
          ? "Titik Usaha Pertanian"
          : layerId === "bangunan-circle-layer"
            ? String(properties["kategori_bangunan"] || "Bangunan Lainnya")
            : "Titik Keluarga (KK)";

  const color =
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
        <div style="font-family: 'Outfit', 'Inter', sans-serif;">
          <p style="font-weight: 700; border-bottom: 1px solid ${theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}; padding-bottom: 4px; margin: 0 0 4px 0; font-size: 13px; color: ${color};">
            ${escapeHtml(typeLabel)}
          </p>
          <p style="font-weight: 600; font-size: 12px; margin: 0 0 6px 0;">${nama}</p>
          <div style="display: flex; flex-direction: column; gap: 3px; font-size: 10px; color: #94A3B8;">
            ${
              noBangHover
                ? `<p style="margin: 0;"><span style="font-weight: 500; color: ${theme === "dark" ? "#CBD5E1" : "#475569"};">No. Bangunan:</span> <strong style="color: ${theme === "dark" ? "#38BDF8" : "#0284C7"};">#${escapeHtml(String(noBangHover))}</strong></p>`
                : ""
            }
            <p style="white-space: normal; word-break: break-word; margin: 0;"><span style="font-weight: 500; color: ${theme === "dark" ? "#CBD5E1" : "#475569"};">Alamat:</span> ${alamat}</p>
          </div>
          ${
            properties.is_anomaly
              ? `
            <div style="margin-top: 6px; padding: 4px 6px; border-radius: 4px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3);">
              <p style="margin: 0; font-size: 9px; font-weight: 700; color: #EF4444;">[PERINGATAN] Luar Batas SLS (Lokasi Riil: ${escapeHtml(properties.actual_sls_name || "Beda SLS")})</p>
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

  const badgeColor =
    type === "usaha"
      ? "background-color: rgba(245, 158, 11, 0.15); color: #F59E0B; border: 1px solid rgba(245, 158, 11, 0.3);"
      : type === "usaha-digital"
        ? "background-color: rgba(255, 50, 220, 0.15); color: #FF32DC; border: 1px solid rgba(255, 50, 220, 0.3);"
        : type === "usaha-pertanian"
          ? "background-color: rgba(16, 185, 129, 0.15); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.3);"
          : type === "bangunan-lainnya"
            ? "background-color: rgba(139, 92, 246, 0.15); color: #8B5CF6; border: 1px solid rgba(139, 92, 246, 0.3);"
            : "background-color: rgba(37, 99, 235, 0.15); color: #2563EB; border: 1px solid rgba(37, 99, 235, 0.3);";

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
      <div style="font-family: 'Outfit', 'Inter', sans-serif; color: ${theme === "dark" ? "#f8fafc" : "#0f172a"}; padding: 14px 16px; border-radius: 16px; min-width: 280px; max-width: 320px; background: ${theme === "dark" ? "rgba(30, 41, 59, 0.95)" : "rgba(255, 255, 255, 0.95)"}; backdrop-filter: blur(8px); border: 1px solid ${theme === "dark" ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.08)"}; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);">
        <div style="margin-bottom: 8px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding-right: 28px;">
          <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 3px 8px; border-radius: 9999px; display: inline-flex; align-items: center; ${badgeColor}; line-height: 1.2;">${escapeHtml(badgeLabel)}</span>
          ${props.is_anomaly ? `<span style="font-size: 9px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 6px; background-color: rgba(239, 68, 68, 0.15); color: #EF4444; border: 1px solid rgba(239, 68, 68, 0.3); line-height: 1.2;">Luar Batas SLS</span>` : ""}
        </div>
        <h3 style="margin: 0 0 6px 0; font-size: 14px; font-weight: 700; line-height: 1.35; letter-spacing: -0.01em; word-break: break-word;">${nama}</h3>
        <div style="height: 1px; background: ${theme === "dark" ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)"}; margin: 8px 0;"></div>
        <div style="display: flex; flex-direction: column; gap: 4px; font-size: 10px; color: ${theme === "dark" ? "#94a3b8" : "#64748b"}">
          ${
            noBangunan
              ? `
          <p style="margin: 0; line-height: 1.4;">
            <span style="font-weight: 500; color: ${theme === "dark" ? "#cbd5e1" : "#475569"};">No. Bangunan:</span>
            <span style="margin-left: 6px; font-weight: 700; color: ${theme === "dark" ? "#38bdf8" : "#0284c7"};">${noBangunan}</span>
          </p>`
              : ""
          }
          <p style="margin: 0; line-height: 1.4; white-space: normal; word-break: break-word;">
            <span style="font-weight: 500; color: ${theme === "dark" ? "#cbd5e1" : "#475569"};">Alamat:</span>
            ${alamat !== null ? `<span style="margin-left: 6px;">${alamat}</span>` : `<span style="margin-left: 6px; opacity: 0.5; font-style: italic;">Tidak tersedia</span>`}
          </p>
          ${extraInfo ? `<p style="margin: 0; line-height: 1.4;"><span style="font-weight: 500; color: ${theme === "dark" ? "#cbd5e1" : "#475569"};">Keterangan:</span> <span style="margin-left: 6px;">${extraInfo}</span></p>` : ""}
          ${slsInfo ? `<p style="margin: 0; line-height: 1.4;"><span style="font-weight: 500; color: ${theme === "dark" ? "#cbd5e1" : "#475569"};">ID SLS Tercatat:</span> <span style="margin-left: 6px; font-family: monospace; font-size: 9px;">${slsInfo}</span></p>` : ""}
        </div>

        ${
          props.is_anomaly
            ? `
          <div style="margin-top: 10px; padding: 10px; border-radius: 10px; background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.35); font-family: 'Outfit', 'Inter', sans-serif;">
            <div style="font-size: 11px; font-weight: 700; color: #EF4444; letter-spacing: 0.02em; margin-bottom: 6px;">
              [PERINGATAN] POSISI DI LUAR BATAS SLS
            </div>
            <div style="display: flex; flex-direction: column; gap: 4px; font-size: 10px;">
              <p style="margin: 0; line-height: 1.4;">
                <span style="color: ${theme === "dark" ? "#94A3B8" : "#64748B"};">Tercatat di Kuesioner:</span><br/>
                <strong style="color: ${theme === "dark" ? "#F8FAFC" : "#0F172A"};">${escapeHtml(props.recorded_sls_name || props.recorded_sls_id || "SLS Tidak Diketahui")}</strong>
                <span style="font-size: 9px; opacity: 0.7; font-family: monospace;"> (ID: ${escapeHtml(props.recorded_sls_id || "-")})</span>
              </p>
              <p style="margin: 3px 0 0 0; line-height: 1.4;">
                <span style="color: ${theme === "dark" ? "#94A3B8" : "#64748B"};">Lokasi Fisik GPS Riil:</span><br/>
                <strong style="color: #EF4444;">${escapeHtml(props.actual_sls_name || props.actual_sls_id || "Di luar batas resmi")}</strong>
                ${props.actual_sls_id && props.actual_sls_id !== "LUAR_BATAS" ? `<span style="font-size: 9px; opacity: 0.7; font-family: monospace;"> (ID: ${escapeHtml(props.actual_sls_id)})</span>` : ""}
              </p>
              ${
                props.deviation_distance_meters
                  ? `
                <p style="margin: 2px 0 0 0; font-size: 9px; color: ${theme === "dark" ? "#CBD5E1" : "#475569"};">
                  Jarak deviasi pergeseran: ~${escapeHtml(props.deviation_distance_meters)} meter
                </p>
              `
                  : ""
              }
              <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed rgba(239, 68, 68, 0.25); font-size: 9px; color: ${theme === "dark" ? "#CBD5E1" : "#475569"}; line-height: 1.3;">
                <strong>Saran Rekomendasi:</strong> lakukan geotagging ulang.
              </div>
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
  const totalUsaha = usahaList.length;
  const totalRt = rtList.length;
  const badgeColorCampuran =
    "background-color: rgba(168, 85, 247, 0.15); color: #A855F7; border: 1px solid rgba(168, 85, 247, 0.3);";

  const usahaListHtml =
    totalUsaha === 0
      ? `<p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 20px 0;">Tidak ada titik usaha di bangunan ini.</p>`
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
          <div style="padding: 8px; border-radius: 8px; background: ${theme === "dark" ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)"}; margin-bottom: 6px; border: 1px solid ${theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)"};">
            <p style="margin: 0; font-weight: 700; font-size: 12px;">${name}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${theme === "dark" ? "#94a3b8" : "#64748b"};"><span style="font-weight: 500;">Kat:</span> ${cat}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${theme === "dark" ? "#cbd5e1" : "#475569"};"><span style="font-weight: 500;">Alamat:</span> ${addr}</p>
          </div>`;
          })
          .join("");

  const rtListHtml =
    totalRt === 0
      ? `<p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 20px 0;">Tidak ada titik KK di bangunan ini.</p>`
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
          <div style="padding: 8px; border-radius: 8px; background: ${theme === "dark" ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)"}; margin-bottom: 6px; border: 1px solid ${theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)"};">
            <p style="margin: 0; font-weight: 700; font-size: 12px;">${name}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${theme === "dark" ? "#94a3b8" : "#64748b"};"><span style="font-weight: 500;">Status:</span> ${cat}</p>
            <p style="margin: 2px 0 0 0; font-size: 10px; color: ${theme === "dark" ? "#cbd5e1" : "#475569"};"><span style="font-weight: 500;">Alamat:</span> ${addr}</p>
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
      <div style="font-family: 'Outfit', 'Inter', sans-serif; color: ${theme === "dark" ? "#f8fafc" : "#0f172a"}; padding: 14px; border-radius: 16px; width: 270px; background: ${theme === "dark" ? "rgba(30, 41, 59, 0.95)" : "rgba(255, 255, 255, 0.95)"}; backdrop-filter: blur(8px); border: 1px solid ${theme === "dark" ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.08)"}; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1);">
        <div style="margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
          <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 3px 8px; border-radius: 9999px; display: inline-flex; align-items: center; ${badgeColorCampuran}">Bangunan Campuran</span>
        </div>
        <div style="display: flex; gap: 4px; margin-bottom: 12px; background: ${theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"}; padding: 2px; border-radius: 8px;">
          <button id="mixed-popup-tab-usaha" class="active-tab" onclick="window.switchMixedPopupTab('usaha')" style="flex: 1; padding: 6px; font-size: 11px; font-weight: 600; border-radius: 6px; border: none; cursor: pointer; color: ${theme === "dark" ? "#cbd5e1" : "#475569"}; background: transparent; transition: all 0.2s;">Usaha (${totalUsaha})</button>
          <button id="mixed-popup-tab-rt" onclick="window.switchMixedPopupTab('rt')" style="flex: 1; padding: 6px; font-size: 11px; font-weight: 600; border-radius: 6px; border: none; cursor: pointer; color: ${theme === "dark" ? "#cbd5e1" : "#475569"}; background: transparent; transition: all 0.2s;">KK (${totalRt})</button>
        </div>
        <div id="mixed-popup-content-usaha" style="max-height: 180px; overflow-y: auto; display: block;">${usahaListHtml}</div>
        <div id="mixed-popup-content-rt" style="max-height: 180px; overflow-y: auto; display: none;">${rtListHtml}</div>
        <style>
          #mixed-popup-tab-usaha.active-tab { background: #F59E0B !important; color: white !important; }
          #mixed-popup-tab-rt.active-tab { background: #2563EB !important; color: white !important; }
        </style>
      </div>
    `;
}
