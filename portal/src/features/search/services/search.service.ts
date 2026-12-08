import { spatialService, type SpatialChunksResponse } from "@/services/spatial.service";
import { extractDusunAndSlsList, getSlsId, normalizeSlsId } from "@/utils/slsHelper";
import {
  buildSlsSpatialIndex,
  checkPointAnomaly,
} from "@/utils/spatialAnomalyDetector";
import {
  getEntityAddress,
  getEntityBangunanDetail,
  getEntityCoords,
  getEntityName,
  getRecordRegionIds,
  pickFirstString,
} from "@/utils/spatialNormalizer";
import type { SlsFeature, SlsGeoJson, SpatialRecord } from "@/types/spatial.types";

export type SearchEntityCategory =
  | "all"
  | "usaha"
  | "usaha-digital"
  | "usaha-pertanian"
  | "rt"
  | "bangunan";

export interface SearchEntityResult {
  id: string;
  nama: string;
  alamat: string;
  detail: string;
  category: Exclude<SearchEntityCategory, "all">;
  categoryLabel: string;
  dotColor: string;
  idkec: string;
  iddesa: string;
  idsls: string;
  kecName: string;
  desaName: string;
  dusun: string;
  rtRw: string;
  lat: number | null;
  lng: number | null;
  hasCoords: boolean;
  isOutsideSls: boolean;
  actualSlsName?: string;
  deviationDistanceMeters?: number;
}

export interface SearchDatasetResponse {
  results: SearchEntityResult[];
  slsGeoJson: SlsGeoJson | null;
}

export interface SearchQueryParams {
  kecIds: Array<{ idkec: string; kecName: string }>;
  desaNameMap?: Record<string, string>;
  selectedKabupaten: string;
  activeDatasetVersion: string;
  onProgress?: (current: number, total: number, kecName: string) => void;
}

function buildDesaNameMapFromSls(sls: SlsGeoJson | null | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  (sls?.features || []).forEach((f) => {
    const props = (f.properties || {}) as Record<string, unknown>;
    const idsls = normalizeSlsId(props.idsls_str || props.idsls || props.id_sls);
    const iddesa = normalizeSlsId(props.iddesa || props.id_desa || idsls.substring(0, 10));
    const nmdesa = pickFirstString(props, ["nmdesa", "nama_desa", "desa"]);
    if (iddesa && nmdesa && !map[iddesa]) {
      map[iddesa] = nmdesa;
    }
  });
  return map;
}

function mapChunksToSearchResults(
  chunks: SpatialChunksResponse,
  idkec: string,
  kecName: string,
  desaNameMap: Record<string, string>,
): SearchEntityResult[] {
  const results: SearchEntityResult[] = [];
  const { parsedSlsMap } = extractDusunAndSlsList(chunks.sls, null, null);
  const slsDesaNames = buildDesaNameMapFromSls(chunks.sls);
  const slsSpatialIndex = buildSlsSpatialIndex(chunks.sls);

  const appendGroup = (
    rows: SpatialRecord[] | undefined,
    category: Exclude<SearchEntityCategory, "all">,
    categoryLabel: string,
    dotColor: string,
    fallbackName: string,
    extractDetail: (row: SpatialRecord) => string,
  ) => {
    (rows || []).forEach((row, i) => {
      const regionIds = getRecordRegionIds(row);
      const coords = getEntityCoords(row);
      const idsls = getSlsId(row) || regionIds.idslsStr;
      const normalizedDesa = normalizeSlsId(regionIds.iddesa || idsls.substring(0, 10));
      const parsedSls =
        parsedSlsMap.get(idsls) ||
        (idsls.length >= 14 ? parsedSlsMap.get(idsls.substring(0, 14)) : undefined);
      const desaName =
        desaNameMap[normalizedDesa] ||
        slsDesaNames[normalizedDesa] ||
        pickFirstString(row, ["nmdesa", "nama_desa", "desa"]) ||
        "";

      const anomaly =
        coords && slsSpatialIndex.length > 0
          ? checkPointAnomaly([coords.lng, coords.lat], idsls, slsSpatialIndex)
          : null;

      results.push({
        id: `${category}-${idkec}-${i}-${row.id || idsls || i}`,
        nama: getEntityName(
          row,
          category === "usaha-pertanian"
            ? "usaha-pertanian"
            : category === "rt"
              ? "rt"
              : category === "bangunan"
                ? "bangunan"
                : category === "usaha-digital"
                  ? "usaha-digital"
                  : "usaha",
          fallbackName,
        ),
        alamat: getEntityAddress(
          row,
          category === "usaha-pertanian"
            ? "usaha-pertanian"
            : category === "bangunan"
              ? "bangunan"
              : "generic",
        ),
        detail: extractDetail(row),
        category,
        categoryLabel,
        dotColor,
        idkec: regionIds.idkec || idkec,
        iddesa: normalizedDesa,
        idsls,
        kecName,
        desaName,
        dusun: parsedSls?.dusun || "",
        rtRw: parsedSls?.rtRw || "",
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        hasCoords: coords !== null,
        isOutsideSls: Boolean(anomaly?.isAnomaly),
        actualSlsName: anomaly?.actualSlsName,
        deviationDistanceMeters: anomaly?.deviationDistanceMeters,
      });
    });
  };

  appendGroup(
    chunks.usaha,
    "usaha",
    "Usaha Biasa",
    "bg-amber-500",
    "Usaha Biasa",
    (r) => pickFirstString(r, ["kategori", "jenis_usaha", "keg_utama"]) || "Non-Pertanian",
  );
  appendGroup(
    chunks.usahaDigital,
    "usaha-digital",
    "Usaha Digital",
    "bg-pink-500",
    "Usaha Digital",
    (r) => pickFirstString(r, ["kategori", "keg_utama"]) || "E-Commerce / Online",
  );
  appendGroup(
    chunks.usahaPertanian,
    "usaha-pertanian",
    "Usaha Pertanian",
    "bg-emerald-500",
    "Usaha Pertanian",
    (r) => pickFirstString(r, ["produk", "keg_utama", "komoditas", "jenis_usaha"]) || "Agrikultur",
  );
  appendGroup(
    chunks.rumahTangga,
    "rt",
    "Keluarga (KK)",
    "bg-blue-500",
    "KK",
    (r) => pickFirstString(r, ["jenis_rt", "status_rt"]) || "Unit KK",
  );

  const bangunanList =
    chunks.bangunan && chunks.bangunan.length > 0
      ? chunks.bangunan
      : chunks.bangunanLainnya;
  appendGroup(
    bangunanList,
    "bangunan",
    "Bangunan",
    "bg-violet-500",
    "Bangunan",
    (r) => getEntityBangunanDetail(r),
  );

  return results;
}

export const searchService = {
  async loadSearchDataset({
    kecIds,
    desaNameMap = {},
    selectedKabupaten,
    activeDatasetVersion,
    onProgress,
  }: SearchQueryParams): Promise<SearchDatasetResponse> {
    const allResults: SearchEntityResult[] = [];
    const allSlsFeatures: SlsFeature[] = [];

    for (let i = 0; i < kecIds.length; i++) {
      const { idkec, kecName } = kecIds[i];
      onProgress?.(i + 1, kecIds.length, kecName);

      const chunks = await spatialService.getKecamatanChunks({
        kecId: idkec,
        selectedKabupaten,
        activeDatasetVersion,
      });

      if (chunks.sls?.features?.length) {
        allSlsFeatures.push(...chunks.sls.features);
      }

      allResults.push(
        ...mapChunksToSearchResults(chunks, idkec, kecName, desaNameMap),
      );
    }

    return {
      results: allResults,
      slsGeoJson:
        allSlsFeatures.length > 0
          ? { type: "FeatureCollection", features: allSlsFeatures }
          : null,
    };
  },
};
