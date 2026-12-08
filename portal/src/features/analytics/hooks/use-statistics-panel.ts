import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth-store";
import { useMapStore } from "@/store/mapStore";
import { extractDusunAndSlsList, extractKecamatans } from "@/utils/slsHelper";
import { matchesWilayahFilter } from "@/utils/spatialFilter";
import {
  computeSpatialStatistics,
  exportStatisticsCsvFile,
  exportStatisticsExcelFile,
  exportStatisticsGeoJsonFile,
} from "@/features/analytics/utils/statisticsAggregator";
import { REGIONS } from "@/config/regionConfig";
import type { SpatialDataResult } from "@/types/spatial.types";

export interface UseStatisticsPanelOptions {
  spatialData: Partial<SpatialDataResult>;
}

export function useStatisticsPanel(spatialData: Partial<SpatialDataResult>) {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const store = useMapStore();

  const isExpanded = store.isStatisticsExpanded;
  const setIsExpanded = (val: boolean | ((prev: boolean) => boolean)) => {
    if (typeof val === "function") {
      store.setStatisticsExpanded(val(store.isStatisticsExpanded));
    } else {
      store.setStatisticsExpanded(val);
    }
  };

  const role = profile?.role ?? "ppl";
  const isAdmin = role === "admin";
  const canViewAllRegions = isAdmin || role === "pengolahan";
  const canExport = isAdmin;
  const roleName = role.toUpperCase();

  const {
    dataBangunan,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataSls,
    wilayahManifest,
    assignments,
  } = spatialData || {};

  const assignedKecs = useMemo(
    () =>
      Array.from(
        new Set(
          (assignments || [])
            .map((a) => a.idkec)
            .filter((id): id is string => Boolean(id)),
        ),
      ),
    [assignments],
  );

  const assignedDesas = useMemo(
    () =>
      Array.from(
        new Set(
          (assignments || [])
            .map((a) => a.iddesa)
            .filter((id): id is string => Boolean(id)),
        ),
      ),
    [assignments],
  );

  const allKecamatans = useMemo(
    () => extractKecamatans(wilayahManifest),
    [wilayahManifest],
  );

  const kecOptions = useMemo(
    () =>
      allKecamatans.filter((k) => {
        if (canViewAllRegions) return true;
        return assignedKecs.includes(k.idkec);
      }),
    [allKecamatans, canViewAllRegions, assignedKecs],
  );

  const selectedKecObj = useMemo(
    () =>
      allKecamatans.find(
        (k) => String(k.idkec) === String(store.filterKecamatan),
      ),
    [allKecamatans, store.filterKecamatan],
  );

  const rawDesaOptions = useMemo(
    () => selectedKecObj?.desa || [],
    [selectedKecObj],
  );

  const desaOptions = useMemo(
    () =>
      rawDesaOptions.filter((d) => {
        if (role !== "ppl") return true;
        return assignedDesas.includes(d.iddesa);
      }),
    [rawDesaOptions, role, assignedDesas],
  );

  const { dusunOptions, slsOptions, parsedSlsMap } = useMemo(
    () => extractDusunAndSlsList(dataSls, store.filterDesa, store.filterDusun),
    [dataSls, store.filterDesa, store.filterDusun],
  );

  const regionLabel = useMemo(() => {
    const kec = store.filterKecamatan;
    const desa = store.filterDesa;
    const dusun = store.filterDusun;
    const sls = store.filterSls;

    const currentRegionName = REGIONS[store.selectedKabupaten]?.name || "Wilayah";

    if (kec === "Semua" || !kec) return `Seluruh ${currentRegionName}`;
    const kecName =
      selectedKecObj?.nmkec || selectedKecObj?.nama || `Kec. ${kec}`;
    if (desa === "Semua" || !desa) return `${kecName} (Semua Desa)`;
    const desaObj = rawDesaOptions.find(
      (d) => String(d.iddesa) === String(desa),
    );
    const desaName = desaObj?.nmdesa || desaObj?.nama || `Desa ${desa}`;

    if (sls && sls !== "Semua") {
      const parsed = parsedSlsMap.get(sls);
      return `${parsed?.rtRw || "SLS"} (${parsed?.dusun || "Dusun"}), ${desaName}, ${kecName}`;
    }

    if (dusun && dusun !== "Semua") {
      return `${dusun}, ${desaName}, ${kecName}`;
    }

    return `${desaName}, ${kecName}`;
  }, [
    store.filterKecamatan,
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    store.selectedKabupaten,
    selectedKecObj,
    rawDesaOptions,
    parsedSlsMap,
  ]);

  const filteredData = useMemo(() => {
    const filters = {
      filterDesa: store.filterDesa,
      filterDusun: store.filterDusun,
      filterSls: store.filterSls,
    };
    const matches = (
      item: Parameters<typeof matchesWilayahFilter>[0],
    ): boolean => matchesWilayahFilter(item, filters, parsedSlsMap);

    return {
      bangunan: (dataBangunan || []).filter(matches),
      usaha: (dataUsaha || []).filter(matches),
      usahaDigital: (dataUsahaDigital || []).filter(matches),
      usahaPertanian: (dataUsahaPertanian || []).filter(matches),
      rt: (dataRumahTangga || []).filter(matches),
      sls: (dataSls?.features || []).filter(matches),
    };
  }, [
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    dataBangunan,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataSls,
    parsedSlsMap,
  ]);

  const stats = useMemo(
    () => computeSpatialStatistics(filteredData),
    [filteredData],
  );

  const pieData = useMemo(
    () => [
      { name: "Sudah Dikunjungi", value: stats.sudahKunjung, color: "#10B981" },
      { name: "Belum Dikunjungi", value: stats.belumKunjung, color: "#EF4444" },
    ],
    [stats],
  );

  const barData = useMemo(
    () => [
      { name: "Usaha Biasa", jumlah: stats.totalUsaha, color: "#F59E0B" },
      {
        name: "Usaha Digital",
        jumlah: stats.totalUsahaDigital,
        color: "#EC4899",
      },
      {
        name: "Usaha Pertanian",
        jumlah: stats.totalUsahaPertanian,
        color: "#10B981",
      },
      { name: "KK", jumlah: stats.totalRt, color: "#3B82F6" },
    ],
    [stats],
  );

  const handleExportCSV = () => {
    if (!canExport) return;
    exportStatisticsCsvFile(regionLabel, stats);
  };

  const handleExportExcel = () => {
    if (!canExport) return;
    exportStatisticsExcelFile(regionLabel, stats);
  };

  const handleExportGeoJSON = () => {
    if (!isAdmin) return;
    exportStatisticsGeoJsonFile({
      regionLabel,
      filterDesa: store.filterDesa,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
    });
  };

  return {
    navigate,
    store,
    isAdmin,
    canExport,
    roleName,
    isExpanded,
    setIsExpanded,
    kecOptions,
    desaOptions,
    dusunOptions,
    slsOptions,
    regionLabel,
    stats,
    pieData,
    barData,
    handleExportCSV,
    handleExportExcel,
    handleExportGeoJSON,
  };
}
