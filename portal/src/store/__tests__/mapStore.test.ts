import { describe, it, expect, beforeEach } from "vitest";
import { useMapStore } from "@/store/mapStore";

describe("mapStore state & actions", () => {
  beforeEach(() => {
    useMapStore.setState({
      filterKecamatan: "Semua",
      filterDesa: "Semua",
      filterNama: "",
      activeDatasetVersion: "prelist",
      isCompareMode: false,
      isStatisticsOpen: false,
      showUsahaPertanian: false,
    });
  });

  it("should initialize default state correctly", () => {
    const state = useMapStore.getState();
    expect(state.filterKecamatan).toBe("Semua");
    expect(state.filterDesa).toBe("Semua");
    expect(state.activeDatasetVersion).toBe("prelist");
    expect(state.isCompareMode).toBe(false);
  });

  it("should update dataset version and clear active anomaly/cluster overlays", () => {
    useMapStore.setState({
      selectedAnomalyPoint: { id: "anom-1" },
      focusedClusterPoint: { lng: 114.3, lat: -8.2, count: 5 },
      filterOnlyClusters: true,
    });
    useMapStore.getState().setDatasetVersion("se2026");
    const state = useMapStore.getState();
    expect(state.activeDatasetVersion).toBe("se2026");
    expect(state.selectedAnomalyPoint).toBeNull();
    expect(state.focusedClusterPoint).toBeNull();
    expect(state.filterOnlyClusters).toBe(false);
  });

  it("should guard disabled kabupaten regions back to Banyuwangi (3510)", () => {
    useMapStore.getState().setKabupaten("3515");
    expect(useMapStore.getState().selectedKabupaten).toBe("3510");
  });

  it("should toggle compare mode state", () => {
    useMapStore.getState().setCompareMode(true);
    expect(useMapStore.getState().isCompareMode).toBe(true);
  });

  it("should reset filters back to 'Semua' cleanly", () => {
    useMapStore.getState().setFilter("filterKecamatan", "3510010");
    useMapStore.getState().setFilter("filterDesa", "3510010001");
    expect(useMapStore.getState().filterKecamatan).toBe("3510010");

    useMapStore.getState().resetFilter("admin");
    expect(useMapStore.getState().filterKecamatan).toBe("Semua");
    expect(useMapStore.getState().filterDesa).toBe("Semua");
  });

  it("should toggle layer visibility correctly", () => {
    expect(useMapStore.getState().showUsahaPertanian).toBe(false);
    useMapStore.getState().toggleLayer("showUsahaPertanian");
    expect(useMapStore.getState().showUsahaPertanian).toBe(true);
  });

  it("should switch map visualization mode cleanly", () => {
    expect(useMapStore.getState().mapVisualizationMode).toBe("markers");
    useMapStore.getState().setMapVisualizationMode("heatmap");
    expect(useMapStore.getState().mapVisualizationMode).toBe("heatmap");
    useMapStore.getState().setMapVisualizationMode("bubble");
    expect(useMapStore.getState().mapVisualizationMode).toBe("bubble");
    useMapStore.getState().setMapVisualizationMode("choropleth");
    expect(useMapStore.getState().mapVisualizationMode).toBe("choropleth");

    expect(useMapStore.getState().choroplethMetric).toBe("progress");
    useMapStore.getState().setChoroplethMetric("digital");
    expect(useMapStore.getState().choroplethMetric).toBe("digital");
  });
});
