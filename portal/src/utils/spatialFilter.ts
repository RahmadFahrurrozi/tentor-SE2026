import type { SpatialRecord } from "@/types/spatial.types";
import { isSlsMatch, normalizeSlsId, type ParsedSls } from "@/utils/slsHelper";
import { getRecordRegionIds } from "@/utils/spatialNormalizer";

export interface RegionFilterCriteria {
  filterKecamatan?: string | null;
  filterDesa?: string | null;
  filterDusun?: string | null;
  filterSls?: string | null;
}

export function matchesWilayahFilter(
  item:
    | SpatialRecord
    | { properties?: Record<string, unknown>; iddesa?: unknown; id_desa?: unknown },
  filters: RegionFilterCriteria,
  parsedSlsMap: Map<string, ParsedSls>,
): boolean {
  if (!item) return false;
  const { idslsStr, iddesa, idkec } = getRecordRegionIds(item);

  if (filters.filterKecamatan && filters.filterKecamatan !== "Semua") {
    if (idkec !== normalizeSlsId(filters.filterKecamatan)) return false;
  }

  if (filters.filterDesa && filters.filterDesa !== "Semua") {
    if (iddesa !== normalizeSlsId(filters.filterDesa)) return false;
  }

  if (filters.filterSls && filters.filterSls !== "Semua") {
    if (!isSlsMatch(idslsStr, filters.filterSls)) return false;
  }

  if (filters.filterDusun && filters.filterDusun !== "Semua") {
    const parsed =
      parsedSlsMap.get(idslsStr) ||
      (idslsStr.length >= 14
        ? parsedSlsMap.get(idslsStr.substring(0, 14))
        : undefined);
    if (!parsed || parsed.dusun !== filters.filterDusun) return false;
  }

  return true;
}
