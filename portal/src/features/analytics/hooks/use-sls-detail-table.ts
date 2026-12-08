import { useState, useMemo } from "react";
import { useMapStore } from "@/store/mapStore";
import { useAuthStore } from "@/store/auth-store";
import {
  buildSlsModalEntities,
  buildSlsSummaryRows,
  exportSlsCsvFile,
  exportSlsExcelFile,
  type SlsEntityDetailItem,
  type SlsRowItem,
} from "@/features/analytics/utils/slsAggregator";
import type { SpatialDataResult } from "@/types/spatial.types";

export type { SlsEntityDetailItem, SlsRowItem };

export interface UseSlsDetailTableReturn {
  slsRows: SlsRowItem[];
  filteredSls: SlsRowItem[];
  paginatedSls: SlsRowItem[];
  searchQuery: string;
  currentPage: number;
  totalPages: number;
  itemsPerPage: number;
  selectedSls: SlsRowItem | null;
  modalSearchQuery: string;
  modalActiveTab: string;
  slsEntities: SlsEntityDetailItem[];
  modalFilteredEntities: SlsEntityDetailItem[];
  isAdmin: boolean;
  setSearchQuery: (query: string) => void;
  handleSearchChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setSelectedSls: (sls: SlsRowItem | null) => void;
  setModalSearchQuery: (query: string) => void;
  setModalActiveTab: (tab: string) => void;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  handleOpenSlsModal: (sls: SlsRowItem) => void;
  handleCloseSlsModal: () => void;
  handleExportCSV: () => void;
  handleExportExcel: () => void;
}

export function useSlsDetailTable(
  spatialData: Partial<SpatialDataResult>,
): UseSlsDetailTableReturn {
  const store = useMapStore();
  const { profile } = useAuthStore();
  const isAdmin = profile?.role === "admin";

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedSls, setSelectedSls] = useState<SlsRowItem | null>(null);
  const [modalSearchQuery, setModalSearchQuery] = useState<string>("");
  const [modalActiveTab, setModalActiveTab] = useState<string>("all");

  const itemsPerPage = 10;

  const {
    dataSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
  } = spatialData || {};

  const slsRows = useMemo<SlsRowItem[]>(
    () =>
      buildSlsSummaryRows({
        dataSls,
        dataUsaha,
        dataUsahaDigital,
        dataUsahaPertanian,
        dataRumahTangga,
        dataBangunan,
        wilayahManifest,
        filterDesa: store.filterDesa,
      }),
    [
      dataSls,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
      dataBangunan,
      wilayahManifest,
      store.filterDesa,
    ],
  );

  const filteredSls = useMemo(() => {
    if (!searchQuery.trim()) return slsRows;
    const q = searchQuery.toLowerCase();
    return slsRows.filter(
      (r) =>
        r.namaSls.toLowerCase().includes(q) ||
        r.idslsStr.toLowerCase().includes(q) ||
        r.namaDesa.toLowerCase().includes(q) ||
        r.namaKec.toLowerCase().includes(q),
    );
  }, [slsRows, searchQuery]);

  const totalPages = Math.ceil(filteredSls.length / itemsPerPage) || 1;

  const paginatedSls = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredSls.slice(start, start + itemsPerPage);
  }, [filteredSls, currentPage]);

  const slsEntities = useMemo<SlsEntityDetailItem[]>(
    () =>
      buildSlsModalEntities({
        selectedSls,
        dataSls,
        dataUsaha,
        dataUsahaDigital,
        dataUsahaPertanian,
        dataRumahTangga,
        dataBangunan,
      }),
    [
      selectedSls,
      dataSls,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
      dataBangunan,
    ],
  );

  const modalFilteredEntities = useMemo(() => {
    return slsEntities.filter((item) => {
      if (modalActiveTab === "anomali") {
        if (!item.isAnomaly) return false;
      } else if (modalActiveTab !== "all" && item.type !== modalActiveTab) {
        return false;
      }
      if (modalSearchQuery.trim()) {
        const q = modalSearchQuery.toLowerCase();
        return (
          item.nama.toLowerCase().includes(q) ||
          item.alamat.toLowerCase().includes(q) ||
          item.detail.toLowerCase().includes(q) ||
          (item.actualSlsName && item.actualSlsName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [slsEntities, modalActiveTab, modalSearchQuery]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleOpenSlsModal = (sls: SlsRowItem) => {
    setSelectedSls(sls);
    setModalSearchQuery("");
    setModalActiveTab("all");
  };

  const handleCloseSlsModal = () => {
    setSelectedSls(null);
  };

  const handleExportCSV = () => {
    if (!isAdmin) return;
    exportSlsCsvFile(filteredSls, store.filterKecamatan);
  };

  const handleExportExcel = () => {
    if (!isAdmin) return;
    exportSlsExcelFile(filteredSls, store.filterKecamatan);
  };

  return {
    slsRows,
    filteredSls,
    paginatedSls,
    searchQuery,
    currentPage,
    totalPages,
    itemsPerPage,
    selectedSls,
    modalSearchQuery,
    modalActiveTab,
    slsEntities,
    modalFilteredEntities,
    isAdmin,
    setSearchQuery,
    handleSearchChange,
    setSelectedSls,
    setModalSearchQuery,
    setModalActiveTab,
    setCurrentPage,
    handleOpenSlsModal,
    handleCloseSlsModal,
    handleExportCSV,
    handleExportExcel,
  };
}
