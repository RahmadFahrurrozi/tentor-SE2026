import { describe, it, expect } from "vitest";
import {
  buildBubbleFeatureCollection,
  buildChoroplethFeatureCollection,
  buildHeatmapFeatureCollection,
} from "@/features/map/layers/visualizationLayers";
import type { PointFeatureCollection, SlsGeoJson } from "@/types/spatial.types";

const makePointFc = (lng: number, lat: number): PointFeatureCollection => ({
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [lng, lat] },
      properties: {},
    },
  ],
});

const EMPTY_FC: PointFeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

describe("visualizationLayers unit tests (Heatmap & Bubble)", () => {
  it("falls back to combining all loaded entity layers when no individual toggle is enabled", () => {
    const res = buildHeatmapFeatureCollection({
      geoJsonUsaha: makePointFc(114.3, -8.2),
      geoJsonUsahaDigital: makePointFc(114.31, -8.21),
      geoJsonUsahaPertanian: EMPTY_FC,
      geoJsonRt: makePointFc(114.32, -8.22),
      geoJsonBangunanLainnya: EMPTY_FC,
      flags: {
        showUsaha: false,
        showUsahaDigital: false,
        showUsahaPertanian: false,
        showRt: false,
        showBangunanLainnya: false,
      },
    });

    expect(res.features).toHaveLength(3);
    expect(res.features.map((f) => f.properties.category)).toEqual([
      "usaha",
      "usaha-digital",
      "rt",
    ]);
  });

  it("respects active layer flags when user toggles specific categories", () => {
    const res = buildHeatmapFeatureCollection({
      geoJsonUsaha: makePointFc(114.3, -8.2),
      geoJsonUsahaDigital: makePointFc(114.31, -8.21),
      geoJsonUsahaPertanian: makePointFc(114.33, -8.23),
      geoJsonRt: makePointFc(114.32, -8.22),
      geoJsonBangunanLainnya: EMPTY_FC,
      flags: {
        showUsaha: false,
        showUsahaDigital: true,
        showUsahaPertanian: false,
        showRt: false,
        showBangunanLainnya: false,
      },
    });

    expect(res.features).toHaveLength(1);
    expect(res.features[0].properties).toMatchObject({
      category: "usaha-digital",
      weight: 1.4,
    });
  });

  it("builds SLS centroid bubbles with aggregated counts and tooltip alias fields", () => {
    const sls: SlsGeoJson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [114.3, -8.2],
                [114.32, -8.2],
                [114.32, -8.22],
                [114.3, -8.22],
                [114.3, -8.2],
              ],
            ],
          },
          properties: {
            idsls_str: "35101800010001",
            nmsls: "RT 01 RW 01",
            iddesa: "3510180001",
            nmdesa: "KEBALENAN",
            idkec: "3510180",
            nmkec: "BANYUWANGI",
          },
        },
      ],
    };

    const bubbles = buildBubbleFeatureCollection({
      filteredSls: sls,
      dataUsaha: [{ idsls_str: "35101800010001" }, { idsls_str: "35101800010001" }],
      dataUsahaDigital: [{ idsls_str: "35101800010001" }],
      dataRumahTangga: [{ idsls_str: "35101800010001" }],
    });

    expect(bubbles.features).toHaveLength(1);
    const props = bubbles.features[0].properties;
    expect(props.totalEntitas).toBe(4);
    expect(props.jumlah_usaha).toBe(2);
    expect(props.jumlah_usaha_digital).toBe(1);
    expect(props.jumlah_keluarga).toBe(1);
    expect(props.digitalPct).toBe(33);
    expect(bubbles.features[0].geometry.coordinates[0]).toBeCloseTo(114.308, 2);
  });

  it("builds choropleth polygon features with aggregated metrics and tooltip fields", () => {
    const sls: SlsGeoJson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [114.3, -8.2],
                [114.32, -8.2],
                [114.32, -8.22],
                [114.3, -8.2],
              ],
            ],
          },
          properties: {
            idsls_str: "35101800010001",
            nmsls: "RT 01 RW 01",
            iddesa: "3510180001",
            nmdesa: "KEBALENAN",
            total_bangunan: 100,
            sudah_terdata: 80,
            belum_terdata: 20,
          },
        },
      ],
    };

    const choropleth = buildChoroplethFeatureCollection({
      filteredSls: sls,
      dataUsaha: [{ idsls_str: "35101800010001" }],
      dataUsahaDigital: [{ idsls_str: "35101800010001" }],
      dataRumahTangga: [{ idsls_str: "35101800010001" }],
    });

    expect(choropleth.features).toHaveLength(1);
    expect(choropleth.features[0].geometry.type).toBe("Polygon");
    expect(choropleth.features[0].properties).toMatchObject({
      totalUsahaAll: 2,
      totalEntitas: 3,
      digitalPct: 50,
      progressPct: 80,
      nmdesa: "KEBALENAN",
    });
  });
});
