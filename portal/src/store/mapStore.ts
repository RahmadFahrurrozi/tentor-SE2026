import { create } from 'zustand';
import type { BasemapId } from '@/config/mapStyles';
import { DEFAULT_KABUPATEN_ID, isRegionEnabled } from '@/config/regionConfig';
import { getUserRegionAccess } from '@/utils/regionAccess';
import type { SpatialRecord, WilayahKecamatanManifest } from '@/types/spatial.types';

export type DatasetVersion = 'prelist' | 'se2026';
export type KabupatenId = '3510' | '3515' | '3577';
export type MapVisualizationMode = 'markers' | 'heatmap' | 'bubble' | 'choropleth';
export type ChoroplethMetric = 'progress' | 'usaha' | 'digital' | 'entitas';

export const DATASET_VERSION = {
  PRELIST: 'prelist',
  SE2026: 'se2026',
} as const;

export type DatasetType = (typeof DATASET_VERSION)[keyof typeof DATASET_VERSION];

function getInitialKabupaten(): KabupatenId {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem('bspatial-auth') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      const profile = parsed?.state?.profile;
      const user = parsed?.state?.user;
      const access = getUserRegionAccess(profile, user, []);
      if (access.lockedKabupaten && isRegionEnabled(access.lockedKabupaten)) {
        return access.lockedKabupaten;
      }
    }
  } catch {
    // Ignore invalid localStorage payload
  }
  return DEFAULT_KABUPATEN_ID;
}

const initialKab = getInitialKabupaten();

interface MapState {
  // Region Selection
  selectedKabupaten: KabupatenId;

  // Layer Visibility
  showKab: boolean;
  showSls: boolean;
  showUsaha: boolean;
  showUsahaDigital: boolean;
  showUsahaPertanian: boolean;   
  showRt: boolean;
  showBangunanLainnya: boolean;
  showBuild: boolean;
  showSyntheticBuildings: boolean;
  enable3d: boolean;
  showCounting: boolean;

  // Basemap Theme
  selectedBasemap: BasemapId;

  // Filter Wilayah
  filterKecamatan: string | null;
  filterDesa: string | null;
  filterDusun: string | null;
  filterSls: string | null;
  filterNama: string;

  // Opacity
  slsOpacity: number;
  buildOpacity: number;

  // Features
  activeDatasetVersion: DatasetVersion;
  mapVisualizationMode: MapVisualizationMode;
  choroplethMetric: ChoroplethMetric;
  isCompareMode: boolean;
  isStatisticsOpen: boolean;
  isStatisticsExpanded: boolean;

  // Spatial Anomaly QC
  highlightAnomalies: boolean;
  filterOnlyAnomalies: boolean;
  selectedAnomalyPoint: SpatialRecord | null;

  // Spatial Clustering QC (Titik Bergerombol)
  highlightClusters: boolean;
  filterOnlyClusters: boolean;
  focusedClusterPoint: {
    lng: number;
    lat: number;
    count?: number;
    slsId?: string;
    title?: string;
  } | null;

  // Actions
  setKabupaten: (kabId: KabupatenId) => void;
  toggleLayer: (layer: keyof MapState) => void;
  setBasemap: (basemap: BasemapId) => void;
  setFilter: <K extends keyof MapState>(key: K, value: MapState[K]) => void;
  resetFilter: (
    role?: string,
    assignedDesas?: string[],
    allKecamatans?: WilayahKecamatanManifest[]
  ) => void;
  setDatasetVersion: (version: DatasetVersion) => void;
  setMapVisualizationMode: (mode: MapVisualizationMode) => void;
  setChoroplethMetric: (metric: ChoroplethMetric) => void;
  setCompareMode: (enabled: boolean) => void;
  setStatisticsOpen: (open: boolean) => void;
  setStatisticsExpanded: (expanded: boolean) => void;
  toggleStatisticsOpen: () => void;
  toggleHighlightAnomalies: () => void;
  toggleFilterOnlyAnomalies: () => void;
  setSelectedAnomalyPoint: (point: SpatialRecord | null) => void;
  toggleHighlightClusters: () => void;
  toggleFilterOnlyClusters: () => void;
  setFocusedClusterPoint: (
    point: {
      lng: number;
      lat: number;
      count?: number;
      slsId?: string;
      title?: string;
    } | null
  ) => void;
}

export const useMapStore = create<MapState>((set) => ({
  // Default values
  selectedKabupaten: initialKab,
  selectedBasemap: 'auto',

  showKab: false,
  showSls: true,
  showUsaha: false,
  showUsahaDigital: false,
  showUsahaPertanian: false,    
  showRt: false,
  showBangunanLainnya: false,
  showBuild: true,
  showSyntheticBuildings: false,
  enable3d: false,
  showCounting: true,

  filterKecamatan: "Semua",
  filterDesa: "Semua",
  filterDusun: "Semua",
  filterSls: "Semua",
  filterNama: "",

  slsOpacity: 0.3,
  buildOpacity: 0.6,

  activeDatasetVersion: 'se2026',
  mapVisualizationMode: 'markers',
  choroplethMetric: 'progress',
  isCompareMode: false,
  isStatisticsOpen: true,
  isStatisticsExpanded: false,

  highlightAnomalies: true,
  filterOnlyAnomalies: false,
  selectedAnomalyPoint: null,

  highlightClusters: true,
  filterOnlyClusters: false,
  focusedClusterPoint: null,

  setKabupaten: (kabId: KabupatenId) => {
    const safeKab: KabupatenId = isRegionEnabled(kabId)
      ? kabId
      : DEFAULT_KABUPATEN_ID;
    set({
      selectedKabupaten: safeKab,
      filterKecamatan: "Semua",
      filterDesa: "Semua",
      filterDusun: "Semua",
      filterSls: "Semua",
      filterNama: "",
      selectedAnomalyPoint: null,
      focusedClusterPoint: null,
      filterOnlyClusters: false,
      ...(safeKab !== DEFAULT_KABUPATEN_ID ? {
        activeDatasetVersion: 'se2026',
        isCompareMode: false,
      } : {})
    });
  },

  toggleLayer: (layer) => set((state) => ({ [layer]: !state[layer as keyof MapState] })),
  setBasemap: (basemap) => set({ selectedBasemap: basemap }),

  setFilter: (key, value) => set({ [key]: value } as Partial<MapState>),

  resetFilter: (role, assignedDesas, allKecamatans) => {
    set({
      filterKecamatan: "Semua",
      filterDesa: "Semua",
      filterDusun: "Semua",
      filterSls: "Semua",
      filterNama: "",
      filterOnlyAnomalies: false,
      selectedAnomalyPoint: null,
      filterOnlyClusters: false,
      focusedClusterPoint: null,
    });

    if (role === "ppl" && assignedDesas && assignedDesas.length > 0 && allKecamatans) {
      for (const kec of allKecamatans) {
        const hasAssignedDesa = kec.desa?.some((d) =>
          assignedDesas.includes(d.iddesa)
        );
        if (hasAssignedDesa) {
          set({ filterKecamatan: kec.idkec });
          const firstDesa = kec.desa?.find((d) =>
            assignedDesas.includes(d.iddesa)
          );
          if (firstDesa) {
            set({ filterDesa: firstDesa.iddesa });
          }
          break;
        }
      }
    }
  },

  setDatasetVersion: (version) =>
    set({
      activeDatasetVersion: version,
      selectedAnomalyPoint: null,
      focusedClusterPoint: null,
      filterOnlyClusters: false,
    }),
  setMapVisualizationMode: (mode) => set({ mapVisualizationMode: mode }),
  setChoroplethMetric: (metric) => set({ choroplethMetric: metric }),
  setCompareMode: (enabled) => set({ isCompareMode: enabled }),
  setStatisticsOpen: (open) => set({ isStatisticsOpen: open }),
  setStatisticsExpanded: (expanded) => set({ isStatisticsExpanded: expanded }),
  toggleStatisticsOpen: () => set((state) => ({ isStatisticsOpen: !state.isStatisticsOpen })),
  toggleHighlightAnomalies: () => set((state) => ({ highlightAnomalies: !state.highlightAnomalies })),
  toggleFilterOnlyAnomalies: () => set((state) => ({ filterOnlyAnomalies: !state.filterOnlyAnomalies })),
  setSelectedAnomalyPoint: (point) => set({ selectedAnomalyPoint: point }),
  toggleHighlightClusters: () => set((state) => ({ highlightClusters: !state.highlightClusters })),
  toggleFilterOnlyClusters: () => set((state) => ({ filterOnlyClusters: !state.filterOnlyClusters })),
  setFocusedClusterPoint: (point) => set({ focusedClusterPoint: point }),
}));