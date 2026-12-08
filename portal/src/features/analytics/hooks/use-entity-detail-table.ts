import { useState, useMemo, useCallback } from "react";
import { useMapStore } from "@/store/mapStore";
import { useAuthStore } from "@/store/auth-store";
import { extractDusunAndSlsList } from "@/utils/slsHelper";
import {
  getEntityAddress,
  getEntityBangunanDetail,
  getEntityName,
  pickFirstString,
} from "@/utils/spatialNormalizer";
import { matchesWilayahFilter } from "@/utils/spatialFilter";
import type { SpatialDataResult, SpatialRecord } from "@/types/spatial.types";
import * as XLSX from "xlsx";

export type EntityType =
  | "all"
  | "usaha"
  | "usaha-digital"
  | "usaha-pertanian"
  | "rt"
  | "bangunan";

export const ENTITY_PREVIEW_PAGE_SIZES = [10, 25, 50, 100] as const;

export interface EntityItem {
  id: string;
  nama: string;
  alamat: string;
  type: Exclude<EntityType, "all">;
  typeLabel: string;
  badgeClass: string;
  iddesa?: string;
  idkec?: string;
  detail?: string;
}

export interface EntityCounts {
  all: number;
  usaha: number;
  "usaha-digital": number;
  "usaha-pertanian": number;
  rt: number;
  bangunan: number;
}

export interface UseEntityDetailTableReturn {
  allEntities: EntityItem[];
  filteredList: EntityItem[];
  paginatedData: EntityItem[];
  counts: EntityCounts;
  activeTab: EntityType;
  searchQuery: string;
  currentPage: number;
  totalPages: number;
  itemsPerPage: number;
  isAdmin: boolean;
  handleTabChange: (tab: EntityType) => void;
  handleSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleItemsPerPageChange: (size: number) => void;
  setSearchQuery: (query: string) => void;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  handleExportCSV: () => void;
  handleExportExcel: () => void;
}

export function useEntityDetailTable(
  spatialData: Partial<SpatialDataResult>,
): UseEntityDetailTableReturn {
  const store = useMapStore();
  const { profile } = useAuthStore();
  const isAdmin = profile?.role === "admin";

  const [activeTab, setActiveTab] = useState<EntityType>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const {
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    dataSls,
  } = spatialData || {};

  const { parsedSlsMap } = useMemo(
    () => extractDusunAndSlsList(dataSls, store.filterDesa, store.filterDusun),
    [dataSls, store.filterDesa, store.filterDusun],
  );

  const filterByRegion = useCallback(
    (item: SpatialRecord): boolean =>
      matchesWilayahFilter(
        item,
        {
          filterKecamatan: store.filterKecamatan,
          filterDesa: store.filterDesa,
          filterSls: store.filterSls,
          filterDusun: store.filterDusun,
        },
        parsedSlsMap,
      ),
    [
      store.filterKecamatan,
      store.filterDesa,
      store.filterSls,
      store.filterDusun,
      parsedSlsMap,
    ],
  );

  const allEntities = useMemo<EntityItem[]>(() => {
    const list: EntityItem[] = [];

    (dataUsaha || []).forEach((u, i) => {
      if (!filterByRegion(u)) return;
      list.push({
        id: `ub-${i}-${u.id || u.idsls_str || i}`,
        nama: getEntityName(u, "usaha", "Usaha Biasa"),
        alamat: getEntityAddress(u),
        type: "usaha",
        typeLabel: "Usaha Biasa",
        badgeClass:
          "bg-amber-500/10 text-amber-500 border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-400",
        iddesa: u.iddesa ?? undefined,
        idkec: u.idkec ?? undefined,
        detail: pickFirstString(u, ["kategori", "jenis_usaha", "keg_utama"]) || "Non-Pertanian",
      });
    });

    (dataUsahaDigital || []).forEach((ud, i) => {
      if (!filterByRegion(ud)) return;
      list.push({
        id: `ud-${i}-${ud.id || ud.idsls_str || i}`,
        nama: getEntityName(ud, "usaha-digital", "Usaha Digital"),
        alamat: getEntityAddress(ud),
        type: "usaha-digital",
        typeLabel: "Usaha Digital",
        badgeClass:
          "bg-pink-500/10 text-pink-500 border-pink-500/30 dark:bg-pink-500/20 dark:text-pink-400",
        iddesa: ud.iddesa ?? undefined,
        idkec: ud.idkec ?? undefined,
        detail: pickFirstString(ud, ["kategori", "keg_utama"]) || "E-Commerce / Online",
      });
    });

    (dataUsahaPertanian || []).forEach((up, i) => {
      if (!filterByRegion(up)) return;
      list.push({
        id: `up-${i}-${up.id || up.idsls_str || i}`,
        nama: getEntityName(up, "usaha-pertanian", "Usaha Pertanian"),
        alamat: getEntityAddress(up, "usaha-pertanian"),
        type: "usaha-pertanian",
        typeLabel: "Usaha Pertanian",
        badgeClass:
          "bg-emerald-500/10 text-emerald-500 border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-400",
        iddesa: up.iddesa ?? undefined,
        idkec: up.idkec ?? undefined,
        detail:
          pickFirstString(up, ["produk", "keg_utama", "komoditas", "jenis_usaha"]) ||
          "Agrikultur",
      });
    });

    (dataRumahTangga || []).forEach((rt, i) => {
      if (!filterByRegion(rt)) return;
      list.push({
        id: `rt-${i}-${rt.id || rt.idsls_str || i}`,
        nama: getEntityName(rt, "rt", "KK"),
        alamat: getEntityAddress(rt),
        type: "rt",
        typeLabel: "KK",
        badgeClass:
          "bg-blue-500/10 text-blue-500 border-blue-500/30 dark:bg-blue-500/20 dark:text-blue-400",
        iddesa: rt.iddesa ?? undefined,
        idkec: rt.idkec ?? undefined,
        detail: pickFirstString(rt, ["jenis_rt", "status_rt"]) || "Unit KK",
      });
    });

    (dataBangunan || []).forEach((b, i) => {
      if (!filterByRegion(b)) return;
      const fallbackLabel = `Bangunan #${b.no_bang || b.id_bangunan || i + 1}`;
      list.push({
        id: `b-${i}-${b.id_bangunan || b.no_bang || i}`,
        nama: getEntityName(b, "bangunan", fallbackLabel),
        alamat: getEntityAddress(b, "bangunan"),
        type: "bangunan",
        typeLabel: "Bangunan Fisik",
        badgeClass:
          "bg-indigo-500/10 text-indigo-500 border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-400",
        iddesa: b.iddesa ?? undefined,
        idkec: b.idkec ?? undefined,
        detail: getEntityBangunanDetail(b),
      });
    });

    return list;
  }, [
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    filterByRegion,
  ]);

  const counts = useMemo<EntityCounts>(() => {
    const c: EntityCounts = {
      all: allEntities.length,
      usaha: 0,
      "usaha-digital": 0,
      "usaha-pertanian": 0,
      rt: 0,
      bangunan: 0,
    };
    allEntities.forEach((item) => {
      c[item.type]++;
    });
    return c;
  }, [allEntities]);

  const filteredList = useMemo(() => {
    if (!searchQuery.trim() && activeTab === "all") return allEntities;
    const q = searchQuery.toLowerCase().trim();

    return allEntities.filter((item) => {
      if (activeTab !== "all" && item.type !== activeTab) return false;
      if (q) {
        return (
          item.nama.toLowerCase().includes(q) ||
          item.alamat.toLowerCase().includes(q) ||
          (item.detail || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allEntities, activeTab, searchQuery]);

  const totalPages = Math.ceil(filteredList.length / itemsPerPage) || 1;

  const paginatedData = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    return filteredList.slice(start, start + itemsPerPage);
  }, [filteredList, currentPage, totalPages, itemsPerPage]);

  const handleTabChange = (tab: EntityType) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleItemsPerPageChange = (size: number) => {
    setItemsPerPage(size);
    setCurrentPage(1);
  };

  const buildExportRows = () =>
    filteredList.map((item, idx) => ({
      No: idx + 1,
      "Nama Entitas / Usaha": item.nama,
      "Alamat / Lokasi": item.alamat,
      "Kategori / Detail": item.detail || "-",
      "Tipe Entitas": item.typeLabel,
    }));

  const handleExportCSV = () => {
    if (!isAdmin) return;
    const worksheet = XLSX.utils.json_to_sheet(buildExportRows());
    const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Rincian_Entitas_${activeTab}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    if (!isAdmin) return;
    const worksheet = XLSX.utils.json_to_sheet(buildExportRows());
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Daftar Entitas");
    XLSX.writeFile(
      workbook,
      `Rincian_Entitas_${activeTab}_${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  };

  return {
    allEntities,
    filteredList,
    paginatedData,
    counts,
    activeTab,
    searchQuery,
    currentPage,
    totalPages,
    itemsPerPage,
    isAdmin,
    handleTabChange,
    handleSearchChange,
    handleItemsPerPageChange,
    setSearchQuery,
    setCurrentPage,
    handleExportCSV,
    handleExportExcel,
  };
}
