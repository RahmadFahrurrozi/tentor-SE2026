import { useMemo, useState, useRef } from "react";
import { useMapStore } from "@/store/mapStore";
import { useAuthStore } from "@/store/auth-store";
import { spatialService } from "@/services/spatial.service";
import type { SlsClusterSummary } from "@/features/analytics/utils/clusterDetector";
import {
  buildDesaNameMap,
  buildKecDesaNameMap,
  buildSlsMetaMap,
  combineClusterPoints,
  exportClusterCsvFile,
  exportClusterExcelFile,
  sortClusterSummaries,
  summarizePointsBySls,
} from "@/features/analytics/utils/clusterAggregator";
import {
  extractDusunAndSlsList,
  extractKecamatans,
  getSlsId,
  isSlsMatch,
  normalizeSlsId,
} from "@/utils/slsHelper";
import type { SpatialDataResult, SpatialRecord } from "@/types/spatial.types";

export interface UseClusterAnalysisOptions {
  spatialData: Partial<SpatialDataResult>;
  epsMeters?: number;
  minSamples?: number;
  minClusterPercent?: number;
}

export function useClusterAnalysis({
  spatialData,
  epsMeters = 5,
  minSamples = 5,
  minClusterPercent = 0.2,
}: UseClusterAnalysisOptions) {
  const store = useMapStore();
  const { profile } = useAuthStore();
  const isAdmin = profile?.role === "admin";

  const [scope, setScope] = useState<"current_kecamatan" | "all_kabupaten">(
    "current_kecamatan",
  );
  const [isLoadingAllKab, setIsLoadingAllKab] = useState(false);
  const [loadProgress, setLoadProgress] = useState<{
    current: number;
    total: number;
    kecName: string;
  } | null>(null);

  const [allKabSummaries, setAllKabSummaries] = useState<SlsClusterSummary[]>(
    [],
  );
  const allKabCacheRef = useRef<Record<string, SlsClusterSummary[]>>({});

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "SEMUA" | "BERGEROMBOL" | "MENYEBAR"
  >("SEMUA");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [selectedSlsId, setSelectedSlsId] = useState<string | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(
    null,
  );

  const {
    dataBangunan = [],
    dataUsaha = [],
    dataUsahaDigital = [],
    dataUsahaPertanian = [],
    dataRumahTangga = [],
    dataBangunanLainnya = [],
    dataSls,
    wilayahManifest,
  } = spatialData || {};

  const desaNameMap = useMemo(
    () => buildDesaNameMap(wilayahManifest),
    [wilayahManifest],
  );

  const currentKecName = useMemo(() => {
    const kec = store.filterKecamatan;
    if (!kec || kec === "Semua") return "Seluruh Kecamatan";
    const k = extractKecamatans(wilayahManifest).find(
      (item) => String(item.idkec) === String(kec),
    );
    return k?.nmkec || k?.nama || `Kecamatan ${kec}`;
  }, [store.filterKecamatan, wilayahManifest]);

  const { parsedSlsMap } = useMemo(
    () => extractDusunAndSlsList(dataSls, store.filterDesa, store.filterDusun),
    [dataSls, store.filterDesa, store.filterDusun],
  );

  const slsMetaMap = useMemo(
    () =>
      buildSlsMetaMap(dataSls, {
        desaNameMap,
        fallbackKecName: currentKecName,
        parsedSlsMap,
      }),
    [dataSls, parsedSlsMap, desaNameMap, currentKecName],
  );

  const currentKecPoints = useMemo(() => {
    const desa = store.filterDesa;
    const dusun = store.filterDusun;
    const sls = store.filterSls;

    const checkItem = (item: SpatialRecord): boolean => {
      if (!item) return false;
      const str = getSlsId(item);
      const d =
        item.iddesa ||
        item.id_desa ||
        (str.length >= 10 ? str.substring(0, 10) : "");

      if (desa && desa !== "Semua") {
        if (normalizeSlsId(d) !== normalizeSlsId(desa)) return false;
      }

      if (sls && sls !== "Semua") {
        if (!isSlsMatch(str, sls)) return false;
      }

      if (dusun && dusun !== "Semua") {
        const parsed =
          parsedSlsMap.get(str) ||
          (str.length >= 14
            ? parsedSlsMap.get(str.substring(0, 14))
            : undefined);
        if (!parsed || parsed.dusun !== dusun) return false;
      }

      return true;
    };

    return combineClusterPoints(
      {
        bangunan: dataBangunan,
        usaha: dataUsaha,
        usahaDigital: dataUsahaDigital,
        usahaPertanian: dataUsahaPertanian,
        rumahTangga: dataRumahTangga,
        bangunanLainnya: dataBangunanLainnya,
      },
      checkItem,
    );
  }, [
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    dataBangunan,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunanLainnya,
    parsedSlsMap,
  ]);

  const currentKecSummaries = useMemo(() => {
    const summaries = summarizePointsBySls({
      points: currentKecPoints,
      dataSls,
      includeEmptySls: true,
      slsMetaMap,
      desaNameMap,
      kecName: currentKecName,
      idkec: store.filterKecamatan || "",
      epsMeters,
      minSamples,
      minClusterPercent,
    });
    return sortClusterSummaries(summaries);
  }, [
    currentKecPoints,
    dataSls,
    slsMetaMap,
    desaNameMap,
    currentKecName,
    store.filterKecamatan,
    epsMeters,
    minSamples,
    minClusterPercent,
  ]);

  // Analisis kluster seluruh kecamatan melalui spatialService
  const loadAllKabupatenClusters = async (forceRefresh: boolean = false) => {
    const allKecamatans = extractKecamatans(wilayahManifest);
    if (!allKecamatans.length) {
      alert("Daftar kecamatan belum siap. Silakan tunggu beberapa detik.");
      return;
    }

    const kabId = store.selectedKabupaten;
    const version = store.activeDatasetVersion;
    const cacheKey = `${kabId}_${version}`;

    const existingCache = allKabCacheRef.current[cacheKey];
    if (
      !forceRefresh &&
      existingCache &&
      existingCache.length > 0 &&
      existingCache.some((x) => Boolean(x.desaName))
    ) {
      setAllKabSummaries(existingCache);
      setScope("all_kabupaten");
      setCurrentPage(1);
      return;
    }

    setIsLoadingAllKab(true);
    setLoadProgress({
      current: 0,
      total: allKecamatans.length,
      kecName: "Memulai...",
    });

    const aggregatedSummaries: SlsClusterSummary[] = [];

    for (let i = 0; i < allKecamatans.length; i++) {
      const kec = allKecamatans[i];
      const kecId = String(kec.idkec);
      const kecName = kec.nmkec || kec.nama || `Kec. ${kecId}`;

      setLoadProgress({
        current: i + 1,
        total: allKecamatans.length,
        kecName,
      });

      const localDesaMap = buildKecDesaNameMap(kec);

      try {
        const chunks = await spatialService.getKecamatanChunks({
          kecId,
          selectedKabupaten: kabId,
          activeDatasetVersion: version,
        });

        const kecPoints = combineClusterPoints(chunks);
        const localMetaMap = buildSlsMetaMap(chunks.sls, {
          desaNameMap: localDesaMap,
          fallbackDesaNameMap: desaNameMap,
          fallbackKecName: kecName,
          fallbackIdkec: kecId,
          preferDisplayLabel: true,
        });

        const kecSummaries = summarizePointsBySls({
          points: kecPoints,
          slsMetaMap: localMetaMap,
          desaNameMap: localDesaMap,
          fallbackDesaNameMap: desaNameMap,
          kecName,
          idkec: kecId,
          epsMeters,
          minSamples,
          minClusterPercent,
        });

        aggregatedSummaries.push(...kecSummaries);
      } catch (err) {
        console.error(
          `[Cluster All Kab] Error processing kecamatan ${kecId}:`,
          err,
        );
      }
    }

    sortClusterSummaries(aggregatedSummaries);
    allKabCacheRef.current[cacheKey] = aggregatedSummaries;
    setAllKabSummaries(aggregatedSummaries);
    setScope("all_kabupaten");
    setIsLoadingAllKab(false);
    setLoadProgress(null);
    setCurrentPage(1);
  };

  const activeSummaries = useMemo(() => {
    return scope === "all_kabupaten" ? allKabSummaries : currentKecSummaries;
  }, [scope, allKabSummaries, currentKecSummaries]);

  const clusterKpi = useMemo(() => {
    const totalSls = activeSummaries.length;
    let slsBergerombolCount = 0;
    let slsMenyebarCount = 0;
    let totalClusteredPoints = 0;
    let totalNoisePoints = 0;
    let totalPoints = 0;
    let totalClusterCount = 0;
    let largestClusterOverall = 0;

    activeSummaries.forEach((s) => {
      if (s.status === "BERGEROMBOL") {
        slsBergerombolCount++;
      } else {
        slsMenyebarCount++;
      }
      totalClusteredPoints += s.titikBergerombol;
      totalNoisePoints += s.titikNoise;
      totalPoints += s.jumlahTitik;
      totalClusterCount += s.jumlahCluster;
      if (s.clusterTerbesar > largestClusterOverall) {
        largestClusterOverall = s.clusterTerbesar;
      }
    });

    const overallClusterPercent =
      totalPoints > 0
        ? Math.round((totalClusteredPoints / totalPoints) * 10000) / 100
        : 0;

    return {
      totalSls,
      slsBergerombolCount,
      slsMenyebarCount,
      totalClusteredPoints,
      totalNoisePoints,
      totalPoints,
      totalClusterCount,
      largestClusterOverall,
      overallClusterPercent,
    };
  }, [activeSummaries]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return activeSummaries.filter((s) => {
      if (statusFilter !== "SEMUA" && s.status !== statusFilter) {
        return false;
      }

      if (q) {
        const matchName = s.slsName.toLowerCase().includes(q);
        const matchId = s.idsls.toLowerCase().includes(q);
        const matchDesa = s.desaName.toLowerCase().includes(q);
        const matchKec = s.kecName.toLowerCase().includes(q);
        const matchDusun = (s.dusunName || "").toLowerCase().includes(q);
        const matchRtRw = (s.rtRw || "").toLowerCase().includes(q);

        if (
          !matchName &&
          !matchId &&
          !matchDesa &&
          !matchKec &&
          !matchDusun &&
          !matchRtRw
        ) {
          return false;
        }
      }

      return true;
    });
  }, [activeSummaries, statusFilter, searchQuery]);

  const totalPages = Math.ceil(filteredSummaries.length / itemsPerPage) || 1;
  const paginatedSummaries = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredSummaries.slice(start, start + itemsPerPage);
  }, [filteredSummaries, currentPage, itemsPerPage]);

  const activeSlsSummary = useMemo(() => {
    if (!selectedSlsId) return null;
    return activeSummaries.find((s) => s.idsls === selectedSlsId) || null;
  }, [activeSummaries, selectedSlsId]);

  const activeClusterGroup = useMemo(() => {
    if (!activeSlsSummary || selectedClusterId === null) return null;
    return (
      activeSlsSummary.clusters.find(
        (c) => c.clusterId === selectedClusterId,
      ) || null
    );
  }, [activeSlsSummary, selectedClusterId]);

  const handleFlyToCluster = (
    centroid: [number, number],
    clusterInfo: {
      count: number;
      slsId: string;
      title: string;
      idkec?: string;
    },
  ) => {
    if (clusterInfo.idkec && store.filterKecamatan !== clusterInfo.idkec) {
      store.setFilter("filterKecamatan", clusterInfo.idkec);
      store.setFilter("filterDesa", "Semua");
      store.setFilter("filterDusun", "Semua");
      store.setFilter("filterSls", "Semua");
    }

    store.setFocusedClusterPoint({
      lng: centroid[0],
      lat: centroid[1],
      count: clusterInfo.count,
      slsId: clusterInfo.slsId,
      title: clusterInfo.title,
    });

    store.setStatisticsOpen(false);
  };

  const handleExportExcel = () => {
    if (!isAdmin) return;
    exportClusterExcelFile(activeSummaries, desaNameMap, scope);
  };

  const handleExportCsv = () => {
    if (!isAdmin) return;
    exportClusterCsvFile(activeSummaries, desaNameMap, scope);
  };

  return {
    isAdmin,
    scope,
    setScope,
    isLoadingAllKab,
    loadProgress,
    loadAllKabupatenClusters,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    currentPage,
    setCurrentPage,
    totalPages,
    itemsPerPage,
    clusterKpi,
    filteredSummaries,
    paginatedSummaries,
    selectedSlsId,
    setSelectedSlsId,
    selectedClusterId,
    setSelectedClusterId,
    activeSlsSummary,
    activeClusterGroup,
    handleFlyToCluster,
    handleExportExcel,
    handleExportCsv,
  };
}
