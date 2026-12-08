import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Database,
  Eraser,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchableCombobox } from "@/components/ui/searchable-combobox";
import { ModeToggle } from "@/components/ui/mode-toggle";
import {
  SearchIllustrationPanel,
  type CategoryBreakdownItem,
} from "@/features/search/components/SearchIllustrationPanel";
import { useMapStore, type DatasetVersion } from "@/store/mapStore";
import { useAuthStore } from "@/store/auth-store";
import { spatialService } from "@/services/spatial.service";
import {
  searchService,
  type SearchEntityCategory,
  type SearchEntityResult,
} from "@/features/search/services/search.service";
import {
  extractDusunAndSlsList,
  extractKecamatans,
  isSlsMatch,
  normalizeSlsId,
} from "@/utils/slsHelper";
import { DEFAULT_KABUPATEN_ID, REGIONS } from "@/config/regionConfig";
import { ENTITY_PREVIEW_PAGE_SIZES } from "@/features/analytics/hooks/use-entity-detail-table";

const NUM = "font-mono tabular-nums";

type CoordFilter = "all" | "inside-sls" | "outside-sls";

const CATEGORY_OPTIONS: Array<{
  key: Exclude<SearchEntityCategory, "all">;
  label: string;
  dotColor: string;
}> = [
  { key: "usaha", label: "Usaha Biasa", dotColor: "bg-amber-500" },
  { key: "usaha-digital", label: "Usaha Digital", dotColor: "bg-pink-500" },
  { key: "usaha-pertanian", label: "Usaha Pertanian", dotColor: "bg-emerald-500" },
  { key: "rt", label: "Keluarga (KK)", dotColor: "bg-blue-500" },
  { key: "bangunan", label: "Bangunan", dotColor: "bg-violet-500" },
];

export default function SearchPage() {
  const navigate = useNavigate();
  const store = useMapStore();
  const { profile } = useAuthStore();
  const role = profile?.role ?? "ppl";
  const canSearchAllKec = role === "admin" || role === "pengolahan";

  const [selectedKec, setSelectedKec] = useState<string>(
    store.filterKecamatan && store.filterKecamatan !== "Semua"
      ? store.filterKecamatan
      : "",
  );
  const [selectedDesa, setSelectedDesa] = useState<string>(
    store.filterDesa && store.filterDesa !== "Semua"
      ? store.filterDesa
      : "Semua",
  );
  const [selectedDusun, setSelectedDusun] = useState<string>(
    store.filterDusun && store.filterDusun !== "Semua"
      ? store.filterDusun
      : "Semua",
  );
  const [selectedSls, setSelectedSls] = useState<string>(
    store.filterSls && store.filterSls !== "Semua"
      ? store.filterSls
      : "Semua",
  );
  const [selectedCategory, setSelectedCategory] =
    useState<SearchEntityCategory>("all");
  const [coordFilter, setCoordFilter] = useState<CoordFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>(store.filterNama || "");
  const [addressKeyword, setAddressKeyword] = useState<string>("");
  const [datasetVersion, setDatasetVersion] = useState<DatasetVersion>(
    store.activeDatasetVersion,
  );
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [loadProgress, setLoadProgress] = useState<{
    current: number;
    total: number;
    kecName: string;
  } | null>(null);

  const kabupatenId = DEFAULT_KABUPATEN_ID;

  const manifestQuery = useQuery({
    queryKey: ["wilayah-manifest", kabupatenId, datasetVersion],
    queryFn: () => spatialService.getWilayahManifest(kabupatenId, datasetVersion),
    staleTime: 1000 * 60 * 60,
  });

  const assignmentsQuery = useQuery({
    queryKey: ["user-assignments", profile?.id],
    queryFn: () => spatialService.getUserAssignments(profile!.id),
    enabled: Boolean(profile && role !== "admin"),
    staleTime: 1000 * 60 * 15,
  });

  const kecList = useMemo(() => {
    const allKecs = extractKecamatans(manifestQuery.data);
    if (canSearchAllKec) return allKecs;

    const assignedKecIds = new Set(
      (assignmentsQuery.data || [])
        .map((a) => a.idkec)
        .filter((id): id is string => Boolean(id)),
    );
    return allKecs.filter((k) => assignedKecIds.has(k.idkec));
  }, [manifestQuery.data, assignmentsQuery.data, canSearchAllKec]);

  const effectiveKec = useMemo(() => {
    if (selectedKec) return selectedKec;
    if (kecList.length > 0) return kecList[0].idkec;
    return "";
  }, [selectedKec, kecList]);

  const assignedDesaSet = useMemo(() => {
    if (role !== "ppl") return null;
    return new Set(
      (assignmentsQuery.data || [])
        .map((a) => normalizeSlsId(a.iddesa))
        .filter((id): id is string => Boolean(id)),
    );
  }, [role, assignmentsQuery.data]);

  const desaNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    kecList.forEach((k) => {
      (k.desa || []).forEach((d) => {
        const key = normalizeSlsId(d.iddesa);
        if (key) {
          map[key] = d.nmdesa || d.nama || d.name || key;
        }
      });
    });
    return map;
  }, [kecList]);

  const kecOptions = useMemo(() => {
    const base = kecList.map((k) => ({
      value: String(k.idkec),
      label: k.nmkec || k.nama || String(k.idkec),
    }));
    if (canSearchAllKec) {
      return [
        { value: "Semua", label: "Semua Kecamatan (Seluruh Kabupaten)" },
        ...base,
      ];
    }
    return base;
  }, [kecList, canSearchAllKec]);

  const desaOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = [
      { value: "Semua", label: "Semua Desa / Kelurahan" },
    ];

    if (effectiveKec === "Semua") {
      kecList.forEach((k) => {
        const kecName = k.nmkec || k.nama || k.idkec;
        (k.desa || []).forEach((d) => {
          const normDesa = normalizeSlsId(d.iddesa);
          if (assignedDesaSet && assignedDesaSet.size > 0 && !assignedDesaSet.has(normDesa)) {
            return;
          }
          const dName = d.nmdesa || d.nama || d.name || normDesa;
          options.push({
            value: `${k.idkec}::${normDesa}`,
            label: `${dName} — Kec. ${kecName}`,
          });
        });
      });
      return options;
    }

    const kecObj = kecList.find((k) => String(k.idkec) === String(effectiveKec));
    (kecObj?.desa || []).forEach((d) => {
      const normDesa = normalizeSlsId(d.iddesa);
      if (assignedDesaSet && assignedDesaSet.size > 0 && !assignedDesaSet.has(normDesa)) {
        return;
      }
      options.push({
        value: normDesa,
        label: d.nmdesa || d.nama || d.name || normDesa,
      });
    });
    return options;
  }, [effectiveKec, kecList, assignedDesaSet]);

  const targetKecList = useMemo(() => {
    if (!effectiveKec) return [];
    if (effectiveKec === "Semua") {
      return kecList.map((k) => ({
        idkec: String(k.idkec),
        kecName: k.nmkec || k.nama || `Kec. ${k.idkec}`,
      }));
    }
    const found = kecList.find((k) => String(k.idkec) === String(effectiveKec));
    return found
      ? [
          {
            idkec: String(found.idkec),
            kecName: found.nmkec || found.nama || `Kec. ${found.idkec}`,
          },
        ]
      : [];
  }, [effectiveKec, kecList]);

  const searchDataQuery = useQuery({
    queryKey: [
      "global-search-dataset",
      kabupatenId,
      datasetVersion,
      effectiveKec,
      targetKecList.length,
    ],
    queryFn: async () => {
      try {
        return await searchService.loadSearchDataset({
          kecIds: targetKecList,
          desaNameMap,
          selectedKabupaten: kabupatenId,
          activeDatasetVersion: datasetVersion,
          onProgress: (current, total, kecName) =>
            setLoadProgress({ current, total, kecName }),
        });
      } finally {
        setLoadProgress(null);
      }
    },
    enabled: targetKecList.length > 0,
    staleTime: 1000 * 60 * 30,
  });

  const { dusunOptions, slsOptions } = useMemo(() => {
    const slsGeoJson = searchDataQuery.data?.slsGeoJson;
    return extractDusunAndSlsList(
      slsGeoJson,
      selectedDesa !== "Semua" ? selectedDesa : null,
      selectedDusun !== "Semua" ? selectedDusun : null,
    );
  }, [searchDataQuery.data?.slsGeoJson, selectedDesa, selectedDusun]);

  const resultsBeforeCategory = useMemo(() => {
    const rows = searchDataQuery.data?.results || [];
    const q = searchQuery.toLowerCase().trim();
    const addrQ = addressKeyword.toLowerCase().trim();
    const normDesaFilter =
      selectedDesa !== "Semua" ? normalizeSlsId(selectedDesa) : "";

    return rows.filter((item) => {
      if (assignedDesaSet && assignedDesaSet.size > 0 && item.iddesa) {
        if (!assignedDesaSet.has(item.iddesa)) return false;
      }
      if (normDesaFilter && item.iddesa !== normDesaFilter) {
        return false;
      }
      if (selectedDusun !== "Semua" && item.dusun !== selectedDusun) {
        return false;
      }
      if (selectedSls !== "Semua" && !isSlsMatch(item.idsls, selectedSls)) {
        return false;
      }
      if (coordFilter === "inside-sls" && (!item.hasCoords || item.isOutsideSls)) {
        return false;
      }
      if (coordFilter === "outside-sls" && !item.isOutsideSls) {
        return false;
      }
      if (addrQ) {
        const matchesAddr =
          item.alamat.toLowerCase().includes(addrQ) ||
          item.detail.toLowerCase().includes(addrQ) ||
          item.dusun.toLowerCase().includes(addrQ) ||
          item.desaName.toLowerCase().includes(addrQ);
        if (!matchesAddr) return false;
      }
      if (!q) return true;
      return (
        item.nama.toLowerCase().includes(q) ||
        item.alamat.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.idsls.toLowerCase().includes(q) ||
        item.desaName.toLowerCase().includes(q)
      );
    });
  }, [
    searchDataQuery.data?.results,
    assignedDesaSet,
    selectedDesa,
    selectedDusun,
    selectedSls,
    coordFilter,
    addressKeyword,
    searchQuery,
  ]);

  const filteredResults = useMemo(() => {
    if (selectedCategory === "all") return resultsBeforeCategory;
    return resultsBeforeCategory.filter((item) => item.category === selectedCategory);
  }, [resultsBeforeCategory, selectedCategory]);

  const categoryBreakdown: CategoryBreakdownItem[] = useMemo(() => {
    const counts = new Map<string, number>();
    filteredResults.forEach((r) => {
      counts.set(r.category, (counts.get(r.category) || 0) + 1);
    });
    return CATEGORY_OPTIONS.map((opt) => ({
      key: opt.key,
      label: opt.label,
      count: counts.get(opt.key) || 0,
      dotColor: opt.dotColor,
    }));
  }, [filteredResults]);

  const withCoordsCount = useMemo(
    () => filteredResults.filter((r) => r.hasCoords).length,
    [filteredResults],
  );

  const regionBreadcrumb = useMemo(() => {
    const parts: string[] = [];
    if (effectiveKec === "Semua") {
      parts.push("Semua Kecamatan");
    } else if (effectiveKec) {
      const k = kecList.find((item) => String(item.idkec) === String(effectiveKec));
      parts.push(`Kec. ${k?.nmkec || k?.nama || effectiveKec}`);
    }
    if (selectedDesa !== "Semua") {
      parts.push(`Desa ${desaNameMap[normalizeSlsId(selectedDesa)] || selectedDesa}`);
    }
    if (selectedDusun !== "Semua") {
      parts.push(selectedDusun);
    }
    if (selectedSls !== "Semua") {
      const matchedSls = slsOptions.find((o) => o.value === selectedSls);
      parts.push(matchedSls?.label || selectedSls);
    }
    return parts.length > 0 ? parts : ["Pilih wilayah"];
  }, [
    effectiveKec,
    kecList,
    selectedDesa,
    desaNameMap,
    selectedDusun,
    selectedSls,
    slsOptions,
  ]);

  const activeDetailFilterCount = useMemo(() => {
    let count = 0;
    if (selectedDesa !== "Semua") count++;
    if (selectedDusun !== "Semua") count++;
    if (selectedSls !== "Semua") count++;
    if (selectedCategory !== "all") count++;
    if (coordFilter !== "all") count++;
    if (addressKeyword.trim()) count++;
    if (searchQuery.trim()) count++;
    return count;
  }, [
    selectedDesa,
    selectedDusun,
    selectedSls,
    selectedCategory,
    coordFilter,
    addressKeyword,
    searchQuery,
  ]);

  const totalPages = Math.ceil(filteredResults.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredResults.slice(start, start + pageSize);
  }, [filteredResults, safePage, pageSize]);

  const rangeStart = filteredResults.length > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const rangeEnd = Math.min(safePage * pageSize, filteredResults.length);

  const handleKecChange = (val: string) => {
    setSelectedKec(val);
    setSelectedDesa("Semua");
    setSelectedDusun("Semua");
    setSelectedSls("Semua");
    setCurrentPage(1);
  };

  const handleDesaChange = (val: string) => {
    if (!val || val === "Semua") {
      setSelectedDesa("Semua");
      setSelectedDusun("Semua");
      setSelectedSls("Semua");
      setCurrentPage(1);
      return;
    }

    if (val.includes("::")) {
      const [parentKec, targetDesa] = val.split("::");
      setSelectedKec(parentKec);
      setSelectedDesa(targetDesa);
    } else {
      setSelectedDesa(val);
    }
    setSelectedDusun("Semua");
    setSelectedSls("Semua");
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSelectedDesa("Semua");
    setSelectedDusun("Semua");
    setSelectedSls("Semua");
    setSelectedCategory("all");
    setCoordFilter("all");
    setSearchQuery("");
    setAddressKeyword("");
    setCurrentPage(1);
  };

  const handleViewOnMap = (item: SearchEntityResult) => {
    store.setDatasetVersion(datasetVersion);
    store.setMapVisualizationMode("markers");
    store.setFilter("filterKecamatan", item.idkec);
    store.setFilter("filterDesa", item.iddesa || "Semua");
    store.setFilter(
      "filterDusun",
      selectedDusun !== "Semua" ? selectedDusun : item.dusun || "Semua",
    );
    store.setFilter(
      "filterSls",
      selectedSls !== "Semua"
        ? selectedSls
        : !item.hasCoords && item.idsls
          ? item.idsls
          : "Semua",
    );
    store.setFilter("filterNama", "");
    store.setStatisticsOpen(false);

    if (item.isOutsideSls && !store.highlightAnomalies) {
      store.toggleHighlightAnomalies();
    }

    if (item.category === "usaha" && !store.showUsaha) {
      store.toggleLayer("showUsaha");
    } else if (item.category === "usaha-digital" && !store.showUsahaDigital) {
      store.toggleLayer("showUsahaDigital");
    } else if (item.category === "usaha-pertanian" && !store.showUsahaPertanian) {
      store.toggleLayer("showUsahaPertanian");
    } else if (item.category === "rt" && !store.showRt) {
      store.toggleLayer("showRt");
    } else if (item.category === "bangunan" && !store.showBangunanLainnya) {
      store.toggleLayer("showBangunanLainnya");
    }

    if (item.lat !== null && item.lng !== null) {
      store.setFocusedClusterPoint({
        lng: item.lng,
        lat: item.lat,
        count: 1,
        slsId: item.idsls,
        title: item.nama,
      });
    } else {
      store.setFocusedClusterPoint(null);
    }

    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full px-4 sm:px-6 lg:px-8 2xl:px-10 py-6 space-y-5">
        {/* Header bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="h-9 px-3 text-xs gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Peta
            </Button>
            <div>
              <h1 className="text-lg font-semibold tracking-tight flex items-center gap-2">
                Pencarian Data Spasial
                <span className="rounded-md border bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {REGIONS[kabupatenId]?.shortName}
                </span>
              </h1>
              <p className="text-xs text-muted-foreground">
                Pencarian detail entitas usaha, KK, dan bangunan berjenjang hingga tingkat RT/RW
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
              {(["se2026", "prelist"] as const).map((ver) => (
                <button
                  key={ver}
                  type="button"
                  onClick={() => {
                    setDatasetVersion(ver);
                    setSelectedDusun("Semua");
                    setSelectedSls("Semua");
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    datasetVersion === ver
                      ? "bg-background text-foreground shadow-sm border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Database className="w-3 h-3 text-primary" />
                  {ver === "se2026" ? "SE 2026" : "Prelist"}
                </button>
              ))}
            </div>
            <ModeToggle />
          </div>
        </div>

        {/* ── Layout 2 Kolom: Kiri Ilustrasi & Ringkasan, Kanan Filter Detail & Tabel ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Kiri: Panel Ilustrasi Pencarian */}
          <div className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-6">
            <SearchIllustrationPanel
              regionBreadcrumb={regionBreadcrumb}
              totalLoaded={searchDataQuery.data?.results.length || 0}
              totalMatched={filteredResults.length}
              withCoordsCount={withCoordsCount}
              isLoading={searchDataQuery.isLoading}
              hasSearchQuery={Boolean(searchQuery.trim() || addressKeyword.trim())}
              breakdown={categoryBreakdown}
            />
          </div>

          {/* Kanan: Panel Filter Detail & Tabel Hasil */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-4 min-w-0">
            {/* Filter Controls Card */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 bg-muted/20">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-semibold text-foreground">
                    Filter Pencarian Lengkap
                  </span>
                  {activeDetailFilterCount > 0 && (
                    <span
                      className={`${NUM} rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-semibold`}
                    >
                      {activeDetailFilterCount} aktif
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  disabled={activeDetailFilterCount === 0}
                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground gap-1"
                >
                  <Eraser className="w-3 h-3" /> Reset filter
                </Button>
              </div>

              <div className="p-4 space-y-3.5">
                {/* Baris 1: Kata kunci utama + Filter alamat/kegiatan */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7 space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Kata kunci nama / kode SLS
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setCurrentPage(1);
                        }}
                        placeholder="Cari nama usaha, KK, bangunan, atau ID SLS..."
                        className="pl-9 pr-8 h-9 text-xs bg-background"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery("");
                            setCurrentPage(1);
                          }}
                          aria-label="Hapus pencarian utama"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="sm:col-span-5 space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Filter alamat / jalan / kegiatan
                    </label>
                    <div className="relative">
                      <Input
                        value={addressKeyword}
                        onChange={(e) => {
                          setAddressKeyword(e.target.value);
                          setCurrentPage(1);
                        }}
                        placeholder="Contoh: Jl. Diponegoro, warung..."
                        className="pr-8 h-9 text-xs bg-background"
                      />
                      {addressKeyword && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddressKeyword("");
                            setCurrentPage(1);
                          }}
                          aria-label="Hapus filter alamat"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Baris 2: Hierarki Wilayah 4 Level */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      1. Kecamatan
                    </label>
                    <SearchableCombobox
                      options={kecOptions}
                      value={effectiveKec || undefined}
                      placeholder="Pilih Kecamatan..."
                      emptyText="Kecamatan tidak ditemukan."
                      onValueChange={handleKecChange}
                      className="h-9 bg-background"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      2. Desa / Kelurahan
                    </label>
                    <SearchableCombobox
                      options={desaOptions}
                      value={selectedDesa}
                      placeholder="Pilih Desa..."
                      emptyText="Desa tidak ditemukan."
                      disabled={desaOptions.length <= 1}
                      onValueChange={handleDesaChange}
                      className="h-9 bg-background"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      3. Dusun / Lingkungan
                    </label>
                    <SearchableCombobox
                      options={dusunOptions}
                      value={selectedDusun}
                      placeholder="Semua Dusun"
                      emptyText="Dusun belum tersedia."
                      disabled={dusunOptions.length <= 1}
                      onValueChange={(val) => {
                        setSelectedDusun(val || "Semua");
                        setSelectedSls("Semua");
                        setCurrentPage(1);
                      }}
                      className="h-9 bg-background"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      4. RT / RW (SLS)
                    </label>
                    <SearchableCombobox
                      options={slsOptions}
                      value={selectedSls}
                      placeholder="Semua RT / RW"
                      emptyText="RT / RW belum tersedia."
                      disabled={slsOptions.length <= 1}
                      onValueChange={(val) => {
                        setSelectedSls(val || "Semua");
                        setCurrentPage(1);
                      }}
                      className="h-9 bg-background"
                    />
                  </div>
                </div>

                {/* Baris 3: Kategori & Status Koordinat */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      5. Kategori entitas
                    </label>
                    <Select
                      value={selectedCategory}
                      onValueChange={(val) => {
                        setSelectedCategory(val as SearchEntityCategory);
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger className="w-full h-9 text-xs bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all" className="text-xs">
                          Semua Kategori
                        </SelectItem>
                        {CATEGORY_OPTIONS.map((opt) => (
                          <SelectItem
                            key={opt.key}
                            value={opt.key}
                            className="text-xs"
                          >
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      6. Status titik GPS / peta
                    </label>
                    <Select
                      value={coordFilter}
                      onValueChange={(val) => {
                        setCoordFilter(val as CoordFilter);
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger className="w-full h-9 text-xs bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all" className="text-xs">
                          Semua Posisi Titik GPS
                        </SelectItem>
                        <SelectItem value="inside-sls" className="text-xs">
                          Sesuai Batas SLS
                        </SelectItem>
                        <SelectItem value="outside-sls" className="text-xs">
                          Di Luar Batas SLS (Titik Nyasar)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>

            {/* Loading Progress */}
            {searchDataQuery.isLoading && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg border bg-muted/30 text-xs text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                <span>
                  {loadProgress
                    ? `Memuat data ${loadProgress.kecName} (${loadProgress.current}/${loadProgress.total} kecamatan)...`
                    : "Memuat dataset wilayah terpilih..."}
                </span>
              </div>
            )}

            {/* Results Table */}
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Hasil Pencarian
                </span>
                <span
                  className={`${NUM} rounded-md border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground`}
                >
                  {filteredResults.length.toLocaleString()} ditemukan
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 w-10 text-center font-medium">#</th>
                      <th className="px-4 py-2.5 min-w-[190px] font-medium">
                        Nama &amp; Detail
                      </th>
                      <th className="px-4 py-2.5 min-w-[180px] font-medium">
                        Alamat &amp; GPS
                      </th>
                      <th className="px-4 py-2.5 min-w-[175px] font-medium">
                        Wilayah (Desa / RT-RW)
                      </th>
                      <th className="px-4 py-2.5 min-w-[120px] font-medium">
                        Kategori
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {paginatedRows.length > 0 ? (
                      paginatedRows.map((item, idx) => {
                        const rowNumber = (safePage - 1) * pageSize + idx + 1;
                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-muted/30 transition-colors"
                          >
                            <td
                              className={`${NUM} px-4 py-2.5 text-center text-[11px] text-muted-foreground`}
                            >
                              {rowNumber}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="font-medium text-foreground">
                                {item.nama}
                              </div>
                              <div className="text-[10px] text-muted-foreground mt-0.5">
                                {item.detail}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                              <div className="flex items-start gap-1.5">
                                <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                                <span>{item.alamat}</span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <Crosshair
                                  className={`w-2.5 h-2.5 shrink-0 ${
                                    item.isOutsideSls
                                      ? "text-destructive"
                                      : item.hasCoords
                                        ? "text-emerald-500"
                                        : "text-muted-foreground/50"
                                  }`}
                                />
                                <span
                                  className={
                                    item.isOutsideSls
                                      ? `${NUM} text-destructive font-medium`
                                      : item.hasCoords
                                        ? `${NUM} text-emerald-600 dark:text-emerald-400`
                                        : "text-muted-foreground/70"
                                  }
                                >
                                  {item.hasCoords && item.lat !== null && item.lng !== null
                                    ? `${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}`
                                    : "Tanpa koordinat"}
                                </span>
                                {item.isOutsideSls && (
                                  <span
                                    className="rounded border border-destructive/30 bg-destructive/10 text-destructive px-1.5 py-0.2 text-[9px] font-medium"
                                    title={
                                      item.actualSlsName
                                        ? `Koordinat berada di wilayah ${item.actualSlsName}`
                                        : "Koordinat berada di luar poligon SLS tercatat"
                                    }
                                  >
                                    Di luar SLS
                                    {item.deviationDistanceMeters
                                      ? ` (${item.deviationDistanceMeters}m)`
                                      : ""}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="text-[11px] font-medium text-foreground">
                                {item.desaName
                                  ? `${item.desaName}, ${item.kecName}`
                                  : item.kecName}
                              </div>
                              {(item.rtRw || item.dusun) && (
                                <div className="text-[10px] text-muted-foreground mt-0.5">
                                  {[item.rtRw, item.dusun].filter(Boolean).join(" • ")}
                                </div>
                              )}
                              {item.idsls && (
                                <div
                                  className={`${NUM} text-[10px] text-muted-foreground/80 mt-0.5`}
                                >
                                  {item.idsls}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground whitespace-nowrap">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${item.dotColor}`}
                                />
                                {item.categoryLabel}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleViewOnMap(item)}
                                className="h-7 text-[11px] px-2.5 gap-1 whitespace-nowrap"
                              >
                                <MapPin className="w-3 h-3 text-primary" />
                                {item.hasCoords ? "Lihat di Peta" : "Buka SLS"}
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-12 text-center text-muted-foreground text-xs"
                        >
                          {searchDataQuery.isLoading
                            ? "Sedang memuat data..."
                            : "Tidak ada data yang cocok dengan filter pencarian."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer pagination */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-4 py-2.5 border-t bg-muted/20 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[11px] text-muted-foreground">
                    Menampilkan{" "}
                    <strong className={`${NUM} text-foreground font-medium`}>
                      {rangeStart.toLocaleString()}
                    </strong>
                    {" – "}
                    <strong className={`${NUM} text-foreground font-medium`}>
                      {rangeEnd.toLocaleString()}
                    </strong>{" "}
                    dari{" "}
                    <strong className={`${NUM} text-foreground font-medium`}>
                      {filteredResults.length.toLocaleString()}
                    </strong>{" "}
                    data
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground">
                      Tampilkan:
                    </span>
                    <Select
                      value={String(pageSize)}
                      onValueChange={(val) => {
                        setPageSize(Number(val));
                        setCurrentPage(1);
                      }}
                    >
                      <SelectTrigger className="h-7 w-[70px] text-[11px] px-2 bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent align="start">
                        {ENTITY_PREVIEW_PAGE_SIZES.map((sz) => (
                          <SelectItem
                            key={sz}
                            value={String(sz)}
                            className="text-xs"
                          >
                            {sz}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={safePage === 1}
                      className="h-7 text-xs px-2 gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Prev
                    </Button>
                    <span
                      className={`${NUM} text-[11px] font-medium px-2 text-muted-foreground`}
                    >
                      {safePage} / {totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setCurrentPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={safePage === totalPages}
                      className="h-7 text-xs px-2 gap-1"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
