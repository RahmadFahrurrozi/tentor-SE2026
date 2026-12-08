import type { FeatureCollection, Geometry, LineString, Position } from "geojson";
import type {
  BoundaryGeoJson,
  BuildingFeature,
  BuildingFeatureCollection,
  PointFeatureCollection,
  SlsGeoJson,
  SpatialRecord,
} from "@/types/spatial.types";
import {
  convertBangunanToGeoJson,
  generateSyntheticBuildingForPoint,
  getPolygonRings,
  isPointInPolygon,
} from "@/utils/dataProcessing";
import { getSlsId, isSlsMatch, normalizeSlsId, type ParsedSls } from "@/utils/slsHelper";

export interface WilayahFilterParams {
  filterKecamatan: string | null;
  filterDesa: string | null;
  filterDusun: string | null;
  filterSls: string | null;
  filterNama?: string | null;
}

export function getGeometryCentroid(
  geometry: Geometry | null | undefined,
): [number, number] | null {
  if (!geometry || !("coordinates" in geometry) || !geometry.coordinates) {
    return null;
  }

  let sumX = 0;
  let sumY = 0;
  let count = 0;

  const processCoords = (coords: unknown): void => {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === "number" && typeof coords[1] === "number") {
      sumX += coords[0];
      sumY += coords[1];
      count++;
    } else {
      coords.forEach(processCoords);
    }
  };

  processCoords(geometry.coordinates as Position[] | Position[][] | Position[][][]);
  if (count === 0) return null;
  return [sumX / count, sumY / count];
}

export function getPointsNearBuilding(
  buildingCoords: [number, number] | null,
  dataUsaha: SpatialRecord[],
  dataUsahaDigital: SpatialRecord[],
  dataRumahTangga: SpatialRecord[],
  maxDistance = 0.00025,
): { usaha: SpatialRecord[]; rt: SpatialRecord[]; isMixed: boolean } {
  if (!buildingCoords) return { usaha: [], rt: [], isMixed: false };

  const [bx, by] = buildingCoords;
  const maxDistSq = maxDistance * maxDistance;

  const filterNear = (list: SpatialRecord[]): SpatialRecord[] => {
    if (!list || list.length === 0) return [];
    const res: SpatialRecord[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const ux = parseFloat(String(item["long final"] || item["long"] || item.lon || ""));
      const uy = parseFloat(String(item["lat final"] || item.lat || ""));
      if (isNaN(ux) || isNaN(uy)) continue;
      const dx = Math.abs(ux - bx);
      if (dx >= maxDistance) continue;
      const dy = Math.abs(uy - by);
      if (dy >= maxDistance) continue;
      if (dx * dx + dy * dy < maxDistSq) {
        res.push(item);
      }
    }
    return res;
  };

  const nearUsaha = filterNear(dataUsaha);
  const nearUsahaDigital = filterNear(dataUsahaDigital);
  const nearRt = filterNear(dataRumahTangga);

  const totalUsaha = nearUsaha.length + nearUsahaDigital.length;
  const totalRt = nearRt.length;

  return {
    usaha: [...nearUsaha, ...nearUsahaDigital],
    rt: nearRt,
    isMixed: totalUsaha > 0 && totalRt > 0,
  };
}

export function filterDataByDesaAndSearch(
  data: SpatialRecord[],
  filters: Omit<WilayahFilterParams, "filterKecamatan">,
  parsedSlsMap: Map<string, ParsedSls>,
): SpatialRecord[] {
  if (!data || !data.length) return [];
  let filtered = data;

  if (filters.filterDesa && filters.filterDesa !== "Semua") {
    const targetDesa = normalizeSlsId(filters.filterDesa);
    filtered = filtered.filter((row) => {
      const props = row.properties as Record<string, unknown> | undefined;
      let desaId = String(
        row["iddesa"] ||
          row["id_desa"] ||
          row["desa_id"] ||
          row["kode_desa"] ||
          props?.iddesa ||
          props?.id_desa ||
          "",
      );

      if (!desaId) {
        const str = getSlsId(row);
        if (str.length >= 10) {
          desaId = str.substring(0, 10);
        }
      }
      return normalizeSlsId(desaId) === targetDesa;
    });
  }

  if (filters.filterSls && filters.filterSls !== "Semua") {
    const targetSls = filters.filterSls;
    filtered = filtered.filter((row) => {
      const str = getSlsId(row);
      return isSlsMatch(str, targetSls);
    });
  } else if (filters.filterDusun && filters.filterDusun !== "Semua") {
    filtered = filtered.filter((row) => {
      const str = getSlsId(row);
      const parsed =
        parsedSlsMap.get(str) ||
        (str.length >= 14 ? parsedSlsMap.get(str.substring(0, 14)) : undefined);
      return Boolean(parsed && parsed.dusun === filters.filterDusun);
    });
  }

  if (filters.filterNama && filters.filterNama.trim() !== "") {
    const query = filters.filterNama.toLowerCase().trim();
    filtered = filtered.filter((row) => {
      const nama = String(
        row["nama final"] ||
          row["nama_krt"] ||
          row["nama"] ||
          row["nama_kpl"] ||
          row["nm_project"] ||
          "",
      ).toLowerCase();
      const alamat = String(
        row["deskripsi_project"] ||
          row["alamat final"] ||
          row["alamat"] ||
          "",
      ).toLowerCase();
      const kategori = String(
        row["kategori"] ||
          row["jenis_rt"] ||
          row["tipe_landmark"] ||
          row["kategori_landmark"] ||
          "",
      ).toLowerCase();
      return (
        nama.includes(query) ||
        alamat.includes(query) ||
        kategori.includes(query)
      );
    });
  }

  return filtered;
}

export function filterSlsByWilayah(
  processedSls: SlsGeoJson | null,
  filters: Omit<WilayahFilterParams, "filterNama">,
  parsedSlsMap: Map<string, ParsedSls>,
): SlsGeoJson | null {
  if (!processedSls) return null;
  if (!filters.filterKecamatan || filters.filterKecamatan === "Semua") {
    return { ...processedSls, features: [] };
  }

  const byKec = processedSls.features.filter((f) => {
    const idslsStr = String(f.properties.idsls_str || "");
    const iddesa = f.properties.iddesa || idslsStr.substring(0, 10);
    const idkec =
      f.properties.idkec ||
      f.properties.id_kec ||
      idslsStr.substring(0, 7) ||
      String(iddesa).substring(0, 7);
    return String(idkec) === String(filters.filterKecamatan);
  });

  let current = byKec;
  if (filters.filterDesa && filters.filterDesa !== "Semua") {
    current = current.filter((f) => {
      const iddesa =
        f.properties.iddesa ||
        String(f.properties.idsls_str || "").substring(0, 10);
      return String(iddesa) === filters.filterDesa;
    });
  }

  if (filters.filterSls && filters.filterSls !== "Semua") {
    current = current.filter((f) => {
      const str = String(f.properties.idsls_str || f.properties.idsls || "");
      return str === filters.filterSls;
    });
  } else if (filters.filterDusun && filters.filterDusun !== "Semua") {
    current = current.filter((f) => {
      const str = String(f.properties.idsls_str || f.properties.idsls || "");
      const parsed = parsedSlsMap.get(str);
      return Boolean(parsed && parsed.dusun === filters.filterDusun);
    });
  }

  return { ...processedSls, features: current };
}

export function selectDesaBoundaryGeoJson(
  dataDesa: BoundaryGeoJson | null,
  dataSls: SlsGeoJson | null,
  filterKecamatan: string | null,
): BoundaryGeoJson | SlsGeoJson | null {
  if (filterKecamatan === "Semua" || !filterKecamatan) return null;

  if (dataDesa?.features?.length) {
    const features = dataDesa.features.filter((f) => {
      const idkec =
        f.properties.idkec ||
        f.properties.id_kec ||
        String(f.properties.iddesa || "").substring(0, 7);
      return String(idkec) === String(filterKecamatan);
    });
    if (features.length > 0) {
      return { type: "FeatureCollection", features };
    }
  }

  if (dataSls?.features?.length) {
    const features = dataSls.features.filter((f) => {
      const idkec =
        f.properties.idkec ||
        f.properties.id_kec ||
        String(f.properties.idsls_str || "").substring(0, 7);
      return String(idkec) === String(filterKecamatan);
    });
    return { type: "FeatureCollection", features };
  }

  return null;
}

export function selectDesaSelectedGeoJson(
  dataDesa: BoundaryGeoJson | null,
  dataSls: SlsGeoJson | null,
  filterDesa: string | null,
): BoundaryGeoJson | SlsGeoJson | null {
  if (filterDesa === "Semua" || !filterDesa) return null;

  if (dataDesa?.features?.length) {
    const features = dataDesa.features.filter((f) => {
      const iddesa =
        f.properties.iddesa || f.properties.id_desa || f.properties.id;
      return String(iddesa) === String(filterDesa);
    });
    if (features.length > 0) {
      return { type: "FeatureCollection", features };
    }
  }

  if (dataSls?.features?.length) {
    const features = dataSls.features.filter((f) => {
      const iddesa =
        f.properties.iddesa ||
        String(f.properties.idsls_str || "").substring(0, 10);
      return String(iddesa) === String(filterDesa);
    });
    return { type: "FeatureCollection", features };
  }

  return null;
}

export function filterAnomaliesIfEnabled(
  geo: PointFeatureCollection | null,
  onlyAnomalies: boolean,
): PointFeatureCollection | null {
  if (!geo || !onlyAnomalies) return geo;
  return {
    ...geo,
    features: geo.features.filter((f) => f.properties?.is_anomaly === true),
  };
}

export interface BuildBangunanParams {
  dataBangunan: SpatialRecord[];
  dataUsaha: SpatialRecord[];
  dataUsahaDigital: SpatialRecord[];
  dataUsahaPertanian: SpatialRecord[];
  dataRumahTangga: SpatialRecord[];
  dataBangunanLainnya: SpatialRecord[];
  filters: WilayahFilterParams;
  parsedSlsMap: Map<string, ParsedSls>;
  showSyntheticBuildings: boolean;
  layerToggles: {
    showUsaha: boolean;
    showUsahaDigital: boolean;
    showUsahaPertanian: boolean;
    showRt: boolean;
    showBangunanLainnya: boolean;
  };
}

export function buildBangunanGeoJson({
  dataBangunan,
  dataUsaha,
  dataUsahaDigital,
  dataUsahaPertanian,
  dataRumahTangga,
  dataBangunanLainnya,
  filters,
  parsedSlsMap,
  showSyntheticBuildings,
  layerToggles,
}: BuildBangunanParams): BuildingFeatureCollection | null {
  if (!dataBangunan.length || filters.filterKecamatan === "Semua") return null;

  let filteredBuildings = dataBangunan;
  if (filters.filterDesa && filters.filterDesa !== "Semua") {
    const targetDesa = normalizeSlsId(filters.filterDesa);
    filteredBuildings = filteredBuildings.filter((row) => {
      const idslsStr = getSlsId(row);
      return idslsStr.substring(0, 10) === targetDesa;
    });
  }

  if (filters.filterSls && filters.filterSls !== "Semua") {
    const targetSls = filters.filterSls;
    filteredBuildings = filteredBuildings.filter((row) => {
      const str = getSlsId(row);
      return isSlsMatch(str, targetSls);
    });
  } else if (filters.filterDusun && filters.filterDusun !== "Semua") {
    filteredBuildings = filteredBuildings.filter((row) => {
      const str = getSlsId(row);
      const parsed =
        parsedSlsMap.get(str) ||
        (str.length >= 14 ? parsedSlsMap.get(str.substring(0, 14)) : undefined);
      return Boolean(parsed && parsed.dusun === filters.filterDusun);
    });
  }

  const geo = convertBangunanToGeoJson(filteredBuildings);

  const activeUsaha = filterDataByDesaAndSearch(dataUsaha, filters, parsedSlsMap);
  const activeUsahaDigital = filterDataByDesaAndSearch(
    dataUsahaDigital,
    filters,
    parsedSlsMap,
  );
  const activeRt = filterDataByDesaAndSearch(dataRumahTangga, filters, parsedSlsMap);

  const usahaBySls: Record<string, SpatialRecord[]> = {};
  const rtBySls: Record<string, SpatialRecord[]> = {};

  activeUsaha.forEach((u) => {
    const sls = String(u["idsls_str"] || u["idsls final"] || "");
    if (!usahaBySls[sls]) usahaBySls[sls] = [];
    usahaBySls[sls].push(u);
  });

  activeUsahaDigital.forEach((u) => {
    const sls = String(u["idsls_str"] || u["idsls final"] || "");
    if (!usahaBySls[sls]) usahaBySls[sls] = [];
    usahaBySls[sls].push(u);
  });

  activeRt.forEach((r) => {
    const sls = String(r["idsls_str"] || r["idsls final"] || "");
    if (!rtBySls[sls]) rtBySls[sls] = [];
    rtBySls[sls].push(r);
  });

  geo.features = geo.features.map((feature) => {
    const sls = String(feature.properties?.idsls_str || "");
    const slsUsaha = usahaBySls[sls] || [];
    const slsRt = rtBySls[sls] || [];

    if (slsUsaha.length > 0 && slsRt.length > 0) {
      const centroid = getGeometryCentroid(feature.geometry);
      const nearInfo = getPointsNearBuilding(centroid, slsUsaha, [], slsRt);

      if (nearInfo.isMixed) {
        return {
          ...feature,
          properties: {
            ...feature.properties,
            is_mixed: true,
            status_bangunan: "Campuran",
            near_usaha: JSON.stringify(nearInfo.usaha),
            near_rt: JSON.stringify(nearInfo.rt),
          },
        };
      }
    }
    return feature;
  });

  if (showSyntheticBuildings === true) {
    const existingBuildings = geo.features
      .map((f) => ({
        centroid: getGeometryCentroid(f.geometry),
        rings: getPolygonRings(f.geometry),
      }))
      .filter((b) => b.centroid || b.rings.length > 0);

    const CELL_SIZE = 0.001;
    const getCellKey = (lngVal: number, latVal: number) =>
      `${Math.floor(lngVal / CELL_SIZE)}_${Math.floor(latVal / CELL_SIZE)}`;

    const spatialGrid: Record<string, typeof existingBuildings> = {};

    const addToGrid = (b: (typeof existingBuildings)[0]) => {
      if (!b.centroid) return;
      const key = getCellKey(b.centroid[0], b.centroid[1]);
      if (!spatialGrid[key]) spatialGrid[key] = [];
      spatialGrid[key].push(b);
    };

    existingBuildings.forEach(addToGrid);

    const activePertanian = filterDataByDesaAndSearch(
      dataUsahaPertanian,
      filters,
      parsedSlsMap,
    );
    const activeBangunanLainnya = filterDataByDesaAndSearch(
      dataBangunanLainnya || [],
      filters,
      parsedSlsMap,
    );

    const allActivePoints: Array<SpatialRecord & { _type: string }> = [];
    if (layerToggles.showUsaha) {
      allActivePoints.push(
        ...activeUsaha.map((p) => ({ ...p, _type: "Usaha Biasa" })),
      );
    }
    if (layerToggles.showUsahaDigital) {
      allActivePoints.push(
        ...activeUsahaDigital.map((p) => ({ ...p, _type: "Usaha Digital" })),
      );
    }
    if (layerToggles.showUsahaPertanian) {
      allActivePoints.push(
        ...activePertanian.map((p) => ({ ...p, _type: "Usaha Pertanian" })),
      );
    }
    if (layerToggles.showRt) {
      allActivePoints.push(
        ...activeRt.map((p) => ({ ...p, _type: "Rumah Tangga" })),
      );
    }
    if (layerToggles.showBangunanLainnya) {
      allActivePoints.push(
        ...activeBangunanLainnya.map((p) => ({
          ...p,
          _type: "Bangunan Lainnya",
        })),
      );
    }

    if (allActivePoints.length === 0) {
      allActivePoints.push(
        ...activeUsaha.map((p) => ({ ...p, _type: "Usaha Biasa" })),
        ...activeUsahaDigital.map((p) => ({ ...p, _type: "Usaha Digital" })),
        ...activePertanian.map((p) => ({ ...p, _type: "Usaha Pertanian" })),
        ...activeRt.map((p) => ({ ...p, _type: "Rumah Tangga" })),
        ...activeBangunanLainnya.map((p) => ({
          ...p,
          _type: "Bangunan Lainnya",
        })),
      );
    }

    const maxDistDegree = 0.00007;
    const maxDistSq = maxDistDegree * maxDistDegree;

    allActivePoints.forEach((point, idx) => {
      const lat = parseFloat(
        String(
          point["lat final"] ||
            point["lat_final"] ||
            point.lat ||
            point.LAT ||
            point.latitude ||
            point.y ||
            "",
        ),
      );
      const lng = parseFloat(
        String(
          point["long final"] ||
            point["long_final"] ||
            point["long"] ||
            point["lon"] ||
            point.LON ||
            point.longitude ||
            point.x ||
            "",
        ),
      );

      if (isNaN(lat) || isNaN(lng)) return;

      let isNearBuildingArea = false;

      const px = Math.floor(lng / CELL_SIZE);
      const py = Math.floor(lat / CELL_SIZE);

      for (let dx = -1; dx <= 1 && !isNearBuildingArea; dx++) {
        for (let dy = -1; dy <= 1 && !isNearBuildingArea; dy++) {
          const key = `${px + dx}_${py + dy}`;
          const candidateBuildings = spatialGrid[key];
          if (!candidateBuildings) continue;

          for (const b of candidateBuildings) {
            for (const ring of b.rings) {
              if (isPointInPolygon([lng, lat], ring)) {
                isNearBuildingArea = true;
                break;
              }
              for (const [vx, vy] of ring) {
                const d2 = (lng - vx) ** 2 + (lat - vy) ** 2;
                if (d2 <= maxDistSq) {
                  isNearBuildingArea = true;
                  break;
                }
              }
              if (isNearBuildingArea) break;
            }
            if (isNearBuildingArea) break;

            if (b.centroid) {
              const d2 =
                (lng - b.centroid[0]) ** 2 + (lat - b.centroid[1]) ** 2;
              if (d2 <= maxDistSq) {
                isNearBuildingArea = true;
                break;
              }
            }
          }
        }
      }

      if (!isNearBuildingArea) {
        const synthGeom = generateSyntheticBuildingForPoint(lat, lng, 6);
        const kategoriBangunan =
          typeof point.kategori_bangunan === "string"
            ? point.kategori_bangunan
            : undefined;
        const synthFeature: BuildingFeature = {
          type: "Feature",
          geometry: synthGeom,
          properties: {
            ...point,
            id_bangunan: `SYNTH_${point.id || idx}`,
            idsls_str: String(point.idsls_str || point["idsls final"] || ""),
            status_bangunan:
              point._type === "Rumah Tangga"
                ? "Rumah Tangga"
                : point._type === "Bangunan Lainnya"
                  ? kategoriBangunan || "Bangunan Lainnya"
                  : "Bangunan Usaha",
            nama_bangunan: `Bangunan Sintetis (${point._type} 6m × 6m)`,
            is_synthetic: true,
            tinggi_bangunan:
              point._type === "Rumah Tangga"
                ? 3.0
                : point._type === "Bangunan Lainnya"
                  ? 3.5
                  : 3.8,
            _type: point._type,
            kategori_bangunan: kategoriBangunan,
            nama: String(
              point["nama final"] ||
                point.nama ||
                kategoriBangunan ||
                "Bangunan Lainnya",
            ),
          },
        };
        geo.features.push(synthFeature);

        const newBuilding = {
          centroid: [lng, lat] as [number, number],
          rings: getPolygonRings(synthGeom),
        };
        addToGrid(newBuilding);
      }
    });
  }

  return geo;
}

export function buildDiscrepancyLineGeoJson(
  p: SpatialRecord | null,
): FeatureCollection<LineString> {
  if (
    !p ||
    !p.is_anomaly ||
    p.recorded_centroid_lng === undefined ||
    p.recorded_centroid_lat === undefined
  ) {
    return { type: "FeatureCollection", features: [] };
  }

  const ptLng = Number(
    p.long_final ?? p.longitude ?? p["long final"] ?? p.long ?? p.lon,
  );
  const ptLat = Number(p.lat_final ?? p.latitude ?? p["lat final"] ?? p.lat);
  if (!ptLng || !ptLat || isNaN(ptLng) || isNaN(ptLat)) {
    return { type: "FeatureCollection", features: [] };
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: [
            [ptLng, ptLat],
            [Number(p.recorded_centroid_lng), Number(p.recorded_centroid_lat)],
          ],
        },
        properties: {
          deviation_distance_meters: p.deviation_distance_meters,
          recorded_sls_name: p.recorded_sls_name || p.recorded_sls_id,
          actual_sls_name: p.actual_sls_name || p.actual_sls_id,
        },
      },
    ],
  };
}
