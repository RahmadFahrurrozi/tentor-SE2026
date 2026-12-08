import { useEffect, useMemo } from "react";
import { useMapStore } from "@/store/mapStore";
import { useAuthStore } from "@/store/auth-store";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { extractDusunAndSlsList, extractKecamatans } from "@/utils/slsHelper";
import { getUserRegionAccess } from "@/utils/regionAccess";
import type { SpatialDataResult } from "@/types/spatial.types";

/**
 * Custom Hook: useSidebarControls
 * 
 * Mengelola seluruh logika state filter wilayah, autentikasi user, 
 * hak akses role (Admin/PML/PPL), serta handler reset filter pada Sidebar.
 */
export function useSidebarControls(spatialData: Partial<SpatialDataResult>) {
  // ── 1. Store & Auth Hooks ───────────────────────────────────────────────────
  
  const store = useMapStore();
  const { setKabupaten, setFilter, selectedKabupaten, filterKecamatan, filterDesa } = store;
  const { profile, user } = useAuthStore();
  const { logout, isLoggingOut } = useAuth();

  // ── 2. Data Spatial & Role Extraction ───────────────────────────────────────
  
  const { dataSls, wilayahManifest, assignments = [] } = spatialData || {};
  const role = profile?.role ?? "ppl";

  // ── 2b. Region Access Control ───────────────────────────────────────────────
  const regionAccess = useMemo(() => {
    return getUserRegionAccess(profile, user, assignments);
  }, [profile, user, assignments]);

  // Otomatis kunci kabupaten jika user hanya punya akses ke 1 wilayah
  useEffect(() => {
    if (regionAccess.lockedKabupaten) {
      if (selectedKabupaten !== regionAccess.lockedKabupaten) {
        setKabupaten(regionAccess.lockedKabupaten);
      }
    }
  }, [regionAccess.lockedKabupaten, selectedKabupaten, setKabupaten]);

  // ── 3. Filter & Option Calculations (Memoized) ──────────────────────────────
  
  /**
   * Hook useMemo: Extract daftar ID Kecamatan unik dari assignment penugasan user.
   */
  const assignedKecs = useMemo(() => {
    return Array.from(
      new Set(assignments.map((a) => a.idkec).filter((id): id is string => Boolean(id)))
    );
  }, [assignments]);

  /**
   * Hook useMemo: Extract daftar ID Desa/Kelurahan unik dari assignment penugasan user.
   */
  const assignedDesas = useMemo(() => {
    return Array.from(
      new Set(assignments.map((a) => a.iddesa).filter((id): id is string => Boolean(id)))
    );
  }, [assignments]);

  /**
   * Mengambil array list seluruh kecamatan dari manifest wilayah
   */
  const allKecamatans = useMemo(
    () => extractKecamatans(wilayahManifest),
    [wilayahManifest]
  );

  /**
   * Hook useMemo: Menyaring opsi Kecamatan berdasarkan hak akses Role:
   * - Admin: Menampilkan seluruh Kecamatan se-Kabupaten
   * - PML / PPL: Hanya menampilkan Kecamatan sesuai penugasan
   */
  const kecOptions = useMemo(() => {
    return allKecamatans.filter((k) => {
      if (role === "admin" || role === "pengolahan") return true;
      return assignedKecs.includes(k.idkec);
    });
  }, [allKecamatans, role, assignedKecs]);

  const desaOptions = useMemo(() => {
    const selectedKecObj = allKecamatans.find(
      (k) => String(k.idkec) === String(filterKecamatan)
    );
    const rawDesaOptions = selectedKecObj?.desa || [];
    return rawDesaOptions.filter((d) => {
      if (role !== "ppl") return true;
      return assignedDesas.includes(d.iddesa);
    });
  }, [allKecamatans, filterKecamatan, role, assignedDesas]);

  /**
   * Hook useMemo: Ekstraksi opsi Dusun dan opsi RT/RW (SLS) dari layer GeoJSON `dataSls`
   */
  const { dusunOptions, slsOptions } = useMemo(() => {
    return extractDusunAndSlsList(dataSls, store.filterDesa, store.filterDusun);
  }, [dataSls, store.filterDesa, store.filterDusun]);

  // ── 4. React Effects ────────────────────────────────────────────────────────
  
  useEffect(() => {
    if (role === "ppl" && assignedKecs.length === 1) {
      if (filterKecamatan !== assignedKecs[0]) {
        setFilter("filterKecamatan", assignedKecs[0]);
      }
    }
  }, [role, assignedKecs, filterKecamatan, setFilter]);

  /**
   * Hook useEffect:
   * Otomatis mendaftarkan Desa pertama penugasan untuk user ber-role PPL
   * ketika PPL memilih Kecamatan tertentu.
   */
  useEffect(() => {
    if (
      role === "ppl" &&
      filterKecamatan &&
      filterKecamatan !== "Semua"
    ) {
      const kecamatan = allKecamatans.find(
        (k) => String(k.idkec) === String(filterKecamatan)
      );
      if (kecamatan && kecamatan.desa) {
        const firstAssignedDesa = kecamatan.desa.find((d) =>
          assignedDesas.includes(d.iddesa)
        );
        if (
          firstAssignedDesa &&
          filterDesa !== firstAssignedDesa.iddesa
        ) {
          setFilter("filterDesa", firstAssignedDesa.iddesa);
        }
      }
    }
  }, [filterKecamatan, filterDesa, role, allKecamatans, assignedDesas, setFilter]);

  // ── 5. Action Handlers ───────────────────────────────────────────────────────
  
  /**
   * Action Handler: Reset Filter Wilayah
   * Mengembalikan posisi filter ke default sesuai batasan Role masing-masing user.
   */
  const handleResetFilter = () => {
    if (role === "ppl") {
      if (assignedDesas.length > 0 && allKecamatans.length > 0) {
        let firstKecamatan = null;
        let firstDesa = null;
        for (const kec of allKecamatans) {
          const desaTugas = kec.desa?.find((d) =>
            assignedDesas.includes(d.iddesa)
          );
          if (desaTugas) {
            firstKecamatan = kec.idkec;
            firstDesa = desaTugas.iddesa;
            break;
          }
        }
        store.setFilter("filterKecamatan", firstKecamatan);
        store.setFilter("filterDesa", firstDesa);
        store.setFilter("filterDusun", "Semua");
        store.setFilter("filterSls", "Semua");
        store.setFilter("filterNama", "");
      } else {
        store.resetFilter(role, assignedDesas, allKecamatans);
      }
    } else if (role === "pml") {
      if (kecOptions.length > 0) {
        store.setFilter("filterKecamatan", kecOptions[0].idkec);
        store.setFilter("filterDesa", "Semua");
        store.setFilter("filterDusun", "Semua");
        store.setFilter("filterSls", "Semua");
        store.setFilter("filterNama", "");
      } else {
        store.resetFilter(role, assignedDesas, allKecamatans);
      }
    } else {
      store.resetFilter(role, assignedDesas, allKecamatans);
    }
  };

  // ── 6. User Formatting Helpers ──────────────────────────────────────────────
  
  const userEmail = profile?.email || user?.email || "";
  const userFullName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (userEmail ? userEmail.split("@")[0].replace(/[._-]/g, " ").toUpperCase() : "Pengguna");
  const userInitials =
    userFullName
      .split(" ")
      .filter(Boolean)
      .map((n: string) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "U";

  const displayRole =
    role === "admin"
      ? "Admin"
      : role === "pengolahan"
        ? "Pengolahan"
        : role === "pml"
          ? "PML"
          : role === "ppl"
            ? "PPL"
            : role?.toUpperCase();

  return {
    store,
    role,
    kecOptions,
    desaOptions,
    dusunOptions,
    slsOptions,
    handleResetFilter,
    logout,
    isLoggingOut,
    userEmail,
    userFullName,
    userInitials,
    displayRole,
    regionAccess,
  };
}
