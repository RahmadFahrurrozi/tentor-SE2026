import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useMapStore, type DatasetVersion } from "@/store/mapStore";
import { useAuthStore } from "@/store/auth-store";
import { getUserRegionAccess } from "@/utils/regionAccess";
import { spatialService } from "@/services/spatial.service";
import { processSlsData } from "@/utils/dataProcessing";
import type {
  AssignmentSummary,
  SpatialDataResult,
  SpatialRecord,
} from "@/types/spatial.types";

const EMPTY_RECORDS: SpatialRecord[] = [];
const EMPTY_ASSIGNMENTS: AssignmentSummary[] = [];

export function useSpatialData(
  versionOverride?: DatasetVersion,
): SpatialDataResult {
  const { profile, user } = useAuthStore();
  const selectedKabupaten = useMapStore((state) => state.selectedKabupaten);
  const filterKecamatan = useMapStore((state) => state.filterKecamatan);
  const storeActiveDatasetVersion = useMapStore(
    (state) => state.activeDatasetVersion,
  );
  const setFilter = useMapStore((state) => state.setFilter);

  const activeDatasetVersion = versionOverride ?? storeActiveDatasetVersion;

  // 1. Manifest wilayah
  const manifestQuery = useQuery({
    queryKey: ["wilayah-manifest", selectedKabupaten, activeDatasetVersion],
    queryFn: () =>
      spatialService.getWilayahManifest(
        selectedKabupaten,
        activeDatasetVersion,
      ),
    staleTime: 1000 * 60 * 60,
  });

  // 2. Outline kabupaten & desa
  const kabQuery = useQuery({
    queryKey: ["boundary-kabupaten", selectedKabupaten],
    queryFn: () => spatialService.getKabupatenBoundary(selectedKabupaten),
    staleTime: 1000 * 60 * 60 * 24,
  });

  const desaQuery = useQuery({
    queryKey: ["boundary-desa", selectedKabupaten],
    queryFn: () => spatialService.getDesaBoundary(selectedKabupaten),
    staleTime: 1000 * 60 * 60 * 24,
  });

  // 3. Penugasan user (non-admin)
  const shouldLoadAssignments = Boolean(profile && profile.role !== "admin");
  const assignmentsQuery = useQuery({
    queryKey: ["user-assignments", profile?.id],
    queryFn: () => spatialService.getUserAssignments(profile!.id),
    enabled: shouldLoadAssignments,
    staleTime: 1000 * 60 * 15,
  });

  const assignments = assignmentsQuery.data ?? EMPTY_ASSIGNMENTS;

  // Sync locked kabupaten access
  useEffect(() => {
    const access = getUserRegionAccess(profile, user, assignments);
    if (
      access.lockedKabupaten &&
      selectedKabupaten !== access.lockedKabupaten
    ) {
      useMapStore.getState().setKabupaten(access.lockedKabupaten);
    }
  }, [profile, user, assignments, selectedKabupaten]);

  // Auto-select kecamatan penugasan pertama jika filter masih kosong/invalid
  useEffect(() => {
    if (!shouldLoadAssignments || assignments.length === 0) return;

    const assignedKecs = Array.from(
      new Set(
        assignments
          .map((a) => a.idkec)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    if (assignedKecs.length > 0) {
      const activeKec = useMapStore.getState().filterKecamatan;
      if (
        activeKec === "Semua" ||
        activeKec === null ||
        !assignedKecs.includes(activeKec)
      ) {
        setFilter("filterKecamatan", assignedKecs[0]);
      }
    }
  }, [shouldLoadAssignments, assignments, setFilter]);

  // 4. Fetch chunk spasial per kecamatan via TanStack Query
  const isKecamatanValid = Boolean(
    filterKecamatan && filterKecamatan !== "Semua" && filterKecamatan !== "0",
  );

  const chunksQuery = useQuery({
    queryKey: [
      "spatial-chunks",
      selectedKabupaten,
      activeDatasetVersion,
      filterKecamatan,
    ],
    queryFn: () =>
      spatialService.getKecamatanChunks({
        kecId: String(filterKecamatan),
        selectedKabupaten,
        activeDatasetVersion,
      }),
    enabled: isKecamatanValid,
    staleTime: 1000 * 60 * 60,
  });

  const derivedChunks = useMemo(() => {
    const data = chunksQuery.data;
    if (!isKecamatanValid || !data) {
      return {
        dataUsaha: EMPTY_RECORDS,
        dataUsahaDigital: EMPTY_RECORDS,
        dataUsahaPertanian: EMPTY_RECORDS,
        dataRumahTangga: EMPTY_RECORDS,
        dataBangunan: EMPTY_RECORDS,
        dataBangunanLainnya: EMPTY_RECORDS,
        dataSls: null,
      };
    }

    const activeBangunan =
      (data.bangunan && data.bangunan.length > 0
        ? data.bangunan
        : data.bangunanLainnya) || EMPTY_RECORDS;

    const processedSls = processSlsData(
      data.sls,
      data.usaha || EMPTY_RECORDS,
      data.usahaDigital || EMPTY_RECORDS,
      data.rumahTangga || EMPTY_RECORDS,
      activeBangunan,
      data.usahaPertanian || EMPTY_RECORDS,
      data.bangunanLainnya || EMPTY_RECORDS,
    );

    return {
      dataUsaha: data.usaha || EMPTY_RECORDS,
      dataUsahaDigital: data.usahaDigital || EMPTY_RECORDS,
      dataUsahaPertanian: data.usahaPertanian || EMPTY_RECORDS,
      dataRumahTangga: data.rumahTangga || EMPTY_RECORDS,
      dataBangunan: activeBangunan,
      dataBangunanLainnya: data.bangunanLainnya || EMPTY_RECORDS,
      dataSls: processedSls || data.sls,
    };
  }, [chunksQuery.data, isKecamatanValid]);

  const isLoadingAssignments =
    shouldLoadAssignments && assignmentsQuery.isLoading;

  const isLoading =
    manifestQuery.isLoading ||
    isLoadingAssignments ||
    (isKecamatanValid && chunksQuery.isLoading);

  const error = chunksQuery.error ? (chunksQuery.error as Error).message : null;

  return {
    ...derivedChunks,
    dataKab: kabQuery.data ?? null,
    dataDesa: desaQuery.data ?? null,
    isLoading,
    error,
    wilayahManifest: manifestQuery.data ?? null,
    isLoadingManifest: manifestQuery.isLoading,
    assignments,
    isLoadingAssignments,
  };
}
