import { supabase } from "@/lib/supabase";
import {
  DEFAULT_KABUPATEN_ID,
  REGIONS,
  isRegionEnabled,
} from "@/config/regionConfig";
import { assignSlsToPoints } from "@/utils/dataProcessing";
import { DATASET_VERSION } from "@/store/mapStore";
import type {
  AssignmentSummary,
  BoundaryGeoJson,
  SlsGeoJson,
  SpatialRecord,
  WilayahManifest,
} from "@/types/spatial.types";

export interface SpatialChunkParams {
  kecId: string;
  selectedKabupaten: string;
  activeDatasetVersion: string;
}

export interface SpatialChunksResponse {
  usaha: SpatialRecord[];
  usahaDigital: SpatialRecord[];
  usahaPertanian: SpatialRecord[];
  rumahTangga: SpatialRecord[];
  bangunan: SpatialRecord[];
  bangunanLainnya: SpatialRecord[];
  sls: SlsGeoJson | null;
}

export interface DatasetCountsByKecamatan {
  usaha: Record<string, number>;
  usahaDigital: Record<string, number>;
  usahaPertanian: Record<string, number>;
  rumahTangga: Record<string, number>;
  bangunan: Record<string, number>;
}

const DEFAULT_PRELIST_BUCKET = "spatial-chunks";
const SE2026_BUCKET = "spatial-chunks-se2026";
const STATIC_DATA_BUCKET = "spatial-data";

export function resolvePrimaryChunkBucket(
  selectedKabupaten: string,
  activeDatasetVersion: string,
): string {
  const safeKab = isRegionEnabled(selectedKabupaten)
    ? selectedKabupaten
    : DEFAULT_KABUPATEN_ID;
  const region = REGIONS[safeKab] || REGIONS[DEFAULT_KABUPATEN_ID];
  if (
    safeKab === DEFAULT_KABUPATEN_ID &&
    activeDatasetVersion !== DATASET_VERSION.SE2026
  ) {
    return DEFAULT_PRELIST_BUCKET;
  }
  return region.bucketName;
}

function getStoragePublicUrl(bucketName: string, path: string): string {
  const { data } = supabase.storage.from(bucketName).getPublicUrl(path);
  return data.publicUrl;
}

async function fetchJsonSafe<T>(bucketName: string, path: string): Promise<T | null> {
  try {
    const res = await fetch(getStoragePublicUrl(bucketName, path));
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchCountManifestSafe(
  bucketName: string,
  dataset: string,
): Promise<Record<string, number>> {
  const json = await fetchJsonSafe<Record<string, unknown>>(
    bucketName,
    `${dataset}/_manifest.json`,
  );
  if (!json) return {};

  // Beberapa manifest memakai format nested { kecamatan: { "3510010": 123 } } atau flat { "3510010": 123 }
  const source =
    typeof json.kecamatan === "object" && json.kecamatan !== null
      ? (json.kecamatan as Record<string, unknown>)
      : json;

  const result: Record<string, number> = {};
  Object.entries(source).forEach(([k, v]) => {
    if (typeof v === "number") {
      result[k] = v;
    }
  });
  return result;
}

async function fetchChunkRecords(
  bucketName: string,
  dataset: string,
  kecId: string,
): Promise<SpatialRecord[]> {
  const json = await fetchJsonSafe<{ data?: SpatialRecord[] } | SpatialRecord[]>(
    bucketName,
    `${dataset}/kec_${kecId}.json`,
  );
  if (!json) return [];
  return Array.isArray(json) ? json : json.data || [];
}

export const spatialService = {
  getStoragePublicUrl,

  async getWilayahManifest(
    selectedKabupaten: string,
    activeDatasetVersion: string,
  ): Promise<WilayahManifest> {
    if (!isRegionEnabled(selectedKabupaten)) {
      return { total_kecamatan: 0, kecamatan: [] };
    }

    const region = REGIONS[selectedKabupaten] || REGIONS[DEFAULT_KABUPATEN_ID];
    const primaryBucket = resolvePrimaryChunkBucket(
      selectedKabupaten,
      activeDatasetVersion,
    );

    const manifest =
      (await fetchJsonSafe<WilayahManifest>(primaryBucket, "wilayah_manifest.json")) ??
      (selectedKabupaten === DEFAULT_KABUPATEN_ID && primaryBucket !== DEFAULT_PRELIST_BUCKET
        ? await fetchJsonSafe<WilayahManifest>(DEFAULT_PRELIST_BUCKET, "wilayah_manifest.json")
        : null);

    if (!manifest) {
      throw new Error(`Gagal mengambil manifest wilayah untuk ${region.name}`);
    }
    return manifest;
  },

  async getDatasetCountsManifest(
    selectedKabupaten: string,
    activeDatasetVersion: string,
  ): Promise<DatasetCountsByKecamatan> {
    if (!isRegionEnabled(selectedKabupaten)) {
      return {
        usaha: {},
        usahaDigital: {},
        usahaPertanian: {},
        rumahTangga: {},
        bangunan: {},
      };
    }

    const primaryBucket = resolvePrimaryChunkBucket(
      selectedKabupaten,
      activeDatasetVersion,
    );

    const [usaha, usahaDigital, usahaPertanian, rumahTangga, bangunan] =
      await Promise.all([
        fetchCountManifestSafe(primaryBucket, "usaha"),
        fetchCountManifestSafe(primaryBucket, "usaha_digital"),
        fetchCountManifestSafe(primaryBucket, "usaha_pertanian"),
        fetchCountManifestSafe(primaryBucket, "rumah_tangga"),
        fetchCountManifestSafe(primaryBucket, "bangunan"),
      ]);

    return {
      usaha,
      usahaDigital,
      usahaPertanian,
      rumahTangga,
      bangunan,
    };
  },

  async getKabupatenBoundary(
    selectedKabupaten: string,
  ): Promise<BoundaryGeoJson | null> {
    if (!isRegionEnabled(selectedKabupaten)) return null;

    if (selectedKabupaten === DEFAULT_KABUPATEN_ID) {
      return fetchJsonSafe<BoundaryGeoJson>(
        STATIC_DATA_BUCKET,
        "peta-kabupaten-banyuwangi.geojson",
      );
    }

    return null;
  },

  async getDesaBoundary(
    selectedKabupaten: string,
  ): Promise<BoundaryGeoJson | null> {
    if (!isRegionEnabled(selectedKabupaten)) return null;

    if (selectedKabupaten === DEFAULT_KABUPATEN_ID) {
      return fetchJsonSafe<BoundaryGeoJson>(STATIC_DATA_BUCKET, "regions.json");
    }

    return null;
  },

  async getUserAssignments(userId: string): Promise<AssignmentSummary[]> {
    const { data, error } = await supabase
      .from("assignments")
      .select("idkec, iddesa")
      .eq("user_id", userId);

    if (error) throw error;
    return (data || []) as AssignmentSummary[];
  },

  async uploadRawSpatialFile(targetFileName: string, file: File): Promise<void> {
    const { error } = await supabase.storage
      .from(STATIC_DATA_BUCKET)
      .upload(targetFileName, file, {
        cacheControl: "3600",
        upsert: true,
      });

    if (error) throw error;
  },

  async getKecamatanChunks({
    kecId,
    selectedKabupaten,
    activeDatasetVersion,
  }: SpatialChunkParams): Promise<SpatialChunksResponse> {
    if (!isRegionEnabled(selectedKabupaten)) {
      return {
        usaha: [],
        usahaDigital: [],
        usahaPertanian: [],
        rumahTangga: [],
        bangunan: [],
        bangunanLainnya: [],
        sls: null,
      };
    }

    const primaryBucket = resolvePrimaryChunkBucket(
      selectedKabupaten,
      activeDatasetVersion,
    );

    const fetchSlsChunkSafe = async (): Promise<SlsGeoJson | null> => {
      const path = `sls/kec_${kecId}.json`;
      const primary = await fetchJsonSafe<SlsGeoJson>(primaryBucket, path);
      if (primary) return primary;

      if (
        selectedKabupaten === DEFAULT_KABUPATEN_ID &&
        activeDatasetVersion === DATASET_VERSION.SE2026
      ) {
        return fetchJsonSafe<SlsGeoJson>(DEFAULT_PRELIST_BUCKET, path);
      }
      return null;
    };

    const [
      usaha,
      usahaDigital,
      usahaPertanianRaw,
      rumahTangga,
      bangunan,
      bangunanLainnya,
      sls,
    ] = await Promise.all([
      fetchChunkRecords(primaryBucket, "usaha", kecId),
      fetchChunkRecords(primaryBucket, "usaha_digital", kecId),
      fetchChunkRecords(primaryBucket, "usaha_pertanian", kecId),
      fetchChunkRecords(primaryBucket, "rumah_tangga", kecId),
      selectedKabupaten === DEFAULT_KABUPATEN_ID
        ? fetchChunkRecords(DEFAULT_PRELIST_BUCKET, "bangunan", kecId)
        : Promise.resolve([]),
      selectedKabupaten === DEFAULT_KABUPATEN_ID
        ? activeDatasetVersion === DATASET_VERSION.SE2026
          ? fetchChunkRecords(SE2026_BUCKET, "bangunan", kecId)
          : Promise.resolve([])
        : fetchChunkRecords(primaryBucket, "bangunan", kecId),
      fetchSlsChunkSafe(),
    ]);

    const usahaPertanian = assignSlsToPoints(usahaPertanianRaw, sls);
    return {
      usaha,
      usahaDigital,
      usahaPertanian,
      rumahTangga,
      bangunan,
      bangunanLainnya,
      sls,
    };
  },
};
