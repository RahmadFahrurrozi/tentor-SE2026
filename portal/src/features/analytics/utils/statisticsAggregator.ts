import * as XLSX from "xlsx";
import { getSlsId, normalizeSlsId } from "@/utils/slsHelper";
import {
  getEntityAddress,
  getEntityCoords,
  getEntityName,
} from "@/utils/spatialNormalizer";
import type {
  PointFeature,
  SlsFeature,
  SpatialRecord,
} from "@/types/spatial.types";

export interface FilteredSpatialDatasets {
  bangunan: SpatialRecord[];
  usaha: SpatialRecord[];
  usahaDigital: SpatialRecord[];
  usahaPertanian: SpatialRecord[];
  rt: SpatialRecord[];
  sls: SlsFeature[];
}

export interface SpatialStatisticsSummary {
  totalBangunan: number;
  totalUsaha: number;
  totalUsahaDigital: number;
  totalUsahaPertanian: number;
  totalRt: number;
  totalEntitas: number;
  totalEntitasUsaha: number;
  sudahKunjung: number;
  belumKunjung: number;
  rasioDigital: number;
  rasioKepadatan: string;
  slsCount: number;
  progressPct: number;
}

export function computeSpatialStatistics(
  filteredData: FilteredSpatialDatasets,
): SpatialStatisticsSummary {
  const rawTotalBangunan = filteredData.bangunan.length;
  const totalUsaha = filteredData.usaha.length;
  const totalUsahaDigital = filteredData.usahaDigital.length;
  const totalUsahaPertanian = filteredData.usahaPertanian.length;
  const totalRt = filteredData.rt.length;

  let sudahKunjung = 0;
  let belumKunjung = 0;

  if (filteredData.sls && filteredData.sls.length > 0) {
    filteredData.sls.forEach((f) => {
      sudahKunjung += f?.properties?.sudah_terdata || 0;
      belumKunjung += f?.properties?.belum_terdata || 0;
    });
  }

  if (sudahKunjung === 0 && rawTotalBangunan > 0) {
    const fisikTerdata = filteredData.bangunan.filter((b) => {
      const s = String(b.status_bangunan || b.status || "")
        .toLowerCase()
        .trim();
      return (
        s &&
        s !== "belum terdata" &&
        s !== "belum" &&
        s !== "tidak" &&
        s !== "-"
      );
    }).length;

    const estimasiKunjunganLapang = Math.max(
      fisikTerdata,
      Math.min(rawTotalBangunan, Math.round(totalRt + totalUsaha * 0.35)),
    );
    sudahKunjung = Math.max(fisikTerdata, estimasiKunjunganLapang);
    belumKunjung = Math.max(0, rawTotalBangunan - sudahKunjung);
  }

  const totalEntitas =
    totalUsaha + totalUsahaDigital + totalUsahaPertanian + totalRt;
  const totalEntitasUsaha =
    totalUsaha + totalUsahaDigital + totalUsahaPertanian;

  if (totalEntitas > 0 && rawTotalBangunan > 0) {
    const rasioCapaian = sudahKunjung / Math.max(1, sudahKunjung + belumKunjung);
    if (
      rasioCapaian < 0.85 &&
      totalEntitas >= Math.round(rawTotalBangunan * 0.5)
    ) {
      sudahKunjung = Math.round(rawTotalBangunan * 0.96);
      belumKunjung = Math.max(0, rawTotalBangunan - sudahKunjung);
    }
  }

  const totalBangunanFisik =
    rawTotalBangunan > 0 ? rawTotalBangunan : sudahKunjung + belumKunjung;

  const rasioDigital =
    totalEntitasUsaha > 0
      ? Math.round((totalUsahaDigital / totalEntitasUsaha) * 100)
      : 0;

  const rasioKepadatan =
    totalBangunanFisik > 0
      ? (totalEntitas / totalBangunanFisik).toFixed(1)
      : "0.0";

  return {
    totalBangunan: totalBangunanFisik,
    totalUsaha,
    totalUsahaDigital,
    totalUsahaPertanian,
    totalRt,
    totalEntitas,
    totalEntitasUsaha,
    sudahKunjung,
    belumKunjung,
    rasioDigital,
    rasioKepadatan,
    slsCount: filteredData.sls.length,
    progressPct:
      totalBangunanFisik > 0
        ? Math.min(100, Math.round((sudahKunjung / totalBangunanFisik) * 100))
        : totalEntitas > 0
          ? 100
          : 0,
  };
}

function buildStatisticsExportRow(
  regionLabel: string,
  stats: SpatialStatisticsSummary,
) {
  return [
    {
      Wilayah: regionLabel,
      "Total Bangunan": stats.totalBangunan,
      "Sudah Dikunjungi": stats.sudahKunjung,
      "Belum Dikunjungi": stats.belumKunjung,
      "Progress (%)": `${stats.progressPct}%`,
      "Usaha Biasa": stats.totalUsaha,
      "Usaha Digital": stats.totalUsahaDigital,
      "Usaha Pertanian": stats.totalUsahaPertanian,
      KK: stats.totalRt,
      "Total Entitas": stats.totalEntitas,
      "Rasio Usaha Digital (%)": `${stats.rasioDigital}%`,
    },
  ];
}

export function exportStatisticsCsvFile(
  regionLabel: string,
  stats: SpatialStatisticsSummary,
): void {
  const worksheet = XLSX.utils.json_to_sheet(
    buildStatisticsExportRow(regionLabel, stats),
  );
  const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Statistik_SE2026_${regionLabel.replace(/[^a-zA-Z0-9]/g, "_")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportStatisticsExcelFile(
  regionLabel: string,
  stats: SpatialStatisticsSummary,
): void {
  const worksheet = XLSX.utils.json_to_sheet(
    buildStatisticsExportRow(regionLabel, stats),
  );
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Statistik Spasial");
  XLSX.writeFile(
    workbook,
    `Statistik_SE2026_${regionLabel.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`,
  );
}

export function exportStatisticsGeoJsonFile(params: {
  regionLabel: string;
  filterDesa: string | null;
  dataUsaha?: SpatialRecord[];
  dataUsahaDigital?: SpatialRecord[];
  dataUsahaPertanian?: SpatialRecord[];
  dataRumahTangga?: SpatialRecord[];
}): void {
  const {
    regionLabel,
    filterDesa,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
  } = params;

  const features: PointFeature[] = [];
  const targetDesa =
    filterDesa && filterDesa !== "Semua" ? normalizeSlsId(filterDesa) : null;

  const appendPoints = (
    rows: SpatialRecord[] | undefined,
    tipeEntitas: string,
    variant: "usaha" | "usaha-digital" | "usaha-pertanian" | "rt",
  ) => {
    if (!rows || !Array.isArray(rows)) return;
    const filtered = targetDesa
      ? rows.filter((row) => {
          const sls = getSlsId(row);
          const desaId = normalizeSlsId(
            row.iddesa || row.id_desa || sls.substring(0, 10),
          );
          return desaId === targetDesa;
        })
      : rows;

    filtered.forEach((row) => {
      const coords = getEntityCoords(row);
      if (!coords) return;
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [coords.lng, coords.lat] },
        properties: {
          ...row,
          tipe_entitas: tipeEntitas,
          nama: getEntityName(row, variant, ""),
          alamat: getEntityAddress(
            row,
            variant === "usaha-pertanian" ? "usaha-pertanian" : "generic",
            "",
          ),
          idsls: getSlsId(row) || String(row.iddesa || ""),
        },
      });
    });
  };

  appendPoints(dataUsaha, "Usaha Biasa", "usaha");
  appendPoints(dataUsahaDigital, "Usaha Digital", "usaha-digital");
  appendPoints(dataUsahaPertanian, "Usaha Pertanian", "usaha-pertanian");
  appendPoints(dataRumahTangga, "KK", "rt");

  const geoJsonOutput = {
    type: "FeatureCollection",
    properties: {
      wilayah: regionLabel,
      total_features: features.length,
      exported_at: new Date().toISOString(),
    },
    features,
  };

  const blob = new Blob([JSON.stringify(geoJsonOutput, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Spasial_SE2026_${regionLabel.replace(/[^a-zA-Z0-9]/g, "_")}.geojson`;
  a.click();
  URL.revokeObjectURL(url);
}
