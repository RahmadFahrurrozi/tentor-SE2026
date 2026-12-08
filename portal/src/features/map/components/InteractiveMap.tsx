import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Map, MapControls } from "@/components/ui/map";
import maplibregl from "maplibre-gl";
import type { GeoJSONSourceSpecification } from "maplibre-gl";
import { AlertTriangle, BookOpen, Layers } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AVAILABLE_BASEMAPS, resolveMapStyle } from "@/config/mapStyles";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  processSlsData,
  convertTitikToGeoJson,
  calculateBbox,
} from "@/utils/dataProcessing";
import { buildSlsSpatialIndex } from "@/utils/spatialAnomalyDetector";
import { extractDusunAndSlsList } from "@/utils/slsHelper";
import { useMapStore } from "@/store/mapStore";
import { REGIONS } from "@/config/regionConfig";
import { useTheme } from "@/context/theme-provider";
import type { SpatialDataResult, SpatialRecord } from "@/types/spatial.types";
import {
  buildBangunanGeoJson,
  buildDiscrepancyLineGeoJson,
  filterAnomaliesIfEnabled,
  filterDataByDesaAndSearch,
  filterSlsByWilayah,
  selectDesaBoundaryGeoJson,
  selectDesaSelectedGeoJson,
} from "../utils/mapDataHelpers";
import {
  buildBangunanTooltipHtml,
  buildClusterPopupHtml,
  buildEntityPopupHtml,
  buildMixedBuildingPopupHtml,
  buildPointTooltipHtml,
  buildSlsTooltipHtml,
  getRadarColor,
  getSpiderPetalStyle,
  type MapThemeMode,
  type RadarEntityType,
} from "../utils/mapOverlayHtml";
import {
  MapModeSwitcher,
  MapVisualizationLegend,
} from "@/features/map/components/MapModeSwitcher";
import {
  VIZ_BUBBLE_LAYER_ID,
  VIZ_CHOROPLETH_FILL_LAYER_ID,
  buildBubbleFeatureCollection,
  buildChoroplethFeatureCollection,
  buildHeatmapFeatureCollection,
  upsertBubbleLayer,
  upsertChoroplethLayer,
  upsertHeatmapLayer,
} from "@/features/map/layers/visualizationLayers";

const INTERACTIVE_LAYERS = [
  "sls-fill-layer",
  VIZ_CHOROPLETH_FILL_LAYER_ID,
  VIZ_BUBBLE_LAYER_ID,
  "bangunan-3d-layer",
  "usaha-circle-layer",
  "usaha-digital-circle-layer",
  "usaha-pertanian-circle-layer",
  "rt-circle-layer",
  "bangunan-circle-layer",
] as const;

const POINT_LAYERS = [
  "usaha-circle-layer",
  "usaha-digital-circle-layer",
  "usaha-pertanian-circle-layer",
  "rt-circle-layer",
  "bangunan-circle-layer",
] as const;

type GeoJsonData = GeoJSONSourceSpecification["data"];

function getAnomalyColorExpression(
  highlightAnomalies: boolean,
  defaultColor: string,
): maplibregl.DataDrivenPropertyValueSpecification<string> {
  return highlightAnomalies
    ? ["case", ["boolean", ["get", "is_anomaly"], false], "#EF4444", defaultColor]
    : defaultColor;
}

function getAnomalyNumberExpression(
  highlightAnomalies: boolean,
  defaultValue: number,
  anomalyValue: number,
): maplibregl.DataDrivenPropertyValueSpecification<number> {
  return highlightAnomalies
    ? [
        "case",
        ["boolean", ["get", "is_anomaly"], false],
        anomalyValue,
        defaultValue,
      ]
    : defaultValue;
}

interface CircleLayerConfig {
  sourceId: string;
  layerId: string;
  data: GeoJsonData | null;
  color: string;
  radius: number;
  anomalyRadius: number;
  strokeWidth: number;
  visible: boolean;
  highlightAnomalies: boolean;
  opacity?: number;
}

function upsertPointCircleLayer(
  map: maplibregl.Map,
  cfg: CircleLayerConfig,
): void {
  if (!cfg.data) return;

  const colorExpr = getAnomalyColorExpression(cfg.highlightAnomalies, cfg.color);
  const radiusExpr = getAnomalyNumberExpression(
    cfg.highlightAnomalies,
    cfg.radius,
    cfg.anomalyRadius,
  );
  const strokeExpr = getAnomalyNumberExpression(
    cfg.highlightAnomalies,
    cfg.strokeWidth,
    2.2,
  );

  const existingSource = map.getSource(cfg.sourceId) as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existingSource) {
    existingSource.setData(cfg.data);
    if (map.getLayer(cfg.layerId)) {
      map.setPaintProperty(cfg.layerId, "circle-color", colorExpr);
      map.setPaintProperty(cfg.layerId, "circle-radius", radiusExpr);
      map.setPaintProperty(cfg.layerId, "circle-stroke-width", strokeExpr);
    }
    return;
  }

  map.addSource(cfg.sourceId, { type: "geojson", data: cfg.data });
  map.addLayer({
    id: cfg.layerId,
    type: "circle",
    source: cfg.sourceId,
    layout: { visibility: cfg.visible ? "visible" : "none" },
    paint: {
      "circle-radius": radiusExpr,
      "circle-color": colorExpr,
      "circle-stroke-width": strokeExpr,
      "circle-stroke-color": "#ffffff",
      ...(cfg.opacity !== undefined ? { "circle-opacity": cfg.opacity } : {}),
    },
  });
}

export function InteractiveMap({
  spatialData,
}: {
  spatialData: SpatialDataResult;
}) {
  const navigate = useNavigate();
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const handleMapRef = useCallback((instance: maplibregl.Map | null) => {
    mapRef.current = instance;
    setMapInstance(instance);
  }, []);
  const store = useMapStore();
  const { theme } = useTheme();
  const resolvedTheme: MapThemeMode = theme === "dark" ? "dark" : "light";

  const activeMapStyle = useMemo(() => {
    return resolveMapStyle(store.selectedBasemap, resolvedTheme);
  }, [store.selectedBasemap, resolvedTheme]);

  const activePopupRef = useRef<maplibregl.Popup | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const radarMarkerRef = useRef<maplibregl.Marker | null>(null);
  const spiderMarkersRef = useRef<maplibregl.Marker[]>([]);

  const [hoveredSlsId, setHoveredSlsId] = useState<string | null>(null);

  const {
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    dataBangunanLainnya,
    dataSls,
    dataKab,
    dataDesa,
    isLoading,
    error,
    wilayahManifest,
  } = spatialData;

  const currentRegion = REGIONS[store.selectedKabupaten] || REGIONS["3510"];

  const processedSls = useMemo(() => {
    if (!dataSls || isLoading) return null;
    return processSlsData(
      dataSls,
      dataUsaha,
      dataUsahaDigital,
      dataRumahTangga,
      dataBangunan,
      dataUsahaPertanian,
      dataBangunanLainnya,
    );
  }, [
    dataSls,
    dataUsaha,
    dataUsahaDigital,
    dataRumahTangga,
    dataBangunan,
    dataBangunanLainnya,
    dataUsahaPertanian,
    isLoading,
  ]);

  const { parsedSlsMap } = useMemo(() => {
    return extractDusunAndSlsList(dataSls, store.filterDesa, store.filterDusun);
  }, [dataSls, store.filterDesa, store.filterDusun]);

  const wilayahFilters = useMemo(
    () => ({
      filterDesa: store.filterDesa,
      filterDusun: store.filterDusun,
      filterSls: store.filterSls,
      filterNama: store.filterNama,
    }),
    [store.filterDesa, store.filterDusun, store.filterSls, store.filterNama],
  );

  const filteredSls = useMemo(() => {
    return filterSlsByWilayah(
      processedSls,
      {
        filterKecamatan: store.filterKecamatan,
        filterDesa: store.filterDesa,
        filterDusun: store.filterDusun,
        filterSls: store.filterSls,
      },
      parsedSlsMap,
    );
  }, [
    processedSls,
    store.filterKecamatan,
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    parsedSlsMap,
  ]);

  const geoJsonDesaBoundary = useMemo(() => {
    return selectDesaBoundaryGeoJson(dataDesa, dataSls, store.filterKecamatan);
  }, [dataDesa, dataSls, store.filterKecamatan]);

  const geoJsonDesaSelected = useMemo(() => {
    return selectDesaSelectedGeoJson(dataDesa, dataSls, store.filterDesa);
  }, [dataDesa, dataSls, store.filterDesa]);

  const geoJsonBangunan = useMemo(() => {
    if (isLoading) return null;
    return buildBangunanGeoJson({
      dataBangunan,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
      dataBangunanLainnya,
      filters: {
        filterKecamatan: store.filterKecamatan,
        ...wilayahFilters,
      },
      parsedSlsMap,
      showSyntheticBuildings: store.showSyntheticBuildings,
      layerToggles: {
        showUsaha: store.showUsaha,
        showUsahaDigital: store.showUsahaDigital,
        showUsahaPertanian: store.showUsahaPertanian,
        showRt: store.showRt,
        showBangunanLainnya: store.showBangunanLainnya,
      },
    });
  }, [
    dataBangunan,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunanLainnya,
    isLoading,
    store.filterKecamatan,
    wilayahFilters,
    parsedSlsMap,
    store.showSyntheticBuildings,
    store.showUsaha,
    store.showUsahaDigital,
    store.showUsahaPertanian,
    store.showRt,
    store.showBangunanLainnya,
  ]);

  const slsSpatialIndex = useMemo(() => {
    return buildSlsSpatialIndex(dataSls);
  }, [dataSls]);

  const geoJsonUsaha = useMemo(() => {
    if (!dataUsaha.length || isLoading || store.filterKecamatan === "Semua")
      return null;
    const geo = convertTitikToGeoJson(
      filterDataByDesaAndSearch(dataUsaha, wilayahFilters, parsedSlsMap),
      slsSpatialIndex,
    );
    return filterAnomaliesIfEnabled(geo, store.filterOnlyAnomalies);
  }, [
    dataUsaha,
    isLoading,
    store.filterKecamatan,
    wilayahFilters,
    parsedSlsMap,
    slsSpatialIndex,
    store.filterOnlyAnomalies,
  ]);

  const geoJsonUsahaDigital = useMemo(() => {
    if (
      !dataUsahaDigital.length ||
      isLoading ||
      store.filterKecamatan === "Semua"
    )
      return null;
    const geo = convertTitikToGeoJson(
      filterDataByDesaAndSearch(dataUsahaDigital, wilayahFilters, parsedSlsMap),
      slsSpatialIndex,
    );
    return filterAnomaliesIfEnabled(geo, store.filterOnlyAnomalies);
  }, [
    dataUsahaDigital,
    isLoading,
    store.filterKecamatan,
    wilayahFilters,
    parsedSlsMap,
    slsSpatialIndex,
    store.filterOnlyAnomalies,
  ]);

  const geoJsonUsahaPertanian = useMemo(() => {
    if (
      !dataUsahaPertanian?.length ||
      isLoading ||
      store.filterKecamatan === "Semua"
    )
      return null;
    const geo = convertTitikToGeoJson(
      filterDataByDesaAndSearch(
        dataUsahaPertanian,
        wilayahFilters,
        parsedSlsMap,
      ),
      slsSpatialIndex,
    );
    return filterAnomaliesIfEnabled(geo, store.filterOnlyAnomalies);
  }, [
    dataUsahaPertanian,
    isLoading,
    store.filterKecamatan,
    wilayahFilters,
    parsedSlsMap,
    slsSpatialIndex,
    store.filterOnlyAnomalies,
  ]);

  const geoJsonRt = useMemo(() => {
    if (!dataRumahTangga.length || isLoading || store.filterKecamatan === "Semua")
      return null;
    const geo = convertTitikToGeoJson(
      filterDataByDesaAndSearch(dataRumahTangga, wilayahFilters, parsedSlsMap),
      slsSpatialIndex,
    );
    return filterAnomaliesIfEnabled(geo, store.filterOnlyAnomalies);
  }, [
    dataRumahTangga,
    isLoading,
    store.filterKecamatan,
    wilayahFilters,
    parsedSlsMap,
    slsSpatialIndex,
    store.filterOnlyAnomalies,
  ]);

  const geoJsonBangunanLainnya = useMemo(() => {
    const rawData = dataBangunanLainnya?.length ? dataBangunanLainnya : [];
    if (!rawData.length || isLoading || store.filterKecamatan === "Semua")
      return null;
    const geo = convertTitikToGeoJson(
      filterDataByDesaAndSearch(rawData, wilayahFilters, parsedSlsMap),
      slsSpatialIndex,
    );
    return filterAnomaliesIfEnabled(geo, store.filterOnlyAnomalies);
  }, [
    dataBangunanLainnya,
    isLoading,
    store.filterKecamatan,
    wilayahFilters,
    parsedSlsMap,
    slsSpatialIndex,
    store.filterOnlyAnomalies,
  ]);

  const geoJsonHeatmap = useMemo(() => {
    if (store.mapVisualizationMode !== "heatmap" || store.filterKecamatan === "Semua") {
      return { type: "FeatureCollection" as const, features: [] };
    }
    return buildHeatmapFeatureCollection({
      geoJsonUsaha,
      geoJsonUsahaDigital,
      geoJsonUsahaPertanian,
      geoJsonRt,
      geoJsonBangunanLainnya,
      flags: {
        showUsaha: store.showUsaha,
        showUsahaDigital: store.showUsahaDigital,
        showUsahaPertanian: store.showUsahaPertanian,
        showRt: store.showRt,
        showBangunanLainnya: store.showBangunanLainnya,
      },
    });
  }, [
    store.mapVisualizationMode,
    store.filterKecamatan,
    geoJsonUsaha,
    geoJsonUsahaDigital,
    geoJsonUsahaPertanian,
    geoJsonRt,
    geoJsonBangunanLainnya,
    store.showUsaha,
    store.showUsahaDigital,
    store.showUsahaPertanian,
    store.showRt,
    store.showBangunanLainnya,
  ]);

  const geoJsonBubble = useMemo(() => {
    if (store.mapVisualizationMode !== "bubble" || !filteredSls) {
      return { type: "FeatureCollection" as const, features: [] };
    }
    return buildBubbleFeatureCollection({
      filteredSls,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
      dataBangunan,
      wilayahManifest,
      filterDesa: store.filterDesa,
    });
  }, [
    store.mapVisualizationMode,
    filteredSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
    store.filterDesa,
  ]);

  const geoJsonChoropleth = useMemo(() => {
    if (store.mapVisualizationMode !== "choropleth" || !filteredSls) {
      return { type: "FeatureCollection" as const, features: [] };
    }
    return buildChoroplethFeatureCollection({
      filteredSls,
      dataUsaha,
      dataUsahaDigital,
      dataUsahaPertanian,
      dataRumahTangga,
      dataBangunan,
      wilayahManifest,
      filterDesa: store.filterDesa,
    });
  }, [
    store.mapVisualizationMode,
    filteredSls,
    dataUsaha,
    dataUsahaDigital,
    dataUsahaPertanian,
    dataRumahTangga,
    dataBangunan,
    wilayahManifest,
    store.filterDesa,
  ]);

  const geoJsonDiscrepancyLine = useMemo(() => {
    return buildDiscrepancyLineGeoJson(store.selectedAnomalyPoint);
  }, [store.selectedAnomalyPoint]);

  useEffect(() => {
    return () => {
      if (radarMarkerRef.current) {
        radarMarkerRef.current.remove();
      }
    };
  }, []);

  const triggerRadarAnimation = useCallback(
    (coords: [number, number], type: RadarEntityType) => {
      const map = mapRef.current;
      if (!map) return;

      if (radarMarkerRef.current) {
        radarMarkerRef.current.remove();
        radarMarkerRef.current = null;
      }

      const el = document.createElement("div");
      el.className = "radar-marker";
      const color = getRadarColor(type);

      el.innerHTML = `
      <div class="radar-dot" style="background-color: ${color};"></div>
      <div class="radar-ring" style="border-color: ${color};"></div>
    `;

      radarMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat(coords)
        .addTo(map);
    },
    [],
  );

  // Observasi pemilihan titik / kluster dari SearchPage atau Tab Titik Bergerombol
  useEffect(() => {
    const cp = store.focusedClusterPoint;
    const map = mapInstance ?? mapRef.current;
    if (!cp || !map) return;

    const focusOnPoint = () => {
      map.flyTo({
        center: [cp.lng, cp.lat],
        zoom: 19,
        pitch: 45,
        duration: 1400,
      });

      triggerRadarAnimation([cp.lng, cp.lat], "cluster");

      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }

      const popupHtml = buildClusterPopupHtml(cp);

      activePopupRef.current = new maplibregl.Popup({
        offset: 15,
        closeButton: true,
        closeOnClick: false,
        maxWidth: "340px",
      })
        .setLngLat([cp.lng, cp.lat])
        .setHTML(popupHtml)
        .addTo(map);
    };

    if (map.isStyleLoaded() || map.loaded()) {
      focusOnPoint();
    } else {
      map.once("load", focusOnPoint);
    }

    return () => {
      map.off("load", focusOnPoint);
    };
  }, [mapInstance, store.focusedClusterPoint, triggerRadarAnimation]);

  const updateTooltip = useCallback(
    (
      e: { point: { x: number; y: number } },
      layerId: string,
      properties: Record<string, unknown>,
    ) => {
      const tooltip = tooltipRef.current;
      if (!tooltip) return;

      const x = e.point.x + 15;
      const y = e.point.y + 15;
      tooltip.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      tooltip.style.display = "block";

      let html = "";
      if (
        layerId === "sls-fill-layer" ||
        layerId === VIZ_BUBBLE_LAYER_ID ||
        layerId === VIZ_CHOROPLETH_FILL_LAYER_ID
      ) {
        html = buildSlsTooltipHtml(properties, wilayahManifest, resolvedTheme);
      } else if (layerId === "bangunan-3d-layer") {
        html = buildBangunanTooltipHtml(properties, resolvedTheme);
      } else if (
        (POINT_LAYERS as readonly string[]).includes(layerId)
      ) {
        html = buildPointTooltipHtml(layerId, properties, resolvedTheme);
      }

      if (!html) {
        tooltip.style.display = "none";
        return;
      }

      tooltip.innerHTML = html;
      tooltip.style.display = "block";
    },
    [wilayahManifest, resolvedTheme],
  );

  const hideTooltip = useCallback(() => {
    const tooltip = tooltipRef.current;
    if (tooltip) tooltip.style.display = "none";
  }, []);

  const clearSpiderfy = useCallback(() => {
    const map = mapRef.current;
    if (spiderMarkersRef.current.length > 0) {
      spiderMarkersRef.current.forEach((m) => m.remove());
      spiderMarkersRef.current = [];
    }
    if (map) {
      if (map.getLayer("spider-lines-layer")) {
        map.removeLayer("spider-lines-layer");
      }
      if (map.getSource("spider-lines-source")) {
        map.removeSource("spider-lines-source");
      }
    }
  }, []);

  const showEntityPopup = useCallback(
    (
      lngLat: maplibregl.LngLatLike & { lng: number; lat: number },
      layerId: string,
      props: SpatialRecord,
    ) => {
      const map = mapRef.current;
      if (!map) return;

      if (props.is_anomaly) {
        store.setSelectedAnomalyPoint(props);
      } else {
        store.setSelectedAnomalyPoint(null);
      }

      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }

      const { html, type } = buildEntityPopupHtml(layerId, props, resolvedTheme);
      triggerRadarAnimation([lngLat.lng, lngLat.lat], type);

      const popup = new maplibregl.Popup({
        closeButton: true,
        closeOnClick: true,
        maxWidth: "300px",
        className: "premium-maplibre-popup",
      })
        .setLngLat(lngLat)
        .setHTML(html)
        .addTo(map);

      activePopupRef.current = popup;
      popup.on("close", () => {
        if (activePopupRef.current === popup) activePopupRef.current = null;
        store.setSelectedAnomalyPoint(null);
      });
    },
    [resolvedTheme, store, triggerRadarAnimation],
  );

  const showMixedBuildingPopup = useCallback(
    (
      lngLat: maplibregl.LngLatLike,
      usahaList: SpatialRecord[],
      rtList: SpatialRecord[],
    ) => {
      const map = mapRef.current;
      if (!map) return;

      if (activePopupRef.current) activePopupRef.current.remove();

      const html = buildMixedBuildingPopupHtml(
        usahaList,
        rtList,
        resolvedTheme,
      );

      const popup = new maplibregl.Popup({
        closeButton: true,
        closeOnClick: true,
        maxWidth: "290px",
        className: "premium-maplibre-popup",
      })
        .setLngLat(lngLat)
        .setHTML(html)
        .addTo(map);

      activePopupRef.current = popup;
      popup.on("close", () => {
        if (activePopupRef.current === popup) activePopupRef.current = null;
      });
    },
    [resolvedTheme],
  );

  const spiderfyCluster = useCallback(
    (
      centerLngLat: { lng: number; lat: number },
      features: maplibregl.MapGeoJSONFeature[],
    ) => {
      const map = mapRef.current;
      if (!map) return;

      clearSpiderfy();

      const n = features.length;
      if (n < 2) return;

      const firstGeom = features[0]?.geometry;
      const centerCoord: [number, number] =
        firstGeom &&
        firstGeom.type === "Point" &&
        Array.isArray(firstGeom.coordinates)
          ? [firstGeom.coordinates[0], firstGeom.coordinates[1]]
          : [centerLngLat.lng, centerLngLat.lat];

      const centerPx = map.project(centerCoord);
      const radiusPx = n <= 3 ? 50 : n <= 5 ? 64 : 78;

      const lineFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];

      features.forEach((feat, idx) => {
        const angle = (2 * Math.PI * idx) / n - Math.PI / 2;
        const targetPx: [number, number] = [
          centerPx.x + radiusPx * Math.cos(angle),
          centerPx.y + radiusPx * Math.sin(angle),
        ];
        const targetLngLat = map.unproject(targetPx);

        lineFeatures.push({
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: [centerCoord, [targetLngLat.lng, targetLngLat.lat]],
          },
        });

        const layerId = feat.layer?.id || "";
        const props = (feat.properties || {}) as SpatialRecord;
        const { color, iconSvg } = getSpiderPetalStyle(
          layerId,
          Boolean(props.is_anomaly && store.highlightAnomalies),
        );

        const wrapper = document.createElement("div");
        wrapper.style.cursor = "pointer";

        const inner = document.createElement("div");
        inner.className = "spider-petal-inner";
        inner.style.backgroundColor = color;
        inner.style.color = "#ffffff";
        inner.innerHTML = iconSvg;
        wrapper.appendChild(inner);

        wrapper.addEventListener("mouseenter", () => {
          updateTooltip(
            { point: map.project(targetLngLat) },
            layerId,
            props,
          );
        });

        wrapper.addEventListener("mouseleave", () => {
          hideTooltip();
        });

        wrapper.addEventListener("click", (ev) => {
          ev.stopPropagation();
          hideTooltip();
          showEntityPopup(targetLngLat, layerId, props);
        });

        const petalMarker = new maplibregl.Marker({ element: wrapper })
          .setLngLat(targetLngLat)
          .addTo(map);

        spiderMarkersRef.current.push(petalMarker);
      });

      const centerWrapper = document.createElement("div");
      centerWrapper.style.cursor = "pointer";

      const centerInner = document.createElement("div");
      centerInner.className = "spider-center-inner";
      centerInner.style.background =
        resolvedTheme === "dark" ? "#1e293b" : "#ffffff";
      centerInner.style.border = "2px solid #6366F1";
      centerInner.style.color = "#6366F1";
      centerInner.style.boxShadow = "0 0 14px rgba(99, 102, 241, 0.6)";

      const focused = store.focusedClusterPoint;
      const isMatchingFocused =
        focused &&
        focused.count &&
        Math.abs(centerCoord[0] - focused.lng) < 0.0004 &&
        Math.abs(centerCoord[1] - focused.lat) < 0.0004;

      const displayCount = isMatchingFocused && focused ? focused.count : n;
      centerInner.innerHTML = `${displayCount}`;
      centerInner.title = "Klik untuk menutup mekar";
      centerWrapper.appendChild(centerInner);

      centerWrapper.addEventListener("click", (ev) => {
        ev.stopPropagation();
        clearSpiderfy();
      });

      const centerMarker = new maplibregl.Marker({ element: centerWrapper })
        .setLngLat(centerCoord)
        .addTo(map);
      spiderMarkersRef.current.push(centerMarker);

      const linesGeo: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
        type: "FeatureCollection",
        features: lineFeatures,
      };

      const spiderSource = map.getSource("spider-lines-source") as
        | maplibregl.GeoJSONSource
        | undefined;
      if (spiderSource) {
        spiderSource.setData(linesGeo);
      } else {
        map.addSource("spider-lines-source", {
          type: "geojson",
          data: linesGeo,
        });
        map.addLayer({
          id: "spider-lines-layer",
          type: "line",
          source: "spider-lines-source",
          paint: {
            "line-color":
              resolvedTheme === "dark"
                ? "rgba(255,255,255,0.7)"
                : "rgba(30,41,59,0.7)",
            "line-width": 1.8,
            "line-dasharray": [2, 2],
          },
        });
      }
    },
    [
      clearSpiderfy,
      hideTooltip,
      resolvedTheme,
      showEntityPopup,
      store.focusedClusterPoint,
      store.highlightAnomalies,
      updateTooltip,
    ],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cleanupFns: Array<() => void> = [];

    const cleanupListeners = () => {
      cleanupFns.forEach((fn) => fn());
      cleanupFns.length = 0;
      clearSpiderfy();
    };

    const addLayers = () => {
      if (!map || !map.isStyleLoaded()) return;
      cleanupListeners();

      // 0. Outline Kabupaten
      if (dataKab) {
        const kabSource = map.getSource("kab-source") as
          | maplibregl.GeoJSONSource
          | undefined;
        if (kabSource) {
          kabSource.setData(dataKab);
        } else {
          map.addSource("kab-source", { type: "geojson", data: dataKab });
          map.addLayer({
            id: "kab-line-layer",
            type: "line",
            source: "kab-source",
            paint: {
              "line-color":
                resolvedTheme === "dark"
                  ? "rgba(0, 255, 204, 0.7)"
                  : "rgb(160, 32, 240)",
              "line-width": 1.5,
              "line-opacity": 0.7,
            },
          });
        }
      }

      // 0b. Batas Desa & Kecamatan
      const desaBoundarySource = map.getSource("desa-boundary-source") as
        | maplibregl.GeoJSONSource
        | undefined;
      if (geoJsonDesaBoundary) {
        if (desaBoundarySource) {
          desaBoundarySource.setData(geoJsonDesaBoundary);
        } else {
          map.addSource("desa-boundary-source", {
            type: "geojson",
            data: geoJsonDesaBoundary,
          });
          map.addLayer({
            id: "desa-boundary-layer",
            type: "line",
            source: "desa-boundary-source",
            paint: {
              "line-color":
                resolvedTheme === "dark"
                  ? "rgba(129, 140, 248, 0.4)"
                  : "rgba(99, 102, 241, 0.4)",
              "line-width": 1.8,
            },
          });
          map.addLayer({
            id: "kec-boundary-layer",
            type: "line",
            source: "desa-boundary-source",
            paint: {
              "line-color":
                resolvedTheme === "dark"
                  ? "rgba(99, 102, 241, 0.7)"
                  : "rgba(79, 70, 229, 0.7)",
              "line-width": 3.0,
            },
          });
        }
      } else if (desaBoundarySource) {
        desaBoundarySource.setData({ type: "FeatureCollection", features: [] });
      }

      // 0c. Batas Desa Terpilih (Tetap UNGU, tidak ditimpa oranye)
      const desaSelectedSource = map.getSource("desa-selected-source") as
        | maplibregl.GeoJSONSource
        | undefined;
      if (geoJsonDesaSelected && store.filterDesa !== "Semua") {
        const desaBorderColor =
          resolvedTheme === "dark" ? "#A78BFA" : "#7C3AED";
        if (desaSelectedSource) {
          desaSelectedSource.setData(geoJsonDesaSelected);
          if (map.getLayer("desa-selected-boundary-layer")) {
            map.setPaintProperty(
              "desa-selected-boundary-layer",
              "line-color",
              desaBorderColor,
            );
          }
        } else {
          map.addSource("desa-selected-source", {
            type: "geojson",
            data: geoJsonDesaSelected,
          });
          map.addLayer({
            id: "desa-selected-boundary-layer",
            type: "line",
            source: "desa-selected-source",
            paint: {
              "line-color": desaBorderColor,
              "line-width": 3.5,
              "line-opacity": 0.9,
            },
          });
        }
      } else if (desaSelectedSource) {
        desaSelectedSource.setData({ type: "FeatureCollection", features: [] });
      }

      // 1. SLS Boundaries (Garis batas SLS di dalam desa yang berwarna ORANYE di Google Hybrid)
      if (filteredSls) {
        const isSatellite =
          store.selectedBasemap === "google-hybrid" ||
          store.selectedBasemap === "esri-satellite";

        const slsLineColor = isSatellite
          ? "#FF7A00"
          : resolvedTheme === "dark"
            ? "rgba(255, 255, 255, 0.4)"
            : "rgba(30, 41, 59, 0.4)";

        const slsLineWidth = isSatellite ? 2.0 : 1.0;
        const slsLineOpacity = isSatellite ? 1.0 : 0.8;

        const slsHoverColor = isSatellite
          ? "#FFE600"
          : resolvedTheme === "dark"
            ? "#ffffff"
            : "#0f172a";

        const slsFillColor = isSatellite
          ? "rgba(255, 122, 0, 0.04)"
          : resolvedTheme === "dark"
            ? "rgba(255, 255, 255, 0.02)"
            : "rgba(79, 70, 229, 0.03)";

        const slsSource = map.getSource("sls-source") as
          | maplibregl.GeoJSONSource
          | undefined;
        if (slsSource) {
          slsSource.setData(filteredSls);
          if (map.getLayer("sls-fill-layer")) {
            map.setPaintProperty("sls-fill-layer", "fill-color", slsFillColor);
          }
          if (map.getLayer("sls-line-layer")) {
            map.setPaintProperty("sls-line-layer", "line-color", slsLineColor);
            map.setPaintProperty("sls-line-layer", "line-width", slsLineWidth);
            map.setPaintProperty(
              "sls-line-layer",
              "line-opacity",
              slsLineOpacity,
            );
          }
          if (map.getLayer("sls-hover-line-layer")) {
            map.setPaintProperty(
              "sls-hover-line-layer",
              "line-color",
              slsHoverColor,
            );
          }
        } else {
          map.addSource("sls-source", { type: "geojson", data: filteredSls });
          map.addLayer({
            id: "sls-fill-layer",
            type: "fill",
            source: "sls-source",
            paint: {
              "fill-color": slsFillColor,
              "fill-opacity": 0.7,
            },
          });
          map.addLayer({
            id: "sls-line-layer",
            type: "line",
            source: "sls-source",
            paint: {
              "line-color": slsLineColor,
              "line-width": slsLineWidth,
              "line-opacity": slsLineOpacity,
            },
          });
          map.addLayer({
            id: "sls-hover-line-layer",
            type: "line",
            source: "sls-source",
            filter: ["==", ["get", "idsls_str"], ""],
            paint: {
              "line-color": slsHoverColor,
              "line-width": 3.5,
              "line-opacity": 0,
            },
          });
        }
      }

      // 3. Bangunan 3D
      if (geoJsonBangunan) {
        const buildExtrusionColor: maplibregl.DataDrivenPropertyValueSpecification<string> =
          [
            "case",
            ["boolean", ["get", "is_synthetic"], false],
            [
              "case",
              ["==", ["get", "_type"], "Bangunan Lainnya"],
              "#8B5CF6",
              ["==", ["get", "_type"], "Rumah Tangga"],
              "#3B82F6",
              ["==", ["get", "_type"], "Usaha Pertanian"],
              "#10B981",
              ["==", ["get", "_type"], "Usaha Digital"],
              "#FF32DC",
              ["==", ["get", "_type"], "Usaha Biasa"],
              "#F59E0B",
              resolvedTheme === "dark" ? "#6366F1" : "#818CF8",
            ],
            resolvedTheme === "dark" ? "#334155" : "#cbd5e1",
          ];

        const bangunanSource = map.getSource("bangunan-source") as
          | maplibregl.GeoJSONSource
          | undefined;
        if (bangunanSource) {
          bangunanSource.setData(geoJsonBangunan);
          if (map.getLayer("bangunan-3d-layer")) {
            map.setPaintProperty(
              "bangunan-3d-layer",
              "fill-extrusion-color",
              buildExtrusionColor,
            );
          }
        } else {
          map.addSource("bangunan-source", {
            type: "geojson",
            data: geoJsonBangunan,
          });
          map.addLayer({
            id: "bangunan-3d-layer",
            type: "fill-extrusion",
            source: "bangunan-source",
            paint: {
              "fill-extrusion-color": buildExtrusionColor,
              "fill-extrusion-height": [
                "coalesce",
                ["get", "tinggi_bangunan"],
                ["get", "height"],
                2.5,
              ],
              "fill-extrusion-base": 0,
              "fill-extrusion-opacity": 0.7,
            },
          });
        }
      }

      const isMarkersMode = store.mapVisualizationMode === "markers";

      // 4 - 7. Layer titik entitas (hanya tampil pada mode Marker)
      upsertPointCircleLayer(map, {
        sourceId: "usaha-source",
        layerId: "usaha-circle-layer",
        data: geoJsonUsaha,
        color: "#F59E0B",
        radius: 7,
        anomalyRadius: 8.5,
        strokeWidth: 1.2,
        visible: isMarkersMode && store.showUsaha,
        highlightAnomalies: store.highlightAnomalies,
      });

      upsertPointCircleLayer(map, {
        sourceId: "usaha-digital-source",
        layerId: "usaha-digital-circle-layer",
        data: geoJsonUsahaDigital,
        color: "#FF32DC",
        radius: 5,
        anomalyRadius: 7.5,
        strokeWidth: 1,
        visible: isMarkersMode && store.showUsahaDigital,
        highlightAnomalies: store.highlightAnomalies,
      });

      upsertPointCircleLayer(map, {
        sourceId: "usaha-pertanian-source",
        layerId: "usaha-pertanian-circle-layer",
        data: geoJsonUsahaPertanian,
        color: "#10B981",
        radius: 6,
        anomalyRadius: 8.5,
        strokeWidth: 1.5,
        visible: isMarkersMode && store.showUsahaPertanian,
        highlightAnomalies: store.highlightAnomalies,
        opacity: 0.9,
      });

      upsertPointCircleLayer(map, {
        sourceId: "rt-source",
        layerId: "rt-circle-layer",
        data: geoJsonRt,
        color: "#2563EB",
        radius: 3.5,
        anomalyRadius: 6.5,
        strokeWidth: 0.8,
        visible: isMarkersMode && store.showRt,
        highlightAnomalies: store.highlightAnomalies,
      });

      upsertPointCircleLayer(map, {
        sourceId: "bangunan-lainnya-source",
        layerId: "bangunan-circle-layer",
        data: geoJsonBangunanLainnya,
        color: "#8B5CF6",
        radius: 3.5,
        anomalyRadius: 6.5,
        strokeWidth: 0.8,
        visible: isMarkersMode && store.showBangunanLainnya,
        highlightAnomalies: store.highlightAnomalies,
      });

      // Mode Visualisasi Spasial Lanjutan: Heatmap, Bubble, & Choropleth
      upsertHeatmapLayer(
        map,
        geoJsonHeatmap,
        store.mapVisualizationMode === "heatmap",
      );
      upsertBubbleLayer(
        map,
        geoJsonBubble,
        store.mapVisualizationMode === "bubble",
        resolvedTheme === "dark",
      );
      upsertChoroplethLayer(
        map,
        geoJsonChoropleth,
        store.choroplethMetric,
        store.mapVisualizationMode === "choropleth",
      );

      // 8. Garis Penghubung Discrepancy (Titik Nyasar -> Centroid SLS Asli)
      if (geoJsonDiscrepancyLine) {
        const discrepancySource = map.getSource("discrepancy-line-source") as
          | maplibregl.GeoJSONSource
          | undefined;
        if (discrepancySource) {
          discrepancySource.setData(geoJsonDiscrepancyLine);
        } else {
          map.addSource("discrepancy-line-source", {
            type: "geojson",
            data: geoJsonDiscrepancyLine,
          });
          map.addLayer({
            id: "discrepancy-line-layer",
            type: "line",
            source: "discrepancy-line-source",
            paint: {
              "line-color": "#EF4444",
              "line-width": 2.5,
              "line-dasharray": [3, 2],
              "line-opacity": 0.9,
            },
          });
        }
      }

      // Sync layer toggles
      const layersToSync: Record<string, boolean> = {
        "sls-fill-layer":
          store.showSls && store.mapVisualizationMode !== "choropleth",
        "sls-line-layer":
          store.showSls || store.mapVisualizationMode === "choropleth",
        "bangunan-3d-layer": isMarkersMode && store.showBuild,
        "usaha-circle-layer": isMarkersMode && store.showUsaha,
        "usaha-digital-circle-layer": isMarkersMode && store.showUsahaDigital,
        "usaha-pertanian-circle-layer": isMarkersMode && store.showUsahaPertanian,
        "rt-circle-layer": isMarkersMode && store.showRt,
        "bangunan-circle-layer": isMarkersMode && store.showBangunanLainnya,
        "kab-line-layer": store.showKab,
        "desa-boundary-layer":
          store.filterKecamatan !== "Semua" && store.filterDesa === "Semua",
        "kec-boundary-layer":
          store.filterKecamatan !== "Semua" && store.filterDesa === "Semua",
      };
      Object.entries(layersToSync).forEach(([layerId, isVisible]) => {
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(
            layerId,
            "visibility",
            isVisible ? "visible" : "none",
          );
        }
      });

      // Event listeners
      INTERACTIVE_LAYERS.forEach((layerId) => {
        const onMouseMove = (e: maplibregl.MapLayerMouseEvent) => {
          if (e.features && e.features.length > 0) {
            map.getCanvas().style.cursor = "pointer";
            const props = (e.features[0].properties || {}) as Record<
              string,
              unknown
            >;
            if (
              layerId === "sls-fill-layer" ||
              layerId === VIZ_CHOROPLETH_FILL_LAYER_ID
            ) {
              setHoveredSlsId(String(props.idsls_str || "") || null);
            }
            updateTooltip(e, layerId, props);
          }
        };

        const onMouseLeave = () => {
          map.getCanvas().style.cursor = "";
          hideTooltip();
          if (
            layerId === "sls-fill-layer" ||
            layerId === VIZ_CHOROPLETH_FILL_LAYER_ID
          ) {
            setHoveredSlsId(null);
          }
        };

        const onClick = (e: maplibregl.MapLayerMouseEvent) => {
          if (!e.features || e.features.length === 0) return;
          const props = (e.features[0].properties || {}) as SpatialRecord;

          if (activePopupRef.current) {
            activePopupRef.current.remove();
            activePopupRef.current = null;
          }

          if (
            layerId === "bangunan-3d-layer" &&
            (props.status_bangunan === "Campuran" || props.is_mixed)
          ) {
            const usahaList = props.near_usaha
              ? (JSON.parse(String(props.near_usaha)) as SpatialRecord[])
              : [];
            const rtList = props.near_rt
              ? (JSON.parse(String(props.near_rt)) as SpatialRecord[])
              : [];
            showMixedBuildingPopup(e.lngLat, usahaList, rtList);
            return;
          }

          if ((POINT_LAYERS as readonly string[]).includes(layerId)) {
            const pointLayerIds = POINT_LAYERS.filter(
              (id) =>
                map.getLayer(id) &&
                map.getLayoutProperty(id, "visibility") !== "none",
            );

            const bbox: [[number, number], [number, number]] = [
              [e.point.x - 18, e.point.y - 18],
              [e.point.x + 18, e.point.y + 18],
            ];
            const rawNearby = map.queryRenderedFeatures(bbox, {
              layers: [...pointLayerIds],
            });

            const seenKeys = new Set<string>();
            const uniqueNearby: maplibregl.MapGeoJSONFeature[] = [];
            for (const f of rawNearby) {
              const p = (f.properties || {}) as Record<string, unknown>;
              const key =
                (f.layer?.id || "") +
                "_" +
                String(
                  p.id ||
                    p.assignment_id ||
                    p["nama final"] ||
                    p["nama_krt"] ||
                    p["nama_komersial"] ||
                    p["nama_kk"] ||
                    p["kategori_bangunan"] ||
                    JSON.stringify(f.geometry),
                );
              if (!seenKeys.has(key)) {
                seenKeys.add(key);
                uniqueNearby.push(f);
              }
            }

            if (uniqueNearby.length > 1) {
              spiderfyCluster(e.lngLat, uniqueNearby);
              return;
            }

            showEntityPopup(e.lngLat, layerId, props);
          }
        };

        map.on("mousemove", layerId, onMouseMove);
        map.on("mouseleave", layerId, onMouseLeave);
        map.on("click", layerId, onClick);
        cleanupFns.push(() => {
          try {
            map.off("mousemove", layerId, onMouseMove);
            map.off("mouseleave", layerId, onMouseLeave);
            map.off("click", layerId, onClick);
          } catch {
            // Map instance may already be disposed
          }
        });
      });

      // Dismiss popup & spiderfy saat klik area kosong
      const onMapClick = (e: maplibregl.MapMouseEvent) => {
        const hitLayers = INTERACTIVE_LAYERS.filter((l) => map.getLayer(l));
        const features = map.queryRenderedFeatures(e.point, {
          layers: [...hitLayers],
        });
        if (!features || features.length === 0) {
          clearSpiderfy();
          if (activePopupRef.current) {
            activePopupRef.current.remove();
            activePopupRef.current = null;
          }
          if (radarMarkerRef.current) {
            radarMarkerRef.current.remove();
            radarMarkerRef.current = null;
          }
        }
      };

      map.on("click", onMapClick);
      map.on("zoomstart", clearSpiderfy);
      cleanupFns.push(() => {
        try {
          map.off("click", onMapClick);
          map.off("zoomstart", clearSpiderfy);
        } catch {
          // Map instance may already be disposed
        }
      });
    };

    let isAddingLayers = false;
    const safeAddLayers = () => {
      if (isAddingLayers) return;
      isAddingLayers = true;
      try {
        addLayers();
      } finally {
        isAddingLayers = false;
      }
    };

    const onStyleData = () => {
      if (!map.isStyleLoaded()) return;
      const missingCustomLayers =
        (filteredSls && !map.getSource("sls-source")) ||
        (dataKab && !map.getSource("kab-source")) ||
        (geoJsonDesaBoundary && !map.getSource("desa-boundary-source"));
      if (missingCustomLayers) {
        safeAddLayers();
      }
    };

    if (map.isStyleLoaded()) safeAddLayers();
    map.on("style.load", safeAddLayers);
    map.on("styledata", onStyleData);

    return () => {
      cleanupListeners();
      map.off("style.load", safeAddLayers);
      map.off("styledata", onStyleData);
    };
  }, [
    filteredSls,
    geoJsonBangunan,
    geoJsonUsaha,
    geoJsonUsahaDigital,
    geoJsonUsahaPertanian,
    geoJsonRt,
    geoJsonBangunanLainnya,
    geoJsonDesaBoundary,
    geoJsonDesaSelected,
    geoJsonDiscrepancyLine,
    geoJsonHeatmap,
    geoJsonBubble,
    geoJsonChoropleth,
    mapInstance,
    dataKab,
    resolvedTheme,
    activeMapStyle,
    store.mapVisualizationMode,
    store.choroplethMetric,
    store.showSls,
    store.showBuild,
    store.showUsaha,
    store.showUsahaDigital,
    store.showUsahaPertanian,
    store.showRt,
    store.showBangunanLainnya,
    store.showKab,
    store.highlightAnomalies,
    store.filterKecamatan,
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    store.selectedBasemap,
    clearSpiderfy,
    hideTooltip,
    showEntityPopup,
    showMixedBuildingPopup,
    spiderfyCluster,
    updateTooltip,
  ]);

  // Tutup popup & radar hanya saat filter benar-benar berubah setelah mount
  const prevFilterKeyRef = useRef(
    `${store.filterKecamatan}|${store.filterDesa}|${store.filterDusun}|${store.filterSls}|${store.filterNama}`,
  );
  useEffect(() => {
    const nextKey = `${store.filterKecamatan}|${store.filterDesa}|${store.filterDusun}|${store.filterSls}|${store.filterNama}`;
    if (prevFilterKeyRef.current === nextKey) return;
    prevFilterKeyRef.current = nextKey;

    if (activePopupRef.current) {
      activePopupRef.current.remove();
      activePopupRef.current = null;
    }
    if (radarMarkerRef.current) {
      radarMarkerRef.current.remove();
      radarMarkerRef.current = null;
    }
  }, [
    store.filterKecamatan,
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    store.filterNama,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.getLayer("sls-hover-line-layer")) {
      if (hoveredSlsId) {
        map.setFilter("sls-hover-line-layer", [
          "==",
          ["get", "idsls_str"],
          hoveredSlsId,
        ]);
        map.setPaintProperty("sls-hover-line-layer", "line-opacity", 0.95);
      } else {
        map.setPaintProperty("sls-hover-line-layer", "line-opacity", 0);
      }
    }
  }, [hoveredSlsId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const magneticZoom = () => {
      if (useMapStore.getState().focusedClusterPoint) return;
      let bbox: [number, number, number, number] | null = null;

      if (
        store.filterSls &&
        store.filterSls !== "Semua" &&
        (filteredSls?.features?.length ?? 0) > 0
      ) {
        bbox = calculateBbox(filteredSls);
      } else if (
        store.filterDusun &&
        store.filterDusun !== "Semua" &&
        (filteredSls?.features?.length ?? 0) > 0
      ) {
        bbox = calculateBbox(filteredSls);
      } else if (
        store.filterDesa &&
        store.filterDesa !== "Semua" &&
        (geoJsonDesaSelected?.features?.length ?? 0) > 0
      ) {
        bbox = calculateBbox(geoJsonDesaSelected);
      } else if (
        store.filterDesa &&
        store.filterDesa !== "Semua" &&
        (filteredSls?.features?.length ?? 0) > 0
      ) {
        bbox = calculateBbox(filteredSls);
      } else if (
        store.filterKecamatan &&
        store.filterKecamatan !== "Semua" &&
        (geoJsonDesaBoundary?.features?.length ?? 0) > 0
      ) {
        bbox = calculateBbox(geoJsonDesaBoundary);
      } else if (
        store.filterKecamatan &&
        store.filterKecamatan !== "Semua" &&
        (filteredSls?.features?.length ?? 0) > 0
      ) {
        bbox = calculateBbox(filteredSls);
      } else if ((dataKab?.features?.length ?? 0) > 0) {
        bbox = calculateBbox(dataKab);
      } else if (store.selectedKabupaten === "3515") {
        bbox = [112.45, -7.6, 112.88, -7.3];
      } else if (store.selectedKabupaten === "3577") {
        bbox = [111.49, -7.68, 111.56, -7.59];
      } else {
        bbox = [113.8, -8.8, 114.6, -8.0];
      }

      if (bbox && bbox.length === 4) {
        map.fitBounds(
          [
            [bbox[0], bbox[1]],
            [bbox[2], bbox[3]],
          ],
          {
            padding: store.filterSls && store.filterSls !== "Semua" ? 140 : 80,
            duration: 1800,
            pitch: store.enable3d ? 60 : 0,
            essential: true,
            curve: 1.5,
          },
        );
      }
    };

    const timeoutId = setTimeout(() => {
      if (map.isStyleLoaded() || map.loaded()) {
        magneticZoom();
      } else {
        map.once("load", magneticZoom);
      }
    }, 150);

    return () => clearTimeout(timeoutId);
  }, [
    store.selectedKabupaten,
    store.filterKecamatan,
    store.filterDesa,
    store.filterDusun,
    store.filterSls,
    filteredSls,
    mapInstance,
    geoJsonDesaSelected,
    geoJsonDesaBoundary,
    dataKab,
    store.enable3d,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const toggle3d = () => {
      map.easeTo({ pitch: store.enable3d ? 60 : 0, duration: 1000 });
    };

    if (map.isStyleLoaded() || map.loaded()) toggle3d();
    else map.once("load", toggle3d);
  }, [store.enable3d]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <style>{`
        .premium-maplibre-popup { z-index: 9999 !important; pointer-events: auto !important; }
        .premium-maplibre-popup .maplibregl-popup-content { background: transparent !important; box-shadow: none !important; padding: 0 !important; border: none !important; position: relative !important; pointer-events: auto !important; }
        .premium-maplibre-popup .maplibregl-popup-close-button { position: absolute !important; color: ${resolvedTheme === "dark" ? "#cbd5e1" : "#475569"} !important; font-size: 20px !important; right: 14px !important; top: 14px !important; font-weight: bold !important; background: transparent !important; border: none !important; outline: none !important; z-index: 99999 !important; pointer-events: auto !important; cursor: pointer !important; }
        .premium-maplibre-popup .maplibregl-popup-close-button:hover { color: ${resolvedTheme === "dark" ? "#f8fafc" : "#0f172a"} !important; }
        .radar-marker { position: relative; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; pointer-events: none; }
        .radar-dot { position: absolute; width: 10px; height: 10px; border-radius: 50%; z-index: 2; box-shadow: 0 0 8px rgba(0,0,0,0.3); }
        .radar-ring { position: absolute; width: 10px; height: 10px; border: 2.5px solid; border-radius: 50%; animation: radar-pulse 1.8s cubic-bezier(0.215, 0.610, 0.355, 1.000) infinite; z-index: 1; }
        @keyframes radar-pulse { 0% { transform: scale(0.6); opacity: 1; } 100% { transform: scale(4.5); opacity: 0; } }
      `}</style>

      {/* FLOATING MODE SWITCHER (Kiri Atas Peta: Marker | Heatmap | Bubble) */}
      {!(store.isStatisticsOpen && store.isStatisticsExpanded) && (
        <div className="absolute top-4 left-16 md:left-4 z-40 flex flex-col items-start gap-2 pointer-events-none">
          <div className="pointer-events-auto">
            <MapModeSwitcher compact />
          </div>
          <div className="pointer-events-auto">
            <MapVisualizationLegend />
          </div>
        </div>
      )}

      {/* FLOATING ACTION TOOLBAR (Basemap & Panduan) */}
      {!(store.isStatisticsOpen && store.isStatisticsExpanded) && (
        <div className="absolute top-4 right-4 z-40 flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="secondary"
                className="h-9 px-3 text-xs font-semibold gap-1.5 shadow-lg bg-card/90 backdrop-blur-md border border-border/70 text-foreground hover:text-primary transition-all rounded-xl hover:shadow-xl cursor-pointer"
              >
                <Layers className="w-4 h-4 text-primary" />
                <span className="hidden sm:inline">
                  {AVAILABLE_BASEMAPS.find(
                    (b) => b.id === store.selectedBasemap,
                  )?.name || "Basemap"}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-60 bg-card/95 backdrop-blur-md border shadow-xl p-1.5 rounded-xl z-50"
            >
              <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground px-2 py-1">
                Pilihan Peta Dasar (Basemap)
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {AVAILABLE_BASEMAPS.map((bm) => {
                const isSelected = store.selectedBasemap === bm.id;
                return (
                  <DropdownMenuItem
                    key={bm.id}
                    onClick={() => store.setBasemap(bm.id)}
                    className={`flex flex-col items-start gap-0.5 cursor-pointer px-2.5 py-2 rounded-lg transition-colors ${
                      isSelected
                        ? "bg-primary/10 text-primary font-medium"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-xs font-medium">{bm.name}</span>
                      {isSelected && (
                        <span className="text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded font-bold">
                          Aktif
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground leading-tight">
                      {bm.description}
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate("/documentation")}
            className="h-9 px-3 text-xs font-semibold gap-1.5 shadow-lg bg-card/90 backdrop-blur-md border border-primary/20 text-foreground hover:text-primary transition-all rounded-xl hover:shadow-xl"
          >
            <BookOpen className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">Panduan & Dokumentasi</span>
          </Button>
        </div>
      )}

      {store.filterKecamatan === "Semua" && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-amber-500/95 text-white backdrop-blur-md px-4 py-2.5 rounded-xl shadow-xl border border-amber-400/50 flex items-center gap-2.5 text-xs font-semibold max-w-[90%] sm:max-w-xl text-center pointer-events-auto">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-100" />
            <strong>Perhatian:</strong> Silakan pilih Kecamatan di filter
            wilayah terlebih dahulu.
          </span>
        </div>
      )}

      {isLoading && (
        <div className="absolute inset-0 z-50 bg-black/60 pointer-events-none transition-opacity duration-300 backdrop-blur-[2px]" />
      )}

      {error && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <p className="text-sm font-medium text-destructive">{error}</p>
        </div>
      )}

      <Map
        ref={handleMapRef}
        center={
          store.focusedClusterPoint
            ? [store.focusedClusterPoint.lng, store.focusedClusterPoint.lat]
            : currentRegion.center
        }
        zoom={store.focusedClusterPoint ? 19 : currentRegion.zoom}
        pitch={45}
        bearing={0}
        theme={resolvedTheme}
        mapStyle={activeMapStyle}
        projection={{ type: "globe" }}
      >
        <MapControls
          position="bottom-right"
          showZoom
          showCompass
          showFullscreen
        />
      </Map>

      <div
        ref={tooltipRef}
        className="absolute z-50 bg-card/95 backdrop-blur-md text-card-foreground border border-border/80 shadow-2xl rounded-lg p-3.5 text-xs pointer-events-none w-72 hidden transition-all duration-75"
        style={{ left: 0, top: 0, transform: "translate3d(0, 0, 0)" }}
      />
    </div>
  );
}
