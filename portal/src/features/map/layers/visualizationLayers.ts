import type maplibregl from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry, Point } from "geojson";
import { getGeometryCentroid } from "@/features/map/utils/mapDataHelpers";
import { buildSlsSummaryRows } from "@/features/analytics/utils/slsAggregator";
import { normalizeSlsId } from "@/utils/slsHelper";
import type { ChoroplethMetric } from "@/store/mapStore";
import type {
  PointFeatureCollection,
  SlsGeoJson,
  SpatialRecord,
  WilayahManifest,
} from "@/types/spatial.types";

export interface HeatmapPointProperties {
  weight: number;
  category: string;
}

export interface BubbleFeatureProperties {
  idsls_str: string;
  nmsls: string;
  namaDesa: string;
  namaKec: string;
  totalUsaha: number;
  totalUsahaAll: number;
  totalUsahaDigital: number;
  totalUsahaPertanian: number;
  totalRt: number;
  totalBangunan: number;
  totalEntitas: number;
  sudahTerdata: number;
  belumTerdata: number;
  progressPct: number;
  digitalPct: number;
  // Alias properties agar kompatibel langsung dengan buildSlsTooltipHtml
  nmdesa: string;
  nmkec: string;
  total_bangunan: number;
  sudah_terdata: number;
  belum_terdata: number;
  jumlah_usaha: number;
  jumlah_usaha_digital: number;
  jumlah_usaha_pertanian: number;
  jumlah_keluarga: number;
}

export interface ChoroplethBuildParams {
  filteredSls: SlsGeoJson | null;
  dataUsaha?: SpatialRecord[];
  dataUsahaDigital?: SpatialRecord[];
  dataUsahaPertanian?: SpatialRecord[];
  dataRumahTangga?: SpatialRecord[];
  dataBangunan?: SpatialRecord[];
  wilayahManifest?: WilayahManifest | null;
  filterDesa?: string | null;
}

function buildEnrichedSlsRowProps(params: ChoroplethBuildParams) {
  const {
    filteredSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
    filterDesa,
  } = params;

  if (!filteredSls || filteredSls.features.length === 0) {
    return new Map<string, BubbleFeatureProperties>();
  }

  const rows = buildSlsSummaryRows({
    dataSls: filteredSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
    filterDesa,
  });

  const rowBySlsId = new Map(rows.map((r) => [r.idslsStr, r]));
  const result = new Map<string, BubbleFeatureProperties>();

  filteredSls.features.forEach((f) => {
    const props = (f.properties || {}) as Record<string, unknown>;
    const idslsStr = normalizeSlsId(
      props.idsls_str || props.idsls || props.id_sls || props.IDSLS,
    );
    const row = rowBySlsId.get(idslsStr);
    const totalUsaha = row?.totalUsaha ?? 0;
    const totalUsahaDigital = row?.totalUsahaDigital ?? 0;
    const totalUsahaPertanian = row?.totalUsahaPertanian ?? 0;
    const totalRt = row?.totalRt ?? 0;
    const totalBangunan = row?.totalBangunan ?? 0;
    const totalUsahaAll = totalUsaha + totalUsahaDigital + totalUsahaPertanian;
    const totalEntitas = totalUsahaAll + totalRt;
    const digitalPct =
      totalUsahaAll > 0
        ? Math.round((totalUsahaDigital / totalUsahaAll) * 100)
        : 0;

    const namaSls = row?.namaSls || String(props.nmsls || `SLS ${idslsStr.slice(-4)}`);
    const namaDesa = row?.namaDesa || String(props.nmdesa || "");
    const namaKec = row?.namaKec || String(props.nmkec || "");
    const sudahTerdata = row?.sudahTerdata ?? 0;
    const belumTerdata = row?.belumTerdata ?? 0;
    const progressPct = row?.progressPct ?? 0;

    result.set(idslsStr, {
      idsls_str: idslsStr,
      nmsls: namaSls,
      namaDesa,
      namaKec,
      totalUsaha,
      totalUsahaAll,
      totalUsahaDigital,
      totalUsahaPertanian,
      totalRt,
      totalBangunan,
      totalEntitas,
      sudahTerdata,
      belumTerdata,
      progressPct,
      digitalPct,
      nmdesa: namaDesa,
      nmkec: namaKec,
      total_bangunan: totalBangunan,
      sudah_terdata: sudahTerdata,
      belum_terdata: belumTerdata,
      jumlah_usaha: totalUsaha,
      jumlah_usaha_digital: totalUsahaDigital,
      jumlah_usaha_pertanian: totalUsahaPertanian,
      jumlah_keluarga: totalRt,
    });
  });

  return result;
}

/**
 * Menggabungkan layer titik aktif menjadi satu GeoJSON FeatureCollection berbobot untuk MapLibre Heatmap.
 * Jika tidak ada toggle titik yang aktif, menggabungkan semua layer entitas yang tersedia agar heatmap langsung tampil.
 */
export function buildHeatmapFeatureCollection(params: {
  geoJsonUsaha: PointFeatureCollection | null;
  geoJsonUsahaDigital: PointFeatureCollection | null;
  geoJsonUsahaPertanian: PointFeatureCollection | null;
  geoJsonRt: PointFeatureCollection | null;
  geoJsonBangunanLainnya: PointFeatureCollection | null;
  flags: {
    showUsaha: boolean;
    showUsahaDigital: boolean;
    showUsahaPertanian: boolean;
    showRt: boolean;
    showBangunanLainnya: boolean;
  };
}): FeatureCollection<Point, HeatmapPointProperties> {
  const {
    geoJsonUsaha,
    geoJsonUsahaDigital,
    geoJsonUsahaPertanian,
    geoJsonRt,
    geoJsonBangunanLainnya,
    flags,
  } = params;

  const anySelected =
    flags.showUsaha ||
    flags.showUsahaDigital ||
    flags.showUsahaPertanian ||
    flags.showRt ||
    flags.showBangunanLainnya;

  const sources: Array<{
    enabled: boolean;
    fc: PointFeatureCollection | null;
    weight: number;
    category: string;
  }> = [
    { enabled: flags.showUsaha, fc: geoJsonUsaha, weight: 1.0, category: "usaha" },
    {
      enabled: flags.showUsahaDigital,
      fc: geoJsonUsahaDigital,
      weight: 1.4,
      category: "usaha-digital",
    },
    {
      enabled: flags.showUsahaPertanian,
      fc: geoJsonUsahaPertanian,
      weight: 1.1,
      category: "usaha-pertanian",
    },
    { enabled: flags.showRt, fc: geoJsonRt, weight: 0.7, category: "rt" },
    {
      enabled: flags.showBangunanLainnya,
      fc: geoJsonBangunanLainnya,
      weight: 0.6,
      category: "bangunan",
    },
  ];

  const features: Array<Feature<Point, HeatmapPointProperties>> = [];

  sources.forEach((src) => {
    if ((anySelected && !src.enabled) || !src.fc) return;
    src.fc.features.forEach((f) => {
      if (f.geometry?.type !== "Point") return;
      features.push({
        type: "Feature",
        geometry: f.geometry,
        properties: {
          weight: src.weight,
          category: src.category,
        },
      });
    });
  });

  return { type: "FeatureCollection", features };
}

/**
 * Menghitung titik centroid + metrik teragregasi tiap SLS untuk mode Bubble Wilayah.
 */
export function buildBubbleFeatureCollection(
  params: ChoroplethBuildParams,
): FeatureCollection<Point, BubbleFeatureProperties> {
  const { filteredSls } = params;
  if (!filteredSls || filteredSls.features.length === 0) {
    return { type: "FeatureCollection", features: [] };
  }

  const enrichedMap = buildEnrichedSlsRowProps(params);
  const features: Array<Feature<Point, BubbleFeatureProperties>> = [];

  filteredSls.features.forEach((f) => {
    const props = (f.properties || {}) as Record<string, unknown>;
    const idslsStr = normalizeSlsId(
      props.idsls_str || props.idsls || props.id_sls || props.IDSLS,
    );
    const centroid = getGeometryCentroid(f.geometry);
    const enriched = enrichedMap.get(idslsStr);
    if (!centroid || !enriched) return;
    if (enriched.totalEntitas === 0 && enriched.totalBangunan === 0) return;

    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: centroid,
      },
      properties: enriched,
    });
  });

  return { type: "FeatureCollection", features };
}

/**
 * Mengisi properti statistik agregasi pada poligon SLS untuk mode Choropleth.
 */
export function buildChoroplethFeatureCollection(
  params: ChoroplethBuildParams,
): FeatureCollection<Geometry, BubbleFeatureProperties> {
  const { filteredSls } = params;
  if (!filteredSls || filteredSls.features.length === 0) {
    return { type: "FeatureCollection", features: [] };
  }

  const enrichedMap = buildEnrichedSlsRowProps(params);
  const features: Array<Feature<Geometry, BubbleFeatureProperties>> = [];

  filteredSls.features.forEach((f) => {
    const props = (f.properties || {}) as Record<string, unknown>;
    const idslsStr = normalizeSlsId(
      props.idsls_str || props.idsls || props.id_sls || props.IDSLS,
    );
    const enriched = enrichedMap.get(idslsStr);
    if (!enriched) return;
    features.push({
      type: "Feature",
      geometry: f.geometry,
      properties: enriched,
    });
  });

  return { type: "FeatureCollection", features };
}

export const VIZ_HEATMAP_SOURCE_ID = "viz-heatmap-source";
export const VIZ_HEATMAP_LAYER_ID = "viz-heatmap-layer";
export const VIZ_BUBBLE_SOURCE_ID = "viz-bubble-source";
export const VIZ_BUBBLE_LAYER_ID = "viz-bubble-circle-layer";
export const VIZ_BUBBLE_LABEL_LAYER_ID = "viz-bubble-label-layer";
export const VIZ_CHOROPLETH_SOURCE_ID = "viz-choropleth-source";
export const VIZ_CHOROPLETH_FILL_LAYER_ID = "viz-choropleth-fill-layer";

function getChoroplethFillExpression(
  metric: ChoroplethMetric,
): maplibregl.DataDrivenPropertyValueSpecification<string> {
  if (metric === "progress") {
    return [
      "interpolate",
      ["linear"],
      ["coalesce", ["get", "progressPct"], 0],
      0,
      "#ef4444",
      40,
      "#f59e0b",
      75,
      "#38bdf8",
      95,
      "#10b981",
    ];
  }
  if (metric === "digital") {
    return [
      "interpolate",
      ["linear"],
      ["coalesce", ["get", "digitalPct"], 0],
      0,
      "#cbd5e1",
      5,
      "#f9a8d4",
      15,
      "#ec4899",
      30,
      "#be185d",
    ];
  }
  if (metric === "usaha") {
    return [
      "interpolate",
      ["linear"],
      ["coalesce", ["get", "totalUsahaAll"], 0],
      0,
      "#e2e8f0",
      15,
      "#93c5fd",
      50,
      "#3b82f6",
      120,
      "#1d4ed8",
      250,
      "#7c3aed",
    ];
  }
  return [
    "interpolate",
    ["linear"],
    ["coalesce", ["get", "totalEntitas"], 0],
    0,
    "#e2e8f0",
    40,
    "#93c5fd",
    150,
    "#3b82f6",
    350,
    "#1d4ed8",
    650,
    "#7c3aed",
  ];
}

export function upsertChoroplethLayer(
  map: maplibregl.Map,
  data: FeatureCollection<Geometry, BubbleFeatureProperties>,
  metric: ChoroplethMetric,
  visible: boolean,
): void {
  const fillColor = getChoroplethFillExpression(metric);
  const src = map.getSource(VIZ_CHOROPLETH_SOURCE_ID) as
    | maplibregl.GeoJSONSource
    | undefined;

  if (src) {
    src.setData(data);
    if (map.getLayer(VIZ_CHOROPLETH_FILL_LAYER_ID)) {
      map.setPaintProperty(VIZ_CHOROPLETH_FILL_LAYER_ID, "fill-color", fillColor);
    }
  } else {
    map.addSource(VIZ_CHOROPLETH_SOURCE_ID, {
      type: "geojson",
      data,
    });
    const beforeId = map.getLayer("sls-line-layer")
      ? "sls-line-layer"
      : undefined;
    map.addLayer(
      {
        id: VIZ_CHOROPLETH_FILL_LAYER_ID,
        type: "fill",
        source: VIZ_CHOROPLETH_SOURCE_ID,
        paint: {
          "fill-color": fillColor,
          "fill-opacity": 0.65,
        },
      },
      beforeId,
    );
  }

  if (map.getLayer(VIZ_CHOROPLETH_FILL_LAYER_ID)) {
    map.setLayoutProperty(
      VIZ_CHOROPLETH_FILL_LAYER_ID,
      "visibility",
      visible ? "visible" : "none",
    );
  }
}

export function upsertHeatmapLayer(
  map: maplibregl.Map,
  data: FeatureCollection<Point, HeatmapPointProperties>,
  visible: boolean,
): void {
  const src = map.getSource(VIZ_HEATMAP_SOURCE_ID) as
    | maplibregl.GeoJSONSource
    | undefined;
  if (src) {
    src.setData(data);
  } else {
    map.addSource(VIZ_HEATMAP_SOURCE_ID, {
      type: "geojson",
      data,
    });
    map.addLayer({
      id: VIZ_HEATMAP_LAYER_ID,
      type: "heatmap",
      source: VIZ_HEATMAP_SOURCE_ID,
      maxzoom: 19,
      paint: {
        "heatmap-weight": ["coalesce", ["get", "weight"], 1],
        "heatmap-intensity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9,
          0.6,
          13,
          1.4,
          16,
          2.2,
        ],
        "heatmap-color": [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0,
          "rgba(37, 99, 235, 0)",
          0.2,
          "rgba(59, 130, 246, 0.55)",
          0.45,
          "rgba(6, 182, 212, 0.72)",
          0.7,
          "rgba(245, 158, 11, 0.85)",
          1,
          "rgba(239, 68, 68, 0.95)",
        ],
        "heatmap-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9,
          8,
          13,
          18,
          16,
          28,
        ],
        "heatmap-opacity": 0.88,
      },
    });
  }

  if (map.getLayer(VIZ_HEATMAP_LAYER_ID)) {
    map.setLayoutProperty(
      VIZ_HEATMAP_LAYER_ID,
      "visibility",
      visible ? "visible" : "none",
    );
  }
}

export function upsertBubbleLayer(
  map: maplibregl.Map,
  data: FeatureCollection<Point, BubbleFeatureProperties>,
  visible: boolean,
  isDark: boolean,
): void {
  const strokeColor = isDark ? "#0f172a" : "#ffffff";

  const src = map.getSource(VIZ_BUBBLE_SOURCE_ID) as
    | maplibregl.GeoJSONSource
    | undefined;
  if (src) {
    src.setData(data);
    if (map.getLayer(VIZ_BUBBLE_LAYER_ID)) {
      map.setPaintProperty(VIZ_BUBBLE_LAYER_ID, "circle-stroke-color", strokeColor);
    }
  } else {
    map.addSource(VIZ_BUBBLE_SOURCE_ID, {
      type: "geojson",
      data,
    });
    map.addLayer({
      id: VIZ_BUBBLE_LAYER_ID,
      type: "circle",
      source: VIZ_BUBBLE_SOURCE_ID,
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["coalesce", ["get", "totalEntitas"], 0],
          0,
          6,
          50,
          11,
          150,
          17,
          350,
          24,
          750,
          32,
        ],
        "circle-color": [
          "interpolate",
          ["linear"],
          ["coalesce", ["get", "totalEntitas"], 0],
          0,
          "#60a5fa",
          120,
          "#3b82f6",
          300,
          "#f59e0b",
          600,
          "#ec4899",
        ],
        "circle-opacity": 0.72,
        "circle-stroke-width": 1.5,
        "circle-stroke-color": strokeColor,
      },
    });

    map.addLayer({
      id: VIZ_BUBBLE_LABEL_LAYER_ID,
      type: "symbol",
      source: VIZ_BUBBLE_SOURCE_ID,
      minzoom: 12.5,
      layout: {
        "text-field": ["to-string", ["coalesce", ["get", "totalEntitas"], 0]],
        "text-size": 10,
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(15, 23, 42, 0.75)",
        "text-halo-width": 1,
      },
    });
  }

  [VIZ_BUBBLE_LAYER_ID, VIZ_BUBBLE_LABEL_LAYER_ID].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", visible ? "visible" : "none");
    }
  });
}
