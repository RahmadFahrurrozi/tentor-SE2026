import * as XLSX from "xlsx";
import {
  analyzeSlsCluster,
  type RawSpatialPoint,
  type SlsClusterSummary,
} from "@/features/analytics/utils/clusterDetector";
import {
  extractKecamatans,
  getSlsId,
  normalizeSlsId,
  parseSlsName,
  type ParsedSls,
} from "@/utils/slsHelper";
import type {
  SlsGeoJson,
  SpatialRecord,
  WilayahKecamatanManifest,
  WilayahManifest,
} from "@/types/spatial.types";

export interface SlsMetaEntry {
  slsName: string;
  desaName: string;
  kecName: string;
  dusunName: string;
  rtRw: string;
  idkec?: string;
}

export interface SpatialDatasetsInput {
  bangunan: SpatialRecord[];
  usaha: SpatialRecord[];
  usahaDigital: SpatialRecord[];
  usahaPertanian: SpatialRecord[];
  rumahTangga: SpatialRecord[];
  bangunanLainnya: SpatialRecord[];
}

export function buildDesaNameMap(
  wilayahManifest: WilayahManifest | null | undefined,
): Map<string, string> {
  const map = new Map<string, string>();
  extractKecamatans(wilayahManifest).forEach((k) => {
    mapDesaEntries(k, map);
  });
  return map;
}

export function buildKecDesaNameMap(kec: WilayahKecamatanManifest): Map<string, string> {
  const map = new Map<string, string>();
  mapDesaEntries(kec, map);
  return map;
}

function mapDesaEntries(
  kec: WilayahKecamatanManifest,
  target: Map<string, string>,
): void {
  if (!Array.isArray(kec.desa)) return;
  kec.desa.forEach((d) => {
    const id = normalizeSlsId(d.iddesa);
    const name = d.nama || d.nmdesa || "";
    if (id && name) {
      target.set(id, name);
      if (id.length >= 10) {
        target.set(id.substring(0, 10), name);
      }
    }
  });
}

export function buildSlsMetaMap(
  dataSls: SlsGeoJson | null | undefined,
  options: {
    desaNameMap: Map<string, string>;
    fallbackDesaNameMap?: Map<string, string>;
    fallbackKecName: string;
    fallbackIdkec?: string;
    parsedSlsMap?: Map<string, ParsedSls>;
    preferDisplayLabel?: boolean;
  },
): Map<string, SlsMetaEntry> {
  const map = new Map<string, SlsMetaEntry>();
  if (!dataSls?.features) return map;

  dataSls.features.forEach((f) => {
    const props = f.properties || {};
    const idslsRaw =
      props.idsls ||
      props.id_sls ||
      props.IDSLS ||
      props.kode_sls ||
      props.idsls_str;
    const key = normalizeSlsId(idslsRaw);
    if (!key) return;

    const rawSlsName = String(props.nmsls || props.nama_sls || props.nama || "");
    const parsed =
      options.parsedSlsMap?.get(key) || parseSlsName(rawSlsName, key);

    const fallbackLabel = options.preferDisplayLabel
      ? parsed.displayLabel || `${parsed.rtRw} (${parsed.dusun})`
      : `${parsed.rtRw} (${parsed.dusun})`;

    const slsName =
      rawSlsName && rawSlsName !== key ? rawSlsName : fallbackLabel;

    const iddesaRaw =
      props.iddesa ||
      props.id_desa ||
      (key.length >= 10 ? key.substring(0, 10) : "");
    const iddesa = normalizeSlsId(iddesaRaw);

    let desaName = String(
      props.nmdesa || props.desa || props.nama_desa || "",
    );
    if (!desaName && iddesa) {
      desaName =
        options.desaNameMap.get(iddesa) ||
        options.fallbackDesaNameMap?.get(iddesa) ||
        "";
    }

    const kecName = String(
      props.nmkec || props.kecamatan || props.nama_kec || options.fallbackKecName,
    );
    const idkec =
      options.fallbackIdkec ||
      String(props.idkec || props.id_kec || key.substring(0, 7) || "");

    const entry: SlsMetaEntry = {
      slsName,
      desaName,
      kecName,
      dusunName: parsed?.dusun || "",
      rtRw: parsed?.rtRw || "",
      idkec,
    };

    map.set(key, entry);
    if (key.length >= 14) {
      map.set(key.substring(0, 14), entry);
      if (key.length === 14) {
        map.set(`${key}00`, entry);
      }
    }
  });

  return map;
}

export function combineClusterPoints(
  datasets: SpatialDatasetsInput,
  predicate?: (item: SpatialRecord) => boolean,
): RawSpatialPoint[] {
  const combined: RawSpatialPoint[] = [];
  const pushGroup = (
    items: SpatialRecord[] | undefined,
    getCategory: (item: SpatialRecord) => string,
  ) => {
    (items || []).forEach((item) => {
      if (!predicate || predicate(item)) {
        combined.push({
          ...(item as RawSpatialPoint),
          kategori: getCategory(item),
        });
      }
    });
  };

  pushGroup(datasets.bangunan, (b) => String(b.status_bangunan || "Bangunan"));
  pushGroup(datasets.usaha, () => "Usaha Biasa");
  pushGroup(datasets.usahaDigital, () => "Usaha Digital");
  pushGroup(datasets.usahaPertanian, () => "Usaha Pertanian");
  pushGroup(datasets.rumahTangga, () => "Keluarga (KK)");
  pushGroup(datasets.bangunanLainnya, () => "Bangunan Lainnya");

  return combined;
}

export function summarizePointsBySls(params: {
  points: RawSpatialPoint[];
  dataSls?: SlsGeoJson | null;
  includeEmptySls?: boolean;
  slsMetaMap: Map<string, SlsMetaEntry>;
  desaNameMap: Map<string, string>;
  fallbackDesaNameMap?: Map<string, string>;
  kecName: string;
  idkec: string;
  epsMeters: number;
  minSamples: number;
  minClusterPercent: number;
}): SlsClusterSummary[] {
  const pointsBySls: Record<string, RawSpatialPoint[]> = {};

  params.points.forEach((pt) => {
    const rawId = getSlsId(pt) || pt.idsls_str || pt.idsls;
    const key = normalizeSlsId(rawId);
    if (!key) return;
    if (!pointsBySls[key]) pointsBySls[key] = [];
    pointsBySls[key].push(pt);
  });

  if (params.includeEmptySls && params.dataSls?.features) {
    params.dataSls.features.forEach((f) => {
      const idslsRaw =
        f.properties?.idsls ||
        f.properties?.id_sls ||
        f.properties?.IDSLS ||
        f.properties?.kode_sls;
      const key = normalizeSlsId(idslsRaw);
      if (key && !pointsBySls[key]) {
        pointsBySls[key] = [];
      }
    });
  }

  return Object.keys(pointsBySls).map((slsId) => {
    const pts = pointsBySls[slsId];
    let meta =
      params.slsMetaMap.get(slsId) ||
      (slsId.length >= 14
        ? params.slsMetaMap.get(slsId.substring(0, 14))
        : undefined) ||
      (slsId.length === 14 ? params.slsMetaMap.get(`${slsId}00`) : undefined);

    if (!meta) {
      const iddesa = slsId.length >= 10 ? slsId.substring(0, 10) : "";
      const nmdesa =
        params.desaNameMap.get(iddesa) ||
        params.fallbackDesaNameMap?.get(iddesa) ||
        "";
      const parsed = parseSlsName(`SLS ${slsId.slice(-4)}`, slsId);
      meta = {
        slsName: `${parsed.rtRw} (${parsed.dusun})`,
        desaName: nmdesa,
        kecName: params.kecName,
        dusunName: parsed.dusun || "",
        rtRw: parsed.rtRw || "",
        idkec: params.idkec,
      };
    }

    return analyzeSlsCluster(slsId, pts, meta, {
      epsMeters: params.epsMeters,
      minSamples: params.minSamples,
      minClusterPercent: params.minClusterPercent,
    });
  });
}

export function sortClusterSummaries(
  summaries: SlsClusterSummary[],
): SlsClusterSummary[] {
  return summaries.sort((a, b) => {
    if (a.status === "BERGEROMBOL" && b.status !== "BERGEROMBOL") return -1;
    if (a.status !== "BERGEROMBOL" && b.status === "BERGEROMBOL") return 1;
    if (b.titikBergerombol !== a.titikBergerombol) {
      return b.titikBergerombol - a.titikBergerombol;
    }
    return b.jumlahTitik - a.jumlahTitik;
  });
}

export function exportClusterExcelFile(
  activeSummaries: SlsClusterSummary[],
  desaNameMap: Map<string, string>,
  scope: "current_kecamatan" | "all_kabupaten",
): void {
  const slsRows = activeSummaries.map((s) => {
    const iddesa = s.idsls.length >= 10 ? s.idsls.substring(0, 10) : "";
    const desaDisplay = s.desaName || desaNameMap.get(iddesa) || "-";
    return {
      Kecamatan: s.kecName,
      "Desa / Kelurahan": desaDisplay,
      Dusun: s.dusunName || "-",
      "RT / RW": s.rtRw || "-",
      "Nama SLS": s.slsName,
      "ID SLS": s.idsls,
      "Total Titik": s.jumlahTitik,
      "Titik Bergerombol": s.titikBergerombol,
      "Titik Normal (Menyebar)": s.titikNoise,
      "Persentase Bergerombol (%)": `${s.persenBergerombol}%`,
      "Jumlah Kluster": s.jumlahCluster,
      "Kluster Terbesar": `${s.clusterTerbesar} titik`,
      Status: s.status,
    };
  });

  const pointRows: Array<Record<string, string | number>> = [];
  let no = 1;
  activeSummaries.forEach((s) => {
    const iddesa = s.idsls.length >= 10 ? s.idsls.substring(0, 10) : "";
    const desaDisplay = s.desaName || desaNameMap.get(iddesa) || "-";
    s.clusters.forEach((c) => {
      c.points.forEach((pt) => {
        pointRows.push({
          No: no++,
          Kecamatan: s.kecName,
          "Desa / Kelurahan": desaDisplay,
          Dusun: s.dusunName || "-",
          "RT / RW": s.rtRw || "-",
          "Nama SLS": s.slsName,
          "ID SLS": s.idsls,
          "Kelompok Kluster": `Kluster #${c.clusterId + 1} (${c.pointCount} titik)`,
          "ID Titik / Kuesioner": pt.id,
          "Kategori Entitas": pt.category,
          "Nama Usaha / Warga": pt.name,
          Alamat: pt.address,
          Status: pt.status,
          Latitude: pt.lat,
          Longitude: pt.lng,
        });
      });
    });
  });

  const wb = XLSX.utils.book_new();
  const wsSls = XLSX.utils.json_to_sheet(slsRows);
  const wsPoints = XLSX.utils.json_to_sheet(pointRows);

  XLSX.utils.book_append_sheet(wb, wsSls, "Rekap SLS Bergerombol");
  XLSX.utils.book_append_sheet(wb, wsPoints, "Detail Titik Bergerombol");

  const scopeLabel = scope === "all_kabupaten" ? "Se_Kabupaten" : "Kecamatan";
  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `Analisis_Titik_Bergerombol_DBSCAN_${scopeLabel}_${dateStr}.xlsx`,
  );
}

export function exportClusterCsvFile(
  activeSummaries: SlsClusterSummary[],
  desaNameMap: Map<string, string>,
  scope: "current_kecamatan" | "all_kabupaten",
): void {
  const pointRows: Array<Record<string, string | number>> = [];
  let no = 1;
  activeSummaries.forEach((s) => {
    const iddesa = s.idsls.length >= 10 ? s.idsls.substring(0, 10) : "";
    const desaDisplay = s.desaName || desaNameMap.get(iddesa) || "-";
    s.clusters.forEach((c) => {
      c.points.forEach((pt) => {
        pointRows.push({
          No: no++,
          Kecamatan: s.kecName,
          Desa: desaDisplay,
          Dusun: s.dusunName || "-",
          RT_RW: s.rtRw || "-",
          Nama_SLS: s.slsName,
          ID_SLS: s.idsls,
          Kluster_ID: c.clusterId + 1,
          ID_Titik: pt.id,
          Kategori: pt.category,
          Nama: pt.name,
          Alamat: pt.address,
          Latitude: pt.lat,
          Longitude: pt.lng,
        });
      });
    });
  });

  const ws = XLSX.utils.json_to_sheet(pointRows);
  const csvContent = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  const scopeLabel = scope === "all_kabupaten" ? "Se_Kabupaten" : "Kecamatan";
  const dateStr = new Date().toISOString().slice(0, 10);
  link.download = `Detail_Titik_Bergerombol_${scopeLabel}_${dateStr}.csv`;
  link.click();
}
