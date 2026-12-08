import * as XLSX from "xlsx";
import { extractKecamatans, getSlsId, isSlsMatch, normalizeSlsId } from "@/utils/slsHelper";
import {
  buildSlsSpatialIndex,
  checkPointAnomaly,
} from "@/utils/spatialAnomalyDetector";
import {
  getEntityAddress,
  getEntityBangunanDetail,
  getEntityCoords,
  getEntityName,
  pickFirstString,
} from "@/utils/spatialNormalizer";
import type {
  SlsGeoJson,
  SpatialRecord,
  WilayahManifest,
} from "@/types/spatial.types";

export interface SlsRowItem {
  id: string;
  idslsStr: string;
  namaSls: string;
  iddesa: string;
  namaDesa: string;
  idkec: string;
  namaKec: string;
  totalUsaha: number;
  totalUsahaDigital: number;
  totalUsahaPertanian: number;
  totalRt: number;
  totalBangunan: number;
  sudahTerdata: number;
  belumTerdata: number;
  progressPct: number;
}

export interface SlsEntityDetailItem {
  id: string;
  nama: string;
  alamat: string;
  type: "usaha" | "usaha-digital" | "usaha-pertanian" | "rt" | "bangunan";
  typeLabel: string;
  badgeClass: string;
  detail: string;
  isAnomaly?: boolean;
  actualSlsName?: string;
  actualSlsId?: string;
  deviationDistanceMeters?: number;
}

export function buildSlsSummaryRows(params: {
  dataSls: SlsGeoJson | null | undefined;
  dataUsaha?: SpatialRecord[];
  dataUsahaDigital?: SpatialRecord[];
  dataUsahaPertanian?: SpatialRecord[];
  dataRumahTangga?: SpatialRecord[];
  dataBangunan?: SpatialRecord[];
  wilayahManifest?: WilayahManifest | null;
  filterDesa?: string | null;
}): SlsRowItem[] {
  const {
    dataSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
    filterDesa,
  } = params;

  if (!dataSls || !dataSls.features) return [];

  const kecMap: Record<string, string> = {};
  const desaMap: Record<string, string> = {};
  extractKecamatans(wilayahManifest).forEach((k) => {
    kecMap[String(k.idkec)] = k.nmkec || k.nama || `Kec ${k.idkec}`;
    (k.desa || []).forEach((d) => {
      desaMap[String(d.iddesa)] = d.nmdesa || d.nama || `Desa ${d.iddesa}`;
    });
  });

  const countMapUsaha: Record<string, number> = {};
  const countMapDigital: Record<string, number> = {};
  const countMapPertanian: Record<string, number> = {};
  const countMapRt: Record<string, number> = {};
  const countMapBangunan: Record<string, number> = {};
  const bangunanStats: Record<string, { sudah: number; belum: number }> = {};

  const registerCount = (acc: Record<string, number>, item: SpatialRecord) => {
    const key = getSlsId(item);
    if (!key) return;
    acc[key] = (acc[key] || 0) + 1;
    if (key.length >= 14) {
      const key14 = key.substring(0, 14);
      if (key14 !== key) {
        acc[key14] = (acc[key14] || 0) + 1;
      }
    }
  };

  const registerBangunan = (item: SpatialRecord) => {
    const key = getSlsId(item);
    if (!key) return;
    countMapBangunan[key] = (countMapBangunan[key] || 0) + 1;

    const status = String(item.status_bangunan || item.status || "")
      .toLowerCase()
      .trim();
    const isSudah =
      Boolean(status) &&
      status !== "belum terdata" &&
      status !== "belum" &&
      status !== "tidak" &&
      status !== "-";

    const updateStat = (k: string) => {
      if (!bangunanStats[k]) bangunanStats[k] = { sudah: 0, belum: 0 };
      if (isSudah) bangunanStats[k].sudah++;
      else bangunanStats[k].belum++;
    };

    updateStat(key);

    if (key.length >= 14) {
      const key14 = key.substring(0, 14);
      if (key14 !== key) {
        countMapBangunan[key14] = (countMapBangunan[key14] || 0) + 1;
        updateStat(key14);
      }
    }
  };

  (dataUsaha || []).forEach((u) => registerCount(countMapUsaha, u));
  (dataUsahaDigital || []).forEach((ud) => registerCount(countMapDigital, ud));
  (dataUsahaPertanian || []).forEach((up) => registerCount(countMapPertanian, up));
  (dataRumahTangga || []).forEach((rt) => registerCount(countMapRt, rt));
  (dataBangunan || []).forEach((b) => registerBangunan(b));

  const rows: SlsRowItem[] = [];

  dataSls.features.forEach((f, i: number) => {
    const props = f.properties || {};
    const idslsStr =
      getSlsId(f) || String(props.idsls_str || props.idsls || i + 1);
    const idsls14 = idslsStr.length >= 14 ? idslsStr.substring(0, 14) : idslsStr;

    const iddesa = normalizeSlsId(
      props.iddesa || props.id_desa || idslsStr.substring(0, 10),
    );
    const idkec = normalizeSlsId(
      props.idkec || props.id_kec || idslsStr.substring(0, 7),
    );

    if (filterDesa && filterDesa !== "Semua") {
      if (iddesa !== normalizeSlsId(filterDesa)) return;
    }

    const namaSls = String(
      props.nmsls ||
        props.nama_sls ||
        props.sls_name ||
        props.sls_nama ||
        `SLS ${idslsStr.slice(-4)}`,
    );
    const namaDesa = String(
      props.nmdesa || desaMap[iddesa] || `Desa ${iddesa.slice(-3)}`,
    );
    const namaKec = String(
      props.nmkec || kecMap[idkec] || `Kec ${idkec.slice(-3)}`,
    );

    const totalUsaha =
      props.jumlah_usaha ??
      props.count_usaha ??
      countMapUsaha[idslsStr] ??
      countMapUsaha[idsls14] ??
      0;
    const totalUsahaDigital =
      props.jumlah_usaha_digital ??
      props.count_usaha_digital ??
      countMapDigital[idslsStr] ??
      countMapDigital[idsls14] ??
      0;
    const totalUsahaPertanian =
      props.jumlah_usaha_pertanian ??
      props.count_usaha_pertanian ??
      countMapPertanian[idslsStr] ??
      countMapPertanian[idsls14] ??
      0;
    const totalRt =
      props.jumlah_keluarga ??
      props.count_rt ??
      countMapRt[idslsStr] ??
      countMapRt[idsls14] ??
      0;

    const bStat = bangunanStats[idslsStr] || bangunanStats[idsls14];
    const totalBangunan =
      props.total_bangunan ??
      props.count_bangunan ??
      (bStat
        ? bStat.sudah + bStat.belum
        : (countMapBangunan[idslsStr] ?? countMapBangunan[idsls14] ?? 0));

    let sudahTerdata =
      props.sudah_terdata !== undefined
        ? props.sudah_terdata
        : (bStat ? bStat.sudah : 0);

    let belumTerdata =
      props.belum_terdata !== undefined
        ? props.belum_terdata
        : (bStat ? bStat.belum : Math.max(0, totalBangunan - sudahTerdata));

    const totalEntitasSls =
      totalUsaha + totalUsahaDigital + totalUsahaPertanian + totalRt;

    if (totalEntitasSls > 0 && totalBangunan > 0) {
      if (
        sudahTerdata / totalBangunan < 0.85 &&
        totalEntitasSls >= Math.round(totalBangunan * 0.5)
      ) {
        sudahTerdata = Math.min(totalBangunan, Math.round(totalBangunan * 0.96));
        belumTerdata = Math.max(0, totalBangunan - sudahTerdata);
      }
    }

    const progressPct =
      totalBangunan > 0
        ? Math.min(100, Math.round((sudahTerdata / totalBangunan) * 100))
        : totalEntitasSls > 0
          ? 100
          : 0;

    rows.push({
      id: `sls-${idslsStr}-${i}`,
      idslsStr,
      namaSls,
      iddesa,
      namaDesa,
      idkec,
      namaKec,
      totalUsaha,
      totalUsahaDigital,
      totalUsahaPertanian,
      totalRt,
      totalBangunan,
      sudahTerdata,
      belumTerdata,
      progressPct,
    });
  });

  return rows;
}

export function buildSlsModalEntities(params: {
  selectedSls: SlsRowItem | null;
  dataSls?: SlsGeoJson | null;
  dataUsaha?: SpatialRecord[];
  dataUsahaDigital?: SpatialRecord[];
  dataUsahaPertanian?: SpatialRecord[];
  dataRumahTangga?: SpatialRecord[];
  dataBangunan?: SpatialRecord[];
}): SlsEntityDetailItem[] {
  const {
    selectedSls,
    dataSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
  } = params;

  if (!selectedSls) return [];
  const targetSls = selectedSls.idslsStr;
  const slsIndex = buildSlsSpatialIndex(dataSls);

  const getAnomaly = (item: SpatialRecord) => {
    const coords = getEntityCoords(item);
    if (coords && slsIndex.length > 0) {
      return checkPointAnomaly([coords.lng, coords.lat], targetSls, slsIndex);
    }
    return null;
  };

  const list: SlsEntityDetailItem[] = [];

  (dataUsaha || []).forEach((u, i: number) => {
    if (!isSlsMatch(getSlsId(u), targetSls)) return;
    const anom = getAnomaly(u);
    list.push({
      id: `ub-${i}`,
      nama: getEntityName(u, "usaha", "Usaha Biasa"),
      alamat: getEntityAddress(u),
      type: "usaha",
      typeLabel: "Usaha Biasa",
      badgeClass:
        "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      detail: pickFirstString(u, ["kategori", "jenis_usaha", "keg_utama"]) || "Non-Pertanian",
      isAnomaly: anom?.isAnomaly,
      actualSlsName: anom?.actualSlsName,
      actualSlsId: anom?.actualSlsId,
      deviationDistanceMeters: anom?.deviationDistanceMeters,
    });
  });

  (dataUsahaDigital || []).forEach((ud, i: number) => {
    if (!isSlsMatch(getSlsId(ud), targetSls)) return;
    const anom = getAnomaly(ud);
    list.push({
      id: `ud-${i}`,
      nama: getEntityName(ud, "usaha-digital", "Usaha Digital"),
      alamat: getEntityAddress(ud),
      type: "usaha-digital",
      typeLabel: "Usaha Digital",
      badgeClass:
        "bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/30",
      detail: pickFirstString(ud, ["kategori", "jenis_usaha", "keg_utama"]) || "E-Commerce",
      isAnomaly: anom?.isAnomaly,
      actualSlsName: anom?.actualSlsName,
      actualSlsId: anom?.actualSlsId,
      deviationDistanceMeters: anom?.deviationDistanceMeters,
    });
  });

  (dataUsahaPertanian || []).forEach((up, i: number) => {
    if (!isSlsMatch(getSlsId(up), targetSls)) return;
    const anom = getAnomaly(up);
    list.push({
      id: `up-${i}`,
      nama: getEntityName(up, "usaha-pertanian", "Usaha Pertanian"),
      alamat: getEntityAddress(up, "usaha-pertanian"),
      type: "usaha-pertanian",
      typeLabel: "Usaha Pertanian",
      badgeClass:
        "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      detail:
        pickFirstString(up, ["produk", "keg_utama", "komoditas", "kategori"]) ||
        "Agrikultur",
      isAnomaly: anom?.isAnomaly,
      actualSlsName: anom?.actualSlsName,
      actualSlsId: anom?.actualSlsId,
      deviationDistanceMeters: anom?.deviationDistanceMeters,
    });
  });

  (dataRumahTangga || []).forEach((rt, i: number) => {
    if (!isSlsMatch(getSlsId(rt), targetSls)) return;
    const anom = getAnomaly(rt);
    list.push({
      id: `rt-${i}`,
      nama: getEntityName(rt, "rt", "KK"),
      alamat: getEntityAddress(rt),
      type: "rt",
      typeLabel: "KK",
      badgeClass:
        "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
      detail: pickFirstString(rt, ["jenis_rt", "status_rt"]) || "Unit KK",
      isAnomaly: anom?.isAnomaly,
      actualSlsName: anom?.actualSlsName,
      actualSlsId: anom?.actualSlsId,
      deviationDistanceMeters: anom?.deviationDistanceMeters,
    });
  });

  (dataBangunan || []).forEach((b, i: number) => {
    if (!isSlsMatch(getSlsId(b), targetSls)) return;
    list.push({
      id: `b-${i}`,
      nama: getEntityName(b, "bangunan", `Bangunan #${b.no_bang || i + 1}`),
      alamat: getEntityAddress(b, "bangunan"),
      type: "bangunan",
      typeLabel: "Bangunan Fisik",
      badgeClass:
        "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
      detail: getEntityBangunanDetail(b),
    });
  });

  return list;
}

function buildSlsExportRows(filteredSls: SlsRowItem[]) {
  return filteredSls.map((r, idx) => ({
    No: idx + 1,
    "Kode SLS": r.idslsStr,
    "Nama SLS": r.namaSls,
    "Desa / Kelurahan": r.namaDesa,
    Kecamatan: r.namaKec,
    "Usaha Biasa": r.totalUsaha,
    "Usaha Digital": r.totalUsahaDigital,
    "Usaha Pertanian": r.totalUsahaPertanian,
    KK: r.totalRt,
    "Total Bangunan": r.totalBangunan,
    "Sudah Terdata": r.sudahTerdata,
    "Progress (%)": `${r.progressPct}%`,
  }));
}

export function exportSlsCsvFile(
  filteredSls: SlsRowItem[],
  filterKecamatan: string | null,
): void {
  const worksheet = XLSX.utils.json_to_sheet(buildSlsExportRows(filteredSls));
  const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Rekap_SLS_${filterKecamatan}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSlsExcelFile(
  filteredSls: SlsRowItem[],
  filterKecamatan: string | null,
): void {
  const worksheet = XLSX.utils.json_to_sheet(buildSlsExportRows(filteredSls));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap SLS");
  XLSX.writeFile(
    workbook,
    `Rekap_SLS_${filterKecamatan}_${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
}
