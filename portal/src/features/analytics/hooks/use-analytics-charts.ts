import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useMapStore } from "@/store/mapStore";
import { spatialService } from "@/services/spatial.service";
import { buildSlsSummaryRows } from "@/features/analytics/utils/slsAggregator";
import { useKecamatanComparison } from "@/features/analytics/hooks/use-kecamatan-comparison";
import { REGIONS } from "@/config/regionConfig";
import type { SpatialStatisticsSummary } from "@/features/analytics/utils/statisticsAggregator";
import type { SpatialDataResult } from "@/types/spatial.types";
import type { EntityTotalsSnapshot } from "../utils/chartTransforms";

function sumRecordValues(map: Record<string, number> | undefined): number {
  if (!map) return 0;
  return Object.values(map).reduce((acc, v) => acc + (Number(v) || 0), 0);
}

export function useAnalyticsCharts(
  spatialData: Partial<SpatialDataResult>,
  stats: SpatialStatisticsSummary,
) {
  const selectedKabupaten = useMapStore((s) => s.selectedKabupaten);
  const filterKecamatan = useMapStore((s) => s.filterKecamatan);
  const filterDesa = useMapStore((s) => s.filterDesa);
  const hasPrelist = REGIONS[selectedKabupaten]?.hasPrelist ?? false;

  const { processedData: kecamatanData } = useKecamatanComparison(spatialData);
  const {
    dataSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
  } = spatialData;

  const prelistManifestQuery = useQuery({
    queryKey: ["dataset-counts-manifest", selectedKabupaten, "prelist"],
    queryFn: () =>
      spatialService.getDatasetCountsManifest(selectedKabupaten, "prelist"),
    enabled: hasPrelist,
    staleTime: 1000 * 60 * 60,
  });

  const se2026ManifestQuery = useQuery({
    queryKey: ["dataset-counts-manifest", selectedKabupaten, "se2026"],
    queryFn: () =>
      spatialService.getDatasetCountsManifest(selectedKabupaten, "se2026"),
    staleTime: 1000 * 60 * 60,
  });

  const slsRows = useMemo(() => {
    if (!dataSls?.features?.length) return [];
    return buildSlsSummaryRows({
      dataSls,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
      dataBangunan,
      wilayahManifest,
      filterDesa,
    });
  }, [
    dataSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
    filterDesa,
  ]);

  const { prelistTotals, se2026Totals, prelistByKec } = useMemo(() => {
    const pickManifestTotals = (
      m: Awaited<ReturnType<typeof spatialService.getDatasetCountsManifest>> | undefined,
    ): EntityTotalsSnapshot | null => {
      if (!m) return null;
      const scopeAll = !filterKecamatan || filterKecamatan === "Semua";
      const usaha = scopeAll
        ? sumRecordValues(m.usaha)
        : Number(m.usaha?.[filterKecamatan] ?? 0);
      const digital = scopeAll
        ? sumRecordValues(m.usahaDigital)
        : Number(m.usahaDigital?.[filterKecamatan] ?? 0);
      const pertanian = scopeAll
        ? sumRecordValues(m.usahaPertanian)
        : Number(m.usahaPertanian?.[filterKecamatan] ?? 0);
      const rt = scopeAll
        ? sumRecordValues(m.rumahTangga)
        : Number(m.rumahTangga?.[filterKecamatan] ?? 0);
      const total = usaha + digital + pertanian + rt;
      return total > 0 ? { usaha, digital, pertanian, rt, total } : null;
    };

    const byKec: Record<string, number> = {};
    if (prelistManifestQuery.data) {
      const m = prelistManifestQuery.data;
      const keys = new Set([
        ...Object.keys(m.usaha || {}),
        ...Object.keys(m.usahaDigital || {}),
        ...Object.keys(m.usahaPertanian || {}),
        ...Object.keys(m.rumahTangga || {}),
      ]);
      keys.forEach((k) => {
        byKec[k] =
          (m.usaha?.[k] ?? 0) +
          (m.usahaDigital?.[k] ?? 0) +
          (m.usahaPertanian?.[k] ?? 0) +
          (m.rumahTangga?.[k] ?? 0);
      });
    }

    return {
      prelistTotals: pickManifestTotals(prelistManifestQuery.data),
      se2026Totals: pickManifestTotals(se2026ManifestQuery.data),
      prelistByKec: Object.keys(byKec).length > 0 ? byKec : undefined,
    };
  }, [prelistManifestQuery.data, se2026ManifestQuery.data, filterKecamatan]);

  return {
    stats,
    slsRows,
    kecamatanData,
    prelistTotals,
    se2026Totals,
    prelistByKec,
  };
}
